import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateAirstrikeRows,
  createAirstrikeItem,
  getAirbaseMapBonus,
  getAirstrikeTerms,
  getRikuteiBonus,
  histogramToSlotDist,
  type AirstrikeOptions,
} from '../src/classes/aerialCombat/airstrikeDamage';
import Airbase from '../src/classes/airbase/airbase';
import Const, { SHIP_TYPE } from '../src/classes/const';
import Enemy from '../src/classes/enemy/enemy';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';

function makeItem(id: number, params: { type?: number; torpedo?: number; asw?: number; antiAir?: number } = {}): Item {
  const master = new ItemMaster({
    id,
    name: `item${id}`,
    type: params.type ?? 47,
    itype: 37,
    torpedo: params.torpedo ?? 0,
    asw: params.asw ?? 0,
    antiAir: params.antiAir ?? 0,
  });
  return new Item({ master, slot: 18 });
}

function makeEnemy(hp: number, armor: number, type: number = SHIP_TYPE.DD): Enemy {
  const master = new EnemyMaster();
  Object.assign(master, { id: 1501, name: 'enemy', type, hp, armor });
  return new Enemy(master, []);
}

function makeOptions(item: Item): AirstrikeOptions {
  return {
    attacker: new Airbase({ items: [item] }),
    item,
    isUnion: false,
    isCritical: false,
    contactBonus: 1,
    rikuteiBonus: 1,
    manualAfterCapBonus: 1,
  };
}

describe('airstrikeDamage', () => {
  it('converts a histogram to a slot distribution', () => {
    assert.deepEqual(histogramToSlotDist([]), []);
    assert.deepEqual(histogramToSlotDist([0, 0]), []);
    assert.deepEqual(histogramToSlotDist([1, 0, 3]), [{ slot: 0, rate: 0.25 }, { slot: 2, rate: 0.75 }]);
  });

  it('resolves the initial land-based recon bonus', () => {
    assert.equal(getRikuteiBonus([makeItem(1)]), 1);
    assert.equal(getRikuteiBonus([makeItem(311)]), 1.12);
    assert.equal(getRikuteiBonus([makeItem(480)]), 1.12);
    assert.equal(getRikuteiBonus([makeItem(311), makeItem(312)]), 1.15);
  });

  it('applies airbase map bonuses only for the matching area', () => {
    const [bonus] = Const.AIRBASE_MAP_BONUSES;
    assert.equal(getAirbaseMapBonus(0, [makeItem(bonus.items[0])]), 1);
    assert.equal(getAirbaseMapBonus(bonus.area, [makeItem(999999)]), 1);
    assert.notEqual(getAirbaseMapBonus(bonus.area, [makeItem(bonus.items[0])]), 1);
  });

  it('keeps the synergy bonuses when remodel and slot are overridden', () => {
    const base = makeItem(168, { torpedo: 10 });
    base.attackerTorpedoBonus = 2;
    base.crewBomberBonus = 1;
    const item = createAirstrikeItem(base, 9, 10);
    assert.equal(item.fullSlot, 9);
    assert.equal(item.remodel, 10);
    assert.equal(item.attackerTorpedoBonus, 2);
    assert.equal(item.crewBomberBonus, 1);
  });

  it('reports a certain kill and damage range against a weak ship', () => {
    const options = makeOptions(makeItem(168, { torpedo: 20 }));
    const [row] = calculateAirstrikeRows(options, [{ slot: 18, rate: 1 }], [makeEnemy(10, 1)]);
    assert.equal(row.status, 'normal');
    assert.equal(row.death, 100);
    assert.equal(row.taiha, 0);
    assert.ok(row.minDamage >= 10 && row.minDamage <= row.maxDamage);
  });

  it('switches submarine handling by the asw value and hides non-attackers', () => {
    const submarine = makeEnemy(20, 5, SHIP_TYPE.SS);
    const dist = [{ slot: 18, rate: 1 }];
    const getStatus = (item: Item, defense: Enemy) => calculateAirstrikeRows(makeOptions(item), dist, [defense])[0].status;

    assert.equal(getStatus(makeItem(168, { torpedo: 10, asw: 6 }), submarine), 'disabledAsw');
    assert.equal(getStatus(makeItem(168, { torpedo: 10, asw: 7 }), submarine), 'normal');
    assert.equal(getStatus(makeItem(55, { type: 6, antiAir: 9 }), submarine), 'none');
    assert.equal(getStatus(makeItem(55, { type: 6, antiAir: 9 }), makeEnemy(20, 5)), 'none');
  });

  it('returns calculation terms for surface and submarine targets', () => {
    const options = makeOptions(makeItem(168, { torpedo: 10, asw: 8 }));
    const surface = getAirstrikeTerms(options, makeEnemy(20, 5), 18);
    const submarine = getAirstrikeTerms(options, makeEnemy(20, 5, SHIP_TYPE.SS), 18);
    assert.ok(surface.length > 0 && surface.every((v) => v.post.finalFirePower > 0));
    assert.ok(submarine.length > 0 && submarine.every((v) => v.post.isSubmarine));
  });
});
