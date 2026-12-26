import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Ship from '../src/classes/fleet/ship';
import ShipFilter from '../src/classes/fleet/shipFilter';
import ShipMaster from '../src/classes/fleet/shipMaster';
import type ShipStock from '../src/classes/fleet/shipStock';
import {
  buildShipPickerGroups,
  flattenShipGroupsToVirtualRows,
  getEnabledShipTypes,
  getVisibleShipEquipFilters,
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
  const s1 = makeShip({ id: 1, name: '吹雪改二', yomi: 'ふぶき', type: 2, type2: 12, version: 2, isFinal: true, hp: 31, fire: 59, torpedo: 88, sort: 1 });
  const s2 = makeShip({ id: 2, name: '夕立改二', yomi: 'ゆうだち', type: 2, type2: 18, version: 2, isFinal: true, hp: 31, fire: 73, torpedo: 93, sort: 2 });
  const s3 = makeShip({ id: 541, name: '長門改二', yomi: 'ながと', type: 9, type2: 19, version: 2, isFinal: true, hp: 90, fire: 118, torpedo: 0, range: 3, sort: 10, slots: [3, 3, 6, 3] });
  const s4 = makeShip({ id: 601, name: '初期艦', yomi: 'しょき', type: 2, type2: 12, version: 0, isFinal: false, hp: 16, sort: 5 });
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
    filter.HPIs4n1 = false;
    filter.HPIs4n2 = false;
    filter.HPIs4n3 = true; // 31 % 4 === 3 は HPIs4n1, 16 % 4 === 0 は HPIs4n
    filter.HPIs4n1 = true;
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

  it('deducts used ships and groups identical stock ships', () => {
    const imp = { hp: 0, asw: 0, luck: 0, fire: 0, torpedo: 0, antiAir: 0, armor: 0 };
    const stock: ShipStock[] = [
      { uniqueId: 101, id: 1, level: 99, exp: 1000000, area: 1, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
      { uniqueId: 102, id: 1, level: 99, exp: 1000000, area: 1, releaseExpand: false, slots: [], spEffectItems: [], isManualInput: false, improvement: imp },
    ];
    const used = [new Ship({ master: s1, level: 99, uniqueId: 101, area: 1 })];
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

  it('groups by sortKey and flattens to virtual rows', () => {
    const groups = buildShipPickerGroups({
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
    assert.equal(groups[0].ships[0].ship.id, 541);
    assert.equal(groups[0].needOrOver, true);

    const rows = flattenShipGroupsToVirtualRows(groups, 2, true);
    assert.equal(rows[0].kind, 'header');
    assert.equal(rows[1].kind, 'grid');
  });

  it('computes visible equipment filters by ship type', () => {
    const ddIndex = types.findIndex((t) => t.types.includes(2));
    const vis = getVisibleShipEquipFilters(ddIndex, types);
    assert.equal(vis.armor, true);
    assert.equal(vis.commander, true);
    assert.equal(vis.escortCarrier, false);
  });
});
