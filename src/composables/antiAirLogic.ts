import AntiAirCutIn from '@/classes/aerialCombat/antiAirCutIn';
import ShootDownInfo from '@/classes/aerialCombat/shootDownInfo';
import Const, { type AvoidType, type Formation } from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';

export interface AntiAirCutInOption {
  value: number;
  text: string;
  rate: number;
  detail: string;
  label: string;
}

export interface Stage2TableRow {
  id: number;
  data: ShipMaster | EnemyMaster;
  rate: string;
  rateDown: number;
  fix: number;
  min: number;
  sum: number;
  antiAirWeight: number;
  isEnemy: boolean;
}

export interface AntiAirCutInBreakdownRow {
  id: number;
  cutInId: number;
  fix: number;
  variable: number;
  rate: number;
  color: string;
}

export interface AntiAirCutInBreakdown {
  rows: AntiAirCutInBreakdownRow[];
  totalCutInRate: number;
}

function roundCutInRate(rate: number): number {
  return Math.floor(10 * rate) / 10
    || Math.floor(100 * rate) / 100
    || Math.floor(1000 * rate) / 1000;
}

/** 対空 CI セレクトの選択肢（不発含む・重複 CI ID 合算）を構築する */
export function buildAntiAirCutInOptions(
  fleet: Fleet | EnemyFleet,
  noneLabel: string,
): AntiAirCutInOption[] {
  const items: { text: string; value: number; rate: number; detail: string }[] = [
    { text: noneLabel, value: 0, rate: 0, detail: '' },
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
      });
    }
  }

  items[0].rate = Math.max(0, 100 - sumRate);

  return items.map((d) => ({
    ...d,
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

export interface Stage2CalcResult {
  rows: Stage2TableRow[];
  fleetAntiAir: string;
  adj1: number;
  adj2: number;
}

/** 対空砲火（Stage 2）撃墜数テーブルと艦隊防空値を算出する */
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
  const stage2 = ShootDownInfo.getStage2(
    params.ships,
    params.isEnemyFormula,
    isUnion,
    formation,
    aaci,
    params.isAirRaid,
    manualAvoid,
  );
  const d = stage2[stage2.length - 1];
  const rows: Stage2TableRow[] = [];

  for (let i = 0; i < params.ships.length; i += 1) {
    const ship = params.ships[i];
    const antiAirWeight = d.antiAirWeightList[i] ?? 0;
    const rate = d.rateDownList[i] ?? 0;
    const rateDown = Math.floor(params.attackerSlot * rate);
    const fix = d.fixDownList[i] ?? 0;
    const min = d.minimumDownList[i] ?? 0;
    rows.push({
      id: ship.data.id,
      data: ship.data,
      rate: `${(100 * rate).toFixed(2)}%`,
      rateDown,
      fix,
      min,
      sum: rateDown + fix + min,
      antiAirWeight,
      isEnemy: ship instanceof Enemy,
    });
  }

  return {
    rows,
    fleetAntiAir: params.fleet.getFleetAntiAir(formation, manualAvoid).toFixed(2),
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

  for (let i = 0; i < ships.length; i += 1) {
    const ship = ships[i];
    for (let j = 0; j < ship.antiAirCutIn.length; j += 1) {
      const cutIn = ship.antiAirCutIn[j];
      rows.push({
        id: ship.data.id,
        cutInId: cutIn.id,
        fix: cutIn.fixCorrA + cutIn.fixCorrB,
        variable: cutIn.rateCorr,
        rate: 0,
        color: '#808080',
      });
    }
  }

  const priorities = Const.ANTI_AIR_CUT_IN_PRIORITIES;
  rows.sort((a, b) => {
    const indexA = priorities.indexOf(a.cutInId);
    const indexB = priorities.indexOf(b.cutInId);
    return (indexA >= 0 ? indexA : 99) - (indexB >= 0 ? indexB : 99);
  });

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

  const optionCount = Math.max(1, buildAntiAirCutInOptions(fleet, noneLabel).length);
  const colors: string[] = ['rgba(164,164,164,0.7)'];
  const colorCorr = Math.floor(360 / optionCount);
  for (let i = 0; i < Const.ANTI_AIR_CUTIN.length; i += 1) {
    colors.push('hsla(180,100%,60%,0.5)');
  }

  const doneIds: number[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const id = rows[i].cutInId;
    if (!doneIds.includes(id)) {
      colors[id] = `hsla(${218 - colorCorr * doneIds.length},85%,70%,0.7)`;
      doneIds.push(id);
    }
  }

  const noneRate = Math.max(0, 100 - sumRate);
  rows.push({
    id: 0,
    cutInId: 0,
    fix: 1,
    variable: 1,
    rate: roundCutInRate(noneRate),
    color: colors[0],
  });

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (colors[row.cutInId]) {
      row.color = colors[row.cutInId];
    }
  }

  return {
    rows,
    totalCutInRate: Math.floor(10 * sumRate) / 10,
  };
}
