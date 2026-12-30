import { deepEqual, equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import type { MasterItem } from '../src/classes/interfaces/master';
import ItemMaster from '../src/classes/item/itemMaster';
import ItemStock from '../src/classes/item/itemStock';
import {
  buildItemManagerGroups,
  summarizeItemManagerGroups,
} from '../src/lib/itemManagerFilter';

function makeItem(partial: Partial<MasterItem>): ItemMaster {
  return new ItemMaster(partial as MasterItem);
}

function makeStock(id: number, counts: Record<number, number>): ItemStock {
  const s = new ItemStock(id);
  for (const [remodel, count] of Object.entries(counts)) {
    s.num[Number(remodel)] = count;
  }
  return s;
}

const ALL_CATEGORY_INDICES = Const.ITEM_TYPES_ALT.map((_, i) => i);

describe('buildItemManagerGroups', () => {
  const items = [
    makeItem({ id: 1, name: '12cm単装砲', type: 1, fire: 1, itype: 1 }),
    makeItem({ id: 2, name: '12.7cm連装砲', type: 1, fire: 2, itype: 1 }),
    makeItem({ id: 3, name: '10cm連装高角砲', type: 1, fire: 2, antiAir: 7, itype: 1 }),
    makeItem({ id: 168, name: '九六式陸攻', type: 47, torpedo: 10, cost: 4, itype: 37 }),
    makeItem({ id: 169, name: '一式陸攻', type: 47, torpedo: 12, cost: 5, itype: 37 }),
    makeItem({ id: 1501, name: '敵主砲', type: 1, fire: 99, itype: 1 }),
  ];

  const stocks = [
    makeStock(1, { 0: 2 }),
    makeStock(2, { 4: 1, 10: 2 }),
    makeStock(168, { 0: 1 }),
  ];

  it('敵装備を除外し、ブラックリスト装備を隠すこと', () => {
    const groups = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [3],
      onlyStock: false,
      onlyHasNot: false,
      remodelRange: [0, 10],
    });
    const smallGuns = groups.find((g) => g.type.id === 1);
    deepEqual(smallGuns?.items.map((r) => r.master.id), [1, 2]);
  });

  it('ID・日本語名・翻訳名で検索できること', () => {
    const byId = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '169',
      blacklistItemIds: [],
      onlyStock: false,
      onlyHasNot: false,
      remodelRange: [0, 10],
    });
    deepEqual(byId.map((g) => g.items.map((r) => r.master.id)), [[169]]);

    const byTrans = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: 'type 1',
      blacklistItemIds: [],
      onlyStock: false,
      onlyHasNot: false,
      remodelRange: [0, 10],
      translateName: (name) => (name === '一式陸攻' ? 'Type 1 Land-based Attack Aircraft' : name),
    });
    deepEqual(byTrans.map((g) => g.items.map((r) => r.master.id)), [[169]]);
  });

  it('未所持非表示・未所持のみ・改修値範囲が正しく機能すること', () => {
    const onlyOwned = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [],
      onlyStock: true,
      onlyHasNot: false,
      remodelRange: [0, 10],
    });
    equal(onlyOwned.find((g) => g.type.id === 1)?.items.length, 2);

    const onlyUnowned = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [],
      onlyStock: false,
      onlyHasNot: true,
      remodelRange: [0, 10],
    });
    deepEqual(onlyUnowned.find((g) => g.type.id === 1)?.items.map((r) => r.master.id), [3]);

    const highRemodel = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [],
      onlyStock: false,
      onlyHasNot: false,
      remodelRange: [5, 10],
    });
    const gun = highRemodel.find((g) => g.type.id === 1)?.items;
    deepEqual(gun?.map((r) => r.master.id), [2]);
    deepEqual(gun?.[0].details, [{ remodel: 10, count: 2 }]);
    equal(gun?.[0].allCount, 2);
  });

  it('ソート指定で id/cost は昇順、その他は降順になること', () => {
    const descFire = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [],
      onlyStock: false,
      onlyHasNot: false,
      remodelRange: [0, 10],
      sortKeysByTypeId: { 1: 'fire', 47: 'cost' },
    });
    deepEqual(descFire.find((g) => g.type.id === 1)?.items.map((r) => r.master.id), [2, 3, 1]);
    deepEqual(descFire.find((g) => g.type.id === 47)?.items.map((r) => r.master.id), [168, 169]);
  });

  it('装備マスタに無い TP2 でも算出値の降順でソートできること', () => {
    const groups = buildItemManagerGroups({
      allItems: [
        makeItem({ id: 68, name: '大発動艇', type: 24, itype: 20 }),
        makeItem({ id: 230, name: '特大発動艇+戦車第11連隊', type: 24, itype: 20 }),
        makeItem({ id: 576, name: '大発動艇(R35&フランス兵)', type: 24, itype: 20 }),
      ],
      itemStock: [],
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [],
      onlyStock: false,
      onlyHasNot: false,
      remodelRange: [0, 10],
      sortKeysByTypeId: { 24: 'tp2' },
    });
    deepEqual(groups[0]?.items.map((r) => r.master.id), [576, 230, 68]);
  });

  it('summarizeItemManagerGroups で表示中の装備種数と所持合計数を集計できること', () => {
    const allGroups = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [],
      onlyStock: false,
      onlyHasNot: false,
      remodelRange: [0, 10],
    });
    deepEqual(summarizeItemManagerGroups(allGroups), {
      itemCount: 5,
      totalStockCount: 6,
    });

    const filteredGroups = buildItemManagerGroups({
      allItems: items,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [],
      onlyStock: true,
      onlyHasNot: false,
      remodelRange: [5, 10],
    });
    deepEqual(summarizeItemManagerGroups(filteredGroups), {
      itemCount: 1,
      totalStockCount: 2,
    });

    deepEqual(summarizeItemManagerGroups([]), {
      itemCount: 0,
      totalStockCount: 0,
    });
  });

  it('カテゴリグループが API 順（type.id 昇順）で返ること', () => {
    const withFighter = [
      ...items,
      makeItem({ id: 22, name: '零式艦戦52型', type: 6, antiAir: 6, itype: 6 }),
    ];
    const groups = buildItemManagerGroups({
      allItems: withFighter,
      itemStock: stocks,
      selectedCategoryIndices: ALL_CATEGORY_INDICES,
      searchWord: '',
      blacklistItemIds: [],
      onlyStock: false,
      onlyHasNot: false,
      remodelRange: [0, 10],
    });
    deepEqual(groups.map((g) => g.type.id), [1, 6, 47]);
  });
});
