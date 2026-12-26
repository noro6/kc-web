import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHIP_TYPE } from '../src/classes/const';
import BattleInfo from '../src/classes/enemy/battleInfo';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import { evaluateScoutWarnings, evaluateSpecialAttackWarnings } from '../src/composables/fleetWarnings';

describe('fleetWarnings', () => {
  it('flags missing LoS and aerial recon score for 6-3 J node', () => {
    const dd = new ShipMaster({
      id: 1,
      album: 1,
      name: 'DD',
      yomi: 'でぃ',
      type: SHIP_TYPE.DD,
      type2: 1,
      s_count: 3,
      slots: [0, 0, 0],
      final: 1,
      orig: 1,
      ver: 1,
      range: 1,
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
    });
    const fleetInfo = new FleetInfo({
      fleets: [new Fleet({ ships: [new Ship({ master: dd, level: 99 })] })],
    });
    const battleInfo = new BattleInfo({
      fleets: [new EnemyFleet({ area: 63, nodeName: 'J' })],
    });

    const result = evaluateScoutWarnings(fleetInfo, battleInfo);
    assert.equal(result.coefficient, 3);
    assert.equal(result.losRequired, 38);
    assert.equal(result.arScoreBorder, 16);
  });

  it('returns empty scout warning when no battle fleet exists', () => {
    const result = evaluateScoutWarnings(new FleetInfo(), new BattleInfo({ fleets: [] }));
    assert.equal(result.losRequired, 0);
    assert.equal(result.arScoreBorder, 0);
  });

  it('returns empty special attack warning for normal empty fleet', () => {
    const warnings = evaluateSpecialAttackWarnings([new Fleet()]);
    assert.deepEqual(warnings, ['']);
  });
});
