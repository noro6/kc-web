import clone from 'lodash/clone';
import cloneDeep from 'lodash/cloneDeep';
import { markRaw, ref, shallowRef, triggerRef } from 'vue';
import { defineStore } from 'pinia';
import {
  applySimulationOutput,
  extractSimulationInput,
} from '@/classes/aerialCombat/simulationRunner';
import AirCalcResult from '@/classes/airCalcResult';
import type Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import CalcManager from '@/classes/calcManager';
import BattleInfo from '@/classes/enemy/battleInfo';
import type Enemy from '@/classes/enemy/enemy';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import FleetInfo from '@/classes/fleet/fleetInfo';
import type Fleet from '@/classes/fleet/fleet';
import Optimizer from '@/classes/fleet/optimizer';
import type Ship from '@/classes/fleet/ship';
import type ShipStock from '@/classes/fleet/shipStock';
import type Item from '@/classes/item/item';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';
import SaveData from '@/classes/saveData/saveData';
import {
  clampAirbaseTargetsForBattleCount,
  replaceEnemyMasterInBattleInfo,
} from '@/composables/enemyMutations';
import i18n from '@/i18n';
import { airCalcWorkerClient } from '@/lib/airCalcWorkerClient';
import {
  carryOverAirbaseResults,
  carryOverBattleResults,
  carryOverCalcManagerResults,
  carryOverFleetResults,
  hasAirCalcResult,
  resetCalcManagerResults,
} from './airCalcResultCarryOver';
import { useMasterStore } from './master';
import { useSaveDataStore } from './saveData';
import { useSettingStore } from './setting';
import { useStockStore } from './stock';
import { useUiStore } from './ui';

const INDICATOR_DELAY_MS = 50;

/**
 * 計算結果は既存インスタンスへ書き戻されるため、そのままでは computed や props が「変化なし」と判定する。
 * 結果を持つ基地・装備だけ浅く複製し、表示側へ変更を伝える。
 */
function renewAirbaseReferences(info: AirbaseInfo): AirbaseInfo {
  const airbases = info.airbases.map((airbase) => (
    Object.assign(clone(airbase), { items: airbase.items.map((item) => clone(item)) })
  ));
  return Object.assign(clone(info), { airbases });
}

/**
 * 計算結果は既存インスタンスへ書き戻されるため、艦隊・艦娘・装備の参照も浅く複製して下流の computed / props へ通知する。
 */
export function renewFleetReferences(info: FleetInfo): FleetInfo {
  // allPlanes は ships[].items と同じインスタンスを指し、次回の計算結果はそこへ書き戻される。
  // 複製後も対応を保たないと、2 回目以降の計算結果が艦娘側の装備へ反映されなくなる
  const renewed = new Map<Item, Item>();
  const renew = (item: Item): Item => {
    const next = clone(item);
    renewed.set(item, next);
    return next;
  };
  const pick = (item: Item): Item => renewed.get(item) ?? item;

  const fleets = info.fleets.map((fleet) => {
    const ships = fleet.ships.map((ship) => Object.assign(clone(ship), {
      items: ship.items.map(renew),
      exItem: renew(ship.exItem),
    }));
    return Object.assign(clone(fleet), { ships, allPlanes: fleet.allPlanes.map(pick) });
  });
  const unionFleet = info.unionFleet
    ? Object.assign(clone(info.unionFleet), {
      ships: (fleets[0]?.ships ?? []).concat(fleets[1]?.ships ?? []),
      allPlanes: info.unionFleet.allPlanes.map(pick),
    })
    : undefined;
  return Object.assign(clone(info), { fleets, unionFleet });
}

/**
 * 計算結果は既存インスタンスへ書き戻されるため、敵艦隊・敵艦・装備の参照も浅く複製して下流の computed / props へ通知する。
 */
export function renewBattleReferences(info: BattleInfo): BattleInfo {
  const cloneEnemyFleet = (fleet: EnemyFleet): EnemyFleet => {
    // allPlanes[].item は enemies[].items と同じインスタンスを指し、次回の計算結果はそこへ書き戻される。
    // 複製後も対応を保たないと、2 回目以降の計算結果が敵艦側の装備へ反映されなくなる
    const renewedItems = new Map<Item, Item>();
    const renewItem = (item: Item): Item => {
      const next = clone(item);
      renewedItems.set(item, next);
      return next;
    };
    const pickItem = (item: Item): Item => renewedItems.get(item) ?? item;

    // mainEnemies / escortEnemies は enemies と同じインスタンスを指すため、複製後も対応を保つ
    const renewed = new Map(fleet.enemies.map((enemy) => [
      enemy,
      Object.assign(clone(enemy), {
        items: enemy.items.map(renewItem),
        exItem: renewItem(enemy.exItem),
      }),
    ]));
    const pick = (enemy: Enemy): Enemy => renewed.get(enemy) ?? enemy;
    return Object.assign(clone(fleet), {
      enemies: fleet.enemies.map(pick),
      mainEnemies: fleet.mainEnemies.map(pick),
      escortEnemies: fleet.escortEnemies.map(pick),
      allPlanes: fleet.allPlanes.map((p) => ({
        enemyIndex: p.enemyIndex,
        item: pickItem(p.item),
      })),
    });
  };
  return Object.assign(clone(info), {
    fleets: info.fleets.map(cloneEnemyFleet),
    airRaidFleet: cloneEnemyFleet(info.airRaidFleet),
  });
}

/**
 * 戦闘タブ切替時に計算済み結果（results / mainResult / allPlaneDeathRate）を保ったまま
 * 艦隊の陣形と参照だけを切り替える。
 */
export function switchMainBattleFleetInfo(
  prevInfo: FleetInfo,
  formation: number,
  mainBattle: number,
): FleetInfo {
  if (formation !== prevInfo.mainFleet.formation) {
    const nextInfo = FleetInfo.getInfoWithChangedFormation(prevInfo, formation);
    for (let i = 0; i < nextInfo.fleets.length; i += 1) {
      const prevFleet = prevInfo.fleets[i];
      const nextFleet = nextInfo.fleets[i];
      if (!prevFleet || !nextFleet) continue;
      nextFleet.results = prevFleet.results.slice();
      nextFleet.mainResult = nextFleet.results[mainBattle] ?? new AirCalcResult();
      for (let j = 0; j < nextFleet.ships.length; j += 1) {
        if (prevFleet.ships[j]) {
          nextFleet.ships[j].allPlaneDeathRate = prevFleet.ships[j].allPlaneDeathRate;
        }
      }
    }
    if (nextInfo.unionFleet && prevInfo.unionFleet) {
      nextInfo.unionFleet.results = prevInfo.unionFleet.results.slice();
      nextInfo.unionFleet.mainResult = nextInfo.unionFleet.results[mainBattle] ?? new AirCalcResult();
    }
    return nextInfo;
  }

  const fleets = prevInfo.fleets.map((fleet) => Object.assign(clone(fleet), {
    results: fleet.results.slice(),
    mainResult: fleet.results[mainBattle] ?? new AirCalcResult(),
  }));
  const unionFleet = prevInfo.unionFleet
    ? Object.assign(clone(prevInfo.unionFleet), {
      results: prevInfo.unionFleet.results.slice(),
      mainResult: prevInfo.unionFleet.results[mainBattle] ?? new AirCalcResult(),
    })
    : undefined;
  return Object.assign(clone(prevInfo), { fleets, unionFleet });
}

export const useAirCalcStore = defineStore('airCalc', () => {
  // Vue 3 Proxy による計算・DataClone 障害を避けるため shallowRef + markRaw で保持
  const calcManager = shallowRef<CalcManager>(markRaw(new CalcManager()));
  const loadedDeckId = ref<string | null>(null);
  // 読込時点の外部更新回数（saveData.externalDeckRevisions と比較して再読込を判定）
  let loadedExternalRevision = 0;
  const calcRevision = ref(0);

  const isCalculating = ref(false);
  const showCalculatingIndicator = ref(false);
  const lastDurationMs = ref(0);
  const lastSimulationCount = ref(0);
  const moreCalculateRequested = ref(false);
  const lastError = ref('');

  const isDragging = ref(false);
  const pendingRecalcAfterDrag = ref(false);
  let pendingHistoryAfterDrag = false;

  // セッション内一時保持の基地・艦娘・艦隊クリップボード
  const tempAirbaseList = shallowRef<Airbase[]>([]);
  const tempShipList = shallowRef<Ship[]>([]);
  const tempFleetList = shallowRef<Fleet[]>([]);

  let indicatorTimer: ReturnType<typeof setTimeout> | null = null;
  let activeRunToken = 0;

  function clearIndicatorTimer(): void {
    if (indicatorTimer !== null) {
      clearTimeout(indicatorTimer);
      indicatorTimer = null;
    }
  }

  function startCalculatingIndicator(token: number): void {
    clearIndicatorTimer();
    isCalculating.value = true;
    indicatorTimer = setTimeout(() => {
      if (token === activeRunToken && isCalculating.value) {
        showCalculatingIndicator.value = true;
      }
    }, INDICATOR_DELAY_MS);
  }

  function stopCalculatingIndicator(token: number): void {
    if (token !== activeRunToken) return;
    clearIndicatorTimer();
    isCalculating.value = false;
    showCalculatingIndicator.value = false;
  }

  function bumpRevision(): void {
    triggerRef(calcManager);
    calcRevision.value += 1;
  }

  function replaceManager(next: CalcManager): void {
    const raw = markRaw(next);
    calcManager.value = raw;
    useSaveDataStore().setCalcManager(raw);
    bumpRevision();
  }

  /** 編集内容を履歴・自動保存へ確定する（計算の完了・キャンセルに左右されない） */
  async function commitEdit(): Promise<void> {
    if (!loadedDeckId.value) return;
    try {
      await useSaveDataStore().commitCalcManagerUpdate(loadedDeckId.value, calcManager.value);
    } catch (error) {
      console.error(error);
      lastError.value = error instanceof Error ? error.message : String(error);
    }
  }

  async function simulate(requestedCount?: number): Promise<boolean> {
    const { simulationCount } = useSettingStore().setting;
    const count = Math.max(100, Math.floor(requestedCount ?? simulationCount));
    const isMoreRun = Boolean(requestedCount && requestedCount > simulationCount);

    activeRunToken += 1;
    const token = activeRunToken;
    lastError.value = '';
    startCalculatingIndicator(token);

    try {
      const manager = calcManager.value;
      const input = extractSimulationInput(manager, count);
      const { cancelled, output } = await airCalcWorkerClient.run(input);
      if (cancelled || !output || token !== activeRunToken) {
        return false;
      }

      applySimulationOutput(manager, output);
      manager.airbaseInfo = renewAirbaseReferences(manager.airbaseInfo);
      manager.fleetInfo = renewFleetReferences(manager.fleetInfo);
      manager.battleInfo = renewBattleReferences(manager.battleInfo);
      lastDurationMs.value = output.durationMs;
      lastSimulationCount.value = output.maxCount;
      moreCalculateRequested.value = isMoreRun;
      bumpRevision();
      return true;
    } catch (error) {
      if (token === activeRunToken) {
        console.error(error);
        lastError.value = error instanceof Error ? error.message : String(error);
      }
      return false;
    } finally {
      stopCalculatingIndicator(token);
    }
  }

  async function runCalculation(options?: {
    count?: number;
    recordHistory?: boolean;
  }): Promise<boolean> {
    const recordHistory = options?.recordHistory !== false;
    if (isDragging.value) {
      pendingRecalcAfterDrag.value = true;
      pendingHistoryAfterDrag = pendingHistoryAfterDrag || recordHistory;
      return false;
    }

    // simulate は計算待ちに入る前に入力抽出（基地目標の昇順化を含む）まで同期実行する。
    // その直後に確定することで、後続操作で計算が破棄されても編集は失われない。
    const running = simulate(options?.count);
    const committing = recordHistory ? commitEdit() : Promise.resolve();
    const completed = await running;
    await committing;
    return completed;
  }

  async function loadDeck(
    deckId: string,
    options?: { forceReloadFromRecord?: boolean },
  ): Promise<void> {
    const masterStore = useMasterStore();
    const saveDataStore = useSaveDataStore();
    const settingStore = useSettingStore();

    if (!masterStore.completed) return;
    const deck = saveDataStore.decks.find((d) => d.id === deckId);
    if (!deck) return;

    const history = saveDataStore.deckHistories.get(deckId);
    let manager: CalcManager;
    if (!options?.forceReloadFromRecord && history && history.index >= 0 && history.items[history.index]) {
      manager = cloneDeep(history.items[history.index]);
    } else if (deck.manager) {
      try {
        manager = SaveData.loadSaveDataManagerString(
          deck.manager,
          masterStore.items,
          masterStore.ships,
          masterStore.enemies,
        );
      } catch (error) {
        console.error(error);
        manager = new CalcManager();
        manager.fleetInfo = new FleetInfo({ admiralLevel: settingStore.setting.admiralLevel });
      }
    } else {
      manager = new CalcManager();
      manager.fleetInfo = new FleetInfo({ admiralLevel: settingStore.setting.admiralLevel });
    }

    manager.mainBattle = Math.max(0, manager.battleInfo.fleets.length - 1);
    loadedDeckId.value = deckId;
    loadedExternalRevision = saveDataStore.externalDeckRevisions[deckId] ?? 0;
    moreCalculateRequested.value = false;

    if (options?.forceReloadFromRecord || !history || history.items.length === 0) {
      saveDataStore.seedDeckHistory(deckId, manager, Boolean(options?.forceReloadFromRecord));
    }

    resetCalcManagerResults(manager);
    replaceManager(manager);
    await runCalculation({ recordHistory: false });
  }

  function clearLoadedDeck(): void {
    loadedDeckId.value = null;
    loadedExternalRevision = 0;
    moreCalculateRequested.value = false;
    replaceManager(new CalcManager());
  }

  /**
   * メイン編成の切替・外部更新を計算画面へ反映する。
   * このタブ自身の保存や情報変更（editedDate の更新）では再読込しない。
   */
  async function syncMainDeck(): Promise<void> {
    if (!useMasterStore().completed) return;
    const saveDataStore = useSaveDataStore();
    const deckId = saveDataStore.mainDeckId;
    if (!deckId) {
      if (loadedDeckId.value !== null) clearLoadedDeck();
      return;
    }
    const isSameDeck = loadedDeckId.value === deckId;
    const isReplaced = isSameDeck
      && (saveDataStore.externalDeckRevisions[deckId] ?? 0) !== loadedExternalRevision;
    if (!isSameDeck || isReplaced) {
      await loadDeck(deckId, { forceReloadFromRecord: isReplaced });
    }
  }

  async function updateAirbase(
    next: AirbaseInfo,
    options?: { recordHistory?: boolean },
  ): Promise<void> {
    const resolved = carryOverAirbaseResults(calcManager.value.airbaseInfo, next);
    calcManager.value.airbaseInfo = resolved;
    calcManager.value.isDefense = resolved.isDefense;
    bumpRevision();
    await runCalculation({ recordHistory: options?.recordHistory ?? true });
  }

  async function updateFleet(
    next: FleetInfo,
    options?: { recordHistory?: boolean },
  ): Promise<void> {
    carryOverFleetResults(
      calcManager.value.fleetInfo,
      next,
      calcManager.value.mainBattle,
      calcManager.value.battleInfo.fleets.length,
    );
    calcManager.value.fleetInfo = next;
    bumpRevision();
    await runCalculation({ recordHistory: options?.recordHistory ?? true });
  }

  async function updateBattle(
    next: BattleInfo,
    options?: { recordHistory?: boolean; setDefense?: boolean },
  ): Promise<void> {
    const prevBattle = calcManager.value.battleInfo;
    const prevAirbase = calcManager.value.airbaseInfo;
    const prevFleet = calcManager.value.fleetInfo;
    const prevLength = prevBattle.fleets.length;

    carryOverBattleResults(prevBattle, next);
    calcManager.value.battleInfo = next;
    if (options?.setDefense !== undefined) {
      calcManager.value.isDefense = options.setDefense;
    }
    const clampedAirbase = clampAirbaseTargetsForBattleCount(
      prevAirbase,
      next.battleCount,
    );
    const nextAirbase = options?.setDefense !== undefined
      ? new AirbaseInfo({ info: clampedAirbase, isDefense: options.setDefense })
      : clampedAirbase;
    calcManager.value.airbaseInfo = carryOverAirbaseResults(prevAirbase, nextAirbase, {
      prevAirRaidCellType: prevBattle.airRaidFleet.cellType,
      nextAirRaidCellType: next.airRaidFleet.cellType,
    });

    const battleLengthChanged = next.fleets.length !== prevLength;
    if (battleLengthChanged) {
      calcManager.value.mainBattle = Math.max(0, next.fleets.length - 1);
    }
    // 海域展開や主戦の移動で変わった味方陣形を計算側の艦隊にも反映する（表示と計算のずれ防止）
    const formation = next.fleets[calcManager.value.mainBattle]?.mainFleetFormation;
    if (formation && formation !== prevFleet.mainFleet.formation) {
      const nextFleet = FleetInfo.getInfoWithChangedFormation(prevFleet, formation);
      carryOverFleetResults(prevFleet, nextFleet, calcManager.value.mainBattle, next.fleets.length);
      calcManager.value.fleetInfo = nextFleet;
    } else if (battleLengthChanged) {
      const { mainFleet, fleets } = calcManager.value.fleetInfo;
      const candidate = mainFleet.results[calcManager.value.mainBattle];
      if (hasAirCalcResult(candidate)) {
        mainFleet.mainResult = candidate;
      }
      for (let i = 0; i < fleets.length; i += 1) {
        if (fleets[i] !== mainFleet && fleets[i].results.length > next.fleets.length) {
          fleets[i].results = fleets[i].results.slice(0, next.fleets.length);
        }
      }
    }
    bumpRevision();
    await runCalculation({ recordHistory: options?.recordHistory ?? true });
  }

  async function applyEnemyMasterUpdate(
    enemyMaster: EnemyMaster,
    items: ItemMaster[],
  ): Promise<void> {
    const res = replaceEnemyMasterInBattleInfo(calcManager.value.battleInfo, enemyMaster, items);
    if (!res.updated) return;
    carryOverBattleResults(calcManager.value.battleInfo, res.battleInfo);
    calcManager.value.battleInfo = res.battleInfo;
    bumpRevision();
    await runCalculation({ recordHistory: false });
  }

  async function setMainBattle(index: number): Promise<void> {
    const fleets = calcManager.value.battleInfo.fleets;
    if (index < 0 || index >= fleets.length) return;
    if (index === calcManager.value.mainBattle) return;
    calcManager.value.mainBattle = index;
    const formation = fleets[index].mainFleetFormation;
    calcManager.value.fleetInfo = switchMainBattleFleetInfo(
      calcManager.value.fleetInfo,
      formation,
      index,
    );
    bumpRevision();
  }

  async function changeFormation(formation: number): Promise<void> {
    const manager = calcManager.value;
    const index = manager.mainBattle;
    const targetFleet = manager.battleInfo.fleets[index];
    if (!targetFleet || targetFleet.mainFleetFormation === formation) return;

    const prevBattle = manager.battleInfo;
    const prevFleet = manager.fleetInfo;
    const nextEnemyFleets = prevBattle.fleets.slice();
    nextEnemyFleets[index] = new EnemyFleet({ fleet: targetFleet, mainFleetFormation: formation });
    const nextBattle = new BattleInfo({ info: prevBattle, fleets: nextEnemyFleets });
    carryOverBattleResults(prevBattle, nextBattle);
    const nextFleet = FleetInfo.getInfoWithChangedFormation(prevFleet, formation);
    carryOverFleetResults(prevFleet, nextFleet, index, nextBattle.fleets.length);
    manager.battleInfo = nextBattle;
    manager.fleetInfo = nextFleet;
    bumpRevision();
    await runCalculation({ recordHistory: true });
  }

  async function runMoreSimulation(count = 100000): Promise<void> {
    const ok = await runCalculation({ count, recordHistory: false });
    if (ok) {
      useUiStore().notify(i18n.global.t('UI.高精度計算が完了しました。'), 'success');
    }
  }

  async function syncWithStock(options: { altMode: number; ignoreItem: boolean }): Promise<boolean> {
    const stockStore = useStockStore();
    if (!stockStore.shipStock.length || !stockStore.itemStock.length) {
      return false;
    }

    const itemStock = JSON.parse(JSON.stringify(stockStore.itemStock)) as ItemStock[];
    const shipStock = JSON.parse(JSON.stringify(stockStore.shipStock)) as ShipStock[];
    const toEmpty = options.altMode === 1;

    const result = Optimizer.reflectStockData(
      calcManager.value,
      shipStock,
      itemStock,
      toEmpty,
      options.ignoreItem,
    );
    calcManager.value.airbaseInfo = carryOverAirbaseResults(calcManager.value.airbaseInfo, result.airbaseInfo);
    carryOverFleetResults(
      calcManager.value.fleetInfo,
      result.fleetInfo,
      calcManager.value.mainBattle,
      calcManager.value.battleInfo.fleets.length,
    );
    calcManager.value.fleetInfo = result.fleetInfo;
    bumpRevision();
    await runCalculation({ recordHistory: true });
    return true;
  }

  async function applyRestored(deckId: string, restored: CalcManager | undefined): Promise<boolean> {
    if (!restored) return false;
    if (loadedDeckId.value !== deckId) {
      // 計算画面を開かずにメイン編成だけ切り替えていた場合は、履歴の現在位置から読み込む
      await loadDeck(deckId);
      return true;
    }
    carryOverCalcManagerResults(calcManager.value, restored);
    replaceManager(restored);
    await runCalculation({ recordHistory: false });
    return true;
  }

  // canUndo / canRedo と同じく、常にメイン編成を対象にする
  async function undo(): Promise<boolean> {
    const saveDataStore = useSaveDataStore();
    const deckId = saveDataStore.mainDeckId;
    if (!deckId || !saveDataStore.canUndo) return false;
    return applyRestored(deckId, await saveDataStore.undoDeck(deckId));
  }

  async function redo(): Promise<boolean> {
    const saveDataStore = useSaveDataStore();
    const deckId = saveDataStore.mainDeckId;
    if (!deckId || !saveDataStore.canRedo) return false;
    return applyRestored(deckId, await saveDataStore.redoDeck(deckId));
  }

  function setDragging(dragging: boolean): void {
    isDragging.value = dragging;
    if (!dragging && pendingRecalcAfterDrag.value) {
      pendingRecalcAfterDrag.value = false;
      const recordHistory = pendingHistoryAfterDrag;
      pendingHistoryAfterDrag = false;
      void runCalculation({ recordHistory });
    }
  }

  function pushTempAirbase(airbase: Airbase): void {
    tempAirbaseList.value = [...tempAirbaseList.value, markRaw(cloneDeep(airbase))];
  }

  function pushTempAirbases(airbases: Airbase[]): void {
    if (!airbases.length) return;
    tempAirbaseList.value = [
      ...tempAirbaseList.value,
      ...airbases.map((ab) => markRaw(cloneDeep(ab))),
    ];
  }

  function clearTempAirbaseList(): void {
    tempAirbaseList.value = [];
  }

  function pushTempShip(ship: Ship): void {
    tempShipList.value = [...tempShipList.value, markRaw(cloneDeep(ship))];
  }

  function deleteTempShip(index: number): void {
    tempShipList.value = tempShipList.value.filter((_, i) => i !== index);
  }

  function clearTempShipList(): void {
    tempShipList.value = [];
  }

  function pushTempFleet(fleet: Fleet): void {
    tempFleetList.value = [...tempFleetList.value, markRaw(cloneDeep(fleet))];
  }

  function pushTempFleets(fleets: Fleet[]): void {
    if (!fleets.length) return;
    tempFleetList.value = [
      ...tempFleetList.value,
      ...fleets.map((f) => markRaw(cloneDeep(f))),
    ];
  }

  function deleteTempFleet(index: number): void {
    tempFleetList.value = tempFleetList.value.filter((_, i) => i !== index);
  }

  function clearTempFleetList(): void {
    tempFleetList.value = [];
  }

  return {
    calcManager,
    loadedDeckId,
    calcRevision,
    isCalculating,
    showCalculatingIndicator,
    lastDurationMs,
    lastSimulationCount,
    moreCalculateRequested,
    lastError,
    isDragging,
    tempAirbaseList,
    tempShipList,
    tempFleetList,
    loadDeck,
    clearLoadedDeck,
    syncMainDeck,
    runCalculation,
    runMoreSimulation,
    updateAirbase,
    updateFleet,
    updateBattle,
    applyEnemyMasterUpdate,
    setMainBattle,
    changeFormation,
    syncWithStock,
    undo,
    redo,
    setDragging,
    pushTempAirbase,
    pushTempAirbases,
    clearTempAirbaseList,
    pushTempShip,
    deleteTempShip,
    clearTempShipList,
    pushTempFleet,
    pushTempFleets,
    deleteTempFleet,
    clearTempFleetList,
  };
});
