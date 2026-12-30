import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import Ship from '@/classes/fleet/ship';
import ShipStock from '@/classes/fleet/shipStock';
import ShipStockDiff from '@/classes/fleet/shipStockDiff';
import type { UploadedPreset } from '@/classes/interfaces/uploadedPreset';
import ItemPreset from '@/classes/item/itemPreset';
import ItemStock from '@/classes/item/itemStock';
import Quest from '@/classes/quest';
import OutputHistory from '@/classes/saveData/outputHistory';
import TabSync, { type TabSyncScope } from '@/classes/tabSync';
import { getKcWebDatabase, toPlainRecord, type StockDbLike } from '@/lib/database';
import { useMasterStore } from './master';
import { useSettingStore } from './setting';

export type StockSyncScope = Extract<
  TabSyncScope,
  'ships' | 'items' | 'itemPresets' | 'manualEnemies' | 'outputHistories' | 'quests'
>;

export const useStockStore = defineStore('stock', () => {
  const itemStock = shallowRef<ItemStock[]>([]);
  const shipStock = shallowRef<ShipStock[]>([]);
  const shipStockDiff = shallowRef<ShipStockDiff>(new ShipStockDiff());
  const needShipStockDiff = ref(true);

  const readStockId = ref('');
  const tempItemStock = shallowRef<ItemStock[]>([]);
  const tempShipStock = shallowRef<ShipStock[]>([]);
  const tempDate = ref('');

  const itemPresets = shallowRef<ItemPreset[]>([]);
  const manualEnemies = shallowRef<EnemyMaster[]>([]);
  const outputHistories = shallowRef<OutputHistory[]>([]);
  const quests = shallowRef<Quest[]>([]);
  const checkedExpeditionWorlds = ref<number[]>([]);
  const searchedList = shallowRef<UploadedPreset[]>([]);
  const searchedNextCursor = ref<string | null>(null);
  const stockLoadCompleted = ref(false);

  const existsTempStock = computed(
    () => tempItemStock.value.length > 0 || tempShipStock.value.length > 0,
  );

  function setShipStockState(values: ShipStock[]): void {
    const olds = shipStock.value.concat();
    const stocks = ShipStock.normalize(values);
    shipStock.value = stocks;

    if (needShipStockDiff.value) {
      const diff = new ShipStockDiff();
      const masterStore = useMasterStore();
      const masterById = new Map(masterStore.ships.map((s) => [s.id, s]));
      const hasSlotDiff = (current: ShipStock, old: ShipStock) => {
        const master = masterById.get(current.id);
        if (master) {
          const currentSlots = Ship.getSlots(current.slots, master);
          const oldSlots = Ship.getSlots(old.slots, master);
          return currentSlots.some((slot, index) => slot !== oldSlots[index]);
        }
        const currentSlots = current.slots ?? [];
        const oldSlots = old.slots ?? [];
        return (
          currentSlots.length > 0
          && oldSlots.length > 0
          && currentSlots.some((slot, index) => slot !== oldSlots[index])
        );
      };

      // 差分チェック => uniqueId が機能しているか確認
      if (
        olds.length
        && olds.length !== olds[olds.length - 1].uniqueId
        && stocks.length
        && stocks.length !== stocks[stocks.length - 1].uniqueId
      ) {
        for (let i = 0; i < stocks.length; i += 1) {
          const current = stocks[i];
          const old = olds.find((v) => v.uniqueId === current.uniqueId);
          if (!old) {
            diff.newcomers.push(current);
          } else if (
            current.id !== old.id
            || current.exp !== old.exp
            || current.level !== old.level
            || current.releaseExpand !== old.releaseExpand
            || current.improvement.hp !== old.improvement.hp
            || current.improvement.asw !== old.improvement.asw
            || current.improvement.luck !== old.improvement.luck
            || hasSlotDiff(current, old)
          ) {
            diff.diffs.push(old);
          }
        }

        diff.expulsionShips = olds.filter(
          (old) => !stocks.some((v) => old.uniqueId === v.uniqueId),
        );
      }
      shipStockDiff.value = diff;
    } else {
      needShipStockDiff.value = true;
    }
  }

  /** テーブルごとの書き込み待ち行列 */
  const writeQueues = new Map<StockSyncScope, Promise<void>>();

  /**
   * テーブル全体を置き換える。
   * clear と bulkAdd の間に次の保存が割り込むと主キー重複で最新の変更が失われるため、呼び出し順に直列化する。
   */
  function replaceCollection<T>(
    tableName: StockSyncScope,
    values: T[],
    db?: StockDbLike,
  ): Promise<void> {
    const settingStore = useSettingStore();
    if (settingStore.disabledDatabase) return Promise.resolve();

    const plainValues = toPlainRecord(values);

    const write = async (): Promise<void> => {
      try {
        const targetDb = db ?? getKcWebDatabase();
        const table = targetDb[tableName] as unknown as {
          clear(): Promise<void>;
          bulkAdd(items: T[]): Promise<unknown>;
        };
        const txTarget = targetDb as {
          transaction?: (mode: string, table: unknown, scope: () => Promise<void>) => Promise<void>;
        };
        if (typeof txTarget.transaction === 'function') {
          await txTarget.transaction('rw', table, async () => {
            await table.clear();
            await table.bulkAdd(plainValues);
          });
        } else {
          await table.clear();
          await table.bulkAdd(plainValues);
        }
        TabSync.notify(tableName);
      } catch (error) {
        console.error(error);
      }
    };

    const task = (writeQueues.get(tableName) ?? Promise.resolve()).then(write);
    writeQueues.set(tableName, task);
    return task;
  }

  async function updateItemStock(values: ItemStock[], db?: StockDbLike): Promise<void> {
    itemStock.value = values;
    await replaceCollection('items', values, db);
  }

  async function updateShipStock(values: ShipStock[], db?: StockDbLike): Promise<void> {
    setShipStockState(values);
    await replaceCollection('ships', shipStock.value, db);
  }

  async function updateItemPresets(values: ItemPreset[], db?: StockDbLike): Promise<void> {
    itemPresets.value = values;
    await replaceCollection('itemPresets', values, db);
  }

  async function updateManualEnemies(values: EnemyMaster[], db?: StockDbLike): Promise<void> {
    manualEnemies.value = values;
    await replaceCollection('manualEnemies', values, db);
  }

  async function updateOutputHistories(values: OutputHistory[], db?: StockDbLike): Promise<void> {
    outputHistories.value = values;
    await replaceCollection('outputHistories', values, db);
  }

  async function updateQuests(values: Quest[], db?: StockDbLike): Promise<void> {
    quests.value = values;
    await replaceCollection('quests', values, db);
  }

  async function loadAllStocks(db?: StockDbLike): Promise<void> {
    stockLoadCompleted.value = false;
    const settingStore = useSettingStore();
    if (settingStore.disabledDatabase) {
      stockLoadCompleted.value = true;
      return;
    }

    try {
      const targetDb = db ?? getKcWebDatabase();
      const [ships, items, presets, enemies, histories, questList] = await Promise.all([
        targetDb.ships.toArray(),
        targetDb.items.toArray(),
        targetDb.itemPresets.toArray(),
        targetDb.manualEnemies.toArray(),
        targetDb.outputHistories.toArray(),
        targetDb.quests.toArray(),
      ]);
      setShipStockState(ships);
      itemStock.value = items;
      itemPresets.value = presets;
      manualEnemies.value = enemies;
      outputHistories.value = histories;
      quests.value = questList;
    } catch (error) {
      console.error(error);
      settingStore.setDisabledDatabase(true);
    } finally {
      stockLoadCompleted.value = true;
    }
  }

  async function reloadScope(scope: StockSyncScope, db?: StockDbLike): Promise<void> {
    const settingStore = useSettingStore();
    if (settingStore.disabledDatabase) return;
    try {
      const targetDb = db ?? getKcWebDatabase();
      if (scope === 'ships') {
        const data = await targetDb.ships.toArray();
        // 他タブ同期時は差分モーダルを抑止
        needShipStockDiff.value = false;
        setShipStockState(data);
      } else if (scope === 'items') {
        itemStock.value = await targetDb.items.toArray();
      } else if (scope === 'itemPresets') {
        itemPresets.value = await targetDb.itemPresets.toArray();
      } else if (scope === 'manualEnemies') {
        manualEnemies.value = await targetDb.manualEnemies.toArray();
      } else if (scope === 'outputHistories') {
        outputHistories.value = await targetDb.outputHistories.toArray();
      } else if (scope === 'quests') {
        quests.value = await targetDb.quests.toArray();
      }
    } catch (error) {
      console.error(error);
    }
  }

  function setNeedShipStockDiff(value: boolean): void {
    needShipStockDiff.value = value;
  }

  function updateReadStockId(value: string): void {
    readStockId.value = value;
  }

  function updateTempItemStock(values: ItemStock[]): void {
    tempItemStock.value = values;
  }

  function updateTempShipStock(values: ShipStock[]): void {
    tempShipStock.value = ShipStock.normalize(values);
  }

  function updateTempDate(value: string): void {
    tempDate.value = value;
  }

  function resetTempStock(): void {
    tempItemStock.value = [];
    tempShipStock.value = [];
    tempDate.value = '';
    readStockId.value = '';
  }

  function updateExpeditionWorlds(values: number[]): void {
    checkedExpeditionWorlds.value = values;
  }

  function setSearchedList(values: UploadedPreset[], nextCursor: string | null = null): void {
    searchedList.value = values;
    searchedNextCursor.value = nextCursor;
  }

  return {
    itemStock,
    shipStock,
    shipStockDiff,
    needShipStockDiff,
    readStockId,
    tempItemStock,
    tempShipStock,
    tempDate,
    itemPresets,
    manualEnemies,
    outputHistories,
    quests,
    checkedExpeditionWorlds,
    searchedList,
    searchedNextCursor,
    stockLoadCompleted,
    existsTempStock,
    setShipStockState,
    updateItemStock,
    updateShipStock,
    updateItemPresets,
    updateManualEnemies,
    updateOutputHistories,
    updateQuests,
    loadAllStocks,
    reloadScope,
    setNeedShipStockDiff,
    updateReadStockId,
    updateTempItemStock,
    updateTempShipStock,
    updateTempDate,
    resetTempStock,
    updateExpeditionWorlds,
    setSearchedList,
  };
});
