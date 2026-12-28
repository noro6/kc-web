import { getCandidateAntiAirCutInIds } from '@/classes/aerialCombat/antiAirCutInRules';
import type Airbase from '@/classes/airbase/airbase';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item from '@/classes/item/item';
import ItemMaster from '@/classes/item/itemMaster';
import ItemPreset, { type ItemPresetScope, type PresetItem } from '@/classes/item/itemPreset';
import type ItemStock from '@/classes/item/itemStock';

export type PresetExpandMode = 'exact' | 'stock_best';
export type PresetSlotStatus = 'ok' | 'empty' | 'invalid' | 'overflow' | 'lack';
export type PresetCompatibilityLevel = 'full' | 'partial' | 'incompatible';

export type StockPool = Map<number, number[]>;

export interface EvaluatedPresetSlot {
  index: number;
  isExpand: boolean;
  /** 登録された元装備マスタ（未登録/空なら undefined） */
  master: ItemMaster | null;
  /** 登録された元改修値 */
  originalRemodel: number;
  /** 展開時に実際に使う改修値（stock_best モードでは空き在庫の最高改修） */
  resolvedRemodel: number;
  /** 改修値が登録値から自動調整されたか */
  remodelChanged: boolean;
  /** 登録時の改修値とは異なる改修値なら在庫があるか */
  anyRemodelAvailable: boolean;
  status: PresetSlotStatus;
}

export interface EvaluatedPreset {
  preset: ItemPreset;
  scope: ItemPresetScope;
  compatibilityLevel: PresetCompatibilityLevel;
  slots: EvaluatedPresetSlot[];
  exSlot: EvaluatedPresetSlot | null;
  hasLack: boolean;
  hasInvalid: boolean;
  hasOverflow: boolean;
  nonEmptyCount: number;
  equippableCount: number;
  /** 通常展開用プリセット（stock_best 時は在庫なしを assumedId 化） */
  resolvedPreset: ItemPreset;
  /** 在庫無視展開用プリセット（在庫不足も登録値のまま展開） */
  forceResolvedPreset: ItemPreset;
}

export interface AACIPresetSlotView {
  data: ItemMaster;
  remodel: number;
  isLack: boolean;
}

export interface AACIPresetItem {
  key: string;
  preset: ItemPreset;
  cutInId: number;
  name: string;
  fixedShootdown: number;
  rateBonus: number;
  triggerRate: number;
  isLack: boolean;
  isGeneric: boolean;
  slots: AACIPresetSlotView[];
  exSlot: AACIPresetSlotView | null;
}

export interface BuiltAACIPresets {
  unique: AACIPresetItem[];
  generic: AACIPresetItem[];
}

export const GENERIC_AACI_IDS = new Set([4, 5, 6, 7, 8, 9, 12, 13]);

const AB_PLANE_TYPE_SET = new Set(Const.AB_PLANE_TYPES);

/** 装備ID → ItemMaster の高速参照マップを作成 */
export function buildItemMasterMap(items: readonly ItemMaster[]): Map<number, ItemMaster> {
  const map = new Map<number, ItemMaster>();
  for (let i = 0; i < items.length; i += 1) {
    map.set(items[i].id, items[i]);
  }
  return map;
}

/** プリセットの用途（艦娘用 / 基地用）を判定。明示設定を優先し、未設定なら中身から自動推測 */
export function inferItemPresetScope(
  preset: ItemPreset,
  masterMap: Map<number, ItemMaster>,
): ItemPresetScope {
  if (preset.scope === 'ship' || preset.scope === 'airbase') {
    return preset.scope;
  }
  if (preset.exItem && preset.exItem.id > 0) {
    return 'ship';
  }
  for (let i = 0; i < preset.items.length; i += 1) {
    const id = preset.items[i].id;
    if (id <= 0) continue;
    const master = masterMap.get(id);
    if (master && AB_PLANE_TYPE_SET.has(master.apiTypeId)) {
      return 'airbase';
    }
  }
  return 'ship';
}

/** 全プリセットをディープコピーしつつ ID を 1..N 連番へ正規化 */
export function normalizePresetIds(presets: readonly ItemPreset[]): ItemPreset[] {
  return presets.map((p, idx) => {
    const copy = new ItemPreset();
    copy.id = idx + 1;
    copy.name = p.name;
    copy.items = p.items.map((it) => {
      const slot: PresetItem = { id: it.id, remodel: it.remodel };
      if (it.assumedId) slot.assumedId = it.assumedId;
      return slot;
    });
    copy.exItem = { id: p.exItem.id, remodel: p.exItem.remodel };
    if (p.exItem.assumedId) copy.exItem.assumedId = p.exItem.assumedId;
    if (p.scope === 'ship' || p.scope === 'airbase') copy.scope = p.scope;
    if (p.pinned) copy.pinned = true;
    if (p.memo) copy.memo = p.memo;
    return copy;
  });
}

/** スコープ絞り込み中でも他スコープを壊さず、可視グループ内の順序のみ入れ替えて再採番 */
export function reorderPresetsInVisibleGroup(
  allPresets: readonly ItemPreset[],
  visibleIds: readonly number[],
  fromIdx: number,
  toIdx: number,
): ItemPreset[] {
  if (
    fromIdx === toIdx
    || fromIdx < 0
    || toIdx < 0
    || fromIdx >= visibleIds.length
    || toIdx >= visibleIds.length
  ) {
    return normalizePresetIds(allPresets);
  }

  const reorderedVisibleIds = visibleIds.slice();
  const [movedId] = reorderedVisibleIds.splice(fromIdx, 1);
  reorderedVisibleIds.splice(toIdx, 0, movedId);

  const byId = new Map<number, ItemPreset>();
  for (let i = 0; i < allPresets.length; i += 1) {
    byId.set(allPresets[i].id, allPresets[i]);
  }

  const visibleSet = new Set(visibleIds);
  let cursor = 0;
  const nextList = allPresets.map((preset) => {
    if (!visibleSet.has(preset.id)) {
      return preset;
    }
    const nextId = reorderedVisibleIds[cursor];
    cursor += 1;
    return byId.get(nextId) ?? preset;
  });

  return normalizePresetIds(nextList);
}

/**
 * 展開対象自身が使用中の装備一覧（在庫プールへ戻す分）
 * 計算対象外の艦は使用中装備に数えられていないため、戻すと実在庫より増えてしまう
 */
export function collectTargetUsedItems(target: Ship | Airbase | null): Item[] {
  if (!target) return [];
  if (target instanceof Ship) {
    if (!target.isActive) return [];
    return target.items.concat(target.exItem).filter((it) => it.data.id > 0);
  }
  return target.items.filter((it) => it.data.id > 0);
}

/** 残在庫プールを構築（使用中装備を減算し、展開対象自身の現在装備は除外） */
export function buildAvailableStockPool(
  itemStock: readonly ItemStock[],
  usedItems: readonly Item[],
  excludeTargetItems: readonly Item[],
): { hasStock: boolean; pool: StockPool } {
  const pool: StockPool = new Map();
  let hasStock = false;

  for (let i = 0; i < itemStock.length; i += 1) {
    const stock = itemStock[i];
    if (!stock || stock.id <= 0 || !Array.isArray(stock.num)) continue;
    const buckets = new Array<number>(11).fill(0);
    for (let r = 0; r <= 10; r += 1) {
      const count = Math.max(0, Number(stock.num[r]) || 0);
      buckets[r] = count;
      if (count > 0) hasStock = true;
    }
    const prev = pool.get(stock.id);
    if (prev) {
      for (let r = 0; r <= 10; r += 1) {
        prev[r] += buckets[r];
      }
    } else {
      pool.set(stock.id, buckets);
    }
  }

  if (!hasStock) {
    return { hasStock: false, pool };
  }

  for (let i = 0; i < usedItems.length; i += 1) {
    const it = usedItems[i];
    if (!it || it.data.id <= 0) continue;
    const buckets = pool.get(it.data.id);
    if (!buckets) continue;
    const r = Math.min(10, Math.max(0, Number(it.remodel) || 0));
    buckets[r] -= 1;
  }

  for (let i = 0; i < excludeTargetItems.length; i += 1) {
    const it = excludeTargetItems[i];
    if (!it || it.data.id <= 0) continue;
    const buckets = pool.get(it.data.id);
    if (!buckets) continue;
    const r = Math.min(10, Math.max(0, Number(it.remodel) || 0));
    buckets[r] += 1;
  }

  pool.forEach((buckets) => {
    for (let r = 0; r <= 10; r += 1) {
      if (buckets[r] < 0) buckets[r] = 0;
    }
  });

  return { hasStock: true, pool };
}

/** 在庫プールを高速クローン */
export function cloneStockPool(pool: StockPool): StockPool {
  const next: StockPool = new Map();
  pool.forEach((buckets, id) => {
    next.set(id, buckets.slice());
  });
  return next;
}

/** 在庫プールから 1 個消費を試行 */
export function consumeFromStockPool(
  pool: StockPool,
  itemId: number,
  preferredRemodel: number,
  mode: PresetExpandMode,
): { available: boolean; remodel: number; anyRemodelAvailable: boolean } {
  const clampedPreferred = Math.min(10, Math.max(0, Number(preferredRemodel) || 0));
  const buckets = pool.get(itemId);
  if (!buckets) {
    return { available: false, remodel: clampedPreferred, anyRemodelAvailable: false };
  }

  if (mode === 'exact') {
    if (buckets[clampedPreferred] > 0) {
      buckets[clampedPreferred] -= 1;
      return { available: true, remodel: clampedPreferred, anyRemodelAvailable: true };
    }
    const anyRemodelAvailable = buckets.some((n) => n > 0);
    return { available: false, remodel: clampedPreferred, anyRemodelAvailable };
  }

  // stock_best: 空き在庫の中から最高改修値を優先して消費
  for (let r = 10; r >= 0; r -= 1) {
    if (buckets[r] > 0) {
      buckets[r] -= 1;
      return { available: true, remodel: r, anyRemodelAvailable: true };
    }
  }
  return { available: false, remodel: clampedPreferred, anyRemodelAvailable: false };
}

function isAirbaseInstance(target: Ship | Airbase | null): target is Airbase {
  return Boolean(target && !(target instanceof Ship));
}

/** プリセットを対象艦/対象基地と照合し、互換性・残在庫・展開用プリセットを評価 */
export function evaluatePresetForTarget(params: {
  preset: ItemPreset;
  target: Ship | Airbase | null;
  masterMap: Map<number, ItemMaster>;
  stockPool: StockPool | null;
  hasStock: boolean;
  expandMode: PresetExpandMode;
}): EvaluatedPreset {
  const { preset, target, masterMap, stockPool, hasStock, expandMode } = params;
  const scope = inferItemPresetScope(preset, masterMap);
  const localPool = hasStock && stockPool ? cloneStockPool(stockPool) : null;

  const isShip = target instanceof Ship;
  const isAirbase = isAirbaseInstance(target);
  const slotCapacity = isShip
    ? target.data.slotCount
    : isAirbase
      ? target.items.length
      : Number.POSITIVE_INFINITY;

  const slots: EvaluatedPresetSlot[] = [];
  const resolvedItems: PresetItem[] = [];
  const forceItems: PresetItem[] = [];
  let hasLack = false;
  let hasInvalid = false;
  let hasOverflow = false;
  let nonEmptyCount = 0;
  let equippableCount = 0;

  for (let i = 0; i < preset.items.length; i += 1) {
    const raw = preset.items[i];
    const master = raw.id > 0 ? masterMap.get(raw.id) ?? null : null;
    const origRemodel = Math.min(10, Math.max(0, Number(raw.remodel) || 0));

    if (!master) {
      slots.push({
        index: i,
        isExpand: false,
        master: null,
        originalRemodel: origRemodel,
        resolvedRemodel: origRemodel,
        remodelChanged: false,
        anyRemodelAvailable: false,
        status: 'empty',
      });
      resolvedItems.push({ id: 0, remodel: 0 });
      forceItems.push({ id: 0, remodel: 0 });
      continue;
    }

    nonEmptyCount += 1;

    if (i >= slotCapacity) {
      hasOverflow = true;
      slots.push({
        index: i,
        isExpand: false,
        master,
        originalRemodel: origRemodel,
        resolvedRemodel: origRemodel,
        remodelChanged: false,
        anyRemodelAvailable: false,
        status: 'overflow',
      });
      resolvedItems.push({ id: 0, remodel: 0 });
      forceItems.push({ id: 0, remodel: 0 });
      continue;
    }

    let valid = true;
    if (isShip && target.data.id > 0) {
      valid = ShipValidation.isValidItem(target.data, master, i, origRemodel);
    } else if (isAirbase) {
      valid = master.isPlane;
    }

    let status: PresetSlotStatus = valid ? 'ok' : 'invalid';
    let resolvedRemodel = origRemodel;
    let anyRemodelAvailable = false;

    if (!valid) {
      hasInvalid = true;
    } else if (localPool) {
      const consumed = consumeFromStockPool(localPool, master.id, origRemodel, expandMode);
      resolvedRemodel = consumed.remodel;
      anyRemodelAvailable = consumed.anyRemodelAvailable;
      // stock_best 時は変更後改修値での装備可否も再確認
      if (
        consumed.available
        && isShip
        && target.data.id > 0
        && !ShipValidation.isValidItem(target.data, master, i, resolvedRemodel)
      ) {
        status = 'invalid';
        hasInvalid = true;
      } else if (!consumed.available) {
        status = 'lack';
        hasLack = true;
      }
    }

    if (valid && status !== 'invalid') {
      equippableCount += 1;
    }

    slots.push({
      index: i,
      isExpand: false,
      master,
      originalRemodel: origRemodel,
      resolvedRemodel,
      remodelChanged: status === 'ok' && resolvedRemodel !== origRemodel,
      anyRemodelAvailable,
      status,
    });

    if (expandMode === 'stock_best') {
      if (status === 'lack') {
        resolvedItems.push({ id: 0, remodel: 0, assumedId: master.id });
        forceItems.push({ id: master.id, remodel: origRemodel });
      } else {
        resolvedItems.push({ id: master.id, remodel: resolvedRemodel });
        forceItems.push({ id: master.id, remodel: resolvedRemodel });
      }
    } else {
      resolvedItems.push({ id: master.id, remodel: origRemodel });
      forceItems.push({ id: master.id, remodel: origRemodel });
    }
  }

  // 補強増設評価（基地時は無視）
  let exSlot: EvaluatedPresetSlot | null = null;
  let resolvedEx: PresetItem = { id: 0, remodel: 0 };
  let forceEx: PresetItem = { id: 0, remodel: 0 };
  const rawEx = preset.exItem;
  const exMaster = !isAirbase && rawEx && rawEx.id > 0 ? masterMap.get(rawEx.id) ?? null : null;

  if (exMaster) {
    const origRemodel = Math.min(10, Math.max(0, Number(rawEx.remodel) || 0));
    nonEmptyCount += 1;
    let valid = true;
    if (isShip && target.data.id > 0) {
      valid = ShipValidation.isValidItem(target.data, exMaster, Const.EXPAND_SLOT_INDEX, origRemodel);
    }

    let status: PresetSlotStatus = valid ? 'ok' : 'invalid';
    let resolvedRemodel = origRemodel;
    let anyRemodelAvailable = false;

    if (!valid) {
      hasInvalid = true;
    } else if (localPool) {
      const consumed = consumeFromStockPool(localPool, exMaster.id, origRemodel, expandMode);
      resolvedRemodel = consumed.remodel;
      anyRemodelAvailable = consumed.anyRemodelAvailable;
      if (
        consumed.available
        && isShip
        && target.data.id > 0
        && !ShipValidation.isValidItem(target.data, exMaster, Const.EXPAND_SLOT_INDEX, resolvedRemodel)
      ) {
        status = 'invalid';
        hasInvalid = true;
      } else if (!consumed.available) {
        status = 'lack';
        hasLack = true;
      }
    }

    if (valid && status !== 'invalid') {
      equippableCount += 1;
    }

    exSlot = {
      index: Const.EXPAND_SLOT_INDEX,
      isExpand: true,
      master: exMaster,
      originalRemodel: origRemodel,
      resolvedRemodel,
      remodelChanged: status === 'ok' && resolvedRemodel !== origRemodel,
      anyRemodelAvailable,
      status,
    };

    if (expandMode === 'stock_best') {
      if (status === 'lack') {
        resolvedEx = { id: 0, remodel: 0, assumedId: exMaster.id };
        forceEx = { id: exMaster.id, remodel: origRemodel };
      } else {
        resolvedEx = { id: exMaster.id, remodel: resolvedRemodel };
        forceEx = { id: exMaster.id, remodel: resolvedRemodel };
      }
    } else {
      resolvedEx = { id: exMaster.id, remodel: origRemodel };
      forceEx = { id: exMaster.id, remodel: origRemodel };
    }
  }

  let compatibilityLevel: PresetCompatibilityLevel = 'full';
  if (nonEmptyCount === 0 || equippableCount === 0) {
    compatibilityLevel = 'incompatible';
  } else if (hasInvalid || hasOverflow) {
    compatibilityLevel = 'partial';
  }

  const resolvedPreset = new ItemPreset();
  resolvedPreset.id = preset.id;
  resolvedPreset.name = preset.name;
  resolvedPreset.items = resolvedItems;
  resolvedPreset.exItem = resolvedEx;
  resolvedPreset.isLack = hasLack;
  resolvedPreset.scope = scope;

  const forceResolvedPreset = new ItemPreset();
  forceResolvedPreset.id = preset.id;
  forceResolvedPreset.name = preset.name;
  forceResolvedPreset.items = forceItems;
  forceResolvedPreset.exItem = forceEx;
  forceResolvedPreset.isLack = false;
  forceResolvedPreset.scope = scope;

  return {
    preset,
    scope,
    compatibilityLevel,
    slots,
    exSlot,
    hasLack,
    hasInvalid,
    hasOverflow,
    nonEmptyCount,
    equippableCount,
    resolvedPreset,
    forceResolvedPreset,
  };
}

/** 装備プリセットを基地航空隊へ展開 */
export function expandItemPresetToAirbase(
  airbase: Airbase,
  preset: ItemPreset,
  allItems: readonly ItemMaster[],
  initialLevels: { id: number; level: number }[],
  isDefense = false,
  lastBattle = 0,
  isForce = false,
): Airbase {
  const masterMap = buildItemMasterMap(allItems);
  const items = preset.items.map((slot) => {
    const master = slot.id > 0 ? masterMap.get(slot.id) : undefined;
    if (master) {
      return new Item({ master, remodel: slot.remodel });
    }
    if (isForce && slot.assumedId) {
      const assumed = masterMap.get(slot.assumedId);
      if (assumed) {
        return new Item({ master: assumed });
      }
    }
    return new Item();
  });
  return airbase.expandPreset(items, initialLevels, isDefense, lastBattle);
}

// --- AACI 宣言的レシピ ---

interface AACIRequirement {
  /** 優先装備IDリスト（先頭に近いIDを優先、複数指定時は最初にヒットしたもの） */
  ids?: readonly number[];
  /** アイコン種別 (16: 高角砲, 11: 電探) */
  iconTypeId?: number;
  /** カテゴリ種別 (3: 大口径主砲, 18: 対空強化弾, 21: 対空機銃, 36: 高射装置) */
  apiTypeId?: number;
  minAA?: number;
  maxAA?: number;
  isSpecial?: boolean;
  /** 特殊高角砲/特殊機銃以外を要求 */
  notSpecial?: boolean;
}

const REQ_ANY_KOKAKU: AACIRequirement = { iconTypeId: 16 };
const REQ_NORMAL_KOKAKU: AACIRequirement = { iconTypeId: 16, notSpecial: true };
const REQ_SPECIAL_KOKAKU: AACIRequirement = { iconTypeId: 16, isSpecial: true };
const REQ_KOKAKU_AA9: AACIRequirement = { iconTypeId: 16, minAA: 9 };
const REQ_ANY_KIJU: AACIRequirement = { apiTypeId: 21 };
const REQ_NORMAL_KIJU: AACIRequirement = { apiTypeId: 21, notSpecial: true };
const REQ_SPECIAL_KIJU: AACIRequirement = { apiTypeId: 21, isSpecial: true };
const REQ_KIJU_AA3: AACIRequirement = { apiTypeId: 21, minAA: 3 };
const REQ_KIJU_AA4: AACIRequirement = { apiTypeId: 21, minAA: 4 };
const REQ_KIJU_AA5: AACIRequirement = { apiTypeId: 21, minAA: 5 };
const REQ_KIJU_AA6: AACIRequirement = { apiTypeId: 21, minAA: 6 };
const REQ_RADAR: AACIRequirement = { iconTypeId: 11 };
const REQ_AA_RADAR: AACIRequirement = { iconTypeId: 11, minAA: 2 };
const REQ_AA4_RADAR: AACIRequirement = { iconTypeId: 11, minAA: 4 };
const REQ_LARGE_GUN: AACIRequirement = { apiTypeId: 3 };
const REQ_SANSHIKI: AACIRequirement = { apiTypeId: 18 };
const REQ_KOSHA: AACIRequirement = { apiTypeId: 36 };
const REQ_KOSHA_94: AACIRequirement = { ids: [121] };
const REQ_YAMATO_RADAR: AACIRequirement = { ids: [460, 142] };
const REQ_SYUCHU_10CM: AACIRequirement = { ids: [464] };
const REQ_AKIZUKI_GUN_KAI: AACIRequirement = { ids: [533] };
const REQ_KOKAKU_10CM_KAI: AACIRequirement = { ids: [553] };
const REQ_AKIZUKI_OR_10CM_KAI: AACIRequirement = { ids: [533, 553] };
const REQ_HUNSHIN_KAI2: AACIRequirement = { ids: [274] };
const REQ_KOKAKU_10CM_ZOSETSU: AACIRequirement = { ids: [275] };
const REQ_OYODO_KOKAKU: AACIRequirement = { ids: [275, 220, 71] };
const REQ_HARUNA_GUN: AACIRequirement = { ids: [503, 502] };
const REQ_C_KAI3H: AACIRequirement = { ids: [529] };
const REQ_KIJU_ZOBI: AACIRequirement = { ids: [505] };
const REQ_MK1_FCR: AACIRequirement = { ids: [300] };
const REQ_POMPOM: AACIRequirement = { ids: [191] };
const REQ_UP_ROCKET: AACIRequirement = { ids: [301] };
const REQ_MK30_KAI_GFCS: AACIRequirement = { ids: [308] };
const REQ_MK30_KAI: AACIRequirement = { ids: [313] };
const REQ_MK30_ANY: AACIRequirement = { ids: [313, 284] };
const REQ_GFCS_MK37: AACIRequirement = { ids: [307] };
const REQ_ATLANTA_GFCS: AACIRequirement = { ids: [363] };
const REQ_ATLANTA_ANY: AACIRequirement = { ids: [363, 362] };

/** antiAirCutInRules.ts の CUT_IN_CONDITIONS (1..53) と厳密に一致するレシピ定義 */
const AACI_RECIPES: Record<number, readonly (readonly AACIRequirement[])[]> = {
  1: [[REQ_ANY_KOKAKU, REQ_ANY_KOKAKU, REQ_RADAR]],
  2: [[REQ_ANY_KOKAKU, REQ_AA_RADAR]],
  3: [[REQ_ANY_KOKAKU, REQ_ANY_KOKAKU]],
  4: [[REQ_LARGE_GUN, REQ_SANSHIKI, REQ_KOSHA, REQ_AA_RADAR]],
  5: [[REQ_SPECIAL_KOKAKU, REQ_SPECIAL_KOKAKU, REQ_AA_RADAR]],
  6: [[REQ_LARGE_GUN, REQ_SANSHIKI, REQ_KOSHA]],
  7: [[REQ_ANY_KOKAKU, REQ_KOSHA, REQ_AA_RADAR]],
  8: [[REQ_SPECIAL_KOKAKU, REQ_AA_RADAR]],
  9: [[REQ_ANY_KOKAKU, REQ_KOSHA]],
  10: [[REQ_ANY_KOKAKU, REQ_AA_RADAR, REQ_SPECIAL_KIJU]],
  11: [[REQ_ANY_KOKAKU, REQ_SPECIAL_KIJU]],
  // 特殊機銃は対空3以上の機銃も兼ねるため、先に確保しないと汎用側の枠で消費されてしまう
  12: [[REQ_SPECIAL_KIJU, REQ_AA_RADAR, REQ_KIJU_AA3]],
  13: [[REQ_SPECIAL_KOKAKU, REQ_AA_RADAR, REQ_SPECIAL_KIJU]],
  14: [[REQ_ANY_KOKAKU, REQ_AA_RADAR, REQ_ANY_KIJU]],
  15: [[REQ_ANY_KOKAKU, REQ_ANY_KIJU]],
  16: [[REQ_ANY_KOKAKU, REQ_AA_RADAR, REQ_ANY_KIJU]],
  17: [[REQ_ANY_KOKAKU, REQ_ANY_KIJU]],
  18: [[REQ_SPECIAL_KIJU]],
  19: [[REQ_NORMAL_KOKAKU, REQ_SPECIAL_KIJU]],
  20: [[REQ_SPECIAL_KIJU]],
  21: [[REQ_ANY_KOKAKU, REQ_AA_RADAR]],
  22: [[REQ_SPECIAL_KIJU]],
  23: [[REQ_NORMAL_KIJU]],
  24: [[REQ_ANY_KOKAKU, REQ_NORMAL_KIJU]],
  25: [[REQ_AA_RADAR, REQ_SANSHIKI, REQ_HUNSHIN_KAI2]],
  26: [[REQ_AA_RADAR, REQ_KOKAKU_10CM_ZOSETSU]],
  27: [[REQ_AA_RADAR, REQ_HUNSHIN_KAI2, REQ_OYODO_KOKAKU]],
  28: [[REQ_AA_RADAR, REQ_HUNSHIN_KAI2]],
  29: [[REQ_ANY_KOKAKU, REQ_AA_RADAR]],
  30: [[REQ_ANY_KOKAKU, REQ_ANY_KOKAKU, REQ_ANY_KOKAKU]],
  31: [[REQ_ANY_KOKAKU, REQ_ANY_KOKAKU]],
  32: [
    [REQ_MK1_FCR, REQ_POMPOM],
    [REQ_UP_ROCKET, REQ_POMPOM],
    [REQ_UP_ROCKET, REQ_UP_ROCKET],
  ],
  33: [[REQ_ANY_KOKAKU, REQ_KIJU_AA4]],
  34: [[REQ_MK30_KAI_GFCS, REQ_MK30_KAI_GFCS]],
  35: [[REQ_MK30_KAI_GFCS, REQ_MK30_ANY]],
  36: [[REQ_MK30_ANY, REQ_MK30_ANY, REQ_GFCS_MK37]],
  37: [[REQ_MK30_KAI, REQ_MK30_KAI]],
  38: [[REQ_ATLANTA_GFCS, REQ_ATLANTA_GFCS]],
  39: [[REQ_ATLANTA_GFCS, REQ_ATLANTA_ANY]],
  40: [[REQ_ATLANTA_ANY, REQ_ATLANTA_ANY, REQ_GFCS_MK37]],
  41: [[REQ_ATLANTA_ANY, REQ_ATLANTA_ANY]],
  42: [[REQ_SYUCHU_10CM, REQ_SYUCHU_10CM, REQ_YAMATO_RADAR, REQ_KIJU_AA6]],
  43: [[REQ_SYUCHU_10CM, REQ_SYUCHU_10CM, REQ_YAMATO_RADAR]],
  44: [[REQ_SYUCHU_10CM, REQ_YAMATO_RADAR, REQ_KIJU_AA6]],
  45: [[REQ_SYUCHU_10CM, REQ_YAMATO_RADAR]],
  46: [[REQ_HARUNA_GUN, REQ_AA_RADAR, REQ_SPECIAL_KIJU]],
  47: [
    [REQ_C_KAI3H, REQ_C_KAI3H],
    [REQ_C_KAI3H, REQ_AA4_RADAR],
    [REQ_C_KAI3H, REQ_KIJU_ZOBI],
  ],
  48: [[REQ_AKIZUKI_GUN_KAI, REQ_AKIZUKI_GUN_KAI, REQ_AA4_RADAR]],
  49: [[REQ_SPECIAL_KOKAKU, REQ_SPECIAL_KOKAKU, REQ_AA_RADAR]],
  50: [[REQ_AKIZUKI_OR_10CM_KAI, REQ_AKIZUKI_OR_10CM_KAI, REQ_AA4_RADAR, REQ_KOSHA_94]],
  51: [[REQ_AKIZUKI_OR_10CM_KAI, REQ_AA4_RADAR, REQ_KIJU_AA5]],
  52: [[REQ_KOKAKU_10CM_KAI, REQ_KOKAKU_10CM_KAI, REQ_KOSHA_94]],
  53: [[REQ_KOKAKU_AA9, REQ_AA4_RADAR]],
};

function matchesRequirement(master: ItemMaster, req: AACIRequirement): boolean {
  if (req.ids) {
    return req.ids.includes(master.id);
  }
  if (req.apiTypeId !== undefined && master.apiTypeId !== req.apiTypeId) return false;
  if (req.iconTypeId !== undefined && master.iconTypeId !== req.iconTypeId) return false;
  if (req.minAA !== undefined && master.antiAir < req.minAA) return false;
  if (req.maxAA !== undefined && master.antiAir > req.maxAA) return false;
  if (req.isSpecial && !master.isSpecial) return false;
  if (req.notSpecial && master.isSpecial) return false;
  return true;
}

function getAACIScore(ship: Ship, item: Item): [number, number, number] {
  const bonuses = Ship.getItemBonus(ship.data, [item]);
  let sumAABonus = 0;
  let sumFireBonus = 0;
  for (let i = 0; i < bonuses.length; i += 1) {
    sumAABonus += bonuses[i].antiAir ?? 0;
    sumFireBonus += bonuses[i].firePower ?? 0;
  }
  const weight = item.data.iconTypeId === 16 ? 50 : 10;
  return [
    item.antiAirBonus + weight * sumAABonus,
    item.antiAirWeight + sumAABonus,
    item.dayBattleFirePower + sumFireBonus,
  ];
}

function isBetterScore(a: [number, number, number], b: [number, number, number]): boolean {
  if (a[0] !== b[0]) return a[0] > b[0];
  if (a[1] !== b[1]) return a[1] > b[1];
  return a[2] > b[2];
}

function pickBestIdealItem(
  ship: Ship,
  equippableMasters: readonly ItemMaster[],
  req: AACIRequirement,
  masterMap: Map<number, ItemMaster>,
  scoreCache: Map<number, [number, number, number]>,
): ItemMaster | null {
  if (req.ids) {
    for (let i = 0; i < req.ids.length; i += 1) {
      const m = masterMap.get(req.ids[i]);
      if (
        m
        && (ShipValidation.isValidItem(ship.data, m, -1, 0)
          || ShipValidation.isValidItem(ship.data, m, Const.EXPAND_SLOT_INDEX, 0))
      ) {
        return m;
      }
    }
    return null;
  }

  let best: ItemMaster | null = null;
  let bestScore: [number, number, number] = [-1, -1, -1];
  for (let i = 0; i < equippableMasters.length; i += 1) {
    const m = equippableMasters[i];
    if (!matchesRequirement(m, req)) continue;
    let score = scoreCache.get(m.id);
    if (!score) {
      score = getAACIScore(ship, new Item({ master: m }));
      scoreCache.set(m.id, score);
    }
    if (!best || isBetterScore(score, bestScore)) {
      best = m;
      bestScore = score;
    }
  }
  return best;
}

function pickBestStockItem(
  ship: Ship,
  equippableMasters: readonly ItemMaster[],
  req: AACIRequirement,
  pool: StockPool,
  masterMap: Map<number, ItemMaster>,
  scoreCache: Map<string, [number, number, number]>,
): { master: ItemMaster; remodel: number } | null {
  const candidates: { master: ItemMaster; remodel: number }[] = [];

  if (req.ids) {
    for (let i = 0; i < req.ids.length; i += 1) {
      const id = req.ids[i];
      const buckets = pool.get(id);
      if (!buckets) continue;
      const m = masterMap.get(id);
      if (!m) continue;
      for (let r = 10; r >= 0; r -= 1) {
        if (
          buckets[r] > 0
          && (ShipValidation.isValidItem(ship.data, m, -1, r)
            || ShipValidation.isValidItem(ship.data, m, Const.EXPAND_SLOT_INDEX, r))
        ) {
          candidates.push({ master: m, remodel: r });
          break;
        }
      }
      if (candidates.length > 0) break;
    }
  } else {
    for (let i = 0; i < equippableMasters.length; i += 1) {
      const m = equippableMasters[i];
      if (!matchesRequirement(m, req)) continue;
      const buckets = pool.get(m.id);
      if (!buckets) continue;
      for (let r = 10; r >= 0; r -= 1) {
        if (buckets[r] > 0) {
          candidates.push({ master: m, remodel: r });
          break;
        }
      }
    }
  }

  if (candidates.length === 0) return null;

  let best = candidates[0];
  let bestScore: [number, number, number] = [-1, -1, -1];
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    const cacheKey = `${c.master.id}:${c.remodel}`;
    let score = scoreCache.get(cacheKey);
    if (!score) {
      score = getAACIScore(ship, new Item({ master: c.master, remodel: c.remodel }));
      scoreCache.set(cacheKey, score);
    }
    if (i === 0 || isBetterScore(score, bestScore)) {
      best = c;
      bestScore = score;
    }
  }

  const buckets = pool.get(best.master.id);
  if (buckets && buckets[best.remodel] > 0) {
    buckets[best.remodel] -= 1;
  }
  return best;
}

/** 対象艦の発動可能な AACI 固有/汎用プリセット一覧を正本ルールから生成 */
export function buildShipAACIPresets(params: {
  ship: Ship;
  allItems: readonly ItemMaster[];
  stockPool: StockPool | null;
  hasStock: boolean;
}): BuiltAACIPresets {
  const { ship, allItems, stockPool, hasStock } = params;
  if (!ship || ship.isEmpty || ship.isTray || ship.data.id <= 0) {
    return { unique: [], generic: [] };
  }

  const nonEnemyItems = allItems.filter((m) => !m.isEnemyItem);
  const masterMap = buildItemMasterMap(nonEnemyItems);
  const equippableMasters = nonEnemyItems.filter(
    (m) => ShipValidation.isValidItem(ship.data, m, -1, 0)
      || ShipValidation.isValidItem(ship.data, m, Const.EXPAND_SLOT_INDEX, 0),
  );

  const idealScoreCache = new Map<number, [number, number, number]>();
  const stockScoreCache = new Map<string, [number, number, number]>();

  const candidateIds = getCandidateAntiAirCutInIds(ship.data);
  const unique: AACIPresetItem[] = [];
  const generic: AACIPresetItem[] = [];

  for (let i = 0; i < candidateIds.length; i += 1) {
    const cutInId = candidateIds[i];
    const cutIn = Const.ANTI_AIR_CUTIN.find((v) => v.id === cutInId);
    const variants = AACI_RECIPES[cutInId];
    if (!cutIn || !variants) continue;

    for (let vIdx = 0; vIdx < variants.length; vIdx += 1) {
      const recipe = variants[vIdx];

      // 1. 理想装備（全マスタ）で全スロット成立するか確認
      const idealItems: ItemMaster[] = [];
      let allIdealFound = true;
      for (let r = 0; r < recipe.length; r += 1) {
        const picked = pickBestIdealItem(ship, equippableMasters, recipe[r], masterMap, idealScoreCache);
        if (!picked) {
          allIdealFound = false;
          break;
        }
        idealItems.push(picked);
      }
      if (!allIdealFound) continue;

      // 2. 在庫モードなら実在庫プールから消費
      const localPool = hasStock && stockPool ? cloneStockPool(stockPool) : null;
      const resolvedSlots: PresetItem[] = [];
      for (let r = 0; r < recipe.length; r += 1) {
        const ideal = idealItems[r];
        if (!localPool) {
          resolvedSlots.push({ id: ideal.id, remodel: 0 });
        } else {
          const picked = pickBestStockItem(ship, equippableMasters, recipe[r], localPool, masterMap, stockScoreCache);
          if (picked) {
            resolvedSlots.push({ id: picked.master.id, remodel: picked.remodel });
          } else {
            resolvedSlots.push({ id: 0, remodel: 0, assumedId: ideal.id });
          }
        }
      }

      // 3. 補強増設へ載せられる装備を末尾から最大 1 つ移動（通常枠の消費を最小化）
      let exItem: PresetItem = { id: 0, remodel: 0 };
      let exIdeal: ItemMaster | null = null;
      for (let idx = resolvedSlots.length - 1; idx >= 0; idx -= 1) {
        const slot = resolvedSlots[idx];
        const ideal = idealItems[idx];
        const checkMaster = slot.id > 0 ? masterMap.get(slot.id) ?? ideal : ideal;
        if (ShipValidation.isValidItem(ship.data, checkMaster, Const.EXPAND_SLOT_INDEX, slot.remodel)) {
          exItem = slot;
          exIdeal = ideal;
          resolvedSlots.splice(idx, 1);
          idealItems.splice(idx, 1);
          break;
        }
      }

      // 4. 通常スロット数が艦娘のスロット数以内かつ全装備が通常枠に適合するか確認
      if (resolvedSlots.length > ship.data.slotCount) continue;
      let fitsNormalSlots = true;
      for (let idx = 0; idx < idealItems.length; idx += 1) {
        const slot = resolvedSlots[idx];
        const checkMaster = slot.id > 0 ? masterMap.get(slot.id) ?? idealItems[idx] : idealItems[idx];
        if (!ShipValidation.isValidItem(ship.data, checkMaster, idx, slot.remodel)) {
          fitsNormalSlots = false;
          break;
        }
      }
      if (!fitsNormalSlots) continue;

      const isLack = resolvedSlots.some((s) => s.id <= 0) || Boolean(exIdeal && exItem.id <= 0);
      const preset = new ItemPreset();
      preset.id = cutIn.id;
      preset.name = `${cutIn.id}種`;
      preset.items = resolvedSlots;
      preset.exItem = exItem;
      preset.isLack = isLack;
      preset.scope = 'ship';

      const slotViews: AACIPresetSlotView[] = resolvedSlots.map((slot, idx) => {
        const master = slot.id > 0 ? masterMap.get(slot.id) : masterMap.get(slot.assumedId ?? 0);
        return {
          data: master ?? idealItems[idx],
          remodel: slot.id > 0 ? slot.remodel : 0,
          isLack: slot.id <= 0,
        };
      });

      const exView: AACIPresetSlotView | null = exIdeal
        ? {
          data: (exItem.id > 0 ? masterMap.get(exItem.id) : masterMap.get(exItem.assumedId ?? 0)) ?? exIdeal,
          remodel: exItem.id > 0 ? exItem.remodel : 0,
          isLack: exItem.id <= 0,
        }
        : null;

      const isGeneric = GENERIC_AACI_IDS.has(cutIn.id);
      const entry: AACIPresetItem = {
        key: `${cutIn.id}-${vIdx}`,
        preset,
        cutInId: cutIn.id,
        name: `${cutIn.id}種`,
        fixedShootdown: cutIn.c1 + cutIn.c2,
        rateBonus: cutIn.rateBonus,
        triggerRate: cutIn.rate,
        isLack,
        isGeneric,
        slots: slotViews,
        exSlot: exView,
      };

      if (isGeneric) {
        generic.push(entry);
      } else {
        unique.push(entry);
      }
    }
  }

  const sortFn = (a: AACIPresetItem, b: AACIPresetItem) => {
    if (b.fixedShootdown !== a.fixedShootdown) return b.fixedShootdown - a.fixedShootdown;
    if (b.rateBonus !== a.rateBonus) return b.rateBonus - a.rateBonus;
    return a.cutInId - b.cutInId;
  };
  unique.sort(sortFn);
  generic.sort(sortFn);

  return { unique, generic };
}

/** D&D 判定用: プリセットを艦娘に 1 つ以上装備できるか高速判定 */
export function canDeployPresetToShip(
  preset: ItemPreset,
  ship: Ship,
  masterMap: Map<number, ItemMaster>,
): boolean {
  if (ship.isEmpty || ship.isTray || ship.data.id <= 0) return false;
  const maxSlots = ship.data.slotCount;
  for (let i = 0; i < preset.items.length && i < maxSlots; i += 1) {
    const slot = preset.items[i];
    if (slot.id <= 0) continue;
    const master = masterMap.get(slot.id);
    if (master && ShipValidation.isValidItem(ship.data, master, i, slot.remodel)) {
      return true;
    }
  }
  if (preset.exItem && preset.exItem.id > 0) {
    const exMaster = masterMap.get(preset.exItem.id);
    if (exMaster && ShipValidation.isValidItem(ship.data, exMaster, Const.EXPAND_SLOT_INDEX, preset.exItem.remodel)) {
      return true;
    }
  }
  return false;
}

/** D&D 判定用: プリセットを基地航空隊に 1 つ以上配備できるか高速判定 */
export function canDeployPresetToAirbase(
  preset: ItemPreset,
  airbase: Airbase,
  masterMap: Map<number, ItemMaster>,
): boolean {
  const maxSlots = airbase.items.length;
  for (let i = 0; i < preset.items.length && i < maxSlots; i += 1) {
    const slot = preset.items[i];
    if (slot.id <= 0) continue;
    const master = masterMap.get(slot.id);
    if (master?.isPlane) {
      return true;
    }
  }
  return false;
}
