import { markRaw, onBeforeUnmount, ref, shallowRef } from 'vue';
import AirCalcResult from '@/classes/airCalcResult';
import { extractSimulationInput } from '@/classes/aerialCombat/simulationRunner';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import CalcManager from '@/classes/calcManager';
import Item from '@/classes/item/item';
import { AirCalcWorkerClient } from '@/lib/airCalcWorkerClient';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import { collectUsedItemsFromCalcManager } from './itemPickerFilter';

function cloneItem(source: Item): Item {
  const item = new Item({ item: source, noStock: source.noStock });
  item.slotHistogram = source.slotHistogram.slice();
  item.deathRate = source.deathRate;
  item.slotResult = source.slotResult;
  return item;
}

/** 基地航空隊詳細の編集用コピーと、その再計算（確定するまでストアへは影響しない） */
export function useAirbaseDetail() {
  const airCalcStore = useAirCalcStore();
  const settingStore = useSettingStore();
  // 本計算のキャンセル制御と干渉しないよう専用の Worker を使う
  const workerClient = new AirCalcWorkerClient();

  const airbase = shallowRef<Airbase | null>(null);
  const isDirty = ref(false);
  const isCalculating = ref(false);
  let airbaseIndex = 0;
  let sourceMode = 0;
  let runToken = 0;
  let recalcScheduled = false;

  function scheduleRecalculate(): void {
    if (recalcScheduled) return;
    recalcScheduled = true;
    queueMicrotask(() => {
      if (!recalcScheduled) return;
      recalcScheduled = false;
      void recalculate();
    });
  }

  function rebuild(current: Airbase, items: Item[]): Airbase {
    // 全装備を外すと待機札になるため、再配備したときに元の札へ戻す
    const next = new Airbase({ airbase: current, items, mode: sourceMode });
    next.resultWave1 = current.resultWave1;
    next.resultWave2 = current.resultWave2;
    return markRaw(next);
  }

  function createManager(target: Airbase): CalcManager {
    const current = airCalcStore.calcManager;
    const airbases = current.airbaseInfo.airbases.slice();
    airbases[airbaseIndex] = target;
    const manager = new CalcManager();
    manager.airbaseInfo = new AirbaseInfo({ info: current.airbaseInfo, airbases });
    manager.battleInfo = current.battleInfo;
    manager.fleetInfo = current.fleetInfo;
    manager.mainBattle = current.mainBattle;
    return manager;
  }

  function open(source: Airbase, index: number): void {
    runToken += 1;
    recalcScheduled = false;
    airbaseIndex = index;
    sourceMode = source.mode;
    isDirty.value = false;
    isCalculating.value = false;
    airbase.value = rebuild(source, source.items.map(cloneItem));
  }

  async function recalculate(): Promise<void> {
    const target = airbase.value;
    if (!target) return;
    runToken += 1;
    const token = runToken;
    isCalculating.value = true;
    try {
      const count = Math.max(100, Math.floor(settingStore.setting.simulationCount));
      const { output } = await workerClient.run(extractSimulationInput(createManager(target), count));
      if (token !== runToken || !output) return;

      // 防空計算や待機札では道中の結果が存在しないため、編集前の値を残さず空にする
      const result = output.mode === 'normal'
        ? output.airbases.find((v) => v.airbaseIndex === airbaseIndex)
        : undefined;
      const items = target.items.map((source, i) => {
        const item = cloneItem(source);
        item.slotHistogram = result?.items[i]?.slotHistogram.slice() ?? [];
        item.deathRate = result?.items[i]?.deathRate ?? 0;
        return item;
      });
      const next = rebuild(target, items);
      next.resultWave1 = result?.resultWave1 ?? new AirCalcResult();
      next.resultWave2 = result?.resultWave2 ?? new AirCalcResult();
      airbase.value = next;
    } catch (error) {
      console.error(error);
    } finally {
      if (token === runToken) isCalculating.value = false;
    }
  }

  function updateItem(slotIndex: number, nextItem: Item): void {
    const current = airbase.value;
    if (!current) return;
    const items = current.items.slice();
    const item = cloneItem(nextItem);
    if (item.data.id && item.fullSlot === items[slotIndex].fullSlot) {
      // 再計算が終わるまでの一瞬、グラフや数値が消えてちらつくのを防ぐ
      item.slotHistogram = items[slotIndex].slotHistogram.slice();
      item.deathRate = items[slotIndex].deathRate;
      item.slotResult = items[slotIndex].slotResult;
    }
    items[slotIndex] = item;
    airbase.value = rebuild(current, items);
    isDirty.value = true;
    scheduleRecalculate();
  }

  /** 編集中の内容を反映した使用装備一覧（装備ピッカーの在庫計算用） */
  function collectUsedItems(): Item[] {
    return airbase.value ? collectUsedItemsFromCalcManager(createManager(airbase.value)) : [];
  }

  function close(): void {
    runToken += 1;
    recalcScheduled = false;
    isCalculating.value = false;
    workerClient.dispose();
  }

  onBeforeUnmount(close);

  return {
    airbase,
    isDirty,
    isCalculating,
    open,
    updateItem,
    collectUsedItems,
    close,
  };
}
