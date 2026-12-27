import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import AirCalcResult from '../src/classes/airCalcResult';
import Airbase from '../src/classes/airbase/airbase';
import { AB_MODE, FLEET_TYPE, SUPPORT_TYPE } from '../src/classes/const';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import {
  buildAirbaseWaveResults,
  buildSupportFleetRows,
  calculateAirbaseResourceConsumption,
  calculateFleetResourceConsumption,
  calculateRemainingFuelAndAmmo,
  resolveShipLocationInFleetInfo,
} from '../src/composables/mainResultLogic';

function makeShip(level: number, fuel: number, ammo: number): Ship {
  const master = new ShipMaster();
  Object.assign(master, { id: 1, name: 'TestShip', type: 7, fuel, ammo, slots: [18, 18, 0, 0] });
  return new Ship({ master, level });
}

describe('mainResultLogic', () => {
  it('calculates remaining fuel/ammo and warning levels across battles', () => {
    const res = calculateRemainingFuelAndAmmo([
      [20, 20],
      [20, 20],
      [20, 20],
      [20, 20],
    ]);
    assert.equal(res.length, 4);
    assert.deepEqual(res[0], {
      fuel: { value: 100, level: 0, corrText: '' },
      ammo: { value: 100, level: 0, corrText: '' },
    });
    assert.equal(res[2].fuel.value, 60);
    assert.equal(res[2].fuel.level, 1);
    assert.equal(res[2].fuel.corrText, '15');
    assert.equal(res[3].ammo.value, 40);
    assert.equal(res[3].ammo.level, 2);
    assert.equal(res[3].ammo.corrText, '× 0.8');
  });

  it('calculates fleet resource consumption without mutating ships and applies marriage discount', () => {
    const unmarried = makeShip(90, 100, 100);
    const married = makeShip(120, 100, 100);
    const [fuel, ammo] = calculateFleetResourceConsumption(
      [unmarried, married],
      [[20, 20], [20, 20]],
    );
    // unmarried: 40/40, married: floor(40 * 0.85) = 34/34
    assert.equal(fuel, 74);
    assert.equal(ammo, 74);
    assert.equal('consumptionFuel' in unmarried, false);
  });

  it('sums resources only for sortieing airbases', () => {
    const sortie = new Airbase();
    Object.assign(sortie, {
      mode: AB_MODE.BATTLE,
      fuel: 10,
      ammo: 20,
      totalSupplyFuel: 5,
      totalSupplyBauxite: 30,
      totalUsedSteel: 15,
    });
    const standby = new Airbase();
    Object.assign(standby, {
      mode: AB_MODE.WAIT,
      fuel: 99,
      ammo: 99,
      totalSupplyFuel: 99,
      totalSupplyBauxite: 99,
      totalUsedSteel: 99,
    });
    assert.deepEqual(calculateAirbaseResourceConsumption([sortie, standby]), [15, 20, 15, 30]);
  });

  it('builds airbase wave rows matching the target battle index', () => {
    const ab1 = new Airbase({ battleTarget: [0, 1] });
    Object.assign(ab1, { mode: AB_MODE.BATTLE });
    const ab2 = new Airbase({ battleTarget: [0, 0] });
    Object.assign(ab2, { mode: AB_MODE.DEFENSE });
    const waveRows = buildAirbaseWaveResults([ab1, ab2], 1, (n, w) => `AB${n}-W${w}`);
    assert.equal(waveRows.length, 1);
    assert.equal(waveRows[0].text, 'AB1-W2');
    assert.equal(waveRows[0].baseIndex, 0);
  });

  it('handles ASW-only support fleet on a non-ASW node', () => {
    const info = new FleetInfo({ fleets: [new Fleet()], mainFleetIndex: 0 });
    Object.assign(info.fleets[0], {
      supportTypes: [SUPPORT_TYPE.ANTI_SUBMARINE],
      enabledAswSupport: true,
      supportAirPower: 0,
      supportAswAirPower: 50,
    });
    const res = new AirCalcResult();
    res.supportRates = [100, 0, 0, 0, 0, 0];
    res.avgEnemySupportAirPower = 10;
    info.fleets[0].results = [res];

    const enemyFleet = new EnemyFleet();
    Object.assign(enemyFleet, { isAswSupportCell: false });

    const rows = buildSupportFleetRows(info, enemyFleet, (k) => k, 'NO_ASW');
    assert.equal(rows[0].enemyAirPower, 'NO_ASW');
    assert.deepEqual(rows[0].rates, [0, 0, 0, 0, 0]);
  });

  it('resolves exact ship location in both single and combined fleets', () => {
    const f0 = new Fleet({ ships: [makeShip(90, 50, 50)] });
    const f1 = new Fleet({ ships: [makeShip(90, 50, 50)] });
    const info = new FleetInfo({ fleets: [f0, f1], isUnion: true, fleetType: FLEET_TYPE.CTF, mainFleetIndex: 0 });
    const actualS0 = info.fleets[0].ships[0];
    const actualS1 = info.fleets[1].ships[0];

    assert.deepEqual(resolveShipLocationInFleetInfo(info, actualS0), { fleetIndex: 0, shipIndex: 0 });
    assert.deepEqual(resolveShipLocationInFleetInfo(info, actualS1), { fleetIndex: 1, shipIndex: 0 });
    assert.equal(resolveShipLocationInFleetInfo(info, makeShip(1, 10, 10)), null);
  });
});
