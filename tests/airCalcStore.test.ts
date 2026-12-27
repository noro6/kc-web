import { equal, ok } from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, it } from 'node:test';
import { createPinia, setActivePinia } from 'pinia';
import { computed } from 'vue';
import { extractSimulationInput } from '../src/classes/aerialCombat/simulationRunner';
import Airbase from '../src/classes/airbase/airbase';
import AirbaseInfo from '../src/classes/airbase/airbaseInfo';
import CalcManager from '../src/classes/calcManager';
import { AB_MODE, FORMATION } from '../src/classes/const';
import BattleInfo from '../src/classes/enemy/battleInfo';
import Enemy from '../src/classes/enemy/enemy';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import { serializeCalcManagerToString, type DeckRecord } from '../src/classes/saveData/saveDataRecord';
import TabSync from '../src/classes/tabSync';
import { AirCalcWorkerClient } from '../src/lib/airCalcWorkerClient';
import type { SaveDataDbLike } from '../src/lib/database';
import { FLEET_TYPE } from '../src/classes/const';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import type { MasterShip } from '../src/classes/interfaces/master';
import { renewBattleReferences, renewFleetReferences, useAirCalcStore } from '../src/stores/airCalc';

function makeShipMaster(partial: Partial<MasterShip>): ShipMaster {
  return new ShipMaster({
    id: 1,
    album: 1,
    type: 2,
    name: 'A',
    yomi: 'あ',
    s_count: (partial.slots ?? []).length,
    slots: [],
    final: 1,
    orig: 1,
    ver: 1,
    range: 1,
    type2: 1,
    hp: 30,
    hp2: 35,
    max_hp: 40,
    fire: 50,
    torpedo: 50,
    anti_air: 50,
    armor: 50,
    luck: 10,
    max_luck: 50,
    min_scout: 10,
    scout: 30,
    min_asw: 20,
    asw: 60,
    min_avoid: 30,
    avoid: 70,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: 1,
    fuel: 15,
    ammo: 20,
    blueprints: 0,
    reports: 0,
    catapults: 0,
    ...partial,
  });
}
import { useMasterStore } from '../src/stores/master';
import { useSaveDataStore } from '../src/stores/saveData';
import { useSettingStore } from '../src/stores/setting';

const DECK_ID = 'deck-1';

type DifficultyLevel = AirbaseInfo['difficultyLevel'];

function makeManager(difficultyLevel: DifficultyLevel = 0): CalcManager {
  const manager = new CalcManager();
  manager.airbaseInfo = new AirbaseInfo({ info: manager.airbaseInfo, difficultyLevel });
  manager.battleInfo = new BattleInfo({
    battleCount: 3,
    fleets: [new EnemyFleet(), new EnemyFleet(), new EnemyFleet()],
  });
  return manager;
}

function makeDeck(id: string, difficultyLevel: DifficultyLevel = 0): DeckRecord {
  return {
    id,
    folderId: null,
    name: id,
    remarks: '',
    manager: serializeCalcManagerToString(makeManager(difficultyLevel), id),
    color: 'blue lighten-3',
    order: 0,
    isUnsaved: false,
    isExternal: false,
    editedDate: 1,
  };
}

/** 他タブが書き込んだ DB の代わり */
function makeRemoteDb(decks: DeckRecord[]): SaveDataDbLike {
  return {
    folders: { toArray: async () => [] },
    decks: {
      get: async (id: string) => decks.find((d) => d.id === id),
      toArray: async () => decks,
    },
  } as unknown as SaveDataDbLike;
}

async function setup(options: { autoSave: boolean; decks?: DeckRecord[] }) {
  const settingStore = useSettingStore();
  const saveDataStore = useSaveDataStore();
  const airCalcStore = useAirCalcStore();
  settingStore.setting.enabledAutoSave = options.autoSave;
  settingStore.setting.simulationCount = 100;
  settingStore.setDisabledDatabase(true); // このタブからの DB 書込は対象外
  useMasterStore().completed = true;
  saveDataStore.decks = options.decks ?? [makeDeck(DECK_ID)];
  saveDataStore.activateDeck(DECK_ID);
  await airCalcStore.syncMainDeck();

  const edit = (difficultyLevel: DifficultyLevel): Promise<void> => airCalcStore.updateAirbase(
    new AirbaseInfo({ info: airCalcStore.calcManager.airbaseInfo, difficultyLevel }),
  );
  const level = (): number => airCalcStore.calcManager.airbaseInfo.difficultyLevel;
  const historyCount = (): number => saveDataStore.deckHistories.get(DECK_ID)?.items.length ?? 0;
  const savedLevel = (): number => JSON.parse(
    saveDataStore.decks.find((d) => d.id === DECK_ID)!.manager,
  ).airbaseInfo.difficultyLevel;
  return { settingStore, saveDataStore, airCalcStore, edit, level, historyCount, savedLevel };
}

describe('useAirCalcStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  after(() => {
    TabSync.close();
  });

  it('計算中に戦闘を切り替えても、直前の編集が履歴と自動保存に残る', async () => {
    const { saveDataStore, airCalcStore, edit, historyCount, savedLevel } = await setup({ autoSave: true });

    const editing = edit(3);
    const switching = airCalcStore.setMainBattle(0);
    await Promise.all([editing, switching]);

    equal(historyCount(), 2);
    equal(saveDataStore.canUndo, true);
    equal(savedLevel(), 3);
  });

  it('計算が終わると、基地の結果を参照する computed へ変更が伝わる', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const master = new ItemMaster({ id: 169, name: 'attacker', type: 47, itype: 37, torpedo: 10, antiAir: 2 });
    const airbase = new Airbase({ items: [new Item({ master, slot: 18 })], mode: AB_MODE.BATTLE });

    const firstAirbase = computed(() => airCalcStore.calcManager.airbaseInfo.airbases[0]);
    const recorded = computed(() => firstAirbase.value.items[0].slotHistogram.reduce((acc, v) => acc + (v || 0), 0));

    const editing = airCalcStore.updateAirbase(
      new AirbaseInfo({ info: airCalcStore.calcManager.airbaseInfo, airbases: [airbase, new Airbase(), new Airbase()] }),
    );
    equal(recorded.value, 0); // 計算前に一度描画された状態
    await editing;
    ok(recorded.value > 0);
    ok(firstAirbase.value instanceof Airbase);
  });

  it('連続で編集しても、履歴が 1 件ずつ残る', async () => {
    const { airCalcStore, edit, level, historyCount, savedLevel } = await setup({ autoSave: true });

    await Promise.all([edit(1), edit(2), edit(3)]);
    equal(historyCount(), 4);
    equal(savedLevel(), 3);

    await airCalcStore.undo();
    equal(level(), 2);
  });

  it('自動保存・手動保存・情報変更では再読込せず、編集と履歴と表示戦闘を保つ', async () => {
    const { settingStore, saveDataStore, airCalcStore, edit, level, historyCount } = await setup({ autoSave: true });
    await airCalcStore.setMainBattle(0);
    await edit(1);
    await airCalcStore.syncMainDeck();
    equal(airCalcStore.calcManager.mainBattle, 0);
    equal(historyCount(), 2);

    settingStore.setting.enabledAutoSave = false;
    await edit(3);
    await saveDataStore.updateDeckMeta(DECK_ID, { remarks: 'メモ' });
    await airCalcStore.syncMainDeck();
    equal(level(), 3);
    equal(historyCount(), 3);
    equal(saveDataStore.isDeckEdited(DECK_ID), true);

    await saveDataStore.saveDeck(DECK_ID);
    await airCalcStore.syncMainDeck();
    equal(level(), 3);
    equal(historyCount(), 3);
    equal(saveDataStore.isDeckEdited(DECK_ID), false);
    equal(airCalcStore.calcManager.mainBattle, 0);
  });

  it('他タブの更新は再読込し、無関係な一括同期では再読込しない', async () => {
    const other = makeDeck('deck-2');
    const { settingStore, saveDataStore, airCalcStore, edit, level, historyCount } = await setup({
      autoSave: true,
      decks: [makeDeck(DECK_ID), other],
    });
    await edit(1);
    settingStore.setDisabledDatabase(false);

    const local = saveDataStore.decks.find((d) => d.id === DECK_ID)!;
    const movedOther = { ...other, order: 10, editedDate: 2 };
    await saveDataStore.syncFromTabSync('decks', { action: 'bulk' }, makeRemoteDb([local, movedOther]));
    await airCalcStore.syncMainDeck();
    equal(level(), 1);
    equal(historyCount(), 2);

    const remote = { ...makeDeck(DECK_ID, 3), editedDate: local.editedDate + 1 };
    await saveDataStore.syncFromTabSync('decks', { action: 'upsert', targetId: DECK_ID }, makeRemoteDb([remote, movedOther]));
    await airCalcStore.syncMainDeck();
    equal(level(), 3);
    equal(historyCount(), 1);
  });

  it('計算画面を開かずにメイン編成を切り替えた場合、Undo は切替後の編成に効く', async () => {
    const { saveDataStore, airCalcStore, edit, level, historyCount } = await setup({
      autoSave: false,
      decks: [makeDeck(DECK_ID), makeDeck('deck-2')],
    });
    await edit(1);
    saveDataStore.activateDeck('deck-2');
    await airCalcStore.syncMainDeck();
    await edit(2);

    saveDataStore.activateDeck(DECK_ID); // syncMainDeck を呼ばない = 計算画面が開かれていない
    equal(await airCalcStore.undo(), true);
    equal(airCalcStore.loadedDeckId, DECK_ID);
    equal(level(), 0);
    equal(historyCount(), 2);
    equal(saveDataStore.isDeckEdited('deck-2'), true);
    equal(saveDataStore.deckHistories.get('deck-2')?.index, 1);
  });

  it('renewFleetReferences で艦隊・艦娘・装備・連合艦隊の参照を更新する', () => {
    const master = makeShipMaster({ id: 1, name: 'A', type: 2, slots: [0, 0], s_count: 2 });
    const item = new Item({ master: new ItemMaster({ id: 2, name: 'gun', type: 1, itype: 1 }) });
    const info = new FleetInfo({
      isUnion: true,
      fleetType: FLEET_TYPE.CTF,
      fleets: [new Fleet({ ships: [new Ship({ master, items: [item] })] }), new Fleet()],
    });

    const renewed = renewFleetReferences(info);
    ok(renewed !== info);
    ok(renewed.fleets[0] !== info.fleets[0]);
    ok(renewed.fleets[0].ships[0] !== info.fleets[0].ships[0]);
    ok(renewed.fleets[0].ships[0].items[0] !== info.fleets[0].ships[0].items[0]);
    ok(renewed.unionFleet !== info.unionFleet);
    equal(renewed.unionFleet?.ships[0], renewed.fleets[0].ships[0]);
  });

  for (const isUnion of [false, true]) {
    it(`再計算を繰り返しても、艦娘の装備へ計算結果が反映される（${isUnion ? '連合' : '通常'}艦隊）`, async () => {
      const { airCalcStore } = await setup({ autoSave: false });
      const master = makeShipMaster({ id: 1, name: 'A', type: 11, slots: [18], s_count: 1 });
      const plane = new ItemMaster({ id: 16, name: 'attacker', type: 8, itype: 8, torpedo: 5 });
      const makeFleet = () => new Fleet({
        ships: [new Ship({ master, items: [new Item({ master: plane, slot: 18 })] })],
      });
      const recorded = (fleetIndex: number): number => airCalcStore.calcManager.fleetInfo
        .fleets[fleetIndex].ships[0].items[0].slotHistogram.reduce((acc, v) => acc + (v || 0), 0);

      await airCalcStore.updateFleet(new FleetInfo({
        isUnion,
        fleetType: isUnion ? FLEET_TYPE.CTF : FLEET_TYPE.SINGLE,
        fleets: [makeFleet(), makeFleet()],
      }));
      equal(recorded(0), 100);

      // 記録回数は計算回数と一致するため、古い結果が残っていれば検出できる
      for (const count of [300, 500]) {
        equal(await airCalcStore.runCalculation({ count, recordHistory: false }), true);
        equal(recorded(0), count);
        if (isUnion) equal(recorded(1), count);
        const { mainFleet } = airCalcStore.calcManager.fleetInfo;
        const shipItems = mainFleet.ships.flatMap((ship) => ship.items);
        ok(mainFleet.allPlanes.length > 0);
        ok(mainFleet.allPlanes.every((item) => shipItems.includes(item)));
      }
    });
  }

  it('艦娘・艦隊クリップボードの追加・削除・クリアが動作する', () => {
    const airCalcStore = useAirCalcStore();
    const ship = new Ship({ master: makeShipMaster({ id: 1, name: 'A', type: 2 }) });
    const fleet = new Fleet({ ships: [ship] });

    airCalcStore.pushTempShip(ship);
    equal(airCalcStore.tempShipList.length, 1);
    airCalcStore.deleteTempShip(0);
    equal(airCalcStore.tempShipList.length, 0);
    airCalcStore.pushTempShip(ship);
    airCalcStore.clearTempShipList();
    equal(airCalcStore.tempShipList.length, 0);

    airCalcStore.pushTempFleet(fleet);
    airCalcStore.pushTempFleets([fleet]);
    equal(airCalcStore.tempFleetList.length, 2);
    airCalcStore.deleteTempFleet(0);
    equal(airCalcStore.tempFleetList.length, 1);
    airCalcStore.clearTempFleetList();
    equal(airCalcStore.tempFleetList.length, 0);
  });

  it('updateBattle で基地ターゲットを丸め・防空切替・敵マスタ更新・参照更新が動作する', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const ab = new Airbase({ mode: AB_MODE.BATTLE, battleTarget: [2, 2] });
    airCalcStore.calcManager.airbaseInfo = new AirbaseInfo({ airbases: [ab, new Airbase(), new Airbase()] });

    const plane = new ItemMaster({ id: 1506, name: 'Abyssal Fighter', type: 6, itype: 6, antiAir: 5 });
    const enemyMaster = new EnemyMaster({
      id: 1525,
      name: '空母ヲ級',
      type: 11,
      hp: 96,
      aa: 30,
      armor: 60,
      slot_count: 1,
      speed: 10,
      slots: [0],
      items: [],
      unknown: 0,
    });
    const fleet = new EnemyFleet({ enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [plane])] });
    await airCalcStore.updateBattle(new BattleInfo({ battleCount: 1, fleets: [fleet] }), { setDefense: true });
    equal(airCalcStore.calcManager.isDefense, true);
    equal(airCalcStore.calcManager.airbaseInfo.isDefense, true);
    equal(airCalcStore.calcManager.airbaseInfo.airbases[0].battleTarget[0], 0);

    const renewed = renewBattleReferences(airCalcStore.calcManager.battleInfo);
    ok(renewed !== airCalcStore.calcManager.battleInfo);
    ok(renewed.fleets[0] !== airCalcStore.calcManager.battleInfo.fleets[0]);
    ok(renewed.fleets[0].enemies[0] !== airCalcStore.calcManager.battleInfo.fleets[0].enemies[0]);
    equal(renewed.fleets[0].mainEnemies[0], renewed.fleets[0].enemies[0]);

    const updatedMaster = new EnemyMaster({
      id: 1525,
      name: '空母ヲ級',
      type: 11,
      hp: 96,
      aa: 30,
      armor: 60,
      slot_count: 1,
      speed: 10,
      slots: [18],
      items: [1506],
      unknown: 0,
    });
    await airCalcStore.applyEnemyMasterUpdate(updatedMaster, [plane]);
    equal(airCalcStore.calcManager.battleInfo.fleets[0].enemies[0].items[0].data.id, 1506);
  });

  it('updateBattle で防空の難易度を保ち、主戦の味方陣形を計算側の艦隊へ反映する', async () => {
    const { airCalcStore, edit, level } = await setup({ autoSave: false });
    await edit(3);
    const formation = (): number => airCalcStore.calcManager.fleetInfo.mainFleet.formation;
    equal(formation(), FORMATION.LINE_AHEAD);

    // 戦闘数が変わり主戦が末尾へ移る場合
    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 2,
      fleets: [new EnemyFleet(), new EnemyFleet({ mainFleetFormation: FORMATION.DIAMOND })],
    }));
    equal(level(), 3);
    equal(airCalcStore.calcManager.mainBattle, 1);
    equal(formation(), FORMATION.DIAMOND);

    // 主戦以外の陣形には影響されない
    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 2,
      fleets: [
        new EnemyFleet({ mainFleetFormation: FORMATION.LINE_ABREAST }),
        new EnemyFleet({ mainFleetFormation: FORMATION.DIAMOND }),
      ],
    }));
    equal(formation(), FORMATION.DIAMOND);
  });
});

describe('AirCalcWorkerClient', () => {
  const originalWorker = globalThis.Worker;
  const originalConsoleError = console.error;

  afterEach(() => {
    globalThis.Worker = originalWorker;
    console.error = originalConsoleError;
  });

  it('Worker の生成に失敗したら同期実行へ切り替える', async () => {
    let created = 0;
    console.error = () => {};
    globalThis.Worker = class {
      constructor() {
        created += 1;
        throw new Error('blocked');
      }
    } as unknown as typeof Worker;

    const client = new AirCalcWorkerClient();
    const input = extractSimulationInput(makeManager(), 100);
    ok((await client.run(input)).output);
    ok((await client.run(input)).output);
    equal(created, 1);
  });

  it('Worker の読込に失敗したら、待機中の計算を同期実行で完了させる', async () => {
    globalThis.Worker = class extends EventTarget {
      postMessage(): void {
        queueMicrotask(() => this.dispatchEvent(new Event('error')));
      }

      terminate(): void {}
    } as unknown as typeof Worker;

    const client = new AirCalcWorkerClient();
    const result = await client.run(extractSimulationInput(makeManager(), 100));
    equal(result.cancelled, false);
    ok(result.output);
  });
});
