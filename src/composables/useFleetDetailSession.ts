import clone from 'lodash/clone';
import cloneDeep from 'lodash/cloneDeep';
import { computed, markRaw, onBeforeUnmount, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  applySimulationOutput,
  extractSimulationInput,
} from '@/classes/aerialCombat/simulationRunner';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import CalcManager from '@/classes/calcManager';
import Const from '@/classes/const';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import Ship from '@/classes/fleet/ship';
import Item from '@/classes/item/item';
import { AirCalcWorkerClient } from '@/lib/airCalcWorkerClient';
import { useAirCalcStore } from '@/stores/airCalc';
import { carryOverFleetResults } from '@/stores/airCalcResultCarryOver';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import {
  compareAirStateSnapshots,
  extractFinalAirState,
  resolveFleetDetailShipLocation,
  type FinalAirStateSnapshot,
  type FleetDetailTarget,
} from './fleetFirepowerLogic';
import { collectUsedItemsFromCalcManager } from './itemPickerFilter';

function cloneItemWithResults(source: Item): Item {
  const item = new Item({ item: source, noStock: source.noStock });
  item.slotHistogram = source.slotHistogram.slice();
  item.battleSlotHistograms = source.battleSlotHistograms.map((h) => h.slice());
  item.slotHistories = source.slotHistories.slice();
  item.deathRate = source.deathRate;
  item.slotResult = source.slotResult;
  item.minSlot = source.minSlot;
  item.maxSlot = source.maxSlot;
  return item;
}

function buildWorkingManager(source: CalcManager): CalcManager {
  const manager = new CalcManager();
  manager.isDefense = false;
  manager.mainBattle = source.mainBattle;
  manager.airbaseInfo = new AirbaseInfo({
    info: source.airbaseInfo,
    isDefense: false,
    airbases: source.airbaseInfo.airbases.map((ab) => {
      const next = new Airbase({
        airbase: ab,
        items: ab.items.map(cloneItemWithResults),
      });
      next.resultWave1 = ab.resultWave1;
      next.resultWave2 = ab.resultWave2;
      return next;
    }),
  });
  manager.fleetInfo = new FleetInfo({
    info: source.fleetInfo,
    fleets: source.fleetInfo.fleets.map((fleet) => {
      const ships = fleet.ships.map((ship) => {
        const nextShip = new Ship({
          ship,
          items: ship.items.map(cloneItemWithResults),
          exItem: cloneItemWithResults(ship.exItem),
        });
        nextShip.allPlaneDeathRate = ship.allPlaneDeathRate;
        return nextShip;
      });
      const nextFleet = new Fleet({ fleet, ships });
      nextFleet.results = fleet.results.slice();
      nextFleet.mainResult = fleet.mainResult;
      return nextFleet;
    }),
  });
  if (manager.fleetInfo.unionFleet && source.fleetInfo.unionFleet) {
    manager.fleetInfo.unionFleet.results = source.fleetInfo.unionFleet.results.slice();
    manager.fleetInfo.unionFleet.mainResult = source.fleetInfo.unionFleet.mainResult;
  }
  manager.battleInfo = cloneDeep(source.battleInfo);
  return manager;
}

function cloneFleetSnapshot(fleet: Fleet): Fleet {
  const renewed = new Map<Item, Item>();
  const renew = (item: Item): Item => {
    const next = clone(item);
    renewed.set(item, next);
    return next;
  };
  return markRaw(Object.assign(clone(fleet), {
    ships: fleet.ships.map((ship) => Object.assign(clone(ship), {
      items: ship.items.map(renew),
      exItem: renew(ship.exItem),
    })),
    allPlanes: fleet.allPlanes.map((item) => renewed.get(item) ?? item),
    results: fleet.results.slice(),
    mainResult: fleet.mainResult,
  }));
}

/**
 * 艦隊詳細ダイアログ用の作業コピー・専用 Worker・制空状態変化通知を管理する。
 * 装備編集はダイアログ内では作業コピーに対してのみ行い、ユーザーの明示操作で本体へ反映する。
 */
export function useFleetDetailSession() {
  const { t } = useI18n();
  const airCalcStore = useAirCalcStore();
  const settingStore = useSettingStore();
  const uiStore = useUiStore();
  const workerClient = new AirCalcWorkerClient();

  const displayFleet = shallowRef<Fleet | null>(null);
  const dirtyShipIndices = ref<Set<number>>(new Set());
  const isDirty = computed(() => dirtyShipIndices.value.size > 0);
  const isCalculating = ref(false);
  const baselineAirState = ref<FinalAirStateSnapshot | null>(null);
  const currentAirState = ref<FinalAirStateSnapshot | null>(null);
  const airStateChange = computed(() => compareAirStateSnapshots(baselineAirState.value, currentAirState.value));
  const isMainFleetTarget = ref(true);
  const finalBattleLabel = ref('');

  let workingManager: CalcManager | null = null;
  let activeTarget: FleetDetailTarget | null = null;
  let initialShips: Ship[] = [];
  let runToken = 0;
  let recalcScheduled = false;
  let needsBaselineSync = false;
  let lastNotifiedStateValue: number | null = null;

  function resolveTargetFleet(info: FleetInfo, target: FleetDetailTarget): Fleet | null {
    if (target.kind === 'union') {
      return info.unionFleet ?? info.fleets[0] ?? null;
    }
    return info.fleets[target.fleetIndex] ?? null;
  }

  function resolveFinalBattleLabel(manager: CalcManager): string {
    const fleets = manager.battleInfo.fleets;
    if (!fleets.length) return '';
    const idx = fleets.length - 1;
    const f = fleets[idx];
    return f.nodeName
      ? `${t('Result.x戦目', { number: idx + 1 })} (${f.nodeName})`
      : t('Result.x戦目', { number: idx + 1 });
  }

  function extractCurrentAirState(): FinalAirStateSnapshot | null {
    if (!workingManager || !activeTarget) return null;
    const battleCount = workingManager.battleInfo.fleets.length;
    if (battleCount <= 0) return null;
    const finalIdx = battleCount - 1;

    if (isMainFleetTarget.value) {
      const res = workingManager.fleetInfo.mainFleet.results[finalIdx];
      return extractFinalAirState(res, { isSupport: false, battleIndex: finalIdx });
    }
    if (activeTarget.kind === 'fleet') {
      const fleet = workingManager.fleetInfo.fleets[activeTarget.fleetIndex];
      const res = fleet?.results[finalIdx];
      return extractFinalAirState(res, {
        isSupport: true,
        supportAirPower: fleet?.supportAirPower ?? 0,
        battleIndex: finalIdx,
      });
    }
    return null;
  }

  function syncDisplayFleet(): void {
    if (!workingManager || !activeTarget) {
      displayFleet.value = null;
      return;
    }
    const targetFleet = resolveTargetFleet(workingManager.fleetInfo, activeTarget);
    displayFleet.value = targetFleet ? cloneFleetSnapshot(targetFleet) : null;
  }

  function scheduleRecalculate(): void {
    if (recalcScheduled) return;
    recalcScheduled = true;
    queueMicrotask(() => {
      if (!recalcScheduled) return;
      recalcScheduled = false;
      void recalculate();
    });
  }

  async function recalculate(): Promise<void> {
    if (!workingManager) return;
    runToken += 1;
    const token = runToken;
    isCalculating.value = true;
    try {
      const count = Math.max(100, Math.floor(settingStore.setting.simulationCount));
      const { output } = await workerClient.run(extractSimulationInput(workingManager, count));
      if (token !== runToken || !output || !workingManager) return;
      applySimulationOutput(workingManager, output);
      syncDisplayFleet();

      const nextAirState = extractCurrentAirState();
      currentAirState.value = nextAirState;

      if (needsBaselineSync) {
        baselineAirState.value = nextAirState;
        lastNotifiedStateValue = nextAirState?.stateValue ?? null;
        needsBaselineSync = false;
      } else {
        const change = compareAirStateSnapshots(baselineAirState.value, nextAirState);
        if (change && change.stateChanged && nextAirState) {
          if (nextAirState.stateValue !== lastNotifiedStateValue) {
            lastNotifiedStateValue = nextAirState.stateValue;
            const key = change.after.isSupport
              ? 'Result.最終戦闘の航空支援制空が変化しました'
              : 'Result.最終戦闘の制空状態が変化しました';
            uiStore.notify(
              t(key, {
                before: t(`Common.${change.before.stateText}`),
                after: t(`Common.${change.after.stateText}`),
              }),
              change.worsened ? 'warning' : 'info',
            );
          }
        } else {
          lastNotifiedStateValue = nextAirState?.stateValue ?? null;
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      if (token === runToken) isCalculating.value = false;
    }
  }

  function open(target: FleetDetailTarget): void {
    runToken += 1;
    recalcScheduled = false;
    isCalculating.value = false;
    activeTarget = target;

    workingManager = buildWorkingManager(airCalcStore.calcManager);
    const fi = workingManager.fleetInfo;
    const isUnionMain = fi.isUnion && fi.mainFleetIndex <= 1;
    isMainFleetTarget.value = target.kind === 'union'
      ? isUnionMain
      : (isUnionMain ? target.fleetIndex <= 1 : target.fleetIndex === fi.mainFleetIndex);

    const targetFleet = resolveTargetFleet(fi, target);
    initialShips = targetFleet ? targetFleet.ships.map((s) => cloneDeep(s)) : [];
    dirtyShipIndices.value = new Set();
    finalBattleLabel.value = resolveFinalBattleLabel(workingManager);

    const isStale = airCalcStore.isCalculating
      || airCalcStore.calcManager.isDefense
      || airCalcStore.calcManager.airbaseInfo.isDefense;
    const snapshot = extractCurrentAirState();
    baselineAirState.value = snapshot;
    currentAirState.value = snapshot;
    lastNotifiedStateValue = snapshot?.stateValue ?? null;
    needsBaselineSync = isStale;

    syncDisplayFleet();
    if (isStale) {
      void recalculate();
    }
  }

  function applyShipMutation(
    displayShipIndex: number,
    mutator: (ship: Ship) => Ship,
    markDirty: boolean,
  ): void {
    if (!workingManager || !activeTarget) return;
    const prevInfo = workingManager.fleetInfo;
    const mainFleetShipCount = prevInfo.fleets[0]?.ships.length ?? 0;
    const loc = resolveFleetDetailShipLocation(activeTarget, displayShipIndex, mainFleetShipCount);
    if (!loc) return;

    const realFleet = prevInfo.fleets[loc.realFleetIndex];
    const currentShip = realFleet?.ships[loc.realShipIndex];
    if (!realFleet || !currentShip) return;

    const nextShip = mutator(currentShip);
    const ships = realFleet.ships.slice();
    ships[loc.realShipIndex] = nextShip;
    const fleets = prevInfo.fleets.slice();
    fleets[loc.realFleetIndex] = new Fleet({ fleet: realFleet, ships });
    const nextInfo = new FleetInfo({ info: prevInfo, fleets });

    carryOverFleetResults(prevInfo, nextInfo, workingManager.mainBattle, workingManager.battleInfo.fleets.length);
    workingManager.fleetInfo = nextInfo;

    const nextDirty = new Set(dirtyShipIndices.value);
    if (markDirty) nextDirty.add(displayShipIndex);
    else nextDirty.delete(displayShipIndex);
    dirtyShipIndices.value = nextDirty;

    syncDisplayFleet();
    scheduleRecalculate();
  }

  function updateShipItem(displayShipIndex: number, slotIndex: number, nextItem: Item): void {
    applyShipMutation(
      displayShipIndex,
      (ship) => {
        if (slotIndex === Const.EXPAND_SLOT_INDEX) {
          return new Ship({ ship, exItem: nextItem });
        }
        const items = ship.items.slice();
        if (slotIndex < 0 || slotIndex >= items.length) return ship;
        items[slotIndex] = nextItem;
        return new Ship({ ship, items });
      },
      true,
    );
  }

  function equipShipItem(displayShipIndex: number, slotIndex: number, pickedItem: Item): void {
    applyShipMutation(
      displayShipIndex,
      (ship) => ship.putItem(pickedItem, slotIndex, settingStore.setting.planeInitialLevels),
      true,
    );
  }

  function removeShipItem(displayShipIndex: number, slotIndex: number): void {
    applyShipMutation(
      displayShipIndex,
      (ship) => {
        if (slotIndex === Const.EXPAND_SLOT_INDEX) {
          return new Ship({ ship, exItem: new Item() });
        }
        const items = ship.items.slice();
        if (slotIndex < 0 || slotIndex >= items.length) return ship;
        items[slotIndex] = new Item({ slot: ship.slots[slotIndex] ?? ship.data.slots[slotIndex] ?? 0 });
        return new Ship({ ship, items });
      },
      true,
    );
  }

  function resetShip(displayShipIndex: number): void {
    const orig = initialShips[displayShipIndex];
    if (!orig) return;
    applyShipMutation(displayShipIndex, () => cloneDeep(orig), false);
  }

  function resetAll(): void {
    if (!workingManager || !activeTarget) return;
    const prevInfo = workingManager.fleetInfo;
    const fleets = prevInfo.fleets.slice();

    if (activeTarget.kind === 'union') {
      const mainCount = prevInfo.fleets[0]?.ships.length ?? 0;
      const mainFleet = prevInfo.fleets[0];
      const escortFleet = prevInfo.fleets[1];
      if (mainFleet) {
        fleets[0] = new Fleet({
          fleet: mainFleet,
          ships: initialShips.slice(0, mainCount).map((s) => cloneDeep(s)),
        });
      }
      if (escortFleet) {
        fleets[1] = new Fleet({
          fleet: escortFleet,
          ships: initialShips.slice(mainCount).map((s) => cloneDeep(s)),
        });
      }
    } else {
      const realFleet = prevInfo.fleets[activeTarget.fleetIndex];
      if (realFleet) {
        fleets[activeTarget.fleetIndex] = new Fleet({
          fleet: realFleet,
          ships: initialShips.map((s) => cloneDeep(s)),
        });
      }
    }

    const nextInfo = new FleetInfo({ info: prevInfo, fleets });
    carryOverFleetResults(prevInfo, nextInfo, workingManager.mainBattle, workingManager.battleInfo.fleets.length);
    workingManager.fleetInfo = nextInfo;
    dirtyShipIndices.value = new Set();

    syncDisplayFleet();
    scheduleRecalculate();
  }

  function collectUsedItems(): Item[] {
    return workingManager ? collectUsedItemsFromCalcManager(workingManager) : [];
  }

  function commitToStore(): void {
    if (!workingManager || !activeTarget || !isDirty.value) return;
    const current = airCalcStore.calcManager.fleetInfo;
    const fleets = current.fleets.slice();

    if (activeTarget.kind === 'union') {
      const srcMain = workingManager.fleetInfo.fleets[0];
      const srcEscort = workingManager.fleetInfo.fleets[1];
      if (srcMain && current.fleets[0]) {
        fleets[0] = new Fleet({
          fleet: current.fleets[0],
          ships: srcMain.ships.map((s) => cloneDeep(s)),
        });
      }
      if (srcEscort && current.fleets[1]) {
        fleets[1] = new Fleet({
          fleet: current.fleets[1],
          ships: srcEscort.ships.map((s) => cloneDeep(s)),
        });
      }
    } else {
      const srcFleet = workingManager.fleetInfo.fleets[activeTarget.fleetIndex];
      const dstFleet = current.fleets[activeTarget.fleetIndex];
      if (srcFleet && dstFleet) {
        fleets[activeTarget.fleetIndex] = new Fleet({
          fleet: dstFleet,
          ships: srcFleet.ships.map((s) => cloneDeep(s)),
        });
      }
    }

    void airCalcStore.updateFleet(new FleetInfo({ info: current, fleets }), { recordHistory: true });

    const committedTarget = resolveTargetFleet(workingManager.fleetInfo, activeTarget);
    initialShips = committedTarget ? committedTarget.ships.map((s) => cloneDeep(s)) : [];
    dirtyShipIndices.value = new Set();
    if (isCalculating.value || recalcScheduled) {
      needsBaselineSync = true;
    } else {
      baselineAirState.value = currentAirState.value;
      lastNotifiedStateValue = currentAirState.value?.stateValue ?? null;
    }
  }

  function getDisplayShip(displayShipIndex: number): Ship | null {
    if (!workingManager || !activeTarget) return null;
    const fleet = resolveTargetFleet(workingManager.fleetInfo, activeTarget);
    return fleet?.ships[displayShipIndex] ?? null;
  }

  function close(): void {
    runToken += 1;
    recalcScheduled = false;
    isCalculating.value = false;
    needsBaselineSync = false;
    workingManager = null;
    activeTarget = null;
    initialShips = [];
    dirtyShipIndices.value = new Set();
    displayFleet.value = null;
    baselineAirState.value = null;
    currentAirState.value = null;
    lastNotifiedStateValue = null;
    workerClient.dispose();
  }

  onBeforeUnmount(close);

  return {
    displayFleet,
    dirtyShipIndices,
    isDirty,
    isCalculating,
    baselineAirState,
    currentAirState,
    airStateChange,
    isMainFleetTarget,
    finalBattleLabel,
    open,
    updateShipItem,
    equipShipItem,
    removeShipItem,
    resetShip,
    resetAll,
    collectUsedItems,
    commitToStore,
    getDisplayShip,
    close,
  };
}
