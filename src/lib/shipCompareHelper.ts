import sum from 'lodash/sum';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type ShipStockDiff from '@/classes/fleet/shipStockDiff';

export interface ShipCompareSummaryRow {
  name: string;
  sumExp: number;
  tempSumExp: number;
  sub: number;
  isWin: boolean;
  isLose: boolean;
  isTotal?: boolean;
}

export interface ShipCompareDiffRow {
  id: number;
  isMore: boolean;
  isLess: boolean;
  hasAnyDiff: boolean;
  stock1?: ShipStock;
  stock2?: ShipStock;
}

export function buildShipCompareSummary(
  allShips: readonly ShipMaster[],
  ownStock: readonly ShipStock[],
  tempStock: readonly ShipStock[],
): ShipCompareSummaryRow[] {
  const rows: ShipCompareSummaryRow[] = [];
  let allExp = 0;
  let allTempExp = 0;

  for (let i = 0; i < Const.SHIP_TYPES_ALT2.length; i += 1) {
    const type = Const.SHIP_TYPES_ALT2[i];
    const typeIdSet = new Set(type.types);
    const shipIdSet = new Set(
      allShips.filter((v) => typeIdSet.has(v.type)).map((v) => v.id),
    );

    const sumExp = sum(ownStock.filter((v) => shipIdSet.has(v.id)).map((v) => v.exp));
    const tempSumExp = sum(tempStock.filter((v) => shipIdSet.has(v.id)).map((v) => v.exp));
    allExp += sumExp;
    allTempExp += tempSumExp;

    const sub = sumExp - tempSumExp;
    rows.push({
      name: type.text,
      sumExp,
      tempSumExp,
      sub,
      isWin: sub > 0,
      isLose: sub < 0,
    });
  }

  const allSub = allExp - allTempExp;
  rows.push({
    name: '合計',
    sumExp: allExp,
    tempSumExp: allTempExp,
    sub: allSub,
    isWin: allSub > 0,
    isLose: allSub < 0,
    isTotal: true,
  });

  return rows;
}

export function buildShipCompareDiffRows(
  allShips: readonly ShipMaster[],
  ownStock: readonly ShipStock[],
  tempStock: readonly ShipStock[],
  typeIds: readonly number[],
): ShipCompareDiffRow[] {
  const typeIdSet = new Set(typeIds);
  const baseShips = allShips.filter((v) => typeIdSet.has(v.type));
  baseShips.sort((a, b) => a.sort - b.sort);

  const ownById = new Map<number, ShipStock[]>();
  const tempById = new Map<number, ShipStock[]>();

  for (let i = 0; i < ownStock.length; i += 1) {
    const s = ownStock[i];
    const bucket = ownById.get(s.id);
    if (bucket) bucket.push(s);
    else ownById.set(s.id, [s]);
  }
  for (let i = 0; i < tempStock.length; i += 1) {
    const s = tempStock[i];
    const bucket = tempById.get(s.id);
    if (bucket) bucket.push(s);
    else tempById.set(s.id, [s]);
  }

  const sortStocks = (a: ShipStock, b: ShipStock) =>
    (b.level !== a.level ? b.level - a.level : b.exp - a.exp);

  const rows: ShipCompareDiffRow[] = [];

  for (let i = 0; i < baseShips.length; i += 1) {
    const { id } = baseShips[i];
    const stock1s = (ownById.get(id) ?? []).slice().sort(sortStocks);
    const stock2s = (tempById.get(id) ?? []).slice().sort(sortStocks);
    const needRows = Math.max(stock1s.length, stock2s.length);

    for (let j = 0; j < needRows; j += 1) {
      const stock1 = stock1s[j];
      const stock2 = stock2s[j];

      let isMore: boolean = Boolean(stock1) && !stock2;
      let isLess: boolean = !stock1 && Boolean(stock2);
      let hasAnyDiff = isMore || isLess;
      if (stock1 && stock2) {
        isMore = stock1.level > stock2.level;
        isLess = stock1.level < stock2.level;
        hasAnyDiff = (
          stock1.level !== stock2.level
          || stock1.exp !== stock2.exp
          || stock1.improvement.hp !== stock2.improvement.hp
          || stock1.improvement.asw !== stock2.improvement.asw
          || stock1.improvement.luck !== stock2.improvement.luck
        );
      }

      rows.push({ id, isMore, isLess, hasAnyDiff, stock1, stock2 });
    }
  }

  return rows;
}

export interface ShipImportDiffLog {
  type: number;
  title: string;
  current: string;
  old: string;
  diff: number;
  slot?: number;
}

export interface ShipImportDiffRow {
  type: 1 | 2 | 3;
  ship: ShipMaster;
  level: number;
  logs: ShipImportDiffLog[];
}

export interface ShipImportDiffLabels {
  luckImp: string;
  hpImp: string;
  aswImp: string;
}

export interface BuildShipImportDiffParams {
  allShips: readonly ShipMaster[];
  currentStock: readonly ShipStock[];
  diff: ShipStockDiff;
  showNewcomers: boolean;
  showDiffs: boolean;
  showExpulsions: boolean;
  showExpMode: boolean;
  translateShipName: (ship: ShipMaster) => string;
  labels: ShipImportDiffLabels;
}

export interface ShipImportDiffCounts {
  newcomers: number;
  diffs: number;
  expulsions: number;
}

export interface BuildShipImportDiffResult {
  rows: ShipImportDiffRow[];
  totalDiffExp: number;
  effectiveExpMode: boolean;
  noDiff: boolean;
  counts: ShipImportDiffCounts;
}

export function hasReachedLevelHalfway(
  targetLevel: number,
  currentExp: number,
  oldExp: number,
): boolean {
  const border = Const.LEVEL_BORDERS.find((v) => v.lv === targetLevel);
  if (!border) return false;
  const halfwayExp = Math.floor(border.req / 2);
  return currentExp >= halfwayExp && oldExp < halfwayExp;
}

export function hasReachedLevelRangeHalfway(
  fromLevel: number,
  toLevel: number,
  currentExp: number,
  oldExp: number,
): boolean {
  const fromBorder = Const.LEVEL_BORDERS.find((v) => v.lv === fromLevel);
  const toBorder = Const.LEVEL_BORDERS.find((v) => v.lv === toLevel);
  if (!fromBorder || !toBorder) return false;
  const halfwayExp = fromBorder.req + Math.floor((toBorder.req - fromBorder.req) / 2);
  return currentExp >= halfwayExp && oldExp < halfwayExp;
}

export function formatSignedDiff(value: number): string {
  return (value > 0 ? '+ ' : '') + value.toLocaleString();
}

export function buildShipImportDiffRows(
  params: BuildShipImportDiffParams,
): BuildShipImportDiffResult {
  const {
    allShips,
    currentStock,
    diff,
    showNewcomers,
    showDiffs,
    showExpulsions,
    showExpMode,
    translateShipName,
    labels,
  } = params;

  const masterById = new Map<number, ShipMaster>();
  for (let i = 0; i < allShips.length; i += 1) {
    masterById.set(allShips[i].id, allShips[i]);
  }
  const currentByUniqueId = new Map<number, ShipStock>();
  for (let i = 0; i < currentStock.length; i += 1) {
    currentByUniqueId.set(currentStock[i].uniqueId, currentStock[i]);
  }

  const rows: ShipImportDiffRow[] = [];
  let totalDiffExp = 0;
  let newcomerCount = 0;
  let diffCount = 0;
  let expulsionCount = 0;

  for (let i = 0; i < diff.newcomers.length; i += 1) {
    const newcomer = diff.newcomers[i];
    const master = masterById.get(newcomer.id);
    if (!master || (showExpMode && !newcomer.exp)) continue;
    newcomerCount += 1;

    if (!showNewcomers) continue;
    const logs: ShipImportDiffLog[] = [];
    if (showExpMode) {
      logs.push({
        type: 0,
        title: 'exp',
        current: newcomer.exp.toLocaleString(),
        old: '0',
        diff: newcomer.exp,
      });
      totalDiffExp += newcomer.exp;
    } else if (newcomer.releaseExpand) {
      logs.push({ type: 2, title: '補強増設', current: '', old: '', diff: 0 });
    }
    rows.push({ type: 1, ship: master, level: newcomer.level, logs });
  }

  for (let i = 0; i < diff.diffs.length; i += 1) {
    const old = diff.diffs[i];
    const current = currentByUniqueId.get(old.uniqueId);
    if (!current) continue;
    const master = masterById.get(current.id);
    if (!master) continue;

    const logs: ShipImportDiffLog[] = [];
    let expDelta = 0;
    if (showExpMode) {
      const diffExp = current.exp - old.exp;
      expDelta = diffExp;
      if (current.exp !== old.exp) {
        logs.push({
          type: 0,
          title: 'exp',
          current: current.exp.toLocaleString(),
          old: old.exp.toLocaleString(),
          diff: diffExp,
        });
      }
    } else {
      if (current.level !== old.level) {
        logs.push({
          type: 9,
          title: 'Lv',
          current: current.level.toLocaleString(),
          old: old.level.toLocaleString(),
          diff: current.level - old.level,
        });
      }
      if (current.level >= 100 && old.level <= 99) {
        logs.push({ type: 10, title: 'ケッコン', current: '', old: '', diff: 0 });
      }
      if (current.level === Const.MAX_LEVEL && old.level < Const.MAX_LEVEL) {
        logs.push({ type: 11, title: '最大Lv', current: '', old: '', diff: 0 });
      }
      if (current.level < 99 && hasReachedLevelHalfway(99, current.exp, old.exp)) {
        logs.push({ type: 12, title: 'Lv99折り返し', current: '', old: '', diff: 0 });
      }
      if (
        current.level < Const.MAX_LEVEL
        && hasReachedLevelRangeHalfway(
          Const.PREVIOUS_MAX_LEVEL,
          Const.MAX_LEVEL,
          current.exp,
          old.exp,
        )
      ) {
        logs.push({
          type: 13,
          title: 'カンスト拡張折り返し',
          current: Const.MAX_LEVEL.toLocaleString(),
          old: Const.PREVIOUS_MAX_LEVEL.toLocaleString(),
          diff: 0,
        });
      }
      if (current.improvement.luck !== old.improvement.luck) {
        logs.push({
          type: 4,
          title: labels.luckImp,
          current: (master.luck + current.improvement.luck).toLocaleString(),
          old: (master.luck + old.improvement.luck).toLocaleString(),
          diff: current.improvement.luck - old.improvement.luck,
        });
      }
      if (current.improvement.hp !== old.improvement.hp) {
        const baseHP = current.level <= 99 ? master.hp : master.hp2;
        logs.push({
          type: 5,
          title: labels.hpImp,
          current: (baseHP + current.improvement.hp).toLocaleString(),
          old: (baseHP + old.improvement.hp).toLocaleString(),
          diff: current.improvement.hp - old.improvement.hp,
        });
      }
      if (current.improvement.asw !== old.improvement.asw) {
        logs.push({
          type: 6,
          title: labels.aswImp,
          current: current.improvement.asw.toLocaleString(),
          old: old.improvement.asw.toLocaleString(),
          diff: current.improvement.asw - old.improvement.asw,
        });
      }
      if (current.id !== old.id) {
        const oldMaster = masterById.get(old.id);
        logs.push({
          type: 1,
          title: '改造',
          current: translateShipName(master),
          old: translateShipName(oldMaster ?? new ShipMaster()),
          diff: 0,
        });
      }
      if (current.releaseExpand && !old.releaseExpand) {
        logs.push({ type: 2, title: '補強増設', current: '', old: '', diff: 0 });
      }
      const currentSlots = current.slots?.length ? current.slots : master.slots;
      const oldSlots = old.slots?.length ? old.slots : master.slots;
      for (let slotIndex = 0; slotIndex < currentSlots.length; slotIndex += 1) {
        const currentSlot = currentSlots[slotIndex] ?? 0;
        const oldSlot = oldSlots[slotIndex] ?? 0;
        const slotDiff = currentSlot - oldSlot;
        if (slotDiff <= 0) continue;
        logs.push({
          type: 7,
          title: '搭載数拡張',
          current: currentSlot.toLocaleString(),
          old: oldSlot.toLocaleString(),
          diff: slotDiff,
          slot: slotIndex + 1,
        });
      }
    }

    if (!logs.length) continue;
    diffCount += 1;
    if (!showDiffs) continue;
    totalDiffExp += expDelta;
    rows.push({ type: 2, ship: master, level: current.level, logs });
  }

  for (let i = 0; i < diff.expulsionShips.length; i += 1) {
    const expulsionShip = diff.expulsionShips[i];
    const master = masterById.get(expulsionShip.id);
    if (!master || (showExpMode && !expulsionShip.exp)) continue;
    expulsionCount += 1;

    if (!showExpulsions) continue;
    const logs: ShipImportDiffLog[] = [];
    if (showExpMode) {
      logs.push({
        type: 0,
        title: 'exp',
        current: '0',
        old: expulsionShip.exp.toLocaleString(),
        diff: -expulsionShip.exp,
      });
      totalDiffExp -= expulsionShip.exp;
    }
    rows.push({ type: 3, ship: master, level: expulsionShip.level, logs });
  }

  // 全表示なのに通常ログが空だった場合は経験値表示モードへフォールバックする
  if (!showExpMode && newcomerCount === 0 && diffCount === 0 && expulsionCount === 0) {
    const fallback = buildShipImportDiffRows({ ...params, showExpMode: true });
    return { ...fallback, effectiveExpMode: true, noDiff: true };
  }

  if (showExpMode) {
    rows.sort((a, b) => (b.logs[0]?.diff ?? 0) - (a.logs[0]?.diff ?? 0));
  } else {
    rows.sort((a, b) => {
      if (a.type !== b.type) return a.type - b.type;
      if (a.logs.length !== b.logs.length) return a.logs.length - b.logs.length;
      if (a.logs.length && b.logs.length && a.logs[0].type !== b.logs[0].type) {
        return a.logs[0].type - b.logs[0].type;
      }
      return a.level - b.level;
    });
  }

  return {
    rows,
    totalDiffExp,
    effectiveExpMode: showExpMode,
    noDiff: false,
    counts: {
      newcomers: newcomerCount,
      diffs: diffCount,
      expulsions: expulsionCount,
    },
  };
}
