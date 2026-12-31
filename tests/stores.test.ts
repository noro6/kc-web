import { deepEqual, equal, ok } from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';
import { createPinia, setActivePinia } from 'pinia';
import CalcManager from '../src/classes/calcManager';
import { FILE_COLORS } from '../src/classes/constants/ui';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import ShipValidation from '../src/classes/fleet/shipValidation';
import type * as Master from '../src/classes/interfaces/master';
import ItemMaster from '../src/classes/item/itemMaster';
import ItemStock from '../src/classes/item/itemStock';
import SaveData from '../src/classes/saveData/saveData';
import {
  formatBattleAreaLabel,
  getDeckLastBattleArea,
  type DeckRecord,
  type FolderRecord,
} from '../src/classes/saveData/saveDataRecord';
import SiteSetting from '../src/classes/siteSetting';
import TabSync from '../src/classes/tabSync';
import { inspectBackupStocks } from '../src/lib/backupActions';
import type { SaveDataDbLike, SettingDbLike, StockDbLike } from '../src/lib/database';
import { FILE_COLOR_PALETTE, resolveFileColor } from '../src/lib/fileColors';
import { useAreaManagerStore } from '../src/stores/areaManager';
import { useClipboardTrayStore } from '../src/stores/clipboardTray';
import { useItemPresetTrayStore } from '../src/stores/itemPresetTray';
import {
  BACKUP_CELLS_JSON_URL,
  BACKUP_MASTER_JSON_URL,
  CELLS_JSON_URL,
  MASTER_JSON_URL,
  useMasterStore,
} from '../src/stores/master';
import { useSaveDataStore } from '../src/stores/saveData';
import { useSettingStore } from '../src/stores/setting';
import { useStockStore } from '../src/stores/stock';

function createMemorySettingDb(initial?: SiteSetting, shouldThrow = false): {
  db: SettingDbLike;
  store: Map<string, SiteSetting>;
} {
  const store = new Map<string, SiteSetting>();
  if (initial) store.set('setting', initial);
  return {
    store,
    db: {
      setting: {
        async get(key) {
          if (shouldThrow) throw new Error('IndexedDB unavailable');
          return store.get(key);
        },
        async put(item, key) {
          if (shouldThrow) throw new Error('IndexedDB unavailable');
          store.set(key ?? item.id, item);
          return key ?? item.id;
        },
      },
    },
  };
}

function makeRecordTable<T extends { id: string }>(
  map: Map<string, T>,
  shouldThrow = false,
  onPut?: (item: T) => void,
) {
  return {
    async get(key: string): Promise<T | undefined> {
      if (shouldThrow) throw new Error('IndexedDB unavailable');
      return map.get(key);
    },
    async put(item: T, key?: string): Promise<string> {
      if (shouldThrow) throw new Error('IndexedDB unavailable');
      const k = key ?? item.id;
      map.set(k, item);
      onPut?.(item);
      return k;
    },
    async delete(key: string): Promise<void> {
      if (shouldThrow) throw new Error('IndexedDB unavailable');
      map.delete(key);
    },
    async toArray(): Promise<T[]> {
      if (shouldThrow) throw new Error('IndexedDB unavailable');
      return Array.from(map.values());
    },
    async clear(): Promise<void> {
      if (shouldThrow) throw new Error('IndexedDB unavailable');
      map.clear();
    },
    async bulkPut(items: T[]): Promise<void> {
      if (shouldThrow) throw new Error('IndexedDB unavailable');
      items.forEach((item) => {
        map.set(item.id, item);
        onPut?.(item);
      });
    },
    async bulkDelete(keys: string[]): Promise<void> {
      if (shouldThrow) throw new Error('IndexedDB unavailable');
      keys.forEach((key) => map.delete(key));
    },
  };
}

function createMemorySaveDataDb(options?: {
  legacyRoot?: SaveData;
  shouldThrow?: boolean;
}) {
  const legacyStore = new Map<string, SaveData>();
  const folders = new Map<string, FolderRecord>();
  const decks = new Map<string, DeckRecord>();
  const deckPuts: string[] = [];

  if (options?.legacyRoot) {
    legacyStore.set('root', options.legacyRoot);
  }

  const shouldThrow = !!options?.shouldThrow;
  const db: SaveDataDbLike = {
    savedata: {
      async get(key) {
        if (shouldThrow) throw new Error('IndexedDB unavailable');
        return legacyStore.get(key);
      },
      async put(item, key) {
        if (shouldThrow) throw new Error('IndexedDB unavailable');
        legacyStore.set(key ?? item.id, item);
        return key ?? item.id;
      },
    },
    folders: makeRecordTable<FolderRecord>(folders, shouldThrow),
    decks: makeRecordTable<DeckRecord>(decks, shouldThrow, (item) => deckPuts.push(item.id)),
  };

  return { db, legacyStore, folders, decks, deckPuts };
}

function createMemoryStockDb(): StockDbLike & { dump: Record<string, unknown[]> } {
  const dump: Record<string, unknown[]> = {
    items: [],
    ships: [],
    itemPresets: [],
    manualEnemies: [],
    outputHistories: [],
    quests: [],
  };

  const makeTable = <T>(name: string) => ({
    async toArray(): Promise<T[]> {
      return dump[name] as T[];
    },
    async clear(): Promise<void> {
      dump[name] = [];
    },
    async bulkAdd(items: T[]): Promise<void> {
      dump[name].push(...items);
    },
  });

  return {
    dump,
    items: makeTable('items'),
    ships: makeTable('ships'),
    itemPresets: makeTable('itemPresets'),
    manualEnemies: makeTable('manualEnemies'),
    outputHistories: makeTable('outputHistories'),
    quests: makeTable('quests'),
  };
}

function sampleMasterShip(id = 9999, type = 2): Master.MasterShip {
  return {
    id,
    album: 0,
    type,
    name: 'テスト駆逐艦',
    yomi: 'てすと',
    s_count: 3,
    slots: [0, 0, 0],
    final: 1,
    orig: id,
    ver: 0,
    range: 1,
    type2: 1,
    hp: 30,
    hp2: 30,
    max_hp: 35,
    fire: 50,
    torpedo: 80,
    anti_air: 50,
    armor: 50,
    luck: 10,
    max_luck: 50,
    min_scout: 10,
    scout: 40,
    min_asw: 20,
    asw: 60,
    min_avoid: 40,
    avoid: 80,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: 0,
    fuel: 15,
    ammo: 20,
    blueprints: 0,
    reports: 0,
    catapults: 0,
  };
}

function sampleMasterPayload(): Master.Master {
  return {
    items: [{ id: 101, type: 1, itype: 1, name: 'テスト小口径主砲' } as Master.MasterItem],
    ships: [sampleMasterShip(9999, 2)],
    enemies: [{ id: 1501, name: 'テスト敵艦', type: 2, hp: 20, fire: 5, armor: 5, aa: 0, slots: [], items: [] } as unknown as Master.MasterEnemy],
    worlds: [],
    maps: [],
    cells: [],
    api_mst_stype: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1] }],
    api_mst_equip_ship: {},
    api_mst_equip_exslot_ship: {},
    area_count: 5,
  };
}

describe('Pinia stores (Phase 1 / Dexie v6)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  after(() => {
    TabSync.close();
  });

  it('useMasterStore: 実マスタ読込・バックアップフォールバック・ShipValidation DI・手動敵上書き', async () => {
    const masterStore = useMasterStore();
    const stockStore = useStockStore();
    const prevProvider = ShipValidation.getMasterProvider();

    try {
      masterStore.connectShipValidation();

      const calls: string[] = [];
      await masterStore.loadMasterData(async <T>(url: string) => {
        calls.push(url);
        if (url === MASTER_JSON_URL) throw new Error('network down');
        return { status: 200, data: sampleMasterPayload() as unknown as T };
      });
      deepEqual(calls, [MASTER_JSON_URL, BACKUP_MASTER_JSON_URL]);
      equal(masterStore.completed, true);
      equal(masterStore.usedBackupMaster, true);
      equal(masterStore.ships.length, 1);
      equal(masterStore.items.length, 1);
      equal(masterStore.areaCount, 5);

      const ship = masterStore.ships[0] as ShipMaster;
      const gun = masterStore.items[0] as ItemMaster;
      equal(ShipValidation.isValidItem(ship, gun, 0), true);

      const overrideEnemy = new EnemyMaster({
        id: 1501,
        name: '上書き敵艦',
        type: 2,
        hp: 99,
        fire: 5,
        armor: 5,
        aa: 0,
        slots: [],
        items: [],
      } as unknown as Master.MasterEnemy);
      stockStore.manualEnemies = [overrideEnemy];
      equal(masterStore.enemies[0].name, '上書き敵艦');

      const cellCalls: string[] = [];
      await masterStore.loadCellData(async <T>(url: string) => {
        cellCalls.push(url);
        if (url === CELLS_JSON_URL) throw new Error('offline');
        return { status: 200, data: { patterns: [] } as unknown as T };
      });
      deepEqual(cellCalls, [CELLS_JSON_URL, BACKUP_CELLS_JSON_URL]);
      equal(masterStore.cellsLoaded, true);
      equal(masterStore.usedBackupCells, true);
    } finally {
      ShipValidation.configureMasterProvider(prevProvider);
    }
  });

  it('useSettingStore: 旧設定互換読込・初期作成・クランプ保存・DB エラー時フォールバック', async () => {
    const settingStore = useSettingStore();

    const legacy = { id: 'setting', themeDetail: 'deep-sea' } as SiteSetting;
    const { db } = createMemorySettingDb(legacy);
    await settingStore.loadSetting(db);
    equal(settingStore.settingLoadCompleted, true);
    equal(settingStore.disabledDatabase, false);
    equal(settingStore.setting.themeColor, 'blue');
    equal(settingStore.setting.themeMode, 'dark');

    await settingStore.patchSetting(
      {
        themeColor: 'red',
        themeMode: 'light',
        simulationCount: 9999999,
        popUpCount: 1,
        densityMode: 'comfortable',
        shipBannerStyle: 'banner',
      },
      db,
      false,
    );
    equal(settingStore.setting.themeDetail, 'pink');
    equal(settingStore.setting.simulationCount, 100000);
    equal(settingStore.setting.popUpCount, 10);
    equal(settingStore.setting.densityMode, 'comfortable');
    equal(settingStore.setting.shipBannerStyle, 'banner');

    const emptyMem = createMemorySettingDb();
    await settingStore.loadSetting(emptyMem.db);
    ok(emptyMem.store.has('setting'));

    // v6 移行時 10,000 回補正: 1) 10,000 以下（5,000）は 10,000 へ補正＆フラグ永続化
    const lowSimMem = createMemorySettingDb({ id: 'setting', simulationCount: 5000 } as SiteSetting);
    await settingStore.loadSetting(lowSimMem.db);
    equal(settingStore.setting.simulationCount, 10000);
    equal(settingStore.setting.simulationCountMigratedTo10k, true);
    equal(lowSimMem.store.get('setting')?.simulationCount, 10000);
    equal(lowSimMem.store.get('setting')?.simulationCountMigratedTo10k, true);

    // 2) 10,000 超（25,000）は維持＆フラグ永続化
    const highSimMem = createMemorySettingDb({ id: 'setting', simulationCount: 25000 } as SiteSetting);
    await settingStore.loadSetting(highSimMem.db);
    equal(settingStore.setting.simulationCount, 25000);
    equal(settingStore.setting.simulationCountMigratedTo10k, true);
    equal(highSimMem.store.get('setting')?.simulationCount, 25000);
    equal(highSimMem.store.get('setting')?.simulationCountMigratedTo10k, true);

    // 3) 移行後にユーザーが 3,000 へ変更して再読込した場合は維持される
    await settingStore.patchSetting({ simulationCount: 3000 }, lowSimMem.db, false);
    await settingStore.loadSetting(lowSimMem.db);
    equal(settingStore.setting.simulationCount, 3000);
    equal(settingStore.setting.simulationCountMigratedTo10k, true);

    const brokenMem = createMemorySettingDb(undefined, true);
    await settingStore.loadSetting(brokenMem.db);
    equal(settingStore.disabledDatabase, true);
    equal(settingStore.settingLoadCompleted, true);
  });

  it('useStockStore: 在籍差分算出と needShipStockDiff=false 抑止・tempStock 判定', async () => {
    const stockStore = useStockStore();
    const db = createMemoryStockDb();

    const makeShip = (uniqueId: number, level: number): ShipStock => {
      const s = new ShipStock();
      s.uniqueId = uniqueId;
      s.id = 1;
      s.level = level;
      return s;
    };

    await stockStore.updateShipStock([makeShip(101, 50), makeShip(102, 60)], db);
    equal(stockStore.shipStock.length, 2);
    equal(db.dump.ships.length, 2);

    await stockStore.updateShipStock([makeShip(101, 55), makeShip(103, 1)], db);
    equal(stockStore.shipStockDiff.newcomers.length, 1);
    equal(stockStore.shipStockDiff.diffs.length, 1);
    equal(stockStore.shipStockDiff.expulsionShips.length, 1);

    stockStore.setNeedShipStockDiff(false);
    await stockStore.updateShipStock([makeShip(200, 99)], db);
    equal(stockStore.needShipStockDiff, true);

    equal(stockStore.existsTempStock, false);
    stockStore.updateTempItemStock([new ItemStock(1)]);
    equal(stockStore.existsTempStock, true);
  });

  it('useStockStore: 連続した在籍保存が割り込まず、最後の変更が残る', async () => {
    const stockStore = useStockStore();
    let saved: ShipStock[] = [];
    const wait = () => new Promise<void>((resolve) => { setTimeout(resolve, 1); });
    const db = {
      ...createMemoryStockDb(),
      ships: {
        clear: async () => {
          await wait();
          saved = [];
        },
        bulkAdd: async (values: ShipStock[]) => {
          await wait();
          if (values.some((v) => saved.some((s) => s.uniqueId === v.uniqueId))) {
            throw new Error('ConstraintError');
          }
          saved = saved.concat(values);
        },
        toArray: async () => saved,
      },
    } as unknown as StockDbLike;

    const makeShip = (area: number): ShipStock => {
      const s = new ShipStock();
      s.uniqueId = 101;
      s.id = 1;
      s.area = area;
      return s;
    };

    await Promise.all([1, 2, 3].map((area) => stockStore.updateShipStock([makeShip(area)], db)));
    deepEqual(saved.map((v) => v.area), [3]);
  });

  it('useSaveDataStore: v5 自動移行・個別 CRUD・移動/循環防止・自動保存・Undo/Redo・競合検知', async () => {
    const saveDataStore = useSaveDataStore();
    const settingStore = useSettingStore();

    // 1. 旧 v5 savedata['root'] からの自動マイグレーション（旧レコード保持）
    const legacy = SaveData.createInitialSaveData();
    const legacyDeck = new SaveData('legacy-d1');
    legacyDeck.name = '旧編成';
    legacyDeck.remarks = '移行テスト';
    legacyDeck.manager = '{"k":1}';
    legacyDeck.isUnsaved = false;
    legacy.childItems[0].childItems.push(legacyDeck);

    const mem = createMemorySaveDataDb({ legacyRoot: legacy });
    await saveDataStore.loadSaveData(mem.db);
    equal(saveDataStore.migratedFromLegacy, true);
    equal(mem.legacyStore.has('root'), true);
    equal(saveDataStore.folders.length, 8); // 保存されたデータ + 7 海域
    ok(saveDataStore.decks.some((d) => d.id === 'legacy-d1' && d.name === '旧編成'));

    // 2. 読取専用フォルダは削除・移動不可、循環移動拒否
    const primary = saveDataStore.primarySavedFolder!;
    equal(await saveDataStore.deleteFolder(primary.id, mem.db), false);
    const folderA = await saveDataStore.createNewFolder('A', primary.id, mem.db);
    const folderB = await saveDataStore.createNewFolder('B', folderA.id, mem.db);
    equal(await saveDataStore.moveFolder(folderA.id, folderB.id, undefined, mem.db), false);

    // 3. 編成移動・複製・リネーム
    const file = await saveDataStore.createNewFile('E1攻略', folderA.id, mem.db);
    equal(await saveDataStore.moveDeck(file.id, folderB.id, 0, mem.db), true);
    equal(saveDataStore.decks.find((d) => d.id === file.id)?.folderId, folderB.id);
    equal(await saveDataStore.updateDeckMeta(file.id, { name: 'E1甲攻略', remarks: 'メモ' }, mem.db), true);

    const cloned = await saveDataStore.duplicateDeck(file.id, mem.db);
    ok(cloned);
    equal(await saveDataStore.deleteDeck(cloned.id, mem.db), true);

    // 4. 自動保存 OFF 時は DB 書込なし・isDeckEdited = true、Undo/Redo 動作
    settingStore.setting.enabledAutoSave = false;
    saveDataStore.activateDeck(file.id);
    const putsBefore = mem.deckPuts.length;
    const cm1 = new CalcManager();
    cm1.fleetInfo = new FleetInfo({ info: cm1.fleetInfo, admiralLevel: 110 });
    const r1 = await saveDataStore.commitCalcManagerUpdate(file.id, cm1, { db: mem.db });
    equal(r1.autoSaved, false);
    equal(mem.deckPuts.length, putsBefore);
    equal(saveDataStore.isDeckEdited(file.id), true);

    const cm2 = new CalcManager();
    cm2.fleetInfo = new FleetInfo({ info: cm2.fleetInfo, admiralLevel: 120 });
    await saveDataStore.commitCalcManagerUpdate(file.id, cm2, { db: mem.db });
    equal(saveDataStore.canUndo, true);
    const undone = await saveDataStore.undoDeck(file.id, mem.db);
    equal(undone?.fleetInfo.admiralLevel, 110);
    const redone = await saveDataStore.redoDeck(file.id, mem.db);
    equal(redone?.fleetInfo.admiralLevel, 120);

    // 5. ピンポイント他タブ同期: 別編成はサイレント反映、編集中同一編成は競合検知
    const otherRemote: DeckRecord = {
      id: 'remote-other',
      folderId: folderA.id,
      name: '別タブ編成',
      remarks: '',
      manager: '',
      color: 'blue lighten-3',
      order: 0,
      isUnsaved: false,
      isExternal: false,
      editedDate: Date.now(),
    };
    mem.decks.set(otherRemote.id, otherRemote);
    const silentRes = await saveDataStore.syncFromTabSync('decks', { targetId: otherRemote.id, action: 'upsert' }, mem.db);
    equal(silentRes.conflicted, false);
    ok(saveDataStore.decks.some((d) => d.id === 'remote-other'));

    const remoteSame = { ...mem.decks.get(file.id)!, name: '別タブで更新されたE1' };
    mem.decks.set(file.id, remoteSame);
    const conflictRes = await saveDataStore.syncFromTabSync('decks', { targetId: file.id, action: 'upsert' }, mem.db);
    equal(conflictRes.conflicted, true);
    ok(saveDataStore.conflictedDeckIds.includes(file.id));
    await saveDataStore.applyConflictedDeck(file.id, mem.db);
    equal(saveDataStore.decks.find((d) => d.id === file.id)?.name, '別タブで更新されたE1');
    equal(saveDataStore.conflictedDeckIds.length, 0);

    // 6. 自動保存 ON 時は該当 1 レコードのみ decks.put
    settingStore.setting.enabledAutoSave = true;
    mem.deckPuts.length = 0;
    const r2 = await saveDataStore.commitCalcManagerUpdate(file.id, cm2, { db: mem.db });
    equal(r2.autoSaved, true);
    deepEqual(mem.deckPuts, [file.id]);
    equal(saveDataStore.isDeckEdited(file.id), false);

    // 7. DB エラー耐性
    const broken = createMemorySaveDataDb({ shouldThrow: true });
    await saveDataStore.loadSaveData(broken.db);
    equal(settingStore.disabledDatabase, true);
    equal(saveDataStore.saveDataLoadCompleted, true);
  });

  it('fileColors: 全 24 色（旧 FILE_COLORS 18 色包含）が有効 HEX を返し、色指定作成・外部削除が動作する', async () => {
    equal(FILE_COLOR_PALETTE.length, 24);
    for (const color of FILE_COLORS) {
      ok(FILE_COLOR_PALETTE.some((entry) => entry.key === color), `missing legacy color: ${color}`);
    }
    for (const entry of FILE_COLOR_PALETTE) {
      const darkHex = resolveFileColor(entry.key, 'dark', 'folder');
      const lightHex = resolveFileColor(entry.key, 'light', 'deck');
      ok(/^#[0-9A-Fa-f]{6}$/.test(darkHex), `invalid dark hex for ${entry.key}: ${darkHex}`);
      ok(/^#[0-9A-Fa-f]{6}$/.test(lightHex), `invalid light hex for ${entry.key}: ${lightHex}`);
    }

    const saveDataStore = useSaveDataStore();
    const mem = createMemorySaveDataDb();
    await saveDataStore.loadSaveData(mem.db);

    const primary = saveDataStore.primarySavedFolder!;
    // 読取専用フォルダは変更拒否
    equal(await saveDataStore.updateFolderMeta(primary.id, { color: 'red lighten-1' }, mem.db), false);

    // 色指定での新規フォルダー作成
    const folder = await saveDataStore.createNewFolder('色テスト', primary.id, mem.db, 'emerald');
    equal(folder.color, 'emerald');
    equal(mem.folders.get(folder.id)?.color, 'emerald');

    equal(await saveDataStore.updateFolderMeta(folder.id, { name: '色変更済', color: 'pink lighten-2' }, mem.db), true);
    equal(saveDataStore.folders.find((f) => f.id === folder.id)?.color, 'pink lighten-2');
    equal(mem.folders.get(folder.id)?.color, 'pink lighten-2');

    // 外部データのみ一括削除され、通常編成は残る
    const normal = await saveDataStore.createNewFile('通常編成', folder.id, mem.db);
    const extDeck: DeckRecord = {
      id: 'ext-1',
      folderId: null,
      name: '外部テスト',
      remarks: '',
      manager: '',
      color: 'blue lighten-3',
      order: 0,
      isUnsaved: true,
      isExternal: true,
      editedDate: Date.now(),
    };
    saveDataStore.decks = [...saveDataStore.decks, extDeck];
    mem.decks.set(extDeck.id, extDeck);

    const removed = await saveDataStore.clearExternalDecks(mem.db);
    equal(removed, 1);
    equal(saveDataStore.externalDecks.length, 0);
    ok(saveDataStore.decks.some((d) => d.id === normal.id));
  });

  it('saveDataStore: 再帰ソート・履歴解放・非アクティブ/bulk 競合検知・saveCurrentDeck・saveDeckAs・タブ並替', async () => {
    const saveDataStore = useSaveDataStore();
    const mem = createMemorySaveDataDb();
    await saveDataStore.loadSaveData(mem.db);

    // mainDeck 未選択時に saveCurrentDeck が勝手に新規作成しないこと
    equal(await saveDataStore.saveCurrentDeck(mem.db), undefined);
    equal(saveDataStore.decks.length, 0);

    const root = saveDataStore.primarySavedFolder!;
    const subB = await saveDataStore.createNewFolder('B', root.id, mem.db);
    const subA = await saveDataStore.createNewFolder('A', root.id, mem.db);
    const deck10 = await saveDataStore.createNewFile('編成10', subA.id, mem.db);
    const deck2 = await saveDataStore.createNewFile('編成2', subA.id, mem.db);
    await saveDataStore.moveFolder(subB.id, root.id, 0, mem.db);
    await saveDataStore.moveDeck(deck10.id, subA.id, 0, mem.db);

    // 再帰ソートでサブフォルダー配下の編成も自然順になること
    await saveDataStore.sortFolderByName(root.id, mem.db);
    const rootChildren = saveDataStore.getChildFolders(root.id).map((f) => f.name);
    ok(rootChildren.indexOf('A') < rootChildren.indexOf('B'));
    deepEqual(
      saveDataStore.getChildDecks(subA.id).map((d) => d.name),
      ['編成2', '編成10'],
    );

    // 履歴を持たせて deleteFolder したとき deckHistories から削除されること
    const cm1 = new CalcManager();
    cm1.fleetInfo = new FleetInfo({ admiralLevel: 100 });
    const cm2 = new CalcManager();
    cm2.fleetInfo = new FleetInfo({ admiralLevel: 120 });
    await saveDataStore.commitCalcManagerUpdate(deck10.id, cm1, { db: mem.db });
    await saveDataStore.commitCalcManagerUpdate(deck10.id, cm2, { db: mem.db });
    ok(saveDataStore.deckHistories.has(deck10.id));

    await saveDataStore.deleteFolder(subA.id, mem.db);
    equal(saveDataStore.deckHistories.has(deck10.id), false);
    equal(saveDataStore.deckHistories.has(deck2.id), false);

    // タブ並替・未保存作成・saveDeckAs（未保存→保存格上げ & 保存済み→別名複製）
    const u1 = await saveDataStore.createUnsavedDeck('一時A', mem.db);
    const u2 = await saveDataStore.createUnsavedDeck('一時B', mem.db);
    saveDataStore.reorderActiveTabs([u2.id, u1.id]);
    deepEqual(saveDataStore.activeDeckIds.slice(0, 2), [u2.id, u1.id]);

    const promoted = await saveDataStore.saveDeckAs(u1.id, {
      name: '格上げ編成',
      remarks: 'メモ',
      color: 'emerald',
      folderId: subB.id,
    }, mem.db);
    ok(promoted);
    equal(promoted.id, u1.id);
    equal(promoted.isUnsaved, false);
    equal(promoted.folderId, subB.id);
    equal(promoted.color, 'emerald');

    const duplicated = await saveDataStore.saveDeckAs(promoted.id, {
      name: '別名コピー',
      remarks: 'コピーメモ',
      color: 'rose',
      folderId: subB.id,
    }, mem.db);
    ok(duplicated);
    ok(duplicated.id !== promoted.id);
    equal(duplicated.name, '別名コピー');
    equal(duplicated.folderId, subB.id);

    // 非アクティブでも編集中なら upsert で競合検知、未編集なら履歴破棄
    await saveDataStore.commitCalcManagerUpdate(promoted.id, cm1, { db: mem.db });
    await saveDataStore.commitCalcManagerUpdate(duplicated.id, cm1, { db: mem.db });
    await saveDataStore.saveDeck(duplicated.id, mem.db);
    equal(saveDataStore.isDeckEdited(promoted.id), true);
    equal(saveDataStore.isDeckEdited(duplicated.id), false);
    ok(saveDataStore.deckHistories.has(duplicated.id));

    saveDataStore.activateDeck(u2.id); // promoted を非アクティブ化
    const remotePromoted = { ...mem.decks.get(promoted.id)!, manager: '{"remote":1}', editedDate: Date.now() + 100 };
    mem.decks.set(promoted.id, remotePromoted);
    const conflictUpsert = await saveDataStore.syncFromTabSync('decks', { targetId: promoted.id, action: 'upsert' }, mem.db);
    equal(conflictUpsert.conflicted, true);
    ok(saveDataStore.conflictedDeckIds.includes(promoted.id));

    const remoteDup = { ...mem.decks.get(duplicated.id)!, name: '同期済コピー' };
    mem.decks.set(duplicated.id, remoteDup);
    const syncClean = await saveDataStore.syncFromTabSync('decks', { targetId: duplicated.id, action: 'upsert' }, mem.db);
    equal(syncClean.conflicted, false);
    equal(saveDataStore.deckHistories.has(duplicated.id), false);
    equal(saveDataStore.decks.find((d) => d.id === duplicated.id)?.name, '同期済コピー');

    // bulk 同期でも編集中編成が保護されること
    saveDataStore.dismissConflictedDeck(promoted.id);
    const localPromotedManager = saveDataStore.decks.find((d) => d.id === promoted.id)?.manager;
    const bulkRes = await saveDataStore.syncFromTabSync('decks', { action: 'bulk' }, mem.db);
    equal(bulkRes.conflicted, true);
    ok(saveDataStore.conflictedDeckIds.includes(promoted.id));
    equal(saveDataStore.decks.find((d) => d.id === promoted.id)?.manager, localPromotedManager);
  });

  it('saveDataRecord ヘルパーと inspectBackupStocks が空配列・海域ラベルを正しく扱う', () => {
    equal(getDeckLastBattleArea(''), 0);
    equal(getDeckLastBattleArea('invalid json'), 0);
    equal(getDeckLastBattleArea(JSON.stringify({ battleInfo: { fleets: [{ area: 15 }, { area: 55 }] } })), 55);
    equal(formatBattleAreaLabel(0), '');
    equal(formatBattleAreaLabel(55), '#5-5');
    equal(formatBattleAreaLabel(623), '#E-3');

    const emptyStocks = inspectBackupStocks({
      ver: 4,
      shipStock: '[]',
      itemStock: '[]',
    });
    equal(emptyStocks.hasShips, false);
    equal(emptyStocks.hasItems, false);
    equal(emptyStocks.shipCount, 0);
    equal(emptyStocks.itemCount, 0);

    const legacyV1 = inspectBackupStocks({ ver: 1, shipStock: '[]', itemStock: '[]' });
    equal(legacyV1.hasShips, false);
    equal(legacyV1.hasItems, false);
  });

  it('closeAllActiveTabs: 保存済み通常タブはデータ維持で閉じ、未保存は削除、外部データは残る', async () => {
    const saveDataStore = useSaveDataStore();
    const mem = createMemorySaveDataDb();
    await saveDataStore.loadSaveData(mem.db);

    const saved = await saveDataStore.createNewFile('保存済タブ', undefined, mem.db);
    const unsaved = await saveDataStore.createUnsavedDeck('未保存タブ', mem.db);
    const extDeck: DeckRecord = {
      id: 'ext-keep',
      folderId: null,
      name: '外部データ',
      remarks: '',
      manager: '',
      color: 'blue lighten-3',
      order: 0,
      isUnsaved: true,
      isExternal: true,
      editedDate: Date.now(),
    };
    saveDataStore.decks = [...saveDataStore.decks, extDeck];
    mem.decks.set(extDeck.id, extDeck);
    saveDataStore.activateDeck(extDeck.id);
    saveDataStore.activateDeck(saved.id);

    const closed = await saveDataStore.closeAllActiveTabs({ db: mem.db });
    equal(closed, 2);
    deepEqual(saveDataStore.activeDeckIds, [extDeck.id]);
    equal(saveDataStore.mainDeckId, extDeck.id);
    ok(saveDataStore.decks.some((d) => d.id === saved.id));
    equal(saveDataStore.decks.some((d) => d.id === unsaved.id), false);
    equal(mem.decks.has(unsaved.id), false);
    ok(saveDataStore.decks.some((d) => d.id === extDeck.id));

    // includeExternal: true で activeDeckIds 未登録の外部データも含めて削除されること
    const extOrphan: DeckRecord = {
      id: 'ext-orphan',
      folderId: null,
      name: '外部データ2',
      remarks: '',
      manager: '',
      color: 'blue lighten-3',
      order: 10,
      isUnsaved: true,
      isExternal: true,
      editedDate: Date.now(),
    };
    saveDataStore.decks = [...saveDataStore.decks, extOrphan];
    mem.decks.set(extOrphan.id, extOrphan);

    const closedAll = await saveDataStore.closeAllActiveTabs({ includeExternal: true, db: mem.db });
    equal(closedAll, 2);
    equal(saveDataStore.externalDecks.length, 0);
    equal(mem.decks.has(extDeck.id), false);
    equal(mem.decks.has(extOrphan.id), false);
    ok(saveDataStore.decks.some((d) => d.id === saved.id));
  });

  it('useItemPresetTrayStore と useClipboardTrayStore は相互排他で動作する', () => {
    const presetTray = useItemPresetTrayStore();
    const clipboardTray = useClipboardTrayStore();

    presetTray.openForShip(0, 2);
    equal(presetTray.drawerOpen, true);
    equal(clipboardTray.drawerOpen, false);
    equal(presetTray.scopeFilter, 'ship');
    deepEqual(presetTray.target, { kind: 'ship', fleetIndex: 0, shipIndex: 2 });

    // AACI タブを開いたまま別艦へ切り替えるとタブを維持する
    presetTray.setActiveTab('aaci');
    presetTray.openForShip(0, 3);
    equal(presetTray.activeTab, 'aaci');
    deepEqual(presetTray.target, { kind: 'ship', fleetIndex: 0, shipIndex: 3 });

    // クリップボードを開くとプリセットトレイが閉じる
    clipboardTray.openShipTab({ fleetIndex: 0, shipIndex: 1 });
    equal(clipboardTray.drawerOpen, true);
    equal(presetTray.drawerOpen, false);
    equal(presetTray.target, null);
    equal(presetTray.activeTab, 'user');

    // 基地プリセットを開くとクリップボードが閉じ、scope が airbase になる
    presetTray.openForAirbase(1);
    equal(presetTray.drawerOpen, true);
    equal(clipboardTray.drawerOpen, false);
    equal(presetTray.scopeFilter, 'airbase');
    deepEqual(presetTray.target, { kind: 'airbase', airbaseIndex: 1 });

    // toggleDrawer でクリップボードを開いた場合もプリセットトレイが閉じる
    clipboardTray.toggleDrawer('fleet');
    equal(clipboardTray.drawerOpen, true);
    equal(clipboardTray.activeTab, 'fleet');
    equal(presetTray.drawerOpen, false);
  });

  it('useStockStore.replaceCollection は transaction 対応 DB でアトミックに置換し、呼び出し後の配列変更に影響されない', async () => {
    const stockStore = useStockStore();
    const events: string[] = [];
    let storedShips: ShipStock[] = [];
    const shipsTable = {
      async toArray() { return storedShips; },
      async clear() {
        events.push('clear');
        storedShips = [];
      },
      async bulkAdd(items: ShipStock[]) {
        events.push('bulkAdd');
        storedShips = items;
      },
    };
    const db: StockDbLike & {
      transaction: (mode: string, table: unknown, scope: () => Promise<void>) => Promise<void>;
    } = {
      items: { toArray: async () => [], clear: async () => {}, bulkAdd: async () => {} },
      ships: shipsTable,
      itemPresets: { toArray: async () => [], clear: async () => {}, bulkAdd: async () => {} },
      manualEnemies: { toArray: async () => [], clear: async () => {}, bulkAdd: async () => {} },
      outputHistories: { toArray: async () => [], clear: async () => {}, bulkAdd: async () => {} },
      quests: { toArray: async () => [], clear: async () => {}, bulkAdd: async () => {} },
      async transaction(mode, _table, scope) {
        events.push(`tx-start:${mode}`);
        await scope();
        events.push('tx-end');
      },
    };

    const s1 = new ShipStock();
    s1.id = 1;
    s1.uniqueId = 10;
    s1.area = 2;
    const input = [s1];
    const p = stockStore.updateShipStock(input, db);
    // 呼び出し直後に元オブジェクトを破壊しても保存結果には反映されないこと
    s1.area = 9;
    await p;

    deepEqual(events, ['tx-start:rw', 'clear', 'bulkAdd', 'tx-end']);
    equal(storedShips.length, 1);
    equal(storedShips[0].area, 2);
  });

  it('useAreaManagerStore は NaN/maxArea<=0・外部 area 変更・構造変化時の drag 解除を安全に扱う', () => {
    const store = useAreaManagerStore();
    store.setActiveTargetArea(3, 0);
    equal(store.activeTargetArea, 0);
    store.setActiveTargetArea(Number.NaN, 5);
    equal(store.activeTargetArea, 1);
    store.setActiveTargetArea(99, 5);
    equal(store.activeTargetArea, 5);

    const s1 = new ShipStock();
    s1.id = 1;
    s1.uniqueId = 1;
    s1.area = 0;
    const s2 = new ShipStock();
    s2.id = 2;
    s2.uniqueId = 2;
    s2.area = 1;
    const fp = '2:1-1,2-2';

    store.syncStockFingerprint(fp, '0,1');
    store.recordSnapshotBeforeEdit([s1, s2], fp);
    store.markExpectedAreas([
      { ...s1, area: 2 } as ShipStock,
      s2,
    ]);
    // 自操作で記録した area 変化では Undo 履歴が残る
    store.syncStockFingerprint(fp, '2,1');
    equal(store.canUndo, true);

    // 外部（他タブや別ダイアログ）で area のみ変更されたら Undo 履歴を破棄する
    store.syncStockFingerprint(fp, '2,3');
    equal(store.canUndo, false);

    // 構造変化時は drag 状態も解除される
    const dragSrc = [0, 1];
    store.startDrag(dragSrc, 1, 'board');
    dragSrc.push(999);
    deepEqual(store.draggingStockIndices, [0, 1]);
    store.syncStockFingerprint('1:1-1', '2');
    equal(store.isDragging, false);
  });

  it('useStockStore.setShipStockState は slots=[] と同一マスタ搭載数を差分なしと判定し、増設時は差分検知する', () => {
    const masterStore = useMasterStore();
    const stockStore = useStockStore();
    masterStore.ships = [
      new ShipMaster({
        ...sampleMasterShip(9999, 2),
        s_count: 3,
        slots: [18, 12, 6],
      }),
    ];

    const oldStock = new ShipStock();
    oldStock.uniqueId = 100;
    oldStock.id = 9999;
    oldStock.level = 50;
    oldStock.exp = 100000;
    oldStock.slots = [];

    const sameStock = new ShipStock();
    sameStock.uniqueId = 100;
    sameStock.id = 9999;
    sameStock.level = 50;
    sameStock.exp = 100000;
    sameStock.slots = [18, 12, 6];

    stockStore.setNeedShipStockDiff(true);
    stockStore.setShipStockState([oldStock]);
    stockStore.setNeedShipStockDiff(true);
    stockStore.setShipStockState([sameStock]);
    equal(stockStore.shipStockDiff.diffs.length, 0);

    const expandedStock = new ShipStock();
    expandedStock.uniqueId = 100;
    expandedStock.id = 9999;
    expandedStock.level = 50;
    expandedStock.exp = 100000;
    expandedStock.slots = [20, 12, 6];

    stockStore.setNeedShipStockDiff(true);
    stockStore.setShipStockState([expandedStock]);
    equal(stockStore.shipStockDiff.diffs.length, 1);
  });

  it('useSaveDataStore.createImportedDeck が外部データ / 展開編成を未保存ルートに作成しアクティブ化する', async () => {
    const saveDataStore = useSaveDataStore();
    const { db, decks } = createMemorySaveDataDb();
    await saveDataStore.loadSaveData(db);

    const extDeck = await saveDataStore.createImportedDeck({
      name: 'URL共有編成',
      remarks: 'URLメモ',
      manager: '{"dummy":1}',
      isExternal: true,
      db,
    });
    equal(extDeck.folderId, null);
    equal(extDeck.isUnsaved, true);
    equal(extDeck.isExternal, true);
    equal(extDeck.name, 'URL共有編成');
    equal(extDeck.remarks, 'URLメモ');
    equal(saveDataStore.mainDeckId, extDeck.id);
    ok(saveDataStore.activeDeckIds.includes(extDeck.id));
    ok(decks.has(extDeck.id));

    const presetDeck = await saveDataStore.createImportedDeck({
      name: '',
      manager: '{"dummy":2}',
      isExternal: false,
      db,
    });
    equal(presetDeck.folderId, null);
    equal(presetDeck.isUnsaved, true);
    equal(presetDeck.isExternal, false);
    equal(presetDeck.name, '外部データ');
    equal(saveDataStore.mainDeckId, presetDeck.id);
    ok(decks.has(presetDeck.id));
  });

  it('useSaveDataStore の appendLegacySaveDataFolder と一括移動・色変更・一括削除が正しく動作し読取専用を保護する', async () => {
    const saveDataStore = useSaveDataStore();
    const { db, folders, decks } = createMemorySaveDataDb();
    await saveDataStore.loadSaveData(db);

    const rootFolder = saveDataStore.primarySavedFolder!;
    const destFolder = await saveDataStore.createNewFolder('移動先', rootFolder.id, db);
    const parentFolder = await saveDataStore.createNewFolder('親', rootFolder.id, db);
    const childFolder = await saveDataStore.createNewFolder('子', parentFolder.id, db);
    const deckInParent = await saveDataStore.createNewFile('親内編成', parentFolder.id, db);
    const deckInRoot = await saveDataStore.createNewFile('ルート直下編成', rootFolder.id, db);

    // appendLegacySaveDataFolder: 既存 ID と衝突しない新規サブツリー追記
    const legacy = new SaveData(rootFolder.id);
    legacy.isDirectory = true;
    legacy.name = 'v1引き継ぎ';
    const legacyChild = new SaveData(deckInRoot.id);
    legacyChild.name = '旧編成A';
    legacyChild.manager = '{}';
    legacy.childItems.push(legacyChild);

    const appended = await saveDataStore.appendLegacySaveDataFolder(legacy, rootFolder.id, db);
    equal(appended.folderCount, 1);
    equal(appended.deckCount, 1);
    ok(appended.rootFolderId !== rootFolder.id);
    ok(folders.has(appended.rootFolderId));

    // bulkUpdateColor: 読取専用フォルダーをスキップ
    const colorCount = await saveDataStore.bulkUpdateColor({
      folderIds: [rootFolder.id, parentFolder.id],
      deckIds: [deckInRoot.id],
      color: 'teal lighten-1',
    }, db);
    equal(colorCount, 2);
    equal(saveDataStore.folders.find((f) => f.id === rootFolder.id)?.color, 'yellow lighten-1');
    equal(saveDataStore.folders.find((f) => f.id === parentFolder.id)?.color, 'teal lighten-1');
    equal(saveDataStore.decks.find((d) => d.id === deckInRoot.id)?.color, 'teal lighten-1');

    // bulkMoveItems: 循環移動・読取専用・親同時選択の冗長子を保護
    const moved = await saveDataStore.bulkMoveItems({
      folderIds: [rootFolder.id, parentFolder.id, childFolder.id],
      deckIds: [deckInParent.id, deckInRoot.id],
      destFolderId: destFolder.id,
    }, db);
    equal(moved.movedFolders, 1);
    equal(moved.movedDecks, 1);
    equal(saveDataStore.folders.find((f) => f.id === parentFolder.id)?.parentId, destFolder.id);
    equal(saveDataStore.folders.find((f) => f.id === childFolder.id)?.parentId, parentFolder.id);
    equal(saveDataStore.decks.find((d) => d.id === deckInParent.id)?.folderId, parentFolder.id);
    equal(saveDataStore.decks.find((d) => d.id === deckInRoot.id)?.folderId, destFolder.id);

    // bulkDeleteItems: 読取専用を保護しつつサブツリー配下を全削除
    const deleted = await saveDataStore.bulkDeleteItems({
      folderIds: [rootFolder.id, parentFolder.id],
      deckIds: [deckInRoot.id],
    }, db);
    equal(deleted.deletedFolders, 2);
    equal(deleted.deletedDecks, 2);
    ok(folders.has(rootFolder.id));
    equal(folders.has(parentFolder.id), false);
    equal(folders.has(childFolder.id), false);
    equal(decks.has(deckInParent.id), false);
    equal(decks.has(deckInRoot.id), false);
  });
});
