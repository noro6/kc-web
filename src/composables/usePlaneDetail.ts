import clone from 'lodash/clone';
import cloneDeep from 'lodash/cloneDeep';
import { markRaw, onBeforeUnmount, ref, shallowRef } from 'vue';
import AirCalcResult from '@/classes/airCalcResult';
import {
  applySimulationOutput,
  extractSimulationInput,
} from '@/classes/aerialCombat/simulationRunner';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import CalcManager from '@/classes/calcManager';
import BattleInfo from '@/classes/enemy/battleInfo';
import type Enemy from '@/classes/enemy/enemy';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import Ship from '@/classes/fleet/ship';
import Item from '@/classes/item/item';
import { AirCalcWorkerClient } from '@/lib/airCalcWorkerClient';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import { collectUsedItemsFromCalcManager } from './itemPickerFilter';

export type PlaneDetailTarget =
  | { kind: 'ship'; ship: Ship; fleetIndex: number; shipIndex: number }
  | { kind: 'airbase'; airbase: Airbase; airbaseIndex: number }
  | { kind: 'enemy'; enemy: Enemy; battleIndex: number; enemyIndex: number };

function cloneItemWithResults(source: Item): Item {
  const item = new Item({ item: source, noStock: source.noStock });
  item.slotHistogram = source.slotHistogram.slice();
  item.battleSlotHistograms = source.battleSlotHistograms.map((h) => h.slice());
  item.deathRate = source.deathRate;
  item.slotResult = source.slotResult;
  item.minSlot = source.minSlot;
  item.maxSlot = source.maxSlot;
  return item;
}

function buildWorkingManager(source: CalcManager): CalcManager {
  const manager = new CalcManager();
  manager.isDefense = source.isDefense;
  manager.mainBattle = source.mainBattle;
  manager.airbaseInfo = new AirbaseInfo({
    info: source.airbaseInfo,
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
  if (manager.fleetInfo.mainFleet) {
    manager.fleetInfo.mainFleet.results = source.fleetInfo.mainFleet.results.slice();
    manager.fleetInfo.mainFleet.mainResult = source.fleetInfo.mainFleet.mainResult;
  }
  manager.battleInfo = cloneDeep(source.battleInfo);
  return manager;
}

/**
 * 艦娘・基地・敵の残機数詳細＆火力計算ダイアログ用の作業コピーと専用 Worker を管理する。
 * 編集結果はダイアログを閉じるときに呼び出し元へ反映される（ストアを直接汚さない）。
 */
export function usePlaneDetail() {
  const airCalcStore = useAirCalcStore();
  const settingStore = useSettingStore();
  const workerClient = new AirCalcWorkerClient();

  const targetKind = ref<'ship' | 'airbase' | 'enemy'>('ship');
  const editableParent = shallowRef<Ship | Airbase | Enemy | null>(null);
  const fleetResult = shallowRef<AirCalcResult | null>(null);
  const battleInfoRef = shallowRef<BattleInfo>(new BattleInfo());
  const fleetInfoRef = shallowRef<FleetInfo>(new FleetInfo());
  const defenseIndex = ref(0);
  const isDirty = ref(false);
  const isCalculating = ref(false);

  let workingManager: CalcManager | null = null;
  let originalBattleInfo: BattleInfo | null = null;
  let activeFleetIndex = 0;
  let activeShipIndex = 0;
  let activeAirbaseIndex = 0;
  let activeAirbaseMode = 0;
  let activeBattleIndex = 0;
  let activeEnemyIndex = 0;
  let runToken = 0;
  let recalcScheduled = false;

  function syncRefsFromManager(): void {
    if (!workingManager) return;
    battleInfoRef.value = markRaw(originalBattleInfo ?? workingManager.battleInfo);
    fleetInfoRef.value = markRaw(workingManager.fleetInfo);
    if (targetKind.value === 'ship') {
      const ship = workingManager.fleetInfo.fleets[activeFleetIndex]?.ships[activeShipIndex];
      editableParent.value = ship ? markRaw(Object.assign(clone(ship), { items: ship.items.map((it) => clone(it)) })) : null;
      fleetResult.value = markRaw(clone(workingManager.fleetInfo.mainFleet.mainResult));
    } else if (targetKind.value === 'airbase') {
      const ab = workingManager.airbaseInfo.airbases[activeAirbaseIndex];
      editableParent.value = ab ? markRaw(Object.assign(clone(ab), { items: ab.items.map((it) => clone(it)) })) : null;
      fleetResult.value = null;
    } else {
      const enemy = workingManager.battleInfo.fleets[activeBattleIndex]?.enemies[activeEnemyIndex];
      editableParent.value = enemy ? markRaw(Object.assign(clone(enemy), { items: enemy.items.map((it) => clone(it)) })) : null;
      fleetResult.value = null;
    }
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
      syncRefsFromManager();
    } catch (error) {
      console.error(error);
    } finally {
      if (token === runToken) isCalculating.value = false;
    }
  }

  function open(target: PlaneDetailTarget): void {
    runToken += 1;
    recalcScheduled = false;
    isDirty.value = false;
    isCalculating.value = false;
    targetKind.value = target.kind;

    const source = airCalcStore.calcManager;
    workingManager = buildWorkingManager(source);
    originalBattleInfo = cloneDeep(source.battleInfo);
    // 本計算の途中で開くと複製元の結果が古いため、こちらでも計算し直す
    const isStale = airCalcStore.isCalculating;

    if (target.kind === 'ship') {
      activeFleetIndex = target.fleetIndex;
      activeShipIndex = target.shipIndex;
      defenseIndex.value = Math.max(0, workingManager.battleInfo.fleets.length - 1);
      workingManager.mainBattle = defenseIndex.value;
      workingManager.fleetInfo.mainFleet.mainResult = (
        workingManager.fleetInfo.mainFleet.results[defenseIndex.value] ?? new AirCalcResult()
      );
      syncRefsFromManager();
      if (isStale) {
        void recalculate();
      }
    } else if (target.kind === 'airbase') {
      activeAirbaseIndex = target.airbaseIndex;
      activeAirbaseMode = target.airbase.mode;
      defenseIndex.value = Math.min(
        target.airbase.battleTarget[1] ?? 0,
        Math.max(0, workingManager.battleInfo.fleets.length - 1),
      );
      syncRefsFromManager();
      if (isStale) void recalculate();
    } else {
      activeBattleIndex = target.battleIndex;
      activeEnemyIndex = target.enemyIndex;
      defenseIndex.value = 0;
      syncRefsFromManager();
      if (isStale) {
        void recalculate();
      }
    }
  }

  function setDefenseIndex(nextIndex: number): void {
    defenseIndex.value = nextIndex;
    if (targetKind.value !== 'ship' || !workingManager || !originalBattleInfo) return;
    const fleets = originalBattleInfo.fleets.slice(0, nextIndex + 1);
    if (!fleets.length) return;
    workingManager.mainBattle = nextIndex;
    workingManager.battleInfo = new BattleInfo({
      info: originalBattleInfo,
      battleCount: fleets.length,
      fleets,
    });
    scheduleRecalculate();
  }

  function updateItem(slotIndex: number, nextItem: Item): void {
    if (!workingManager || targetKind.value === 'enemy') return;
    const item = cloneItemWithResults(nextItem);

    if (targetKind.value === 'airbase') {
      const current = workingManager.airbaseInfo.airbases[activeAirbaseIndex];
      if (!current) return;
      const items = current.items.slice();
      if (item.data.id && item.fullSlot === items[slotIndex]?.fullSlot) {
        item.slotHistogram = items[slotIndex].slotHistogram.slice();
        item.deathRate = items[slotIndex].deathRate;
        item.slotResult = items[slotIndex].slotResult;
        item.minSlot = items[slotIndex].minSlot;
        item.maxSlot = items[slotIndex].maxSlot;
      }
      items[slotIndex] = item;
      const next = new Airbase({ airbase: current, items, mode: activeAirbaseMode });
      next.resultWave1 = current.resultWave1;
      next.resultWave2 = current.resultWave2;
      const airbases = workingManager.airbaseInfo.airbases.slice();
      airbases[activeAirbaseIndex] = next;
      workingManager.airbaseInfo = new AirbaseInfo({ info: workingManager.airbaseInfo, airbases });
    } else {
      const fleet = workingManager.fleetInfo.fleets[activeFleetIndex];
      const current = fleet?.ships[activeShipIndex];
      if (!fleet || !current) return;
      const items = current.items.slice();
      if (item.data.id && item.fullSlot === items[slotIndex]?.fullSlot) {
        item.slotHistogram = items[slotIndex].slotHistogram.slice();
        item.battleSlotHistograms = items[slotIndex].battleSlotHistograms.map((h) => h.slice());
        item.deathRate = items[slotIndex].deathRate;
        item.slotResult = items[slotIndex].slotResult;
        item.minSlot = items[slotIndex].minSlot;
        item.maxSlot = items[slotIndex].maxSlot;
      }
      items[slotIndex] = item;
      const nextShip = new Ship({ ship: current, items });
      const ships = fleet.ships.slice();
      ships[activeShipIndex] = nextShip;
      const fleets = workingManager.fleetInfo.fleets.slice();
      fleets[activeFleetIndex] = new Fleet({ fleet, ships });
      const { mainResult } = workingManager.fleetInfo.mainFleet;
      workingManager.fleetInfo = new FleetInfo({ info: workingManager.fleetInfo, fleets });
      // 再計算が終わるまで制空状態の表示が空にならないよう、直前の結果を引き継ぐ
      workingManager.fleetInfo.mainFleet.mainResult = mainResult;
      // 道中切り詰めを維持しつつ、艦娘装備変更後の再計算結果を正しく反映する
      if (originalBattleInfo) {
        const sliced = originalBattleInfo.fleets.slice(0, defenseIndex.value + 1);
        workingManager.battleInfo = new BattleInfo({
          info: originalBattleInfo,
          battleCount: sliced.length,
          fleets: sliced,
        });
        workingManager.mainBattle = Math.min(defenseIndex.value, Math.max(0, sliced.length - 1));
      }
    }

    isDirty.value = true;
    syncRefsFromManager();
    scheduleRecalculate();
  }

  function getCommittedItems(): Item[] {
    if (!editableParent.value) return [];
    return editableParent.value.items.map((it) => new Item({ item: it }));
  }

  function collectUsedItems(): Item[] {
    return workingManager ? collectUsedItemsFromCalcManager(workingManager) : [];
  }

  function close(): void {
    runToken += 1;
    recalcScheduled = false;
    isCalculating.value = false;
    workingManager = null;
    originalBattleInfo = null;
    workerClient.dispose();
  }

  onBeforeUnmount(close);

  return {
    targetKind,
    editableParent,
    fleetResult,
    battleInfo: battleInfoRef,
    fleetInfo: fleetInfoRef,
    defenseIndex,
    isDirty,
    isCalculating,
    open,
    setDefenseIndex,
    updateItem,
    getCommittedItems,
    collectUsedItems,
    close,
  };
}
