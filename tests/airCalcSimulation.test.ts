import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import AirCalcResult from '../src/classes/airCalcResult';
import Airbase from '../src/classes/airbase/airbase';
import AirbaseInfo from '../src/classes/airbase/airbaseInfo';
import AntiAirCutIn from '../src/classes/aerialCombat/antiAirCutIn';
import ShootDownInfo from '../src/classes/aerialCombat/shootDownInfo';
import {
  applySimulationOutput,
  extractSimulationInput,
  runAirCalcSimulation,
} from '../src/classes/aerialCombat/simulationRunner';
import CalcManager from '../src/classes/calcManager';
import Calculator from '../src/classes/calculator';
import CommonCalc from '../src/classes/commonCalc';
import Const, { AB_MODE, AIR_STATE, CELL_TYPE, FLEET_TYPE, FORMATION } from '../src/classes/const';
import BattleInfo from '../src/classes/enemy/battleInfo';
import Enemy from '../src/classes/enemy/enemy';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import type { MasterEnemy, MasterItem, MasterShip } from '../src/classes/interfaces/master';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeItemMaster(opts: {
  id: number;
  name: string;
  apiTypeId: number;
  iconTypeId: number;
  antiAir?: number;
  bomber?: number;
  torpedo?: number;
  radius?: number;
  cost?: number;
  avoidId?: number;
  antiBomber?: number;
  interception?: number;
}): ItemMaster {
  // MasterItem で型検査し、マスタのキー名とずれたら検出できるようにする
  const master: MasterItem = {
    id: opts.id,
    name: opts.name,
    type: opts.apiTypeId,
    itype: opts.iconTypeId,
    antiAir: opts.antiAir,
    bomber: opts.bomber,
    torpedo: opts.torpedo,
    radius: opts.radius,
    cost: opts.cost,
    avoid: opts.avoidId, // マスタの avoid は射撃回避 id（回避値は avoid2）
    antiBomber: opts.antiBomber,
    interception: opts.interception,
    canRemodel: 1,
  };
  return new ItemMaster(master);
}

function makeShipMaster(id: number, name: string, type: number, slots: number[], antiAir = 80): ShipMaster {
  const master: MasterShip = {
    id,
    album: id,
    orig: id,
    name,
    yomi: name,
    type,
    type2: 1,
    s_count: slots.length,
    slots,
    final: 1,
    ver: 0,
    hp: 65,
    hp2: 70,
    max_hp: 72,
    armor: 75,
    fire: 60,
    torpedo: 0,
    anti_air: antiAir,
    min_asw: 0,
    asw: 0,
    luck: 20,
    max_luck: 60,
    speed: 10,
    range: 2,
    min_scout: 30,
    scout: 60,
    min_avoid: 30,
    avoid: 50,
    before: 0,
    next_lv: 0,
    sort: 0,
    fuel: 60,
    ammo: 60,
    blueprints: 0,
    reports: 0,
    catapults: 0,
  };
  return new ShipMaster(master);
}

function makeEnemyMaster(id: number, name: string, type: number, slots: number[], items: number[], aa = 80): EnemyMaster {
  const master: MasterEnemy = {
    id,
    name,
    type,
    slot_count: slots.length,
    slots,
    items,
    hp: 250,
    armor: 120,
    aa,
    speed: 10,
    unknown: 0,
  };
  return new EnemyMaster(master);
}

/**
 * 旧 CalcManager.calculate() を全戦闘一括計算化したリファレンス実装
 */
function runLegacyReference(manager: CalcManager, maxCount: number): CalcManager {
  const ref: CalcManager = Object.assign(new CalcManager(), {
    isDefense: manager.isDefense,
    mainBattle: manager.mainBattle,
    airbaseInfo: manager.airbaseInfo,
    battleInfo: manager.battleInfo,
    fleetInfo: manager.fleetInfo,
  });

  // 簡易ディープコピー（既存 JSON.stringify / JSON.parse 相当）
  const cloned = JSON.parse(JSON.stringify(ref)) as CalcManager;
  const { mainBattle } = cloned;
  for (let i = 0; i < cloned.airbaseInfo.airbases.length; i += 1) {
    cloned.airbaseInfo.airbases[i].battleTarget.sort((a, b) => a - b);
  }
  const airbases = cloned.airbaseInfo.airbases.filter((v) => v.mode === AB_MODE.BATTLE && v.items.find((it) => it.data.id > 0));
  const { fleetInfo } = cloned;
  let fleet = fleetInfo.fleets[fleetInfo.mainFleetIndex];
  if (fleetInfo.isUnion && fleetInfo.mainFleetIndex <= 1) {
    fleet = fleetInfo.unionFleet as Fleet;
  }
  const fullAirPower = fleet.airPower;
  const fullEscortAirPower = fleet.escortAirPower;
  const battles = cloned.battleInfo.fleets;
  const battleCount = battles.length;

  const enabledShips = fleet.ships.filter((v) => v.isActive && !v.isEmpty);
  const buildTable = (formationValue: number, isUnion: boolean, isAirRaid: boolean): ShootDownInfo[] => {
    if (formationValue === fleet.formation) {
      if (isAirRaid) return isUnion ? fleet.unionShootDownListAirRaid : fleet.shootDownListAirRaid;
      return isUnion ? fleet.unionShootDownList : fleet.shootDownList;
    }
    const formation = Const.FORMATIONS.find((v) => v.value === formationValue);
    const list: ShootDownInfo[] = [];
    let sum = 1;
    let border = 0;
    for (let i = 0; i < fleet.allAntiAirCutIn.length; i += 1) {
      const cutIn = fleet.allAntiAirCutIn[i];
      const rate = sum * cutIn.rate;
      sum -= rate;
      border += rate;
      list.push(new ShootDownInfo(enabledShips, false, isUnion, cutIn, border, formation, isAirRaid));
    }
    list.push(new ShootDownInfo(enabledShips, false, isUnion, new AntiAirCutIn(), 1, formation, isAirRaid));
    return list;
  };

  const battleTables = battles.map((ef) => (
    ef.allPlanes.length > 0
      ? buildTable(ef.mainFleetFormation, ef.isUnion || fleet.isUnion, ef.isAirRaidCell)
      : null
  ));

  let sumDownSlot = 0;
  let sumUsedSteels = 0;

  for (let i = 0; i < airbases.length; i += 1) {
    airbases[i].resultWave1 = new AirCalcResult();
    airbases[i].resultWave2 = new AirCalcResult();
    airbases[i].totalSupplyFuel = 0;
    airbases[i].totalSupplyBauxite = 0;
    airbases[i].totalUsedSteel = 0;
    for (let j = 0; j < airbases[i].items.length; j += 1) {
      airbases[i].items[j].deathRate = 0;
    }
  }
  for (let i = 0; i < fleetInfo.fleets.length; i += 1) {
    const f = fleetInfo.fleets[i];
    f.results = [];
    for (let j = 0; j < battleCount; j += 1) f.results.push(new AirCalcResult());
    const ships = f.ships.filter((v) => v.allPlaneDeathRate);
    for (let j = 0; j < ships.length; j += 1) ships[j].allPlaneDeathRate = 0;
  }
  fleet.results = [];
  for (let j = 0; j < battleCount; j += 1) fleet.results.push(new AirCalcResult());
  for (let i = 0; i < fleet.allPlanes.length; i += 1) {
    const it = fleet.allPlanes[i];
    it.slotHistories = new Array(battleCount).fill(0);
    it.slotResult = 0;
    it.deathRate = 0;
    it.minSlot = it.fullSlot;
    it.maxSlot = 0;
  }
  for (let i = 0; i < battles.length; i += 1) {
    for (let j = 0; j < battles[i].allPlanes.length; j += 1) {
      battles[i].allPlanes[j].item.slotResult = 0;
      battles[i].allPlanes[j].item.deathRate = 0;
    }
    for (let j = 0; j < battles[i].enemies.length; j += 1) {
      battles[i].enemies[j].allPlaneDeathRate = 0;
    }
  }

  const origTables = {
    shootDownList: fleet.shootDownList,
    unionShootDownList: fleet.unionShootDownList,
    shootDownListAirRaid: fleet.shootDownListAirRaid,
    unionShootDownListAirRaid: fleet.unionShootDownListAirRaid,
  };
  const hasSupportAir = fleetInfo.fleets.some((f) => f.hasPlane);

  for (let count = 0; count < maxCount; count += 1) {
    for (let battle = 0; battle < battleCount; battle += 1) {
      const enemyFleet = battles[battle];
      const table = battleTables[battle];
      Calculator.calculateAirbasePhase(airbases, enemyFleet, battle);
      sumUsedSteels += Calculator.shootDownFleetJet(fleet, enemyFleet);
      if (table) {
        Object.assign(fleet, {
          shootDownList: table,
          unionShootDownList: table,
          shootDownListAirRaid: table,
          unionShootDownListAirRaid: table,
        });
      }
      Calculator.calculateMainPhase(fleet, enemyFleet, battle, table !== null);
      if (enemyFleet.isAerialCombatCell) {
        Calculator.calculateAerialCombatCellPhase(fleet, enemyFleet);
      }
      if (hasSupportAir) {
        Calculator.calculateAerialSupportPhase(fleetInfo.fleets, enemyFleet, battle);
      }
      if (enemyFleet.needSupply) {
        const enemies = enemyFleet.enemies.filter((v) => v.data.id);
        for (let i = 0; i < enemies.length; i += 1) {
          const enemy = enemies[i];
          const items = enemyFleet.allPlanes.filter((v) => v.enemyIndex === i && v.item.data.isAttacker);
          if (items.length && items.every((v) => !v.item.slot)) {
            enemy.allPlaneDeathRate += 1;
          }
        }
        for (let i = 0; i < enemyFleet.allPlanes.length; i += 1) {
          const it = enemyFleet.allPlanes[i];
          it.item.slotResult += it.item.slot;
          it.item.deathRate += it.item.slot ? 0 : 1;
          Item.supply(it.item);
        }
        enemyFleet.airPower = enemyFleet.fullAirPower;
        enemyFleet.airbaseAirPower = enemyFleet.fullAirbaseAirPower;
        enemyFleet.needSupply = false;
      }
    }
    for (let i = 0; i < airbases.length; i += 1) {
      Airbase.supply(airbases[i]);
    }
    for (let i = 0; i < fleet.ships.length; i += 1) {
      const myPlanes = fleet.allPlanes.filter((v) => v.data.isAttacker && !v.data.isAswPlane && v.parentIndex === i);
      if (myPlanes.length && myPlanes.every((v) => v.slot === 0)) {
        fleet.ships[i].allPlaneDeathRate += 1;
      }
    }
    for (let i = 0; i < fleet.allPlanes.length; i += 1) {
      const it = fleet.allPlanes[i];
      it.slotResult += it.slot;
      it.deathRate += it.slot === 0 ? 1 : 0;
      it.minSlot = it.slot < it.minSlot ? it.slot : it.minSlot;
      it.maxSlot = it.slot > it.maxSlot ? it.slot : it.maxSlot;
      sumDownSlot += it.fullSlot - it.slot;
      Item.supply(it);
    }
    fleet.airPower = fullAirPower;
    fleet.escortAirPower = fullEscortAirPower;
  }
  Object.assign(fleet, origTables);

  for (let i = 0; i < airbases.length; i += 1) {
    AirCalcResult.formatResult(airbases[i].resultWave1, maxCount);
    AirCalcResult.formatResult(airbases[i].resultWave2, maxCount);
    airbases[i].totalSupplyFuel = Math.round(airbases[i].totalSupplyFuel / maxCount);
    airbases[i].totalSupplyBauxite = Math.round(airbases[i].totalSupplyBauxite / maxCount);
    airbases[i].totalUsedSteel = Math.round(airbases[i].totalUsedSteel / maxCount);
    for (let j = 0; j < airbases[i].items.length; j += 1) {
      const d = (100 * airbases[i].items[j].deathRate) / maxCount;
      airbases[i].items[j].deathRate = d >= 1 ? Math.round(d) : Math.ceil(10 * d) / 10;
    }
  }
  for (let i = 0; i < battleCount; i += 1) {
    AirCalcResult.formatResult(fleet.results[i], maxCount);
    fleet.results[i].isUnknownEnemyAirPower = battles[i].existUnknownEnemy;
    fleet.results[i].avgDownSlot = sumDownSlot / maxCount;
    fleet.results[i].avgUsedSteels = sumUsedSteels / maxCount;
  }
  fleet.mainResult = fleet.results[mainBattle];
  for (let i = 0; i < fleet.allPlanes.length; i += 1) {
    const it = fleet.allPlanes[i];
    it.slotHistories = it.slotHistories.map((v) => Math.round(v / maxCount));
    it.slotResult = Math.round(it.slotResult / maxCount);
    const d = (100 * it.deathRate) / maxCount;
    it.deathRate = d >= 1 ? Math.round(d) : Math.ceil(10 * d) / 10;
  }
  for (let i = 0; i < fleet.ships.length; i += 1) {
    const r = (100 * fleet.ships[i].allPlaneDeathRate) / maxCount;
    fleet.ships[i].allPlaneDeathRate = r >= 1 ? Math.round(r) : Math.ceil(10 * r) / 10;
  }
  for (let b = 0; b < battleCount; b += 1) {
    for (let i = 0; i < battles[b].allPlanes.length; i += 1) {
      const it = battles[b].allPlanes[i].item;
      it.slotResult = Math.round(it.slotResult / maxCount);
      it.deathRate = (100 * it.deathRate) / maxCount;
    }
    for (let i = 0; i < battles[b].enemies.length; i += 1) {
      battles[b].enemies[i].allPlaneDeathRate = Math.floor(((1000 * battles[b].enemies[i].allPlaneDeathRate) / maxCount) / 10);
    }
  }
  for (let i = 0; i < fleetInfo.fleets.length; i += 1) {
    const f = fleetInfo.fleets[i];
    for (let b = 0; b < battleCount; b += 1) {
      f.results[b].supportRates = f.results[b].supportRates.map((v) => (100 * v) / maxCount);
      f.results[b].avgEnemySupportAirPower = f.results[b].loopSumEnemySupportAirPower / maxCount;
    }
  }
  return cloned;
}

function buildScenarioManager(enemyFighterAntiAir = 12): CalcManager {
  const fighter = makeItemMaster({ id: 55, name: '紫電改二', apiTypeId: 6, iconTypeId: 6, antiAir: 9 });
  const bomber = makeItemMaster({ id: 60, name: '流星改', apiTypeId: 8, iconTypeId: 8, torpedo: 13, antiAir: 2, avoidId: 1 });
  const dive = makeItemMaster({ id: 57, name: '彗星一二型甲', apiTypeId: 7, iconTypeId: 7, bomber: 10, antiAir: 1 });
  const lbFighter = makeItemMaster({ id: 263, name: '隼II型', apiTypeId: 48, iconTypeId: 44, antiAir: 6, radius: 6, cost: 5 });
  const lbAttacker = makeItemMaster({ id: 170, name: '一式陸攻', apiTypeId: 47, iconTypeId: 37, torpedo: 12, bomber: 10, antiAir: 2, radius: 9, cost: 12 });
  const enemyFighter = makeItemMaster({ id: 1518, name: '深海艦戦', apiTypeId: 6, iconTypeId: 6, antiAir: enemyFighterAntiAir });
  const enemyBomber = makeItemMaster({ id: 1520, name: '深海艦攻', apiTypeId: 8, iconTypeId: 8, torpedo: 14, antiAir: 4 });
  const itemMasters = [fighter, bomber, dive, lbFighter, lbAttacker, enemyFighter, enemyBomber];

  const cv = makeShipMaster(101, '加賀改', 11, [20, 20, 46, 12], 80);
  const cv2 = makeShipMaster(102, '赤城改', 11, [20, 20, 32, 10], 78);
  const cl = makeShipMaster(103, '矢矧改二', 3, [4, 4, 4], 90);
  const dd = makeShipMaster(104, '秋月改', 2, [0, 0, 0], 116);

  const ship1 = new Ship({
    master: cv,
    level: 99,
    items: [
      new Item({ master: fighter, slot: 20, level: 100 }),
      new Item({ master: bomber, slot: 20, level: 100 }),
      new Item({ master: bomber, slot: 46, level: 100 }),
      new Item({ master: fighter, slot: 12, level: 100 }),
    ],
  });
  const ship2 = new Ship({
    master: cv2,
    level: 99,
    items: [
      new Item({ master: fighter, slot: 20, level: 100 }),
      new Item({ master: dive, slot: 20, level: 100 }),
      new Item({ master: bomber, slot: 32, level: 100 }),
      new Item({ master: fighter, slot: 10, level: 100 }),
    ],
  });
  const ship3 = new Ship({
    master: cl,
    level: 99,
    items: [new Item({ master: fighter, slot: 4, level: 100 })],
    isEscort: true,
  });
  const ship4 = new Ship({
    master: dd,
    level: 99,
    items: [],
    isEscort: true,
  });

  // 支援艦隊（第3艦隊）
  const supCv = new Ship({
    master: cv,
    level: 99,
    items: [new Item({ master: bomber, slot: 20, level: 100 })],
  });

  const fleet1 = new Fleet({ ships: [ship1, ship2], isUnion: true, formation: 14 });
  const fleet2 = new Fleet({ ships: [ship3, ship4], isUnion: true, formation: 14 });
  const fleet3 = new Fleet({ ships: [supCv], formation: 1 });
  const fleetInfo = new FleetInfo({
    fleets: [fleet1, fleet2, fleet3, new Fleet()],
    isUnion: true,
    fleetType: FLEET_TYPE.CTF,
    mainFleetIndex: 0,
  });

  const ab1 = new Airbase({
    mode: AB_MODE.BATTLE,
    battleTarget: [2, 0], // あえて逆順にして sort 挙動も検証
    items: [
      new Item({ master: lbFighter, slot: 18, level: 100 }),
      new Item({ master: lbAttacker, slot: 18, level: 100 }),
      new Item({ master: lbAttacker, slot: 18, level: 100 }),
      new Item({ master: lbAttacker, slot: 18, level: 100 }),
    ],
  });
  const ab2 = new Airbase({
    mode: AB_MODE.BATTLE,
    battleTarget: [2, 2],
    items: [
      new Item({ master: lbFighter, slot: 18, level: 100 }),
      new Item({ master: lbAttacker, slot: 18, level: 100 }),
      new Item({ master: lbAttacker, slot: 18, level: 100 }),
      new Item({ master: lbAttacker, slot: 18, level: 100 }),
    ],
  });
  const ab3 = new Airbase({ mode: AB_MODE.WAIT, items: [] });
  const airbaseInfo = new AirbaseInfo({ airbases: [ab1, ab2, ab3] });

  const enemyCvMaster = makeEnemyMaster(1601, '空母ヲ級改', 11, [32, 32, 32, 32], [1518, 1518, 1520, 1520], 95);
  const enemyDdMaster = makeEnemyMaster(1501, '駆逐イ級', 2, [0, 0], [], 30);
  const enemyMasters = [enemyCvMaster, enemyDdMaster];

  const makeEnemyFleet = (cellType: number): EnemyFleet => new EnemyFleet({
    cellType,
    formation: 3,
    mainFleetFormation: 14,
    enemies: [
      Enemy.createEnemyFromMasterId(1601, false, enemyMasters, itemMasters),
      new Enemy(), // 途中に空枠を混ぜて activeEnemyOriginalIndices の一致を確認
      Enemy.createEnemyFromMasterId(1601, false, enemyMasters, itemMasters),
      Enemy.createEnemyFromMasterId(1501, false, enemyMasters, itemMasters),
    ],
  });

  const battleInfo = new BattleInfo({
    battleCount: 3,
    fleets: [
      makeEnemyFleet(CELL_TYPE.NORMAL),
      makeEnemyFleet(CELL_TYPE.AERIAL_COMBAT),
      makeEnemyFleet(CELL_TYPE.NORMAL),
    ],
  });

  const manager = new CalcManager();
  manager.fleetInfo = fleetInfo;
  manager.airbaseInfo = airbaseInfo;
  manager.battleInfo = battleInfo;
  manager.mainBattle = 2;
  return manager;
}

describe('simulationRunner', () => {
  // 3 ケース合わせて確保〜喪失の全状態を通す
  const scenarios = [
    { label: '確保/優勢', enemyFighterAntiAir: 2, states: [AIR_STATE.KAKUHO, AIR_STATE.YUSEI] },
    { label: '優勢/均衡', enemyFighterAntiAir: 6, states: [AIR_STATE.YUSEI, AIR_STATE.KINKO] },
    { label: '劣勢/喪失', enemyFighterAntiAir: 26, states: [AIR_STATE.RESSEI, AIR_STATE.SOSHITSU] },
  ];
  scenarios.forEach(({ label, enemyFighterAntiAir, states }) => {
    it(`通常戦（連合＋基地＋複数戦＋航空戦マス＋支援）が旧アルゴリズムと固定乱数で完全一致する: ${label}`, () => {
      const originalRandom = Math.random;
      const iterations = 1000;
      try {
        const mRef = buildScenarioManager(enemyFighterAntiAir);
        Math.random = createMulberry32(123456789);
        const legacy = runLegacyReference(mRef, iterations);

        const mNew = buildScenarioManager(enemyFighterAntiAir);
        Math.random = createMulberry32(123456789);
        const input = extractSimulationInput(mNew, iterations);
        const output = runAirCalcSimulation(input);
        applySimulationOutput(mNew, output);

        const legacyMain = legacy.fleetInfo.unionFleet!;
        const newMain = mNew.fleetInfo.mainFleet;

        // 前提: 制空・撃墜・棒立ちの各分岐を実際に通るシナリオであること（全部 0 同士の一致を防ぐ）
        assert.ok(mRef.battleInfo.fleets[2].fullAirPower > 0);
        assert.deepEqual(
          legacyMain.mainResult.rates.flatMap((v, state) => (v > 0 ? [state] : [])),
          states,
        );
        assert.ok(legacyMain.mainResult.avgDownSlot > 0);
        assert.ok(legacyMain.allPlanes.some((v) => v.slotResult < v.fullSlot));
        assert.ok(legacy.battleInfo.fleets[2].allPlanes.some((v) => v.item.slotResult < v.item.fullSlot));
        assert.ok(legacy.fleetInfo.fleets[2].results[2].avgEnemySupportAirPower > 0);

        assert.deepEqual(newMain.mainResult.rates, legacyMain.mainResult.rates);
        assert.equal(newMain.mainResult.avgAirPower, legacyMain.mainResult.avgAirPower);
        assert.equal(newMain.mainResult.avgEnemyAirPower, legacyMain.mainResult.avgEnemyAirPower);
        assert.equal(newMain.mainResult.avgDownSlot, legacyMain.mainResult.avgDownSlot);
        assert.equal(newMain.mainResult.avgUsedSteels, legacyMain.mainResult.avgUsedSteels);
        assert.equal(newMain.mainResult.airState.value, legacyMain.mainResult.airState.value);

        // 基地結果
        for (let i = 0; i < 2; i += 1) {
          const abNew = mNew.airbaseInfo.airbases[i];
          const abOld = legacy.airbaseInfo.airbases[i];
          assert.deepEqual(abNew.battleTarget, abOld.battleTarget);
          assert.deepEqual(abNew.resultWave1.rates, abOld.resultWave1.rates);
          assert.deepEqual(abNew.resultWave2.rates, abOld.resultWave2.rates);
          assert.equal(abNew.totalSupplyFuel, abOld.totalSupplyFuel);
          assert.equal(abNew.totalSupplyBauxite, abOld.totalSupplyBauxite);
          assert.equal(abNew.totalUsedSteel, abOld.totalUsedSteel);
          for (let j = 0; j < abOld.items.length; j += 1) {
            assert.equal(abNew.items[j].deathRate, abOld.items[j].deathRate);
            // ヒストグラム総和 = 試行回数
            const sum = abNew.items[j].slotHistogram.reduce((acc, v) => acc + v, 0);
            assert.equal(sum, iterations);
          }
        }

        // 艦載機結果 & ヒストグラム整合性
        assert.equal(newMain.allPlanes.length, legacyMain.allPlanes.length);
        for (let i = 0; i < legacyMain.allPlanes.length; i += 1) {
          const pNew = newMain.allPlanes[i];
          const pOld = legacyMain.allPlanes[i];
          assert.deepEqual(pNew.slotHistories, pOld.slotHistories);
          assert.equal(pNew.slotResult, pOld.slotResult);
          assert.equal(pNew.minSlot, pOld.minSlot);
          assert.equal(pNew.maxSlot, pOld.maxSlot);
          assert.equal(pNew.deathRate, pOld.deathRate);

          const histSum = pNew.slotHistogram.reduce((acc, v) => acc + v, 0);
          assert.equal(histSum, iterations);
          const avgFromHist = Math.round(
            pNew.slotHistogram.reduce((acc, cnt, slot) => acc + cnt * slot, 0) / iterations,
          );
          assert.equal(avgFromHist, pNew.slotResult);
        }

        // 棒立ち率
        assert.deepEqual(
          newMain.ships.map((s) => s.allPlaneDeathRate),
          legacyMain.ships.map((s) => s.allPlaneDeathRate),
        );

        // 敵結果（全戦闘分）
        for (let b = 0; b < legacy.battleInfo.fleets.length; b += 1) {
          const enemyNew = mNew.battleInfo.fleets[b];
          const enemyOld = legacy.battleInfo.fleets[b];
          assert.deepEqual(
            enemyNew.enemies.map((e) => e.allPlaneDeathRate),
            enemyOld.enemies.map((e) => e.allPlaneDeathRate),
          );
          for (let i = 0; i < enemyOld.allPlanes.length; i += 1) {
            assert.equal(enemyNew.allPlanes[i].item.slotResult, enemyOld.allPlanes[i].item.slotResult);
            assert.equal(enemyNew.allPlanes[i].item.deathRate, enemyOld.allPlanes[i].item.deathRate);
            const sum = enemyNew.allPlanes[i].item.slotHistogram.reduce((acc, v) => acc + v, 0);
            assert.equal(sum, iterations);
          }
        }

        // 支援結果（全戦闘分）
        for (let b = 0; b < legacy.battleInfo.fleets.length; b += 1) {
          assert.deepEqual(
            mNew.fleetInfo.fleets[2].results[b].supportRates,
            legacy.fleetInfo.fleets[2].results[b].supportRates,
          );
          assert.equal(
            mNew.fleetInfo.fleets[2].results[b].avgEnemySupportAirPower,
            legacy.fleetInfo.fleets[2].results[b].avgEnemySupportAirPower,
          );
        }
      } finally {
        Math.random = originalRandom;
      }
    });
  });

  it('mainBattle を変えても同一乱数シードなら全戦闘の結果が完全一致する', () => {
    const originalRandom = Math.random;
    const iterations = 500;
    try {
      const results = [0, 1, 2].map((mainBattle) => {
        const manager = buildScenarioManager(6);
        manager.mainBattle = mainBattle;
        Math.random = createMulberry32(987654321);
        const output = runAirCalcSimulation(extractSimulationInput(manager, iterations));
        applySimulationOutput(manager, output);
        return manager;
      });

      const base = results[0];
      for (const cur of results.slice(1)) {
        assert.deepEqual(
          cur.fleetInfo.mainFleet.results.map((r) => r.rates),
          base.fleetInfo.mainFleet.results.map((r) => r.rates),
        );
        assert.deepEqual(
          cur.fleetInfo.mainFleet.results.map((r) => r.avgDownSlot),
          base.fleetInfo.mainFleet.results.map((r) => r.avgDownSlot),
        );
        for (let b = 0; b < base.battleInfo.fleets.length; b += 1) {
          assert.deepEqual(
            cur.battleInfo.fleets[b].allPlanes.map((p) => p.item.slotResult),
            base.battleInfo.fleets[b].allPlanes.map((p) => p.item.slotResult),
          );
          assert.deepEqual(
            cur.battleInfo.fleets[b].allPlanes.map((p) => p.item.slotHistogram),
            base.battleInfo.fleets[b].allPlanes.map((p) => p.item.slotHistogram),
          );
          assert.deepEqual(
            cur.battleInfo.fleets[b].enemies.map((e) => e.allPlaneDeathRate),
            base.battleInfo.fleets[b].enemies.map((e) => e.allPlaneDeathRate),
          );
          assert.deepEqual(
            cur.fleetInfo.fleets[2].results[b].supportRates,
            base.fleetInfo.fleets[2].results[b].supportRates,
          );
        }
      }
    } finally {
      Math.random = originalRandom;
    }
  });

  it('各マスの味方陣形が mainBattle に関わらず敵撃墜テーブルに反映される', () => {
    const originalRandom = Math.random;
    const iterations = 1000;
    try {
      const makeManager = (mainBattle: number) => {
        const enemyFighter = makeItemMaster({ id: 1518, name: '深海艦戦', apiTypeId: 6, iconTypeId: 6, antiAir: 4 });
        const enemyBomber = makeItemMaster({ id: 1520, name: '深海艦攻', apiTypeId: 8, iconTypeId: 8, torpedo: 14, antiAir: 4 });
        const aaGun = makeItemMaster({ id: 52, name: '高角砲', apiTypeId: 1, iconTypeId: 16, antiAir: 12 });
        const fighter = makeItemMaster({ id: 55, name: '紫電改二', apiTypeId: 6, iconTypeId: 6, antiAir: 10 });
        const itemMasters = [enemyFighter, enemyBomber, aaGun, fighter];

        const cv = makeShipMaster(101, '加賀改', 11, [30, 30, 30, 30], 95);
        const dd = makeShipMaster(104, '秋月改', 2, [0, 0, 0], 116);
        const s1 = new Ship({ master: cv, level: 99, items: [new Item({ master: fighter, slot: 30, level: 100 })] });
        const s2 = new Ship({ master: dd, level: 99, items: [new Item({ master: aaGun, slot: 0 }), new Item({ master: aaGun, slot: 0 })] });
        const fleet = new Fleet({ ships: [s1, s2], formation: FORMATION.LINE_AHEAD });
        const fleetInfo = new FleetInfo({ fleets: [fleet], mainFleetIndex: 0 });

        const enemyCvMaster = makeEnemyMaster(1601, '空母ヲ級改', 11, [32, 32], [1518, 1520], 80);
        const makeBattle = (mainFleetFormation: number) => new EnemyFleet({
          cellType: CELL_TYPE.NORMAL,
          formation: FORMATION.LINE_AHEAD,
          mainFleetFormation,
          enemies: [Enemy.createEnemyFromMasterId(1601, false, [enemyCvMaster], itemMasters)],
        });

        const manager = new CalcManager();
        manager.fleetInfo = fleetInfo;
        manager.battleInfo = new BattleInfo({
          battleCount: 2,
          fleets: [makeBattle(FORMATION.DIAMOND), makeBattle(FORMATION.LINE_AHEAD)],
        });
        manager.mainBattle = mainBattle;
        return manager;
      };

      const m0 = makeManager(0);
      Math.random = createMulberry32(424242);
      applySimulationOutput(m0, runAirCalcSimulation(extractSimulationInput(m0, iterations)));

      const m1 = makeManager(1);
      Math.random = createMulberry32(424242);
      applySimulationOutput(m1, runAirCalcSimulation(extractSimulationInput(m1, iterations)));

      const diamondRemaining = m1.battleInfo.fleets[0].allPlanes[1].item.slotResult;
      const lineAheadRemaining = m1.battleInfo.fleets[1].allPlanes[1].item.slotResult;
      assert.ok(diamondRemaining < lineAheadRemaining, `expected diamond (${diamondRemaining}) < lineAhead (${lineAheadRemaining})`);
      assert.equal(m0.battleInfo.fleets[0].allPlanes[1].item.slotResult, diamondRemaining);
      assert.equal(m0.battleInfo.fleets[1].allPlanes[1].item.slotResult, lineAheadRemaining);
    } finally {
      Math.random = originalRandom;
    }
  });

  it('道中航空戦マスでも 1 回目の敵撃墜が反映され、2 回目航空戦が撃墜後の敵制空値で計算される', () => {
    const originalRandom = Math.random;
    const iterations = 1000;
    try {
      const makeManager = (mainBattle: number) => {
        const fighter = makeItemMaster({ id: 55, name: '紫電改二', apiTypeId: 6, iconTypeId: 6, antiAir: 12 });
        const bomber = makeItemMaster({ id: 60, name: '流星改', apiTypeId: 8, iconTypeId: 8, torpedo: 12, antiAir: 2 });
        const enemyFighter = makeItemMaster({ id: 1518, name: '深海艦戦', apiTypeId: 6, iconTypeId: 6, antiAir: 6 });
        const enemyBomber = makeItemMaster({ id: 1520, name: '深海艦攻', apiTypeId: 8, iconTypeId: 8, torpedo: 12, antiAir: 2 });
        const itemMasters = [fighter, bomber, enemyFighter, enemyBomber];

        const cv = makeShipMaster(101, '加賀改', 11, [40, 40, 40], 90);
        const ship = new Ship({
          master: cv,
          level: 99,
          items: [
            new Item({ master: fighter, slot: 40, level: 100 }),
            new Item({ master: fighter, slot: 40, level: 100 }),
            new Item({ master: bomber, slot: 40, level: 100 }),
          ],
        });
        const fleetInfo = new FleetInfo({ fleets: [new Fleet({ ships: [ship], formation: FORMATION.DIAMOND })], mainFleetIndex: 0 });
        const enemyCvMaster = makeEnemyMaster(1601, '空母ヲ級改', 11, [32, 32], [1518, 1520], 90);
        const makeBattle = (cellType: number) => new EnemyFleet({
          cellType,
          formation: FORMATION.DIAMOND,
          mainFleetFormation: FORMATION.DIAMOND,
          enemies: [Enemy.createEnemyFromMasterId(1601, false, [enemyCvMaster], itemMasters)],
        });

        const manager = new CalcManager();
        manager.fleetInfo = fleetInfo;
        manager.battleInfo = new BattleInfo({
          battleCount: 2,
          fleets: [makeBattle(CELL_TYPE.AERIAL_COMBAT), makeBattle(CELL_TYPE.NORMAL)],
        });
        manager.mainBattle = mainBattle;
        return manager;
      };

      const mMain0 = makeManager(0);
      Math.random = createMulberry32(777777);
      applySimulationOutput(mMain0, runAirCalcSimulation(extractSimulationInput(mMain0, iterations)));

      const mMain1 = makeManager(1);
      Math.random = createMulberry32(777777);
      applySimulationOutput(mMain1, runAirCalcSimulation(extractSimulationInput(mMain1, iterations)));

      const enemyPlane = mMain1.battleInfo.fleets[0].allPlanes[0].item;
      assert.ok(enemyPlane.slotResult < enemyPlane.fullSlot);
      assert.deepEqual(
        mMain1.fleetInfo.mainFleet.allPlanes.map((p) => p.slotHistories),
        mMain0.fleetInfo.mainFleet.allPlanes.map((p) => p.slotHistories),
      );
      assert.deepEqual(
        mMain1.fleetInfo.mainFleet.allPlanes.map((p) => p.slotResult),
        mMain0.fleetInfo.mainFleet.allPlanes.map((p) => p.slotResult),
      );
    } finally {
      Math.random = originalRandom;
    }
  });

  it('複数戦で各戦闘終了後の自艦隊残機数ヒストグラム（battleSlotHistograms）を保持する', () => {
    const iterations = 500;
    const manager = buildScenarioManager();
    const battleCount = manager.battleInfo.fleets.length;
    assert.ok(battleCount >= 2);

    const output = runAirCalcSimulation(extractSimulationInput(manager, iterations));
    applySimulationOutput(manager, output);

    const planes = manager.fleetInfo.mainFleet.allPlanes;
    assert.ok(planes.length > 0);

    const avgFromHistogram = (hist: readonly number[]): number => {
      const total = hist.reduce((acc, v) => acc + v, 0);
      const sum = hist.reduce((acc, cnt, slot) => acc + cnt * slot, 0);
      return total > 0 ? sum / total : 0;
    };

    for (let i = 0; i < planes.length; i += 1) {
      const plane = planes[i];
      assert.equal(plane.battleSlotHistograms.length, battleCount);
      for (let b = 0; b < battleCount; b += 1) {
        const hist = plane.battleSlotHistograms[b];
        const sum = hist.reduce((acc, v) => acc + v, 0);
        assert.equal(sum, iterations);
        if (b > 0) {
          assert.ok(avgFromHistogram(hist) <= avgFromHistogram(plane.battleSlotHistograms[b - 1]) + 1e-9);
        }
      }
      assert.deepEqual(plane.battleSlotHistograms[battleCount - 1], plane.slotHistogram);
    }
  });

  it('防空通常・重爆・超重爆モードを正しく計算できる', () => {
    const interceptor = makeItemMaster({
      id: 221,
      name: '秋水',
      apiTypeId: 48,
      iconTypeId: 44,
      antiAir: 3,
      antiBomber: 8,
      interception: 9,
      radius: 2,
      cost: 8,
    });
    const enemyBomber = makeItemMaster({
      id: 1520,
      name: '深海重爆',
      apiTypeId: 8,
      iconTypeId: 8,
      antiAir: 15,
    });

    const ab = new Airbase({
      mode: AB_MODE.DEFENSE,
      items: [new Item({ master: interceptor, slot: 18, level: 100 })],
    });
    const manager = new CalcManager();
    manager.airbaseInfo = new AirbaseInfo({ airbases: [ab], isDefense: true, difficultyLevel: 3 });

    const raidFleet = new EnemyFleet({
      cellType: CELL_TYPE.AIR_RAID,
      enemies: [Enemy.createEnemyFromMasterId(1900, false, [makeEnemyMaster(1900, '深海爆撃隊', 11, [30], [1520])], [enemyBomber])],
    });
    manager.battleInfo = new BattleInfo({ airRaidFleet: raidFleet });

    assert.ok(raidFleet.airbaseAirPower > 0);
    assert.ok(manager.airbaseInfo.defenseAirPower > 0);

    const defOut = runAirCalcSimulation(extractSimulationInput(manager, 1000));
    assert.equal(defOut.mode, 'defense');
    applySimulationOutput(manager, defOut);
    assert.equal(
      manager.airbaseInfo.airbases[0].resultWave1.airState.value,
      CommonCalc.getAirState(manager.airbaseInfo.defenseAirPower, raidFleet.airbaseAirPower),
    );
    assert.notEqual(manager.airbaseInfo.airbases[0].resultWave1.airState.value, AIR_STATE.NONE);

    // 超重爆防空
    const superRaidFleet = new EnemyFleet({
      cellType: CELL_TYPE.SUPER_HIGH_AIR_RAID,
      enemies: [Enemy.createEnemyFromMasterId(1900, false, [makeEnemyMaster(1900, '超重爆', 11, [30], [1520])], [enemyBomber])],
    });
    manager.battleInfo = new BattleInfo({ airRaidFleet: superRaidFleet });
    assert.ok(superRaidFleet.airbaseAirPower > 0);
    const superOut = runAirCalcSimulation(extractSimulationInput(manager, 500));
    assert.equal(superOut.mode, 'superAirRaid');
    applySimulationOutput(manager, superOut);
    assert.equal(manager.airbaseInfo.superHighAirRaidResults.length, 3);
  });

  it('100,000 回シミュレーションが正常に完走しベンチマーク時間を取得できる', () => {
    const manager = buildScenarioManager();
    const input = extractSimulationInput(manager, 100000);
    const output = runAirCalcSimulation(input);
    applySimulationOutput(manager, output);
    console.log(`[benchmark] 100,000 iterations (3 battles + 2 airbases + union): ${output.durationMs.toFixed(1)} ms`);
    assert.ok(output.durationMs >= 0);
    assert.equal(manager.fleetInfo.mainFleet.mainResult.rates.length, 6);
  });

  it('7 戦（うち 4 戦敵機あり）× 10,000 回シミュレーションが高速に完走する', () => {
    const base = buildScenarioManager();
    const enemyBattle = base.battleInfo.fleets[0];
    const emptyBattle = new EnemyFleet({
      cellType: CELL_TYPE.NORMAL,
      formation: FORMATION.LINE_AHEAD,
      mainFleetFormation: FORMATION.LINE_AHEAD,
      enemies: [],
    });
    const cloneBattle = (ef: EnemyFleet, mainFleetFormation: number) => new EnemyFleet({
      fleet: ef,
      mainFleetFormation,
    });
    base.battleInfo = new BattleInfo({
      battleCount: 7,
      fleets: [
        cloneBattle(enemyBattle, FORMATION.DIAMOND),
        emptyBattle,
        cloneBattle(enemyBattle, FORMATION.LINE_AHEAD),
        emptyBattle,
        cloneBattle(enemyBattle, FORMATION.DIAMOND),
        emptyBattle,
        cloneBattle(enemyBattle, FORMATION.LINE_AHEAD),
      ],
    });
    base.mainBattle = 6;

    const input = extractSimulationInput(base, 10000);
    const output = runAirCalcSimulation(input);
    assert.equal(output.mode, 'normal');
    applySimulationOutput(base, output);
    console.log(`[benchmark] 10,000 iterations (7 battles / 4 with planes + 2 airbases + union): ${output.durationMs.toFixed(1)} ms`);
    assert.equal(output.battleEnemies.length, 7);
    assert.equal(base.fleetInfo.mainFleet.results.length, 7);
  });
});
