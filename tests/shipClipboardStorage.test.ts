import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  clearUnpinnedClipboardRecords,
  cloneShipForSlot,
  deserializeClipboardShip,
  MAX_CLIPBOARD_MEMO_LENGTH,
  MAX_UNPINNED_CLIPBOARD_ENTRIES,
  reorderClipboardGroup,
  serializeClipboardShip,
  togglePinClipboardRecord,
  updateClipboardMemo,
  upsertClipboardRecord,
  type ShipClipboardRecord,
} from '../src/lib/shipClipboardStorage';

function createShipMaster(id: number, name = `Ship${id}`): ShipMaster {
  return new ShipMaster({
    id,
    album: id,
    type: 2,
    name,
    yomi: name,
    s_count: 3,
    slots: [2, 2, 0],
    final: 1,
    orig: id,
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
    sort: id,
    fuel: 15,
    ammo: 20,
    blueprints: 0,
    reports: 0,
    catapults: 0,
  });
}

function createItemMaster(id: number, name = `Item${id}`): ItemMaster {
  return new ItemMaster({
    id,
    name,
    type: 6,
    itype: 6,
    antiAir: 10,
    radius: 5,
    cost: 4,
    canRemodel: 1,
  });
}

describe('shipClipboardStorage', () => {
  const ship1 = createShipMaster(1, '吹雪');
  const ship2 = createShipMaster(2, '白雪');
  const item1 = createItemMaster(10, '烈風');
  const item2 = createItemMaster(20, '熟練見張員');

  it('round-trips ship stats, slots, area, spEffect, uniqueId, items and exItem', () => {
    const orig = new Ship({
      master: ship1,
      level: 130,
      hp: 37,
      luck: 25,
      asw: 68,
      antiAir: 58,
      area: 3,
      uniqueId: 12345,
      releaseExpand: true,
      spEffectItemId: 1,
      isActive: false,
      slots: [4, 2, 0],
      items: [
        new Item({ master: item1, slot: 4, level: 100, remodel: 7 }),
        new Item({ master: item1, slot: 2, level: 55, remodel: 2 }),
        new Item({ slot: 0 }),
      ],
      exItem: new Item({ master: item2, level: 0, remodel: 4 }),
    });

    const serialized = serializeClipboardShip(orig);
    const restored = deserializeClipboardShip(serialized, [ship1], [item1, item2]);
    assert.ok(restored);
    assert.equal(restored.data.id, 1);
    assert.equal(restored.level, 130);
    assert.equal(restored.hp, 37);
    assert.equal(restored.luck, 25);
    assert.equal(restored.asw, 68);
    assert.equal(restored.antiAir, 58);
    assert.equal(restored.area, 3);
    assert.equal(restored.uniqueId, 12345);
    assert.equal(restored.releaseExpand, true);
    assert.equal(restored.spEffectItemId, 1);
    assert.equal(restored.isActive, false);
    assert.deepEqual(restored.slots, [4, 2, 0]);
    assert.equal(restored.items[0].data.id, 10);
    assert.equal(restored.items[0].fullSlot, 4);
    assert.equal(restored.items[0].level, 100);
    assert.equal(restored.items[0].remodel, 7);
    assert.equal(restored.exItem.data.id, 20);
    assert.equal(restored.exItem.remodel, 4);
  });

  it('returns null when ship master is missing', () => {
    const serialized = serializeClipboardShip(new Ship({ master: ship1 }));
    assert.equal(deserializeClipboardShip(serialized, [ship2], [item1]), null);
  });

  it('moves duplicate unpinned entry to top and keeps pinned duplicate in place', () => {
    const s1 = new Ship({ master: ship1, level: 99 });
    const s2 = new Ship({ master: ship2, level: 99 });
    let seq = 0;
    const gen = () => `id-${++seq}`;

    let r = upsertClipboardRecord([], s1, 100, gen);
    assert.equal(r.status, 'added');
    r = upsertClipboardRecord(r.records, s2, 200, gen);
    assert.equal(r.status, 'added');
    assert.deepEqual(r.records.map((x) => x.id), ['id-2', 'id-1']);

    // Duplicate unpinned s1 -> moved to top
    r = upsertClipboardRecord(r.records, s1, 300, gen);
    assert.equal(r.status, 'moved');
    assert.equal(r.entryId, 'id-1');
    assert.deepEqual(r.records.map((x) => x.id), ['id-1', 'id-2']);
    assert.equal(r.records[0].createdAt, 300);

    // Pin id-1 then duplicate it -> existing-pinned
    const pinnedRecords = togglePinClipboardRecord(r.records, 'id-1');
    r = upsertClipboardRecord(pinnedRecords, s1, 400, gen);
    assert.equal(r.status, 'existing-pinned');
    assert.equal(r.entryId, 'id-1');
    assert.equal(r.records[0].pinned, true);
  });

  it('evicts oldest unpinned entries beyond limit while preserving pinned entries', () => {
    let records: ShipClipboardRecord[] = [];
    let seq = 0;
    const gen = () => `id-${++seq}`;

    const pinnedMaster = createShipMaster(999, 'Pinned');
    records = upsertClipboardRecord(records, new Ship({ master: pinnedMaster }), 1, gen).records;
    records = togglePinClipboardRecord(records, 'id-1');

    for (let lv = 1; lv <= MAX_UNPINNED_CLIPBOARD_ENTRIES + 5; lv += 1) {
      records = upsertClipboardRecord(records, new Ship({ master: ship1, level: lv }), 10 + lv, gen).records;
    }

    const pinned = records.filter((rec) => rec.pinned);
    const unpinned = records.filter((rec) => !rec.pinned);
    assert.equal(pinned.length, 1);
    assert.equal(pinned[0].ship.i, 999);
    assert.equal(unpinned.length, MAX_UNPINNED_CLIPBOARD_ENTRIES);
    assert.equal(unpinned[0].ship.lv, MAX_UNPINNED_CLIPBOARD_ENTRIES + 5);
    assert.equal(unpinned[unpinned.length - 1].ship.lv, 6);
  });

  it('handles memo truncation, unpinned clear, group reorder, and slot cloning', () => {
    const s1 = new Ship({
      master: ship1,
      level: 99,
      isEscort: false,
      items: [new Item({ master: item1, slot: 2, level: 50, remodel: 3 })],
      exItem: new Item({ master: item2, remodel: 1 }),
    });
    const s2 = new Ship({ master: ship2, level: 99 });
    let seq = 0;
    const gen = () => `id-${++seq}`;

    let records = upsertClipboardRecord([], s1, 1, gen).records;
    records = upsertClipboardRecord(records, s2, 2, gen).records;
    records = updateClipboardMemo(records, 'id-1', `  ${'あ'.repeat(60)}  `);
    assert.equal(records.find((r) => r.id === 'id-1')?.memo.length, MAX_CLIPBOARD_MEMO_LENGTH);

    records = reorderClipboardGroup(records, false, ['id-1', 'id-2']);
    assert.deepEqual(records.map((r) => r.id), ['id-1', 'id-2']);

    records = togglePinClipboardRecord(records, 'id-2');
    records = clearUnpinnedClipboardRecords(records);
    assert.deepEqual(records.map((r) => r.id), ['id-2']);

    const cloned = cloneShipForSlot(s1, true);
    assert.equal(cloned.isEscort, true);
    assert.notEqual(cloned.items[0], s1.items[0]);
    assert.notEqual(cloned.exItem, s1.exItem);
    assert.equal(cloned.exItem.data.id, 20);
    assert.equal(cloned.exItem.remodel, 1);
  });
});
