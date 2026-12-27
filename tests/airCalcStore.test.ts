import { equal, ok } from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, it } from 'node:test';
import { createPinia, setActivePinia } from 'pinia';
import { computed } from 'vue';
import { extractSimulationInput } from '../src/classes/aerialCombat/simulationRunner';
import AirCalcResult from '../src/classes/airCalcResult';
import Airbase from '../src/classes/airbase/airbase';
import AirbaseInfo from '../src/classes/airbase/airbaseInfo';
import CalcManager from '../src/classes/calcManager';
import Const from '../src/classes/const';
import {
  AB_MODE,
  AIR_STATE,
  CELL_TYPE,
  FLEET_TYPE,
  FORMATION,
} from '../src/classes/const';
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
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import type { MasterShip } from '../src/classes/interfaces/master';
import { renewBattleReferences, renewFleetReferences, useAirCalcStore } from '../src/stores/airCalc';
import { hasAirCalcResult, hasSupportCalcResult } from '../src/stores/airCalcResultCarryOver';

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

  it('現在選択中の戦闘を再指定しても再計算しない', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const currentBattle = airCalcStore.calcManager.mainBattle;
    const revBefore = airCalcStore.calcRevision;

    await airCalcStore.setMainBattle(currentBattle);
    equal(airCalcStore.calcRevision, revBefore);

    const nextBattle = currentBattle === 0 ? 1 : 0;
    await airCalcStore.setMainBattle(nextBattle);
    ok(airCalcStore.calcRevision > revBefore);
  });

  for (const isUnion of [false, true]) {
    it(`別戦闘へ切り替えても再計算せず陣形・結果・統計を保持する（${isUnion ? '連合' : '通常'}艦隊）`, async () => {
      const { airCalcStore } = await setup({ autoSave: false });
      const master = makeShipMaster({ id: 1, name: 'A', type: 11, slots: [18], s_count: 1 });
      const plane = new ItemMaster({ id: 16, name: 'attacker', type: 8, itype: 8, torpedo: 5 });
      const enemyPlane = new ItemMaster({ id: 1506, name: 'enemy', type: 6, itype: 6, antiAir: 15 });
      const enemyMaster = new EnemyMaster({
        id: 1525,
        name: '空母ヲ級',
        type: 11,
        hp: 96,
        aa: 80,
        armor: 60,
        slot_count: 1,
        speed: 10,
        slots: [32],
        items: [1506],
        unknown: 0,
      });

      const makeFleet = () => new Fleet({
        ships: [new Ship({ master, items: [new Item({ master: plane, slot: 18 })] })],
        formation: FORMATION.LINE_AHEAD,
      });
      const makeEnemyFleet = (mainFleetFormation: number) => new EnemyFleet({
        mainFleetFormation,
        enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])],
      });

      await airCalcStore.updateFleet(new FleetInfo({
        isUnion,
        fleetType: isUnion ? FLEET_TYPE.CTF : FLEET_TYPE.SINGLE,
        fleets: [makeFleet(), makeFleet()],
      }));
      await airCalcStore.updateBattle(new BattleInfo({
        battleCount: 2,
        fleets: [makeEnemyFleet(FORMATION.DIAMOND), makeEnemyFleet(FORMATION.LINE_AHEAD)],
      }));

      await airCalcStore.runMoreSimulation(500);
      equal(airCalcStore.lastSimulationCount, 500);
      equal(airCalcStore.moreCalculateRequested, true);

      const mainFleetBefore = airCalcStore.calcManager.fleetInfo.mainFleet;
      mainFleetBefore.ships[0].allPlaneDeathRate = 12.3;
      const histBefore = mainFleetBefore.ships[0].items[0].slotHistogram.slice();
      const avgDownBefore = mainFleetBefore.mainResult.avgDownSlot;
      const revBefore = airCalcStore.calcRevision;

      await airCalcStore.setMainBattle(0);
      ok(airCalcStore.calcRevision > revBefore);
      equal(airCalcStore.lastSimulationCount, 500);
      equal(airCalcStore.moreCalculateRequested, true);
      equal(airCalcStore.calcManager.mainBattle, 0);

      const mainFleetAfter = airCalcStore.calcManager.fleetInfo.mainFleet;
      equal(mainFleetAfter.formation, FORMATION.DIAMOND);
      equal(mainFleetAfter.mainResult, mainFleetAfter.results[0]);
      equal(mainFleetAfter.mainResult.avgDownSlot, avgDownBefore);
      equal(mainFleetAfter.ships[0].allPlaneDeathRate, 12.3);
      equal(
        mainFleetAfter.ships[0].items[0].slotHistogram.reduce((acc, v) => acc + v, 0),
        histBefore.reduce((acc, v) => acc + v, 0),
      );
    });
  }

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
    ok(renewed.fleets[0].enemies[0].items[0] !== airCalcStore.calcManager.battleInfo.fleets[0].enemies[0].items[0]);
    ok(renewed.fleets[0].enemies[0].exItem !== airCalcStore.calcManager.battleInfo.fleets[0].enemies[0].exItem);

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

    const renewedWithPlane = renewBattleReferences(airCalcStore.calcManager.battleInfo);
    const renewedPlaneItem = renewedWithPlane.fleets[0].enemies[0].items[0];
    ok(renewedPlaneItem !== airCalcStore.calcManager.battleInfo.fleets[0].enemies[0].items[0]);
    equal(renewedWithPlane.fleets[0].allPlanes[0].item, renewedPlaneItem);
  });

  it('再計算を繰り返しても、敵艦の装備へ slotHistogram / slotResult が反映され参照も更新される', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const shipMaster = makeShipMaster({ id: 1, name: 'A', type: 11, slots: [18], s_count: 1 });
    const fighter = new ItemMaster({ id: 21, name: 'fighter', type: 6, itype: 6, antiAir: 10 });
    const enemyPlane = new ItemMaster({ id: 1506, name: 'Abyssal Fighter', type: 6, itype: 6, antiAir: 2 });
    const enemyMaster = new EnemyMaster({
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
    const fleetInfo = new FleetInfo({
      fleets: [new Fleet({ ships: [new Ship({ master: shipMaster, items: [new Item({ master: fighter, slot: 18 })] })] })],
      mainFleetIndex: 0,
    });
    const enemyFleet = new EnemyFleet({ enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])] });
    await airCalcStore.updateFleet(fleetInfo);
    await airCalcStore.updateBattle(new BattleInfo({ battleCount: 1, fleets: [enemyFleet] }));

    const firstItem = airCalcStore.calcManager.battleInfo.fleets[0].enemies[0].items[0];
    const firstSum = firstItem.slotHistogram.reduce((acc, v) => acc + (v || 0), 0);
    equal(firstSum, 100);
    equal(airCalcStore.calcManager.battleInfo.fleets[0].allPlanes[0].item, firstItem);

    await airCalcStore.runCalculation({ recordHistory: false });
    const secondItem = airCalcStore.calcManager.battleInfo.fleets[0].enemies[0].items[0];
    const secondSum = secondItem.slotHistogram.reduce((acc, v) => acc + (v || 0), 0);
    ok(secondItem !== firstItem);
    equal(secondSum, 100);
    equal(airCalcStore.calcManager.battleInfo.fleets[0].allPlanes[0].item, secondItem);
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

  it('updateAirbase の再計算完了前でも直前のゲージ幅を維持し、待機や空基地では引き継がない', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const plane = new ItemMaster({ id: 169, name: 'attacker', type: 47, itype: 37, torpedo: 10, antiAir: 2 });
    const fighter = new ItemMaster({ id: 170, name: 'fighter', type: 48, itype: 38, antiAir: 10 });
    const enemyPlane = new ItemMaster({ id: 1506, name: 'enemy', type: 6, itype: 6, antiAir: 15 });
    const enemyMaster = new EnemyMaster({
      id: 1525,
      name: '空母ヲ級',
      type: 11,
      hp: 96,
      aa: 80,
      armor: 60,
      slot_count: 1,
      speed: 10,
      slots: [32],
      items: [1506],
      unknown: 0,
    });
    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet({ enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])] })],
    }));

    // 待機 → 出撃は 0 から開始される
    const firstSortie = airCalcStore.updateAirbase(new AirbaseInfo({
      info: airCalcStore.calcManager.airbaseInfo,
      airbases: [new Airbase({ items: [new Item({ master: plane, slot: 18 })], mode: AB_MODE.BATTLE }), new Airbase(), new Airbase()],
    }));
    equal(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1.airStateBarWidth, 0);
    await firstSortie;

    const prevWave1Width = airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1.airStateBarWidth;
    const prevWave2Width = airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave2.airStateBarWidth;
    ok(prevWave1Width > 0);
    ok(prevWave2Width > 0);

    // 出撃中の装備変更は、計算完了前でも直前のゲージ幅と結果（別参照）を保持する
    const prevWave1Ref = airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1;
    const editing = airCalcStore.updateAirbase(new AirbaseInfo({
      info: airCalcStore.calcManager.airbaseInfo,
      airbases: [new Airbase({ items: [new Item({ master: fighter, slot: 18 })], mode: AB_MODE.BATTLE }), new Airbase(), new Airbase()],
    }));
    const pendingWave1 = airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1;
    equal(pendingWave1.airStateBarWidth, prevWave1Width);
    equal(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave2.airStateBarWidth, prevWave2Width);
    ok(pendingWave1 !== prevWave1Ref);
    await editing;
    ok(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1.airStateBarWidth !== prevWave1Width);

    // 出撃 → 待機は古い出撃結果を引き継がない
    const toWait = airCalcStore.updateAirbase(new AirbaseInfo({
      info: airCalcStore.calcManager.airbaseInfo,
      airbases: [new Airbase({ items: [new Item({ master: fighter, slot: 18 })], mode: AB_MODE.WAIT }), new Airbase(), new Airbase()],
    }));
    equal(hasAirCalcResult(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1), false);
    await toWait;

    // 出撃 → 装備全削除は古い出撃結果を引き継がない
    await airCalcStore.updateAirbase(new AirbaseInfo({
      info: airCalcStore.calcManager.airbaseInfo,
      airbases: [new Airbase({ items: [new Item({ master: fighter, slot: 18 })], mode: AB_MODE.BATTLE }), new Airbase(), new Airbase()],
    }));
    ok(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1.airStateBarWidth > 0);
    const cleared = airCalcStore.updateAirbase(new AirbaseInfo({
      info: airCalcStore.calcManager.airbaseInfo,
      airbases: [new Airbase(), new Airbase(), new Airbase()],
    }));
    equal(hasAirCalcResult(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1), false);
    await cleared;
  });

  it('防空モード（通常防空・超重爆）では再計算完了前でも直前結果を維持し、出撃との切替では引き継がない', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const fighter = new ItemMaster({ id: 170, name: 'fighter', type: 48, itype: 38, antiAir: 10 });
    const enemyPlane = new ItemMaster({ id: 1506, name: 'enemy', type: 6, itype: 6, antiAir: 15 });
    const enemyMaster = new EnemyMaster({
      id: 1525,
      name: '空母ヲ級',
      type: 11,
      hp: 96,
      aa: 80,
      armor: 60,
      slot_count: 1,
      speed: 10,
      slots: [32],
      items: [1506],
      unknown: 0,
    });

    // 通常防空（airbases[0] が空でも resultWave1 を使うケース）
    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet()],
      airRaidFleet: new EnemyFleet({
        cellType: CELL_TYPE.HIGH_AIR_RAID,
        enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])],
      }),
    }), { setDefense: true });
    await airCalcStore.updateAirbase(new AirbaseInfo({
      isDefense: true,
      difficultyLevel: 0,
      airbases: [new Airbase(), new Airbase({ items: [new Item({ master: fighter, slot: 18 })], mode: AB_MODE.DEFENSE }), new Airbase()],
    }));

    const prevDefenseWidth = airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1.airStateBarWidth;
    ok(prevDefenseWidth > 0);
    // 防空計算後も共有定数 Const.AIR_STATUS と初期値 AIR_STATE.NONE が壊れていないこと
    equal(Const.AIR_STATUS[Const.AIR_STATUS.length - 1].value, AIR_STATE.NONE);
    equal(new AirCalcResult().airState.value, AIR_STATE.NONE);

    const diffChange = airCalcStore.updateAirbase(new AirbaseInfo({
      info: airCalcStore.calcManager.airbaseInfo,
      difficultyLevel: 3,
    }));
    equal(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1.airStateBarWidth, prevDefenseWidth);
    await diffChange;

    // 防空 → 出撃では引き継がない（同一 Airbase 参照でもリセットされる）
    const prevAirbaseRef = airCalcStore.calcManager.airbaseInfo.airbases[0];
    const toSortie = airCalcStore.updateAirbase(new AirbaseInfo({
      info: airCalcStore.calcManager.airbaseInfo,
      isDefense: false,
    }));
    equal(hasAirCalcResult(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1), false);
    equal(hasAirCalcResult(prevAirbaseRef.resultWave1), true);
    await toSortie;

    // 超重爆モードでも superHighAirRaidResults を維持
    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet()],
      airRaidFleet: new EnemyFleet({
        cellType: CELL_TYPE.SUPER_HIGH_AIR_RAID,
        enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])],
      }),
    }), { setDefense: true });
    await airCalcStore.updateAirbase(new AirbaseInfo({
      isDefense: true,
      airbases: [new Airbase({ items: [new Item({ master: fighter, slot: 18 })], mode: AB_MODE.DEFENSE }), new Airbase(), new Airbase()],
    }));

    const prevSuperWidths = airCalcStore.calcManager.airbaseInfo.superHighAirRaidResults.map((r) => r.airStateBarWidth);
    ok(prevSuperWidths.length === 3 && prevSuperWidths.every((w) => w > 0));

    const superEdit = airCalcStore.updateAirbase(new AirbaseInfo({
      isDefense: true,
      airbases: [new Airbase({ items: [new Item({ master: fighter, slot: 18 }), new Item({ master: fighter, slot: 18 })], mode: AB_MODE.DEFENSE }), new Airbase(), new Airbase()],
    }));
    equal(airCalcStore.calcManager.airbaseInfo.superHighAirRaidResults.length, 3);
    equal(airCalcStore.calcManager.airbaseInfo.superHighAirRaidResults[0].airStateBarWidth, prevSuperWidths[0]);
    await superEdit;
  });

  it('updateFleet / changeFormation / updateBattle / undo / redo の再計算完了前でも mainResult を維持する', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const carrier = makeShipMaster({ id: 1, name: 'A', type: 11, slots: [18], s_count: 1 });
    const fighter = new ItemMaster({ id: 170, name: 'fighter', type: 6, itype: 6, antiAir: 10 });
    const enemyPlane = new ItemMaster({ id: 1506, name: 'enemy', type: 6, itype: 6, antiAir: 15 });
    const enemyMaster = new EnemyMaster({
      id: 1525,
      name: '空母ヲ級',
      type: 11,
      hp: 96,
      aa: 80,
      armor: 60,
      slot_count: 1,
      speed: 10,
      slots: [32],
      items: [1506],
      unknown: 0,
    });
    const makeFleet = (slot = 18) => new Fleet({
      ships: [new Ship({ master: carrier, items: [new Item({ master: fighter, slot })] })],
      formation: FORMATION.LINE_AHEAD,
    });
    const makeEnemyFleet = (mainFleetFormation: number = FORMATION.LINE_AHEAD) => new EnemyFleet({
      mainFleetFormation,
      enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])],
    });

    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 2,
      fleets: [makeEnemyFleet(FORMATION.LINE_AHEAD), makeEnemyFleet(FORMATION.LINE_AHEAD)],
    }));
    await airCalcStore.updateFleet(new FleetInfo({
      isUnion: false,
      fleetType: FLEET_TYPE.SINGLE,
      mainFleetIndex: 0,
      fleets: [makeFleet(18), makeFleet(18), new Fleet(), new Fleet()],
    }));

    const baseWidth = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;
    ok(baseWidth > 0);
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airState.value !== AIR_STATE.NONE, true);

    // 通常艦隊の装備変更
    const fleetEdit = airCalcStore.updateFleet(new FleetInfo({
      info: airCalcStore.calcManager.fleetInfo,
      fleets: [makeFleet(12), makeFleet(18), new Fleet(), new Fleet()],
    }));
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, baseWidth);
    await fleetEdit;

    // 陣形変更
    const beforeFormationWidth = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;
    const formationEdit = airCalcStore.changeFormation(FORMATION.DIAMOND);
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, beforeFormationWidth);
    await formationEdit;

    // updateBattle（戦闘数減少 2戦→1戦・陣形変化）：既計算の 1 戦目結果 results[0] を引き継ぐ
    const firstBattleWidth = airCalcStore.calcManager.fleetInfo.mainFleet.results[0].airStateBarWidth;
    const battleEdit = airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [makeEnemyFleet(FORMATION.LINE_ABREAST)],
    }));
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, firstBattleWidth);
    await battleEdit;

    // updateBattle（戦闘数増加 1戦→2戦）：2 戦目が未計算なので直前の mainResult を維持する
    const beforeExpandWidth = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;
    const battleExpand = airCalcStore.updateBattle(new BattleInfo({
      battleCount: 2,
      fleets: [makeEnemyFleet(FORMATION.LINE_ABREAST), makeEnemyFleet(FORMATION.LINE_ABREAST)],
    }));
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, beforeExpandWidth);
    await battleExpand;

    // 通常 → 連合切替
    const beforeUnionWidth = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;
    const toUnion = airCalcStore.updateFleet(new FleetInfo({
      info: airCalcStore.calcManager.fleetInfo,
      isUnion: true,
      fleetType: FLEET_TYPE.CTF,
      mainFleetIndex: 0,
      fleets: [makeFleet(12), makeFleet(18), new Fleet(), new Fleet()],
    }));
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, beforeUnionWidth);
    await toUnion;

    // 連合 0 → 1 タブ切替
    const unionWidth = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;
    const unionTab = airCalcStore.updateFleet(new FleetInfo({
      info: airCalcStore.calcManager.fleetInfo,
      mainFleetIndex: 1,
    }), { recordHistory: false });
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, unionWidth);
    await unionTab;

    // Undo / Redo（同一編成）
    const beforeUndoWidth = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;
    const undoing = airCalcStore.undo();
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, beforeUndoWidth);
    await undoing;

    const beforeRedoWidth = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;
    const redoing = airCalcStore.redo();
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, beforeRedoWidth);
    await redoing;

    // 連合 → 通常で第1→第3艦隊へタブ切替したときは第1艦隊の結果を引き継がない
    const toThirdFleet = airCalcStore.updateFleet(new FleetInfo({
      info: airCalcStore.calcManager.fleetInfo,
      isUnion: false,
      fleetType: FLEET_TYPE.SINGLE,
      mainFleetIndex: 2,
    }), { recordHistory: false });
    equal(hasAirCalcResult(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult), false);
    await toThirdFleet;
  });

  it('Undo 時に履歴内の古い結果ではなく直前の画面結果を引き継ぐ', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const carrier = makeShipMaster({ id: 1, name: 'A', type: 11, slots: [18], s_count: 1 });
    const fighter = new ItemMaster({ id: 170, name: 'fighter', type: 6, itype: 6, antiAir: 10 });
    const enemyPlane = new ItemMaster({ id: 1506, name: 'enemy', type: 6, itype: 6, antiAir: 15 });
    const enemyMaster = new EnemyMaster({
      id: 1525,
      name: '空母ヲ級',
      type: 11,
      hp: 96,
      aa: 80,
      armor: 60,
      slot_count: 1,
      speed: 10,
      slots: [32],
      items: [1506],
      unknown: 0,
    });
    const makeFleet = (slot: number) => new Fleet({
      ships: [new Ship({ master: carrier, items: [new Item({ master: fighter, slot })] })],
      formation: FORMATION.LINE_AHEAD,
    });

    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet({ enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])] })],
    }));

    // 編集 1（履歴保存される）
    await airCalcStore.updateFleet(new FleetInfo({
      isUnion: false,
      fleetType: FLEET_TYPE.SINGLE,
      mainFleetIndex: 0,
      fleets: [makeFleet(4), new Fleet(), new Fleet(), new Fleet()],
    }));
    const width1 = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;

    // 編集 2（結果 B を表示）
    await airCalcStore.updateFleet(new FleetInfo({
      info: airCalcStore.calcManager.fleetInfo,
      fleets: [makeFleet(18), new Fleet(), new Fleet(), new Fleet()],
    }));
    const width2 = airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth;
    ok(width1 !== width2);

    // Undo 直後は履歴 1 の古い結果(width1)ではなく直前の画面結果(width2)から動き出す
    const undoing = airCalcStore.undo();
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, width2);
    await undoing;
    equal(airCalcStore.calcManager.fleetInfo.mainFleet.mainResult.airStateBarWidth, width1);
  });

  it('不参加艦や非メイン艦隊に古い制空・機体結果を残さず、支援結果のみ引き継ぐ', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const carrier = makeShipMaster({ id: 1, name: 'A', type: 11, slots: [18], s_count: 1 });
    const dd = makeShipMaster({ id: 2, name: 'DD', type: 2, slots: [0], s_count: 1 });
    const fighter = new ItemMaster({ id: 170, name: 'fighter', type: 6, itype: 6, antiAir: 10 });
    const bomber = new ItemMaster({ id: 16, name: 'bomber', type: 7, itype: 7, bomber: 8 });
    const enemyPlane = new ItemMaster({ id: 1506, name: 'enemy', type: 6, itype: 6, antiAir: 15 });
    const enemyMaster = new EnemyMaster({
      id: 1525,
      name: '空母ヲ級',
      type: 11,
      hp: 96,
      aa: 80,
      armor: 60,
      slot_count: 1,
      speed: 10,
      slots: [32],
      items: [1506],
      unknown: 0,
    });

    const mainFleet = (isActive: boolean) => new Fleet({
      ships: [new Ship({ master: carrier, isActive, items: [new Item({ master: fighter, slot: 18 })] })],
      formation: FORMATION.LINE_AHEAD,
    });
    const supportFleet = () => new Fleet({
      ships: [
        new Ship({ master: carrier, items: [new Item({ master: bomber, slot: 18 })] }),
        new Ship({ master: dd }),
        new Ship({ master: dd }),
      ],
    });

    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 3,
      fleets: [
        new EnemyFleet({ enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])] }),
        new EnemyFleet({ enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])] }),
        new EnemyFleet({ enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])] }),
      ],
    }));
    await airCalcStore.updateFleet(new FleetInfo({
      isUnion: false,
      fleetType: FLEET_TYPE.SINGLE,
      mainFleetIndex: 0,
      fleets: [mainFleet(true), supportFleet(), new Fleet(), new Fleet()],
    }));

    // 艦娘を不参加にすると、直後から古い統計は残らない
    airCalcStore.calcManager.fleetInfo.fleets[0].ships[0].allPlaneDeathRate = 55;
    const deactivate = airCalcStore.updateFleet(new FleetInfo({
      info: airCalcStore.calcManager.fleetInfo,
      fleets: [mainFleet(false), supportFleet(), new Fleet(), new Fleet()],
    }));
    equal(airCalcStore.calcManager.fleetInfo.fleets[0].ships[0].allPlaneDeathRate, 0);
    equal(airCalcStore.calcManager.fleetInfo.fleets[0].ships[0].items[0].slotHistogram.length, 0);
    await deactivate;
    equal(airCalcStore.calcManager.fleetInfo.fleets[0].ships[0].allPlaneDeathRate, 0);

    // 艦娘を復帰させて再計算した後、第3艦隊へ切替 -> 敵変更 -> 第1艦隊へ復帰
    await airCalcStore.updateFleet(new FleetInfo({
      info: airCalcStore.calcManager.fleetInfo,
      fleets: [mainFleet(true), supportFleet(), new Fleet(), new Fleet()],
    }));
    ok(hasAirCalcResult(airCalcStore.calcManager.fleetInfo.fleets[0].mainResult));
    ok(hasSupportCalcResult(airCalcStore.calcManager.fleetInfo.fleets[1].results[0]));
    equal(airCalcStore.calcManager.fleetInfo.fleets[1].results.length, 3);

    // 第3艦隊へ切替：第1艦隊に古い結果が残るが、次の敵変更時に第1艦隊の古い結果は引き継がれない
    await airCalcStore.updateFleet(new FleetInfo({
      info: airCalcStore.calcManager.fleetInfo,
      mainFleetIndex: 2,
    }), { recordHistory: false });
    const enemyChanged = airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet()],
    }));
    equal(hasAirCalcResult(airCalcStore.calcManager.fleetInfo.fleets[0].mainResult), false);
    // 非メイン艦隊の支援結果は 1 戦分だけ引き継がれる
    equal(airCalcStore.calcManager.fleetInfo.fleets[1].results.length, 1);
    ok(hasSupportCalcResult(airCalcStore.calcManager.fleetInfo.fleets[1].results[0]));
    await enemyChanged;
    // 計算完了後も非メイン艦隊の results は 1 戦分に切り詰められる
    equal(airCalcStore.calcManager.fleetInfo.fleets[1].results.length, 1);
  });

  it('通常防空 ↔ 超重爆の切替で反対側の結果をクリアする', async () => {
    const { airCalcStore } = await setup({ autoSave: false });
    const fighter = new ItemMaster({ id: 170, name: 'fighter', type: 48, itype: 38, antiAir: 10 });
    const enemyPlane = new ItemMaster({ id: 1506, name: 'enemy', type: 6, itype: 6, antiAir: 15 });
    const enemyMaster = new EnemyMaster({
      id: 1525,
      name: '空母ヲ級',
      type: 11,
      hp: 96,
      aa: 80,
      armor: 60,
      slot_count: 1,
      speed: 10,
      slots: [32],
      items: [1506],
      unknown: 0,
    });

    await airCalcStore.updateAirbase(new AirbaseInfo({
      isDefense: true,
      airbases: [new Airbase({ items: [new Item({ master: fighter, slot: 18 })], mode: AB_MODE.DEFENSE }), new Airbase(), new Airbase()],
    }));
    await airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet()],
      airRaidFleet: new EnemyFleet({
        cellType: CELL_TYPE.SUPER_HIGH_AIR_RAID,
        enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])],
      }),
    }), { setDefense: true });
    ok(airCalcStore.calcManager.airbaseInfo.superHighAirRaidResults.every(hasAirCalcResult));

    // 超重爆 → 通常防空：superHighAirRaidResults をクリア
    const toNormalRaid = airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet()],
      airRaidFleet: new EnemyFleet({
        cellType: CELL_TYPE.AIR_RAID,
        enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])],
      }),
    }), { setDefense: true });
    equal(airCalcStore.calcManager.airbaseInfo.superHighAirRaidResults.some(hasAirCalcResult), false);
    await toNormalRaid;
    ok(hasAirCalcResult(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1));

    // 通常防空 → 超重爆：airbases[0].resultWave1 をクリア
    const toSuperRaid = airCalcStore.updateBattle(new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet()],
      airRaidFleet: new EnemyFleet({
        cellType: CELL_TYPE.SUPER_HIGH_AIR_RAID,
        enemies: [Enemy.createEnemyFromMaster(enemyMaster, false, [enemyPlane])],
      }),
    }), { setDefense: true });
    equal(hasAirCalcResult(airCalcStore.calcManager.airbaseInfo.airbases[0].resultWave1), false);
    await toSuperRaid;
    ok(airCalcStore.calcManager.airbaseInfo.superHighAirRaidResults.every(hasAirCalcResult));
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
