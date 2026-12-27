import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Airbase from '../src/classes/airbase/airbase';
import { AB_MODE } from '../src/classes/const';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  AIRBASE_CLIPBOARD_STORAGE_KEY,
  clearUnpinnedAirbaseClipboardRecords,
  cloneAirbaseItems,
  deserializeClipboardAirbase,
  MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH,
  MAX_UNPINNED_AIRBASE_CLIPBOARD_ENTRIES,
  readAirbaseClipboardRecordsFromStorage,
  reorderAirbaseClipboardGroup,
  serializeClipboardAirbase,
  togglePinAirbaseClipboardRecord,
  updateAirbaseClipboardMemo,
  upsertAirbaseClipboardRecord,
  writeAirbaseClipboardRecordsToStorage,
  type AirbaseClipboardRecord,
} from '../src/lib/airbaseClipboardStorage';

function createItemMaster(id: number, name = `Item${id}`, type = 47, itype = 37): ItemMaster {
  return new ItemMaster({
    id,
    name,
    type,
    itype,
    antiAir: 10,
    radius: 6,
    cost: 5,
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

describe('airbaseClipboardStorage', () => {
  const fighter = createItemMaster(10, '一式戦 隼II型', 48, 38);
  const bomber = createItemMaster(20, '銀河', 47, 37);
  const recon = createItemMaster(30, '二式大艇', 41, 33);

  it('round-trips 4 slots preserving empty positions, slot counts (including 0), proficiency, remodel, and rejects empty airbases', () => {
    const ab = new Airbase({
      mode: AB_MODE.DEFENSE,
      battleTarget: [2, 3],
      items: [
        new Item({ master: fighter, slot: 18, level: 120, remodel: 4 }),
        new Item(),
        new Item({ master: bomber, slot: 0, level: 55, remodel: 10 }),
        new Item({ master: recon, slot: 4, level: 0, remodel: 0 }),
      ],
    });

    const serialized = serializeClipboardAirbase(ab);
    assert.ok(serialized);
    assert.equal(serialized.is.length, 4);
    assert.deepEqual(serialized.is[1], { i: 0 });
    assert.equal(serialized.is[2].i, 20);
    assert.equal(serialized.is[2].s, undefined);

    const restored = deserializeClipboardAirbase(serialized, [fighter, bomber, recon]);
    assert.ok(restored);
    assert.equal(restored.mode, AB_MODE.BATTLE);
    assert.equal(restored.items.length, 4);
    assert.equal(restored.items[0].data.id, 10);
    assert.equal(restored.items[0].fullSlot, 18);
    assert.equal(restored.items[0].level, 120);
    assert.equal(restored.items[0].remodel, 4);
    assert.equal(restored.items[1].data.id, 0);
    assert.equal(restored.items[2].data.id, 20);
    assert.equal(restored.items[2].fullSlot, 0);
    assert.equal(restored.items[2].level, 55);
    assert.equal(restored.items[2].remodel, 10);
    assert.equal(restored.items[3].data.id, 30);
    assert.equal(restored.items[3].fullSlot, 4);

    assert.equal(serializeClipboardAirbase(new Airbase()), null);
  });

  it('clones all 4 item slots independently without sharing references', () => {
    const source = new Airbase({
      items: [
        new Item({ master: fighter, slot: 18, level: 100, remodel: 3 }),
        new Item(),
        new Item({ master: bomber, slot: 14, level: 70, remodel: 6 }),
        new Item(),
      ],
    });
    const cloned = cloneAirbaseItems(source);
    assert.equal(cloned.length, 4);
    assert.notEqual(cloned[0], source.items[0]);
    assert.notEqual(cloned[2], source.items[2]);
    assert.equal(cloned[0].data.id, 10);
    assert.equal(cloned[0].fullSlot, 18);
    assert.equal(cloned[0].remodel, 3);
    assert.equal(cloned[1].data.id, 0);
    assert.equal(cloned[2].data.id, 20);
    assert.equal(cloned[2].fullSlot, 14);
    assert.equal(cloned[2].level, 70);
    assert.equal(cloned[3].data.id, 0);
  });

  it('deduplicates identical airbases, distinguishes slot order, preserves existing memo, and respects pin status', () => {
    let seq = 0;
    const idGen = () => `ab-${(seq += 1)}`;

    const abFB = new Airbase({
      items: [
        new Item({ master: fighter, slot: 18 }),
        new Item({ master: bomber, slot: 18 }),
      ],
    });
    const abBF = new Airbase({
      items: [
        new Item({ master: bomber, slot: 18 }),
        new Item({ master: fighter, slot: 18 }),
      ],
    });

    let records: AirbaseClipboardRecord[] = [];
    const r1 = upsertAirbaseClipboardRecord(records, abFB, { memo: '', now: 10, idGenerator: idGen });
    assert.ok(r1);
    assert.equal(r1.status, 'added');
    records = r1.records;

    const r2 = upsertAirbaseClipboardRecord(records, abBF, { memo: '逆順', now: 20, idGenerator: idGen });
    assert.ok(r2);
    assert.equal(r2.status, 'added');
    records = r2.records;
    assert.equal(records.length, 2);
    assert.equal(records[0].id, 'ab-2');

    // Empty memo gets filled when moved to top
    const r3 = upsertAirbaseClipboardRecord(records, abFB, { memo: 'ボス削り', now: 30, idGenerator: idGen });
    assert.ok(r3);
    assert.equal(r3.status, 'moved');
    records = r3.records;
    assert.equal(records[0].id, 'ab-1');
    assert.equal(records[0].memo, 'ボス削り');

    // Non-empty memo is preserved on move
    const r4 = upsertAirbaseClipboardRecord(records, abBF, { memo: '上書きメモ', now: 40, idGenerator: idGen });
    assert.ok(r4);
    assert.equal(r4.status, 'moved');
    records = r4.records;
    assert.equal(records[0].id, 'ab-2');
    assert.equal(records[0].memo, '逆順');

    // Pinned duplicate returns existing-pinned and stays unchanged
    records = togglePinAirbaseClipboardRecord(records, 'ab-1');
    assert.equal(records[0].id, 'ab-1');
    assert.equal(records[0].pinned, true);
    const r5 = upsertAirbaseClipboardRecord(records, abFB, { memo: '試行', now: 50, idGenerator: idGen });
    assert.ok(r5);
    assert.equal(r5.status, 'existing-pinned');
    assert.equal(r5.records[0].memo, 'ボス削り');
  });

  it('enforces unpinned FIFO limit of 30 without evicting pinned airbases', () => {
    let seq = 0;
    const idGen = () => `id-${(seq += 1)}`;
    let records: AirbaseClipboardRecord[] = [];

    const pinnedAb = new Airbase({ items: [new Item({ master: fighter, slot: 1, level: 1 })] });
    const pinnedRes = upsertAirbaseClipboardRecord(records, pinnedAb, { memo: 'PIN', idGenerator: idGen });
    assert.ok(pinnedRes);
    records = togglePinAirbaseClipboardRecord(pinnedRes.records, pinnedRes.entryId);

    for (let lv = 2; lv <= MAX_UNPINNED_AIRBASE_CLIPBOARD_ENTRIES + 6; lv += 1) {
      const ab = new Airbase({ items: [new Item({ master: fighter, slot: 18, level: lv })] });
      const res = upsertAirbaseClipboardRecord(records, ab, { now: lv, idGenerator: idGen });
      assert.ok(res);
      records = res.records;
    }

    assert.equal(records.filter((r) => r.pinned).length, 1);
    assert.equal(records.filter((r) => !r.pinned).length, MAX_UNPINNED_AIRBASE_CLIPBOARD_ENTRIES);
    assert.equal(records[0].memo, 'PIN');
    assert.equal(records[1].airbase.is[0]?.l, MAX_UNPINNED_AIRBASE_CLIPBOARD_ENTRIES + 6);
  });

  it('supports memo clamping, clearUnpinned, and group reordering', () => {
    const ab1 = new Airbase({ items: [new Item({ master: fighter, slot: 10 })] });
    const ab2 = new Airbase({ items: [new Item({ master: fighter, slot: 14 })] });
    const ab3 = new Airbase({ items: [new Item({ master: fighter, slot: 18 })] });

    let records: AirbaseClipboardRecord[] = [];
    records = upsertAirbaseClipboardRecord(records, ab1, { idGenerator: () => 'a' })!.records;
    records = upsertAirbaseClipboardRecord(records, ab2, { idGenerator: () => 'b' })!.records;
    records = upsertAirbaseClipboardRecord(records, ab3, { idGenerator: () => 'c' })!.records;

    const longMemo = `  ${'あ'.repeat(MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH + 10)}  `;
    records = updateAirbaseClipboardMemo(records, 'a', longMemo);
    assert.equal(records.find((r) => r.id === 'a')?.memo.length, MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH);

    records = reorderAirbaseClipboardGroup(records, false, ['a', 'c']);
    assert.deepEqual(records.map((r) => r.id), ['a', 'c', 'b']);

    records = togglePinAirbaseClipboardRecord(records, 'b');
    records = clearUnpinnedAirbaseClipboardRecords(records);
    assert.deepEqual(records.map((r) => r.id), ['b']);
  });

  it('handles corrupted localStorage safely and round-trips valid records', () => {
    const prev = (globalThis as { localStorage?: Storage }).localStorage;
    const { storage, data } = makeMemoryLocalStorage();
    (globalThis as { localStorage?: Storage }).localStorage = storage;

    try {
      data.set(AIRBASE_CLIPBOARD_STORAGE_KEY, '{broken json');
      assert.deepEqual(readAirbaseClipboardRecordsFromStorage(), []);

      data.set(
        AIRBASE_CLIPBOARD_STORAGE_KEY,
        JSON.stringify([
          { id: 'empty', airbase: { is: [{ i: 0 }, { i: 0 }] }, pinned: false, memo: '', createdAt: 1 },
          { id: 'bad', airbase: { is: [] }, pinned: true, memo: 'x', createdAt: 2 },
          { id: 'ok', airbase: { is: [{ i: 10, s: 18 }, null, { i: 20, r: 4 }] }, pinned: true, memo: '防空', createdAt: 3 },
          { id: 'unpin', airbase: { is: [{ i: 30, s: 4 }] }, pinned: false, memo: '', createdAt: 4 },
        ]),
      );
      const loaded = readAirbaseClipboardRecordsFromStorage();
      assert.equal(loaded.length, 2);
      assert.equal(loaded[0].id, 'ok');
      assert.equal(loaded[0].memo, '防空');
      assert.equal(loaded[0].airbase.is.length, 4);
      assert.deepEqual(loaded[0].airbase.is[1], { i: 0 });
      assert.equal(loaded[0].airbase.is[2].i, 20);
      assert.equal(loaded[1].id, 'unpin');

      writeAirbaseClipboardRecordsToStorage(loaded);
      assert.equal(readAirbaseClipboardRecordsFromStorage().length, 2);
    } finally {
      if (prev === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        (globalThis as { localStorage?: Storage }).localStorage = prev;
      }
    }
  });
});
