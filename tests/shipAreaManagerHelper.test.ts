import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPinia, setActivePinia } from 'pinia';
import CalcManager from '../src/classes/calcManager';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import SiteSetting, {
  AREA_TAG_MEMO_MAX_LENGTH,
  AREA_TAG_NAME_MAX_LENGTH,
  restoreAreaTagMemos,
  type AreaTagMemo,
} from '../src/classes/siteSetting';
import {
  applyAreaSnapshot,
  applyAreaUpdates,
  buildAreaBoardGroups,
  buildAreaShipItems,
  buildStockAreaSignature,
  buildStockFingerprint,
  createDefaultAreaPoolFilter,
  filterAndSortPoolShips,
  formatAreaTagsAsMarkdown,
  formatAreaTagsAsText,
  normalizeAreaValue,
  parseDeckFleetsForAreaCheck,
} from '../src/lib/shipAreaManagerHelper';
import { useAreaManagerStore } from '../src/stores/areaManager';

function makeShip(
  partial: Partial<{
    id: number;
    orig: number;
    name: string;
    yomi: string;
    type: number;
    type2: number;
    sort: number;
    final: number;
    luck: number;
  }>,
): ShipMaster {
  return new ShipMaster({
    id: partial.id ?? 1,
    album: partial.id ?? 1,
    name: partial.name ?? 'Ship',
    yomi: partial.yomi ?? 'シップ',
    type: partial.type ?? 2,
    type2: partial.type2 ?? 12,
    s_count: 3,
    ver: 1,
    final: partial.final ?? 1,
    range: 1,
    hp: 30,
    hp2: 36,
    max_hp: 40,
    fire: 50,
    torpedo: 80,
    anti_air: 50,
    armor: 50,
    luck: partial.luck ?? 12,
    max_luck: 59,
    min_scout: 10,
    scout: 40,
    min_asw: 20,
    asw: 70,
    min_avoid: 40,
    avoid: 90,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: partial.sort ?? partial.id ?? 1,
    slots: [0, 0, 0],
    orig: partial.orig ?? partial.id ?? 1,
    fuel: 15,
    ammo: 20,
    blueprints: 0,
    reports: 0,
    catapults: 0,
    can_rem: 0,
    imp: [],
    s_imp: [],
  } as unknown as ConstructorParameters<typeof ShipMaster>[0]);
}

function makeStock(partial: Partial<ShipStock>): ShipStock {
  const s = new ShipStock();
  s.id = partial.id ?? 1;
  s.uniqueId = partial.uniqueId ?? 1;
  s.level = partial.level ?? 80;
  s.area = partial.area ?? 0;
  s.releaseExpand = partial.releaseExpand ?? false;
  s.improvement = partial.improvement ?? {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 0,
  };
  s.slots = partial.slots ?? [];
  return s;
}

describe('shipAreaManagerHelper', () => {
  it('builds area ship items with duplicate summaries by originalId and normalizes out-of-range areas', () => {
    const fubuki = makeShip({ id: 1, orig: 1, name: '吹雪', yomi: 'フブキ', type: 2 });
    const fubukiKai2 = makeShip({ id: 426, orig: 1, name: '吹雪改二', yomi: 'フブキカイニ', type: 2 });
    const shirayuki = makeShip({ id: 2, orig: 2, name: '白雪', yomi: 'シラユキ', type: 2 });

    const stocks = [
      makeStock({ id: 426, uniqueId: 10, level: 95, area: 1, releaseExpand: true }),
      makeStock({ id: 1, uniqueId: 11, level: 60, area: 0 }),
      makeStock({ id: 1, uniqueId: 12, level: 40, area: 99 }), // out-of-range -> 0
      makeStock({ id: 2, uniqueId: 20, level: 80, area: 2 }),
    ];

    const items = buildAreaShipItems({
      allShips: [fubuki, fubukiKai2, shirayuki],
      stocks,
      maxArea: 4,
      okDaihatsu: new Set([426]),
      okKamisha: new Set([2]),
      bookmarkedShipIds: [1],
    });

    assert.equal(items.length, 4);
    assert.equal(items[0].summary.totalCount, 3);
    assert.equal(items[0].summary.freeCount, 2);
    assert.deepEqual(items[0].summary.assignedAreas, [{ area: 1, count: 1 }]);
    assert.equal(items[0].canDaihatsu, true);
    assert.equal(items[0].isBookmarked, true);
    assert.equal(items[2].area, 0);
    assert.equal(items[3].canKamisha, true);
    assert.equal(items[3].summary.totalCount, 1);
  });

  it('filters and sorts pool ships across scope, keyword, toggles, nationality, and sort keys', () => {
    const fubuki = makeShip({ id: 1, orig: 1, name: '吹雪', yomi: 'フブキ', type: 2, type2: 12, luck: 12, final: 0, sort: 1 });
    const fletcher = makeShip({ id: 2, orig: 2, name: 'Fletcher', yomi: 'フレッチャー', type: 2, type2: 91, luck: 40, final: 1, sort: 2 });
    const yamato = makeShip({ id: 3, orig: 3, name: '大和', yomi: 'ヤマト', type: 9, type2: 37, luck: 13, final: 1, sort: 3 });

    const stocks = [
      makeStock({ id: 1, uniqueId: 101, level: 70, area: 0 }),
      makeStock({ id: 1, uniqueId: 102, level: 90, area: 1 }),
      makeStock({ id: 2, uniqueId: 201, level: 85, area: 0, releaseExpand: true }),
      makeStock({ id: 3, uniqueId: 301, level: 99, area: 0 }),
    ];

    const items = buildAreaShipItems({
      allShips: [fubuki, fletcher, yamato],
      stocks,
      maxArea: 3,
      okDaihatsu: new Set([1]),
      bookmarkedShipIds: [2],
    });

    // Unassigned scope + level sort
    const unassigned = filterAndSortPoolShips(items, createDefaultAreaPoolFilter());
    assert.deepEqual(unassigned.map((s) => s.uniqueId), [301, 201, 101]);

    // Assigned scope
    const assigned = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      scope: 'assigned',
    });
    assert.deepEqual(assigned.map((s) => s.uniqueId), [102]);

    // Hiragana keyword
    const byKana = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      scope: 'all',
      searchWord: 'ふぶき',
    });
    assert.deepEqual(byKana.map((s) => s.uniqueId), [102, 101]);

    // Nationality: USA (value 1)
    const usaOnly = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      scope: 'all',
      nationalityValue: 1,
    });
    assert.deepEqual(usaOnly.map((s) => s.uniqueId), [201]);

    // Nationality: Japan (value 0)
    const jpnOnly = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      scope: 'all',
      nationalityValue: 0,
    });
    assert.deepEqual(jpnOnly.map((s) => s.uniqueId), [301, 102, 101]);

    // Detail toggles
    const subOnly = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      scope: 'all',
      onlyHasSub: true,
    });
    assert.deepEqual(subOnly.map((s) => s.uniqueId), [102, 101]);

    const daihatsuOnly = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      scope: 'all',
      onlyDaihatsu: true,
    });
    assert.deepEqual(daihatsuOnly.map((s) => s.uniqueId), [102, 101]);

    const luckSorted = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      sortKey: 'luck',
    });
    assert.deepEqual(luckSorted.map((s) => s.uniqueId), [201, 301, 101]);

    const typeSorted = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      sortKey: 'type',
    });
    assert.deepEqual(typeSorted.map((s) => s.uniqueId), [301, 201, 101]);
  });

  it('groups board ships by area and ship type with summary counts', () => {
    const bb = makeShip({ id: 10, name: '大和', yomi: 'ヤマト', type: 9, sort: 1 });
    const dd1 = makeShip({ id: 1, name: '吹雪', yomi: 'フブキ', type: 2, sort: 2 });
    const dd2 = makeShip({ id: 2, name: '白雪', yomi: 'シラユキ', type: 2, sort: 3 });

    const stocks = [
      makeStock({ id: 1, uniqueId: 10, level: 70, area: 1 }),
      makeStock({ id: 2, uniqueId: 11, level: 95, area: 1 }),
      makeStock({ id: 10, uniqueId: 12, level: 99, area: 1 }),
    ];

    const items = buildAreaShipItems({ allShips: [bb, dd1, dd2], stocks, maxArea: 3 });
    const groups = buildAreaBoardGroups(items, 3);
    assert.equal(groups.length, 3);
    assert.equal(groups[0].totalCount, 3);
    assert.deepEqual(groups[0].typeSummary, [
      { text: '戦艦', count: 1 },
      { text: '駆逐', count: 2 },
    ]);
    assert.deepEqual(groups[0].headers[1].ships.map((s) => s.uniqueId), [11, 10]);
    assert.equal(groups[1].totalCount, 0);
  });

  it('applies area updates and snapshots immutably for Undo/Redo', () => {
    const stocks = [
      makeStock({ id: 1, uniqueId: 1, area: 0 }),
      makeStock({ id: 2, uniqueId: 2, area: 1 }),
    ];
    const fp1 = buildStockFingerprint(stocks);

    const updated = applyAreaUpdates(stocks, [
      { stockIndex: 0, area: 2 },
      { stockIndex: 1, area: 1 }, // no change
    ]);
    assert.equal(updated.changed, true);
    assert.equal(updated.changedCount, 1);
    assert.equal(stocks[0].area, 0); // original untouched
    assert.equal(updated.nextStocks[0].area, 2);

    const restored = applyAreaSnapshot(updated.nextStocks, [0, 1]);
    assert.equal(restored.changed, true);
    assert.equal(restored.nextStocks[0].area, 0);
    assert.equal(buildStockFingerprint(restored.nextStocks), fp1);
  });

  it('detects roster changes at any position via the stock fingerprint', () => {
    const build = (ids: number[]) => buildStockFingerprint(ids.map((uniqueId) => makeStock({ uniqueId })));
    assert.notEqual(build([1, 2, 3, 4, 5]), build([1, 9, 3, 4, 5]));
  });

  it('checks deck fleets from managerString JSON and activeCalcManager', () => {
    const s1 = makeShip({ id: 1, name: '吹雪', type: 2 });
    const s2 = makeShip({ id: 2, name: '白雪', type: 2 });
    const s3 = makeShip({ id: 3, name: '初雪', type: 2 });
    const stocks = [
      makeStock({ id: 1, uniqueId: 1001, area: 1 }),
      makeStock({ id: 2, uniqueId: 1002, area: 0 }),
      makeStock({ id: 3, uniqueId: 1003, area: 2 }),
    ];

    const json = JSON.stringify({
      fleetInfo: {
        fleetType: 1,
        fleets: [
          { ships: [{ i: 1, un: 1001, lv: 90 }, { i: 2, un: 1002, lv: 80 }] },
          { ships: [{ i: 3, un: 1003, lv: 85 }, { i: 1, un: 9999, lv: 50 }] },
        ],
      },
    });

    const previews = parseDeckFleetsForAreaCheck({
      managerString: json,
      shipMasters: [s1, s2, s3],
      stocks,
      targetArea: 1,
      maxArea: 4,
    });

    assert.equal(previews.length, 2);
    assert.equal(previews[0].isCombined, true);
    assert.deepEqual(previews[0].ships.map((s) => s.status), ['matched', 'unassigned']);
    assert.deepEqual(previews[1].ships.map((s) => s.status), ['conflict', 'unmatched']);

    // Invalid JSON safely returns empty array
    const invalid = parseDeckFleetsForAreaCheck({
      managerString: '{not-json',
      shipMasters: [s1],
      stocks,
      targetArea: 1,
      maxArea: 4,
    });
    assert.deepEqual(invalid, []);

    // activeCalcManager takes precedence
    const cm = new CalcManager();
    cm.fleetInfo = new FleetInfo({
      fleets: [
        new Fleet({
          ships: [new Ship({ master: s2, uniqueId: 1002, level: 88 })],
        }),
      ],
    });
    const fromActive = parseDeckFleetsForAreaCheck({
      managerString: '',
      activeCalcManager: cm,
      shipMasters: [s1, s2, s3],
      stocks,
      targetArea: 2,
      maxArea: 4,
    });
    assert.equal(fromActive.length, 1);
    assert.equal(fromActive[0].ships[0].status, 'unassigned');
  });

  it('formats area groups as plain text and Markdown honoring options', () => {
    const dd = makeShip({ id: 1, name: '吹雪', type: 2 });
    const items = buildAreaShipItems({
      allShips: [dd],
      stocks: [makeStock({ id: 1, uniqueId: 10, level: 92, area: 1 })],
      maxArea: 2,
    });
    const groups = buildAreaBoardGroups(items, 2);
    const memoMap = new Map<number, AreaTagMemo>([
      [1, { area: 1, name: 'E1攻略', memo: '輸送部隊用' }],
    ]);
    const labels = { areaPrefix: '札', emptyText: 'なし', shipCountUnit: '隻' };

    const text = formatAreaTagsAsText(
      groups,
      memoMap,
      { includeEmptyAreas: false, includeMemos: true },
      (s) => s.name,
      (k) => k,
      labels,
    );
    assert.ok(text.includes('■ 札1: E1攻略 (1隻)'));
    assert.ok(text.includes('輸送部隊用'));
    assert.ok(text.includes('[駆逐] 吹雪(Lv92)'));
    assert.ok(!text.includes('札2'));

    const md = formatAreaTagsAsMarkdown(
      groups,
      memoMap,
      { includeEmptyAreas: true, includeMemos: false },
      (s) => s.name,
      (k) => k,
      labels,
    );
    assert.ok(md.includes('### 札1: E1攻略 (1隻)'));
    assert.ok(!md.includes('輸送部隊用'));
    assert.ok(md.includes('### 札2 (0隻)'));
  });

  it('normalizes areaTagMemos safely and preserves SiteSetting backward compatibility', () => {
    const restored = restoreAreaTagMemos([
      { area: 3, name: '  E3機動  ', memo: '  主力  ' },
      { area: 1, name: 'x'.repeat(AREA_TAG_NAME_MAX_LENGTH + 10), memo: 'y'.repeat(AREA_TAG_MEMO_MAX_LENGTH + 10) },
      { area: 3, name: 'duplicate', memo: 'ignored' },
      { area: 0, name: 'invalid', memo: '' },
      { area: 2, name: '   ', memo: '' }, // empty -> dropped
      null,
    ]);

    assert.equal(restored.length, 2);
    assert.equal(restored[0].area, 1);
    assert.equal(restored[0].name.length, AREA_TAG_NAME_MAX_LENGTH);
    assert.equal(restored[0].memo.length, AREA_TAG_MEMO_MAX_LENGTH);
    assert.equal(restored[1].area, 3);
    assert.equal(restored[1].name, 'E3機動');
    assert.equal(restored[1].memo, '主力');

    const legacySetting = new SiteSetting({} as SiteSetting);
    assert.deepEqual(legacySetting.areaTagMemos, []);
  });

  it('computes expandedSlotTotal and spEffectItemId and filters by onlySlotExpanded', () => {
    const cv = makeShip({ id: 10, orig: 10, name: '赤城改二', type: 11 });
    const stocks = [
      {
        ...makeStock({ id: 10, uniqueId: 1, level: 99, area: 0, slots: [2, 2, 0] }),
        spEffectItems: [{ kind: 1 }],
      },
      {
        ...makeStock({ id: 10, uniqueId: 2, level: 90, area: 0, slots: [0, 0, 0] }),
        spEffectItems: [{ kind: 2 }],
      },
      makeStock({ id: 10, uniqueId: 3, level: 80, area: 0 }),
    ];

    const items = buildAreaShipItems({ allShips: [cv], stocks, maxArea: 3 });
    assert.equal(items[0].expandedSlotTotal, 4);
    assert.equal(items[0].spEffectItemId, 1);
    assert.equal(items[1].expandedSlotTotal, 0);
    assert.equal(items[1].spEffectItemId, 2);
    assert.equal(items[2].expandedSlotTotal, 0);
    assert.equal(items[2].spEffectItemId, 0);

    const expandedOnly = filterAndSortPoolShips(items, {
      ...createDefaultAreaPoolFilter(),
      onlySlotExpanded: true,
    });
    assert.deepEqual(expandedOnly.map((s) => s.uniqueId), [1]);
  });
});

describe('useAreaManagerStore selection and drag state', () => {
  it('defaults to select mode and prunes selections after drag-assigning to another tag', () => {
    setActivePinia(createPinia());
    const store = useAreaManagerStore();
    assert.equal(store.clickMode, 'select');

    // Step 1: multi-select ships 0 and 1 in pool, drag-assign to tag 1
    store.togglePoolSelection(0);
    store.togglePoolSelection(1);
    store.startDrag([0, 1], 0, 'pool');
    assert.equal(store.draggingSource, 'pool');
    store.endDrag();
    assert.equal(store.draggingSource, null);

    // commitAreaUpdates prunes moved indices so they do not stay ghost-selected
    store.pruneSelections([0, 1]);
    assert.deepEqual(Array.from(store.selectedPoolIndices), []);

    const initialStocks = [
      makeStock({ id: 1, uniqueId: 10, area: 0 }),
      makeStock({ id: 2, uniqueId: 20, area: 0 }),
      makeStock({ id: 3, uniqueId: 30, area: 0 }),
    ];
    const afterTag1 = applyAreaUpdates(initialStocks, [
      { stockIndex: 0, area: 1 },
      { stockIndex: 1, area: 1 },
    ]).nextStocks;

    // Step 2: select ship 2 and assign to tag 2 — ships 0 and 1 must stay in tag 1
    store.togglePoolSelection(2);
    const updatesForTag2 = Array.from(store.selectedPoolIndices).map((stockIndex) => ({
      stockIndex,
      area: 2,
    }));
    store.pruneSelections(updatesForTag2.map((u) => u.stockIndex));
    const afterTag2 = applyAreaUpdates(afterTag1, updatesForTag2).nextStocks;

    assert.equal(afterTag2[0].area, 1);
    assert.equal(afterTag2[1].area, 1);
    assert.equal(afterTag2[2].area, 2);
    assert.equal(store.selectedPoolIndices.size, 0);
  });

  it('prunes board selections, tracks draggingSource, and supports Undo/Redo snapshots', () => {
    setActivePinia(createPinia());
    const store = useAreaManagerStore();

    store.toggleBoardSelection(1);
    store.toggleBoardSelection(2);
    store.startDrag([1, 2], 1, 'board');
    assert.equal(store.draggingSource, 'board');
    assert.equal(store.draggingFromArea, 1);
    store.endDrag();
    assert.equal(store.draggingFromArea, -1);

    store.pruneSelections([1]);
    assert.deepEqual(Array.from(store.selectedBoardIndices), [2]);

    const stocks = [
      makeStock({ id: 1, uniqueId: 1, area: 0 }),
      makeStock({ id: 2, uniqueId: 2, area: 1 }),
    ];
    store.recordSnapshotBeforeEdit(stocks, buildStockFingerprint(stocks));
    assert.equal(store.canUndo, true);
    assert.equal(store.canRedo, false);

    const undone = store.popUndo([2, 1]);
    assert.deepEqual(undone, [0, 1]);
    assert.equal(store.canUndo, false);
    assert.equal(store.canRedo, true);

    const redone = store.popRedo([0, 1]);
    assert.deepEqual(redone, [2, 1]);
    assert.equal(store.canUndo, true);
    assert.equal(store.canRedo, false);
  });

  it('normalizes invalid/out-of-range areas and deduplicates duplicate deck ships in distribution', () => {
    assert.equal(normalizeAreaValue(3, 0), 0);
    assert.equal(normalizeAreaValue(Number.NaN, 5), 0);
    assert.equal(normalizeAreaValue(6, 5), 0);
    assert.equal(normalizeAreaValue(3, 5), 3);

    const stocks = [
      makeStock({ id: 1, uniqueId: 10, area: 1 }),
      makeStock({ id: 2, uniqueId: 20, area: 2 }),
    ];
    assert.equal(buildStockAreaSignature(stocks), '1,2');

    const updated = applyAreaUpdates(stocks, [
      { stockIndex: 0, area: Number.NaN },
      { stockIndex: 1, area: Number.POSITIVE_INFINITY },
    ], 5);
    assert.equal(updated.nextStocks[0].area, 0);
    assert.equal(updated.nextStocks[1].area, 0);

    const overMax = applyAreaUpdates(stocks, [{ stockIndex: 0, area: 99 }], 5);
    assert.equal(overMax.nextStocks[0].area, 0);

    const snapped = applyAreaSnapshot(stocks, [-1, 8], 5);
    assert.equal(snapped.nextStocks[0].area, 0);
    assert.equal(snapped.nextStocks[1].area, 0);

    const m1 = makeShip({ id: 1, name: 'DuplicateShip', type: 2 });
    const manager = new CalcManager();
    const sA = new Ship({ master: m1, uniqueId: 10, level: 99 });
    const sB = new Ship({ master: m1, uniqueId: 10, level: 99 });
    manager.fleetInfo = new FleetInfo({ fleets: [new Fleet({ ships: [sA, sB] })] });
    const previews = parseDeckFleetsForAreaCheck({
      managerString: '',
      activeCalcManager: manager,
      shipMasters: [m1],
      stocks,
      targetArea: 1,
      maxArea: 5,
    });
    assert.equal(previews.length, 1);
    assert.deepEqual(previews[0].areaDistribution, [{ area: 1, count: 1 }]);
  });
});
