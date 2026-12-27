import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import AirCalcResult from '../src/classes/airCalcResult';
import {
  applySimulationOutput,
  extractSimulationInput,
  runAirCalcSimulation,
} from '../src/classes/aerialCombat/simulationRunner';
import AirbaseInfo from '../src/classes/airbase/airbaseInfo';
import CalcManager from '../src/classes/calcManager';
import { CELL_TYPE, FLEET_TYPE, FORMATION } from '../src/classes/const';
import BattleInfo from '../src/classes/enemy/battleInfo';
import Enemy from '../src/classes/enemy/enemy';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import type { MasterEnemy, MasterItem, MasterShip } from '../src/classes/interfaces/master';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';

function makeItemMaster(id: number, name: string, apiTypeId: number, iconTypeId: number, antiAir: number): ItemMaster {
  const master: MasterItem = {
    id,
    name,
    type: apiTypeId,
    itype: iconTypeId,
    antiAir,
    canRemodel: 0,
  };
  return new ItemMaster(master);
}

function makeShipMaster(id: number, name: string, type: number, slots: number[]): ShipMaster {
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
    anti_air: 80,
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

function makeEnemyMaster(id: number, name: string, type: number, slots: number[], items: number[]): EnemyMaster {
  const master: MasterEnemy = {
    id,
    name,
    type,
    slot_count: slots.length,
    slots,
    items,
    hp: 250,
    armor: 120,
    aa: 80,
    speed: 10,
    unknown: 0,
  };
  return new EnemyMaster(master);
}

function buildUnionVsEnemyManager(enemyIsUnion: boolean): CalcManager {
  const carrierFighter = makeItemMaster(1, '試製艦戦', 6, 6, 12);
  const seaplaneFighter = makeItemMaster(2, '試製水戦', 45, 43, 5);
  const enemyFighter = makeItemMaster(3, '敵艦戦', 6, 6, 10);

  const carrier = makeShipMaster(101, 'テスト空母', 11, [24, 18, 12, 6]);
  const cruiser = makeShipMaster(102, 'テスト航巡', 6, [12, 12]);

  const mainShip = new Ship({
    master: carrier,
    level: 99,
    items: [new Item({ master: carrierFighter, slot: 24, level: 0 })],
  });
  const escortShip = new Ship({
    master: cruiser,
    level: 99,
    isEscort: true,
    items: [
      new Item({ master: seaplaneFighter, slot: 12, level: 0 }),
      new Item({ master: seaplaneFighter, slot: 12, level: 0 }),
    ],
  });

  const mainFleet = new Fleet({ ships: [mainShip], formation: FORMATION.DIAMOND });
  const escortFleet = new Fleet({ ships: [escortShip], formation: FORMATION.DIAMOND });

  const fleetInfo = new FleetInfo({
    fleets: [mainFleet, escortFleet],
    fleetType: FLEET_TYPE.CTF,
    isUnion: true,
    mainFleetIndex: 0,
  });

  const enemyMainMaster = makeEnemyMaster(1501, '敵空母', 11, [36], [3]);
  const enemyMain = Enemy.createEnemyFromMaster(enemyMainMaster, false, [enemyFighter]);
  const enemies = [enemyMain];
  if (enemyIsUnion) {
    const enemyEscortMaster = makeEnemyMaster(1502, '敵駆逐', 2, [], []);
    enemies.push(Enemy.createEnemyFromMaster(enemyEscortMaster, true, []));
  }
  const enemyFleet = new EnemyFleet({
    enemies,
    cellType: enemyIsUnion ? CELL_TYPE.GRAND : CELL_TYPE.NORMAL,
    formation: FORMATION.DIAMOND,
  });

  const manager = new CalcManager();
  manager.airbaseInfo = new AirbaseInfo();
  manager.fleetInfo = fleetInfo;
  manager.battleInfo = new BattleInfo({ fleets: [enemyFleet] });
  manager.mainBattle = 0;
  return manager;
}

describe('AirCalcResult escort air power breakdown', () => {
  it('主力200（拮抗）・随伴50・敵150 で合計50%（優勢）と主力40%（拮抗）になる', () => {
    const result = new AirCalcResult();
    result.loopSumAirPower = 250 * 10;
    result.loopSumEscortAirPower = 50 * 10;
    result.loopSumEnemyAirPower = 150 * 10;
    result.rates[1] = 10;

    AirCalcResult.formatResult(result, 10);

    assert.equal(result.avgAirPower, 250);
    assert.equal(result.avgEscortAirPower, 50);
    assert.equal(result.avgEnemyAirPower, 150);
    assert.equal(result.airStateBarWidth, 50);
    assert.equal(result.mainAirStateBarWidth, 40);
  });

  it('随伴寄与なし（loopSumEscortAirPower === 0）では mainAirStateBarWidth === airStateBarWidth', () => {
    const result = new AirCalcResult();
    result.loopSumAirPower = 250 * 10;
    result.loopSumEscortAirPower = 0;
    result.loopSumEnemyAirPower = 150 * 10;
    result.rates[1] = 10;

    AirCalcResult.formatResult(result, 10);

    assert.equal(result.avgEscortAirPower, 0);
    assert.equal(result.mainAirStateBarWidth, result.airStateBarWidth);
  });

  it('確保大幅超過（主力600・随伴50・敵150）ではバー幅は両方100%で随伴平均値は保持する', () => {
    const result = new AirCalcResult();
    result.loopSumAirPower = 650 * 10;
    result.loopSumEscortAirPower = 50 * 10;
    result.loopSumEnemyAirPower = 150 * 10;
    result.rates[0] = 10;

    AirCalcResult.formatResult(result, 10);

    assert.equal(result.avgAirPower, 650);
    assert.equal(result.avgEscortAirPower, 50);
    assert.equal(result.airStateBarWidth, 100);
    assert.equal(result.mainAirStateBarWidth, 100);
  });

  it('敵制空0の場合、主力0・随伴50なら main=0/total=100、主力100・随伴50なら両方100', () => {
    const escortOnly = new AirCalcResult();
    escortOnly.loopSumAirPower = 50 * 10;
    escortOnly.loopSumEscortAirPower = 50 * 10;
    escortOnly.loopSumEnemyAirPower = 0;
    escortOnly.rates[0] = 10;
    AirCalcResult.formatResult(escortOnly, 10);
    assert.equal(escortOnly.mainAirStateBarWidth, 0);
    assert.equal(escortOnly.airStateBarWidth, 100);

    const withMain = new AirCalcResult();
    withMain.loopSumAirPower = 150 * 10;
    withMain.loopSumEscortAirPower = 50 * 10;
    withMain.loopSumEnemyAirPower = 0;
    withMain.rates[0] = 10;
    AirCalcResult.formatResult(withMain, 10);
    assert.equal(withMain.mainAirStateBarWidth, 100);
    assert.equal(withMain.airStateBarWidth, 100);
  });

  it('通し計算：敵連合艦隊では随伴寄与が記録され、敵通常艦隊では0になる', () => {
    const unionManager = buildUnionVsEnemyManager(true);
    const unionInput = extractSimulationInput(unionManager, 100);
    const unionOutput = runAirCalcSimulation(unionInput);
    applySimulationOutput(unionManager, unionOutput);

    const unionResult = unionManager.fleetInfo.mainFleet.mainResult;
    assert.ok(unionResult.avgEscortAirPower > 0);
    assert.ok(unionResult.mainAirStateBarWidth < unionResult.airStateBarWidth);

    const singleManager = buildUnionVsEnemyManager(false);
    const singleInput = extractSimulationInput(singleManager, 100);
    const singleOutput = runAirCalcSimulation(singleInput);
    applySimulationOutput(singleManager, singleOutput);

    const singleResult = singleManager.fleetInfo.mainFleet.mainResult;
    assert.equal(singleResult.avgEscortAirPower, 0);
    assert.equal(singleResult.mainAirStateBarWidth, singleResult.airStateBarWidth);
  });
});
