import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Enemy from '../src/classes/enemy/enemy';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import { SHIP_TYPE } from '../src/classes/const';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import { calculateNightAttack } from '../src/composables/nightAttackLogic';

function makeNightCarrier(): Ship {
  const master = new ShipMaster();
  Object.assign(master, { id: 545, name: 'Saratoga', type: 11, fire: 60, slots: [18, 18, 18, 18] });
  const planeMaster = new ItemMaster({
    id: 258,
    name: 'F6F-3N',
    type: 6,
    itype: 45,
    fire: 0,
    torpedo: 0,
    bomber: 0,
  });
  return new Ship({
    master,
    level: 99,
    items: [new Item({ master: planeMaster, slot: 18 })],
  });
}

function makeEnemy(id: number, hp: number, armor: number, type: number = SHIP_TYPE.DD, isLandBase = false): Enemy {
  const master = new EnemyMaster();
  Object.assign(master, { id, name: `Enemy${id}`, type, hp, armor, isLandBase });
  return new Enemy(master, []);
}

describe('nightAttackLogic', () => {
  it('computes base/final firepower and disables submarine targets', () => {
    const ship = makeNightCarrier();
    const dd = makeEnemy(1501, 20, 5, SHIP_TYPE.DD, false);
    const ss = makeEnemy(1530, 20, 5, SHIP_TYPE.SS, false);

    const res = calculateNightAttack({
      ship,
      enemies: [dd, ss],
      ciMultiplier: 1.25,
      manualAfterCapBonus: 1,
      ammo: 1,
      isCritical: false,
    });

    assert.equal(res.ciMultiplier, 1.25);
    assert.ok(res.preCapFirePower > res.baseFirePower);
    assert.equal(res.rows[0].disabled, false);
    assert.equal(res.rows[1].disabled, true);
  });

  it('applies critical multiplier and keeps land-base flag for installation enemies', () => {
    const ship = makeNightCarrier();
    const land = makeEnemy(1600, 100, 10, SHIP_TYPE.CA, true);
    const normal = calculateNightAttack({
      ship,
      enemies: [land],
      ciMultiplier: 1,
      manualAfterCapBonus: 1,
      ammo: 1,
      isCritical: false,
    });
    const crit = calculateNightAttack({
      ship,
      enemies: [land],
      ciMultiplier: 1,
      manualAfterCapBonus: 1,
      ammo: 1,
      isCritical: true,
    });

    assert.equal(crit.rows[0].isLandBase, true);
    assert.ok(crit.finalFirePower > normal.finalFirePower);
  });
});
