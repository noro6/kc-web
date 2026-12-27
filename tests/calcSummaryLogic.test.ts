import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Airbase from '../src/classes/airbase/airbase';
import { AB_MODE } from '../src/classes/const';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import Fleet from '../src/classes/fleet/fleet';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  evaluateAirbaseRangeErrors,
  summarizeFleetLossRisk,
} from '../src/composables/calcSummaryLogic';

function makePlane(id: number, name: string, radius: number, fullSlot: number, extra: Partial<Item> = {}): Item {
  const master = new ItemMaster();
  Object.assign(master, {
    id,
    name,
    apiTypeId: 6, // 艦戦相当（isPlane = true）
    iconTypeId: 6,
    isPlane: true,
    radius,
    antiAir: 10,
  });
  const item = new Item({ master, slot: fullSlot });
  Object.assign(item, extra);
  return item;
}

function makeAirbase(mode: number, items: Item[], battleTarget: number[]): Airbase {
  const ab = new Airbase({ mode, items, battleTarget });
  return ab;
}

function makeEnemyFleet(area: number, nodeName: string, radius: number[]): EnemyFleet {
  const ef = new EnemyFleet();
  Object.assign(ef, { area, nodeName, radius });
  return ef;
}

function makeShip(id: number, name: string, shipType: number, items: Item[], allPlaneDeathRate = 0, isActive = true): Ship {
  const master = new ShipMaster();
  // type 7 = 軽空母, 11 = 正規空母, 18 = 装甲空母, 8 = 戦艦
  Object.assign(master, {
    id,
    name,
    type: shipType,
    isCV: shipType === 7 || shipType === 11 || shipType === 18,
    slotCount: items.length,
    slots: items.map((v) => v.fullSlot),
  });
  const ship = new Ship({ master, level: 99, items, isActive });
  ship.allPlaneDeathRate = allPlaneDeathRate;
  return ship;
}

describe('calcSummaryLogic', () => {
  describe('evaluateAirbaseRangeErrors', () => {
    it('returns empty when all sortieing airbases meet required radius', () => {
      const ab = makeAirbase(AB_MODE.BATTLE, [makePlane(1, 'Zero', 7, 18)], [0, 0]);
      const battles = [makeEnemyFleet(11, 'A', [5])];
      assert.deepEqual(evaluateAirbaseRangeErrors([ab], battles), {
        airbaseNumbers: [],
        hasVariableRadius: false,
      });
    });

    it('detects insufficient radius and variable radius flag', () => {
      const ab1 = makeAirbase(AB_MODE.BATTLE, [makePlane(1, 'Short', 4, 18)], [0, 0]);
      const ab2 = makeAirbase(AB_MODE.BATTLE, [makePlane(2, 'Ok', 6, 18)], [0, 1]);
      const battles = [
        makeEnemyFleet(55, 'S', [5]),
        makeEnemyFleet(55, 'T', [5, 7]),
      ];
      assert.deepEqual(evaluateAirbaseRangeErrors([ab1, ab2], battles), {
        airbaseNumbers: [1, 2],
        hasVariableRadius: true,
      });
    });

    it('ignores WAIT, DEFENSE, and empty airbases', () => {
      const waitAb = makeAirbase(AB_MODE.WAIT, [makePlane(1, 'Short', 2, 18)], [0, 0]);
      const defAb = makeAirbase(AB_MODE.DEFENSE, [makePlane(1, 'Short', 2, 18)], [0, 0]);
      const emptyAb = makeAirbase(AB_MODE.BATTLE, [], [0, 0]);
      const battles = [makeEnemyFleet(55, 'S', [9])];
      assert.deepEqual(evaluateAirbaseRangeErrors([waitAb, defAb, emptyAb], battles), {
        airbaseNumbers: [],
        hasVariableRadius: false,
      });
    });

    it('applies 6-4 node N jet relaxation when can64BaseRadiusRelax is true', () => {
      const ab = makeAirbase(AB_MODE.BATTLE, [makePlane(1, 'Jet', 5, 18)], [0, 0]);
      Object.assign(ab, { hasJet: true, can64BaseRadiusRelax: true });
      const battles = [makeEnemyFleet(64, 'N', [6])];
      assert.deepEqual(evaluateAirbaseRangeErrors([ab], battles), {
        airbaseNumbers: [],
        hasVariableRadius: false,
      });

      const abNoRelax = makeAirbase(AB_MODE.BATTLE, [makePlane(1, 'HeavyJet', 5, 18)], [0, 0]);
      Object.assign(abNoRelax, { hasJet: true, can64BaseRadiusRelax: false });
      assert.deepEqual(evaluateAirbaseRangeErrors([abNoRelax], battles), {
        airbaseNumbers: [1],
        hasVariableRadius: false,
      });
    });
  });

  describe('summarizeFleetLossRisk', () => {
    it('returns empty summary when fleet has no planes', () => {
      const gun = new Item();
      const dd = makeShip(1, 'DD', 2, [gun]);
      const fleet = new Fleet({ ships: [dd] });
      assert.deepEqual(summarizeFleetLossRisk(fleet), {
        hasAnyPlane: false,
        hasAnyCarrier: false,
        maxSlotDeathRate: 0,
        slotRisks: [],
        maxAllPlaneDeathRate: 0,
        carrierRisks: [],
      });
    });

    it('reports zero risk when planes exist with no deaths', () => {
      const cv = makeShip(10, 'CV', 11, [makePlane(1, 'P1', 5, 18, { deathRate: 0, slotResult: 12 })], 0);
      const fleet = new Fleet({ ships: [cv] });
      const summary = summarizeFleetLossRisk(fleet);
      assert.equal(summary.hasAnyPlane, true);
      assert.equal(summary.hasAnyCarrier, true);
      assert.equal(summary.maxSlotDeathRate, 0);
      assert.equal(summary.maxAllPlaneDeathRate, 0);
      assert.equal(summary.slotRisks.length, 0);
      assert.equal(summary.carrierRisks.length, 0);
    });

    it('sorts slot and carrier risks descending and excludes non-CV ships from carrierRisks', () => {
      const cv1 = makeShip(10, 'CV1', 11, [
        makePlane(1, 'Low', 5, 18, { deathRate: 5.5, slotResult: 10 }),
        makePlane(2, 'High', 5, 12, { deathRate: 32.1, slotResult: 4 }),
      ], 12.3);
      const cv2 = makeShip(11, 'CV2', 7, [
        makePlane(3, 'Mid', 5, 15, { deathRate: 18.2, slotResult: 7 }),
      ], 28.9);
      const bb = makeShip(12, 'BB', 8, [
        makePlane(4, 'Spotter', 5, 4, { deathRate: 40.0, slotResult: 1 }),
      ], 40.0);
      const inactiveCv = makeShip(13, 'InactiveCV', 11, [
        makePlane(5, 'Ignored', 5, 18, { deathRate: 99, slotResult: 0 }),
      ], 99, false);

      const fleet = new Fleet({ ships: [cv1, cv2, bb, inactiveCv] });
      const summary = summarizeFleetLossRisk(fleet);

      assert.equal(summary.hasAnyPlane, true);
      assert.equal(summary.hasAnyCarrier, true);
      assert.equal(summary.maxSlotDeathRate, 40.0);
      assert.deepEqual(summary.slotRisks.map((v) => v.item.data.name), ['Spotter', 'High', 'Mid', 'Low']);
      assert.equal(summary.slotRisks[1].avgSlot, 4);
      assert.equal(summary.maxAllPlaneDeathRate, 28.9);
      assert.deepEqual(summary.carrierRisks.map((v) => v.ship.data.name), ['CV2', 'CV1']);
    });
  });
});
