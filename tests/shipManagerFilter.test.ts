import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import {
  applyManualColumnToRows,
  buildActiveShipManagerFilterChips,
  buildShipAnalysisBoard,
  buildShipManagerRows,
  computeManualColumnValue,
  countDetailShipManagerFilters,
  createDefaultShipManagerFilter,
  hasActiveShipManagerFilter,
  isPhase1Ship,
  isPhase2Ship,
} from '../src/lib/shipManagerFilter';

function makeShip(partial: Partial<{
  id: number;
  name: string;
  yomi: string;
  type: number;
  type2: number;
  ver: number;
  final: number;
  orig: number;
  speed: number;
  hp: number;
  hp2: number;
  fire: number;
  torpedo: number;
  luck: number;
  max_luck: number;
  min_asw: number;
  asw: number;
  min_avoid: number;
  avoid: number;
  min_scout: number;
  scout: number;
  fuel: number;
  ammo: number;
  sort: number;
  slots: number[];
}>): ShipMaster {
  return new ShipMaster({
    id: partial.id ?? 1,
    album: partial.id ?? 1,
    name: partial.name ?? 'Ship',
    yomi: partial.yomi ?? 'シップ',
    type: partial.type ?? 2,
    type2: partial.type2 ?? 30,
    s_count: (partial.slots ?? [0, 0, 0]).length,
    ver: partial.ver ?? 0,
    final: partial.final ?? 0,
    range: 1,
    hp: partial.hp ?? 30,
    hp2: partial.hp2 ?? 36,
    max_hp: 40,
    fire: partial.fire ?? 50,
    torpedo: partial.torpedo ?? 80,
    anti_air: 50,
    armor: 50,
    luck: partial.luck ?? 12,
    max_luck: partial.max_luck ?? 59,
    min_scout: partial.min_scout ?? 10,
    scout: partial.scout ?? 40,
    min_asw: partial.min_asw ?? 20,
    asw: partial.asw ?? 70,
    min_avoid: partial.min_avoid ?? 40,
    avoid: partial.avoid ?? 90,
    speed: partial.speed ?? 10,
    before: 0,
    next_lv: 20,
    sort: partial.sort ?? partial.id ?? 1,
    slots: partial.slots ?? [0, 0, 0],
    orig: partial.orig ?? partial.id ?? 1,
    fuel: partial.fuel ?? 15,
    ammo: partial.ammo ?? 20,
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
  s.uniqueId = partial.uniqueId ?? 100;
  s.level = partial.level ?? 50;
  s.exp = partial.exp ?? 100000;
  s.area = partial.area ?? 0;
  s.releaseExpand = partial.releaseExpand ?? false;
  s.improvement = partial.improvement ?? {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 0,
  };
  s.slots = partial.slots ?? [];
  s.spEffectItems = partial.spEffectItems ?? [];
  return s;
}

describe('shipManagerFilter', () => {
  it('classifies phase 1 and phase 2 special IDs', () => {
    assert.equal(isPhase1Ship(550), true);
    assert.equal(isPhase2Ship(550), false);
    assert.equal(isPhase1Ship(551), true);
    assert.equal(isPhase2Ship(551), false);
    assert.equal(isPhase1Ship(501), false);
    assert.equal(isPhase2Ship(501), true);
    assert.equal(isPhase1Ship(700), false);
    assert.equal(isPhase2Ship(700), true);
  });

  it('tracks active filter state correctly', () => {
    const def = createDefaultShipManagerFilter(6);
    assert.equal(hasActiveShipManagerFilter(def, 6), false);

    def.onlyStock = true;
    assert.equal(hasActiveShipManagerFilter(def, 6), true);

    const def2 = createDefaultShipManagerFilter(6);
    def2.visibleNoArea = false;
    assert.equal(hasActiveShipManagerFilter(def2, 6), true);
  });

  it('builds owned and unowned rows and supports hiragana keyword search', () => {
    const fubuki = makeShip({ id: 1, orig: 1, ver: 0, name: '吹雪', yomi: 'フブキ', sort: 10, type2: 12 });
    const fubukiK2 = makeShip({ id: 426, orig: 1, ver: 2, final: 1, name: '吹雪改二', yomi: 'フブキカイニ', sort: 11, type2: 12 });
    const murakumo = makeShip({ id: 2, orig: 2, ver: 0, name: '村雨', yomi: 'ムラサメ', sort: 20, type2: 12 });
    const stocks = [makeStock({ id: 426, uniqueId: 101, level: 99, area: 1, releaseExpand: true })];

    const allFilter = createDefaultShipManagerFilter(4);
    const res = buildShipManagerRows({
      allShips: [fubuki, fubukiK2, murakumo],
      shipStock: stocks,
      filter: allFilter,
      manualKey: 'nightBattleFirePower',
      bookmarkedShipIds: [],
      okDaihatsu: new Set(),
      okKamisha: new Set(),
    });

    assert.equal(res.allCount, 2);
    assert.equal(res.rows.length, 2);
    assert.equal(res.rows[0].ship.id, 426);
    assert.equal(res.rows[0].count, 1);
    assert.equal(res.rows[0].manualValue, 130);
    assert.equal(res.rows[1].ship.id, 2);
    assert.equal(res.rows[1].count, 0);

    // Hiragana search matches katakana yomi
    const kanaFilter = createDefaultShipManagerFilter(4);
    kanaFilter.searchWord = 'ふぶき';
    const kanaRes = buildShipManagerRows({
      allShips: [fubuki, fubukiK2, murakumo],
      shipStock: stocks,
      filter: kanaFilter,
      manualKey: 'fire',
      bookmarkedShipIds: [],
      okDaihatsu: new Set(),
      okKamisha: new Set(),
    });
    assert.equal(kanaRes.rows.length, 1);
    assert.equal(kanaRes.rows[0].ship.id, 426);
  });

  it('filters by exSlot, area, marriage, and computes married fuel/ammo reduction', () => {
    const s1 = makeShip({ id: 1, orig: 1, ver: 0, final: 1, fuel: 100, ammo: 100, type2: 12 });
    const s2 = makeShip({ id: 2, orig: 2, ver: 0, final: 1, fuel: 100, ammo: 100, type2: 12 });
    const stock1 = makeStock({ id: 1, uniqueId: 1, level: 120, area: 2, releaseExpand: true });
    const stock2 = makeStock({ id: 2, uniqueId: 2, level: 80, area: 0, releaseExpand: false });

    const f = createDefaultShipManagerFilter(4);
    f.onlyMarriage = true;
    f.exSlotFilter = 'only';
    f.visibleNoArea = false;

    const res = buildShipManagerRows({
      allShips: [s1, s2],
      shipStock: [stock1, stock2],
      filter: f,
      manualKey: 'fuel',
      bookmarkedShipIds: [],
      okDaihatsu: new Set(),
      okKamisha: new Set(),
    });

    assert.equal(res.rows.length, 1);
    assert.equal(res.rows[0].stockData.uniqueId, 1);
    assert.equal(res.rows[0].manualValue, 85);
    assert.equal(computeManualColumnValue({ level: 99, ship: s1 }, 'fuel'), 100);
  });

  it('groups rows into analysis board by SHIP_TYPES_ALT_INFO', () => {
    const targetType2 = Const.SHIP_TYPES_ALT_INFO[0].id;
    const base = makeShip({ id: 10, orig: 10, ver: 0, type2: targetType2, sort: 10 });
    const kai = makeShip({ id: 11, orig: 10, ver: 1, type2: targetType2, sort: 11 });
    const res = buildShipManagerRows({
      allShips: [base, kai],
      shipStock: [
        makeStock({ id: 10, uniqueId: 1, level: 10 }),
        makeStock({ id: 11, uniqueId: 2, level: 50 }),
      ],
      filter: createDefaultShipManagerFilter(4),
      manualKey: 'fire',
      bookmarkedShipIds: [],
      okDaihatsu: new Set(),
      okKamisha: new Set(),
    });

    const board = buildShipAnalysisBoard(res.rows);
    assert.equal(board.length, 1);
    assert.equal(board[0].typeName, Const.SHIP_TYPES_ALT_INFO[0].name);
    assert.equal(board[0].rows[0].length, 2);
    // Higher version comes first
    assert.equal(board[0].rows[0][0].master.id, 11);
  });

  it('matches bookmarked unowned ships and excludes unowned when level range is narrowed', () => {
    const owned = makeShip({ id: 1, orig: 1, ver: 0, final: 1, fire: 40, torpedo: 60, type2: 12 });
    const unownedFav = makeShip({ id: 2, orig: 2, ver: 0, final: 1, fire: 55, torpedo: 75, type2: 12 });
    const stocks = [makeStock({ id: 1, uniqueId: 1, level: 50 })];

    const fFav = createDefaultShipManagerFilter(4);
    fFav.onlyBookmarked = true;
    const favRes = buildShipManagerRows({
      allShips: [owned, unownedFav],
      shipStock: stocks,
      filter: fFav,
      manualKey: 'fire',
      bookmarkedShipIds: [2],
      okDaihatsu: new Set(),
      okKamisha: new Set(),
    });
    assert.equal(favRes.rows.length, 1);
    assert.equal(favRes.rows[0].ship.id, 2);
    assert.equal(favRes.rows[0].count, 0);

    const fLv = createDefaultShipManagerFilter(4);
    fLv.levelRange = [1, 80];
    const lvRes = buildShipManagerRows({
      allShips: [owned, unownedFav],
      shipStock: stocks,
      filter: fLv,
      manualKey: 'nightBattleFirePower',
      bookmarkedShipIds: [],
      okDaihatsu: new Set(),
      okKamisha: new Set(),
    });
    assert.equal(lvRes.rows.length, 1);
    assert.equal(lvRes.rows[0].ship.id, 1);

    const updated = applyManualColumnToRows(lvRes.rows, 'fire');
    assert.equal(updated[0].manualValue, 40);
  });

  it('builds active detail filter chips and counts them', () => {
    const f = createDefaultShipManagerFilter(4);
    assert.equal(countDetailShipManagerFilters(f, 4), 0);

    f.slotExpandedFilter = 'only';
    f.levelRange = [80, Const.MAX_LEVEL];
    f.HPIs4n = false;
    const chips = buildActiveShipManagerFilterChips(f, 4);
    assert.equal(chips.length, 3);
    assert.deepEqual(chips.map((c) => c.id), ['slotExpanded', 'levelRange', 'hp4n']);

    // お札チップ（札なしのみ / 札あり限定 / 部分選択 / 単一札）と耐久改修・4n 全 OFF
    const fUntaggedOnly = createDefaultShipManagerFilter(4);
    fUntaggedOnly.selectedAreas = [];
    fUntaggedOnly.visibleNoArea = true;
    const untaggedChip = buildActiveShipManagerFilterChips(fUntaggedOnly, 4).find((c) => c.id === 'area');
    assert.equal(untaggedChip?.valueKey, 'UI.札なし');

    const fTaggedOnly = createDefaultShipManagerFilter(4);
    fTaggedOnly.selectedAreas = [1, 2, 3, 4];
    fTaggedOnly.visibleNoArea = false;
    const taggedChip = buildActiveShipManagerFilterChips(fTaggedOnly, 4).find((c) => c.id === 'area');
    assert.equal(taggedChip?.valueKey, 'UI.割当済');

    const fPartial = createDefaultShipManagerFilter(4);
    fPartial.selectedAreas = [1, 2];
    fPartial.visibleNoArea = true;
    const partialChip = buildActiveShipManagerFilterChips(fPartial, 4).find((c) => c.id === 'area');
    assert.equal(partialChip?.valueText, '3/5');

    const fSingle = createDefaultShipManagerFilter(4);
    fSingle.selectedAreas = [2];
    fSingle.visibleNoArea = false;
    const singleChip = buildActiveShipManagerFilterChips(fSingle, 4).find((c) => c.id === 'area');
    assert.equal(singleChip?.areaNumber, 2);

    const fAllOff = createDefaultShipManagerFilter(4);
    fAllOff.addHP0 = false;
    fAllOff.addHP1 = false;
    fAllOff.addHP2 = false;
    fAllOff.HPIs4n = false;
    fAllOff.HPIs4n1 = false;
    fAllOff.HPIs4n2 = false;
    fAllOff.HPIs4n3 = false;
    const allOffChips = buildActiveShipManagerFilterChips(fAllOff, 4);
    assert.equal(allOffChips.find((c) => c.id === 'hpImp')?.valueText, '—');
    assert.equal(allOffChips.find((c) => c.id === 'hp4n')?.valueText, '—');
  });

  it('matches unowned ship when a remodeled form is bookmarked', () => {
    const base = makeShip({ id: 10, orig: 10, ver: 0, final: 0, name: 'TestBase' });
    const kai2 = makeShip({ id: 11, orig: 10, ver: 2, final: 1, name: 'TestKai2' });
    const other = makeShip({ id: 20, orig: 20, ver: 0, final: 1, name: 'Other' });

    const filter = createDefaultShipManagerFilter(4);
    filter.onlyBookmarked = true;

    const result = buildShipManagerRows({
      allShips: [base, kai2, other],
      shipStock: [],
      filter,
      manualKey: 'fire',
      bookmarkedShipIds: [11],
      okDaihatsu: new Set(),
      okKamisha: new Set(),
    });

    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].count, 0);
    assert.equal(result.rows[0].ship.id, 10);
  });
});
