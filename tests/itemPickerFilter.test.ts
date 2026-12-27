import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Airbase from '../src/classes/airbase/airbase';
import Const, { CELL_TYPE } from '../src/classes/const';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipValidation from '../src/classes/fleet/shipValidation';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import type ItemStock from '../src/classes/item/itemStock';
import {
  buildItemPickerEntries,
  createDefaultFilterState,
  getBaseItemMasters,
  getEnabledItemTypes,
  getPickerBonusTier,
  getPickerBonusTone,
  getSelectedSortState,
  getToggledSortState,
  groupEntriesByApiType,
  isHighAirRaidRocketHighlight,
  resolveInitialType,
  shouldHighlightHighAirRaidRockets,
} from '../src/composables/itemPickerFilter';

function makeMaster(partial: Partial<{
  id: number;
  name: string;
  type: number;
  itype: number;
  antiAir: number;
  radius: number;
  cost: number;
  torpedo: number;
  bomber: number;
  asw: number;
}>): ItemMaster {
  return new ItemMaster({
    id: partial.id ?? 1,
    name: partial.name ?? 'Item',
    type: partial.type ?? 47,
    itype: partial.itype ?? 37,
    antiAir: partial.antiAir ?? 0,
    radius: partial.radius ?? 0,
    cost: partial.cost ?? 0,
    torpedo: partial.torpedo ?? 0,
    bomber: partial.bomber ?? 0,
    asw: partial.asw ?? 0,
  });
}

describe('itemPickerFilter', () => {
  const lba1 = makeMaster({ id: 168, name: '九六式陸攻', type: 47, itype: 37, torpedo: 10, radius: 8, cost: 10 });
  const lba2 = makeMaster({ id: 180, name: '一式陸攻二二型甲', type: 47, itype: 37, torpedo: 14, radius: 10, cost: 12 });
  const lba3 = makeMaster({ id: 186, name: '銀河', type: 47, itype: 37, torpedo: 14, radius: 9, cost: 9 });
  const enemyPlane = makeMaster({ id: 1501, name: '深海機', type: 47, itype: 37, torpedo: 5, radius: 5 });
  const gun = makeMaster({ id: 2, name: '12.7cm連装砲', type: 1, itype: 1 });
  const all = [lba1, lba2, lba3, enemyPlane, gun];

  it('filters airbase base items to plane types only', () => {
    const ab = new Airbase();
    const base = getBaseItemMasters(all, ab, 0, false);
    assert.ok(base.every((m) => m.id !== 2));
    assert.equal(base.length, 4);
  });

  it('applies blacklist, keyword search, radius >= and cost <= filters', () => {
    const ab = new Airbase();
    const state = createDefaultFilterState();
    state.type = 47;
    state.filterStatus = 'radius';
    state.filterStatusValue = 9;

    const base = getBaseItemMasters(all, ab, 0, false);
    const byRadius = buildItemPickerEntries({
      baseItems: base,
      parent: ab,
      slotIndex: 0,
      slot: 18,
      state,
      blacklistItemIds: [180],
      displayBonusKey: '',
      planeInitialLevels: [],
      itemStock: [],
      usedItems: [],
      isBatchMode: false,
      batchMax: 0,
      batchList: [],
      isMobile: false,
      isMultiLine: false,
    });
    assert.deepEqual(byRadius.entries.map((e) => e.item.data.id), [186]);

    // cost <= 10
    state.filterStatus = 'cost';
    state.filterStatusValue = 10;
    const byCost = buildItemPickerEntries({
      baseItems: base,
      parent: ab,
      slotIndex: 0,
      slot: 18,
      state,
      blacklistItemIds: [],
      displayBonusKey: '',
      planeInitialLevels: [],
      itemStock: [],
      usedItems: [],
      isBatchMode: false,
      batchMax: 0,
      batchList: [],
      isMobile: false,
      isMultiLine: false,
    });
    assert.deepEqual(byCost.entries.map((e) => e.item.data.id).sort((a, b) => a - b), [168, 186]);

    // keyword by ID overrides category filter
    state.keyword = '180';
    state.type = 6;
    const byId = buildItemPickerEntries({
      baseItems: base,
      parent: ab,
      slotIndex: 0,
      slot: 18,
      state,
      blacklistItemIds: [],
      displayBonusKey: '',
      planeInitialLevels: [],
      itemStock: [],
      usedItems: [],
      isBatchMode: false,
      batchMax: 0,
      batchList: [],
      isMobile: false,
      isMultiLine: false,
    });
    assert.deepEqual(byId.entries.map((e) => e.item.data.id), [180]);
  });

  it('includes expansion-slot-only items when ship batch mode is enabled', () => {
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1, 23] }],
      equipShips: {},
      exSlotEquipShips: { 43: { api_ship_ids: null, api_stypes: { 2: 1 }, api_ctypes: null } },
    }));
    const dd = new Ship({
      master: new ShipMaster({
        id: 1,
        album: 1,
        name: 'DD',
        yomi: 'でぃ',
        type: 2,
        type2: 12,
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
      }),
    });
    const normalGun = makeMaster({ id: 2, name: 'Gun', type: 1, itype: 1 });
    const exItem = makeMaster({ id: 43, name: 'Damecon', type: 23, itype: 14 });
    try {
      const exOnlyBase = getBaseItemMasters([normalGun, exItem], dd, Const.EXPAND_SLOT_INDEX, false, false);
      assert.deepEqual(exOnlyBase.map((m) => m.id), [43]);

      const batchBase = getBaseItemMasters([normalGun, exItem], dd, 0, false, true);
      assert.deepEqual(batchBase.map((m) => m.id).sort((a, b) => a - b), [2, 43]);
    } finally {
      ShipValidation.configureMasterProvider(() => ({ equipShips: {}, shipTypes: [], exSlotEquipShips: {} }));
    }
  });

  it('expands stock in remodel descending order and subtracts used & batch items', () => {
    const ab = new Airbase();
    const state = createDefaultFilterState();
    state.type = 47;
    state.isStockOnly = true;

    const num = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    num[10] = 2;
    num[4] = 1;
    const stock: ItemStock[] = [{ id: 186, num, isManualInput: false }];
    const used = [new Item({ master: lba3, remodel: 10 })];

    const res = buildItemPickerEntries({
      baseItems: [lba3],
      parent: ab,
      slotIndex: 0,
      slot: 18,
      state,
      blacklistItemIds: [],
      displayBonusKey: '',
      planeInitialLevels: [{ id: 47, level: 100 }],
      itemStock: stock,
      usedItems: used,
      isBatchMode: true,
      batchMax: 4,
      batchList: [],
      isMobile: false,
      isMultiLine: false,
    });

    assert.equal(res.entries.length, 2);
    assert.equal(res.entries[0].remodel, 10);
    assert.equal(res.entries[0].count, 1);
    assert.equal(res.entries[0].item.level, 100);
    assert.equal(res.entries[1].remodel, 4);
    assert.equal(res.entries[1].count, 1);

    // Selecting one ★10 in batch decreases count to 0 and records index
    const resAfterBatch = buildItemPickerEntries({
      baseItems: [lba3],
      parent: ab,
      slotIndex: 0,
      slot: 18,
      state,
      blacklistItemIds: [],
      displayBonusKey: '',
      planeInitialLevels: [],
      itemStock: stock,
      usedItems: used,
      isBatchMode: true,
      batchMax: 4,
      batchList: [res.entries[0]],
      isMobile: false,
      isMultiLine: false,
    });
    assert.equal(resAfterBatch.entries[0].count, 0);
    assert.deepEqual(resAfterBatch.entries[0].batchListIndexes, [0]);
  });

  it('sorts numerically and naturally by name', () => {
    const ab = new Airbase();
    const state = createDefaultFilterState();
    state.type = 47;
    state.sortKey = 'radius';
    state.isDesc = true;

    const desc = buildItemPickerEntries({
      baseItems: [lba1, lba2, lba3],
      parent: ab,
      slotIndex: 0,
      slot: 18,
      state,
      blacklistItemIds: [],
      displayBonusKey: '',
      planeInitialLevels: [],
      itemStock: [],
      usedItems: [],
      isBatchMode: false,
      batchMax: 0,
      batchList: [],
      isMobile: false,
      isMultiLine: false,
    });
    assert.deepEqual(desc.entries.map((e) => e.item.data.id), [180, 186, 168]);

    state.sortKey = 'name';
    state.isDesc = false;
    const n1 = makeMaster({ id: 901, name: 'Test 2', type: 47, itype: 37 });
    const n2 = makeMaster({ id: 902, name: 'Test 10', type: 47, itype: 37 });
    const byName = buildItemPickerEntries({
      baseItems: [n2, n1],
      parent: ab,
      slotIndex: 0,
      slot: 18,
      state,
      blacklistItemIds: [],
      displayBonusKey: '',
      planeInitialLevels: [],
      itemStock: [],
      usedItems: [],
      isBatchMode: false,
      batchMax: 0,
      batchList: [],
      isMobile: false,
      isMultiLine: false,
    });
    assert.deepEqual(byName.entries.map((e) => e.item.data.id), [901, 902]);
  });

  it('cycles the column header sort as desc, asc, then none for every key', () => {
    for (const key of ['radius', 'cost', 'id']) {
      const first = getToggledSortState({ sortKey: 'name', isDesc: false }, key);
      assert.deepEqual(first, { sortKey: key, isDesc: true });
      const second = getToggledSortState(first, key);
      assert.deepEqual(second, { sortKey: key, isDesc: false });
      assert.deepEqual(getToggledSortState(second, key), { sortKey: '', isDesc: false });
    }
  });

  it('starts id and cost ascending from the sort panel and keeps the order on reselect', () => {
    const none = { sortKey: '', isDesc: false };
    assert.deepEqual(getSelectedSortState(none, 'cost'), { sortKey: 'cost', isDesc: false });
    assert.deepEqual(getSelectedSortState(none, 'id'), { sortKey: 'id', isDesc: false });
    assert.deepEqual(getSelectedSortState(none, 'radius'), { sortKey: 'radius', isDesc: true });
    assert.deepEqual(getSelectedSortState({ sortKey: 'cost', isDesc: true }, 'cost'), { sortKey: 'cost', isDesc: true });
  });

  it('separates strict depth charge and depth charge launcher groups', () => {
    const dcLauncher = makeMaster({ id: 44, name: '九四式爆雷投射機', type: 15, itype: 17, asw: 5 });
    const dc = makeMaster({ id: 226, name: '九五式爆雷', type: 15, itype: 1700, asw: 4 });

    const groups = groupEntriesByApiType([dcLauncher, dc].map((m) => ({
      item: new Item({ master: m }),
      count: 1,
      allCount: 1,
      remodel: 0,
      sumBonus: 0,
      bonus: {},
      text: [],
      dayBattleFirePower: 0,
      aircraftDayBattleFirePower: 0,
      batchListIndexes: [],
      disabled: false,
      lackRemodel: false,
    })));

    assert.equal(groups.length, 2);
    const ids = groups.map((g) => g.typeId).sort((a, b) => a - b);
    assert.deepEqual(ids, [15, 1700]);
  });

  it('defaults airbase initial type to land-based attacker (47) and preserves explicit choices', () => {
    const ab = new Airbase();
    const fighter = makeMaster({ id: 55, name: '紫電改二', type: 6, itype: 6, antiAir: 9 });
    const base = getBaseItemMasters([lba1, fighter], ab, 0, false);
    const enabled = getEnabledItemTypes(base);
    const initial = createDefaultFilterState();

    assert.equal(resolveInitialType(ab, enabled, initial.type), 47);
    assert.equal(resolveInitialType(ab, enabled, -1), -1);
    assert.equal(resolveInitialType(ab, enabled, 6), 6);
  });

  it('classifies synergy bonus tone and tier including offset bonuses and checked-only mode', () => {
    const cases: Array<{
      sumBonus: number;
      bonus: Record<string, number>;
      tone: string;
      tier: number;
    }> = [
      { sumBonus: 0, bonus: {}, tone: 'none', tier: 0 },
      { sumBonus: 1, bonus: { firePower: 1 }, tone: 'positive', tier: 1 },
      { sumBonus: 2, bonus: { firePower: 2 }, tone: 'positive', tier: 1 },
      { sumBonus: 3, bonus: { firePower: 3 }, tone: 'positive', tier: 2 },
      { sumBonus: 5, bonus: { firePower: 5 }, tone: 'positive', tier: 2 },
      { sumBonus: 6, bonus: { firePower: 6 }, tone: 'positive', tier: 3 },
      { sumBonus: -1, bonus: { avoid: -1 }, tone: 'negative', tier: -1 },
      { sumBonus: 0, bonus: { firePower: 1, avoid: -1 }, tone: 'positive', tier: 1 },
    ];

    for (const c of cases) {
      assert.equal(getPickerBonusTone({ sumBonus: c.sumBonus, bonus: c.bonus }, false), c.tone);
      assert.equal(getPickerBonusTier({ sumBonus: c.sumBonus, bonus: c.bonus }, false), c.tier);
      assert.equal(getPickerBonusTone({ sumBonus: c.sumBonus, bonus: c.bonus }, true), 'none');
      assert.equal(getPickerBonusTier({ sumBonus: c.sumBonus, bonus: c.bonus }, true), 0);
    }
  });

  it('highlights rocket fighters only in airbase defense mode against high-altitude raids', () => {
    assert.equal(shouldHighlightHighAirRaidRockets(true, CELL_TYPE.HIGH_AIR_RAID, true), true);
    assert.equal(shouldHighlightHighAirRaidRockets(true, CELL_TYPE.AIR_RAID, true), false);
    assert.equal(shouldHighlightHighAirRaidRockets(true, CELL_TYPE.SUPER_HIGH_AIR_RAID, true), false);
    assert.equal(shouldHighlightHighAirRaidRockets(false, CELL_TYPE.HIGH_AIR_RAID, true), false);
    assert.equal(shouldHighlightHighAirRaidRockets(true, CELL_TYPE.HIGH_AIR_RAID, false), false);

    const rocket = new Item({ master: makeMaster({ id: 350, name: 'Me163B', type: 48, itype: 38 }) });
    const fighter = new Item({ master: makeMaster({ id: 20, name: '零戦21型', type: 6, itype: 19 }) });
    assert.equal(rocket.data.isRocket, true);
    assert.equal(isHighAirRaidRocketHighlight({ item: rocket }, true), true);
    assert.equal(isHighAirRaidRocketHighlight({ item: rocket }, false), false);
    assert.equal(isHighAirRaidRocketHighlight({ item: fighter }, true), false);
  });
});
