import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Fleet from '../src/classes/fleet/fleet';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  clearUnpinnedFleetClipboardRecords,
  cloneShipsForFleet,
  deserializeClipboardFleet,
  FLEET_CLIPBOARD_STORAGE_KEY,
  MAX_FLEET_CLIPBOARD_MEMO_LENGTH,
  MAX_UNPINNED_FLEET_CLIPBOARD_ENTRIES,
  readFleetClipboardRecordsFromStorage,
  reorderFleetClipboardGroup,
  serializeClipboardFleet,
  togglePinFleetClipboardRecord,
  updateFleetClipboardMemo,
  upsertFleetClipboardRecord,
  writeFleetClipboardRecordsToStorage,
  type FleetClipboardRecord,
} from '../src/lib/fleetClipboardStorage';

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

function makeMemoryLocalStorage(): { storage: Storage; data: Map<string, string> } {
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key) ?? null : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
  return { storage, data };
}

describe('fleetClipboardStorage', () => {
  const ship1 = createShipMaster(1, '吹雪');
  const ship2 = createShipMaster(2, '白雪');
  const ship3 = createShipMaster(3, '初雪');
  const item1 = createItemMaster(10, '烈風');
  const item2 = createItemMaster(20, '熟練見張員');

  it('round-trips 6-ship and 7-ship fleets while preserving empty slot positions and treating isTray as null', () => {
    const s1 = new Ship({
      master: ship1,
      level: 120,
      items: [new Item({ master: item1, slot: 2, level: 100, remodel: 4 })],
      exItem: new Item({ master: item2, remodel: 2 }),
      releaseExpand: true,
    });
    const tray = new Ship({ isTray: true, items: [new Item({ master: item1, slot: 1 })] });
    const s3 = new Ship({ master: ship2, level: 99, area: 2 });
    const s7 = new Ship({ master: ship3, level: 88 });

    const fleet7 = new Fleet({
      ships: [s1, tray, s3, new Ship(), new Ship(), new Ship(), s7],
    });
    const serialized = serializeClipboardFleet(fleet7);
    assert.ok(serialized);
    assert.equal(serialized.s.length, 7);
    assert.equal(serialized.s[1], null);
    assert.equal(serialized.s[3], null);
    assert.equal(serialized.s[4], null);
    assert.equal(serialized.s[5], null);

    const restored = deserializeClipboardFleet(serialized, [ship1, ship2, ship3], [item1, item2]);
    assert.ok(restored);
    assert.equal(restored.ships.length, 7);
    assert.equal(restored.ships[0].data.id, 1);
    assert.equal(restored.ships[0].items[0].data.id, 10);
    assert.equal(restored.ships[0].exItem.data.id, 20);
    assert.equal(restored.ships[0].releaseExpand, true);
    assert.equal(restored.ships[1].isEmpty, true);
    assert.equal(restored.ships[2].data.id, 2);
    assert.equal(restored.ships[2].area, 2);
    assert.equal(restored.ships[3].isEmpty, true);
    assert.equal(restored.ships[6].data.id, 3);
    assert.equal(restored.ships[6].level, 88);

    const emptyFleet = new Fleet({ ships: [new Ship(), new Ship({ isTray: true })] });
    assert.equal(serializeClipboardFleet(emptyFleet), null);
  });

  it('clones items and exItem independently and applies targetIsEscort', () => {
    const s1 = new Ship({
      master: ship1,
      level: 100,
      isEscort: false,
      items: [new Item({ master: item1, slot: 2, level: 55, remodel: 3 })],
      exItem: new Item({ master: item2, remodel: 5 }),
    });
    const fleet = new Fleet({ ships: [s1, new Ship()] });
    const cloned = cloneShipsForFleet(fleet, true);
    assert.equal(cloned.length, 2);
    assert.equal(cloned[0].isEscort, true);
    assert.equal(cloned[1].isEscort, true);
    assert.notEqual(cloned[0], fleet.ships[0]);
    assert.notEqual(cloned[0].items[0], fleet.ships[0].items[0]);
    assert.notEqual(cloned[0].exItem, fleet.ships[0].exItem);
    assert.equal(cloned[0].items[0].remodel, 3);
    assert.equal(cloned[0].exItem.remodel, 5);
  });

  it('deduplicates identical fleets, distinguishes slot positions, preserves existing memo, and respects pin status', () => {
    let seq = 0;
    const idGen = () => `f-${(seq += 1)}`;

    const shipA = new Ship({ master: ship1, level: 99 });
    const shipB = new Ship({ master: ship2, level: 99 });

    const fleetAB = new Fleet({ ships: [shipA, shipB, new Ship(), new Ship(), new Ship(), new Ship()] });
    const fleetBA = new Fleet({ ships: [shipB, shipA, new Ship(), new Ship(), new Ship(), new Ship()] });

    let records: FleetClipboardRecord[] = [];
    const r1 = upsertFleetClipboardRecord(records, fleetAB, { memo: '', now: 10, idGenerator: idGen });
    assert.ok(r1);
    assert.equal(r1.status, 'added');
    records = r1.records;

    const r2 = upsertFleetClipboardRecord(records, fleetBA, { memo: 'BA編成', now: 20, idGenerator: idGen });
    assert.ok(r2);
    assert.equal(r2.status, 'added');
    records = r2.records;
    assert.equal(records.length, 2);
    assert.equal(records[0].id, 'f-2');

    // Empty existing memo gets filled when moved to top
    const r3 = upsertFleetClipboardRecord(records, fleetAB, { memo: '決戦支援', now: 30, idGenerator: idGen });
    assert.ok(r3);
    assert.equal(r3.status, 'moved');
    records = r3.records;
    assert.equal(records[0].id, 'f-1');
    assert.equal(records[0].memo, '決戦支援');

    // Existing non-empty memo is preserved on move
    const r4 = upsertFleetClipboardRecord(records, fleetBA, { memo: '別名', now: 40, idGenerator: idGen });
    assert.ok(r4);
    assert.equal(r4.status, 'moved');
    records = r4.records;
    assert.equal(records[0].id, 'f-2');
    assert.equal(records[0].memo, 'BA編成');

    // Pinned duplicate returns existing-pinned and stays unchanged
    records = togglePinFleetClipboardRecord(records, 'f-1');
    assert.equal(records[0].id, 'f-1');
    assert.equal(records[0].pinned, true);
    const r5 = upsertFleetClipboardRecord(records, fleetAB, { memo: '上書き試行', now: 50, idGenerator: idGen });
    assert.ok(r5);
    assert.equal(r5.status, 'existing-pinned');
    assert.equal(r5.records[0].memo, '決戦支援');
  });

  it('enforces unpinned FIFO limit of 20 without evicting pinned fleets', () => {
    let seq = 0;
    const idGen = () => `id-${(seq += 1)}`;
    let records: FleetClipboardRecord[] = [];

    const pinnedFleet = new Fleet({ ships: [new Ship({ master: ship1, level: 1 })] });
    const pinnedRes = upsertFleetClipboardRecord(records, pinnedFleet, { memo: 'PIN', idGenerator: idGen });
    assert.ok(pinnedRes);
    records = togglePinFleetClipboardRecord(pinnedRes.records, pinnedRes.entryId);

    for (let lv = 2; lv <= MAX_UNPINNED_FLEET_CLIPBOARD_ENTRIES + 6; lv += 1) {
      const f = new Fleet({ ships: [new Ship({ master: ship1, level: lv })] });
      const res = upsertFleetClipboardRecord(records, f, { now: lv, idGenerator: idGen });
      assert.ok(res);
      records = res.records;
    }

    assert.equal(records.filter((r) => r.pinned).length, 1);
    assert.equal(records.filter((r) => !r.pinned).length, MAX_UNPINNED_FLEET_CLIPBOARD_ENTRIES);
    assert.equal(records[0].memo, 'PIN');
    assert.equal(records[1].fleet.s[0]?.lv, MAX_UNPINNED_FLEET_CLIPBOARD_ENTRIES + 6);
  });

  it('supports memo clamping, clearUnpinned, and group reordering', () => {
    const f1 = new Fleet({ ships: [new Ship({ master: ship1, level: 10 })] });
    const f2 = new Fleet({ ships: [new Ship({ master: ship1, level: 20 })] });
    const f3 = new Fleet({ ships: [new Ship({ master: ship1, level: 30 })] });

    let records: FleetClipboardRecord[] = [];
    records = upsertFleetClipboardRecord(records, f1, { idGenerator: () => 'a' })!.records;
    records = upsertFleetClipboardRecord(records, f2, { idGenerator: () => 'b' })!.records;
    records = upsertFleetClipboardRecord(records, f3, { idGenerator: () => 'c' })!.records;

    const longMemo = `  ${'あ'.repeat(MAX_FLEET_CLIPBOARD_MEMO_LENGTH + 10)}  `;
    records = updateFleetClipboardMemo(records, 'a', longMemo);
    assert.equal(records.find((r) => r.id === 'a')?.memo.length, MAX_FLEET_CLIPBOARD_MEMO_LENGTH);

    records = reorderFleetClipboardGroup(records, false, ['a', 'c']);
    assert.deepEqual(records.map((r) => r.id), ['a', 'c', 'b']);

    records = togglePinFleetClipboardRecord(records, 'b');
    records = clearUnpinnedFleetClipboardRecords(records);
    assert.deepEqual(records.map((r) => r.id), ['b']);
  });

  it('handles corrupted localStorage safely and round-trips valid records', () => {
    const prev = (globalThis as { localStorage?: Storage }).localStorage;
    const { storage, data } = makeMemoryLocalStorage();
    (globalThis as { localStorage?: Storage }).localStorage = storage;

    try {
      data.set(FLEET_CLIPBOARD_STORAGE_KEY, '{broken json');
      assert.deepEqual(readFleetClipboardRecordsFromStorage(), []);

      data.set(
        FLEET_CLIPBOARD_STORAGE_KEY,
        JSON.stringify([
          { id: 'empty', fleet: { s: [null, null] }, pinned: false, memo: '', createdAt: 1 },
          { id: 'bad', fleet: { s: [] }, pinned: true, memo: 'x', createdAt: 2 },
          { id: 'ok', fleet: { s: [{ i: 1, is: [], lv: 50 }, null] }, pinned: true, memo: '道中', createdAt: 3 },
          { id: 'unpin', fleet: { s: [{ i: 2, is: [], lv: 60 }] }, pinned: false, memo: '', createdAt: 4 },
        ]),
      );
      const loaded = readFleetClipboardRecordsFromStorage();
      assert.equal(loaded.length, 2);
      assert.equal(loaded[0].id, 'ok');
      assert.equal(loaded[0].memo, '道中');
      assert.equal(loaded[1].id, 'unpin');

      writeFleetClipboardRecordsToStorage(loaded);
      assert.equal(readFleetClipboardRecordsFromStorage().length, 2);
    } finally {
      if (prev === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        (globalThis as { localStorage?: Storage }).localStorage = prev;
      }
    }
  });
});
