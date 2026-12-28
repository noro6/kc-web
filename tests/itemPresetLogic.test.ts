import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import ShootDownInfo from '../src/classes/aerialCombat/shootDownInfo';
import Airbase from '../src/classes/airbase/airbase';
import { AB_MODE } from '../src/classes/const';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipValidation from '../src/classes/fleet/shipValidation';
import type { MasterShip } from '../src/classes/interfaces/master';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import ItemPreset, { type OldItemPreset } from '../src/classes/item/itemPreset';
import ItemStock from '../src/classes/item/itemStock';
import { expandItemPresetToShip } from '../src/composables/fleetMutations';
import {
  buildAvailableStockPool,
  buildItemMasterMap,
  buildShipAACIPresets,
  canDeployPresetToAirbase,
  canDeployPresetToShip,
  collectTargetUsedItems,
  consumeFromStockPool,
  evaluatePresetForTarget,
  expandItemPresetToAirbase,
  inferItemPresetScope,
  reorderPresetsInVisibleGroup,
} from '../src/composables/itemPresetLogic';

const emptyProvider = () => ({ equipShips: {}, shipTypes: [], exSlotEquipShips: {} });

function makeShipMaster(partial: Partial<MasterShip>): ShipMaster {
  return new ShipMaster({
    id: 1,
    album: 1,
    type: 2,
    name: 'TestShip',
    yomi: 'てすと',
    s_count: (partial.slots ?? [0, 0, 0]).length,
    slots: [0, 0, 0],
    final: 1,
    orig: partial.id ?? 1,
    ver: 2,
    range: 1,
    type2: 1,
    hp: 30,
    hp2: 35,
    max_hp: 40,
    fire: 50,
    torpedo: 50,
    anti_air: 80,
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
    ...partial,
  });
}

function makeItemMaster(partial: {
  id: number;
  name: string;
  type: number;
  itype: number;
  aa?: number;
  fire?: number;
  radius?: number;
  canRemodel?: boolean;
}): ItemMaster {
  return new ItemMaster({
    id: partial.id,
    name: partial.name,
    type: partial.type,
    itype: partial.itype,
    antiAir: partial.aa ?? 0,
    fire: partial.fire ?? 0,
    radius: partial.radius ?? 0,
    canRemodel: partial.canRemodel ? 1 : 0,
  });
}

function makeStock(id: number, counts: Partial<Record<number, number>>): ItemStock {
  const s = new ItemStock(id);
  Object.entries(counts).forEach(([r, c]) => {
    s.num[Number(r)] = c ?? 0;
  });
  return s;
}

describe('ItemPreset.convertOldItemPresets', () => {
  it('converts old format, deep clones items, preserves new fields, and fixes bad/duplicate ids', () => {
    const oldItem: OldItemPreset = {
      id: 0,
      name: 'Old',
      itemIds: [2, 3],
      exItemId: 505,
    };
    const modern = new ItemPreset();
    modern.id = 0;
    modern.name = 'Modern';
    modern.items = [{ id: 122, remodel: 6 }];
    modern.exItem = { id: 505, remodel: 4 };
    modern.scope = 'ship';
    modern.pinned = true;
    modern.memo = '対空用';

    const converted = ItemPreset.convertOldItemPresets([oldItem, modern]);
    assert.equal(converted.length, 2);
    assert.deepEqual(converted.map((p) => p.id), [1, 2]);
    assert.deepEqual(converted[0].items, [{ id: 2, remodel: 0 }, { id: 3, remodel: 0 }]);
    assert.deepEqual(converted[0].exItem, { id: 505, remodel: 0 });
    assert.equal(converted[1].scope, 'ship');
    assert.equal(converted[1].pinned, true);
    assert.equal(converted[1].memo, '対空用');

    // Deep clone check
    modern.items[0].remodel = 10;
    assert.equal(converted[1].items[0].remodel, 6);
  });
});

describe('inferItemPresetScope & reorderPresetsInVisibleGroup', () => {
  const gun = makeItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1 });
  const landBomber = makeItemMaster({ id: 169, name: '銀河', type: 47, itype: 37, radius: 7 });
  const carrierFighter = makeItemMaster({ id: 22, name: '烈風', type: 6, itype: 6, aa: 10 });
  const masterMap = buildItemMasterMap([gun, landBomber, carrierFighter]);

  it('infers ship vs airbase scope accurately', () => {
    const explicitAirbase = new ItemPreset();
    explicitAirbase.scope = 'airbase';
    explicitAirbase.items = [{ id: 22, remodel: 0 }];
    assert.equal(inferItemPresetScope(explicitAirbase, masterMap), 'airbase');

    const withEx = new ItemPreset();
    withEx.items = [{ id: 169, remodel: 0 }];
    withEx.exItem = { id: 2, remodel: 0 };
    assert.equal(inferItemPresetScope(withEx, masterMap), 'ship');

    const abAuto = new ItemPreset();
    abAuto.items = [{ id: 169, remodel: 0 }];
    assert.equal(inferItemPresetScope(abAuto, masterMap), 'airbase');

    const shipAuto = new ItemPreset();
    shipAuto.items = [{ id: 22, remodel: 0 }];
    assert.equal(inferItemPresetScope(shipAuto, masterMap), 'ship');
  });

  it('reorders only visible group items while keeping hidden scope presets intact', () => {
    const p1 = Object.assign(new ItemPreset(), { id: 1, name: 'S1', scope: 'ship' as const });
    const p2 = Object.assign(new ItemPreset(), { id: 2, name: 'A1', scope: 'airbase' as const });
    const p3 = Object.assign(new ItemPreset(), { id: 3, name: 'S2', scope: 'ship' as const });
    const p4 = Object.assign(new ItemPreset(), { id: 4, name: 'S3', scope: 'ship' as const });

    const next = reorderPresetsInVisibleGroup([p1, p2, p3, p4], [1, 3, 4], 2, 0);
    assert.deepEqual(next.map((p) => p.name), ['S3', 'A1', 'S1', 'S2']);
    assert.deepEqual(next.map((p) => p.id), [1, 2, 3, 4]);
  });
});

describe('Stock pool & evaluatePresetForTarget', () => {
  afterEach(() => {
    ShipValidation.configureMasterProvider(emptyProvider);
  });

  it('builds remaining stock pool excluding target items and supports exact vs stock_best', () => {
    const gun = makeItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1, canRemodel: true });
    const stocks = [makeStock(2, { 10: 1, 6: 2, 0: 1 })];
    const used = [new Item({ master: gun, remodel: 10 }), new Item({ master: gun, remodel: 6 })];
    const selfItems = [new Item({ master: gun, remodel: 10 })];

    const { hasStock, pool } = buildAvailableStockPool(stocks, used, selfItems);
    assert.equal(hasStock, true);

    const exactMiss = consumeFromStockPool(pool, 2, 4, 'exact');
    assert.equal(exactMiss.available, false);
    assert.equal(exactMiss.anyRemodelAvailable, true);

    const best1 = consumeFromStockPool(pool, 2, 4, 'stock_best');
    assert.equal(best1.available, true);
    assert.equal(best1.remodel, 10);

    const best2 = consumeFromStockPool(pool, 2, 4, 'stock_best');
    assert.equal(best2.available, true);
    assert.equal(best2.remodel, 6);

    const best3 = consumeFromStockPool(pool, 2, 4, 'stock_best');
    assert.equal(best3.available, true);
    assert.equal(best3.remodel, 0);

    const best4 = consumeFromStockPool(pool, 2, 4, 'stock_best');
    assert.equal(best4.available, false);
  });

  it('does not return items of an inactive target ship to the stock pool', () => {
    const gun = makeItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1, canRemodel: true });
    const master = makeShipMaster({ id: 1, type: 2, slots: [0], s_count: 1 });
    const items = [new Item({ master: gun, remodel: 10 })];
    const active = new Ship({ master, items, isActive: true });
    const inactive = new Ship({ master, items, isActive: false });
    const stocks = [makeStock(2, { 10: 1 })];

    // 計算対象の艦: 使用中 1 個を差し引いた後、自分の分として戻す
    const activePool = buildAvailableStockPool(stocks, active.items, collectTargetUsedItems(active)).pool;
    assert.equal(activePool.get(2)?.[10], 1);

    // 計算対象外の艦: 使用中に数えられていないので戻さない（在庫 1 個のまま）
    const inactivePool = buildAvailableStockPool(stocks, [], collectTargetUsedItems(inactive)).pool;
    assert.equal(inactivePool.get(2)?.[10], 1);
  });

  it('evaluates full / partial / incompatible / overflow / lack for ship and airbase', () => {
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1, 21] }],
      equipShips: {},
      exSlotEquipShips: {},
    }));
    const gun = makeItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1, canRemodel: true });
    const bigGun = makeItemMaster({ id: 9, name: '46cm', type: 3, itype: 3 });
    const landBomber = makeItemMaster({ id: 169, name: '銀河', type: 47, itype: 37, radius: 7 });
    const masterMap = buildItemMasterMap([gun, bigGun, landBomber]);
    const ship = new Ship({ master: makeShipMaster({ id: 1, type: 2, slots: [0, 0], s_count: 2 }) });

    const { hasStock, pool } = buildAvailableStockPool([makeStock(2, { 6: 1 })], [], []);

    const partial = new ItemPreset();
    partial.id = 1;
    partial.name = 'Partial';
    partial.items = [
      { id: 2, remodel: 10 },
      { id: 9, remodel: 0 },
      { id: 2, remodel: 0 },
    ];
    const ev = evaluatePresetForTarget({
      preset: partial,
      target: ship,
      masterMap,
      stockPool: pool,
      hasStock,
      expandMode: 'stock_best',
    });
    assert.equal(ev.compatibilityLevel, 'partial');
    assert.equal(ev.slots[0].status, 'ok');
    assert.equal(ev.slots[0].resolvedRemodel, 6);
    assert.equal(ev.slots[0].remodelChanged, true);
    assert.equal(ev.slots[1].status, 'invalid');
    assert.equal(ev.slots[2].status, 'overflow');
    assert.equal(ev.hasInvalid, true);
    assert.equal(ev.hasOverflow, true);

    const exactEv = evaluatePresetForTarget({
      preset: partial,
      target: ship,
      masterMap,
      stockPool: pool,
      hasStock,
      expandMode: 'exact',
    });
    assert.equal(exactEv.slots[0].status, 'lack');
    assert.equal(exactEv.slots[0].anyRemodelAvailable, true);
    assert.equal(exactEv.resolvedPreset.items[0].id, 2);
    assert.equal(exactEv.resolvedPreset.items[0].remodel, 10);

    // Airbase expansion test
    const ab = new Airbase();
    const abPreset = new ItemPreset();
    abPreset.items = [{ id: 169, remodel: 0 }, { id: 0, remodel: 0, assumedId: 169 }];
    const abNormal = expandItemPresetToAirbase(ab, abPreset, [landBomber], [], false, 2, false);
    assert.equal(abNormal.mode, AB_MODE.BATTLE);
    assert.deepEqual(abNormal.battleTarget, [2, 2]);
    assert.equal(abNormal.items[0].data.id, 169);
    assert.equal(abNormal.items[1].data.id, 0);

    const abForced = expandItemPresetToAirbase(new Airbase(), abPreset, [landBomber], [], true, 1, true);
    assert.equal(abForced.mode, AB_MODE.DEFENSE);
    assert.equal(abForced.items[1].data.id, 169);
  });
});

describe('buildShipAACIPresets', () => {
  const catalog: ItemMaster[] = [
    makeItemMaster({ id: 2, name: '12.7cm連装砲', type: 1, itype: 1, fire: 2, aa: 2 }),
    makeItemMaster({ id: 10, name: '12.7cm連装高角砲', type: 1, itype: 16, aa: 4 }),
    makeItemMaster({ id: 71, name: '10cm連装高角砲(砲架)', type: 4, itype: 16, aa: 7 }),
    makeItemMaster({ id: 121, name: '94式高射装置', type: 36, itype: 30, aa: 5 }),
    makeItemMaster({ id: 122, name: '10cm連装高角砲+高射装置', type: 1, itype: 16, aa: 10, canRemodel: true }),
    makeItemMaster({ id: 129, name: '25mm三連装機銃', type: 21, itype: 15, aa: 6 }),
    makeItemMaster({ id: 131, name: '25mm三連装機銃 集中配備', type: 21, itype: 15, aa: 9 }),
    makeItemMaster({ id: 142, name: '15m二重測距儀+21号電探改二', type: 13, itype: 11, aa: 8 }),
    makeItemMaster({ id: 274, name: '12cm30連装噴進砲改二', type: 21, itype: 15, aa: 8 }),
    makeItemMaster({ id: 275, name: '10cm連装高角砲改+増設機銃', type: 4, itype: 16, aa: 9 }),
    makeItemMaster({ id: 307, name: 'GFCS Mk.37', type: 12, itype: 11, aa: 7 }),
    makeItemMaster({ id: 313, name: '5inch単装砲 Mk.30改', type: 1, itype: 16, aa: 8 }),
    makeItemMaster({ id: 308, name: '5inch単装砲 Mk.30改+GFCS Mk.37', type: 1, itype: 16, aa: 8 }),
    makeItemMaster({ id: 362, name: '5inch連装両用砲(集中配備)', type: 1, itype: 16, aa: 11 }),
    makeItemMaster({ id: 363, name: 'GFCS Mk.37+5inch連装両用砲(集中配備)', type: 1, itype: 16, aa: 11 }),
    makeItemMaster({ id: 460, name: '15m二重測距儀改+21号電探改二+熟練射撃指揮所', type: 13, itype: 11, aa: 8 }),
    makeItemMaster({ id: 464, name: '10cm連装高角砲群 集中配備', type: 4, itype: 16, aa: 11 }),
    makeItemMaster({ id: 505, name: '25mm対空機銃増備', type: 21, itype: 15, aa: 5 }),
    makeItemMaster({ id: 533, name: '10cm連装高角砲改+高射装置改', type: 1, itype: 16, aa: 11, canRemodel: true }),
    makeItemMaster({ id: 553, name: '10cm連装高角砲改', type: 1, itype: 16, aa: 9, canRemodel: true }),
    makeItemMaster({ id: 35, name: '三式弾', type: 18, itype: 12, aa: 5 }),
    makeItemMaster({ id: 3, name: '46cm三連装砲', type: 3, itype: 3, aa: 5 }),
  ];

  afterEach(() => {
    ShipValidation.configureMasterProvider(emptyProvider);
  });

  function setupValidation(): void {
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [
        { api_id: 2, api_name: '駆逐艦', api_equip_type: [1, 12, 21, 36] },
        { api_id: 3, api_name: '軽巡洋艦', api_equip_type: [1, 4, 12, 13, 21, 36] },
        { api_id: 4, api_name: '重雷装巡洋艦', api_equip_type: [1, 4, 12, 13, 21, 36] },
        { api_id: 11, api_name: '正規空母', api_equip_type: [4, 12, 13, 21, 36] },
        { api_id: 13, api_name: '潜水艦', api_equip_type: [21] },
      ],
      equipShips: {},
      exSlotEquipShips: {
        129: { api_ship_ids: null, api_stypes: { 2: 1, 3: 1, 4: 1, 11: 1, 13: 1 }, api_ctypes: null },
        131: { api_ship_ids: null, api_stypes: { 2: 1, 3: 1, 4: 1, 11: 1, 13: 1 }, api_ctypes: null },
        505: { api_ship_ids: null, api_stypes: { 2: 1, 3: 1, 4: 1, 11: 1, 13: 1 }, api_ctypes: null },
      },
    }));
  }

  it('fixes legacy bugs (UIT-25=23, Tatsuta=24, Inagi=17/18/31) and supports 27 & 49-53', () => {
    setupValidation();

    const uit25 = new Ship({ master: makeShipMaster({ id: 539, type: 13, slots: [0, 0], s_count: 2 }) });
    const uitRes = buildShipAACIPresets({ ship: uit25, allItems: catalog, stockPool: null, hasStock: false });
    assert.ok(uitRes.unique.some((p) => p.cutInId === 23));
    assert.ok(!uitRes.unique.some((p) => p.cutInId === 22));

    const tatsuta = new Ship({ master: makeShipMaster({ id: 478, type: 3, slots: [0, 0, 0], s_count: 3 }) });
    const tatsutaRes = buildShipAACIPresets({ ship: tatsuta, allItems: catalog, stockPool: null, hasStock: false });
    assert.ok(tatsutaRes.unique.some((p) => p.cutInId === 24));

    const inagi = new Ship({ master: makeShipMaster({ id: 979, type: 2, slots: [0, 0, 0], s_count: 3 }) });
    const inagiRes = buildShipAACIPresets({ ship: inagi, allItems: catalog, stockPool: null, hasStock: false });
    assert.deepEqual(
      inagiRes.unique.map((p) => p.cutInId).sort((a, b) => a - b),
      [17, 18, 31],
    );

    const oyodo = new Ship({ master: makeShipMaster({ id: 321, type: 3, type2: 52, slots: [0, 0, 0, 0], s_count: 4 }) });
    const oyodoRes = buildShipAACIPresets({ ship: oyodo, allItems: catalog, stockPool: null, hasStock: false });
    assert.ok(oyodoRes.unique.some((p) => p.cutInId === 27));

    const akizuki = new Ship({ master: makeShipMaster({ id: 421, type: 2, type2: 54, ver: 1, slots: [0, 0, 0], s_count: 3 }) });
    const akizukiRes = buildShipAACIPresets({ ship: akizuki, allItems: catalog, stockPool: null, hasStock: false });
    const akIds = new Set(akizukiRes.unique.map((p) => p.cutInId));
    assert.ok(akIds.has(1) && akIds.has(2) && akIds.has(3) && akIds.has(48) && akIds.has(50) && akIds.has(52));

    const fubukiK2 = new Ship({ master: makeShipMaster({ id: 426, type: 2, slots: [0, 0, 0], s_count: 3 }) });
    const fubukiRes = buildShipAACIPresets({ ship: fubukiK2, allItems: catalog, stockPool: null, hasStock: false });
    const fbIds = new Set(fubukiRes.unique.map((p) => p.cutInId));
    assert.ok(fbIds.has(49) && fbIds.has(50) && fbIds.has(51) && fbIds.has(52));

    const hiryuK3 = new Ship({ master: makeShipMaster({ id: 1031, type: 11, slots: [18, 18, 18, 12], s_count: 4 }) });
    const hiryuRes = buildShipAACIPresets({ ship: hiryuK3, allItems: catalog, stockPool: null, hasStock: false });
    const hrIds = new Set(hiryuRes.unique.map((p) => p.cutInId));
    assert.ok(hrIds.has(10) && hrIds.has(11) && hrIds.has(27) && hrIds.has(53));

    const kitakamiK3 = new Ship({ master: makeShipMaster({ id: 1071, type: 4, slots: [0, 0, 0], s_count: 3 }) });
    const kitakamiRes = buildShipAACIPresets({ ship: kitakamiK3, allItems: catalog, stockPool: null, hasStock: false });
    const ktIds = new Set(kitakamiRes.unique.map((p) => p.cutInId));
    assert.ok(ktIds.has(10) && ktIds.has(14) && ktIds.has(21) && ktIds.has(49) && ktIds.has(53));
  });

  it('satisfies invariant: expanding every generated AACI preset actually triggers that cutInId', () => {
    setupValidation();
    const ships = [
      new Ship({ master: makeShipMaster({ id: 421, type: 2, type2: 54, ver: 1, slots: [0, 0, 0], s_count: 3 }) }),
      new Ship({ master: makeShipMaster({ id: 426, type: 2, slots: [0, 0, 0], s_count: 3 }) }),
      new Ship({ master: makeShipMaster({ id: 539, type: 13, slots: [0, 0], s_count: 2 }) }),
      new Ship({ master: makeShipMaster({ id: 478, type: 3, slots: [0, 0, 0], s_count: 3 }) }),
      new Ship({ master: makeShipMaster({ id: 321, type: 3, type2: 52, slots: [0, 0, 0, 0], s_count: 4 }) }),
      new Ship({ master: makeShipMaster({ id: 1031, type: 11, slots: [18, 18, 18, 12], s_count: 4 }) }),
      new Ship({ master: makeShipMaster({ id: 1071, type: 4, slots: [0, 0, 0], s_count: 3 }) }),
    ];

    for (const ship of ships) {
      const built = buildShipAACIPresets({ ship, allItems: catalog, stockPool: null, hasStock: false });
      for (const entry of built.unique.concat(built.generic)) {
        const expanded = expandItemPresetToShip(ship, entry.preset, catalog, [], false);
        const triggered = ShootDownInfo.getAntiAirCutIn(expanded).map((ci) => ci.id);
        assert.ok(
          triggered.includes(entry.cutInId),
          `ship=${ship.data.id} expected AACI ${entry.cutInId} but triggered=[${triggered.join(',')}]`,
        );
      }
    }
  });

  it('reserves the only special machine gun for AACI 12 instead of reporting a false lack', () => {
    setupValidation();
    const ship = new Ship({ master: makeShipMaster({ id: 426, type: 2, slots: [0, 0, 0], s_count: 3 }) });
    // 特殊機銃(131) 1 個 + 通常機銃(129) 1 個 + 対空電探(307) 1 個で 12 種は成立する
    const { hasStock, pool } = buildAvailableStockPool([
      makeStock(131, { 0: 1 }),
      makeStock(129, { 0: 1 }),
      makeStock(307, { 0: 1 }),
    ], [], []);

    const built = buildShipAACIPresets({ ship, allItems: catalog, stockPool: pool, hasStock });
    const ci12 = built.generic.find((p) => p.cutInId === 12);
    assert.ok(ci12);
    assert.equal(ci12.isLack, false);
    const expanded = expandItemPresetToShip(ship, ci12.preset, catalog, [], false);
    assert.ok(ShootDownInfo.getAntiAirCutIn(expanded).some((ci) => ci.id === 12));
  });

  it('tracks isLack accurately across normal and ex slots when stock is limited', () => {
    setupValidation();
    const ship = new Ship({ master: makeShipMaster({ id: 426, type: 2, slots: [0, 0, 0], s_count: 3 }) });
    // 10cm改(553) は 1 本だけ、10cm改+高射装置改(533) は 0 本、GFCS(307) は 1 個、機銃(129) は 0 個
    const { hasStock, pool } = buildAvailableStockPool([
      makeStock(553, { 4: 1 }),
      makeStock(307, { 0: 1 }),
    ], [], []);

    const built = buildShipAACIPresets({ ship, allItems: catalog, stockPool: pool, hasStock });
    const ci51 = built.unique.find((p) => p.cutInId === 51);
    assert.ok(ci51);
    // 増設に入る機銃(129) が欠品なので isLack=true になるべき
    assert.equal(ci51.isLack, true);
    assert.ok(ci51.exSlot);
    assert.equal(ci51.exSlot.isLack, true);
    assert.equal(ci51.preset.exItem.id, 0);
    assert.ok((ci51.preset.exItem.assumedId ?? 0) > 0);
  });
});

describe('D&D deploy helpers (canDeployPresetToShip / Airbase & sequential stock_best)', () => {
  afterEach(() => {
    ShipValidation.configureMasterProvider(emptyProvider);
  });

  it('checks ship compatibility for empty, tray, incompatible, partial, ex-only, and overflow presets', () => {
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [
        { api_id: 2, api_name: '駆逐艦', api_equip_type: [1, 21] },
        { api_id: 13, api_name: '潜水艦', api_equip_type: [5] },
      ],
      equipShips: {},
      exSlotEquipShips: {
        505: { api_ship_ids: null, api_stypes: { 2: 1 }, api_ctypes: null },
      },
    }));

    const gun = makeItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1 });
    const kiju = makeItemMaster({ id: 505, name: '25mm対空機銃増備', type: 21, itype: 15, aa: 5 });
    const masterMap = buildItemMasterMap([gun, kiju]);

    const dd = new Ship({ master: makeShipMaster({ id: 1, type: 2, slots: [0, 0], s_count: 2 }) });
    const ss = new Ship({ master: makeShipMaster({ id: 2, type: 13, slots: [0, 0], s_count: 2 }) });
    const emptyShip = new Ship();
    const trayShip = new Ship({ isTray: true });

    const gunPreset = Object.assign(new ItemPreset(), { items: [{ id: 2, remodel: 0 }] });
    assert.equal(canDeployPresetToShip(gunPreset, dd, masterMap), true);
    assert.equal(canDeployPresetToShip(gunPreset, ss, masterMap), false);
    assert.equal(canDeployPresetToShip(gunPreset, emptyShip, masterMap), false);
    assert.equal(canDeployPresetToShip(gunPreset, trayShip, masterMap), false);

    // 枠超過のみ
    const overflowPreset = Object.assign(new ItemPreset(), {
      items: [{ id: 0, remodel: 0 }, { id: 0, remodel: 0 }, { id: 2, remodel: 0 }],
    });
    assert.equal(canDeployPresetToShip(overflowPreset, dd, masterMap), false);

    // 補強増設のみ
    const exOnlyPreset = Object.assign(new ItemPreset(), {
      items: [],
      exItem: { id: 505, remodel: 0 },
    });
    assert.equal(canDeployPresetToShip(exOnlyPreset, dd, masterMap), true);
    assert.equal(canDeployPresetToShip(exOnlyPreset, ss, masterMap), false);
  });

  it('checks airbase compatibility accurately', () => {
    const gun = makeItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1 });
    const landBomber = makeItemMaster({ id: 169, name: '銀河', type: 47, itype: 37, radius: 7 });
    const masterMap = buildItemMasterMap([gun, landBomber]);
    const ab = new Airbase();

    const abPreset = Object.assign(new ItemPreset(), { items: [{ id: 169, remodel: 0 }] });
    const gunPreset = Object.assign(new ItemPreset(), { items: [{ id: 2, remodel: 0 }] });
    const emptyPreset = Object.assign(new ItemPreset(), { items: [] });

    assert.equal(canDeployPresetToAirbase(abPreset, ab, masterMap), true);
    assert.equal(canDeployPresetToAirbase(gunPreset, ab, masterMap), false);
    assert.equal(canDeployPresetToAirbase(emptyPreset, ab, masterMap), false);
  });

  it('assigns highest remaining remodel on sequential drops in stock_best mode', () => {
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1] }],
      equipShips: {},
      exSlotEquipShips: {},
    }));
    const gun = makeItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1, canRemodel: true });
    const masterMap = buildItemMasterMap([gun]);
    const stocks = [makeStock(2, { 10: 1, 6: 1 })];
    const preset = Object.assign(new ItemPreset(), {
      id: 1,
      name: '砲',
      items: [{ id: 2, remodel: 10 }],
    });

    const ship1 = new Ship({ master: makeShipMaster({ id: 1, type: 2, slots: [0, 0], s_count: 2 }) });
    const ship2 = new Ship({ master: makeShipMaster({ id: 2, type: 2, slots: [0, 0], s_count: 2 }) });

    // 1 隻目へドロップ
    const s1Pool = buildAvailableStockPool(stocks, [], collectTargetUsedItems(ship1));
    const ev1 = evaluatePresetForTarget({
      preset,
      target: ship1,
      masterMap,
      stockPool: s1Pool.pool,
      hasStock: s1Pool.hasStock,
      expandMode: 'stock_best',
    });
    const deployed1 = expandItemPresetToShip(ship1, ev1.resolvedPreset, [gun], [], false);
    assert.equal(deployed1.items[0].remodel, 10);

    // 2 隻目へ連続ドロップ（1 隻目が ★10 を使用中なので残在庫の ★6 が選ばれる）
    const usedAfterFirst = deployed1.items.filter((it) => it.data.id > 0);
    const s2Pool = buildAvailableStockPool(stocks, usedAfterFirst, collectTargetUsedItems(ship2));
    const ev2 = evaluatePresetForTarget({
      preset,
      target: ship2,
      masterMap,
      stockPool: s2Pool.pool,
      hasStock: s2Pool.hasStock,
      expandMode: 'stock_best',
    });
    const deployed2 = expandItemPresetToShip(ship2, ev2.resolvedPreset, [gun], [], false);
    assert.equal(deployed2.items[0].remodel, 6);
  });
});
