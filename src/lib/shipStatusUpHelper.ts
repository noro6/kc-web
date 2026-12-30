import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import { toKatakana } from './shipManagerFilter';

export type StatusUpTargetKey = 'asw' | 'LoS' | 'avoid' | 'acc' | 'avoidTerm' | 'ci';
export type StatusUpTargetGroup = 'base' | 'term';
export type StatusUpCalcMode = 'lv' | 'luck' | 'aswMod';
export type StatusUpStepStatus = 'achieved' | 'reachable' | 'unreachable';
export type StatusUpStatusFilter = 'all' | 'achieved' | 'reachable' | 'unreachable' | 'nearStep';
export type StatusUpSortBasis = 'diff' | 'exp' | 'targetValue';

export interface StatusUpPresetDef {
  readonly value: number;
  readonly hintKey?: string;
}

export interface StatusUpTargetDef {
  readonly text: string;
  readonly value: StatusUpTargetKey;
  readonly group: StatusUpTargetGroup;
  readonly defaultManual: number;
  readonly rangeMax: number;
  readonly presets: readonly StatusUpPresetDef[];
}

export const MAX_ASW_IMPROVEMENT = 9;

export const STATUS_UP_TARGETS: readonly StatusUpTargetDef[] = [
  {
    text: '対潜',
    value: 'asw',
    group: 'base',
    defaultManual: 85,
    rangeMax: 150,
    presets: [
      { value: 65, hintKey: 'UI.プリセット_軽母3スロ' },
      { value: 75, hintKey: 'UI.プリセット_2スロ' },
      { value: 85, hintKey: 'UI.プリセット_1スロ改' },
      { value: 88, hintKey: 'UI.プリセット_四式1スロ' },
      { value: 100, hintKey: 'UI.プリセット_無装備' },
    ],
  },
  {
    text: '索敵',
    value: 'LoS',
    group: 'base',
    defaultManual: 80,
    rangeMax: 150,
    presets: [{ value: 60 }, { value: 80 }, { value: 100 }],
  },
  {
    text: '回避',
    value: 'avoid',
    group: 'base',
    defaultManual: 80,
    rangeMax: 180,
    presets: [{ value: 70 }, { value: 85 }, { value: 100 }],
  },
  {
    text: '命中項',
    value: 'acc',
    group: 'term',
    defaultManual: 30,
    rangeMax: 50,
    presets: [{ value: 25 }, { value: 30 }, { value: 35 }],
  },
  {
    text: '回避項',
    value: 'avoidTerm',
    group: 'term',
    defaultManual: 65,
    rangeMax: 100,
    presets: [{ value: 45 }, { value: 55 }, { value: 65 }, { value: 70 }],
  },
  {
    text: 'CI項',
    value: 'ci',
    group: 'term',
    defaultManual: 50,
    rangeMax: 100,
    presets: [{ value: 40 }, { value: 50 }, { value: 60 }, { value: 70 }],
  },
];

const LEVEL_BORDER_MAP = new Map<number, number>(
  Const.LEVEL_BORDERS.map((border) => [border.lv, border.req]),
);

export interface StatusUpStepInfo {
  targetValue: number;
  required: number;
  diff: number;
  exp: number;
  status: StatusUpStepStatus;
}

export interface StatusUpRowData {
  stock: ShipStock;
  master: ShipMaster;
  hp: number;
  luck: number;
  impLuck: number;
  maxLuck: number;
  asw: number;
  impAsw: number;
  appliedAddAsw: number;
  remainingAswMod: number;
  diffBase: number;
  target: number;
  actualTarget: number;
  valueAt99: number;
  valueAtMax: number;
  step1: StatusUpStepInfo;
  step2: StatusUpStepInfo;
  step3: StatusUpStepInfo;
  manualStep: StatusUpStepInfo;
  isMaximum: boolean;
  isNearStep: boolean;
}

export interface StatusUpSummary {
  total: number;
  achieved: number;
  reachable: number;
  unreachable: number;
  nearStep: number;
}

export interface StatusUpBuildResult {
  allMatchedRows: StatusUpRowData[];
  rows: StatusUpRowData[];
  summary: StatusUpSummary;
}

export interface StatusUpFilterParams {
  allShips: readonly ShipMaster[];
  shipStock: readonly ShipStock[];
  targetKey: StatusUpTargetKey;
  manualTarget: number;
  calcMode: StatusUpCalcMode;
  simulatedAddAsw?: number;
  statusFilter?: StatusUpStatusFilter;
  selectedTypeIndices?: readonly number[];
  keyword: string;
  isFinalOnly: boolean;
  enabledOnly: boolean;
  onlyBookmarked: boolean;
  excludeLevel99?: boolean;
  bookmarkedShipIds: readonly number[];
  levelRange: readonly [number, number];
  luckRange: readonly [number, number];
  targetRange: readonly [number, number];
  maxLevel?: number;
  translateShipName?: (ship: ShipMaster) => string;
}

export interface ShipGrowthMilestoneRow {
  delta: number;
  targetValue: number;
  step: StatusUpStepInfo;
  isManualMatch: boolean;
}

export interface ShipGrowthModMatrixRow {
  addAmount: number;
  resultingModValue: number;
  valueAtCurrentLevel: number;
  step: StatusUpStepInfo;
}

export interface ShipGrowthDetail {
  currentValue: number;
  valueAtMin: number;
  valueAt99: number;
  valueAtMax: number;
  modeMaxValue: number;
  milestones: ShipGrowthMilestoneRow[];
  modMatrixKind: 'none' | 'aswMod' | 'luck';
  modMatrix: ShipGrowthModMatrixRow[];
}

export function supportsLuckMode(targetKey: StatusUpTargetKey): boolean {
  return targetKey === 'acc' || targetKey === 'avoidTerm' || targetKey === 'ci';
}

export function supportsAswModMode(targetKey: StatusUpTargetKey): boolean {
  return targetKey === 'asw';
}

export function resolveCalcMode(
  targetKey: StatusUpTargetKey,
  mode: StatusUpCalcMode,
): StatusUpCalcMode {
  if (mode === 'luck' && supportsLuckMode(targetKey)) return 'luck';
  if (mode === 'aswMod' && supportsAswModMode(targetKey)) return 'aswMod';
  return 'lv';
}

export function calcRequiredExp(
  currentLevel: number,
  currentExp: number,
  targetLevel: number,
): number {
  if (targetLevel <= currentLevel) return 0;
  const targetReq = LEVEL_BORDER_MAP.get(targetLevel);
  if (targetReq === undefined) return -1;
  const currentBorder = LEVEL_BORDER_MAP.get(currentLevel) ?? 0;
  const effectiveExp = Math.max(currentExp, currentBorder);
  return Math.max(0, targetReq - effectiveExp);
}

export function evalTargetValue(
  targetKey: StatusUpTargetKey,
  master: ShipMaster,
  level: number,
  luck: number,
  effectiveImpAsw: number,
): number {
  switch (targetKey) {
    case 'asw':
      return Ship.getStatusFromLevel(level, master.maxAsw, master.minAsw) + effectiveImpAsw;
    case 'LoS':
      return Ship.getStatusFromLevel(level, master.maxScout, master.minScout);
    case 'avoid':
      return Ship.getStatusFromLevel(level, master.maxAvoid, master.minAvoid);
    case 'acc':
      return Ship.getAccuracyValue(level, luck);
    case 'avoidTerm': {
      const avoid = Ship.getStatusFromLevel(level, master.maxAvoid, master.minAvoid);
      return Ship.getAvoidValue(avoid, luck);
    }
    case 'ci':
      return Ship.getCIValue(level, luck);
  }
}

export function findRequiredLevel(
  targetKey: StatusUpTargetKey,
  master: ShipMaster,
  targetVal: number,
  luck: number,
  effectiveImpAsw: number,
  maxLevel = Const.MAX_LEVEL,
  minLevel = 1,
): number {
  // 回避項は素回避 45 の境界で値が下がることがあり、二分探索の前提（単調増加）を満たさない
  if (targetKey === 'avoidTerm') {
    for (let level = minLevel; level <= maxLevel; level += 1) {
      if (evalTargetValue(targetKey, master, level, luck, effectiveImpAsw) >= targetVal) return level;
    }
    return 0;
  }
  if (evalTargetValue(targetKey, master, maxLevel, luck, effectiveImpAsw) < targetVal) {
    return 0;
  }
  let lo = minLevel;
  let hi = maxLevel;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (evalTargetValue(targetKey, master, mid, luck, effectiveImpAsw) >= targetVal) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

export function findRequiredLuck(
  targetKey: StatusUpTargetKey,
  master: ShipMaster,
  targetVal: number,
  level: number,
): number {
  const maxLuck = Math.max(master.luck, master.maxLuck);
  if (evalTargetValue(targetKey, master, level, maxLuck, 0) < targetVal) {
    return 0;
  }
  let lo = 0;
  let hi = maxLuck;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (evalTargetValue(targetKey, master, level, mid, 0) >= targetVal) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

export function computeStepInfo(params: {
  targetKey: StatusUpTargetKey;
  calcMode: StatusUpCalcMode;
  master: ShipMaster;
  stock: ShipStock;
  currentValue: number;
  currentLuck: number;
  currentImpAsw: number;
  effectiveImpAsw: number;
  targetValue: number;
  maxLevel: number;
}): StatusUpStepInfo {
  const {
    targetKey,
    calcMode,
    master,
    stock,
    currentValue,
    currentLuck,
    currentImpAsw,
    effectiveImpAsw,
    targetValue,
    maxLevel,
  } = params;

  const diffBase = calcMode === 'luck'
    ? currentLuck
    : calcMode === 'aswMod'
      ? currentImpAsw
      : stock.level;

  if (currentValue >= targetValue) {
    return {
      targetValue,
      required: diffBase,
      diff: 0,
      exp: 0,
      status: 'achieved',
    };
  }

  if (calcMode === 'lv') {
    const reqLv = findRequiredLevel(
      targetKey,
      master,
      targetValue,
      currentLuck,
      effectiveImpAsw,
      maxLevel,
      Math.max(1, stock.level),
    );
    if (reqLv <= 0 || reqLv > maxLevel) {
      return {
        targetValue,
        required: 0,
        diff: -1,
        exp: -1,
        status: 'unreachable',
      };
    }
    return {
      targetValue,
      required: reqLv,
      diff: Math.max(0, reqLv - stock.level),
      exp: calcRequiredExp(stock.level, stock.exp, reqLv),
      status: 'reachable',
    };
  }

  if (calcMode === 'luck') {
    const maxLuck = Math.max(master.luck, master.maxLuck);
    const reqLuck = findRequiredLuck(targetKey, master, targetValue, stock.level);
    if (reqLuck <= 0 || reqLuck > maxLuck) {
      return {
        targetValue,
        required: 0,
        diff: -1,
        exp: -1,
        status: 'unreachable',
      };
    }
    return {
      targetValue,
      required: reqLuck,
      diff: Math.max(0, reqLuck - currentLuck),
      exp: -1,
      status: 'reachable',
    };
  }

  // aswMod mode
  if (master.maxAsw <= 0) {
    return {
      targetValue,
      required: 0,
      diff: -1,
      exp: -1,
      status: 'unreachable',
    };
  }
  const baseAsw = Ship.getStatusFromLevel(stock.level, master.maxAsw, master.minAsw);
  const neededTotalImp = targetValue - baseAsw;
  if (neededTotalImp > MAX_ASW_IMPROVEMENT) {
    return {
      targetValue,
      required: 0,
      diff: -1,
      exp: -1,
      status: 'unreachable',
    };
  }
  const required = Math.max(currentImpAsw, neededTotalImp);
  return {
    targetValue,
    required,
    diff: Math.max(0, required - currentImpAsw),
    exp: -1,
    status: 'reachable',
  };
}

export function getStepSortValue(
  step: StatusUpStepInfo,
  sortBasis: StatusUpSortBasis,
  isLvMode: boolean,
): number | undefined {
  if (step.status !== 'reachable') {
    return undefined;
  }
  if (sortBasis === 'exp' && isLvMode) {
    return step.exp >= 0 ? step.exp : undefined;
  }
  if (sortBasis === 'targetValue' && isLvMode) {
    return step.required;
  }
  if (isLvMode && step.exp >= 0) {
    return step.diff + Math.min(step.exp, 99_999_999) / 1e10;
  }
  return step.diff;
}

export function buildStatusUpResult(params: StatusUpFilterParams): StatusUpBuildResult {
  const {
    allShips,
    shipStock,
    targetKey,
    manualTarget,
    simulatedAddAsw = 0,
    statusFilter = 'all',
    selectedTypeIndices,
    keyword,
    isFinalOnly,
    enabledOnly,
    onlyBookmarked,
    excludeLevel99 = false,
    bookmarkedShipIds,
    levelRange,
    luckRange,
    targetRange,
    maxLevel = Const.MAX_LEVEL,
    translateShipName,
  } = params;

  const calcMode = resolveCalcMode(targetKey, params.calcMode);

  const masterById = new Map<number, ShipMaster>();
  for (let i = 0; i < allShips.length; i += 1) {
    masterById.set(allShips[i].id, allShips[i]);
  }

  let allowAllTypes = true;
  const viewTypeSet = new Set<number>();
  if (
    selectedTypeIndices !== undefined
    && selectedTypeIndices.length > 0
    && selectedTypeIndices.length < Const.SHIP_TYPES_ALT2.length
  ) {
    allowAllTypes = false;
    for (let i = 0; i < selectedTypeIndices.length; i += 1) {
      const def = Const.SHIP_TYPES_ALT2[selectedTypeIndices[i]];
      if (!def) continue;
      for (let j = 0; j < def.types.length; j += 1) {
        viewTypeSet.add(def.types[j]);
      }
    }
  }

  const bookmarkSet = new Set(bookmarkedShipIds);
  const [minLevel, maxLevelFilter] = levelRange;
  const [minLuck, maxLuckFilter] = luckRange;
  const [minTarget, maxTarget] = targetRange;

  const trimmedKeyword = keyword.trim().toUpperCase();
  const searchWords = trimmedKeyword ? trimmedKeyword.split(/\s+/).filter(Boolean) : [];
  const manual = Math.min(Math.max(Math.round(manualTarget || 0), 1), 200);
  const clampedSimAddAsw = Math.min(Math.max(Math.round(simulatedAddAsw || 0), 0), MAX_ASW_IMPROVEMENT);

  const allMatchedRows: StatusUpRowData[] = [];
  const summary: StatusUpSummary = {
    total: 0,
    achieved: 0,
    reachable: 0,
    unreachable: 0,
    nearStep: 0,
  };

  for (let i = 0; i < shipStock.length; i += 1) {
    const stock = shipStock[i];
    const master = masterById.get(stock.id);
    if (!master) continue;

    const impLuck = stock.improvement.luck;
    const luck = master.luck + impLuck;
    const maxLuck = Math.max(master.luck, master.maxLuck);
    const hp = stock.improvement.hp + (stock.level > 99 ? master.hp2 : master.hp);
    const impAsw = stock.improvement.asw;
    const asw = Ship.getStatusFromLevel(stock.level, master.maxAsw, master.minAsw) + impAsw;

    if (searchWords.length) {
      const translatedName = translateShipName ? translateShipName(master).toUpperCase() : '';
      const matched = searchWords.some((word) => {
        const kana = toKatakana(word);
        return (
          master.name.toUpperCase().includes(word)
          || master.yomi.includes(word)
          || master.yomi.includes(kana)
          || (translatedName ? translatedName.includes(word) : false)
        );
      });
      if (!matched) continue;
    } else if (!allowAllTypes && !viewTypeSet.has(master.type)) {
      continue;
    }

    if (isFinalOnly && !master.isFinal) continue;
    if (excludeLevel99 && stock.level === 99) continue;
    if (stock.level < minLevel || stock.level > maxLevelFilter) continue;
    if (luck < minLuck || luck > maxLuckFilter) continue;
    if (onlyBookmarked && !bookmarkSet.has(master.id)) continue;

    const remainingAswMod = master.maxAsw > 0 ? Math.max(0, MAX_ASW_IMPROVEMENT - impAsw) : 0;
    const appliedAddAsw = targetKey === 'asw' && calcMode === 'lv'
      ? Math.min(clampedSimAddAsw, remainingAswMod)
      : 0;
    const effectiveImpAsw = impAsw + appliedAddAsw;

    const actualTarget = evalTargetValue(targetKey, master, stock.level, luck, impAsw);
    const target = evalTargetValue(targetKey, master, stock.level, luck, effectiveImpAsw);

    if (target < minTarget || target > maxTarget) continue;

    const valueAt99 = evalTargetValue(targetKey, master, 99, luck, effectiveImpAsw);
    const valueAtMax = evalTargetValue(targetKey, master, maxLevel, luck, effectiveImpAsw);

    const stepBase = {
      targetKey,
      calcMode,
      master,
      stock,
      currentValue: target,
      currentLuck: luck,
      currentImpAsw: impAsw,
      effectiveImpAsw,
      maxLevel,
    };

    const step1 = computeStepInfo({ ...stepBase, targetValue: target + 1 });
    const step2 = computeStepInfo({ ...stepBase, targetValue: target + 2 });
    const step3 = computeStepInfo({ ...stepBase, targetValue: target + 3 });
    const manualStep = computeStepInfo({ ...stepBase, targetValue: manual });

    const isMaximum = step1.status === 'unreachable';
    if (enabledOnly && isMaximum) continue;

    const isNearStep = step1.status === 'reachable' && step1.diff === 1;
    const diffBase = calcMode === 'luck'
      ? luck
      : calcMode === 'aswMod'
        ? impAsw
        : stock.level;

    const row: StatusUpRowData = {
      stock,
      master,
      hp,
      luck,
      impLuck,
      maxLuck,
      asw,
      impAsw,
      appliedAddAsw,
      remainingAswMod,
      diffBase,
      target,
      actualTarget,
      valueAt99,
      valueAtMax,
      step1,
      step2,
      step3,
      manualStep,
      isMaximum,
      isNearStep,
    };

    allMatchedRows.push(row);
    summary.total += 1;
    if (manualStep.status === 'achieved') summary.achieved += 1;
    else if (manualStep.status === 'reachable') summary.reachable += 1;
    else summary.unreachable += 1;
    if (isNearStep) summary.nearStep += 1;
  }

  allMatchedRows.sort((a, b) => {
    if (a.master.sort !== b.master.sort) {
      return a.master.sort - b.master.sort;
    }
    return b.stock.level - a.stock.level;
  });

  const rows = statusFilter === 'all'
    ? allMatchedRows
    : allMatchedRows.filter((row) => {
      if (statusFilter === 'nearStep') return row.isNearStep;
      return row.manualStep.status === statusFilter;
    });

  return {
    allMatchedRows,
    rows,
    summary,
  };
}

export function buildShipGrowthDetail(params: {
  row: StatusUpRowData;
  targetKey: StatusUpTargetKey;
  calcMode: StatusUpCalcMode;
  manualTarget: number;
  maxLevel?: number;
}): ShipGrowthDetail {
  const { row, targetKey, manualTarget, maxLevel = Const.MAX_LEVEL } = params;
  const calcMode = resolveCalcMode(targetKey, params.calcMode);
  const manual = Math.min(Math.max(Math.round(manualTarget || 0), 1), 200);
  const effectiveImpAsw = row.impAsw + row.appliedAddAsw;

  const milestones: ShipGrowthMilestoneRow[] = [];
  for (let delta = 1; delta <= 10; delta += 1) {
    const targetValue = row.target + delta;
    const step = computeStepInfo({
      targetKey,
      calcMode,
      master: row.master,
      stock: row.stock,
      currentValue: row.target,
      currentLuck: row.luck,
      currentImpAsw: row.impAsw,
      effectiveImpAsw,
      targetValue,
      maxLevel,
    });
    if (step.status === 'unreachable') break;
    milestones.push({
      delta,
      targetValue,
      step,
      isManualMatch: targetValue === manual,
    });
  }

  if (manual > row.target + 10 && row.manualStep.status === 'reachable') {
    milestones.push({
      delta: manual - row.target,
      targetValue: manual,
      step: row.manualStep,
      isManualMatch: true,
    });
  }

  let modMatrixKind: 'none' | 'aswMod' | 'luck' = 'none';
  const modMatrix: ShipGrowthModMatrixRow[] = [];

  if (targetKey === 'asw' && row.master.maxAsw > 0) {
    modMatrixKind = 'aswMod';
    for (let addAmount = 0; addAmount <= row.remainingAswMod; addAmount += 1) {
      const nextImpAsw = row.impAsw + addAmount;
      const valueAtCurrentLevel = evalTargetValue(
        targetKey,
        row.master,
        row.stock.level,
        row.luck,
        nextImpAsw,
      );
      const step = computeStepInfo({
        targetKey,
        calcMode: 'lv',
        master: row.master,
        stock: row.stock,
        currentValue: valueAtCurrentLevel,
        currentLuck: row.luck,
        currentImpAsw: nextImpAsw,
        effectiveImpAsw: nextImpAsw,
        targetValue: manual,
        maxLevel,
      });
      modMatrix.push({
        addAmount,
        resultingModValue: nextImpAsw,
        valueAtCurrentLevel,
        step,
      });
    }
  } else if (supportsLuckMode(targetKey) && row.maxLuck > row.luck) {
    modMatrixKind = 'luck';
    const candidates: ShipGrowthModMatrixRow[] = [];
    let prevStatus: StatusUpStepStatus | null = null;
    let prevRequired = Number.MAX_SAFE_INTEGER;

    for (let nextLuck = row.luck; nextLuck <= row.maxLuck; nextLuck += 1) {
      const valueAtCurrentLevel = evalTargetValue(
        targetKey,
        row.master,
        row.stock.level,
        nextLuck,
        0,
      );
      const step = computeStepInfo({
        targetKey,
        calcMode: 'lv',
        master: row.master,
        stock: row.stock,
        currentValue: valueAtCurrentLevel,
        currentLuck: nextLuck,
        currentImpAsw: row.impAsw,
        effectiveImpAsw: row.impAsw,
        targetValue: manual,
        maxLevel,
      });

      const isFirst = nextLuck === row.luck;
      const statusRank = (s: StatusUpStepStatus): number => (
        s === 'achieved' ? 0 : (s === 'reachable' ? 1 : 2)
      );
      const improved = prevStatus === null
        || statusRank(step.status) < statusRank(prevStatus)
        || (step.status === 'reachable' && prevStatus === 'reachable' && step.required < prevRequired);

      if (isFirst || improved) {
        candidates.push({
          addAmount: nextLuck - row.luck,
          resultingModValue: nextLuck,
          valueAtCurrentLevel,
          step,
        });
        prevStatus = step.status;
        prevRequired = step.status === 'reachable' ? step.required : Number.MAX_SAFE_INTEGER;
      }

      if (step.status === 'achieved') break;
    }

    const maxEntries = 12;
    if (candidates.length <= maxEntries) {
      modMatrix.push(...candidates);
    } else {
      for (let i = 0; i < maxEntries; i += 1) {
        const idx = Math.round((i * (candidates.length - 1)) / (maxEntries - 1));
        modMatrix.push(candidates[idx]);
      }
    }
  }

  let valueAtMin: number;
  let modeMaxValue: number;
  if (calcMode === 'luck') {
    valueAtMin = evalTargetValue(targetKey, row.master, row.stock.level, row.master.luck, effectiveImpAsw);
    modeMaxValue = evalTargetValue(targetKey, row.master, row.stock.level, row.maxLuck, effectiveImpAsw);
  } else if (calcMode === 'aswMod') {
    valueAtMin = evalTargetValue(targetKey, row.master, row.stock.level, row.luck, 0);
    modeMaxValue = evalTargetValue(
      targetKey,
      row.master,
      row.stock.level,
      row.luck,
      row.master.maxAsw > 0 ? MAX_ASW_IMPROVEMENT : 0,
    );
  } else {
    valueAtMin = evalTargetValue(targetKey, row.master, 1, row.luck, effectiveImpAsw);
    modeMaxValue = row.valueAtMax;
  }

  return {
    currentValue: row.target,
    valueAtMin,
    valueAt99: row.valueAt99,
    valueAtMax: row.valueAtMax,
    modeMaxValue,
    milestones,
    modMatrixKind,
    modMatrix,
  };
}
