import Airbase from '../airbase/airbase';
import CommonCalc from '../commonCalc';
import Const, { CAP, FLEET_TYPE, SHIP_TYPE } from '../const';
import Enemy from '../enemy/enemy';
import Ship from '../fleet/ship';
import Item from '../item/item';
import Calculator, {
  type FirePowerCalcArgs,
  type PostCapTerm,
  type PreCapTerm,
  type SlotDist,
} from './powerCalculator';

export interface AirstrikeOptions {
  attacker: Ship | Airbase | Enemy;
  item: Item;
  /** 防御側が連合艦隊かどうか */
  isUnion: boolean;
  /** 防御側（味方）の連合艦隊種別 */
  fleetType?: number;
  isCritical: boolean;
  contactBonus: number;
  rikuteiBonus: number;
  manualAfterCapBonus: number;
  /** 残弾薬補正 */
  ammoRate?: number;
}

export interface AirstrikeDamageRow {
  defense: Ship | Enemy;
  /** none: ダメージ表示対象外（非攻撃機など） / disabledAsw: 対潜攻撃不可 */
  status: 'normal' | 'none' | 'disabledAsw';
  minDamage: number;
  maxDamage: number;
  /** 撃沈・大破・中破率 [%] */
  death: number;
  taiha: number;
  chuha: number;
}

export interface AirstrikeTerm {
  pre: PreCapTerm;
  post: PostCapTerm;
}

function isSubmarine(ship: Ship | Enemy): boolean {
  return ship.data.type === SHIP_TYPE.SS || ship.data.type === SHIP_TYPE.SSV;
}

export interface DamageSummary {
  minDamage: number;
  maxDamage: number;
  /** 撃沈・大破・中破率 [%] */
  death: number;
  taiha: number;
  chuha: number;
}

export function getCriticalBonus(attacker: Ship | Airbase | Enemy, item: Item): number {
  if (attacker instanceof Airbase) return item.getProfCriticalBonus();
  if (attacker instanceof Ship) return attacker.getProfCriticalBonus();
  return 1;
}

/** ダメージ分布から最小・最大ダメージと各損傷率（撃沈・大破・中破）を旧版同一丸めで集計する */
export function summarizeDamageDistribution(
  dist: readonly { damage: number; rate: number }[],
  hp: number,
): DamageSummary {
  if (!dist.length) {
    return { minDamage: 0, maxDamage: 0, death: 0, taiha: 0, chuha: 0 };
  }
  let minDamage = Infinity;
  let maxDamage = 0;
  for (let i = 0; i < dist.length; i += 1) {
    const d = dist[i].damage;
    if (d < minDamage) minDamage = d;
    if (d > maxDamage) maxDamage = d;
  }

  const getRate = (min: number, max: number): number => {
    const matched = dist.filter((v) => v.damage >= min && v.damage < max);
    // 全事象が該当するときは浮動小数の誤差を避けて 100% とする
    const rate = matched.length === dist.length ? 1 : matched.reduce((acc, v) => acc + v.rate, 0);
    return Math.floor(rate * 1000) / 10;
  };
  return {
    minDamage,
    maxDamage,
    death: getRate(hp, Infinity),
    taiha: getRate(Math.ceil(hp * 0.75), hp),
    chuha: getRate(Math.ceil(hp * 0.5), Math.ceil(hp * 0.75)),
  };
}

function createArgs(options: AirstrikeOptions, defense: Ship | Enemy, slot = 0): FirePowerCalcArgs {
  return {
    item: options.item,
    slot,
    defense,
    isUnion: options.isUnion,
    fleetType: options.fleetType ?? FLEET_TYPE.SINGLE,
    isAirbaseMode: options.attacker instanceof Airbase,
    isCritical: options.isCritical,
    criticalBonus: getCriticalBonus(options.attacker, options.item),
    contactBonus: options.contactBonus,
    unionBonus: options.isUnion ? 1.1 : 1,
    rikuteiBonus: options.rikuteiBonus,
    manualAfterCapBonus: options.manualAfterCapBonus,
    multipliers: [1],
  };
}

/** 残機数ヒストグラムを搭載数分布へ変換する。記録がなければ空配列 */
export function histogramToSlotDist(histogram: readonly number[]): SlotDist[] {
  const total = histogram.reduce((acc, v) => acc + (v || 0), 0);
  if (total <= 0) return [];
  const dist: SlotDist[] = [];
  for (let slot = 0; slot < histogram.length; slot += 1) {
    if (histogram[slot] > 0) dist.push({ slot, rate: histogram[slot] / total });
  }
  return dist;
}

/** 改修値・搭載数を差し替えた計算用装備を生成する（航空戦ボーナスは引き継ぐ） */
export function createAirstrikeItem(base: Item, slot: number, remodel: number): Item {
  const item = new Item({ item: base, slot, remodel });
  item.attackerTorpedoBonus = base.attackerTorpedoBonus;
  item.crewTorpedoBonus = base.crewTorpedoBonus;
  item.crewBomberBonus = base.crewBomberBonus;
  return item;
}

/** 陸上偵察機補正の初期値 */
export function getRikuteiBonus(items: readonly Item[]): number {
  if (items.some((v) => v.data.id === 312)) return 1.15;
  if (items.some((v) => v.data.id === 311 || v.data.id === 480)) return 1.12;
  return 1;
}

/** 海域ごとの基地特効倍率 */
export function getAirbaseMapBonus(area: number, items: readonly Item[]): number {
  if (!area) return 1;
  let bonus = 1;
  for (let i = 0; i < Const.AIRBASE_MAP_BONUSES.length; i += 1) {
    const data = Const.AIRBASE_MAP_BONUSES[i];
    if (data.area !== area) continue;
    const count = items.filter((v) => data.items.includes(v.data.id)).length;
    if (!count) continue;
    if (data.once) {
      bonus = data.bonus;
    } else if (data.multi) {
      bonus *= data.bonus ** count;
    } else {
      bonus += data.bonus * count;
    }
  }
  return bonus === 1 ? 1 : Math.floor(10000 * bonus) / 10000;
}

function calculateRow(options: AirstrikeOptions, slotDist: SlotDist[], defense: Ship | Enemy): AirstrikeDamageRow {
  const row: AirstrikeDamageRow = {
    defense, status: 'none', minDamage: 0, maxDamage: 0, death: 0, taiha: 0, chuha: 0,
  };
  const { attacker, item } = options;
  const enabledAsw = attacker instanceof Airbase && item.data.asw >= 7;

  if (isSubmarine(defense)) {
    if (!enabledAsw) {
      row.status = item.data.isAttacker ? 'disabledAsw' : 'none';
      return row;
    }
  } else if (!item.data.isAttacker) {
    return row;
  }

  const args = createArgs(options, defense);
  const powers = attacker instanceof Airbase
    ? Calculator.getAirbaseFirePowers(args, slotDist)
    : Calculator.getAerialFirePowers(args, slotDist);
  const { hp } = defense;
  const dist = CommonCalc.getDamageDistribution(
    powers,
    defense.actualArmor,
    options.ammoRate ?? 1,
    hp,
    defense instanceof Enemy,
  );
  if (!dist.length) return row;

  row.status = 'normal';
  Object.assign(row, summarizeDamageDistribution(dist, hp));
  return row;
}

/** 防御側各艦への被害予測を返却する */
export function calculateAirstrikeRows(
  options: AirstrikeOptions,
  slotDist: SlotDist[],
  defenses: readonly (Ship | Enemy)[],
): AirstrikeDamageRow[] {
  return defenses.map((defense) => calculateRow(options, slotDist, defense));
}

/** 指定搭載数での攻撃力計算の内訳を返却する */
export function getAirstrikeTerms(
  options: AirstrikeOptions,
  defense: Ship | Enemy,
  slot: number,
): AirstrikeTerm[] {
  const args = createArgs(options, defense, slot);
  if (args.isAirbaseMode && isSubmarine(defense)) {
    return Calculator.getAirbasePreCapAswAttackPowers(args).map((pre) => ({
      pre,
      post: Calculator.getAirbasePostCapAswAttackPower(args, pre.baseFirePower, pre.typeMultiplier),
    }));
  }
  const cap = args.isAirbaseMode ? CAP.LBAS : CAP.AS;
  return Calculator.getPreCapTerms(args).flatMap((pre) => (
    Calculator.getPostCapAttackPowers(args, pre.preCapFirePower, cap).map((post) => ({ pre, post }))
  ));
}
