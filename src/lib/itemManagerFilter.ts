import Const from '@/classes/const';
import Item from '@/classes/item/item';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';

export interface ItemRowDetailData {
  remodel: number;
  count: number;
}

export interface ItemManagerRow {
  master: ItemMaster;
  allCount: number;
  details: ItemRowDetailData[];
}

export interface ItemApiTypeMeta {
  id: number;
  name: string;
  sortKey?: string[];
}

export interface ItemManagerGroup {
  type: ItemApiTypeMeta;
  items: ItemManagerRow[];
  selectedKey: string;
}

export interface ItemManagerSummary {
  itemCount: number;
  totalStockCount: number;
}

export interface ItemManagerFilterParams {
  allItems: readonly ItemMaster[];
  itemStock: readonly ItemStock[];
  selectedCategoryIndices: readonly number[];
  searchWord: string;
  blacklistItemIds: readonly number[];
  onlyStock: boolean;
  onlyHasNot: boolean;
  remodelRange: readonly [number, number];
  sortKeysByTypeId?: Readonly<Record<number, string>>;
  translateName?: (name: string) => string;
}

const ASCENDING_SORT_KEYS = new Set(['id', 'cost']);

/** 装備マスタには無く、Item 側で算出されるソートキー */
const ITEM_DERIVED_SORT_KEYS = new Set(['tp', 'tp2']);

function readNumericSortValue(master: ItemMaster, key: string): number {
  const source: unknown = ITEM_DERIVED_SORT_KEYS.has(key) ? new Item({ master }) : master;
  const raw = (source as Record<string, unknown>)[key];
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
}

/**
 * 装備管理タブの表示グループを生成・絞り込み・ソートする純粋関数
 */
export function buildItemManagerGroups(params: ItemManagerFilterParams): ItemManagerGroup[] {
  const {
    allItems,
    itemStock,
    selectedCategoryIndices,
    searchWord,
    blacklistItemIds,
    onlyStock,
    onlyHasNot,
    remodelRange,
    sortKeysByTypeId = {},
    translateName,
  } = params;

  const allowedApiTypeIds = new Set<number>();
  for (let i = 0; i < selectedCategoryIndices.length; i += 1) {
    const category = Const.ITEM_TYPES_ALT[selectedCategoryIndices[i]];
    if (!category) continue;
    for (let j = 0; j < category.types.length; j += 1) {
      allowedApiTypeIds.add(category.types[j]);
    }
  }

  const blacklistSet = new Set(blacklistItemIds);
  const stockById = new Map<number, ItemStock>();
  for (let i = 0; i < itemStock.length; i += 1) {
    stockById.set(itemStock[i].id, itemStock[i]);
  }

  const [minRemodel, maxRemodel] = remodelRange;
  const keyword = searchWord.trim().toUpperCase();
  const keywordNum = keyword && /^\d+$/.test(keyword) ? Number(keyword) : NaN;

  const itemsByType = new Map<number, ItemMaster[]>();
  for (let i = 0; i < allItems.length; i += 1) {
    const master = allItems[i];
    if (master.isEnemyItem || !allowedApiTypeIds.has(master.apiTypeId)) continue;
    const bucket = itemsByType.get(master.apiTypeId);
    if (bucket) {
      bucket.push(master);
    } else {
      itemsByType.set(master.apiTypeId, [master]);
    }
  }

  const groups: ItemManagerGroup[] = [];
  for (let i = 0; i < Const.ITEM_API_TYPE.length; i += 1) {
    const type = Const.ITEM_API_TYPE[i] as ItemApiTypeMeta;
    if (!allowedApiTypeIds.has(type.id)) continue;

    const masters = itemsByType.get(type.id);
    if (!masters || !masters.length) continue;

    const rows: ItemManagerRow[] = [];
    for (let j = 0; j < masters.length; j += 1) {
      const master = masters[j];
      if (blacklistSet.has(master.id)) continue;

      if (keyword) {
        const matchId = master.id === keywordNum;
        const matchJp = master.name.toUpperCase().includes(keyword);
        const matchTrans = translateName
          ? translateName(master.name).toUpperCase().includes(keyword)
          : false;
        if (!matchId && !matchJp && !matchTrans) continue;
      }

      const stock = stockById.get(master.id);
      const details: ItemRowDetailData[] = [];
      let allCount = 0;
      for (let remodel = 10; remodel >= 0; remodel -= 1) {
        const count = stock ? (stock.num[remodel] ?? 0) : 0;
        if (count > 0) {
          details.push({ remodel, count });
          allCount += count;
        }
      }

      if (onlyHasNot) {
        if (allCount === 0) {
          rows.push({ master, allCount, details });
        }
        continue;
      }

      const filteredDetails = details.filter(
        (d) => d.remodel >= minRemodel && d.remodel <= maxRemodel,
      );
      if (filteredDetails.length > 0) {
        let filteredSum = 0;
        for (let k = 0; k < filteredDetails.length; k += 1) {
          filteredSum += filteredDetails[k].count;
        }
        rows.push({ master, allCount: filteredSum, details: filteredDetails });
      } else if (minRemodel === 0 && allCount === 0 && !onlyStock) {
        rows.push({ master, allCount: 0, details: [] });
      }
    }

    if (!rows.length) continue;

    const selectedKey = sortKeysByTypeId[type.id] || 'id';
    const ascending = ASCENDING_SORT_KEYS.has(selectedKey);
    const sortValues = new Map(
      rows.map((row) => [row.master.id, readNumericSortValue(row.master, selectedKey)]),
    );
    rows.sort((a, b) => {
      const va = sortValues.get(a.master.id) ?? 0;
      const vb = sortValues.get(b.master.id) ?? 0;
      if (va === vb) {
        return a.master.id - b.master.id;
      }
      return ascending ? va - vb : vb - va;
    });

    groups.push({ type, items: rows, selectedKey });
  }

  groups.sort((a, b) => a.type.id - b.type.id);
  return groups;
}

/**
 * 表示中グループ内の装備種数と所持合計数を集計する純粋関数
 */
export function summarizeItemManagerGroups(
  groups: readonly ItemManagerGroup[],
): ItemManagerSummary {
  let itemCount = 0;
  let totalStockCount = 0;
  for (let i = 0; i < groups.length; i += 1) {
    const items = groups[i].items;
    itemCount += items.length;
    for (let j = 0; j < items.length; j += 1) {
      totalStockCount += items[j].allCount;
    }
  }
  return { itemCount, totalStockCount };
}
