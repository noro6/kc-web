import type AirCalcResult from '@/classes/airCalcResult';
import {
  getAirstrikeTerms,
  summarizeDamageDistribution,
  type AirstrikeOptions,
} from '@/classes/aerialCombat/airstrikeDamage';
import AerialFirePowerCalculator, {
  type AirstrikeSupportBreakdownTerm,
  type AswSupportPowerBreakdown,
  type FirePowerCalcArgs,
} from '@/classes/aerialCombat/powerCalculator';
import CommonCalc from '@/classes/commonCalc';
import Const, { AIR_STATE, FLEET_TYPE } from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type Item from '@/classes/item/item';

export interface SelectOption {
  value: string;
  label: string;
}

export const AMMO_OPTIONS: readonly SelectOption[] = [
  { value: '1', label: '～50%' },
  { value: '0.9', label: '45%' },
  { value: '0.8', label: '40%' },
  { value: '0.7', label: '35%' },
  { value: '0.6', label: '30%' },
  { value: '0.5', label: '25%' },
  { value: '0.4', label: '20%' },
  { value: '0.3', label: '15%' },
  { value: '0.2', label: '10%' },
  { value: '0.1', label: '5%' },
];

export const CONTACT_OPTIONS: readonly SelectOption[] = [
  { value: '1', label: '-' },
  { value: '1.2', label: '120%' },
  { value: '1.17', label: '117%' },
  { value: '1.12', label: '112%' },
];

export function floor2(value: number): number {
  return value ? Math.floor(100 * value) / 100 : 0;
}

export function getArmorRange(actualArmor: number): { min: number; max: number } {
  return {
    min: floor2(actualArmor * 0.7),
    max: floor2(actualArmor * 1.3 - 0.6),
  };
}

export function formatDamageRange(
  minDamage: number,
  maxDamage: number,
  proportionalLabel: string,
  opts?: { minZeroAsZero?: boolean; maxZeroEmpty?: boolean },
): string {
  if (maxDamage === 0) return opts?.maxZeroEmpty ? '' : proportionalLabel;
  if (minDamage > 0) return `${minDamage} ~ ${maxDamage}`;
  return `${opts?.minZeroAsZero ? 0 : proportionalLabel} ~ ${maxDamage}`;
}

export function getDamageRangeForPower(
  power: number,
  armor: number,
  ammoRate: number,
  proportionalLabel: string,
): string {
  if (!power) return '-';
  const range = getArmorRange(armor);
  const maxDmg = Math.floor((power - range.min) * ammoRate);
  const minDmg = Math.floor((power - range.max) * ammoRate);
  if (maxDmg <= 0) return proportionalLabel;
  if (minDmg <= 0) return `${proportionalLabel} ~ ${maxDmg}`;
  return `${minDmg} ~ ${maxDmg}`;
}

export interface ItemSlotPresets {
  full: number;
  max: number;
  avg: number;
  min: number;
}

export function summarizeSlotHistogram(histogram: readonly number[]): { min: number; max: number; avg: number } | null {
  let total = 0;
  let weightedSum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (let slot = 0; slot < histogram.length; slot += 1) {
    const count = histogram[slot] || 0;
    if (count <= 0) continue;
    total += count;
    weightedSum += slot * count;
    if (slot < min) min = slot;
    if (slot > max) max = slot;
  }
  if (total <= 0) return null;
  return {
    min,
    max,
    avg: Math.round(weightedSum / total),
  };
}

export function getItemBattleHistogram(item: Item, battleIndex?: number): readonly number[] {
  if (battleIndex !== undefined) {
    const hist = item.battleSlotHistograms?.[battleIndex];
    if (!hist?.length) return [];
    const total = hist.reduce((acc, v) => acc + (v || 0), 0);
    return total > 0 ? hist : [];
  }
  return item.slotHistogram ?? [];
}

export function getItemSlotPresets(item: Item, battleIndex?: number): ItemSlotPresets {
  const full = item.fullSlot;
  if (!item.data.isPlane) {
    return { full, max: full, avg: full, min: full };
  }
  const hist = getItemBattleHistogram(item, battleIndex);
  const summary = summarizeSlotHistogram(hist);
  if (summary) {
    return {
      full,
      max: summary.max,
      avg: summary.avg,
      min: summary.min,
    };
  }
  return { full, max: full, avg: full, min: full };
}

export interface AirstrikeSummaryPower {
  typeMultiplier: number;
  finalPower: number;
}

export function getAirstrikeSummaryPowers(
  options: AirstrikeOptions,
  slot: number,
): AirstrikeSummaryPower[] {
  if (!options.item.data.isAttacker || slot <= 0) return [];
  const terms = getAirstrikeTerms(options, new Enemy(), slot);
  return terms.map((term) => ({
    typeMultiplier: term.pre.typeMultiplier,
    finalPower: term.post.finalFirePower,
  }));
}

export function formatPowerList(values: readonly number[]): string {
  return values.map((v) => String(floor2(v))).join(' / ');
}

export interface AirstrikeSupportParams {
  item: Item;
  slot: number;
  isCritical: boolean;
  multipliers: readonly number[];
  enemies: readonly Enemy[];
}

export type AirstrikeSupportTerm = AirstrikeSupportBreakdownTerm;

export interface AirstrikeSupportRow {
  enemy: Enemy;
  disabledAsw: boolean;
  emptyPower: boolean;
  minDamage: number;
  maxDamage: number;
  death: number;
  taiha: number;
  chuha: number;
}

export interface AirstrikeSupportResult {
  powerTexts: string[];
  terms: AirstrikeSupportTerm[];
  rows: AirstrikeSupportRow[];
}

function buildSupportArgs(item: Item, slot: number, isCritical: boolean, multipliers: readonly number[]): FirePowerCalcArgs {
  return {
    item,
    slot,
    defense: new Enemy(),
    isAirbaseMode: false,
    isCritical,
    isUnion: false,
    fleetType: FLEET_TYPE.SINGLE,
    criticalBonus: 1,
    contactBonus: 1,
    unionBonus: 1,
    rikuteiBonus: 1,
    manualAfterCapBonus: 1,
    multipliers: [...multipliers],
  };
}

export function calculateAirstrikeSupport(params: AirstrikeSupportParams): AirstrikeSupportResult {
  const { item, slot, isCritical, multipliers, enemies } = params;
  const emptyPower = !item.data.isAttacker || slot <= 0 || (item.data.torpedo <= 0 && item.data.bomber <= 0);
  if (emptyPower) {
    const rows: AirstrikeSupportRow[] = multipliers.length
      ? enemies.map((enemy) => ({
        enemy,
        disabledAsw: enemy.isSubmarine,
        emptyPower: true,
        minDamage: 0,
        maxDamage: 0,
        death: 0,
        taiha: 0,
        chuha: 0,
      }))
      : [];
    return { powerTexts: [], terms: [], rows };
  }

  const args = buildSupportArgs(item, slot, isCritical, multipliers);
  const { powers, terms } = AerialFirePowerCalculator.getAirstrikeSupportBreakdown(item, slot, args, false, 1);
  const powerTexts = powers.map((v, i) => `${floor2(v.power)} (×${args.multipliers[i]})`);

  if (!multipliers.length || !enemies.length) {
    return { powerTexts, terms, rows: [] };
  }

  const rows: AirstrikeSupportRow[] = enemies.map((enemy) => {
    const dist = CommonCalc.getDamageDistribution(powers, enemy.actualArmor, 1, enemy.data.hp, true);
    const summary = summarizeDamageDistribution(dist, enemy.data.hp);
    return {
      enemy,
      disabledAsw: enemy.isSubmarine,
      emptyPower: false,
      ...summary,
    };
  });

  return { powerTexts, terms, rows };
}

export function getAirstrikeSupportSlotPreview(item: Item, isCritical: boolean): string {
  if (!item.data.isAttacker || item.fullSlot <= 0) return '';
  if (item.data.torpedo <= 0 && item.data.bomber <= 0) return '';
  const multipliers = item.data.isTorpedoAttacker ? [0.8, 1.5] : [1];
  const args = buildSupportArgs(item, item.fullSlot, isCritical, multipliers);
  const powers = AerialFirePowerCalculator.getAirstrikeSupportPower(item, item.fullSlot, args, false, 1);
  return formatPowerList(powers.map((v) => v.power));
}

export interface AswSupportParams {
  asw: number;
  slot: number;
  armorDeBuff: number;
  isCritical: boolean;
  enemies: readonly Enemy[];
  sortByArmor: boolean;
}

export type AswSupportPowerEntry = AswSupportPowerBreakdown;

export interface AswSupportRow {
  enemy: Enemy;
  effectiveArmor: number;
  emptyPower: boolean;
  minDamage: number;
  maxDamage: number;
  death: number;
  taiha: number;
  chuha: number;
}

export interface AswSupportResult {
  basePower: number;
  postCapPower: number;
  powers: AswSupportPowerEntry[];
  powerTexts: string[];
  rows: AswSupportRow[];
}

export function calculateAswSupport(params: AswSupportParams): AswSupportResult {
  const { asw, slot, armorDeBuff, isCritical, enemies, sortByArmor } = params;
  const debuff = Math.min(armorDeBuff, 0);
  const emptyPower = slot <= 0 || asw <= 0;

  let basePower = 0;
  let postCapPower = 0;
  let powers: AswSupportPowerEntry[] = [];
  let powerTexts: string[] = [];
  let rows: AswSupportRow[];

  if (emptyPower) {
    rows = enemies.map((enemy) => ({
      enemy,
      effectiveArmor: Math.max(enemy.actualArmor + debuff, 1),
      emptyPower: true,
      minDamage: 0,
      maxDamage: 0,
      death: 0,
      taiha: 0,
      chuha: 0,
    }));
  } else {
    const breakdown = AerialFirePowerCalculator.getAswSupportBreakdown(asw, slot, isCritical);
    basePower = breakdown.basePower;
    postCapPower = breakdown.postCapPower;
    powers = breakdown.powers;
    powerTexts = powers.map((v) => `${floor2(v.power)}(${100 * v.rate}%)`);
    rows = enemies.map((enemy) => {
      const effectiveArmor = Math.max(enemy.actualArmor + debuff, 1);
      const dist = CommonCalc.getDamageDistribution(powers, effectiveArmor, 1, enemy.data.hp, true);
      const summary = summarizeDamageDistribution(dist, enemy.data.hp);
      return {
        enemy,
        effectiveArmor,
        emptyPower: false,
        ...summary,
      };
    });
  }

  if (sortByArmor) {
    rows.sort((a, b) => {
      if (a.enemy.data.armor !== b.enemy.data.armor) {
        return a.enemy.data.armor - b.enemy.data.armor;
      }
      return b.enemy.data.hp - a.enemy.data.hp;
    });
  }

  return { basePower, postCapPower, powers, powerTexts, rows };
}

export function collectBattleSubmarineIds(battleFleets: readonly EnemyFleet[]): Set<number> {
  const ids = new Set<number>();
  for (let i = 0; i < battleFleets.length; i += 1) {
    const { enemies } = battleFleets[i];
    for (let j = 0; j < enemies.length; j += 1) {
      const enemy = enemies[j];
      if (enemy.isSubmarine && enemy.data.id > 0) {
        ids.add(enemy.data.id);
      }
    }
  }
  return ids;
}

export function getAswSupportSlotPreview(item: Item, isCritical: boolean): string {
  if (!Const.ENABLED_ASW_SUPPORT.includes(item.data.apiTypeId)) return '';
  if (item.fullSlot <= 0 || item.data.asw <= 0) return '';
  const powers = AerialFirePowerCalculator.getAswSupportFirePowers(item.data.asw, item.fullSlot, isCritical);
  if (!powers.length) return '';
  const min = Math.min(...powers.map((v) => v.power));
  const max = Math.max(...powers.map((v) => v.power));
  return `${floor2(min)} ~ ${floor2(max)}`;
}

export interface FinalAirStateSnapshot {
  stateValue: number;
  stateText: string;
  rate: number;
  airPower: number;
  isSupport: boolean;
  battleIndex: number;
}

export interface AirStateChangeSummary {
  before: FinalAirStateSnapshot;
  after: FinalAirStateSnapshot;
  stateChanged: boolean;
  worsened: boolean;
  improved: boolean;
  airPowerDiff: number;
  rateDiff: number;
}

export type FleetDetailTarget =
  | { kind: 'fleet'; fleetIndex: number }
  | { kind: 'union' };

export function extractFinalAirState(
  result: AirCalcResult | undefined,
  options: { isSupport: boolean; supportAirPower?: number; battleIndex: number },
): FinalAirStateSnapshot | null {
  if (!result) return null;
  if (!options.isSupport) {
    const stateValue = result.airState.value;
    if (stateValue === AIR_STATE.NONE) return null;
    return {
      stateValue,
      stateText: result.airState.text,
      rate: Math.round(result.rates[stateValue] ?? 0),
      airPower: Math.round(result.avgAirPower ?? 0),
      isSupport: false,
      battleIndex: options.battleIndex,
    };
  }

  const supportRates = result.supportRates.slice(0, 5);
  const totalRate = supportRates.reduce((acc, v) => acc + (v || 0), 0);
  if (totalRate <= 0 && (result.avgEnemySupportAirPower ?? 0) <= 0) return null;

  let bestState = 0;
  let bestRate = supportRates[0] ?? 0;
  for (let i = 1; i < supportRates.length; i += 1) {
    const r = supportRates[i] ?? 0;
    if (r > bestRate) {
      bestRate = r;
      bestState = i;
    }
  }
  const info = Const.AIR_STATUS.find((v) => v.value === bestState);
  return {
    stateValue: bestState,
    stateText: info?.text ?? '喪失',
    rate: Math.round(bestRate),
    airPower: Math.round(options.supportAirPower ?? 0),
    isSupport: true,
    battleIndex: options.battleIndex,
  };
}

export function compareAirStateSnapshots(
  before: FinalAirStateSnapshot | null,
  after: FinalAirStateSnapshot | null,
): AirStateChangeSummary | null {
  if (!before || !after) return null;
  const stateChanged = before.stateValue !== after.stateValue;
  return {
    before,
    after,
    stateChanged,
    worsened: stateChanged && after.stateValue > before.stateValue,
    improved: stateChanged && after.stateValue < before.stateValue,
    airPowerDiff: after.airPower - before.airPower,
    rateDiff: after.rate - before.rate,
  };
}

export function resolveFleetDetailShipLocation(
  target: FleetDetailTarget,
  displayShipIndex: number,
  mainFleetShipCount: number,
): { realFleetIndex: number; realShipIndex: number } | null {
  if (displayShipIndex < 0) return null;
  if (target.kind === 'fleet') {
    return { realFleetIndex: target.fleetIndex, realShipIndex: displayShipIndex };
  }
  if (displayShipIndex < mainFleetShipCount) {
    return { realFleetIndex: 0, realShipIndex: displayShipIndex };
  }
  return { realFleetIndex: 1, realShipIndex: displayShipIndex - mainFleetShipCount };
}
