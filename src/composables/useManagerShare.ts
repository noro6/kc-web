import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import max from 'lodash/max';
import { v4 as uuidv4 } from 'uuid';
import Const from '@/classes/const';
import Convert from '@/classes/convert';
import FirebaseManager from '@/classes/firebaseManager';
import type ShipStock from '@/classes/fleet/shipStock';
import ItemStock from '@/classes/item/itemStock';
import ShipStockClass from '@/classes/fleet/shipStock';
import {
  mergeShipStockWithoutArea,
  shouldConfirmAreaOverwrite,
} from '@/classes/saveData/externalImportHelper';
import OutputHistory from '@/classes/saveData/outputHistory';
import StockShare from '@/classes/saveData/stockShare';
import UserStockShare from '@/classes/saveData/userStockShare';
import {
  buildKantaiSarashiUrl,
  buildStockShareUrl,
  extractHistoryYears,
} from '@/lib/managerShareHelper';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';

export type ShareWarningCode =
  | 'ship_empty'
  | 'ship_stale'
  | 'item_empty'
  | 'item_stale'
  | 'no_expand';

export interface ImportStockOptions {
  includeUnLockedShip: boolean;
  includeUnLockedItem: boolean;
  importMinLevel: number;
  expectedType?: 'ship' | 'item';
}

/**
 * `/manager` の反映・共有 URL 発行・履歴管理・他サイト連携コード生成をまとめる composable
 */
export function useManagerShare() {
  const { t } = useI18n();
  const masterStore = useMasterStore();
  const settingStore = useSettingStore();
  const stockStore = useStockStore();
  const uiStore = useUiStore();

  const reflectedInSession = ref(false);
  const shipReflectedInSession = ref(false);
  const itemReflectedInSession = ref(false);
  const shipReflectCount = ref(0);
  const itemReflectCount = ref(0);
  const loadingURL = ref(false);
  const createdURL = ref('');
  const tempURL = ref('');
  const expandingHistoryId = ref<number | null>(null);
  const areaOverwriteConfirmOpen = ref(false);
  const shareWarningConfirmOpen = ref(false);
  const requestedGuideStep = ref<{ step: number; seq: number } | null>(null);
  let guideStepSeq = 0;
  const pendingAreaImportShips = ref<ShipStock[]>([]);
  let staticsSubmitQueue: Promise<void> = Promise.resolve();

  const readOnlyMode = computed(() => stockStore.existsTempStock);

  const activeShipStock = computed(() =>
    readOnlyMode.value ? stockStore.tempShipStock : stockStore.shipStock,
  );
  const activeItemStock = computed(() =>
    readOnlyMode.value ? stockStore.tempItemStock : stockStore.itemStock,
  );

  const hasBothStocks = computed(
    () => stockStore.shipStock.length > 0 && stockStore.itemStock.length > 0,
  );
  const hasManualData = computed(
    () =>
      stockStore.shipStock.some((v) => v.isManualInput)
      || stockStore.itemStock.some((v) => v.isManualInput),
  );
  const canShareToStatics = computed(
    () => !readOnlyMode.value && hasBothStocks.value && !hasManualData.value,
  );
  const hasNoExpandedShip = computed(
    () => stockStore.shipStock.length > 0 && !stockStore.shipStock.some((s) => s.releaseExpand),
  );
  const shareWarnings = computed<ShareWarningCode[]>(() => {
    if (readOnlyMode.value) return [];
    const warnings: ShareWarningCode[] = [];
    if (stockStore.shipStock.length === 0 && stockStore.itemStock.length > 0) {
      warnings.push('ship_empty');
    } else if (itemReflectedInSession.value && !shipReflectedInSession.value) {
      warnings.push('ship_stale');
    }
    if (stockStore.itemStock.length === 0 && stockStore.shipStock.length > 0) {
      warnings.push('item_empty');
    } else if (shipReflectedInSession.value && !itemReflectedInSession.value) {
      warnings.push('item_stale');
    }
    if (hasNoExpandedShip.value) {
      warnings.push('no_expand');
    }
    return warnings;
  });

  const analyticsShipsCode = computed(() =>
    ShipStockClass.createFleetAnalyticsCode(activeShipStock.value),
  );
  const analyticsItemsCode = computed(() =>
    ItemStock.createFleetAnalyticsCode(activeItemStock.value),
  );
  const kantaiSarashiURL = computed(() =>
    buildKantaiSarashiUrl(activeShipStock.value, masterStore.ships),
  );

  const outputHistories = computed(() => stockStore.outputHistories);
  const historyYears = computed(() => extractHistoryYears(outputHistories.value));

  watch(
    () => [readOnlyMode.value, stockStore.readStockId] as const,
    ([isReadOnly, stockId]) => {
      if (isReadOnly && stockId && typeof window !== 'undefined') {
        tempURL.value = buildStockShareUrl(
          stockId,
          `${window.location.protocol}//${window.location.host}`,
          window.location.pathname,
        );
      } else if (!isReadOnly) {
        tempURL.value = '';
      }
    },
    { immediate: true },
  );

  function normalizeMinLevel(raw: number): number {
    if (!Number.isFinite(raw) || raw < 1) return 1;
    if (raw > Const.MAX_LEVEL) return Const.MAX_LEVEL;
    return Math.round(raw);
  }

  async function importFromJson(
    rawText: string,
    options: ImportStockOptions,
  ): Promise<'ship' | 'item' | 'pending_area' | 'failed'> {
    const trimmed = rawText.trim();
    if (!trimmed) {
      uiStore.notify(t('UI.反映通知_読込失敗'), 'error');
      return 'failed';
    }

    const minLevel = normalizeMinLevel(options.importMinLevel);
    const expectedType = options.expectedType;

    const tryParseShips = (): ShipStock[] => {
      try {
        return Convert.readShipStockJson(trimmed, !options.includeUnLockedShip, minLevel);
      } catch (error) {
        console.error(error);
        return [];
      }
    };

    const tryParseItems = (): ItemStock[] => {
      try {
        return Convert.readItemStockJson(trimmed, !options.includeUnLockedItem);
      } catch (error) {
        console.error(error);
        return [];
      }
    };

    const isShipStockPayload = (): boolean => {
      try {
        return Convert.readShipStockJson(trimmed, false, 1).length > 0;
      } catch {
        return false;
      }
    };

    if (expectedType === 'item' && isShipStockPayload()) {
      uiStore.notify(t('UI.反映通知_種別不一致_装備'), 'error');
      return 'failed';
    }

    // 1. 在籍艦娘データの読み込みを試行（装備専用モード以外）
    if (expectedType !== 'item') {
      const shipList = tryParseShips();
      if (shipList.length > 0) {
        pendingAreaImportShips.value = [];
        await settingStore.patchSetting({
          isStockOnlyForShipList: true,
          importShipMinLevel: minLevel,
        });

        if (shouldConfirmAreaOverwrite(stockStore.shipStock, shipList)) {
          pendingAreaImportShips.value = shipList;
          areaOverwriteConfirmOpen.value = true;
          return 'pending_area';
        }

        await stockStore.updateShipStock(shipList);
        reflectedInSession.value = true;
        shipReflectedInSession.value = true;
        shipReflectCount.value += 1;
        uiStore.notify(t('UI.反映通知_艦娘更新'), 'success');
        return 'ship';
      }

      if (expectedType === 'ship') {
        if (tryParseItems().length > 0) {
          uiStore.notify(t('UI.反映通知_種別不一致_艦娘'), 'error');
        } else {
          uiStore.notify(t('UI.反映通知_読込失敗'), 'error');
        }
        return 'failed';
      }
    }

    // 2. 所持装備データの読み込みを試行
    const itemList = tryParseItems();
    if (itemList.length > 0) {
      await settingStore.patchSetting({ isStockOnlyForItemList: true });
      await stockStore.updateItemStock(itemList);
      reflectedInSession.value = true;
      itemReflectedInSession.value = true;
      itemReflectCount.value += 1;
      uiStore.notify(t('UI.反映通知_装備更新'), 'success');
      return 'item';
    }

    uiStore.notify(t('UI.反映通知_読込失敗'), 'error');
    return 'failed';
  }

  async function confirmOverwriteArea(): Promise<void> {
    const incoming = pendingAreaImportShips.value;
    if (!incoming.length) {
      areaOverwriteConfirmOpen.value = false;
      return;
    }
    await stockStore.updateShipStock(incoming);
    pendingAreaImportShips.value = [];
    areaOverwriteConfirmOpen.value = false;
    reflectedInSession.value = true;
    shipReflectedInSession.value = true;
    shipReflectCount.value += 1;
    uiStore.notify(t('UI.反映通知_艦娘更新'), 'success');
  }

  async function confirmImportWithoutArea(): Promise<void> {
    const incoming = pendingAreaImportShips.value;
    if (!incoming.length) {
      areaOverwriteConfirmOpen.value = false;
      return;
    }
    mergeShipStockWithoutArea(stockStore.shipStock, incoming);
    await stockStore.updateShipStock(incoming);
    pendingAreaImportShips.value = [];
    areaOverwriteConfirmOpen.value = false;
    reflectedInSession.value = true;
    shipReflectedInSession.value = true;
    shipReflectCount.value += 1;
    uiStore.notify(t('UI.反映通知_艦娘更新'), 'success');
  }

  function submitStaticsInBackground(userId: string, ships: string, items: string): void {
    staticsSubmitQueue = staticsSubmitQueue.then(async () => {
      try {
        const res = await UserStockShare.submit({ userId, ships, items });
        if (res.ok) {
          await settingStore.patchSetting({ lastStaticsSubmittedAt: Date.now() });
        }
      } catch (error) {
        console.error(error);
      }
    });
  }

  async function requestURLKey(options?: { skipWarnings?: boolean }): Promise<void> {
    if (loadingURL.value) return;
    if (options?.skipWarnings !== true && shareWarnings.value.length > 0) {
      shareWarningConfirmOpen.value = true;
      return;
    }
    loadingURL.value = true;

    // 最初の await 前に所持データ・手動フラグ・許可設定・userId をスナップショット確定する
    const shipStockSnapshot = stockStore.shipStock.slice();
    const itemStockSnapshot = stockStore.itemStock.slice();
    const isReadOnlySnapshot = readOnlyMode.value;
    const hasManualSnapshot =
      shipStockSnapshot.some((v) => v.isManualInput)
      || itemStockSnapshot.some((v) => v.isManualInput);
    const hasBothSnapshot = shipStockSnapshot.length > 0 && itemStockSnapshot.length > 0;
    const allowDataUseSnapshot = settingStore.setting.allowDataUse;
    const shouldSubmitStatics =
      allowDataUseSnapshot && !isReadOnlySnapshot && hasBothSnapshot && !hasManualSnapshot;
    const stockData = FirebaseManager.createFirebaseStockObject(
      shipStockSnapshot,
      itemStockSnapshot,
    );

    if (!stockData.ships && !stockData.items) {
      loadingURL.value = false;
      uiStore.notify(t('UI.共有通知_未登録'), 'error');
      return;
    }

    let userIdSnapshot = settingStore.setting.userId;
    if (shouldSubmitStatics && stockData.ships && stockData.items && !userIdSnapshot) {
      userIdSnapshot = uuidv4();
      await settingStore.patchSetting({ userId: userIdSnapshot });
    }

    try {
      const result = await StockShare.create({
        ships: stockData.ships,
        items: stockData.items,
      });

      if (result.ok) {
        createdURL.value = result.data.url;
        const maxId = max(stockStore.outputHistories.map((v) => v.id)) ?? 0;
        const history = new OutputHistory();
        history.id = maxId + 1;
        history.key = result.data.code;
        await stockStore.updateOutputHistories([...stockStore.outputHistories, history]);
        uiStore.notify(t('Home.共有URLを生成しました。'), 'success');

        if (shouldSubmitStatics && stockData.ships && stockData.items && userIdSnapshot) {
          submitStaticsInBackground(userIdSnapshot, stockData.ships, stockData.items);
        }
      } else if (result.status === 429) {
        uiStore.notify(t('UI.共有通知_待機'), 'warning');
      } else {
        uiStore.notify(t('UI.共有通知_失敗'), 'error');
      }
    } finally {
      loadingURL.value = false;
    }
  }

  async function expandHistory(id: number): Promise<void> {
    const history = stockStore.outputHistories.find((v) => v.id === id);
    if (!history) return;
    expandingHistoryId.value = id;
    try {
      const stockData = await FirebaseManager.getAndRestoreStockData(history.key);
      if (stockData.shipStocks.length || stockData.itemStocks.length) {
        if (typeof window !== 'undefined') {
          tempURL.value = buildStockShareUrl(
            history.key,
            `${window.location.protocol}//${window.location.host}`,
            window.location.pathname,
          );
        }
        stockStore.updateReadStockId(history.key);
        stockStore.updateTempShipStock(stockData.shipStocks);
        stockStore.updateTempItemStock(stockData.itemStocks);
        stockStore.updateTempDate(history.createdAt);
        uiStore.notify(t('UI.共有通知_展開成功'), 'success');
      } else {
        uiStore.notify(t('UI.共有通知_展開失敗'), 'error');
      }
    } finally {
      expandingHistoryId.value = null;
    }
  }

  async function updateHistoryMemo(id: number, remarks: string): Promise<void> {
    const idx = stockStore.outputHistories.findIndex((v) => v.id === id);
    if (idx < 0) return;
    const next = stockStore.outputHistories.map((item, i) => {
      if (i !== idx) return item;
      const updated = new OutputHistory();
      updated.id = item.id;
      updated.key = item.key;
      updated.createdAt = item.createdAt;
      updated.remarks = remarks;
      return updated;
    });
    await stockStore.updateOutputHistories(next);
    uiStore.notify(t('UI.共有通知_更新完了'), 'success');
  }

  async function deleteHistory(id: number): Promise<void> {
    const next = stockStore.outputHistories.filter((v) => v.id !== id);
    await stockStore.updateOutputHistories(next);
    uiStore.notify(t('UI.共有通知_履歴削除'), 'success');
  }

  function exitReadOnlyMode(): void {
    stockStore.resetTempStock();
    tempURL.value = '';
    uiStore.notify(t('Home.閲覧モードを終了しました。'), 'info');
  }

  async function copyText(text: string): Promise<boolean> {
    if (!text) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        uiStore.notify(t('UI.コピーしました'), 'success');
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      if (ok) {
        uiStore.notify(t('UI.コピーしました'), 'success');
      } else {
        uiStore.notify(t('UI.エラーが発生しました。'), 'error');
      }
      return ok;
    } catch {
      uiStore.notify(t('UI.エラーが発生しました。'), 'error');
      return false;
    }
  }

  async function confirmRequestURLKeyWithWarnings(): Promise<void> {
    shareWarningConfirmOpen.value = false;
    await requestURLKey({ skipWarnings: true });
  }

  function requestGuideStep(step: number): void {
    guideStepSeq += 1;
    requestedGuideStep.value = { step, seq: guideStepSeq };
  }

  function clearRequestedGuideStep(): void {
    requestedGuideStep.value = null;
  }

  return {
    readOnlyMode,
    activeShipStock,
    activeItemStock,
    canShareToStatics,
    hasNoExpandedShip,
    shareWarnings,
    reflectedInSession,
    shipReflectedInSession,
    itemReflectedInSession,
    shipReflectCount,
    itemReflectCount,
    loadingURL,
    createdURL,
    tempURL,
    expandingHistoryId,
    areaOverwriteConfirmOpen,
    shareWarningConfirmOpen,
    requestedGuideStep,
    analyticsShipsCode,
    analyticsItemsCode,
    kantaiSarashiURL,
    outputHistories,
    historyYears,
    importFromJson,
    confirmOverwriteArea,
    confirmImportWithoutArea,
    requestURLKey,
    confirmRequestURLKeyWithWarnings,
    requestGuideStep,
    clearRequestedGuideStep,
    expandHistory,
    updateHistoryMemo,
    deleteHistory,
    exitReadOnlyMode,
    copyText,
  };
}

export type ManagerShareContext = ReturnType<typeof useManagerShare>;
