import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import Ship from '../src/classes/fleet/ship';
import ShipFilter from '../src/classes/fleet/shipFilter';
import ShipMaster from '../src/classes/fleet/shipMaster';
import type ShipStock from '../src/classes/fleet/shipStock';
import {
  buildShipPickerGroups,
  clampShipFilterRange,
  cloneShipFilter,
  countActiveShipFiltersByTab,
  flattenShipGroupsToVirtualRows,
  getActiveShipFilterChips,
  getEnabledShipTypes,
  getShipFilterSlotCount,
  getVisibleShipEquipFilters,
  setShipFilterSlotCount,
} from '../src/composables/shipPickerFilter';

function makeShip(partial: Partial<{
  id: number;
  albumId: number;
  name: string;
  yomi: string;
  type: number;
  type2: number;
  version: number;
  isFinal: boolean;
  speed: number;
  range: number;
  hp: number;
  hp2: number;
  fire: number;
  torpedo: number;
  luck: number;
  sort: number;
  slots: number[];
}>): ShipMaster {
  return new ShipMaster({
    id: partial.id ?? 1,
    album: partial.albumId ?? 1,
    name: partial.name ?? 'Ship',
    yomi: partial.yomi ?? 'しっぷ',
    type: partial.type ?? 2,
    type2: partial.type2 ?? 30,
    ver: partial.version ?? 1,
    final: partial.isFinal ? 1 : 0,
    speed: partial.speed ?? 10,
    range: partial.range ?? 1,
    hp: partial.hp ?? 32,
    hp2: partial.hp2 ?? 37,
    max_hp: 40,
    fire: partial.fire ?? 50,
    torpedo: partial.torpedo ?? 80,
    anti_air: 50,
    armor: 50,
    luck: partial.luck ?? 12,
    max_luck: 50,
    min_scout: 10,
    scout: 30,
    min_asw: 40,
    asw: 80,
    min_avoid: 30,
    avoid: 70,
    before: 0,
    next_lv: 0,
    sort: partial.sort ?? 1,
    s_count: (partial.slots ?? [0, 0, 0]).length,
    slots: partial.slots ?? [0, 0, 0],
    orig: partial.id ?? 1,
    fuel: 15,
    ammo: 20,
    blueprints: 0,
    reports: 0,
    catapults: 0,
  });
}

describe('shipPickerFilter', () => {
  const s1 = makeShip({ id: 1, name: '吹雪改二', yomi: 'ふぶき', type: 2, type2: 12, version: 2, isFinal: true, hp: 31, fire: 59, torpedo: 88, luck: 17, sort: 1 });
  const s2 = makeShip({ id: 2, name: '夕立改二', yomi: 'ゆうだち', type: 2, type2: 18, version: 2, isFinal: true, hp: 31, fire: 73, torpedo: 93, luck: 20, sort: 2 });
  const s3 = makeShip({ id: 541, name: '長門改二', yomi: 'ながと', type: 9, type2: 19, version: 2, isFinal: true, hp: 90, fire: 118, torpedo: 0, luck: 40, range: 3, sort: 10, slots: [3, 3, 6, 3] });
  const s4 = makeShip({ id: 601, name: '初期艦', yomi: 'しょき', type: 2, type2: 12, version: 0, isFinal: false, hp: 16, luck: 10, sort: 5 });
  const allShips = [s1, s2, s3, s4];
  const types = getEnabledShipTypes(allShips);

  it('finds ships by keyword (name, hiragana->katakana yomi, and id)', () => {
    const byId = buildShipPickerGroups({
      allShips,
      allItems: [],
      types,
      typeIndex: 0,
      keyword: '541',
      uniqueIdSearch: '',
      sortKey: '',
      shipFilter: new ShipFilter(),
      phase1: true,
      phase2: true,
      isStockOnly: false,
      shipStock: [],
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.deepEqual(byId.flatMap((g) => g.ships.map((s) => s.ship.id)), [541]);

    const sKana = makeShip({ id: 777, name: '翔鶴改二甲', yomi: 'ショウカク', type: 11, type2: 33, version: 2, isFinal: true });
    const byKana = buildShipPickerGroups({
      allShips: [s1, sKana],
      allItems: [],
      types: getEnabledShipTypes([s1, sKana]),
      typeIndex: -1,
      keyword: 'しょうかく',
      uniqueIdSearch: '',
      sortKey: '',
      shipFilter: new ShipFilter(),
      phase1: true,
      phase2: true,
      isStockOnly: false,
      shipStock: [],
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.deepEqual(byKana.flatMap((g) => g.ships.map((s) => s.ship.id)), [777]);
  });

  it('filters by remodel stage, HP 4n, range, and phase1/phase2', () => {
    const filter = new ShipFilter();
    filter.includeInitial = false;
    filter.includeIntermediate = false;
    filter.includeFinal = true;
    filter.HPIs4n = false;
    filter.HPIs4n1 = true; // 31 % 4 === 3 は HPIs4n1
    filter.HPIs4n2 = false;
    filter.HPIs4n3 = false;

    const groups = buildShipPickerGroups({
      allShips,
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: '',
      shipFilter: filter,
      phase1: true,
      phase2: false,
      isStockOnly: false,
      shipStock: [],
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.deepEqual(groups.flatMap((g) => g.ships.map((s) => s.ship.id)).sort((a, b) => a - b), [1, 2]);
  });

  it('applies luckRange filter in non-stock mode', () => {
    const filter = new ShipFilter();
    filter.luckRange = [20, 45];

    const groups = buildShipPickerGroups({
      allShips,
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: '',
      shipFilter: filter,
      phase1: true,
      phase2: true,
      isStockOnly: false,
      shipStock: [],
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.deepEqual(groups.flatMap((g) => g.ships.map((s) => s.ship.id)).sort((a, b) => a - b), [2, 541]);
  });

  it('deducts multiple used ships and groups identical stock ships', () => {
    const imp = { hp: 0, asw: 0, luck: 0, fire: 0, torpedo: 0, antiAir: 0, armor: 0 };
    const stock: ShipStock[] = [
      { uniqueId: 101, id: 1, level: 99, exp: 1000000, area: 1, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
      { uniqueId: 102, id: 1, level: 99, exp: 1000000, area: 1, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
      { uniqueId: 103, id: 1, level: 99, exp: 1000000, area: 1, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
    ];
    const used = [
      new Ship({ master: s1, level: 99, uniqueId: 101, area: 1 }),
      new Ship({ master: s1, level: 99, uniqueId: 102, area: 1 }),
    ];
    const groups = buildShipPickerGroups({
      allShips: [s1],
      allItems: [],
      types: getEnabledShipTypes([s1]),
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: '',
      shipFilter: new ShipFilter(),
      phase1: true,
      phase2: true,
      isStockOnly: true,
      shipStock: stock,
      usedShips: used,
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.equal(groups.length, 1);
    assert.equal(groups[0].ships.length, 1);
    assert.equal(groups[0].ships[0].count, 1);
  });

  it('applies area tag filters in stock mode including during keyword search', () => {
    const imp = { hp: 0, asw: 0, luck: 0, fire: 0, torpedo: 0, antiAir: 0, armor: 0 };
    const stock: ShipStock[] = [
      { uniqueId: 201, id: 1, level: 99, exp: 1000000, area: 2, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
      { uniqueId: 202, id: 2, level: 99, exp: 1000000, area: 0, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
      { uniqueId: 203, id: 541, level: 99, exp: 1000000, area: 3, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
    ];

    const onlyArea2 = new ShipFilter();
    onlyArea2.hasAreaOnly = true;
    onlyArea2.selectedArea = 2;
    const g2 = buildShipPickerGroups({
      allShips,
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '吹雪',
      uniqueIdSearch: '',
      sortKey: '',
      shipFilter: onlyArea2,
      phase1: true,
      phase2: true,
      isStockOnly: true,
      shipStock: stock,
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.deepEqual(g2.flatMap((g) => g.ships.map((s) => s.ship.id)), [1]);

    const onlyAreaMismatch = new ShipFilter();
    onlyAreaMismatch.hasAreaOnly = true;
    onlyAreaMismatch.selectedArea = 3;
    const gMismatch = buildShipPickerGroups({
      allShips,
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '吹雪',
      uniqueIdSearch: '',
      sortKey: '',
      shipFilter: onlyAreaMismatch,
      phase1: true,
      phase2: true,
      isStockOnly: true,
      shipStock: stock,
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.equal(gMismatch.length, 0);

    const noArea = new ShipFilter();
    noArea.hasNotAreaOnly = true;
    const gNone = buildShipPickerGroups({
      allShips,
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: '',
      shipFilter: noArea,
      phase1: true,
      phase2: true,
      isStockOnly: true,
      shipStock: stock,
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.deepEqual(gNone.flatMap((g) => g.ships.map((s) => s.ship.id)), [2]);
  });

  it('groups by sortKey (fire, level buckets, luckRemodel, range, yomi) and flattens to virtual rows', () => {
    const byFire = buildShipPickerGroups({
      allShips: [s1, s2, s3],
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: 'fire',
      shipFilter: new ShipFilter(),
      phase1: true,
      phase2: true,
      isStockOnly: false,
      shipStock: [],
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.equal(byFire[0].ships[0].ship.id, 541);
    assert.equal(byFire[0].typeName, '110');
    assert.equal(byFire[0].needOrOver, true);

    const rows = flattenShipGroupsToVirtualRows(byFire, 2, true);
    assert.equal(rows[0].kind, 'header');
    assert.equal(rows[1].kind, 'grid');

    const imp = { hp: 0, asw: 0, luck: 0, fire: 0, torpedo: 0, antiAir: 0, armor: 0 };
    const levelStock: ShipStock[] = [
      { uniqueId: 1, id: 1, level: Const.MAX_LEVEL, exp: 0, area: 0, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
      { uniqueId: 2, id: 2, level: 99, exp: 0, area: 0, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
      { uniqueId: 3, id: 541, level: 92, exp: 0, area: 0, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
      { uniqueId: 4, id: 601, level: 5, exp: 0, area: 0, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
    ];
    const byLevel = buildShipPickerGroups({
      allShips,
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: 'level',
      shipFilter: new ShipFilter(),
      phase1: true,
      phase2: true,
      isStockOnly: true,
      shipStock: levelStock,
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.deepEqual(
      byLevel.map((g) => ({ name: g.typeName, over: g.needOrOver, ids: g.ships.map((s) => s.ship.id) })),
      [
        { name: String(Const.MAX_LEVEL), over: false, ids: [1] },
        { name: '99', over: false, ids: [2] },
        { name: '90', over: true, ids: [541] },
        { name: '1', over: true, ids: [601] },
      ],
    );

    const luckStock: ShipStock[] = [
      { uniqueId: 1, id: 1, level: 99, exp: 0, area: 0, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: { ...imp, luck: 12 } },
      { uniqueId: 2, id: 2, level: 99, exp: 0, area: 0, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: { ...imp, luck: 0 } },
    ];
    const byLuckRemodel = buildShipPickerGroups({
      allShips: [s1, s2],
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: 'luckRemodel',
      shipFilter: new ShipFilter(),
      phase1: true,
      phase2: true,
      isStockOnly: true,
      shipStock: luckStock,
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.deepEqual(
      byLuckRemodel.map((g) => ({ name: g.typeName, over: g.needOrOver })),
      [{ name: '+12', over: false }, { name: '0', over: false }],
    );

    const byRange = buildShipPickerGroups({
      allShips: [s1, s3],
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: 'range',
      shipFilter: new ShipFilter(),
      phase1: true,
      phase2: true,
      isStockOnly: false,
      shipStock: [],
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
      translateRange: (raw) => `R:${raw}`,
    });
    assert.deepEqual(
      byRange.map((g) => g.typeName),
      ['R:長', 'R:短'],
    );

    const byYomi = buildShipPickerGroups({
      allShips: [s2, s1, s4],
      allItems: [],
      types,
      typeIndex: -1,
      keyword: '',
      uniqueIdSearch: '',
      sortKey: 'yomi',
      shipFilter: new ShipFilter(),
      phase1: true,
      phase2: true,
      isStockOnly: false,
      shipStock: [],
      usedShips: [],
      bookmarks: [],
      maxAreas: 10,
      isBatchMode: false,
      batchList: [],
      isCheckedOnly: false,
    });
    assert.equal(byYomi.length, 1);
    assert.equal(byYomi[0].typeName, '');
  });

  it('computes visible equipment filters by ship type', () => {
    const ddIndex = types.findIndex((t) => t.types.includes(2));
    const vis = getVisibleShipEquipFilters(ddIndex, types);
    assert.equal(vis.armor, true);
    assert.equal(vis.commander, true);
    assert.equal(vis.escortCarrier, false);
  });

  it('handles cloneShipFilter, clampShipFilterRange, and exclusive slot counts', () => {
    const src = new ShipFilter();
    src.onlyBookmarked = true;
    src.luckRange = [30, 80];
    src.nationalities[1].isChecked = false;
    setShipFilterSlotCount(src, 4);
    assert.equal(getShipFilterSlotCount(src), 4);
    assert.equal(src.slotCount4, true);
    assert.equal(src.slotCount2, false);
    assert.equal(src.slotCount3, false);
    assert.equal(src.slotCount5, false);

    setShipFilterSlotCount(src, 5);
    assert.equal(getShipFilterSlotCount(src), 5);
    assert.equal(src.slotCount4, false);

    const cloned = cloneShipFilter(src);
    cloned.luckRange[0] = 99;
    cloned.nationalities[1].isChecked = true;
    assert.equal(src.luckRange[0], 30);
    assert.equal(src.nationalities[1].isChecked, false);

    assert.deepEqual(clampShipFilterRange('levelRange', 120, 80), [80, 120]);
    assert.deepEqual(clampShipFilterRange('luckRange', -5, 999), [1, 200]);
  });

  it('extracts active filter chips, counts by tab, and clears each chip cleanly', () => {
    const filter = new ShipFilter();
    filter.hasAreaOnly = true;
    filter.selectedArea = 2;
    filter.includeInitial = false;
    filter.includeIntermediate = false;
    filter.fighterOK = true; // DD では inactiveByType
    filter.landingCraftNG = true;
    filter.includeSlow = false;
    filter.levelRange = [90, Const.MAX_LEVEL];
    filter.luckRange = [1, 50];
    setShipFilterSlotCount(filter, 4);

    const ddIndex = types.findIndex((t) => t.types.includes(2));
    const vis = getVisibleShipEquipFilters(ddIndex, types);

    const stockChips = getActiveShipFilterChips({
      shipFilter: filter,
      phase1: true,
      phase2: false,
      isStockOnly: true,
      visibleFilters: vis,
    });

    const fighterChip = stockChips.find((c) => c.id === 'fighter');
    assert.ok(fighterChip);
    assert.equal(fighterChip.inactiveByType, true);
    assert.equal(fighterChip.suffix, 'OK');

    const levelChip = stockChips.find((c) => c.id === 'levelRange');
    assert.ok(levelChip);
    assert.equal(levelChip.suffix, '90〜');

    const luckChip = stockChips.find((c) => c.id === 'luckRange');
    assert.ok(luckChip);
    assert.equal(luckChip.suffix, '〜50');

    const counts = countActiveShipFiltersByTab(stockChips);
    // basic: area, remodel, landingCraft, slotCount (fighter は inactiveByType のため除外)
    assert.equal(counts.basic, 4);
    // attr: speed, phase
    assert.equal(counts.attr, 2);
    // status: levelRange, luckRange
    assert.equal(counts.status, 2);

    // 非在庫モードでは area / levelRange が除外される
    const masterChips = getActiveShipFilterChips({
      shipFilter: filter,
      phase1: true,
      phase2: false,
      isStockOnly: false,
      visibleFilters: vis,
    });
    assert.equal(masterChips.some((c) => c.id === 'area'), false);
    assert.equal(masterChips.some((c) => c.id === 'levelRange'), false);

    // 全チップの clear() を適用すると全条件がデフォルトへ戻る
    let p1 = true;
    let p2 = false;
    const draft = cloneShipFilter(filter);
    stockChips.forEach((chip) => chip.clear(draft, {
      setPhase1: (v) => { p1 = v; },
      setPhase2: (v) => { p2 = v; },
    }));
    assert.equal(p1, true);
    assert.equal(p2, true);
    assert.deepEqual(
      getActiveShipFilterChips({
        shipFilter: draft,
        phase1: p1,
        phase2: p2,
        isStockOnly: true,
        visibleFilters: vis,
      }),
      [],
    );
  });
});
