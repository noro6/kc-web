import axios from 'axios';
import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import CellMaster, { type RawCell } from '@/classes/enemy/cellMaster';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipValidation, { type ShipValidationMasterProvider } from '@/classes/fleet/shipValidation';
import type * as Master from '@/classes/interfaces/master';
import ItemMaster from '@/classes/item/itemMaster';
import { useStockStore } from './stock';

export const MASTER_DATA_BASE_URL = 'https://noro6.net/kc-web-data';
export const MASTER_JSON_URL = `${MASTER_DATA_BASE_URL}/master.json`;
export const CELLS_JSON_URL = `${MASTER_DATA_BASE_URL}/cells.json`;

export const BACKUP_MASTER_JSON_URL = './master_bk/master.json';
export const BACKUP_CELLS_JSON_URL = './master_bk/cells.json';

export type MasterFetcher = <T>(url: string) => Promise<{ status: number; data: T }>;

const defaultMasterFetcher: MasterFetcher = async <T>(url: string) => {
  const res = await axios.get<T>(url);
  return { status: res.status, data: res.data };
};

export const useMasterStore = defineStore('master', () => {
  /** サイトバージョン（既存値を維持） */
  const siteVersion = ref('2.57.2');

  const items = shallowRef<ItemMaster[]>([]);
  const ships = shallowRef<ShipMaster[]>([]);
  const worlds = shallowRef<Master.MasterWorld[]>([]);
  const maps = shallowRef<Master.MasterMap[]>([]);
  const cellInfos = shallowRef<Master.MasterCell[]>([]);
  const cells = shallowRef<CellMaster[]>([]);
  const defaultEnemies = shallowRef<EnemyMaster[]>([]);
  const exSlotEquipShips = shallowRef<Master.MasterEquipmentExSlot>({});
  const equipShips = shallowRef<Master.MasterEquipmentShip>({});
  const shipTypes = shallowRef<Master.MasterShipType[]>([]);
  const areaCount = ref(0);

  const completed = ref(false);
  const cellsLoaded = ref(false);
  const loading = ref(false);
  const cellsLoading = ref(false);
  const loadError = ref('');
  const usedBackupMaster = ref(false);
  const usedBackupCells = ref(false);

  /** 敵艦マスタ（手動設定敵艦隊で id 一致分を上書きマージ） */
  const enemies = computed<EnemyMaster[]>(() => {
    const stockStore = useStockStore();
    const list = defaultEnemies.value.concat();
    for (let i = 0; i < stockStore.manualEnemies.length; i += 1) {
      const manual = stockStore.manualEnemies[i];
      const idx = list.findIndex((v) => v.id === manual.id);
      if (idx >= 0) {
        list[idx] = manual;
      }
    }
    return list;
  });

  let validationSnapshot: ShipValidationMasterProvider = {
    equipShips: equipShips.value,
    shipTypes: shipTypes.value,
    exSlotEquipShips: exSlotEquipShips.value,
  };

  function syncValidationSnapshot(): void {
    validationSnapshot = {
      equipShips: equipShips.value,
      shipTypes: shipTypes.value,
      exSlotEquipShips: exSlotEquipShips.value,
    };
  }

  function applyMasterPayload(master: Master.Master): void {
    const nextItems: ItemMaster[] = [];
    for (let i = 0; i < (master.items?.length ?? 0); i += 1) {
      const item = new ItemMaster(master.items[i]);
      if (item.id) nextItems.push(item);
    }
    items.value = nextItems;

    const nextShips: ShipMaster[] = [];
    for (let i = 0; i < (master.ships?.length ?? 0); i += 1) {
      const ship = new ShipMaster(master.ships[i]);
      if (ship.id) nextShips.push(ship);
    }
    ships.value = nextShips;

    const nextEnemies: EnemyMaster[] = [];
    for (let i = 0; i < (master.enemies?.length ?? 0); i += 1) {
      const enemy = new EnemyMaster(master.enemies[i]);
      if (enemy.id) nextEnemies.push(enemy);
    }
    defaultEnemies.value = nextEnemies;

    exSlotEquipShips.value = master.api_mst_equip_exslot_ship ?? {};
    equipShips.value = master.api_mst_equip_ship ?? {};
    shipTypes.value = master.api_mst_stype ?? [];
    syncValidationSnapshot();
    worlds.value = master.worlds ?? [];
    maps.value = master.maps ?? [];
    cellInfos.value = master.cells ?? [];
    areaCount.value = master.area_count ?? 0;
  }

  function applyCellPayload(patterns: RawCell[]): void {
    const nextCells: CellMaster[] = [];
    for (let i = 0; i < patterns.length; i += 1) {
      nextCells.push(new CellMaster(patterns[i]));
    }
    cells.value = nextCells;
  }

  /**
   * ShipValidation のマスタプロバイダをこのストアへ接続する
   */
  function connectShipValidation(): void {
    syncValidationSnapshot();
    ShipValidation.configureMasterProvider(() => validationSnapshot);
  }

  async function loadMasterData(fetcher: MasterFetcher = defaultMasterFetcher): Promise<void> {
    loading.value = true;
    loadError.value = '';
    usedBackupMaster.value = false;

    const fetchAndApply = async (url: string): Promise<boolean> => {
      const response = await fetcher<Master.Master>(url);
      if (response.status !== 200 || !response.data) {
        return false;
      }
      applyMasterPayload(response.data);
      return true;
    };

    try {
      const ok = await fetchAndApply(MASTER_JSON_URL);
      if (ok) {
        completed.value = true;
        return;
      }
      throw new Error('master.json returned empty payload');
    } catch (error) {
      console.error(error);
      try {
        const okBackup = await fetchAndApply(BACKUP_MASTER_JSON_URL);
        if (okBackup) {
          usedBackupMaster.value = true;
          completed.value = true;
        } else {
          loadError.value = 'マスタデータの読み込みに失敗しました。';
        }
      } catch (backupError) {
        console.error(backupError);
        loadError.value = 'マスタデータの読み込みに失敗しました。';
      }
    } finally {
      loading.value = false;
    }
  }

  async function loadCellData(fetcher: MasterFetcher = defaultMasterFetcher): Promise<void> {
    cellsLoading.value = true;
    usedBackupCells.value = false;

    const fetchAndApply = async (url: string): Promise<void> => {
      const response = await fetcher<{ patterns: RawCell[] }>(url);
      if (response.data?.patterns) {
        applyCellPayload(response.data.patterns);
      }
    };

    try {
      await fetchAndApply(CELLS_JSON_URL);
      cellsLoaded.value = true;
    } catch (error) {
      console.error(error);
      try {
        await fetchAndApply(BACKUP_CELLS_JSON_URL);
        usedBackupCells.value = true;
        cellsLoaded.value = true;
      } catch (backupError) {
        console.error(backupError);
      }
    } finally {
      cellsLoading.value = false;
    }
  }

  return {
    siteVersion,
    items,
    ships,
    worlds,
    maps,
    cellInfos,
    cells,
    defaultEnemies,
    exSlotEquipShips,
    equipShips,
    shipTypes,
    areaCount,
    completed,
    cellsLoaded,
    loading,
    cellsLoading,
    loadError,
    usedBackupMaster,
    usedBackupCells,
    enemies,
    applyMasterPayload,
    applyCellPayload,
    connectShipValidation,
    loadMasterData,
    loadCellData,
  };
});
