import { markRaw } from 'vue';
import type { Router } from 'vue-router';
import type CalcManager from '@/classes/calcManager';
import Convert from '@/classes/convert';
import FirebaseManager from '@/classes/firebaseManager';
import type ShipStock from '@/classes/fleet/shipStock';
import {
  applyManualBackupMetaToItems,
  applyManualBackupMetaToShips,
  type BackupManualMeta,
} from '@/classes/saveData/backupHelper';
import DeckShare from '@/classes/saveData/deckShare';
import {
  mergeImportedCalcManager,
  mergeShipStockWithoutArea,
  parseUrlFragments,
  parseUrlParams,
  shouldConfirmAreaOverwrite,
  type ParsedUrlFragments,
  type ParsedUrlParams,
} from '@/classes/saveData/externalImportHelper';
import SaveData from '@/classes/saveData/saveData';
import { serializeCalcManagerToString } from '@/classes/saveData/saveDataRecord';
import i18n from '@/i18n';
import {
  extractDeckBuilderPayload,
  extractSelectableFleets,
} from '@/lib/shareHelper';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';

export interface KcWebImportWindowHooks {
  loadShipData?: (data: string, manualMeta?: BackupManualMeta) => boolean;
  loadItemData?: (data: string, manualMeta?: BackupManualMeta) => boolean;
  loadDeckBuilder?: (builder: string) => boolean;
}

export type MultipurposeImportResult =
  | 'deck'
  | 'fleet_select'
  | 'ship'
  | 'ship_area_confirm'
  | 'item'
  | 'failed';

let pendingUrlParams: ParsedUrlParams = {};
let pendingUrlFragments: ParsedUrlFragments = {};
let initialLocationCaptured = false;

/**
 * 起動時に同期的にクエリパラメータ・ハッシュフラグメントを退避し、
 * 二重読み込みを防ぐために URL を正規化する
 */
export function captureInitialLocation(router?: Router): void {
  if (initialLocationCaptured || typeof window === 'undefined') return;
  initialLocationCaptured = true;

  const { search, hash, pathname } = window.location;
  if (search) {
    const parsed = parseUrlParams(search);
    if (parsed.data || parsed.d || parsed.predeck || parsed.stockid) {
      pendingUrlParams = { ...pendingUrlParams, ...parsed };
      window.history.replaceState(null, '', `${pathname}#/`);
    }
  }

  if (hash) {
    const { hasImport, fragments } = parseUrlFragments(hash);
    if (hasImport) {
      pendingUrlFragments = fragments;
      if (router) {
        void router.replace({ path: '/' });
      } else {
        window.history.replaceState(null, '', `${pathname}#/`);
      }
      return;
    }

    const deckMatch = hash.match(/^#\/d\/([^/?#]+)/);
    if (deckMatch?.[1]) {
      pendingUrlParams = { ...pendingUrlParams, d: decodeURIComponent(deckMatch[1]) };
      if (router) {
        void router.replace({ path: '/' });
      } else {
        window.history.replaceState(null, '', `${pathname}#/`);
      }
      return;
    }

    const stockMatch = hash.match(/^#\/f\/([^/?#]+)/);
    if (stockMatch?.[1]) {
      pendingUrlParams = { ...pendingUrlParams, stockid: decodeURIComponent(stockMatch[1]) };
      if (router) {
        void router.replace({ path: '/' });
      } else {
        window.history.replaceState(null, '', `${pathname}#/`);
      }
    }
  }
}

/**
 * テストまたは再初期化用にペンディング状態をクリアする
 */
export function resetPendingExternalImports(): void {
  pendingUrlParams = {};
  pendingUrlFragments = {};
  initialLocationCaptured = false;
}

/**
 * 外部編成・デッキビルダー・URL 共有・所持データ読込をまとめる composable
 */
export function useExternalImport(router?: Router) {
  const masterStore = useMasterStore();
  const settingStore = useSettingStore();
  const stockStore = useStockStore();
  const saveDataStore = useSaveDataStore();
  const airCalcStore = useAirCalcStore();
  const ui = useUiStore();

  const t = i18n.global.t;

  function navigate(path: string, replace = false): void {
    if (!router) return;
    if (router.currentRoute.value.path === path) return;
    if (replace) {
      void router.replace({ path });
    } else {
      void router.push({ path });
    }
  }

  function resolveCurrentCalcManager(): CalcManager | undefined {
    const mainDeck = saveDataStore.mainDeck;
    if (!mainDeck) return undefined;
    if (airCalcStore.loadedDeckId === mainDeck.id) {
      return airCalcStore.calcManager;
    }
    if (mainDeck.manager && masterStore.completed) {
      try {
        return SaveData.loadSaveDataManagerString(
          mainDeck.manager,
          masterStore.items,
          masterStore.ships,
          masterStore.enemies,
        );
      } catch (error) {
        console.error(error);
      }
    }
    return undefined;
  }

  /**
   * 復号済み CalcManager を計算画面に展開する
   * - `/aircalc` で編成が開かれている場合は現在編成へマージ（`forceNewDeck` 指定時を除く）
   * - それ以外は「外部データ」として新規未保存タブを作成して `/aircalc` へ遷移
   */
  async function expandCalcManager(
    manager: CalcManager,
    options?: { forceNewDeck?: boolean },
  ): Promise<void> {
    const isOnAirCalc = router ? router.currentRoute.value.path === '/aircalc' : false;
    const canMerge = !options?.forceNewDeck && isOnAirCalc && !!saveDataStore.mainDeck;

    if (canMerge) {
      const currentManager = resolveCurrentCalcManager();
      mergeImportedCalcManager(manager, currentManager, settingStore.setting.importFleetName);
      await airCalcStore.applyImportedManager(manager);
      return;
    }

    mergeImportedCalcManager(manager, undefined, settingStore.setting.importFleetName);
    await saveDataStore.createImportedDeck({
      name: '外部データ',
      manager: serializeCalcManagerToString(manager),
      isExternal: true,
    });
    navigate('/aircalc');
  }

  function parseDeckBuilder(rawText: string): CalcManager | undefined {
    if (!masterStore.completed) return undefined;
    const payload = extractDeckBuilderPayload(rawText);
    if (!payload) return undefined;
    try {
      const converter = new Convert(
        masterStore.items,
        masterStore.ships,
        masterStore.enemies,
        masterStore.cellInfos,
      );
      return converter.loadDeckBuilder(payload);
    } catch {
      return undefined;
    }
  }

  function loadAndOpenFromDeckBuilder(
    rawText: string,
    options?: { forceNewDeck?: boolean },
  ): boolean {
    const manager = parseDeckBuilder(rawText);
    if (!manager) return false;
    void expandCalcManager(manager, options);
    return true;
  }

  function setShipStock(data: string, manualMeta?: BackupManualMeta): 'updated' | 'area_confirm' | 'failed' {
    try {
      const shipList = Convert.readShipStockJson(data);
      if (shipList.length === 0) return 'failed';
      applyManualBackupMetaToShips(shipList, manualMeta);
      void settingStore.patchSetting({ isStockOnlyForShipList: true });

      if (shouldConfirmAreaOverwrite(stockStore.shipStock, shipList)) {
        ui.pendingGlobalAreaImportShips = shipList;
        ui.globalAreaOverwriteOpen = true;
        return 'area_confirm';
      }

      void stockStore.updateShipStock(shipList);
      return 'updated';
    } catch (error) {
      console.error(error);
      return 'failed';
    }
  }

  function setItemStock(data: string, manualMeta?: BackupManualMeta): boolean {
    try {
      const itemList = Convert.readItemStockJson(data);
      if (itemList.length === 0) return false;
      applyManualBackupMetaToItems(itemList, manualMeta);
      void settingStore.patchSetting({ isStockOnlyForItemList: true });
      void stockStore.updateItemStock(itemList);
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }

  async function confirmGlobalAreaOverwrite(): Promise<void> {
    const incoming: ShipStock[] = ui.pendingGlobalAreaImportShips;
    ui.globalAreaOverwriteOpen = false;
    ui.pendingGlobalAreaImportShips = [];
    if (!incoming.length) return;
    await stockStore.updateShipStock(incoming);
    ui.notify(t('Home.在籍艦娘データの更新が完了しました。'), 'success');
  }

  async function confirmGlobalAreaKeep(): Promise<void> {
    const incoming: ShipStock[] = ui.pendingGlobalAreaImportShips;
    ui.globalAreaOverwriteOpen = false;
    ui.pendingGlobalAreaImportShips = [];
    if (!incoming.length) return;
    mergeShipStockWithoutArea(stockStore.shipStock, incoming);
    await stockStore.updateShipStock(incoming);
    ui.notify(t('Home.在籍艦娘データの更新が完了しました。'), 'success');
  }

  /**
   * ヘッダー多目的入力欄の読込
   * 判定順: ①デッキビルダー形式編成 ②在籍艦娘 JSON ③所持装備 JSON
   */
  async function importMultipurposeText(rawText: string): Promise<MultipurposeImportResult> {
    if (!rawText.trim() || !masterStore.completed) return 'failed';

    // ① デッキビルダー形式編成
    const manager = parseDeckBuilder(rawText);
    if (manager) {
      const selectable = extractSelectableFleets(manager);
      if (!settingStore.setting.importAllDeck && selectable.length > 1) {
        ui.pendingFleetSelectManager = markRaw(manager);
        return 'fleet_select';
      }
      await expandCalcManager(manager);
      ui.notify(t('Home.デッキビルダー形式編成データを読み込みました。'), 'success');
      return 'deck';
    }

    // ② 在籍艦娘 JSON
    const shipResult = setShipStock(rawText);
    if (shipResult === 'area_confirm') {
      return 'ship_area_confirm';
    }
    if (shipResult === 'updated') {
      ui.notify(t('Home.在籍艦娘データの更新が完了しました。'), 'success');
      return 'ship';
    }

    // ③ 所持装備 JSON
    if (setItemStock(rawText)) {
      ui.notify(t('Home.所持装備データの更新が完了しました。'), 'success');
      return 'item';
    }

    ui.notify(t('Home.データの読み込みに失敗しました。正しいデータではない可能性があります。'), 'error');
    return 'failed';
  }

  async function openURLSaveData(urlData: SaveData): Promise<boolean> {
    if (!urlData.manager) {
      ui.notify(t('Home.データの読み込みに失敗しました。正しいデータではない可能性があります。'), 'error');
      return false;
    }
    await saveDataStore.createImportedDeck({
      name: urlData.name,
      remarks: urlData.remarks,
      manager: urlData.manager,
      isExternal: true,
    });
    navigate('/aircalc');
    return true;
  }

  async function loadDeckShare(code: string): Promise<void> {
    if (!code) return;
    ui.urlImportLoading = true;
    ui.deckShareRetryLoading = true;
    try {
      const result = await DeckShare.fetch(code);
      if (result.ok) {
        const urlData = SaveData.decodeURLSaveData(result.data.manager);
        if (result.data.name) {
          urlData.name = result.data.name;
        }
        urlData.remarks = result.data.remarks;
        await openURLSaveData(urlData);
        ui.deckShareRetryCode = '';
      } else if (result.status === 404) {
        ui.deckShareRetryCode = '';
        ui.notify(t('Home.共有データが見つかりません。'), 'error');
      } else {
        ui.deckShareRetryCode = code;
      }
    } finally {
      ui.deckShareRetryLoading = false;
      ui.urlImportLoading = false;
    }
  }

  function dismissDeckShareRetry(): void {
    ui.deckShareRetryCode = '';
  }

  async function loadStockShare(stockid: string): Promise<void> {
    if (!stockid) return;
    ui.urlImportLoading = true;
    try {
      stockStore.updateReadStockId(stockid);
      const stockData = await FirebaseManager.getAndRestoreStockData(stockid);

      let available = false;
      if (stockData.shipStocks.length) {
        stockStore.updateTempShipStock(stockData.shipStocks);
        available = true;
      }
      if (stockData.itemStocks.length) {
        stockStore.updateTempItemStock(stockData.itemStocks);
        available = true;
      }
      if (available && stockData.date) {
        stockStore.updateTempDate(stockData.date);
      }

      if (available) {
        navigate('/manager');
      } else {
        ui.notify(t('Home.所持情報の読み取りに失敗しました。'), 'error');
      }
    } finally {
      ui.urlImportLoading = false;
    }
  }

  /**
   * 起動時に退避済みの URL クエリ / ハッシュフラグメントを 1 回処理する
   */
  async function processPendingUrlImports(): Promise<void> {
    if (!masterStore.completed) return;

    const params = pendingUrlParams;
    const fragments = pendingUrlFragments;
    pendingUrlParams = {};
    pendingUrlFragments = {};

    if (Object.keys(params).length > 0) {
      if (params.data) {
        await openURLSaveData(SaveData.decodeURLSaveData(params.data));
      } else if (params.d) {
        await loadDeckShare(params.d);
      } else if (params.predeck && loadAndOpenFromDeckBuilder(params.predeck, { forceNewDeck: true })) {
        ui.notify(t('Home.編成の読み込みが完了しました。'), 'success');
      } else if (params.stockid) {
        await loadStockShare(params.stockid);
      }
      return;
    }

    if (Object.keys(fragments).length > 0) {
      let importedAny = false;
      if (fragments.ships && fragments.ships.length) {
        await settingStore.patchSetting({ isStockOnlyForShipList: true });
        if (shouldConfirmAreaOverwrite(stockStore.shipStock, fragments.ships)) {
          ui.pendingGlobalAreaImportShips = fragments.ships;
          ui.globalAreaOverwriteOpen = true;
        } else {
          await stockStore.updateShipStock(fragments.ships);
        }
        importedAny = true;
      }
      if (fragments.items && fragments.items.length) {
        await settingStore.patchSetting({ isStockOnlyForItemList: true });
        await stockStore.updateItemStock(fragments.items);
        importedAny = true;
      }
      if (fragments.predeck && loadAndOpenFromDeckBuilder(fragments.predeck, { forceNewDeck: true })) {
        importedAny = true;
      } else if (fragments.saveData) {
        const opened = await openURLSaveData(SaveData.decodeURLSaveData(fragments.saveData));
        if (opened) importedAny = true;
      }
      if (importedAny) {
        ui.notify(t('Home.URL fragmentsよりデータを読み込みました。'), 'success');
      }
    }
  }

  /**
   * 外部ツール・ブックマークレット互換の window グローバル関数を登録する
   */
  function registerWindowImportHooks(): () => void {
    if (typeof window === 'undefined') {
      return () => undefined;
    }
    const target = window as Window & KcWebImportWindowHooks;
    const prevShip = target.loadShipData;
    const prevItem = target.loadItemData;
    const prevDeck = target.loadDeckBuilder;

    target.loadShipData = (data: string, manualMeta?: BackupManualMeta) =>
      setShipStock(data, manualMeta) !== 'failed';
    target.loadItemData = (data: string, manualMeta?: BackupManualMeta) =>
      setItemStock(data, manualMeta);
    target.loadDeckBuilder = (builder: string) =>
      loadAndOpenFromDeckBuilder(builder);

    return () => {
      target.loadShipData = prevShip;
      target.loadItemData = prevItem;
      target.loadDeckBuilder = prevDeck;
    };
  }

  return {
    expandCalcManager,
    loadAndOpenFromDeckBuilder,
    importMultipurposeText,
    loadDeckShare,
    dismissDeckShareRetry,
    loadStockShare,
    confirmGlobalAreaOverwrite,
    confirmGlobalAreaKeep,
    processPendingUrlImports,
    registerWindowImportHooks,
    resolveCurrentCalcManager,
  };
}
