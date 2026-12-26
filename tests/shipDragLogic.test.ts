import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import { canDropShipToTarget, canStartShipDrag } from '../src/composables/shipDragLogic';

describe('shipDragLogic', () => {
  const master = new ShipMaster({
    id: 1,
    album: 1,
    type: 2,
    name: '吹雪',
    yomi: 'ふぶき',
    s_count: 3,
    slots: [0, 0, 0],
    final: 1,
    orig: 1,
    ver: 1,
    range: 1,
    type2: 12,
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
  const activeShip = new Ship({ master });
  const emptyShip = new Ship();
  const trayShip = new Ship({ master: new ShipMaster(), isTray: true, isActive: false });

  it('allows starting drag only for non-empty or tray ships', () => {
    assert.equal(canStartShipDrag(activeShip), true);
    assert.equal(canStartShipDrag(trayShip), true);
    assert.equal(canStartShipDrag(emptyShip), false);
  });

  it('disallows dropping onto self and allows different slot or fleet', () => {
    const source = { fleetIndex: 0, shipIndex: 1, ship: activeShip };
    assert.equal(canDropShipToTarget(null, 0, 0), false);
    assert.equal(canDropShipToTarget(source, 0, 1), false);
    assert.equal(canDropShipToTarget(source, 0, 2), true);
    assert.equal(canDropShipToTarget(source, 1, 1), true);
  });
});
