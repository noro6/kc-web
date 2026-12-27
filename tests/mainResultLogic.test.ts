import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import AirCalcResult from '../src/classes/airCalcResult';
import Airbase from '../src/classes/airbase/airbase';
import { AB_MODE, AIR_STATE, FLEET_TYPE, SUPPORT_TYPE } from '../src/classes/const';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import {
  buildAirbaseWaveResults,
  buildSupportFleetRows,
  calcRemainingRatio,
  calculateAirbaseResourceConsumption,
  calculateFleetResourceConsumption,
  calculateRemainingFuelAndAmmo,
  computeSlotRangeSummary,
  getAirStateBadgeVariant,
  getDeathRateSeverity,
  getDominantRateIndex,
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
    assert.equal(waveRows[0].wave, 2);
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
    assert.equal(rows[0].hasAirOrAswSupport, true);
    assert.equal(rows[0].avgEnemyAirPower, 0);
    assert.deepEqual(rows[0].enemyBorders, []);
  });

  it('populates support fleet border fields and hasAirOrAswSupport flag', () => {
    const info = new FleetInfo({ fleets: [new Fleet(), new Fleet(), new Fleet()], mainFleetIndex: 0 });
    Object.assign(info.fleets[1], {
      supportTypes: [SUPPORT_TYPE.AIRSTRIKE],
      supportAirPower: 120,
      supportAswAirPower: 0,
    });
    const res = new AirCalcResult();
    res.supportRates = [0, 80, 20, 0, 0, 0];
    res.avgEnemySupportAirPower = 50;
    info.fleets[1].results = [res];

    Object.assign(info.fleets[2], {
      supportTypes: [SUPPORT_TYPE.SHELLING],
      supportAirPower: 0,
      supportAswAirPower: 0,
    });

    const rows = buildSupportFleetRows(info, undefined, (k) => k, 'NO_ASW');
    assert.equal(rows[0].hasAirOrAswSupport, false);
    assert.equal(rows[1].hasAirOrAswSupport, true);
    assert.equal(rows[1].avgEnemyAirPower, 50);
    assert.deepEqual(rows[1].enemyBorders, [150, 75, 34, 17]);
    assert.equal(rows[2].hasAirOrAswSupport, false);
  });

  it('selects the support result matching the specified battleIndex', () => {
    const info = new FleetInfo({ fleets: [new Fleet(), new Fleet()], mainFleetIndex: 0 });
    Object.assign(info.fleets[1], {
      supportTypes: [SUPPORT_TYPE.AIRSTRIKE],
      supportAirPower: 120,
      supportAswAirPower: 0,
    });
    const r0 = new AirCalcResult();
    r0.supportRates = [100, 0, 0, 0, 0, 0];
    r0.avgEnemySupportAirPower = 20;
    const r1 = new AirCalcResult();
    r1.supportRates = [0, 30, 70, 0, 0, 0];
    r1.avgEnemySupportAirPower = 90;
    info.fleets[1].results = [r0, r1];

    const rowsBattle0 = buildSupportFleetRows(info, undefined, (k) => k, 'NO_ASW', 0);
    assert.deepEqual(rowsBattle0[1].rates, [100, 0, 0, 0, 0]);
    assert.equal(rowsBattle0[1].avgEnemyAirPower, 20);

    const rowsBattle1 = buildSupportFleetRows(info, undefined, (k) => k, 'NO_ASW', 1);
    assert.deepEqual(rowsBattle1[1].rates, [0, 30, 70, 0, 0]);
    assert.equal(rowsBattle1[1].avgEnemyAirPower, 90);
  });

  it('maps air state variants, death rate severity, remaining ratio, and dominant rate index', () => {
    assert.equal(getAirStateBadgeVariant(AIR_STATE.KAKUHO), 'as-plus');
    assert.equal(getAirStateBadgeVariant(AIR_STATE.YUSEI), 'as');
    assert.equal(getAirStateBadgeVariant(AIR_STATE.KINKO), 'ap');
    assert.equal(getAirStateBadgeVariant(AIR_STATE.RESSEI), 'ad');
    assert.equal(getAirStateBadgeVariant(AIR_STATE.SOSHITSU), 'ai');
    assert.equal(getAirStateBadgeVariant(AIR_STATE.NONE), 'neutral');

    assert.equal(getDeathRateSeverity(0), 0);
    assert.equal(getDeathRateSeverity(9.9), 1);
    assert.equal(getDeathRateSeverity(10), 2);
    assert.equal(getDeathRateSeverity(29.9), 2);
    assert.equal(getDeathRateSeverity(30), 3);

    assert.equal(calcRemainingRatio(18, 0), 0);
    assert.equal(calcRemainingRatio(-5, 18), 0);
    assert.equal(calcRemainingRatio(9, 18), 50);
    assert.equal(calcRemainingRatio(25, 18), 100);

    assert.equal(getDominantRateIndex([0, 0, 0, 0, 0, 100]), -1);
    assert.equal(getDominantRateIndex([10, 70, 20, 0, 0, 0]), 1);
    assert.equal(getDominantRateIndex([0, 0, 0, 0, 55, 0]), 4);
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

  describe('computeSlotRangeSummary', () => {
    it('computes percentiles, min, max, and positions from histogram', () => {
      // Total = 100, slots 2..8
      const hist = [0, 0, 5, 10, 20, 30, 20, 10, 5];
      const summary = computeSlotRangeSummary(hist, 20, 5);
      assert.equal(summary.hasDistribution, true);
      assert.equal(summary.fullSlot, 20);
      assert.equal(summary.avg, 5);
      assert.equal(summary.min, 2);
      assert.equal(summary.p10, 3);
      assert.equal(summary.median, 5);
      assert.equal(summary.p90, 7);
      assert.equal(summary.max, 8);
      assert.equal(summary.minPct, 10);
      assert.equal(summary.p10Pct, 15);
      assert.equal(summary.avgPct, 25);
      assert.equal(summary.p90Pct, 35);
      assert.equal(summary.maxPct, 40);
    });

    it('computes asymmetric histogram where min is 0 and p10 > 0', () => {
      // 3% chance of wiping to 0, bulk around 10..15
      const hist = new Array<number>(21).fill(0);
      hist[0] = 3;
      hist[6] = 7;
      hist[10] = 40;
      hist[12] = 40;
      hist[16] = 10;
      const summary = computeSlotRangeSummary(hist, 20, 11);
      assert.equal(summary.hasDistribution, true);
      assert.equal(summary.min, 0);
      assert.equal(summary.p10, 6);
      assert.equal(summary.median, 10);
      assert.equal(summary.p90, 12);
      assert.equal(summary.max, 16);
      assert.equal(summary.minPct, 0);
      assert.equal(summary.p10Pct, 30);
      assert.equal(summary.maxPct, 80);
    });

    it('handles undamaged single-slot distribution', () => {
      const hist = new Array<number>(19).fill(0);
      hist[18] = 1000;
      const summary = computeSlotRangeSummary(hist, 18, 18);
      assert.equal(summary.hasDistribution, true);
      assert.equal(summary.min, 18);
      assert.equal(summary.p10, 18);
      assert.equal(summary.median, 18);
      assert.equal(summary.p90, 18);
      assert.equal(summary.max, 18);
      assert.equal(summary.minPct, 100);
      assert.equal(summary.maxPct, 100);
    });

    it('falls back to fallbackMin/fallbackMax when histogram is empty', () => {
      const summary = computeSlotRangeSummary([], 20, 10, 4, 16);
      assert.equal(summary.hasDistribution, false);
      assert.equal(summary.min, 4);
      assert.equal(summary.p10, 4);
      assert.equal(summary.median, 10);
      assert.equal(summary.p90, 16);
      assert.equal(summary.max, 16);
      assert.equal(summary.minPct, 20);
      assert.equal(summary.avgPct, 50);
      assert.equal(summary.maxPct, 80);
    });

    it('returns zeros safely when fullSlot <= 0', () => {
      const summary = computeSlotRangeSummary([5], 0, 0, 0, 0);
      assert.deepEqual(summary, {
        fullSlot: 0,
        avg: 0,
        min: 0,
        p10: 0,
        median: 0,
        p90: 0,
        max: 0,
        hasDistribution: false,
        minPct: 0,
        p10Pct: 0,
        avgPct: 0,
        p90Pct: 0,
        maxPct: 0,
      });
    });
  });
});
