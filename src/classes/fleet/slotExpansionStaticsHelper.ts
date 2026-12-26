import Ship from './ship';
import ShipMaster from './shipMaster';
import ShipStock from './shipStock';
import { calcPercentileFromDist } from './fleetStaticsHelper';
import {
  AnalyzeSlotExpansionShipV2,
  AnalyzeSlotExpansionV2,
  DistStatV2,
} from '../saveData/userStockShare';

export interface MySlotExpansionShipSummary {
  shipId: number;
  ownedCount: number;
  expandedCount: number;
  totalAdded: number;
  maxAdded: number;
  maxLevel: number;
  bestDiffs: number[];
  bestSlots: number[];
}

export interface MySlotExpansionOverallSummary {
  totalAddedSlots: number;
  expandedShipCount: number;
  expandedShipTypeCount: number;
  byShipId: Map<number, MySlotExpansionShipSummary>;
  totalSlotsPercentile: { percentile: number; topPercent: number } | null;
  expandedShipsPercentile: { percentile: number; topPercent: number } | null;
}

export interface SlotExpansionSlotBreakdown {
  slotIndex: number;
  baseSlot: number;
  adoptedCount: number;
  adoptedRate: number;
  totalAdded: number;
  avgAddedAll: number;
  avgAddedAdopted: number;
  avgResultSlot: number;
  shareOfShipAdded: number;
}

export interface SlotExpansionPatternBreakdown {
  diffs: number[];
  resultSlots: number[];
  totalAdded: number;
  count: number;
  rate: number;
  diffText: string;
  resultText: string;
}

export interface SlotExpansionShipRow {
  shipId: number;
  master: ShipMaster;
  stat: AnalyzeSlotExpansionShipV2;
  overallRate: number;
  ownerRate: number;
  topOverallRate: number | null;
  topOwnerRate: number | null;
  slotShare: number;
  avgAddedPerShip: number;
  subShipRate: number;
  slotBreakdowns: SlotExpansionSlotBreakdown[];
  patterns: SlotExpansionPatternBreakdown[];
  mySummary: MySlotExpansionShipSummary | null;
}

export function getDistPercentileValue(
  dist: DistStatV2,
  percentiles: readonly number[],
  targetPercentile: number,
): number | null {
  const idx = percentiles.indexOf(targetPercentile);
  if (idx < 0 || idx >= dist.p.length) {
    return null;
  }
  const value = dist.p[idx];
  return Number.isFinite(value) ? value : null;
}

export function computeMySlotExpansionSummary(
  shipStock: readonly ShipStock[],
  shipMasterMap: Map<number, ShipMaster>,
  slotExpansion: AnalyzeSlotExpansionV2 | undefined,
  percentiles: readonly number[],
): MySlotExpansionOverallSummary {
  const byShipId = new Map<number, MySlotExpansionShipSummary>();
  const bestLevelByShipId = new Map<number, number>();
  let totalAddedSlots = 0;
  let expandedShipCount = 0;
  let expandedShipTypeCount = 0;

  for (let i = 0; i < shipStock.length; i += 1) {
    const stock = shipStock[i];
    const master = shipMasterMap.get(stock.id);
    if (!master) continue;

    const normalizedSlots = Ship.getSlots(stock.slots, master);
    const diffs = Ship.getExpandedSlotDiffs(normalizedSlots, master);
    const added = diffs.reduce((acc, d) => acc + d, 0);

    if (added > 0) {
      totalAddedSlots += added;
      expandedShipCount += 1;
    }

    const cur = byShipId.get(stock.id);
    if (!cur) {
      if (added > 0) {
        expandedShipTypeCount += 1;
      }
      byShipId.set(stock.id, {
        shipId: stock.id,
        ownedCount: 1,
        expandedCount: added > 0 ? 1 : 0,
        totalAdded: added,
        maxAdded: added,
        maxLevel: stock.level,
        bestDiffs: diffs,
        bestSlots: normalizedSlots,
      });
      bestLevelByShipId.set(stock.id, stock.level);
    } else {
      const prevExpanded = cur.expandedCount > 0;
      cur.ownedCount += 1;
      if (added > 0) {
        cur.expandedCount += 1;
        cur.totalAdded += added;
        if (!prevExpanded) {
          expandedShipTypeCount += 1;
        }
      }
      const curBestLevel = bestLevelByShipId.get(stock.id) ?? -1;
      if (added > cur.maxAdded || (added === cur.maxAdded && stock.level > curBestLevel)) {
        cur.maxAdded = added;
        cur.bestDiffs = diffs;
        cur.bestSlots = normalizedSlots;
        bestLevelByShipId.set(stock.id, stock.level);
      }
      if (stock.level > cur.maxLevel) {
        cur.maxLevel = stock.level;
      }
    }
  }

  const canCalcPct = !!(slotExpansion && slotExpansion.admirals > 0 && totalAddedSlots > 0);
  const totalSlotsPercentile = canCalcPct && slotExpansion
    ? calcPercentileFromDist(totalAddedSlots, slotExpansion.totalSlotsDist, percentiles)
    : null;
  const expandedShipsPercentile = canCalcPct && slotExpansion
    ? calcPercentileFromDist(expandedShipCount, slotExpansion.expandedShipsDist, percentiles)
    : null;

  return {
    totalAddedSlots,
    expandedShipCount,
    expandedShipTypeCount,
    byShipId,
    totalSlotsPercentile,
    expandedShipsPercentile,
  };
}

export function buildSlotExpansionSlotBreakdowns(
  stat: AnalyzeSlotExpansionShipV2,
  master: ShipMaster,
): SlotExpansionSlotBreakdown[] {
  const slotCount = master.slotCount > 0 ? master.slotCount : stat.sc.length;
  const tc = stat.tc > 0 ? stat.tc : 0;
  const tot = stat.tot > 0 ? stat.tot : 0;
  const result: SlotExpansionSlotBreakdown[] = [];

  for (let s = 0; s < slotCount; s += 1) {
    const baseSlot = master.slots[s] ?? 0;
    const adoptedCount = stat.sc[s] ?? 0;
    const totalAdded = stat.ss[s] ?? 0;
    const adoptedRate = tc > 0 ? (100 * adoptedCount) / tc : 0;
    const avgAddedAll = tc > 0 ? totalAdded / tc : 0;
    const avgAddedAdopted = adoptedCount > 0 ? totalAdded / adoptedCount : 0;
    const avgResultSlot = baseSlot + avgAddedAll;
    const shareOfShipAdded = tot > 0 ? (100 * totalAdded) / tot : 0;

    result.push({
      slotIndex: s,
      baseSlot,
      adoptedCount,
      adoptedRate,
      totalAdded,
      avgAddedAll,
      avgAddedAdopted,
      avgResultSlot,
      shareOfShipAdded,
    });
  }

  return result;
}

export function buildSlotExpansionPatternBreakdowns(
  stat: AnalyzeSlotExpansionShipV2,
  master: ShipMaster,
): SlotExpansionPatternBreakdown[] {
  const slotCount = master.slotCount > 0 ? master.slotCount : stat.sc.length;
  const tc = stat.tc > 0 ? stat.tc : 0;
  const result: SlotExpansionPatternBreakdown[] = [];

  for (let i = 0; i < stat.pt.length; i += 1) {
    const pattern = stat.pt[i];
    const diffs: number[] = [];
    const resultSlots: number[] = [];
    let totalAdded = 0;

    for (let s = 0; s < slotCount; s += 1) {
      const diff = pattern.d[s] ?? 0;
      const baseSlot = master.slots[s] ?? 0;
      diffs.push(diff);
      resultSlots.push(baseSlot + diff);
      totalAdded += diff;
    }

    const diffText = diffs.map((d) => (d > 0 ? `+${d}` : '0')).join(' / ');
    const resultText = resultSlots.join(' / ');
    const rate = tc > 0 ? (100 * pattern.c) / tc : 0;

    result.push({
      diffs,
      resultSlots,
      totalAdded,
      count: pattern.c,
      rate,
      diffText,
      resultText,
    });
  }

  return result;
}

export function buildSlotExpansionShipRows(
  slotExpansion: AnalyzeSlotExpansionV2,
  shipMasterMap: Map<number, ShipMaster>,
  myByShipId: Map<number, MySlotExpansionShipSummary>,
): SlotExpansionShipRow[] {
  const admirals = slotExpansion.admirals > 0 ? slotExpansion.admirals : 0;
  const topAdmirals = slotExpansion.topAdmirals > 0 ? slotExpansion.topAdmirals : 0;
  const totalSlots = slotExpansion.totalSlots > 0 ? slotExpansion.totalSlots : 0;
  const rows: SlotExpansionShipRow[] = [];

  for (let i = 0; i < slotExpansion.ships.length; i += 1) {
    const stat = slotExpansion.ships[i];
    const master = shipMasterMap.get(stat.i);
    if (!master) continue;

    const overallRate = admirals > 0 ? (100 * stat.oc) / admirals : 0;
    const ownerRate = stat.own > 0 ? (100 * stat.oc) / stat.own : 0;
    const topOverallRate = stat.toc !== undefined && topAdmirals > 0
      ? (100 * stat.toc) / topAdmirals
      : null;
    const topOwnerRate = stat.toc !== undefined && stat.town !== undefined && stat.town > 0
      ? (100 * stat.toc) / stat.town
      : null;
    const slotShare = totalSlots > 0 ? (100 * stat.tot) / totalSlots : 0;
    const avgAddedPerShip = stat.tc > 0 ? stat.tot / stat.tc : 0;
    const subShipRate = stat.oc > 0 ? (100 * stat.mc) / stat.oc : 0;

    rows.push({
      shipId: stat.i,
      master,
      stat,
      overallRate,
      ownerRate,
      topOverallRate,
      topOwnerRate,
      slotShare,
      avgAddedPerShip,
      subShipRate,
      slotBreakdowns: buildSlotExpansionSlotBreakdowns(stat, master),
      patterns: buildSlotExpansionPatternBreakdowns(stat, master),
      mySummary: myByShipId.get(stat.i) || null,
    });
  }

  return rows;
}
