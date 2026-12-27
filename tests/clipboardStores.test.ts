import { deepEqual, equal } from 'node:assert/strict';
import {
  after,
  before,
  beforeEach,
  describe,
  it,
} from 'node:test';
import { createPinia, setActivePinia } from 'pinia';
import Airbase from '../src/classes/airbase/airbase';
import Fleet from '../src/classes/fleet/fleet';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import type { MasterShip } from '../src/classes/interfaces/master';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import { AIRBASE_CLIPBOARD_STORAGE_KEY } from '../src/lib/airbaseClipboardStorage';
import { FLEET_CLIPBOARD_STORAGE_KEY } from '../src/lib/fleetClipboardStorage';
import { SHIP_CLIPBOARD_STORAGE_KEY } from '../src/lib/shipClipboardStorage';
import { useAirbaseClipboardStore } from '../src/stores/airbaseClipboard';
import { useClipboardTrayStore } from '../src/stores/clipboardTray';
import { useFleetClipboardStore } from '../src/stores/fleetClipboard';
import { useMasterStore } from '../src/stores/master';
import { useShipClipboardStore } from '../src/stores/shipClipboard';

const UNKNOWN_ID = 99999;

const shipMaster = new ShipMaster({
  id: 1,
  album: 1,
  type: 2,
  name: 'A',
  yomi: 'あ',
  s_count: 0,
  slots: [],
  final: 1,
  orig: 1,
  ver: 1,
  range: 1,
  type2: 1,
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
} as MasterShip);

const itemMaster = Object.assign(new ItemMaster(), { id: 10, name: '装備' }) as ItemMaster;

const meta = { pinned: true, memo: '', createdAt: 1 };

const cases = [
  {
    name: '艦娘',
    key: SHIP_CLIPBOARD_STORAGE_KEY,
    stored: [
      { ...meta, id: 'unknown', ship: { i: UNKNOWN_ID, is: [] } },
      { ...meta, id: 'known', ship: { i: 1, is: [], lv: 50 } },
    ],
    useStore: useShipClipboardStore,
    add: () => { useShipClipboardStore().addShip(new Ship({ master: shipMaster })); },
  },
  {
    name: '艦隊',
    key: FLEET_CLIPBOARD_STORAGE_KEY,
    stored: [
      { ...meta, id: 'unknown', fleet: { s: [{ i: UNKNOWN_ID, is: [] }] } },
      { ...meta, id: 'known', fleet: { s: [{ i: 1, is: [], lv: 50 }] } },
    ],
    useStore: useFleetClipboardStore,
    add: () => { useFleetClipboardStore().addFleet(new Fleet({ ships: [new Ship({ master: shipMaster })] })); },
  },
  {
    name: '基地',
    key: AIRBASE_CLIPBOARD_STORAGE_KEY,
    stored: [
      { ...meta, id: 'unknown', airbase: { is: [{ i: UNKNOWN_ID, s: 18 }] } },
      { ...meta, id: 'known', airbase: { is: [{ i: 10, s: 4 }] } },
    ],
    useStore: useAirbaseClipboardStore,
    add: () => {
      useAirbaseClipboardStore().addAirbase(new Airbase({ items: [new Item({ master: itemMaster, slot: 18 })] }));
    },
  },
];

describe('クリップボードストア', () => {
  const storage = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  before(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => { storage.set(key, value); },
        removeItem: (key: string) => { storage.delete(key); },
      },
    });
  });

  after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });

  beforeEach(() => {
    storage.clear();
    setActivePinia(createPinia());
    const masterStore = useMasterStore();
    masterStore.ships = [shipMaster];
    masterStore.items = [itemMaster];
    masterStore.completed = true;
  });

  const storedIds = (key: string): string[] => (
    JSON.parse(storage.get(key) ?? '[]') as { id: string }[]
  ).map((record) => record.id);

  for (const c of cases) {
    it(`${c.name}: 起動時の復元より先に追加しても保存済みの項目を失わない`, () => {
      storage.set(c.key, JSON.stringify(c.stored));
      c.add();
      const ids = storedIds(c.key);
      equal(ids.length, 3);
      deepEqual(ids.slice(0, 2), ['unknown', 'known']);
    });

    it(`${c.name}: マスタ未収録の項目は表示せず、他の項目を編集しても保存に残す`, () => {
      storage.set(c.key, JSON.stringify(c.stored));
      const store = c.useStore();
      store.hydrateFromStorage();
      deepEqual(store.entries.map((entry) => entry.id), ['known']);
      store.setMemo('known', 'メモ');
      deepEqual(storedIds(c.key), ['unknown', 'known']);
      store.removeEntry('known');
      deepEqual(storedIds(c.key), ['unknown']);
    });
  }

  it('clearTargets はトレイを開いたまま 3 種の対象だけを解除する', () => {
    const tray = useClipboardTrayStore();
    tray.openShipTab({ fleetIndex: 1, shipIndex: 2 });
    tray.openFleetTab(1);
    tray.openAirbaseTab(2);
    tray.clearTargets();
    equal(tray.drawerOpen, true);
    equal(useShipClipboardStore().targetSlot, null);
    equal(useFleetClipboardStore().targetFleetIndex, null);
    equal(useAirbaseClipboardStore().targetAirbaseIndex, null);
  });
});
