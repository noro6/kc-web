import type CalcManager from '@/classes/calcManager';
import Const from '@/classes/const';
import { findMatchedShipStockIndex } from '@/classes/fleet/areaTagUpdater';
import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type { AreaTagMemo } from '@/classes/siteSetting';
import { SHIP_NATIONALITIES, toKatakana } from './shipManagerFilter';

export const AREA_DRAG_MIME = 'application/x-kc-area-ship';

export interface OriginalShipSummary {
  originalId: number;
  totalCount: number;
  freeCount: number;
  assignedAreas: { area: number; count: number }[];
}

export interface AreaShipItem {
  stockIndex: number;
  uniqueId: number;
  master: ShipMaster;
  originalId: number;
  area: number;
  level: number;
  hp: number;
  luck: number;
  asw: number;
  impHP: number;
  impASW: number;
  impLuck: number;
  expand: boolean;
  slots: number[];
  expandedSlotTotal: number;
  spEffectItemId: number;
  canDaihatsu: boolean;
  canKamisha: boolean;
  isBookmarked: boolean;
  summary: OriginalShipSummary;
}

export type AreaPoolScope = 'unassigned' | 'all' | 'assigned';
export type AreaPoolSortKey = 'level' | 'type' | 'luck' | 'name';

export interface AreaPoolFilter {
  scope: AreaPoolScope;
  searchWord: string;
  selectedTypeIndices: number[];
  onlyDaihatsu: boolean;
  onlyKamisha: boolean;
  onlyExpanded: boolean;
  onlySlotExpanded: boolean;
  onlyBookmarked: boolean;
  onlyHasSub: boolean;
  onlyFinal: boolean;
  nationalityValue: number | null;
  sortKey: AreaPoolSortKey;
}

export interface AreaShipTypeGroup {
  text: string;
  types: number[];
  ships: AreaShipItem[];
}

export interface AreaTypeSummaryItem {
  text: string;
  count: number;
}

export interface AreaBoardGroup {
  area: number;
  totalCount: number;
  headers: AreaShipTypeGroup[];
  typeSummary: AreaTypeSummaryItem[];
}

export type DeckShipAreaStatus = 'matched' | 'unassigned' | 'conflict' | 'unmatched';

export interface DeckShipCheckRow {
  master: ShipMaster;
  uniqueId: number;
  level: number;
  stockIndex: number;
  currentArea: number;
  status: DeckShipAreaStatus;
}

export interface DeckFleetPreview {
  fleetIndex: number;
  isCombined: boolean;
  ships: DeckShipCheckRow[];
  areaDistribution: { area: number; count: number }[];
}

export interface AreaExportOptions {
  includeEmptyAreas: boolean;
  includeMemos: boolean;
}

export interface AreaExportLabels {
  areaPrefix: string;
  emptyText: string;
  shipCountUnit: string;
}

export interface BuildAreaShipItemsParams {
  allShips: readonly ShipMaster[];
  stocks: readonly ShipStock[];
  maxArea: number;
  okDaihatsu?: ReadonlySet<number>;
  okKamisha?: ReadonlySet<number>;
  bookmarkedShipIds?: readonly number[];
}

const OTHER_NATIONALITY_TYPE2_SET = new Set<number>();
for (let i = 0; i < SHIP_NATIONALITIES.length; i += 1) {
  const nat = SHIP_NATIONALITIES[i];
  if (nat.value !== 0) {
    for (let j = 0; j < nat.filter.length; j += 1) {
      OTHER_NATIONALITY_TYPE2_SET.add(nat.filter[j]);
    }
  }
}

const NATIONALITY_TYPE2_MAP = new Map<number, ReadonlySet<number>>();
for (let i = 0; i < SHIP_NATIONALITIES.length; i += 1) {
  const nat = SHIP_NATIONALITIES[i];
  if (nat.value !== 0) {
    NATIONALITY_TYPE2_MAP.set(nat.value, new Set(nat.filter));
  }
}

const SHIP_TYPE_ORDER_MAP = new Map<number, number>();
Const.SHIP_TYPES_ALT.forEach((group, groupIndex) => {
  group.types.forEach((t) => {
    SHIP_TYPE_ORDER_MAP.set(t, groupIndex);
  });
});

export function createDefaultAreaPoolFilter(): AreaPoolFilter {
  return {
    scope: 'unassigned',
    searchWord: '',
    selectedTypeIndices: [],
    onlyDaihatsu: false,
    onlyKamisha: false,
    onlyExpanded: false,
    onlySlotExpanded: false,
    onlyBookmarked: false,
    onlyHasSub: false,
    onlyFinal: false,
    nationalityValue: null,
    sortKey: 'level',
  };
}

export function normalizeAreaValue(rawArea: number, maxArea: number): number {
  if (!Number.isFinite(rawArea) || rawArea <= 0 || !Number.isFinite(maxArea) || maxArea <= 0) {
    return 0;
  }
  const floored = Math.floor(rawArea);
  if (floored > Math.floor(maxArea)) return 0;
  return floored;
}

export function countActivePoolDetailFilters(filter: AreaPoolFilter): number {
  let count = 0;
  if (filter.onlyDaihatsu) count += 1;
  if (filter.onlyKamisha) count += 1;
  if (filter.onlyExpanded) count += 1;
  if (filter.onlySlotExpanded) count += 1;
  if (filter.onlyBookmarked) count += 1;
  if (filter.onlyHasSub) count += 1;
  if (filter.onlyFinal) count += 1;
  if (filter.nationalityValue !== null) count += 1;
  return count;
}

function matchesSearchKeyword(
  master: ShipMaster,
  keywordUpper: string,
  kanaKeyword: string,
  translateShipName?: (ship: ShipMaster) => string,
): boolean {
  if (!keywordUpper) return true;
  if (master.name.toUpperCase().includes(keywordUpper)) return true;
  if (master.yomi && (master.yomi.includes(keywordUpper) || master.yomi.includes(kanaKeyword))) {
    return true;
  }
  if (translateShipName && translateShipName(master).toUpperCase().includes(keywordUpper)) {
    return true;
  }
  return false;
}

function matchesNationality(master: ShipMaster, nationalityValue: number | null): boolean {
  if (nationalityValue === null) return true;
  if (nationalityValue === 0) {
    return !OTHER_NATIONALITY_TYPE2_SET.has(master.type2);
  }
  const type2Set = NATIONALITY_TYPE2_MAP.get(nationalityValue);
  if (!type2Set) return true;
  return type2Set.has(master.type2);
}

/**
 * 在籍艦娘一覧を札管理用の正規化モデル（同名艦残数・他札内訳付き）へ変換する
 */
export function buildAreaShipItems(params: BuildAreaShipItemsParams): AreaShipItem[] {
  const { allShips, stocks, maxArea, okDaihatsu, okKamisha, bookmarkedShipIds } = params;
  const masterById = new Map<number, ShipMaster>();
  for (let i = 0; i < allShips.length; i += 1) {
    masterById.set(allShips[i].id, allShips[i]);
  }

  const bookmarkSet = new Set<number>(bookmarkedShipIds ?? []);

  const summaryAccMap = new Map<
    number,
    { totalCount: number; freeCount: number; areaCounts: Map<number, number> }
  >();

  const pending: Array<{
    stockIndex: number;
    stock: ShipStock;
    master: ShipMaster;
    originalId: number;
    area: number;
  }> = [];

  for (let i = 0; i < stocks.length; i += 1) {
    const stock = stocks[i];
    const master = masterById.get(stock.id);
    if (!master) continue;

    const originalId = master.originalId || master.id;
    const area = normalizeAreaValue(stock.area, maxArea);

    let acc = summaryAccMap.get(originalId);
    if (!acc) {
      acc = { totalCount: 0, freeCount: 0, areaCounts: new Map<number, number>() };
      summaryAccMap.set(originalId, acc);
    }
    acc.totalCount += 1;
    if (area === 0) {
      acc.freeCount += 1;
    } else {
      acc.areaCounts.set(area, (acc.areaCounts.get(area) ?? 0) + 1);
    }

    pending.push({ stockIndex: i, stock, master, originalId, area });
  }

  const summaryMap = new Map<number, OriginalShipSummary>();
  summaryAccMap.forEach((acc, originalId) => {
    const assignedAreas = Array.from(acc.areaCounts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([area, count]) => ({ area, count }));
    summaryMap.set(originalId, {
      originalId,
      totalCount: acc.totalCount,
      freeCount: acc.freeCount,
      assignedAreas,
    });
  });

  const items: AreaShipItem[] = new Array(pending.length);
  for (let i = 0; i < pending.length; i += 1) {
    const entry = pending[i];
    const { stock, master, originalId, area } = entry;
    const impHP = stock.improvement?.hp ?? 0;
    const impASW = stock.improvement?.asw ?? 0;
    const impLuck = stock.improvement?.luck ?? 0;
    const baseHp = stock.level > 99 ? master.hp2 : master.hp;
    const baseAsw = Ship.getStatusFromLevel(stock.level, master.maxAsw, master.minAsw);
    const slots = Ship.getSlots(stock.slots, master);
    const expandedSlotTotal = Ship.getExpandedSlotTotal(slots, master);
    const spEffectItemId = stock.spEffectItems?.length
      ? (stock.spEffectItems.some((v) => v.kind === 1) ? 1 : 2)
      : 0;
    const summary = summaryMap.get(originalId)!;

    items[i] = {
      stockIndex: entry.stockIndex,
      uniqueId: stock.uniqueId,
      master,
      originalId,
      area,
      level: stock.level,
      hp: baseHp + impHP,
      luck: master.luck + impLuck,
      asw: baseAsw + impASW,
      impHP,
      impASW,
      impLuck,
      expand: Boolean(stock.releaseExpand),
      slots,
      expandedSlotTotal,
      spEffectItemId,
      canDaihatsu: okDaihatsu ? okDaihatsu.has(master.id) : false,
      canKamisha: okKamisha ? okKamisha.has(master.id) : false,
      isBookmarked: bookmarkSet.has(originalId) || bookmarkSet.has(master.id),
      summary,
    };
  }

  return items;
}

/**
 * 左ペイン（艦娘プール）向けの絞り込み・ソートを実行する
 */
export function filterAndSortPoolShips(
  items: readonly AreaShipItem[],
  filter: AreaPoolFilter,
  translateShipName?: (ship: ShipMaster) => string,
): AreaShipItem[] {
  const keywordUpper = filter.searchWord.trim().toUpperCase();
  const kanaKeyword = keywordUpper ? toKatakana(keywordUpper) : '';

  let allowedTypes: Set<number> | null = null;
  if (filter.selectedTypeIndices.length > 0) {
    allowedTypes = new Set<number>();
    for (let i = 0; i < filter.selectedTypeIndices.length; i += 1) {
      const idx = filter.selectedTypeIndices[i];
      const def = Const.SHIP_TYPES_ALT[idx];
      if (!def) continue;
      for (let j = 0; j < def.types.length; j += 1) {
        allowedTypes.add(def.types[j]);
      }
    }
  }

  const filtered: AreaShipItem[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (filter.scope === 'unassigned' && item.area !== 0) continue;
    if (filter.scope === 'assigned' && item.area === 0) continue;
    if (allowedTypes && !allowedTypes.has(item.master.type)) continue;
    if (filter.onlyDaihatsu && !item.canDaihatsu) continue;
    if (filter.onlyKamisha && !item.canKamisha) continue;
    if (filter.onlyExpanded && !item.expand) continue;
    if (filter.onlySlotExpanded && item.expandedSlotTotal <= 0) continue;
    if (filter.onlyBookmarked && !item.isBookmarked) continue;
    if (filter.onlyHasSub && item.summary.totalCount < 2) continue;
    if (filter.onlyFinal && !item.master.isFinal) continue;
    if (!matchesNationality(item.master, filter.nationalityValue)) continue;
    if (!matchesSearchKeyword(item.master, keywordUpper, kanaKeyword, translateShipName)) continue;

    filtered.push(item);
  }

  filtered.sort((a, b) => {
    switch (filter.sortKey) {
      case 'type': {
        const orderA = SHIP_TYPE_ORDER_MAP.get(a.master.type) ?? 999;
        const orderB = SHIP_TYPE_ORDER_MAP.get(b.master.type) ?? 999;
        if (orderA !== orderB) return orderA - orderB;
        if (a.level !== b.level) return b.level - a.level;
        return a.master.sort - b.master.sort || a.uniqueId - b.uniqueId;
      }
      case 'luck':
        if (a.luck !== b.luck) return b.luck - a.luck;
        if (a.level !== b.level) return b.level - a.level;
        return a.master.sort - b.master.sort || a.uniqueId - b.uniqueId;
      case 'name': {
        const nameA = translateShipName ? translateShipName(a.master) : a.master.yomi || a.master.name;
        const nameB = translateShipName ? translateShipName(b.master) : b.master.yomi || b.master.name;
        const cmp = nameA.localeCompare(nameB, 'ja');
        if (cmp !== 0) return cmp;
        if (a.level !== b.level) return b.level - a.level;
        return a.uniqueId - b.uniqueId;
      }
      case 'level':
      default:
        if (a.level !== b.level) return b.level - a.level;
        return a.master.sort - b.master.sort || a.uniqueId - b.uniqueId;
    }
  });

  return filtered;
}

/**
 * 右ペイン（札ボード）向けの札別・艦種別グルーピングと艦種集計を構築する
 */
export function buildAreaBoardGroups(
  items: readonly AreaShipItem[],
  maxArea: number,
  searchWord = '',
  translateShipName?: (ship: ShipMaster) => string,
): AreaBoardGroup[] {
  const safeMax = Math.max(0, Math.floor(maxArea));
  const groups: AreaBoardGroup[] = [];
  for (let area = 1; area <= safeMax; area += 1) {
    groups.push({
      area,
      totalCount: 0,
      headers: Const.SHIP_TYPES_ALT.map((t) => ({
        text: t.text,
        types: t.types,
        ships: [],
      })),
      typeSummary: [],
    });
  }

  const keywordUpper = searchWord.trim().toUpperCase();
  const kanaKeyword = keywordUpper ? toKatakana(keywordUpper) : '';

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item.area <= 0 || item.area > safeMax) continue;
    if (!matchesSearchKeyword(item.master, keywordUpper, kanaKeyword, translateShipName)) continue;

    const group = groups[item.area - 1];
    const typeGroupIndex = SHIP_TYPE_ORDER_MAP.get(item.master.type);
    if (typeGroupIndex === undefined) continue;
    const header = group.headers[typeGroupIndex];
    if (!header) continue;
    header.ships.push(item);
  }

  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    const nonEmpty: AreaShipTypeGroup[] = [];
    const summary: AreaTypeSummaryItem[] = [];
    let total = 0;

    for (let j = 0; j < group.headers.length; j += 1) {
      const header = group.headers[j];
      if (!header.ships.length) continue;
      header.ships.sort((a, b) => {
        if (a.level !== b.level) return b.level - a.level;
        return a.master.sort - b.master.sort || a.uniqueId - b.uniqueId;
      });
      nonEmpty.push(header);
      summary.push({ text: header.text, count: header.ships.length });
      total += header.ships.length;
    }

    group.headers = nonEmpty;
    group.typeSummary = summary;
    group.totalCount = total;
  }

  return groups;
}

function cloneStockWithArea(stock: ShipStock, area: number): ShipStock {
  return {
    ...stock,
    area,
    improvement: { ...stock.improvement },
    slots: Array.isArray(stock.slots) ? stock.slots.slice() : [],
    spEffectItems: Array.isArray(stock.spEffectItems)
      ? stock.spEffectItems.map((item) => ({ ...item }))
      : [],
  };
}

function sanitizeAreaInput(area: number, maxArea?: number): number {
  if (maxArea !== undefined) {
    return normalizeAreaValue(area, maxArea);
  }
  if (!Number.isFinite(area) || area <= 0) return 0;
  return Math.floor(area);
}

/**
 * 指定した stockIndex 群の札を一括更新する（元配列は破壊しない）
 */
export function applyAreaUpdates(
  stocks: readonly ShipStock[],
  updates: ReadonlyArray<{ stockIndex: number; area: number }>,
  maxArea?: number,
): { nextStocks: ShipStock[]; changed: boolean; changedCount: number } {
  let nextStocks: ShipStock[] | null = null;
  let changedCount = 0;

  for (let i = 0; i < updates.length; i += 1) {
    const { stockIndex, area } = updates[i];
    if (stockIndex < 0 || stockIndex >= stocks.length) continue;
    const normalizedArea = sanitizeAreaInput(area, maxArea);
    const current = nextStocks ? nextStocks[stockIndex] : stocks[stockIndex];
    if (current.area === normalizedArea) continue;
    if (!nextStocks) {
      nextStocks = stocks.slice();
    }
    nextStocks[stockIndex] = cloneStockWithArea(current, normalizedArea);
    changedCount += 1;
  }

  return {
    nextStocks: nextStocks ?? (stocks as ShipStock[]),
    changed: changedCount > 0,
    changedCount,
  };
}

/**
 * Undo / Redo 用：各艦娘の area スナップショットを復元する（元配列は破壊しない）
 */
export function applyAreaSnapshot(
  stocks: readonly ShipStock[],
  areas: readonly number[],
  maxArea?: number,
): { nextStocks: ShipStock[]; changed: boolean } {
  if (stocks.length !== areas.length) {
    return { nextStocks: stocks as ShipStock[], changed: false };
  }
  let nextStocks: ShipStock[] | null = null;
  for (let i = 0; i < stocks.length; i += 1) {
    const targetArea = sanitizeAreaInput(areas[i] ?? 0, maxArea);
    if (stocks[i].area === targetArea) continue;
    if (!nextStocks) {
      nextStocks = stocks.slice();
    }
    nextStocks[i] = cloneStockWithArea(stocks[i], targetArea);
  }
  return {
    nextStocks: nextStocks ?? (stocks as ShipStock[]),
    changed: nextStocks !== null,
  };
}

/**
 * 在籍艦娘リストの構造変化（外部からの再取込等）を検知するフィンガープリント。
 * Undo / Redo は並び順で札を復元するため、別の艦へ適用しないよう全艦を対象にする。
 */
export function buildStockFingerprint(stocks: readonly ShipStock[]): string {
  return `${stocks.length}:${stocks.map((s) => `${s.uniqueId}-${s.id}`).join(',')}`;
}

/**
 * 在籍艦娘リストのお札値シグネチャ（外部からの札のみ変更を検知するため）
 */
export function buildStockAreaSignature(stocks: readonly ShipStock[]): string {
  return stocks.map((s) => s.area).join(',');
}

export interface ParseDeckFleetsParams {
  managerString: string;
  activeCalcManager?: CalcManager;
  shipMasters: readonly ShipMaster[];
  stocks: readonly ShipStock[];
  targetArea: number;
  maxArea: number;
}

interface RawSavedFleetShip {
  i?: unknown;
  un?: unknown;
  lv?: unknown;
  ar?: unknown;
}

interface RawSavedFleet {
  ships?: RawSavedFleetShip[];
}

interface RawManagerJson {
  fleetInfo?: {
    fleetType?: unknown;
    fleets?: RawSavedFleet[];
  };
}

/**
 * 保存済み編成または編集中 CalcManager から艦隊ごとの在籍照合・札整合チェック結果を生成する
 */
export function parseDeckFleetsForAreaCheck(params: ParseDeckFleetsParams): DeckFleetPreview[] {
  const { managerString, activeCalcManager, shipMasters, stocks, targetArea, maxArea } = params;
  const masterById = new Map<number, ShipMaster>();
  for (let i = 0; i < shipMasters.length; i += 1) {
    masterById.set(shipMasters[i].id, shipMasters[i]);
  }

  const mutableStocks = stocks as ShipStock[];
  const mutableMasters = shipMasters as ShipMaster[];

  const evaluateShip = (master: ShipMaster, uniqueId: number, level: number): DeckShipCheckRow => {
    const tempShip = new Ship({ master, uniqueId, level });
    const stockIndex = findMatchedShipStockIndex(tempShip, mutableStocks, mutableMasters);
    if (stockIndex < 0) {
      return {
        master,
        uniqueId,
        level,
        stockIndex: -1,
        currentArea: 0,
        status: 'unmatched',
      };
    }
    const currentArea = normalizeAreaValue(stocks[stockIndex].area, maxArea);
    let status: DeckShipAreaStatus;
    if (targetArea > 0 && currentArea === targetArea) {
      status = 'matched';
    } else if (currentArea <= 0) {
      status = 'unassigned';
    } else {
      status = 'conflict';
    }
    return {
      master,
      uniqueId,
      level,
      stockIndex,
      currentArea,
      status,
    };
  };

  const buildDistribution = (rows: readonly DeckShipCheckRow[]): { area: number; count: number }[] => {
    const counts = new Map<number, number>();
    const seen = new Set<number>();
    for (let i = 0; i < rows.length; i += 1) {
      const idx = rows[i].stockIndex;
      if (idx < 0 || seen.has(idx)) continue;
      seen.add(idx);
      const a = rows[i].currentArea;
      counts.set(a, (counts.get(a) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([area, count]) => ({ area, count }));
  };

  const previews: DeckFleetPreview[] = [];

  if (activeCalcManager?.fleetInfo?.fleets) {
    const fleets = activeCalcManager.fleetInfo.fleets;
    const fleetType = activeCalcManager.fleetInfo.fleetType ?? 0;
    const hasBothCombined =
      fleetType > 0
      && fleets.length >= 2
      && fleets[0].ships.some((s) => !s.isEmpty && !s.isTray && s.data.id > 0)
      && fleets[1].ships.some((s) => !s.isEmpty && !s.isTray && s.data.id > 0);

    for (let i = 0; i < fleets.length; i += 1) {
      const rows: DeckShipCheckRow[] = [];
      const ships = fleets[i].ships;
      for (let j = 0; j < ships.length; j += 1) {
        const ship = ships[j];
        if (ship.isEmpty || ship.isTray || !ship.data.id) continue;
        const master = masterById.get(ship.data.id) ?? ship.data;
        rows.push(evaluateShip(master, ship.uniqueId || 0, ship.level || 1));
      }
      if (!rows.length) continue;
      previews.push({
        fleetIndex: i,
        isCombined: hasBothCombined && (i === 0 || i === 1),
        ships: rows,
        areaDistribution: buildDistribution(rows),
      });
    }
    return previews;
  }

  if (!managerString) return [];

  let parsed: RawManagerJson;
  try {
    parsed = JSON.parse(managerString) as RawManagerJson;
  } catch {
    return [];
  }

  const rawFleets = parsed?.fleetInfo?.fleets;
  if (!Array.isArray(rawFleets)) return [];

  const fleetType = Number(parsed?.fleetInfo?.fleetType ?? 0);
  const nonEmptyFirst = Array.isArray(rawFleets[0]?.ships)
    && rawFleets[0].ships.some((s) => Number(s?.i ?? 0) > 0);
  const nonEmptySecond = Array.isArray(rawFleets[1]?.ships)
    && rawFleets[1].ships.some((s) => Number(s?.i ?? 0) > 0);
  const hasBothCombined = fleetType > 0 && nonEmptyFirst && nonEmptySecond;

  for (let i = 0; i < rawFleets.length; i += 1) {
    const rawShips = rawFleets[i]?.ships;
    if (!Array.isArray(rawShips)) continue;
    const rows: DeckShipCheckRow[] = [];
    for (let j = 0; j < rawShips.length; j += 1) {
      const s = rawShips[j];
      const masterId = Number(s?.i ?? 0);
      if (!Number.isFinite(masterId) || masterId <= 0) continue;
      const master = masterById.get(masterId);
      if (!master) continue;
      const uniqueId = Number(s?.un ?? 0);
      const level = Number(s?.lv ?? 1);
      rows.push(
        evaluateShip(
          master,
          Number.isFinite(uniqueId) ? uniqueId : 0,
          Number.isFinite(level) && level > 0 ? level : 1,
        ),
      );
    }
    if (!rows.length) continue;
    previews.push({
      fleetIndex: i,
      isCombined: hasBothCombined && (i === 0 || i === 1),
      ships: rows,
      areaDistribution: buildDistribution(rows),
    });
  }

  return previews;
}

/**
 * 札管理データをプレーンテキスト形式で整形する
 */
export function formatAreaTagsAsText(
  groups: readonly AreaBoardGroup[],
  memoMap: ReadonlyMap<number, AreaTagMemo>,
  options: AreaExportOptions,
  formatShipNameFn: (ship: ShipMaster) => string,
  translateTypeFn: (typeKey: string) => string,
  labels: AreaExportLabels,
): string {
  const sections: string[] = [];
  for (let i = 0; i < groups.length; i += 1) {
    const g = groups[i];
    if (!options.includeEmptyAreas && g.totalCount === 0) continue;
    const memo = memoMap.get(g.area);
    const title = memo?.name
      ? `${labels.areaPrefix}${g.area}: ${memo.name}`
      : `${labels.areaPrefix}${g.area}`;
    const lines: string[] = [`■ ${title} (${g.totalCount}${labels.shipCountUnit})`];
    if (options.includeMemos && memo?.memo) {
      lines.push(`  ${memo.memo}`);
    }
    if (g.totalCount === 0) {
      lines.push(`  ${labels.emptyText}`);
    } else {
      for (let j = 0; j < g.headers.length; j += 1) {
        const header = g.headers[j];
        const shipList = header.ships
          .map((s) => `${formatShipNameFn(s.master)}(Lv${s.level})`)
          .join(', ');
        lines.push(`  [${translateTypeFn(header.text)}] ${shipList}`);
      }
    }
    sections.push(lines.join('\n'));
  }
  return sections.join('\n\n');
}

/**
 * 札管理データを Markdown 形式で整形する
 */
export function formatAreaTagsAsMarkdown(
  groups: readonly AreaBoardGroup[],
  memoMap: ReadonlyMap<number, AreaTagMemo>,
  options: AreaExportOptions,
  formatShipNameFn: (ship: ShipMaster) => string,
  translateTypeFn: (typeKey: string) => string,
  labels: AreaExportLabels,
): string {
  const sections: string[] = [];
  for (let i = 0; i < groups.length; i += 1) {
    const g = groups[i];
    if (!options.includeEmptyAreas && g.totalCount === 0) continue;
    const memo = memoMap.get(g.area);
    const title = memo?.name
      ? `${labels.areaPrefix}${g.area}: ${memo.name}`
      : `${labels.areaPrefix}${g.area}`;
    const lines: string[] = [`### ${title} (${g.totalCount}${labels.shipCountUnit})`];
    if (options.includeMemos && memo?.memo) {
      lines.push(`> ${memo.memo.replace(/\r?\n/g, '\n> ')}`);
    }
    if (g.totalCount === 0) {
      lines.push(`- ${labels.emptyText}`);
    } else {
      for (let j = 0; j < g.headers.length; j += 1) {
        const header = g.headers[j];
        const shipList = header.ships
          .map((s) => `${formatShipNameFn(s.master)} (Lv${s.level})`)
          .join(', ');
        lines.push(`- **${translateTypeFn(header.text)}**: ${shipList}`);
      }
    }
    sections.push(lines.join('\n'));
  }
  return sections.join('\n\n');
}
