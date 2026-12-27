import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import Fleet from '../src/classes/fleet/fleet';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import {
  buildAntiAirCutInBreakdown,
  buildAntiAirCutInOptions,
  calculateStage2Table,
} from '../src/composables/antiAirLogic';

function makeShip(antiAir: number): Ship {
  const master = new ShipMaster();
  Object.assign(master, { id: 1, name: 'TestAA', type: 2, antiAir, slots: [0, 0, 0, 0] });
  return new Ship({ master, level: 99 });
}

describe('antiAirLogic', () => {
  it('returns none option when fleet has no anti-air cut-ins', () => {
    const fleet = new Fleet({ ships: [makeShip(80)] });
    const opts = buildAntiAirCutInOptions(fleet, '不発');
    assert.equal(opts.length, 1);
    assert.equal(opts[0].value, 0);
    assert.equal(opts[0].rate, 100);
  });

  it('calculates stage2 table and clamps manual avoid multipliers', () => {
    const ship = makeShip(80);
    const fleet = new Fleet({ ships: [ship] });
    const result = calculateStage2Table({
      fleet,
      ships: [ship],
      formationValue: Const.FORMATIONS[0].value,
      avoidValue: Const.MANUAL_AVOID,
      adj1: 5,
      adj2: -3,
      attackerSlot: 18,
      cutInId: 0,
      isEnemyFormula: false,
      isAirRaid: false,
      isEnemyUnion: false,
    });
    assert.equal(result.adj1, 2);
    assert.equal(result.adj2, 2);
    assert.equal(result.rows.length, 1);
    assert.ok(result.rows[0].antiAirWeight >= 0);
    assert.ok(Number(result.fleetAntiAir) >= 0);
  });

  it('builds cut-in breakdown ending with the miss row summing to 100%', () => {
    const ship = makeShip(80);
    const fleet = new Fleet({ ships: [ship] });
    const breakdown = buildAntiAirCutInBreakdown(fleet, [ship], '不発');
    assert.ok(breakdown.rows.length >= 1);
    const last = breakdown.rows[breakdown.rows.length - 1];
    assert.equal(last.cutInId, 0);
    assert.equal(last.rate, 100);
    assert.equal(breakdown.totalCutInRate, 0);
  });
});
