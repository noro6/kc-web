import AntiAirCutIn from '@/classes/aerialCombat/antiAirCutIn';
import ShootDownInfo, {
  type FleetAntiAirFormula,
  type Stage2FormulaTerm,
} from '@/classes/aerialCombat/shootDownInfo';
import Const, { CELL_TYPE, type AvoidType, type Formation } from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type {
  ItemAntiAirBonusBreakdown,
  ItemAntiAirWeightBreakdown,
} from '@/classes/item/item';

const NONE_CUTIN_COLOR = '#94a3b8';

const CUTIN_PALETTE = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#84cc16',
  '#ef4444',
  '#14b8a6',
] as const;

export interface AntiAirCutInOption {
  value: number;
  text: string;
  rate: number;
  detail: string;
  remarks: string;
  color: string;
  label: string;
}

export interface Stage2ShootDownPatterns {
  bothFail: number;
  fixOnly: number;
  rateOnly: number;
  bothSuccess: number;
}

export interface Stage2ItemFormulaRow {
  slotIndex: number;
  isExSlot: boolean;
  id: number;
  iconTypeId: number;
  name: string;
  remodel: number;
  antiAir: number;
  weight: ItemAntiAirWeightBreakdown;
  bonus: ItemAntiAirBonusBreakdown;
}

export interface Stage2TableRow {
  shipIndex: number;
  id: number;
  data: ShipMaster | EnemyMaster;
  isEscort: boolean;
  rate: string;
  rateNumeric: number;
  rateDown: number;
  fix: number;
  min: number;
  sum: number;
  antiAirWeight: number;
  shipAntiAirBonus: number;
  isEnemy: boolean;
  patterns: Stage2ShootDownPatterns;
  expected: number;
  annihilationRate: number;
  cutInIds: number[];
  formula: Stage2FormulaTerm;
  itemFormulas: Stage2ItemFormulaRow[];
}

export interface Stage2Summary {
  shipCount: number;
  avgAntiAirWeight: number;
  avgRate: number;
  avgRateDown: number;
  avgFix: number;
  avgMin: number;
  avgSum: number;
  avgExpected: number;
  annihilationRate: number;
  canAnnihilateCount: number;
  maxSum: number;
}

export interface AntiAirCutInBreakdownRow {
  shipIndex: number;
  id: number;
  data: ShipMaster | EnemyMaster | null;
  isEnemy: boolean;
  cutInId: number;
  remarks: string;
  fix: number;
  variable: number;
  rate: number;
  color: string;
}

export interface AntiAirCutInBreakdown {
  rows: AntiAirCutInBreakdownRow[];
  totalCutInRate: number;
  hasCutIn: boolean;
}

function roundCutInRate(rate: number): number {
  return Math.floor(10 * rate) / 10
    || Math.floor(100 * rate) / 100
    || Math.floor(1000 * rate) / 1000;
}

function getCutInPriorityIndex(cutInId: number): number {
  const index = Const.ANTI_AIR_CUT_IN_PRIORITIES.indexOf(cutInId);
  return index >= 0 ? index : 99;
}

function buildCutInColorMap(uniqueIds: readonly number[]): Map<number, string> {
  const map = new Map<number, string>([[0, NONE_CUTIN_COLOR]]);
  let colorIndex = 0;
  for (let i = 0; i < uniqueIds.length; i += 1) {
    const id = uniqueIds[i];
    if (id === 0 || map.has(id)) continue;
    const color = colorIndex < CUTIN_PALETTE.length
      ? CUTIN_PALETTE[colorIndex]
      : `hsl(${(210 + colorIndex * 37) % 360} 75% 55%)`;
    map.set(id, color);
    colorIndex += 1;
  }
  return map;
}

function filterStage2CutInShips(
  fleet: Fleet | EnemyFleet,
  ships: readonly (Ship | Enemy)[],
): (Ship | Enemy)[] {
  if (fleet instanceof EnemyFleet && fleet.cellType === CELL_TYPE.AIR_SUPPORTED_ASW) {
    return ships.filter((ship) => ship instanceof Enemy && ship.isSubmarine);
  }
  return [...ships];
}

function getShipCutInIds(ship: Ship | Enemy): number[] {
  const unique = Array.from(new Set(ship.antiAirCutIn.map((c) => c.id)));
  unique.sort((a, b) => getCutInPriorityIndex(a) - getCutInPriorityIndex(b));
  return unique;
}

function buildItemFormulaRows(ship: Ship | Enemy): Stage2ItemFormulaRow[] {
  const rows: Stage2ItemFormulaRow[] = [];
  for (let i = 0; i < ship.items.length; i += 1) {
    const item = ship.items[i];
    if (!item.data.id) continue;
    rows.push({
      slotIndex: i,
      isExSlot: false,
      id: item.data.id,
      iconTypeId: item.data.iconTypeId,
      name: item.data.name,
      remodel: item.remodel,
      antiAir: item.data.antiAir,
      weight: item.getAntiAirWeightBreakdown(),
      bonus: item.getAntiAirBonusBreakdown(),
    });
  }
  if (ship.exItem.data.id) {
    rows.push({
      slotIndex: ship.items.length,
      isExSlot: true,
      id: ship.exItem.data.id,
      iconTypeId: ship.exItem.data.iconTypeId,
      name: ship.exItem.data.name,
      remodel: ship.exItem.remodel,
      antiAir: ship.exItem.data.antiAir,
      weight: ship.exItem.getAntiAirWeightBreakdown(),
      bonus: ship.exItem.getAntiAirBonusBreakdown(),
    });
  }
  return rows;
}

/** 対空 CI セレクトの選択肢（不発含む・重複 CI ID 合算）を構築する */
export function buildAntiAirCutInOptions(
  fleet: Fleet | EnemyFleet,
  noneLabel: string,
): AntiAirCutInOption[] {
  const items: { text: string; value: number; rate: number; detail: string; remarks: string }[] = [
    {
      text: noneLabel,
      value: 0,
      rate: 0,
      detail: '',
      remarks: '',
    },
  ];

  const cutIns = fleet.allAntiAirCutIn;
  const borders = fleet.shootDownList.map((v) => v.border);
  let sumRate = 0;

  for (let i = 0; i < borders.length; i += 1) {
    const border = borders[i];
    if (border === 1) break;

    const cutInObj = cutIns[i];
    if (!cutInObj) continue;
    const cutin = Const.ANTI_AIR_CUTIN.find((v) => v.id === cutInObj.id);
    const rate = 100 * border - sumRate;
    sumRate += rate;

    const existing = items.find((v) => v.value === cutInObj.id);
    if (cutin && existing) {
      existing.rate += rate;
    } else if (cutin) {
      items.push({
        text: cutin.text,
        value: cutin.id,
        rate,
        detail: `[ ${cutin.remarks} ]`,
        remarks: cutin.remarks,
      });
    }
  }

  items[0].rate = Math.max(0, 100 - sumRate);

  const colorMap = buildCutInColorMap(items.map((item) => item.value));

  return items.map((d) => ({
    ...d,
    color: colorMap.get(d.value) ?? NONE_CUTIN_COLOR,
    label: `${d.text}(${Math.floor(10 * d.rate) / 10}%)${d.detail ? ` ${d.detail}` : ''}`,
  }));
}

export interface Stage2CalcParams {
  fleet: Fleet | EnemyFleet;
  ships: (Ship | Enemy)[];
  formationValue: number;
  avoidValue: number;
  adj1: number;
  adj2: number;
  attackerSlot: number;
  cutInId: number;
  isEnemyFormula: boolean;
  isAirRaid: boolean;
  isEnemyUnion: boolean;
}

export interface Stage2FleetAntiAirShipRow {
  shipIndex: number;
  id: number;
  data: ShipMaster | EnemyMaster;
  isEnemy: boolean;
  isEscort: boolean;
  antiAirBonus: number;
  itemBonusAntiAir: number;
  total: number;
}

export interface Stage2FleetAntiAirBreakdown {
  formula: FleetAntiAirFormula;
  ships: Stage2FleetAntiAirShipRow[];
}

export interface Stage2CalcResult {
  rows: Stage2TableRow[];
  summary: Stage2Summary;
  fleetAntiAir: string;
  fleetAntiAirBreakdown: Stage2FleetAntiAirBreakdown;
  adj1: number;
  adj2: number;
}

const EMPTY_SUMMARY: Stage2Summary = {
  shipCount: 0,
  avgAntiAirWeight: 0,
  avgRate: 0,
  avgRateDown: 0,
  avgFix: 0,
  avgMin: 0,
  avgSum: 0,
  avgExpected: 0,
  annihilationRate: 0,
  canAnnihilateCount: 0,
  maxSum: 0,
};

/** 対空砲火（Stage 2）撃墜数テーブル・艦隊サマリー・艦隊防空値を算出する */
export function calculateStage2Table(params: Stage2CalcParams): Stage2CalcResult {
  let adj1 = params.adj1;
  let adj2 = params.adj2;
  let adj3 = 1;
  let adj4 = 1;

  const avoid = Const.AVOID_TYPE.find((v) => v.value === params.avoidValue);
  if (params.avoidValue !== Const.MANUAL_AVOID && avoid) {
    adj1 = avoid.c1;
    adj2 = avoid.c2;
    adj3 = avoid.c3;
    adj4 = avoid.c4;
  } else {
    adj1 = Math.min(Math.abs(adj1), 2);
    adj2 = Math.min(Math.abs(adj2), 2);
  }

  const formation: Formation = Const.FORMATIONS.find((v) => v.value === params.formationValue)
    ?? Const.FORMATIONS[0];

  const manualAvoid: AvoidType = {
    text: '',
    value: 0,
    c1: adj1,
    c2: adj2,
    c3: adj3,
    c4: adj4,
  };

  let aaci = new AntiAirCutIn();
  const cutIn = Const.ANTI_AIR_CUTIN.find((v) => v.id === params.cutInId);
  if (cutIn) {
    aaci = new AntiAirCutIn(cutIn.id, cutIn.rateBonus, cutIn.c1, cutIn.c2, cutIn.rate);
  }

  const isUnion = params.fleet.isUnion || params.isEnemyUnion;
  const formulaTerms = ShootDownInfo.getStage2FormulaTerms(
    params.ships,
    params.isEnemyFormula,
    isUnion,
    formation,
    aaci,
    params.isAirRaid,
    manualAvoid,
  );
  const rows: Stage2TableRow[] = [];
  // 対潜空襲マスの水上艦など、CI 抽選に参加しない艦には CI を表示しない
  const cutInShips = new Set(filterStage2CutInShips(params.fleet, params.ships));

  let sumAntiAirWeight = 0;
  let sumRate = 0;
  let sumRateDown = 0;
  let sumFix = 0;
  let sumMin = 0;
  let sumTotal = 0;
  let sumExpected = 0;
  let sumAnnihilationRate = 0;
  let canAnnihilateCount = 0;
  let maxSum = 0;

  for (let i = 0; i < params.ships.length; i += 1) {
    const ship = params.ships[i];
    const formula = formulaTerms[i];
    const antiAirWeight = formula.antiAirWeight;
    const rate = formula.rateDown;
    const rateNumeric = 100 * rate;
    const rateDown = Math.floor(params.attackerSlot * rate);
    const fix = formula.fixDown;
    const min = formula.minimumDown;
    const bothSuccess = rateDown + fix + min;
    const patterns: Stage2ShootDownPatterns = {
      bothFail: min,
      fixOnly: fix + min,
      rateOnly: rateDown + min,
      bothSuccess,
    };
    const expected = min + (rateDown + fix) / 2;
    const annihilationRate = params.attackerSlot > 0
      ? [patterns.bothFail, patterns.fixOnly, patterns.rateOnly, patterns.bothSuccess]
        .filter((value) => value >= params.attackerSlot).length * 25
      : 0;

    sumAntiAirWeight += antiAirWeight;
    sumRate += rateNumeric;
    sumRateDown += rateDown;
    sumFix += fix;
    sumMin += min;
    sumTotal += bothSuccess;
    sumExpected += expected;
    sumAnnihilationRate += annihilationRate;
    if (params.attackerSlot > 0 && bothSuccess >= params.attackerSlot) {
      canAnnihilateCount += 1;
    }
    if (bothSuccess > maxSum) {
      maxSum = bothSuccess;
    }

    rows.push({
      shipIndex: i,
      id: ship.data.id,
      data: ship.data,
      isEscort: Boolean(ship.isEscort),
      rate: `${rateNumeric.toFixed(2)}%`,
      rateNumeric,
      rateDown,
      fix,
      min,
      sum: bothSuccess,
      antiAirWeight,
      shipAntiAirBonus: ship.antiAirBonus,
      isEnemy: ship instanceof Enemy,
      patterns,
      expected,
      annihilationRate,
      cutInIds: cutInShips.has(ship) ? getShipCutInIds(ship) : [],
      formula,
      itemFormulas: buildItemFormulaRows(ship),
    });
  }

  const shipCount = rows.length;
  const summary: Stage2Summary = shipCount > 0
    ? {
      shipCount,
      avgAntiAirWeight: sumAntiAirWeight / shipCount,
      avgRate: sumRate / shipCount,
      avgRateDown: sumRateDown / shipCount,
      avgFix: sumFix / shipCount,
      avgMin: sumMin / shipCount,
      avgSum: sumTotal / shipCount,
      avgExpected: sumExpected / shipCount,
      annihilationRate: sumAnnihilationRate / shipCount,
      canAnnihilateCount,
      maxSum,
    }
    : { ...EMPTY_SUMMARY };

  const fleetAntiAirFormula = params.fleet.getFleetAntiAirFormula(formation, manualAvoid);
  const fleetAntiAirShips: Stage2FleetAntiAirShipRow[] = params.ships.map((ship, i) => {
    const contrib = fleetAntiAirFormula.shipContributions[i] ?? {
      antiAirBonus: ship.antiAirBonus,
      itemBonusAntiAir: 0,
      total: ship.antiAirBonus,
    };
    return {
      shipIndex: i,
      id: ship.data.id,
      data: ship.data,
      isEnemy: ship instanceof Enemy,
      isEscort: Boolean(ship.isEscort),
      antiAirBonus: contrib.antiAirBonus,
      itemBonusAntiAir: contrib.itemBonusAntiAir,
      total: contrib.total,
    };
  });

  return {
    rows,
    summary,
    fleetAntiAir: fleetAntiAirFormula.result.toFixed(2),
    fleetAntiAirBreakdown: {
      formula: fleetAntiAirFormula,
      ships: fleetAntiAirShips,
    },
    adj1,
    adj2,
  };
}

/** 対空 CI 一覧テーブル＆ドーナツ用の内訳を構築する */
export function buildAntiAirCutInBreakdown(
  fleet: Fleet | EnemyFleet,
  ships: readonly (Ship | Enemy)[],
  noneLabel: string,
): AntiAirCutInBreakdown {
  const rows: AntiAirCutInBreakdownRow[] = [];
  const eligibleShips = filterStage2CutInShips(fleet, ships);

  for (let i = 0; i < eligibleShips.length; i += 1) {
    const ship = eligibleShips[i];
    const shipIndex = ships.indexOf(ship);
    for (let j = 0; j < ship.antiAirCutIn.length; j += 1) {
      const cutIn = ship.antiAirCutIn[j];
      const master = Const.ANTI_AIR_CUTIN.find((v) => v.id === cutIn.id);
      rows.push({
        shipIndex,
        id: ship.data.id,
        data: ship.data,
        isEnemy: ship instanceof Enemy,
        cutInId: cutIn.id,
        remarks: master?.remarks ?? '',
        fix: cutIn.fixCorrA + cutIn.fixCorrB,
        variable: cutIn.rateCorr,
        rate: 0,
        color: NONE_CUTIN_COLOR,
      });
    }
  }

  rows.sort((a, b) => getCutInPriorityIndex(a.cutInId) - getCutInPriorityIndex(b.cutInId));

  const cutIns = fleet.allAntiAirCutIn;
  const borders = fleet.shootDownList.map((v) => v.border);
  let sumRate = 0;
  if (rows.length === cutIns.length) {
    for (let i = 0; i < cutIns.length; i += 1) {
      const rate = 100 * borders[i] - sumRate;
      sumRate += rate;
      rows[i].rate = roundCutInRate(rate);
    }
  }

  const colorMap = buildCutInColorMap(
    buildAntiAirCutInOptions(fleet, noneLabel).map((opt) => opt.value),
  );
  // オプション構築時に含まれなかった ID にも一貫した色を補完する
  const missingIds = rows.map((r) => r.cutInId).filter((id) => !colorMap.has(id));
  if (missingIds.length > 0) {
    const fallbackMap = buildCutInColorMap(Array.from(new Set([...colorMap.keys(), ...missingIds])));
    fallbackMap.forEach((value, key) => {
      if (!colorMap.has(key)) colorMap.set(key, value);
    });
  }

  const noneRate = Math.max(0, 100 - sumRate);
  rows.push({
    shipIndex: -1,
    id: 0,
    data: null,
    isEnemy: false,
    cutInId: 0,
    remarks: '',
    fix: 1,
    variable: 1,
    rate: roundCutInRate(noneRate),
    color: NONE_CUTIN_COLOR,
  });

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    row.color = colorMap.get(row.cutInId) ?? NONE_CUTIN_COLOR;
  }

  return {
    rows,
    totalCutInRate: Math.floor(10 * sumRate) / 10,
    hasCutIn: rows.length > 1,
  };
}
