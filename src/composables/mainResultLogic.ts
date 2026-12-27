import type AirCalcResult from '@/classes/airCalcResult';
import type Airbase from '@/classes/airbase/airbase';
import CommonCalc from '@/classes/commonCalc';
import { AB_MODE, AIR_STATE, SUPPORT_TYPE } from '@/classes/const';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type FleetInfo from '@/classes/fleet/fleetInfo';
import type Ship from '@/classes/fleet/ship';

export interface RemainingResourceEntry {
  value: number;
  level: 0 | 1 | 2 | 3 | 4 | 5;
  corrText: string;
}

export interface RemainingFuelAndAmmo {
  fuel: RemainingResourceEntry;
  ammo: RemainingResourceEntry;
}

export interface AirbaseWaveRow {
  text: string;
  result: AirCalcResult;
  baseIndex: number;
  wave: 1 | 2;
}

export type AirStateBadgeVariant = 'as-plus' | 'as' | 'ap' | 'ad' | 'ai' | 'neutral';

export interface SupportFleetRow {
  number: number;
  typeName: string;
  airPower: number;
  aswAirPower: number;
  enemyAirPower: string;
  avgEnemyAirPower: number;
  enemyBorders: number[];
  rates: number[];
  isMainFleet: boolean;
  hasAirOrAswSupport: boolean;
}

export function getAirStateBadgeVariant(stateVal: number): AirStateBadgeVariant {
  if (stateVal === AIR_STATE.KAKUHO) return 'as-plus';
  if (stateVal === AIR_STATE.YUSEI) return 'as';
  if (stateVal === AIR_STATE.KINKO) return 'ap';
  if (stateVal === AIR_STATE.RESSEI) return 'ad';
  if (stateVal === AIR_STATE.SOSHITSU) return 'ai';
  return 'neutral';
}

export function getDeathRateSeverity(rate: number): 0 | 1 | 2 | 3 {
  if (rate <= 0) return 0;
  if (rate < 10) return 1;
  if (rate < 30) return 2;
  return 3;
}

export function calcRemainingRatio(remaining: number, initial: number): number {
  if (initial <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((remaining / initial) * 100)));
}

export interface SlotRangeSummary {
  fullSlot: number;
  avg: number;
  min: number;
  p10: number;
  median: number;
  p90: number;
  max: number;
  hasDistribution: boolean;
  /** 0..100 の位置（%、小数第 1 位丸め） */
  minPct: number;
  p10Pct: number;
  avgPct: number;
  p90Pct: number;
  maxPct: number;
}

function clampValue(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function toSlotPct(value: number, fullSlot: number): number {
  if (fullSlot <= 0) return 0;
  return Math.round(clampValue((value / fullSlot) * 100, 0, 100) * 10) / 10;
}

export function computeSlotRangeSummary(
  histogram: readonly number[] | undefined,
  fullSlot: number,
  avg: number,
  fallbackMin?: number,
  fallbackMax?: number,
): SlotRangeSummary {
  if (fullSlot <= 0) {
    return {
      fullSlot: 0,
      avg: 0,
      min: 0,
      p10: 0,
      median: 0,
      p90: 0,
      max: 0,
      hasDistribution: false,
      minPct: 0,
      p10Pct: 0,
      avgPct: 0,
      p90Pct: 0,
      maxPct: 0,
    };
  }

  let total = 0;
  let min = fullSlot;
  let max = 0;
  if (histogram) {
    for (let slot = 0; slot < histogram.length; slot += 1) {
      const count = histogram[slot] ?? 0;
      if (count > 0) {
        total += count;
        if (slot < min) min = slot;
        if (slot > max) max = slot;
      }
    }
  }

  let p10: number;
  let median: number;
  let p90: number;
  let hasDistribution: boolean;
  const clampedAvg = clampValue(avg, 0, fullSlot);

  if (total > 0 && histogram) {
    const pickQuantile = (q: number): number => {
      const threshold = total * q;
      let cumulative = 0;
      for (let slot = 0; slot < histogram.length; slot += 1) {
        const count = histogram[slot] ?? 0;
        if (count > 0) {
          cumulative += count;
          if (cumulative >= threshold) return slot;
        }
      }
      return max;
    };
    p10 = pickQuantile(0.1);
    median = pickQuantile(0.5);
    p90 = pickQuantile(0.9);
    hasDistribution = true;
  } else {
    min = fallbackMin !== undefined ? clampValue(fallbackMin, 0, fullSlot) : clampedAvg;
    max = fallbackMax !== undefined ? clampValue(fallbackMax, min, fullSlot) : clampedAvg;
    p10 = min;
    median = clampedAvg;
    p90 = max;
    hasDistribution = false;
  }

  return {
    fullSlot,
    avg: clampedAvg,
    min,
    p10,
    median,
    p90,
    max,
    hasDistribution,
    minPct: toSlotPct(min, fullSlot),
    p10Pct: toSlotPct(p10, fullSlot),
    avgPct: toSlotPct(clampedAvg, fullSlot),
    p90Pct: toSlotPct(p90, fullSlot),
    maxPct: toSlotPct(max, fullSlot),
  };
}

export function getDominantRateIndex(rates: readonly number[]): number {
  let maxVal = 0;
  let maxIdx = -1;
  const len = Math.min(rates.length, 5);
  for (let i = 0; i < len; i += 1) {
    const val = rates[i] ?? 0;
    if (val > maxVal) {
      maxVal = val;
      maxIdx = i;
    }
  }
  return maxIdx;
}

export function getFuelWarningLevel(value: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (value <= 10) return 5;
  if (value <= 20) return 4;
  if (value <= 30) return 3;
  if (value <= 50) return 2;
  if (value < 75) return 1;
  return 0;
}

export function getAmmoWarningLevel(value: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (value <= 15) return 5;
  if (value <= 25) return 4;
  if (value <= 35) return 3;
  if (value <= 40) return 2;
  if (value < 50) return 1;
  return 0;
}

/** 各戦闘開始時点の残燃料・残弾薬（先頭は 100% / 100%）と補正表示テキストを返す */
export function calculateRemainingFuelAndAmmo(consumptions: readonly number[][]): RemainingFuelAndAmmo[] {
  const values: [number, number][] = [[100, 100]];
  for (let i = 0; i < consumptions.length - 1; i += 1) {
    const prev = values[i];
    values.push([
      Math.max(prev[0] - (consumptions[i][0] ?? 0), 0),
      Math.max(prev[1] - (consumptions[i][1] ?? 0), 0),
    ]);
  }
  return values.map(([fuel, ammo]) => ({
    fuel: {
      value: fuel,
      level: getFuelWarningLevel(fuel),
      corrText: fuel < 75 ? `${75 - fuel}` : '',
    },
    ammo: {
      value: ammo,
      level: getAmmoWarningLevel(ammo),
      corrText: ammo < 50 ? `× ${(ammo * 2) / 100}` : '',
    },
  }));
}

/** 艦隊全体の燃料・弾薬消費予測（Ship インスタンスは変更しない） */
export function calculateFleetResourceConsumption(
  ships: readonly Ship[],
  consumptions: readonly number[][],
): [number, number] {
  const activeShips = ships.filter((v) => v.isActive && !v.isEmpty);
  let sumFuel = 0;
  let sumAmmo = 0;

  for (let s = 0; s < activeShips.length; s += 1) {
    const ship = activeShips[s];
    const { fuel, ammo } = ship.data;
    let consumptionFuel = 0;
    let consumptionAmmo = 0;

    for (let i = 0; i < consumptions.length; i += 1) {
      const fuelRate = (consumptions[i][0] ?? 0) / 100;
      const ammoRate = (consumptions[i][1] ?? 0) / 100;
      if (fuelRate) consumptionFuel += Math.max(Math.floor(fuel * fuelRate), 1);
      if (ammoRate) consumptionAmmo += Math.max(Math.floor(ammo * ammoRate), 1);
    }

    const marriageRate = ship.level > 99 ? 0.85 : 1;
    if (consumptionFuel) {
      const raw = consumptionFuel < fuel ? consumptionFuel : fuel;
      sumFuel += Math.max(Math.floor(raw * marriageRate), 1);
    }
    if (consumptionAmmo) {
      const raw = consumptionAmmo < ammo ? consumptionAmmo : ammo;
      sumAmmo += Math.max(Math.floor(raw * marriageRate), 1);
    }
  }

  return [sumFuel, sumAmmo];
}

/** 出撃中の基地航空隊の資源消費合計 [fuel, ammo, steel, bauxite] */
export function calculateAirbaseResourceConsumption(
  airbases: readonly Airbase[],
): [number, number, number, number] {
  let fuel = 0;
  let ammo = 0;
  let steel = 0;
  let bauxite = 0;
  for (let i = 0; i < airbases.length; i += 1) {
    const ab = airbases[i];
    if (ab.mode === AB_MODE.BATTLE) {
      fuel += ab.fuel + ab.totalSupplyFuel;
      ammo += ab.ammo;
      steel += ab.totalUsedSteel;
      bauxite += ab.totalSupplyBauxite;
    }
  }
  return [fuel, ammo, steel, bauxite];
}

/** 指定戦闘へ派遣中の基地航空隊フェーズ一覧 */
export function buildAirbaseWaveResults(
  airbases: readonly Airbase[],
  battleIndex: number,
  formatLabel: (baseNumber: number, wave: number) => string,
): AirbaseWaveRow[] {
  const rows: AirbaseWaveRow[] = [];
  for (let i = 0; i < airbases.length; i += 1) {
    const ab = airbases[i];
    if (ab.mode !== AB_MODE.BATTLE) continue;
    if (ab.battleTarget[0] === battleIndex) {
      rows.push({ text: formatLabel(i + 1, 1), result: ab.resultWave1, baseIndex: i, wave: 1 });
    }
    if (ab.battleTarget[1] === battleIndex) {
      rows.push({ text: formatLabel(i + 1, 2), result: ab.resultWave2, baseIndex: i, wave: 2 });
    }
  }
  return rows;
}

/** 支援艦隊テーブルの行データを生成する */
export function buildSupportFleetRows(
  fleetInfo: FleetInfo,
  enemyFleet: EnemyFleet | undefined,
  translateSupportType: (key: string) => string,
  disabledAswText: string,
  battleIndex?: number,
): SupportFleetRow[] {
  const rows: SupportFleetRow[] = [];
  const mainIndex = fleetInfo.mainFleetIndex;

  for (let i = 0; i < fleetInfo.fleets.length; i += 1) {
    const fleet = fleetInfo.fleets[i];
    const isMainFleet = i === mainIndex || (fleetInfo.isUnion && mainIndex <= 1 && i <= 1);
    const types = fleet.supportTypes;
    const needResult = types.includes(SUPPORT_TYPE.AIRSTRIKE) || types.includes(SUPPORT_TYPE.ANTI_SUBMARINE);
    const result = battleIndex !== undefined
      ? fleet.results[battleIndex]
      : fleet.results.find((v) => v.supportRates.some((w) => w > 0));

    let rates = needResult && result ? result.supportRates.map((v) => Math.round(10 * v) / 10) : [0, 0, 0, 0, 0];
    const avg = needResult && result ? Math.round(result.avgEnemySupportAirPower) : 0;
    const enemyBorders = avg ? CommonCalc.getAirStatusBorder(avg).slice(0, 4) : [];
    let enemyAirPower = avg ? `${avg}（ ${enemyBorders.join(' / ')} ）` : '';

    if (enemyFleet && !enemyFleet.isAswSupportCell && types.length === 1 && fleet.enabledAswSupport) {
      enemyAirPower = disabledAswText;
      rates = [0, 0, 0, 0, 0];
    }

    rows.push({
      number: i + 1,
      typeName: fleet.getSupportTypeNames().map(translateSupportType).join(' / '),
      airPower: fleet.supportAirPower,
      aswAirPower: fleet.supportAswAirPower,
      enemyAirPower,
      avgEnemyAirPower: enemyFleet && !enemyFleet.isAswSupportCell && types.length === 1 && fleet.enabledAswSupport ? 0 : avg,
      enemyBorders: enemyFleet && !enemyFleet.isAswSupportCell && types.length === 1 && fleet.enabledAswSupport ? [] : enemyBorders,
      rates: rates.slice(0, 5),
      isMainFleet,
      hasAirOrAswSupport: needResult,
    });
  }

  return rows;
}

/** 連合艦隊・通常艦隊を問わず、クリックされた艦娘の正確な (fleetIndex, shipIndex) を返す */
export function resolveShipLocationInFleetInfo(
  fleetInfo: FleetInfo,
  targetShip: Ship,
): { fleetIndex: number; shipIndex: number } | null {
  for (let fi = 0; fi < fleetInfo.fleets.length; fi += 1) {
    const si = fleetInfo.fleets[fi].ships.indexOf(targetShip);
    if (si >= 0) return { fleetIndex: fi, shipIndex: si };
  }

  const mainFleet = fleetInfo.mainFleet;
  const idx = mainFleet.ships.indexOf(targetShip);
  if (idx < 0) return null;

  if (fleetInfo.isUnion && fleetInfo.mainFleetIndex <= 1) {
    if (targetShip.isEscort) {
      const mainCount = mainFleet.ships.filter((v) => !v.isEscort).length;
      return { fleetIndex: 1, shipIndex: Math.max(0, idx - mainCount) };
    }
    return { fleetIndex: 0, shipIndex: idx };
  }
  return { fleetIndex: fleetInfo.mainFleetIndex, shipIndex: idx };
}
