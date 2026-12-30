import cloneDeep from 'lodash/cloneDeep';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import { calcTaihaRate, getHpMod4Info, type HpMod4Info } from './shipDisplayHelper';

export function resolveInitialEditVersionIndex(
  versions: readonly ShipMaster[],
  rowShipId: number,
  isUnowned: boolean,
  bookmarkedShipIds: readonly number[],
): number {
  if (!versions.length) {
    return 0;
  }
  const rowIdx = versions.findIndex((v) => v.id === rowShipId);
  const fallbackIdx = rowIdx >= 0 ? rowIdx : 0;

  if (isUnowned && bookmarkedShipIds.length > 0) {
    const bookmarkSet = new Set(bookmarkedShipIds);
    if (rowIdx >= 0 && bookmarkSet.has(versions[rowIdx].id)) {
      return rowIdx;
    }
    for (let i = versions.length - 1; i >= 0; i -= 1) {
      if (bookmarkSet.has(versions[i].id)) {
        return i;
      }
    }
  }

  return fallbackIdx;
}

export function getMaxHpImprovement(master: ShipMaster, level: number): number {
  const baseHp = level > 99 ? master.hp2 : master.hp;
  return Math.max(0, Math.min(2, master.maxHp - baseHp));
}

export function canImproveAsw(master: ShipMaster): boolean {
  return master.maxAsw > 0;
}

export function normalizeSlotsForSave(slots: readonly number[], master: ShipMaster): number[] {
  const normalized = Ship.getSlots(slots.slice(), master);
  const matchesMaster =
    normalized.length === master.slotCount
    && normalized.every((value, idx) => value === (master.slots[idx] ?? 0));
  return matchesMaster ? [] : normalized;
}

export interface VersionChangeResult {
  editLuck: number;
  impHp: number;
  impAsw: number;
  slots: number[];
}

export function normalizeDraftOnVersionChange(params: {
  prevMaster: ShipMaster;
  nextMaster: ShipMaster;
  level: number;
  editLuck: number;
  impHp: number;
  impAsw: number;
  rawImpLuck?: number;
  rawImpHp?: number;
  rawImpAsw?: number;
  slots: readonly number[];
}): VersionChangeResult {
  const {
    prevMaster,
    nextMaster,
    level,
    editLuck,
    impHp,
    impAsw,
    rawImpLuck,
    rawImpHp,
    rawImpAsw,
    slots,
  } = params;
  const baseImpLuck = rawImpLuck !== undefined
    ? Math.max(0, Math.round(rawImpLuck))
    : Math.max(0, Math.round(editLuck) - prevMaster.luck);
  const nextLuck = Math.max(
    nextMaster.luck,
    Math.min(Math.max(nextMaster.luck, nextMaster.maxLuck), nextMaster.luck + baseImpLuck),
  );
  const maxHpImp = getMaxHpImprovement(nextMaster, level);
  const baseImpHp = rawImpHp !== undefined ? Math.max(0, Math.round(rawImpHp)) : Math.round(impHp);
  const nextImpHp = Math.max(0, Math.min(maxHpImp, baseImpHp));
  const baseImpAsw = rawImpAsw !== undefined ? Math.max(0, Math.round(rawImpAsw)) : Math.round(impAsw);
  const nextImpAsw = canImproveAsw(nextMaster)
    ? Math.max(0, Math.min(9, baseImpAsw))
    : 0;
  const nextSlots = prevMaster.id === nextMaster.id
    ? Ship.getSlots(slots.slice(), nextMaster)
    : Ship.getSlots(undefined, nextMaster);

  return {
    editLuck: nextLuck,
    impHp: nextImpHp,
    impAsw: nextImpAsw,
    slots: nextSlots,
  };
}

export interface ShipEditPreview {
  hp: number;
  hpMod4: HpMod4Info;
  taihaRate: string;
  asw: number;
  impAsw: number;
  luck: number;
  impLuck: number;
  avoidVal: number;
  scoutVal: number;
  accuracy: number;
  avoidTerm: number;
  ci: number;
  expandedSlotTotal: number;
  expandedSlotDiffs: number[];
  spFireBonus: number;
  spTorpedoBonus: number;
  spArmorBonus: number;
  spAvoidBonus: number;
}

export function computeShipEditPreview(params: {
  master: ShipMaster;
  level: number;
  luck: number;
  impHp: number;
  impAsw: number;
  spEffectItemId: number;
  slots: readonly number[];
}): ShipEditPreview {
  const { master, level, luck, impHp, impAsw, spEffectItemId, slots } = params;
  const safeLevel = Math.max(1, Math.min(Const.MAX_LEVEL, Math.round(level)));
  const baseHp = safeLevel > 99 ? master.hp2 : master.hp;
  const safeImpHp = Math.max(0, Math.min(getMaxHpImprovement(master, safeLevel), Math.round(impHp)));
  const hp = baseHp + safeImpHp;
  const safeImpAsw = canImproveAsw(master) ? Math.max(0, Math.min(9, Math.round(impAsw))) : 0;
  const asw = Ship.getStatusFromLevel(safeLevel, master.maxAsw, master.minAsw) + safeImpAsw;
  const safeLuck = Math.max(master.luck, Math.min(Math.max(master.luck, master.maxLuck), Math.round(luck)));
  const impLuck = Math.max(0, safeLuck - master.luck);
  const avoidVal = Ship.getStatusFromLevel(safeLevel, master.maxAvoid, master.minAvoid);
  const scoutVal = Ship.getStatusFromLevel(safeLevel, master.maxScout, master.minScout);
  const normalizedSlots = Ship.getSlots(slots.slice(), master);
  const expandedSlotDiffs = Ship.getExpandedSlotDiffs(normalizedSlots, master);
  const expandedSlotTotal = Ship.getExpandedSlotTotal(normalizedSlots, master);

  return {
    hp,
    hpMod4: getHpMod4Info(hp),
    taihaRate: calcTaihaRate(hp),
    asw,
    impAsw: safeImpAsw,
    luck: safeLuck,
    impLuck,
    avoidVal,
    scoutVal,
    accuracy: Ship.getAccuracyValue(safeLevel, safeLuck),
    avoidTerm: Ship.getAvoidValue(avoidVal, safeLuck),
    ci: Ship.getCIValue(safeLevel, safeLuck),
    expandedSlotTotal,
    expandedSlotDiffs,
    spFireBonus: spEffectItemId === 2 ? 2 : 0,
    spTorpedoBonus: spEffectItemId === 1 ? 1 : 0,
    spArmorBonus: spEffectItemId === 1 ? 1 : 0,
    spAvoidBonus: spEffectItemId === 2 ? 2 : 0,
  };
}

export function buildCommittedShipStock(params: {
  draft: ShipStock;
  originalStock: ShipStock | null;
  master: ShipMaster;
  editLuck: number;
  spEffectItemId: number;
  slots: readonly number[];
  isNew: boolean;
}): ShipStock {
  const { draft, originalStock, master, editLuck, spEffectItemId, slots, isNew } = params;
  const next = cloneDeep(draft);
  const safeLevel = Math.max(1, Math.min(Const.MAX_LEVEL, Math.round(next.level)));

  next.id = master.id;
  next.level = safeLevel;
  next.improvement.hp = Math.max(
    0,
    Math.min(getMaxHpImprovement(master, safeLevel), Math.round(next.improvement.hp)),
  );
  next.improvement.asw = canImproveAsw(master)
    ? Math.max(0, Math.min(9, Math.round(next.improvement.asw)))
    : 0;
  const maxImpLuck = Math.max(0, master.maxLuck - master.luck);
  next.improvement.luck = Math.max(0, Math.min(maxImpLuck, Math.round(editLuck) - master.luck));

  next.spEffectItems = [];
  if (spEffectItemId === 1) {
    next.spEffectItems.push({ kind: 1, torpedo: 1, armor: 1 });
  } else if (spEffectItemId === 2) {
    next.spEffectItems.push({ kind: 2, fire: 2, avoid: 2 });
  }

  next.slots = normalizeSlotsForSave(slots, master);

  if (!isNew && originalStock && originalStock.level === safeLevel) {
    next.exp = originalStock.exp;
  } else {
    const exp = Const.LEVEL_BORDERS.find((v) => v.lv === safeLevel);
    next.exp = exp ? exp.req : 0;
  }

  next.isManualInput = true;
  return next;
}
