import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Airbase from '../src/classes/airbase/airbase';
import Enemy from '../src/classes/enemy/enemy';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipValidation from '../src/classes/fleet/shipValidation';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  canDropItemToTarget,
  resolveItemSlotDrop,
  type ItemSlotContext,
} from '../src/composables/itemSlotDragLogic';

function makePlane(id: number, name: string, type = 47, overrides: Partial<ItemMaster> = {}): Item {
  const m = new ItemMaster({
    id,
    name,
    type,
    itype: type,
    antiAir: 5,
    radius: 7,
    cost: 6,
  });
  Object.assign(m, overrides);
  return new Item({ master: m, slot: m.airbaseMaxSlot, remodel: 2, level: 100 });
}

function makeGun(id: number, name: string): Item {
  const m = new ItemMaster({
    id,
    name,
    type: 1,
    itype: 1,
    fire: 3,
  });
  return new Item({ master: m, slot: 0, remodel: 4 });
}

function makeLargeFlyingBoat(id: number, name: string): Item {
  const m = new ItemMaster({
    id,
    name,
    type: 41,
    itype: 33,
    scout: 6,
    radius: 20,
  });
  return new Item({ master: m, slot: 1, remodel: 0, level: 100 });
}

function makeShip(slotCount = 4, slots = [4, 4, 4, 0]): Ship {
  ShipValidation.configureMasterProvider(() => ({
    equipShips: {},
    shipTypes: [
      { api_id: 16, api_name: '水上機母艦', api_equip_type: [1, 10, 11, 41] },
    ],
    exSlotEquipShips: {},
  }));
  const sm = new ShipMaster();
  Object.assign(sm, {
    id: 491,
    name: '日進甲',
    type: 16,
    slotCount,
    slots,
  });
  return new Ship({ master: sm, items: slots.map((s) => new Item({ slot: s })) });
}

describe('itemSlotDragLogic', () => {
  it('allows plane drop to airbase and rejects non-plane', () => {
    const ab = new Airbase();
    const plane = makePlane(180, '一式陸攻');
    const gun = makeGun(2, '12.7cm連装砲');

    assert.equal(canDropItemToTarget(plane, ab, 0), true);
    assert.equal(canDropItemToTarget(gun, ab, 0), false);
    assert.equal(canDropItemToTarget(new Item(), ab, 0), false);
  });

  it('allows any item drop to enemy and checks undefined parent', () => {
    const enemy = new Enemy();
    const gun = makeGun(2, '12.7cm連装砲');

    assert.equal(canDropItemToTarget(gun, enemy, 0), true);
    assert.equal(canDropItemToTarget(gun, undefined, 0), false);
  });

  it('returns changed=false when dropping onto the same slot', () => {
    const ab = new Airbase();
    const plane = makePlane(180, '一式陸攻');
    const ctx: ItemSlotContext = {
      sourceId: 'ab-0-0',
      item: plane,
      parent: ab,
      slotIndex: 0,
      dragSlot: true,
      maxSlot: 18,
      initSlot: 18,
    };

    const res = resolveItemSlotDrop(ctx, ctx, false);
    assert.equal(res.changed, false);
    assert.equal(res.sourceItem, null);
  });

  it('moves plane to empty airbase slot and clears source', () => {
    const ab = new Airbase();
    const plane = makePlane(180, '一式陸攻');
    const src: ItemSlotContext = {
      sourceId: 'ab-0-0',
      item: plane,
      parent: ab,
      slotIndex: 0,
      dragSlot: true,
      maxSlot: 18,
      initSlot: 18,
    };
    const dst: ItemSlotContext = {
      sourceId: 'ab-0-1',
      item: new Item(),
      parent: ab,
      slotIndex: 1,
      dragSlot: true,
      maxSlot: 0,
      initSlot: 0,
    };

    const res = resolveItemSlotDrop(src, dst, false);
    assert.equal(res.changed, true);
    assert.equal(res.targetItem.data.id, 180);
    assert.equal(res.targetItem.fullSlot, 18);
    assert.equal(res.sourceItem?.data.id, 0);
  });

  it('copies plane when copyMode=true (Ctrl drag)', () => {
    const ab = new Airbase();
    const plane = makePlane(180, '一式陸攻');
    const src: ItemSlotContext = {
      sourceId: 'ab-0-0',
      item: plane,
      parent: ab,
      slotIndex: 0,
      dragSlot: true,
      maxSlot: 18,
      initSlot: 18,
    };
    const dst: ItemSlotContext = {
      sourceId: 'ab-0-1',
      item: new Item(),
      parent: ab,
      slotIndex: 1,
      dragSlot: true,
      maxSlot: 0,
      initSlot: 0,
    };

    const res = resolveItemSlotDrop(src, dst, true);
    assert.equal(res.changed, true);
    assert.equal(res.targetItem.data.id, 180);
    assert.equal(res.sourceItem, null);
  });

  it('swaps two airbase planes while capping slot to airbaseMaxSlot', () => {
    const ab = new Airbase();
    const attacker = makePlane(180, '一式陸攻', 47);
    const recon = makePlane(211, '二式大艇改', 41);
    recon.data.id = 211;
    const src: ItemSlotContext = {
      sourceId: 'ab-0-0',
      item: attacker,
      parent: ab,
      slotIndex: 0,
      dragSlot: true,
      maxSlot: 18,
      initSlot: 18,
    };
    const dst: ItemSlotContext = {
      sourceId: 'ab-0-1',
      item: new Item({ item: recon, slot: 4 }),
      parent: ab,
      slotIndex: 1,
      dragSlot: true,
      maxSlot: 4,
      initSlot: 4,
    };

    const res = resolveItemSlotDrop(src, dst, false);
    assert.equal(res.changed, true);
    assert.equal(res.targetItem.data.id, 180);
    assert.equal(res.targetItem.fullSlot, 18);
    assert.equal(res.sourceItem?.data.id, 211);
    assert.equal(res.sourceItem?.fullSlot, recon.data.airbaseMaxSlot);
  });

  it('preserves ship slot count and applies large flying boat rule', () => {
    const ship = makeShip(4, [6, 6, 4, 0]);
    const boat = makeLargeFlyingBoat(138, '二式大艇');
    const gun = makeGun(2, '12.7cm連装砲');

    const src: ItemSlotContext = {
      sourceId: 'ship-0-0',
      item: boat,
      parent: ship,
      slotIndex: 0,
      dragSlot: false,
      maxSlot: 6,
      initSlot: 6,
    };
    const dst: ItemSlotContext = {
      sourceId: 'ship-0-1',
      item: new Item({ item: gun, slot: 6 }),
      parent: ship,
      slotIndex: 1,
      dragSlot: false,
      maxSlot: 6,
      initSlot: 6,
    };

    const res = resolveItemSlotDrop(src, dst, false);
    assert.equal(res.changed, true);
    assert.equal(res.targetItem.data.id, 138);
    assert.equal(res.targetItem.fullSlot, 1);
    assert.equal(res.sourceItem?.data.id, 2);
    assert.equal(res.sourceItem?.fullSlot, 6);
  });

  it('clears source slot when swapped target item is invalid for source ship slot', () => {
    ShipValidation.configureMasterProvider(() => ({
      equipShips: {},
      shipTypes: [
        { api_id: 16, api_name: '水上機母艦', api_equip_type: [1, 10] },
      ],
      exSlotEquipShips: {},
    }));
    const sm = new ShipMaster();
    Object.assign(sm, {
      id: 491,
      name: 'テスト艦',
      type: 16,
      slotCount: 2,
      slots: [2, 2],
    });
    const ship = new Ship({ master: sm });
    const gun = makeGun(2, '12.7cm連装砲');
    const plane = makePlane(180, '一式陸攻', 47);

    // source is ship (cannot equip apiType 47), target is airbase holding plane
    const src: ItemSlotContext = {
      sourceId: 'ship-0-0',
      item: new Item({ item: gun, slot: 2 }),
      parent: ship,
      slotIndex: 0,
      dragSlot: false,
      maxSlot: 2,
      initSlot: 2,
    };
    const dst: ItemSlotContext = {
      sourceId: 'ab-0-0',
      item: plane,
      parent: new Airbase(),
      slotIndex: 0,
      dragSlot: true,
      maxSlot: 18,
      initSlot: 18,
    };

    const res = resolveItemSlotDrop(src, dst, false);
    assert.equal(res.changed, true);
    assert.equal(res.sourceItem?.data.id, 0);
    assert.equal(res.sourceItem?.fullSlot, 2);
  });
});
