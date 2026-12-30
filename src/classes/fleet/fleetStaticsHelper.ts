import Const from '../const';
import ShipMaster from './shipMaster';
import ShipStock from './shipStock';
import ItemMaster from '../item/itemMaster';
import ItemStock from '../item/itemStock';
import {
  AnalyzeConvertV2,
  AnalyzeItemV2,
  AnalyzeOrigShipV2,
  AnalyzeResultV2,
  AnalyzeShipV2,
  DistStatV2,
  NationalityDistStatV2,
} from '../saveData/userStockShare';

export interface OverallMetricComparison {
  key: string;
  titleKey: string;
  avg: number;
  med: number;
  max: number;
  value: number;
  deviation: number;
  /** 下位からのパーセンタイル (0.0 .. 99.9) */
  percentile: number;
  /** 上位 X.X% (0.1 .. 100.0) */
  topPercent: number;
  decimals?: number;
  unit?: string;
}

export interface AdmiralTitleBadge {
  id: string;
  key: string;
  param?: string;
  paramShipId?: number;
  reasonKey: string;
  reasonParams?: Record<string, string | number>;
  reasonDetailKeys?: string[];
  reasonNatKey?: string;
  reasonTypeIdx?: number;
  icon: string;
  color: string;
}

export interface AdmiralProfileResult {
  metrics: OverallMetricComparison[];
  /** 総合6軸レーダー用パーセンタイル [総EXP, ケッコン, 近代化改修, 補強増設, 装備改修力, 艦隊厚み] */
  radarSixUser: (number | null)[];
  radarSixMedian: number[];
  radarSixTop10: number[];
  /** 実所持装備が1つ以上登録されているか */
  hasItemData: boolean;
  /** 艦種別経験値シェア (%) */
  shipTypeUserShares: number[];
  shipTypeServerShares: number[];
  titles: AdmiralTitleBadge[];
  multiOrigCount: number;
  marriageRate: number;
}

export interface ShipDeviationRow {
  data: ShipMaster;
  origId: number;
  level: number;
  deviation: number;
  color: string;
  isLight: boolean;
  isDark: boolean;
}

export interface FavoriteShipRow {
  data: ShipMaster;
  origId: number;
  maxLevel: number;
  totalLevel: number;
  totalLuck: number;
  totalHp: number;
  totalAsw: number;
  exCount: number;
  ribbonCount: number;
  tasukiCount: number;
  count: number;
  score: number;
  tags: string[];
}

export interface ShipExpRankingRow {
  data: ShipMaster;
  origId: number;
  maxLevel: number;
  count: number;
  totalExp: number;
  serverMaxExpTotal: number;
}

export interface ShipExpDeviationRow {
  data: ShipMaster;
  origId: number;
  maxLevel: number;
  count: number;
  totalExp: number;
  deviation: number;
  color: string;
  isLight: boolean;
  isDark: boolean;
}

export interface RareOrMissingShipRow {
  data: ShipMaster;
  origId: number;
  rate: number;
  topCohortRate: number;
  ownedCount: number;
  maxLevel: number;
}

export interface ItemComparisonRow {
  data: ItemMaster;
  ownedCount: number;
  ownedMaxStar: number;
  ownedMaxStarCount: number;
  serverRate: number;
  serverMaxStarRate: number | null;
  serverAvgRemodel: number | null;
  topCohortRate: number | null;
  topCohortMaxStarRate: number | null;
  topCohortAvgRemodel: number | null;
  rareScore: number;
  gap: number;
}

export interface ConvertDisplaySegment {
  label: string;
  ship: ShipMaster | null;
  rate: number;
  count: number;
  isMulti: boolean;
  color: string;
}

export interface ConvertDisplayRow {
  origId: number;
  base: ShipMaster;
  owners: number;
  multiRate: number;
  segments: ConvertDisplaySegment[];
}

/** 0除算ガード付きの偏差値算出 */
export function calcDeviation(value: number, avg: number, div: number): number {
  if (!Number.isFinite(div) || div <= 0) {
    return 50;
  }
  const dev = ((value - avg) / div) * 10 + 50;
  return Number.isFinite(dev) ? dev : 50;
}

interface FavoriteScoreInput {
  maxLevel: number;
  count: number;
  effectiveLuck: number;
  hpSum: number;
  aswSum: number;
  highAswCount: number;
  exCount: number;
  ribbonCount: number;
  tasukiCount: number;
}

interface AggregatedOrigShip extends FavoriteScoreInput {
  origId: number;
  bestMaster: ShipMaster;
  levelSum: number;
  expSum: number;
}

/** 実所持数が1以上の装備が存在するか判定 */
export function hasAnyOwnedItem(itemStock: readonly ItemStock[]): boolean {
  for (let i = 0; i < itemStock.length; i += 1) {
    const { num } = itemStock[i];
    for (let r = 0; r < num.length; r += 1) {
      if ((num[r] || 0) > 0) return true;
    }
  }
  return false;
}

/** origId 単位で自分の在籍艦娘を集約 */
function aggregateMyShipsByOrig(
  shipStock: readonly ShipStock[],
  shipMasterMap: ReadonlyMap<number, ShipMaster>,
): Map<number, AggregatedOrigShip> {
  const myByOrig = new Map<number, AggregatedOrigShip>();
  for (let i = 0; i < shipStock.length; i += 1) {
    const stock = shipStock[i];
    const master = shipMasterMap.get(stock.id);
    if (!master) continue;
    const origId = master.originalId || master.id;
    const isMarried = stock.level > 99;
    const effLuck = isMarried ? Math.max(0, stock.improvement.luck - 4.5) : stock.improvement.luck;
    const isHighAsw = master.minAsw >= 1 && stock.improvement.asw >= 9;
    let ribbon = 0;
    let tasuki = 0;
    if (stock.spEffectItems) {
      for (let k = 0; k < stock.spEffectItems.length; k += 1) {
        if (stock.spEffectItems[k].kind === 1) ribbon += 1;
        else if (stock.spEffectItems[k].kind === 2) tasuki += 1;
      }
    }

    const cur = myByOrig.get(origId);
    if (!cur) {
      myByOrig.set(origId, {
        origId,
        bestMaster: master,
        maxLevel: stock.level,
        levelSum: stock.level,
        count: 1,
        expSum: stock.exp,
        exCount: stock.releaseExpand ? 1 : 0,
        effectiveLuck: effLuck,
        hpSum: stock.improvement.hp,
        aswSum: stock.improvement.asw,
        highAswCount: isHighAsw ? 1 : 0,
        ribbonCount: ribbon,
        tasukiCount: tasuki,
      });
    } else {
      cur.count += 1;
      cur.levelSum += stock.level;
      cur.expSum += stock.exp;
      if (stock.level > cur.maxLevel || (stock.level === cur.maxLevel && master.version > cur.bestMaster.version)) {
        cur.maxLevel = stock.level;
        cur.bestMaster = master;
      }
      if (stock.releaseExpand) cur.exCount += 1;
      cur.effectiveLuck += effLuck;
      cur.hpSum += stock.improvement.hp;
      cur.aswSum += stock.improvement.asw;
      if (isHighAsw) cur.highAswCount += 1;
      cur.ribbonCount += ribbon;
      cur.tasukiCount += tasuki;
    }
  }
  return myByOrig;
}

/** 偏愛度スコア。ランキングと称号の最終拾い上げで同じ式を使う */
function calcFavoriteScore(entry: FavoriteScoreInput, stat: { av: number; dv: number }): number {
  const lvDev = calcDeviation(entry.maxLevel, stat.av, stat.dv);
  const lvBonus = Math.max(0, (lvDev - 50) * 1.4);
  const marryBonus = entry.maxLevel >= 100 ? 8 + Math.max(0, (entry.maxLevel - 100) * 0.25) : 0;
  const luckBonus = entry.effectiveLuck * 0.65;
  const hpBonus = entry.hpSum * 5;
  const aswBonus = entry.aswSum * 1.2 + entry.highAswCount * 15;
  const exBonus = entry.exCount * 2.5;
  const spBonus = entry.ribbonCount * 25 + entry.tasukiCount * 20;
  const multiBonus = Math.min(4, Math.max(0, entry.count - 1)) * 7;
  return Math.round((lvBonus + marryBonus + luckBonus + hpBonus + aswBonus + exBonus + spBonus + multiBonus) * 10) / 10;
}

interface TopFavoriteShip {
  origId: number;
  maxLevel: number;
  bestMaster: ShipMaster;
  score: number;
}

/** 偏愛度ランキング1位。同点は在籍順の先勝ち（ランキング表示と同じ） */
function pickTopFavoriteShip(
  shipStock: readonly ShipStock[],
  shipMasterMap: ReadonlyMap<number, ShipMaster>,
  origStatMap: ReadonlyMap<number, { av: number; dv: number }>,
): TopFavoriteShip | null {
  const myByOrig = aggregateMyShipsByOrig(shipStock, shipMasterMap);

  let top: TopFavoriteShip | null = null;
  myByOrig.forEach((entry) => {
    const stat = origStatMap.get(entry.origId);
    if (!stat) return;
    const score = calcFavoriteScore(entry, stat);
    if (score <= 0) return;
    if (!top || score > top.score) {
      top = {
        origId: entry.origId,
        maxLevel: entry.maxLevel,
        bestMaster: entry.bestMaster,
        score,
      };
    }
  });
  return top;
}

/** 21点パーセンタイル配列から線形補間で下位パーセンタイルと上位%を算出 */
export function calcPercentileFromDist(
  value: number,
  dist: DistStatV2,
  percentiles: readonly number[],
): { percentile: number; topPercent: number } {
  const pts = dist.p;
  if (!Number.isFinite(value) || !pts || !pts.length || pts.length !== percentiles.length) {
    return { percentile: 50, topPercent: 50 };
  }

  const lastIdx = pts.length - 1;
  let percentile = 50;

  if (pts[0] === pts[lastIdx] && dist.max <= pts[lastIdx]) {
    // 対象データの全員が同値の場合、同値なら P50 とする
    if (value < pts[0]) {
      percentile = 0.1;
    } else if (value > pts[0]) {
      percentile = 99.9;
    } else {
      percentile = 50;
    }
  } else {
    let matchStart = -1;
    let matchEnd = -1;
    for (let i = 0; i <= lastIdx; i += 1) {
      if (pts[i] === value) {
        if (matchStart === -1) matchStart = i;
        matchEnd = i;
      }
    }

    if (matchStart !== -1) {
      // 同値区間はその区間の中央パーセンタイルを採用する
      const pLow = matchStart === 0 && (matchEnd > 0 || value === 0) ? 0 : percentiles[matchStart];
      const pHigh = matchEnd === lastIdx && dist.max <= value ? 100 : percentiles[matchEnd];
      percentile = (pLow + pHigh) / 2;
    } else if (value < pts[0]) {
      if (pts[0] > 0 && value >= 0) {
        percentile = percentiles[0] * (value / pts[0]);
      } else {
        percentile = 0.1;
      }
    } else if (value > pts[lastIdx]) {
      if (dist.max > pts[lastIdx]) {
        const ratio = Math.min(1, (value - pts[lastIdx]) / (dist.max - pts[lastIdx]));
        percentile = percentiles[lastIdx] + (99.9 - percentiles[lastIdx]) * ratio;
      } else {
        percentile = 99.9;
      }
    } else {
      let low = 0;
      while (low < lastIdx && pts[low + 1] < value) {
        low += 1;
      }
      const high = low + 1;
      const span = pts[high] - pts[low];
      const frac = span > 0 ? (value - pts[low]) / span : 0.5;
      percentile = percentiles[low] + (percentiles[high] - percentiles[low]) * frac;
    }
  }

  const clamped = Math.max(0.1, Math.min(99.9, percentile));
  const roundedP = Math.round(clamped * 10) / 10;
  const topPercent = Math.max(0.1, Math.min(99.9, Math.round((100 - roundedP) * 10) / 10));
  return { percentile: roundedP, topPercent };
}

export function getChipColor(deviation: number): string {
  if (deviation > 80) return 'indigo';
  if (deviation > 70) return 'blue darken-3';
  if (deviation > 65) return 'blue';
  if (deviation > 60) return 'teal';
  if (deviation > 55) return 'green';
  if (deviation > 53) return 'lime';
  if (deviation > 47) return 'yellow';
  if (deviation > 45) return 'amber';
  if (deviation > 38) return 'orange';
  if (deviation > 30) return 'deep-orange';
  return 'error';
}

export function getTopPercentColor(topPercent: number): string {
  if (topPercent <= 1) return 'deep-purple';
  if (topPercent <= 5) return 'indigo';
  if (topPercent <= 10) return 'blue darken-2';
  if (topPercent <= 20) return 'teal';
  if (topPercent <= 35) return 'green';
  if (topPercent <= 50) return 'light-green darken-1';
  if (topPercent <= 70) return 'amber darken-2';
  return 'blue-grey';
}

export function buildShipMasterMap(allShipMaster: readonly ShipMaster[]): Map<number, ShipMaster> {
  const map = new Map<number, ShipMaster>();
  for (let i = 0; i < allShipMaster.length; i += 1) {
    map.set(allShipMaster[i].id, allShipMaster[i]);
  }
  return map;
}

export function buildItemMasterMap(allItemMaster: readonly ItemMaster[]): Map<number, ItemMaster> {
  const map = new Map<number, ItemMaster>();
  for (let i = 0; i < allItemMaster.length; i += 1) {
    map.set(allItemMaster[i].id, allItemMaster[i]);
  }
  return map;
}

/** origId ごとの改装形態一覧マップ */
export function buildOrigShipGroups(allShipMaster: readonly ShipMaster[]): Map<number, ShipMaster[]> {
  const map = new Map<number, ShipMaster[]>();
  for (let i = 0; i < allShipMaster.length; i += 1) {
    const s = allShipMaster[i];
    const orig = s.originalId || s.id;
    let list = map.get(orig);
    if (!list) {
      list = [];
      map.set(orig, list);
    }
    list.push(s);
  }
  map.forEach((list) => {
    list.sort((a, b) => (a.version !== b.version ? a.version - b.version : a.id - b.id));
  });
  return map;
}

/** 各艦娘の改装消費資材（設計図・戦闘詳報・カタパルト）を事前算出 */
function buildConsumedMaterialsMap(origGroups: ReadonlyMap<number, ShipMaster[]>): Map<number, { bp: number; rep: number; cat: number }> {
  const map = new Map<number, { bp: number; rep: number; cat: number }>();
  origGroups.forEach((group) => {
    for (let i = 0; i < group.length; i += 1) {
      const target = group[i];
      let bp = 0;
      let rep = 0;
      let cat = 0;
      for (let j = 0; j < group.length; j += 1) {
        const other = group[j];
        if (other.version < target.version) {
          bp += other.blueprints;
          rep += other.actionReports;
          cat += other.catapults;
        }
      }
      map.set(target.id, { bp, rep, cat });
    }
  });
  return map;
}

type ForeignNatCode = 'USA' | 'GBR' | 'ITA' | 'DEU' | 'FRA' | 'RUS';

const NAT_DEFS: readonly {
  nat: ForeignNatCode;
  classIds: readonly number[];
  icon: string;
  color: string;
  minCount: number;
  fallbackRatio: number;
}[] = [
  { nat: 'USA', classIds: Const.USA, icon: 'mdi-star-circle', color: 'indigo darken-1', minCount: 3, fallbackRatio: 2.0 },
  { nat: 'GBR', classIds: Const.GBR, icon: 'mdi-crown-outline', color: 'blue darken-3', minCount: 3, fallbackRatio: 2.0 },
  { nat: 'ITA', classIds: Const.ITA, icon: 'mdi-glass-wine', color: 'green darken-2', minCount: 3, fallbackRatio: 2.0 },
  { nat: 'DEU', classIds: Const.DEU, icon: 'mdi-shield-outline', color: 'blue-grey darken-2', minCount: 3, fallbackRatio: 2.5 },
  { nat: 'FRA', classIds: Const.FRA, icon: 'mdi-fleur-de-lis', color: 'light-blue darken-2', minCount: 3, fallbackRatio: 2.5 },
  { nat: 'RUS', classIds: Const.RUS, icon: 'mdi-snowflake', color: 'red darken-3', minCount: 2, fallbackRatio: 2.5 },
];

interface OrigTitleSummary {
  exp: number;
  count: number;
  maxLevel: number;
  bestExpMaster: ShipMaster;
  bestExpVal: number;
  investLevel: number;
  investExp: number;
  investDetailKeys: string[];
}

const SINGLE_GACHI_MIN_EXP = 50_000_000;
const STARTER_ORIG_IDS = new Set<number>([9, 33, 37, 46, 94]);
const EXCLUDED_ASW_DEMON_ITEM_IDS = new Set<number>([288, 346, 347]);
// 0:正規空母, 1:軽空母, 2:戦艦級, 3:重巡級, 4:軽巡級, 5:駆逐艦, 6:海防艦, 7:潜水艦, 8:補助艦艇
const SHIP_TYPE_MIN_DIFFS: readonly number[] = [5, 5, 7, 4, 3.5, 8.5, 4, 5, 3];
const MAJOR_SIX_METRIC_KEYS = [
  'totalExp',
  'shipTotal',
  'marriageTotal',
  'exSlotTotal',
  'itemRemodelStars',
  'itemMaxRemodels',
] as const;

function isExcludedAswDemonItem(itemId: number, name: string): boolean {
  return EXCLUDED_ASW_DEMON_ITEM_IDS.has(itemId) || name.includes('迫撃砲') || name.includes('噴進砲');
}

/** Lvカンスト個体の積極投資4カテゴリのうち2つ以上を満たす場合に詳細キー配列を返す */
function evalMaxLevelInvestKeys(stock: ShipStock, master: ShipMaster): string[] {
  if (stock.level < Const.MAX_LEVEL) return [];
  const keys: string[] = [];
  const hasLuckMax = master.maxLuck > master.luck && master.luck + stock.improvement.luck >= master.maxLuck;
  if (hasLuckMax || stock.improvement.luck >= 30) {
    keys.push('称号投資_運改修');
  }
  if (master.minAsw >= 1 && stock.improvement.asw >= 9) {
    keys.push('称号投資_対潜改修');
  }
  if (stock.spEffectItems && stock.spEffectItems.some((sp) => sp.kind === 1)) {
    keys.push('称号投資_海色リボン');
  }
  if (stock.spEffectItems && stock.spEffectItems.some((sp) => sp.kind === 2)) {
    keys.push('称号投資_白たすき');
  }
  return keys.length >= 2 ? keys : [];
}

/** 改装で艦型IDが変わる系統を最終形態側の代表艦型IDへ正規化 */
function normalizeShipClassId(type2: number): number {
  if (type2 === 50) return 51; // 大鯨型 → 龍鳳型
  if (type2 === 75) return 76; // 春日丸級 → 大鷹型
  if (type2 === 135) return 134; // Glorious級 → Courageous級
  return type2;
}

/** 単艦称号用のベース艦娘名・翻訳用マスターIDを解決 */
function resolveSingleShipBaseName(
  origId: number,
  bestExpMaster: ShipMaster,
  origGroups: ReadonlyMap<number, ShipMaster[]>,
  shipMasterMap: ReadonlyMap<number, ShipMaster>,
): { name: string; shipId: number } {
  const origMaster = shipMasterMap.get(origId);
  if (origMaster && bestExpMaster.name.startsWith(origMaster.name)) {
    return { name: origMaster.name, shipId: origMaster.id };
  }
  const trimmed = bestExpMaster.name
    .replace(/(?:航改二|航改|改二戊|改二乙|改二甲|改二丁|改二特|改二護|改二戦|改二補|改二偵|改二|改三|改母|改偵|改)$/, '')
    .trim();
  const baseName = trimmed || bestExpMaster.name;
  const group = origGroups.get(origId) || [];
  for (let i = 0; i < group.length; i += 1) {
    if (group[i].name === baseName) {
      return { name: baseName, shipId: group[i].id };
    }
  }
  if (origMaster && baseName === origMaster.name) {
    return { name: origMaster.name, shipId: origMaster.id };
  }
  return { name: baseName, shipId: bestExpMaster.id };
}

/** 指標・艦種・艦型・単艦・国籍から鎮守府の全獲得称号を算出（カード表示は呼び出し側で最大4件選択） */
function diagnoseAdmiralTitles(params: {
  period: AnalyzeResultV2['period'];
  metricByKey: ReadonlyMap<string, OverallMetricComparison>;
  percentiles: readonly number[];
  shipTypeUserShares: readonly number[];
  shipTypeServerShares: readonly number[];
  shipTotal: number;
  levelSum: number;
  avgLevel: number;
  totalExp: number;
  multiOrigCount: number;
  activeMultiOrigCount: number;
  uniqueOrigCount: number;
  origLv99PlusCount: number;
  origMarriedCount: number;
  totalMasterOrigCount: number;
  marriageTotal: number;
  marriedMaxLevel: number;
  marriageRate: number;
  lv99ExactCount: number;
  lv99ExactRate: number;
  lv100Count: number;
  lv100Rate: number;
  maxLvCount: number;
  unremodeledLv99Count: number;
  typeGroupLv175Count: number;
  natLv150Count: number;
  ribbonShipCount: number;
  maruyuUnremodeledCount: number;
  luck100ShipCount: number;
  escaped4nCount: number;
  current4nCount: number;
  validHpShipCount: number;
  unluckyOver50Ship: { name: string; shipId: number; baseLuck: number; currentLuck: number } | null;
  luckMaxShipCount: number;
  ultimateWife: { name: string; shipId: number; level: number; count: number } | null;
  remodelOver50Count: number;
  convertCompleteCount: number;
  museumCount: number;
  k2WaitingCount: number;
  sameShipAdmiralCandidates: { origId: number; lv99Count: number; exp: number; bestExpMaster: ShipMaster }[];
  sistersAllMarried: { className: string; size: number } | null;
  starterOshiShip: { origId: number; name: string; shipId: number; maxLv: number } | null;
  fateChangerShip: { origId: number; name: string; shipId: number; rate: number; effLuck: number } | null;
  maruyu: number;
  hasItems: boolean;
  itemMaxRemodels: number;
  itemRemodeledCount: number;
  supportGunCount: number;
  fighterMaxCount: number;
  seaplaneFighterMaxCount: number;
  sonarMaxCount: number;
  aswDemonMaxCount: number;
  heliAsw10Count: number;
  tokudaiMaxCount: number;
  rareItemOwnedCount: number;
  rareMaxStarItemCount: number;
  origExpMap: ReadonlyMap<number, OrigTitleSummary>;
  classExpMap: ReadonlyMap<number, { exp: number; origMaxLv: Map<number, number> }>;
  masterOrigsByClass: ReadonlyMap<number, number>;
  classServerShares: ReadonlyMap<number, number>;
  origStatMap: ReadonlyMap<number, AnalyzeOrigShipV2>;
  origGroups: ReadonlyMap<number, ShipMaster[]>;
  shipMasterMap: ReadonlyMap<number, ShipMaster>;
  natUserStats: ReadonlyMap<ForeignNatCode, { exp: number; grownOrigIds: Set<number> }>;
  natServerShares: ReadonlyMap<ForeignNatCode, number>;
  byNationality?: Partial<Record<ForeignNatCode, NationalityDistStatV2>>;
  foreignUserExp: number;
  foreignServerShare: number;
  topFavorite: TopFavoriteShip | null;
}): AdmiralTitleBadge[] {
  const {
    period,
    metricByKey,
    percentiles,
    shipTypeUserShares,
    shipTypeServerShares,
    shipTotal,
    levelSum,
    avgLevel,
    totalExp,
    multiOrigCount,
    activeMultiOrigCount,
    uniqueOrigCount,
    origLv99PlusCount,
    origMarriedCount,
    totalMasterOrigCount,
    marriageTotal,
    marriedMaxLevel,
    marriageRate,
    lv99ExactCount,
    lv99ExactRate,
    lv100Count,
    lv100Rate,
    maxLvCount,
    unremodeledLv99Count,
    typeGroupLv175Count,
    natLv150Count,
    ribbonShipCount,
    maruyuUnremodeledCount,
    luck100ShipCount,
    escaped4nCount,
    current4nCount,
    validHpShipCount,
    unluckyOver50Ship,
    luckMaxShipCount,
    ultimateWife,
    remodelOver50Count,
    convertCompleteCount,
    museumCount,
    k2WaitingCount,
    sameShipAdmiralCandidates,
    sistersAllMarried,
    starterOshiShip,
    fateChangerShip,
    maruyu,
    hasItems,
    itemMaxRemodels,
    itemRemodeledCount,
    supportGunCount,
    fighterMaxCount,
    seaplaneFighterMaxCount,
    sonarMaxCount,
    aswDemonMaxCount,
    heliAsw10Count,
    tokudaiMaxCount,
    rareItemOwnedCount,
    rareMaxStarItemCount,
    origExpMap,
    classExpMap,
    masterOrigsByClass,
    classServerShares,
    origStatMap,
    origGroups,
    shipMasterMap,
    natUserStats,
    natServerShares,
    byNationality,
    foreignUserExp,
    foreignServerShare,
    topFavorite,
  } = params;
  const hasM = (k: string): boolean => metricByKey.has(k);
  const valOf = (k: string): number => metricByKey.get(k)?.value ?? 0;
  const top = (k: string): number => metricByKey.get(k)?.topPercent ?? 50;
  const pct = (k: string): number => metricByKey.get(k)?.percentile ?? 50;
  const basePct = Math.max(pct('totalExp'), hasM('avgLevel') ? pct('avgLevel') : 0);

  const titles: AdmiralTitleBadge[] = [];

  // 1. 最上位経験値・練度系（課金レベリング勢の維持モチベ＋無課金Lv99カンスト救済）
  if (top('totalExp') <= 3) {
    titles.push({
      id: 'exp_grand',
      key: '称号_歴戦の大提督',
      reasonKey: '称号理由_歴戦の大提督',
      reasonParams: { top: top('totalExp').toFixed(1) },
      icon: 'mdi-crown',
      color: 'deep-purple',
    });
  } else if (
    top('totalExp') <= 15
    || (hasM('lv99PlusCount') && top('lv99PlusCount') <= 10)
    || (hasM('avgLevel') && top('avgLevel') <= 10)
  ) {
    titles.push({
      id: 'exp_seasoned',
      key: '称号_百戦錬磨の提督',
      reasonKey: '称号理由_百戦錬磨の提督',
      reasonParams: {
        expTop: top('totalExp').toFixed(1),
        lv99Top: top('lv99PlusCount').toFixed(1),
        avgTop: top('avgLevel').toFixed(1),
      },
      icon: 'mdi-medal',
      color: 'indigo',
    });
  }

  // 2. 単艦極振り（合計5,000万EXP以上 / 艦隊EXP比10%以上 / Lvカンスト積極投資2条件以上・複数獲得可）& 艦娘推し
  if (origExpMap.size > 0) {
    const gachiOrigIds = new Set<number>();
    const gachiCandidates: {
      origId: number;
      exp: number;
      share: number;
      count: number;
      maxLevel: number;
      bestExpMaster: ShipMaster;
      hasShareCond: boolean;
      hasExpCond: boolean;
      investLevel: number;
      investDetailKeys: string[];
    }[] = [];

    origExpMap.forEach((entry, origId) => {
      const share = totalExp > 0 ? (100 * entry.exp) / totalExp : 0;
      const hasShareCond = totalExp > 0 && share >= 10;
      const hasExpCond = entry.exp >= SINGLE_GACHI_MIN_EXP;
      const hasInvestCond = entry.investDetailKeys.length >= 2;
      if (hasShareCond || hasExpCond || hasInvestCond) {
        gachiCandidates.push({
          origId,
          exp: entry.exp,
          share,
          count: entry.count,
          maxLevel: entry.maxLevel,
          bestExpMaster: entry.bestExpMaster,
          hasShareCond,
          hasExpCond,
          investLevel: entry.investLevel,
          investDetailKeys: entry.investDetailKeys,
        });
      }
    });

    gachiCandidates.sort((a, b) => (b.exp - a.exp) || (b.share - a.share) || (a.origId - b.origId));
    for (let i = 0; i < gachiCandidates.length; i += 1) {
      const chosen = gachiCandidates[i];
      gachiOrigIds.add(chosen.origId);
      const baseInfo = resolveSingleShipBaseName(chosen.origId, chosen.bestExpMaster, origGroups, shipMasterMap);
      let reasonKey = '称号理由_単艦ガチ勢_積極投資';
      let reasonParams: Record<string, string | number> = {
        name: baseInfo.name,
        lv: chosen.investLevel || chosen.maxLevel,
        details: '',
      };
      let reasonDetailKeys: string[] | undefined = chosen.investDetailKeys;
      if (chosen.hasShareCond) {
        reasonKey = '称号理由_単艦ガチ勢';
        reasonParams = {
          name: baseInfo.name,
          share: chosen.share.toFixed(1),
          count: chosen.count,
          lv: chosen.maxLevel,
        };
        reasonDetailKeys = undefined;
      } else if (chosen.hasExpCond) {
        reasonKey = '称号理由_単艦ガチ勢_累計EXP';
        reasonParams = {
          name: baseInfo.name,
          exp: Math.floor(chosen.exp).toLocaleString(),
          count: chosen.count,
          lv: chosen.maxLevel,
        };
        reasonDetailKeys = undefined;
      }
      titles.push({
        id: `single_${chosen.origId}`,
        key: '称号_単艦ガチ勢',
        param: baseInfo.name,
        paramShipId: baseInfo.shipId,
        reasonKey,
        reasonParams,
        reasonDetailKeys,
        icon: 'mdi-heart-flash',
        color: 'pink accent-2',
      });
    }

    interface MarriedShipCandidate {
      origId: number;
      maxLevel: number;
      exp: number;
      bestExpMaster: ShipMaster;
      hasDev: boolean;
      dev: number;
    }
    const marriedCandidates: MarriedShipCandidate[] = [];
    let fleetMaxLv = 0;
    let bestDev: MarriedShipCandidate | null = null;
    const origEntries = Array.from(origExpMap.entries());
    for (let i = 0; i < origEntries.length; i += 1) {
      const [origId, entry] = origEntries[i];
      if (entry.maxLevel < 100) continue;
      const stat = origStatMap.get(origId);
      const hasDev = Boolean(stat && stat.dv > 0);
      const dev = stat && stat.dv > 0 ? calcDeviation(entry.maxLevel, stat.av, stat.dv) : 0;
      const cand: MarriedShipCandidate = {
        origId,
        maxLevel: entry.maxLevel,
        exp: entry.exp,
        bestExpMaster: entry.bestExpMaster,
        hasDev,
        dev,
      };
      marriedCandidates.push(cand);
      if (cand.maxLevel > fleetMaxLv) {
        fleetMaxLv = cand.maxLevel;
      }
      if (cand.hasDev && (
        !bestDev
        || cand.dev > bestDev.dev
        || (cand.dev === bestDev.dev && (cand.maxLevel > bestDev.maxLevel || (cand.maxLevel === bestDev.maxLevel && (cand.exp > bestDev.exp || (cand.exp === bestDev.exp && cand.origId < bestDev.origId)))))
      )) {
        bestDev = cand;
      }
    }

    const MAX_TOP_LV_OSHI = 6;
    const topLvCandidates = marriedCandidates
      .filter((c) => c.maxLevel === fleetMaxLv && !gachiOrigIds.has(c.origId))
      .sort((a, b) => (b.exp - a.exp) || (b.dev - a.dev) || (a.origId - b.origId))
      .slice(0, MAX_TOP_LV_OSHI);

    const emittedOrigIds = new Set<number>();
    for (let i = 0; i < topLvCandidates.length; i += 1) {
      const cand = topLvCandidates[i];
      emittedOrigIds.add(cand.origId);
      const baseInfo = resolveSingleShipBaseName(cand.origId, cand.bestExpMaster, origGroups, shipMasterMap);
      const isSameBestDev = bestDev !== null && cand.origId === bestDev.origId;
      let reasonKey = '称号理由_艦娘推し_最高Lvのみ';
      const reasonParams: Record<string, string | number> = {
        name: baseInfo.name,
        lv: cand.maxLevel,
      };
      if (isSameBestDev) {
        reasonKey = '称号理由_艦娘推し_最高Lv偏差値';
        reasonParams.dev = cand.dev.toFixed(1);
      } else if (cand.hasDev) {
        reasonKey = '称号理由_艦娘推し_最高Lv';
        reasonParams.dev = cand.dev.toFixed(1);
      }
      titles.push({
        id: `single_fav_${cand.origId}`,
        key: '称号_艦娘推し',
        param: baseInfo.name,
        paramShipId: baseInfo.shipId,
        reasonKey,
        reasonParams,
        icon: 'mdi-heart',
        color: 'pink lighten-1',
      });
    }

    if (bestDev !== null && !gachiOrigIds.has(bestDev.origId) && !emittedOrigIds.has(bestDev.origId)) {
      const devBase = resolveSingleShipBaseName(bestDev.origId, bestDev.bestExpMaster, origGroups, shipMasterMap);
      titles.push({
        id: `single_fav_${bestDev.origId}`,
        key: '称号_艦娘推し',
        param: devBase.name,
        paramShipId: devBase.shipId,
        reasonKey: '称号理由_艦娘推し_最高偏差値',
        reasonParams: {
          name: devBase.name,
          lv: bestDev.maxLevel,
          dev: bestDev.dev.toFixed(1),
        },
        icon: 'mdi-heart',
        color: 'pink lighten-1',
      });
    }
  }

  // 単艦ガチ勢があるときは推しを足さない。無いときだけ、他条件で推しになっていない偏愛度1位を最後に拾う
  const hasGachiTitle = titles.some((t) => t.key === '称号_単艦ガチ勢');
  if (!hasGachiTitle && topFavorite && topFavorite.score > 0) {
    const favId = `single_fav_${topFavorite.origId}`;
    if (!titles.some((t) => t.id === favId)) {
      const baseInfo = resolveSingleShipBaseName(topFavorite.origId, topFavorite.bestMaster, origGroups, shipMasterMap);
      titles.push({
        id: favId,
        key: '称号_艦娘推し',
        param: baseInfo.name,
        paramShipId: baseInfo.shipId,
        reasonKey: '称号理由_艦娘推し_偏愛度1位',
        reasonParams: {
          name: baseInfo.name,
          lv: topFavorite.maxLevel,
          score: topFavorite.score.toFixed(1),
        },
        icon: 'mdi-heart',
        color: 'pink lighten-1',
      });
    }
  }

  // 3. 艦型（type2）推し系（2種以上実装艦型のみ対象・サーバー比または箱推し全艦育成、上位最大2艦型）
  if (totalExp > 0) {
    const classNameMap = new Map<number, string>();
    for (let i = 0; i < Const.SHIP_TYPES_ALT_INFO.length; i += 1) {
      classNameMap.set(Const.SHIP_TYPES_ALT_INFO[i].id, Const.SHIP_TYPES_ALT_INFO[i].name);
    }

    const classCandidates: {
      normType2: number;
      className: string;
      userShare: number;
      serverShare: number;
      ownedOrigCount: number;
      masterOrigCount: number;
      avgDev: number;
      isComp: boolean;
      rankScore: number;
    }[] = [];

    classExpMap.forEach((entry, normType2) => {
      const masterOrigCount = masterOrigsByClass.get(normType2) || 0;
      const className = classNameMap.get(normType2);
      if (!className || masterOrigCount < 2) return;

      const ownedOrigCount = entry.origMaxLv.size;
      const minOwnedReq = masterOrigCount <= 3 ? masterOrigCount : Math.max(2, Math.ceil(masterOrigCount * 0.6));
      if (ownedOrigCount < minOwnedReq) return;

      const userShare = (100 * entry.exp) / totalExp;
      const serverShare = classServerShares.get(normType2) ?? ((100 * masterOrigCount) / Math.max(1, totalMasterOrigCount));

      let devSum = 0;
      let devCount = 0;
      let allLv99 = ownedOrigCount === masterOrigCount;
      let allMarried = ownedOrigCount === masterOrigCount;
      entry.origMaxLv.forEach((maxLv, origId) => {
        if (maxLv < 99) allLv99 = false;
        if (maxLv < 100) allMarried = false;
        const stat = origStatMap.get(origId);
        if (stat && stat.dv > 0) {
          devSum += calcDeviation(maxLv, stat.av, stat.dv);
          devCount += 1;
        }
      });
      const avgDev = devCount > 0 ? devSum / devCount : 50;

      const effServer = Math.max(serverShare, 0.2);
      const isServerSpecialized = userShare >= 6 && userShare >= effServer * 2.5 && userShare - serverShare >= 4;
      const isBoxCompElite = (masterOrigCount >= 3 && allLv99 && (avgDev >= 60 || (allMarried && avgDev >= 55)))
        || (masterOrigCount === 2 && allMarried && avgDev >= 58);

      if (isServerSpecialized || isBoxCompElite) {
        const compFactor = ownedOrigCount === masterOrigCount ? 1.2 : 1;
        const rankScore = ((userShare / effServer) * 10 + Math.max(0, avgDev - 50)) * compFactor;
        classCandidates.push({
          normType2,
          className,
          userShare,
          serverShare,
          ownedOrigCount,
          masterOrigCount,
          avgDev,
          isComp: isBoxCompElite && !isServerSpecialized,
          rankScore,
        });
      }
    });

    classCandidates.sort((a, b) => b.rankScore - a.rankScore);
    const pickedClasses = classCandidates.slice(0, 2);
    for (let i = 0; i < pickedClasses.length; i += 1) {
      const c = pickedClasses[i];
      titles.push({
        id: `class_${c.normType2}`,
        key: '称号_艦型推し',
        param: c.className,
        reasonKey: c.isComp ? '称号理由_艦型推し_コンプ' : '称号理由_艦型推し',
        reasonParams: {
          name: c.className,
          share: c.userShare.toFixed(1),
          serverShare: c.serverShare.toFixed(1),
          owned: c.ownedOrigCount,
          total: c.masterOrigCount,
          dev: c.avgDev.toFixed(1),
        },
        icon: 'mdi-ferry',
        color: 'blue-grey lighten-1',
      });
    }
  }

  // 4. 婚姻・育成・編成スタイル系（単婚・重婚・Lv100放置・Lv99止め精鋭・母港100・一隻教）
  const isTopMarriage = marriageTotal >= 2 && top('marriageTotal') <= 10;
  const isRateMarriage = marriageTotal >= 2 && marriageRate >= 25;
  const isBigamist = isTopMarriage || isRateMarriage;
  if (marriageTotal === 1 && marriedMaxLevel >= 130) {
    titles.push({
      id: 'marriage_single',
      key: '称号_一途な提督',
      reasonKey: '称号理由_一途な提督',
      reasonParams: { lv: marriedMaxLevel },
      icon: 'mdi-heart',
      color: 'red accent-2',
    });
  } else if (isBigamist) {
    titles.push({
      id: 'marriage_multi',
      key: '称号_重婚提督',
      reasonKey: isTopMarriage ? '称号理由_重婚提督_上位' : '称号理由_重婚提督',
      reasonParams: isTopMarriage
        ? { count: marriageTotal, top: top('marriageTotal').toFixed(1), rate: marriageRate.toFixed(1) }
        : { count: marriageTotal, rate: marriageRate.toFixed(1) },
      icon: 'mdi-ring',
      color: 'pink',
    });
  }

  const isRingDistributor = (lv100Count >= 5 && lv100Rate >= 30) || lv100Count >= 15;
  if (isRingDistributor) {
    titles.push({
      id: 'ring_dist',
      key: '称号_指輪配り屋さん',
      reasonKey: '称号理由_指輪配り屋さん',
      reasonParams: { count: lv100Count, rate: lv100Rate.toFixed(1) },
      icon: 'mdi-gift-outline',
      color: 'pink accent-3',
    });
  }

  const isLowMarriageLv99Elite = marriageTotal <= 5
    && ((lv99ExactCount >= 40 && lv99ExactRate >= 25) || lv99ExactCount >= 80);
  const isRatioLv99Elite = lv99ExactCount >= 60 && lv99ExactCount >= marriageTotal * 6;
  if (!isBigamist && !isRingDistributor && (isLowMarriageLv99Elite || isRatioLv99Elite)) {
    titles.push({
      id: 'lv99_elite',
      key: '称号_Lv99止め精鋭',
      reasonKey: '称号理由_Lv99止め精鋭',
      reasonParams: { count: lv99ExactCount, married: marriageTotal, rate: lv99ExactRate.toFixed(1) },
      icon: 'mdi-star-circle',
      color: 'amber darken-3',
    });
  }

  const isPort100Base = shipTotal >= 50 && shipTotal <= 100;
  if (isPort100Base) {
    titles.push({
      id: 'port_100',
      key: '称号_母港100鎮守府',
      reasonKey: '称号理由_母港100鎮守府',
      reasonParams: { count: shipTotal },
      icon: 'mdi-home-lock',
      color: 'teal darken-2',
    });
  }

  const isSingleCopyCreed = uniqueOrigCount >= 80 && activeMultiOrigCount === 0;
  if (isSingleCopyCreed) {
    titles.push({
      id: 'single_creed',
      key: '称号_一隻教',
      reasonKey: '称号理由_一隻教',
      reasonParams: { kinds: uniqueOrigCount },
      icon: 'mdi-numeric-1-circle',
      color: 'cyan darken-3',
    });
  }

  // 4.5 艦隊育成・こだわり系（Phase 4追加分）
  if (uniqueOrigCount >= 300 && origLv99PlusCount / uniqueOrigCount >= 0.95) {
    titles.push({
      id: 'fleet_all_elite',
      key: '称号_全艦精鋭主義',
      reasonKey: '称号理由_全艦精鋭主義',
      reasonParams: {
        kinds: uniqueOrigCount,
        rate: ((100 * origLv99PlusCount) / uniqueOrigCount).toFixed(1),
      },
      icon: 'mdi-star-shooting',
      color: 'indigo darken-2',
    });
  }
  if (shipTotal >= 50 && shipTotal <= 200 && levelSum >= shipTotal * 95) {
    titles.push({
      id: 'fleet_small_elite',
      key: '称号_少数精鋭',
      reasonKey: '称号理由_少数精鋭',
      reasonParams: { count: shipTotal, avgLv: avgLevel.toFixed(1) },
      icon: 'mdi-diamond-stone',
      color: 'cyan darken-1',
    });
  }
  if (maxLvCount >= 40) {
    titles.push({
      id: 'fleet_lv_cap_40',
      key: '称号_Lv上限解放はよ',
      reasonKey: '称号理由_Lv上限解放はよ',
      reasonParams: { count: maxLvCount, maxLv: Const.MAX_LEVEL },
      icon: 'mdi-arrow-up-bold-circle',
      color: 'deep-purple darken-1',
    });
  }
  if (typeGroupLv175Count >= Const.SHIP_TYPES_ALT2.length) {
    titles.push({
      id: 'fleet_seven_colors',
      key: '称号_七色の艦隊',
      reasonKey: '称号理由_七色の艦隊',
      reasonParams: { count: Const.SHIP_TYPES_ALT2.length },
      icon: 'mdi-palette',
      color: 'purple',
    });
  }
  if (unremodeledLv99Count >= 5) {
    titles.push({
      id: 'fleet_unremodeled',
      key: '称号_未改造の美学',
      reasonKey: '称号理由_未改造の美学',
      reasonParams: { count: unremodeledLv99Count },
      icon: 'mdi-sprout',
      color: 'teal darken-1',
    });
  }
  if (top('shipTotal') <= 1) {
    titles.push({
      id: 'fleet_port_shortage',
      key: '称号_母港が足りない',
      reasonKey: '称号理由_母港が足りない',
      reasonParams: { count: shipTotal, top: top('shipTotal').toFixed(1) },
      icon: 'mdi-home-alert',
      color: 'deep-orange darken-2',
    });
  } else if (top('shipTotal') <= 5) {
    titles.push({
      id: 'fleet_large_port',
      key: '称号_大所帯鎮守府',
      reasonKey: '称号理由_大所帯鎮守府',
      reasonParams: { count: shipTotal, top: top('shipTotal').toFixed(1) },
      icon: 'mdi-home-group',
      color: 'blue darken-1',
    });
  }

  if (convertCompleteCount >= 20) {
    titles.push({
      id: 'ship_no_convert',
      key: '称号_コンバート不要論者',
      reasonKey: '称号理由_コンバート不要論者',
      reasonParams: { count: convertCompleteCount },
      icon: 'mdi-source-branch',
      color: 'indigo',
    });
  }
  if (museumCount >= 20) {
    titles.push({
      id: 'ship_museum',
      key: '称号_艦娘博物館',
      reasonKey: '称号理由_艦娘博物館',
      reasonParams: { count: museumCount },
      icon: 'mdi-bank',
      color: 'amber darken-2',
    });
  }
  if (sameShipAdmiralCandidates.length > 0) {
    const sortedSame = sameShipAdmiralCandidates.slice().sort(
      (a, b) => (b.exp - a.exp) || (b.lv99Count - a.lv99Count) || (a.origId - b.origId),
    );
    for (let i = 0; i < sortedSame.length; i += 1) {
      const cand = sortedSame[i];
      const baseInfo = resolveSingleShipBaseName(cand.origId, cand.bestExpMaster, origGroups, shipMasterMap);
      titles.push({
        id: `same_admiral_${cand.origId}`,
        key: '称号_同一艦提督',
        param: baseInfo.name,
        paramShipId: baseInfo.shipId,
        reasonKey: '称号理由_同一艦提督',
        reasonParams: { name: baseInfo.name, count: cand.lv99Count },
        icon: 'mdi-account-multiple-check',
        color: 'pink darken-1',
      });
    }
  }
  if (sistersAllMarried) {
    titles.push({
      id: 'ship_sisters_married',
      key: '称号_姉妹艦は離さない',
      reasonKey: '称号理由_姉妹艦は離さない',
      reasonParams: { name: sistersAllMarried.className, total: sistersAllMarried.size },
      icon: 'mdi-heart-multiple',
      color: 'pink accent-2',
    });
  }
  if (starterOshiShip) {
    titles.push({
      id: 'ship_starter_oshi',
      key: '称号_初期艦組推し',
      paramShipId: starterOshiShip.shipId,
      reasonKey: '称号理由_初期艦組推し',
      reasonParams: { name: starterOshiShip.name, lv: starterOshiShip.maxLv },
      icon: 'mdi-flag-variant',
      color: 'red lighten-1',
    });
  }
  if (marriageTotal === 1 && marriedMaxLevel >= Const.MAX_LEVEL) {
    titles.push({
      id: 'ship_single_max',
      key: '称号_単婚カンスト勢',
      reasonKey: '称号理由_単婚カンスト勢',
      reasonParams: { lv: marriedMaxLevel },
      icon: 'mdi-heart-circle',
      color: 'red darken-1',
    });
  }
  if (ribbonShipCount >= 5) {
    titles.push({
      id: 'ship_ribbon_lover',
      key: '称号_リボンがお好き',
      reasonKey: '称号理由_リボンがお好き',
      reasonParams: { count: ribbonShipCount },
      icon: 'mdi-ribbon',
      color: 'light-blue darken-1',
    });
  }
  if (escaped4nCount >= 30 || (validHpShipCount >= 50 && current4nCount === 0)) {
    const byEscape = escaped4nCount >= 30;
    titles.push({
      id: 'ship_anti_4n',
      key: '称号_4n撲滅委員会',
      reasonKey: byEscape ? '称号理由_4n撲滅委員会' : '称号理由_4n撲滅委員会_ゼロ',
      reasonParams: byEscape ? { count: escaped4nCount } : { total: validHpShipCount },
      icon: 'mdi-shield-check',
      color: 'teal darken-2',
    });
  }
  if (unluckyOver50Ship) {
    titles.push({
      id: 'ship_defy_unlucky',
      key: '称号_不幸だなんて言わせない',
      paramShipId: unluckyOver50Ship.shipId,
      reasonKey: '称号理由_不幸だなんて言わせない',
      reasonParams: {
        name: unluckyOver50Ship.name,
        baseLuck: unluckyOver50Ship.baseLuck,
        luck: unluckyOver50Ship.currentLuck,
      },
      icon: 'mdi-clover',
      color: 'amber darken-2',
    });
  }
  if (luckMaxShipCount >= 10) {
    titles.push({
      id: 'ship_luck_limit',
      key: '称号_運命の限界',
      reasonKey: '称号理由_運命の限界',
      reasonParams: { count: luckMaxShipCount },
      icon: 'mdi-star-four-points',
      color: 'deep-purple darken-1',
    });
  }
  if (ultimateWife) {
    titles.push({
      id: 'ship_ultimate_wife',
      key: '称号_究極の嫁艦',
      paramShipId: ultimateWife.shipId,
      reasonKey: ultimateWife.count >= 2 ? '称号理由_究極の嫁艦_複数' : '称号理由_究極の嫁艦',
      reasonParams: {
        name: ultimateWife.name,
        lv: ultimateWife.level,
        count: ultimateWife.count,
      },
      icon: 'mdi-crown-circle',
      color: 'pink accent-3',
    });
  }

  // 5. 改装資材消費系（設計図・戦闘詳報・カタパルト 上位5%）
  const isTopBp = top('blueprints') <= 5 && valOf('blueprints') > 0;
  const isTopRep = top('actionReports') <= 5 && valOf('actionReports') > 0;
  const isTopCat = top('catapults') <= 5 && valOf('catapults') > 0;
  if (isTopBp && isTopRep && isTopCat) {
    titles.push({
      id: 'mat_oilking',
      key: '称号_改装資材の石油王',
      reasonKey: '称号理由_改装資材の石油王',
      reasonParams: {
        bpTop: top('blueprints').toFixed(1),
        repTop: top('actionReports').toFixed(1),
        catTop: top('catapults').toFixed(1),
      },
      icon: 'mdi-treasure-chest',
      color: 'amber darken-2',
    });
  } else {
    if (isTopBp) {
      titles.push({
        id: 'mat_bp',
        key: '称号_設計図を湯水のごとく',
        reasonKey: '称号理由_設計図を湯水のごとく',
        reasonParams: { count: valOf('blueprints'), top: top('blueprints').toFixed(1) },
        icon: 'mdi-floor-plan',
        color: 'blue darken-1',
      });
    }
    if (isTopRep) {
      titles.push({
        id: 'mat_rep',
        key: '称号_報告書まみれの執務室',
        reasonKey: '称号理由_報告書まみれの執務室',
        reasonParams: { count: valOf('actionReports'), top: top('actionReports').toFixed(1) },
        icon: 'mdi-file-document-multiple',
        color: 'deep-orange darken-2',
      });
    }
    if (isTopCat) {
      titles.push({
        id: 'mat_cat',
        key: '称号_カタパルト富豪',
        reasonKey: '称号理由_カタパルト富豪',
        reasonParams: { count: valOf('catapults'), top: top('catapults').toFixed(1) },
        icon: 'mdi-airplane-takeoff',
        color: 'purple darken-1',
      });
    }
  }

  // 6. 投資・コレクション系
  const isTopMaxRemodels = top('itemMaxRemodels') <= 10;
  const starDiff = pct('itemRemodelStars') - basePct;
  const isStarSpecialized = starDiff >= 15;
  if (hasItems && (isTopMaxRemodels || isStarSpecialized)) {
    titles.push({
      id: 'mod_equip',
      key: '称号_改修工廠の鬼',
      reasonKey: isTopMaxRemodels ? '称号理由_改修工廠の鬼' : '称号理由_改修工廠の鬼_練度比',
      reasonParams: isTopMaxRemodels
        ? { maxCount: valOf('itemMaxRemodels'), top: top('itemMaxRemodels').toFixed(1) }
        : {
          stars: valOf('itemRemodelStars').toLocaleString(),
          starsTop: top('itemRemodelStars').toFixed(1),
          diff: Math.round(starDiff),
        },
      icon: 'mdi-wrench',
      color: 'teal',
    });
  }
  // 元々 `|| (maruyu >= 15 && pct('maruyu') - basePct >= 18)` の練度比特化条件があったが、
  // 取りやす過ぎていた（上位33%程度でも付与されていた）ためいったん削除
  if (top('maruyu') <= 10) {
    titles.push({
      id: 'mod_maruyu',
      key: '称号_まるゆブリーダー',
      reasonKey: '称号理由_まるゆブリーダー',
      reasonParams: { value: maruyu, top: top('maruyu').toFixed(1) },
      icon: 'mdi-clover',
      color: 'green darken-1',
    });
  }
  if (top('improveHp') <= 10 && top('improveAsw') <= 10) {
    titles.push({
      id: 'mod_hpasw',
      key: '称号_耐久対潜改修ガチ勢',
      reasonKey: '称号理由_耐久対潜改修ガチ勢',
      reasonParams: { hpTop: top('improveHp').toFixed(1), aswTop: top('improveAsw').toFixed(1) },
      icon: 'mdi-shield-plus',
      color: 'light-green darken-2',
    });
  }
  if (totalMasterOrigCount > 0 && uniqueOrigCount >= totalMasterOrigCount) {
    titles.push({
      id: 'col_complete',
      key: '称号_全艦着任の提督',
      reasonKey: '称号理由_全艦着任の提督',
      reasonParams: { kinds: uniqueOrigCount, total: totalMasterOrigCount },
      icon: 'mdi-book-check',
      color: 'deep-orange darken-1',
    });
  }
  if (top('exSlotTotal') <= 10) {
    titles.push({
      id: 'mod_exslot',
      key: '称号_補強増設の達人',
      reasonKey: '称号理由_補強増設の達人',
      reasonParams: { count: valOf('exSlotTotal'), top: top('exSlotTotal').toFixed(1) },
      icon: 'mdi-plus-box-multiple',
      color: 'blue darken-2',
    });
  }
  if (!isSingleCopyCreed && (hasM('multiOrigCount') ? top('multiOrigCount') <= 10 : multiOrigCount >= 45)) {
    titles.push({
      id: 'col_multi',
      key: '称号_サブ艦コレクター',
      reasonKey: '称号理由_サブ艦コレクター',
      reasonParams: { count: multiOrigCount },
      icon: 'mdi-account-multiple',
      color: 'cyan darken-2',
    });
  }

  // 6.5 装備・改修・統計・ネタ系（Phase 4追加分）
  if (hasItems) {
    if (hasM('itemUniqueCount') && top('itemUniqueCount') <= 5) {
      titles.push({
        id: 'item_encyclopedia',
        key: '称号_装備図鑑の住人',
        reasonKey: '称号理由_装備図鑑の住人',
        reasonParams: { kinds: valOf('itemUniqueCount'), top: top('itemUniqueCount').toFixed(1) },
        icon: 'mdi-book-open-variant',
        color: 'teal darken-1',
      });
    }
    if (top('itemRemodelStars') <= 1) {
      titles.push({
        id: 'item_akashi_bed',
        key: '称号_明石の工廠が寝床',
        reasonKey: '称号理由_明石の工廠が寝床',
        reasonParams: { stars: valOf('itemRemodelStars').toLocaleString(), top: top('itemRemodelStars').toFixed(1) },
        icon: 'mdi-anvil',
        color: 'deep-purple',
      });
    }
    if (itemMaxRemodels >= 100 && itemRemodeledCount > 0 && itemMaxRemodels / itemRemodeledCount >= 0.5) {
      titles.push({
        id: 'item_max_only',
        key: '称号_★MAX以外は落ち着かぬ',
        reasonKey: '称号理由_★MAX以外は落ち着かぬ',
        reasonParams: {
          maxCount: itemMaxRemodels,
          rate: ((100 * itemMaxRemodels) / itemRemodeledCount).toFixed(1),
        },
        icon: 'mdi-star-box',
        color: 'amber darken-3',
      });
    }
    if (hasM('itemRemodeledUniqueCount') && top('itemRemodeledUniqueCount') <= 10) {
      titles.push({
        id: 'item_wide_remodel',
        key: '称号_広く浅く改修派',
        reasonKey: '称号理由_広く浅く改修派',
        reasonParams: {
          kinds: valOf('itemRemodeledUniqueCount'),
          top: top('itemRemodeledUniqueCount').toFixed(1),
        },
        icon: 'mdi-tools',
        color: 'green darken-2',
      });
    }
    if (supportGunCount >= 20) {
      titles.push({
        id: 'item_support_pro',
        key: '称号_支援は任せろ',
        reasonKey: '称号理由_支援は任せろ',
        reasonParams: { count: supportGunCount },
        icon: 'mdi-bullseye-arrow',
        color: 'red darken-1',
      });
    }
    if (fighterMaxCount >= 15) {
      titles.push({
        id: 'item_fighter_pro',
        key: '称号_艦戦職人',
        reasonKey: '称号理由_艦戦職人',
        reasonParams: { count: fighterMaxCount },
        icon: 'mdi-shield-airplane',
        color: 'green darken-1',
      });
    }
    if (seaplaneFighterMaxCount >= 10) {
      titles.push({
        id: 'item_seaplane_fighter_pro',
        key: '称号_水戦職人',
        reasonKey: '称号理由_水戦職人',
        reasonParams: { count: seaplaneFighterMaxCount },
        icon: 'mdi-waves',
        color: 'light-blue darken-2',
      });
    }
    if (sonarMaxCount >= 12) {
      titles.push({
        id: 'item_anti_torpedo',
        key: '称号_雷撃断固反対',
        reasonKey: '称号理由_雷撃断固反対',
        reasonParams: { count: sonarMaxCount },
        icon: 'mdi-radar',
        color: 'blue darken-2',
      });
    }
    if (aswDemonMaxCount >= 20) {
      titles.push({
        id: 'item_asw_demon',
        key: '称号_対潜の鬼',
        reasonKey: '称号理由_対潜の鬼',
        reasonParams: { count: aswDemonMaxCount },
        icon: 'mdi-waveform',
        color: 'indigo darken-1',
      });
    }
    if (heliAsw10Count >= 16) {
      titles.push({
        id: 'item_heli_era',
        key: '称号_時代はヘリ',
        reasonKey: '称号理由_時代はヘリ',
        reasonParams: { count: heliAsw10Count },
        icon: 'mdi-helicopter',
        color: 'teal',
      });
    }
    if (tokudaiMaxCount >= 10) {
      titles.push({
        id: 'item_expedition_pro',
        key: '称号_遠征効率派',
        reasonKey: '称号理由_遠征効率派',
        reasonParams: { count: tokudaiMaxCount },
        icon: 'mdi-ferry',
        color: 'lime darken-3',
      });
    }
    if (hasM('itemTotalCount') && top('itemTotalCount') <= 5) {
      titles.push({
        id: 'item_warehouse',
        key: '称号_倉庫番',
        reasonKey: '称号理由_倉庫番',
        reasonParams: {
          count: valOf('itemTotalCount').toLocaleString(),
          top: top('itemTotalCount').toFixed(1),
        },
        icon: 'mdi-warehouse',
        color: 'brown darken-1',
      });
    }
    if (period !== 'all' && rareItemOwnedCount >= 6) {
      titles.push({
        id: 'item_rare_collector',
        key: '称号_希少装備蒐集家',
        reasonKey: '称号理由_希少装備蒐集家',
        reasonParams: { count: rareItemOwnedCount },
        icon: 'mdi-treasure-chest',
        color: 'purple darken-2',
      });
    }
    if (rareMaxStarItemCount >= 5) {
      titles.push({
        id: 'stat_defy_common_sense',
        key: '称号_常識を疑う者',
        reasonKey: '称号理由_常識を疑う者',
        reasonParams: { count: rareMaxStarItemCount },
        icon: 'mdi-help-rhombus',
        color: 'deep-purple accent-2',
      });
    }
    if (itemMaxRemodels >= 400) {
      titles.push({
        id: 'fun_akashi_rest',
        key: '称号_明石さん休んで',
        reasonKey: '称号理由_明石さん休んで',
        reasonParams: { count: itemMaxRemodels },
        icon: 'mdi-sleep',
        color: 'deep-orange',
      });
    }

    // 主要6指標系（装備未登録時は対象外）
    const hasAllMajorSix = MAJOR_SIX_METRIC_KEYS.every((k) => hasM(k));
    if (hasAllMajorSix) {
      const majorPcts = MAJOR_SIX_METRIC_KEYS.map((k) => pct(k));
      const allAverage = majorPcts.every((p) => p >= 40 && p <= 60);
      if (allAverage) {
        titles.push({
          id: 'stat_rare_average',
          key: '称号_実は希少な平均的提督',
          reasonKey: '称号理由_実は希少な平均的提督',
          icon: 'mdi-chart-bell-curve-cumulative',
          color: 'cyan darken-2',
        });
      }
      const hasMaxMetric = MAJOR_SIX_METRIC_KEYS.some((k) => {
        const m = metricByKey.get(k);
        return !!m && m.max > 0 && m.value >= m.max;
      });
      if (hasMaxMetric) {
        titles.push({
          id: 'stat_chosen_one',
          key: '称号_選ばれし提督',
          reasonKey: '称号理由_選ばれし提督',
          icon: 'mdi-crown-outline',
          color: 'amber darken-3',
        });
      }
      const pctDiff = Math.max(...majorPcts) - Math.min(...majorPcts);
      if (pctDiff >= 90) {
        titles.push({
          id: 'stat_my_own_way',
          key: '称号_我が道を往く',
          reasonKey: '称号理由_我が道を往く',
          reasonParams: { diff: Math.round(pctDiff) },
          icon: 'mdi-compass-rose',
          color: 'deep-orange darken-1',
        });
      }
    }
  }

  if (natLv150Count >= NAT_DEFS.length) {
    titles.push({
      id: 'stat_borderless_love',
      key: '称号_愛に国境なし',
      reasonKey: '称号理由_愛に国境なし',
      icon: 'mdi-earth-plus',
      color: 'indigo darken-1',
    });
  }
  if (fateChangerShip) {
    titles.push({
      id: 'stat_fate_changer',
      key: '称号_運命を変える者',
      paramShipId: fateChangerShip.shipId,
      reasonKey: '称号理由_運命を変える者',
      reasonParams: {
        name: fateChangerShip.name,
        rate: fateChangerShip.rate.toFixed(2),
        luck: Math.floor(fateChangerShip.effLuck),
      },
      icon: 'mdi-clover',
      color: 'purple darken-1',
    });
  }
  if (maruyuUnremodeledCount >= 20) {
    titles.push({
      id: 'fun_maruyu',
      key: '称号_まるゆ',
      reasonKey: '称号理由_まるゆ',
      reasonParams: { count: maruyuUnremodeledCount },
      icon: 'mdi-fish',
      color: 'green darken-3',
    });
  }
  if (lv99ExactCount >= 200) {
    titles.push({
      id: 'fun_out_of_rings',
      key: '称号_指輪の在庫切れ',
      reasonKey: '称号理由_指輪の在庫切れ',
      reasonParams: { count: lv99ExactCount },
      icon: 'mdi-ring',
      color: 'amber darken-2',
    });
  }
  if (k2WaitingCount >= 100) {
    titles.push({
      id: 'fun_k2_waiting',
      key: '称号_改二待機勢',
      reasonKey: '称号理由_改二待機勢',
      reasonParams: { count: k2WaitingCount },
      icon: 'mdi-timer-sand',
      color: 'blue-grey darken-1',
    });
  }
  if (uniqueOrigCount >= 100 && origMarriedCount >= uniqueOrigCount) {
    titles.push({
      id: 'fun_all_wives',
      key: '称号_全員嫁',
      reasonKey: '称号理由_全員嫁',
      reasonParams: { kinds: uniqueOrigCount },
      icon: 'mdi-heart-box',
      color: 'pink accent-3',
    });
  }
  if (luck100ShipCount >= 5) {
    titles.push({
      id: 'fun_luck_is_skill',
      key: '称号_運も実力のうち',
      reasonKey: '称号理由_運も実力のうち',
      reasonParams: { count: luck100ShipCount },
      icon: 'mdi-dice-multiple',
      color: 'amber darken-1',
    });
  }
  if (remodelOver50Count >= 10) {
    titles.push({
      id: 'fun_remodel_phobia',
      key: '称号_改造ボタン恐怖症',
      reasonKey: '称号理由_改造ボタン恐怖症',
      reasonParams: { count: remodelOver50Count },
      icon: 'mdi-alert-octagon-outline',
      color: 'orange darken-3',
    });
  }

  // 7. 国籍（海外艦）系（各国総EXPまたはEXP比の上位3%以内・複数獲得可）
  if (totalExp > 0) {
    const natCandidates: {
      def: (typeof NAT_DEFS)[number];
      orderIdx: number;
      sortScore: number;
      reasonKey: string;
      reasonParams: Record<string, string | number>;
    }[] = [];
    for (let i = 0; i < NAT_DEFS.length; i += 1) {
      const def = NAT_DEFS[i];
      const uStat = natUserStats.get(def.nat);
      if (!uStat || uStat.exp <= 0 || uStat.grownOrigIds.size < def.minCount) continue;
      const userShare = Math.round((10000 * uStat.exp) / totalExp) / 100;
      const serverShare = natServerShares.get(def.nat) ?? 0;
      const natDist = byNationality?.[def.nat];
      if (
        natDist
        && percentiles.length > 0
        && natDist.exp.p.length === percentiles.length
        && natDist.expShare.p.length === percentiles.length
      ) {
        const expTop = calcPercentileFromDist(uStat.exp, natDist.exp, percentiles).topPercent;
        const shareTop = calcPercentileFromDist(userShare, natDist.expShare, percentiles).topPercent;
        if (expTop <= 3 || shareTop <= 3) {
          const isExpTop = expTop <= 3;
          natCandidates.push({
            def,
            orderIdx: i,
            sortScore: Math.min(expTop, shareTop),
            reasonKey: isExpTop ? '称号理由_国籍別_総EXP' : '称号理由_国籍別_比率',
            reasonParams: isExpTop
              ? {
                nat: def.nat,
                count: uStat.grownOrigIds.size,
                expTop: expTop.toFixed(1),
                share: userShare.toFixed(1),
              }
              : {
                nat: def.nat,
                count: uStat.grownOrigIds.size,
                share: userShare.toFixed(1),
                shareTop: shareTop.toFixed(1),
                serverShare: serverShare.toFixed(1),
              },
          });
        }
      } else {
        const effServer = Math.max(serverShare, 0.2);
        const ratio = userShare / effServer;
        if (ratio >= def.fallbackRatio) {
          natCandidates.push({
            def,
            orderIdx: i,
            sortScore: -ratio,
            reasonKey: '称号理由_国籍別',
            reasonParams: {
              nat: def.nat,
              count: uStat.grownOrigIds.size,
              share: userShare.toFixed(1),
              serverShare: serverShare.toFixed(1),
            },
          });
        }
      }
    }
    natCandidates.sort((a, b) => (a.sortScore !== b.sortScore ? a.sortScore - b.sortScore : a.orderIdx - b.orderIdx));
    for (let i = 0; i < natCandidates.length; i += 1) {
      const c = natCandidates[i];
      titles.push({
        id: `nat_${c.def.nat}`,
        key: `称号_国籍_${c.def.nat}`,
        reasonKey: c.reasonKey,
        reasonNatKey: `国籍名_${c.def.nat}`,
        reasonParams: c.reasonParams,
        icon: c.def.icon,
        color: c.def.color,
      });
    }

    const foreignUserShare = (100 * foreignUserExp) / totalExp;
    const effForeignServer = Math.max(foreignServerShare, 1);
    if (foreignUserShare >= 20 && foreignUserShare >= effForeignServer * 1.5 && foreignUserShare - foreignServerShare >= 7) {
      titles.push({
        id: 'nat_foreign',
        key: '称号_海外艦マニア',
        reasonKey: '称号理由_海外艦マニア',
        reasonParams: {
          share: foreignUserShare.toFixed(1),
          serverShare: foreignServerShare.toFixed(1),
        },
        icon: 'mdi-earth',
        color: 'indigo lighten-1',
      });
    }
  }

  // 8. 艦種偏重診断
  // 0:正規空母, 1:軽空母, 2:戦艦級, 3:重巡級, 4:軽巡級, 5:駆逐艦, 6:海防艦, 7:潜水艦, 8:補助艦艇
  const typeBadgeMap: Record<number, { key: string; icon: string; color: string }> = {
    0: { key: '称号_空母機動部隊', icon: 'mdi-airplane', color: 'orange darken-2' },
    1: { key: '称号_空母機動部隊', icon: 'mdi-airplane', color: 'orange darken-2' },
    2: { key: '称号_大艦巨砲主義', icon: 'mdi-shield-star', color: 'red darken-2' },
    3: { key: '称号_巡洋艦隊司令', icon: 'mdi-ferry', color: 'amber darken-3' },
    4: { key: '称号_水雷戦隊司令', icon: 'mdi-ferry', color: 'light-blue darken-2' },
    5: { key: '称号_駆逐艦ガチ勢', icon: 'mdi-flash', color: 'blue' },
    6: { key: '称号_海防艦の守り手', icon: 'mdi-lifebuoy', color: 'lime darken-3' },
    7: { key: '称号_潜水艦隊司令', icon: 'mdi-submarine', color: 'blue-grey darken-1' },
    8: { key: '称号_特務艦隊司令', icon: 'mdi-anchor', color: 'brown' },
  };
  let bestRatio = 1;
  let bestTypeIdx = -1;
  for (let i = 0; i < shipTypeUserShares.length; i += 1) {
    const threshold = SHIP_TYPE_MIN_DIFFS[i] ?? 5;
    if (threshold <= 0) continue;
    const diff = shipTypeUserShares[i] - (shipTypeServerShares[i] || 0);
    const ratio = diff / threshold;
    if (ratio > bestRatio) {
      bestRatio = ratio;
      bestTypeIdx = i;
    }
  }
  if (bestTypeIdx >= 0 && typeBadgeMap[bestTypeIdx]) {
    const tb = typeBadgeMap[bestTypeIdx];
    titles.push({
      id: `stype_${bestTypeIdx}`,
      key: tb.key,
      reasonKey: '称号理由_艦種偏重',
      reasonTypeIdx: bestTypeIdx,
      reasonParams: {
        typeName: '',
        share: (shipTypeUserShares[bestTypeIdx] || 0).toFixed(1),
        serverShare: (shipTypeServerShares[bestTypeIdx] || 0).toFixed(1),
      },
      icon: tb.icon,
      color: tb.color,
    });
  }

  // 8.5 バランス型鎮守府（全9艦種EXP>0 かつ サーバー平均との最大乖離 <= 3.0pt ＆ 全変動距離 <= 8.0pt）
  const typeGroupCount = Const.SHIP_TYPES_ALT2.length;
  const hasAllTypes = totalExp > 0
    && shipTypeUserShares.length === typeGroupCount
    && shipTypeServerShares.length === typeGroupCount
    && shipTypeServerShares.some((s) => s > 0)
    && shipTypeUserShares.every((s) => s > 0);
  if (hasAllTypes) {
    let maxAbsDiff = 0;
    let absSum = 0;
    for (let i = 0; i < typeGroupCount; i += 1) {
      const absDiff = Math.abs(shipTypeUserShares[i] - (shipTypeServerShares[i] || 0));
      if (absDiff > maxAbsDiff) maxAbsDiff = absDiff;
      absSum += absDiff;
    }
    const tv = 0.5 * absSum;
    if (maxAbsDiff <= 3.0 && tv <= 8.0) {
      titles.push({
        id: 'fallback_balance',
        key: '称号_バランス型鎮守府',
        reasonKey: '称号理由_バランス型鎮守府',
        reasonParams: {
          maxDiff: maxAbsDiff.toFixed(1),
          tv: tv.toFixed(1),
        },
        icon: 'mdi-scale-balance',
        color: 'primary',
      });
    }
  }

  // 9. フォールバック（〇〇推し・〇〇ガチ勢以外の称号が無い場合）
  const hasNonSingleTitle = titles.some((t) => t.key !== '称号_艦娘推し' && t.key !== '称号_単艦ガチ勢');
  if (!hasNonSingleTitle) {
    titles.push({
      id: 'fallback_rising',
      key: '称号_新進気鋭の提督',
      reasonKey: '称号理由_新進気鋭の提督',
      icon: 'mdi-compass',
      color: 'light-blue',
    });
  }

  return titles;
}

/** 自分の鎮守府の全体指標・パーセンタイル・レーダー2種・称号を算出 */
export function computeAdmiralProfile(
  shipStock: readonly ShipStock[],
  itemStock: readonly ItemStock[],
  shipMasterMap: ReadonlyMap<number, ShipMaster>,
  origGroups: ReadonlyMap<number, ShipMaster[]>,
  v2: AnalyzeResultV2,
  itemMasterMap?: ReadonlyMap<number, ItemMaster>,
): AdmiralProfileResult {
  const matMap = buildConsumedMaterialsMap(origGroups);
  const shipTypeGroupIdx = new Map<number, number>();
  for (let i = 0; i < Const.SHIP_TYPES_ALT2.length; i += 1) {
    const { types } = Const.SHIP_TYPES_ALT2[i];
    for (let j = 0; j < types.length; j += 1) {
      shipTypeGroupIdx.set(types[j], i);
    }
  }

  let totalExp = 0;
  let levelSum = 0;
  let lv99PlusCount = 0;
  let lv99ExactCount = 0;
  let lv100Count = 0;
  let improveLuck = 0;
  let improveHp = 0;
  let improveAsw = 0;
  let marriageTotal = 0;
  let marriedMaxLevel = 0;
  let exSlotTotal = 0;
  let maruyuCount = 0;
  let blueprints = 0;
  let actionReports = 0;
  let catapults = 0;
  let maxLvCount = 0;
  let unremodeledLv99Count = 0;
  let ribbonShipCount = 0;
  let maruyuUnremodeledCount = 0;
  let luck100ShipCount = 0;
  let escaped4nCount = 0;
  let current4nCount = 0;
  let validHpShipCount = 0;
  let unluckyOver50Best: { master: ShipMaster; baseLuck: number; currentLuck: number; level: number; exp: number } | null = null;
  let luckMaxShipCount = 0;
  let ultimateWifeBest: { master: ShipMaster; level: number; exp: number } | null = null;
  let ultimateWifeCount = 0;
  let remodelOver50Count = 0;
  let fleetMaxLv = 0;

  const typeExps = new Array<number>(Const.SHIP_TYPES_ALT2.length).fill(0);
  const typeGroupLv175Set = new Set<number>();
  const natLv150Set = new Set<ForeignNatCode>();
  const origCounts = new Map<number, number>();
  const activeOrigCounts = new Map<number, number>();
  const origExpMap = new Map<number, OrigTitleSummary>();
  const origLv99CountMap = new Map<number, number>();
  const origMaxEffLuckMap = new Map<number, number>();
  const ownedFormIdsByOrig = new Map<number, Set<number>>();
  const ownedConvertFormIdsByOrig = new Map<number, Set<number>>();
  const classExpMap = new Map<number, { exp: number; origMaxLv: Map<number, number> }>();

  const natByRawClass = new Map<number, ForeignNatCode>();
  for (let i = 0; i < NAT_DEFS.length; i += 1) {
    const def = NAT_DEFS[i];
    for (let j = 0; j < def.classIds.length; j += 1) {
      natByRawClass.set(def.classIds[j], def.nat);
    }
  }
  const jpnClassSet = new Set<number>(Const.JPN);
  const natUserStats = new Map<ForeignNatCode, { exp: number; grownOrigIds: Set<number> }>();
  let foreignUserExp = 0;

  for (let i = 0; i < shipStock.length; i += 1) {
    const stock = shipStock[i];
    const master = shipMasterMap.get(stock.id);
    totalExp += stock.exp;
    levelSum += stock.level;
    if (stock.level > fleetMaxLv) fleetMaxLv = stock.level;
    if (stock.level >= 99) lv99PlusCount += 1;
    if (stock.level === 99) lv99ExactCount += 1;
    if (stock.level === 100) lv100Count += 1;
    if (stock.level >= Const.MAX_LEVEL) maxLvCount += 1;
    improveLuck += stock.improvement.luck;
    improveHp += stock.improvement.hp;
    improveAsw += stock.improvement.asw;
    if (stock.level > 99) {
      marriageTotal += 1;
      if (stock.level > marriedMaxLevel) marriedMaxLevel = stock.level;
    }
    if (stock.releaseExpand) exSlotTotal += 1;
    if (stock.id === 163 || stock.id === 402) maruyuCount += 1;
    if (stock.id === 163) maruyuUnremodeledCount += 1;
    if (stock.spEffectItems && stock.spEffectItems.some((sp) => sp.kind === 1)) ribbonShipCount += 1;

    if (master) {
      const orig = master.originalId || master.id;
      origCounts.set(orig, (origCounts.get(orig) || 0) + 1);
      if (master.version === 0 && stock.level >= 99) unremodeledLv99Count += 1;
      const currentLuck = master.luck + stock.improvement.luck;
      if (currentLuck >= 100) luck100ShipCount += 1;
      const baseHp = stock.level > 99 ? (master.hp2 || master.hp) : master.hp;
      if (baseHp > 0) {
        validHpShipCount += 1;
        const currentHp = baseHp + stock.improvement.hp;
        if (stock.improvement.hp > 0 && baseHp % 4 === 0 && currentHp % 4 !== 0) {
          escaped4nCount += 1;
        }
        if (currentHp % 4 === 0) {
          current4nCount += 1;
        }
      }
      if (master.luck > 0 && master.luck <= 10 && currentLuck >= 50) {
        if (
          !unluckyOver50Best
          || currentLuck > unluckyOver50Best.currentLuck
          || (
            currentLuck === unluckyOver50Best.currentLuck
            && (stock.level > unluckyOver50Best.level || (stock.level === unluckyOver50Best.level && stock.exp > unluckyOver50Best.exp))
          )
        ) {
          unluckyOver50Best = {
            master,
            baseLuck: master.luck,
            currentLuck,
            level: stock.level,
            exp: stock.exp,
          };
        }
      }
      const isLuckMax = master.maxLuck > master.luck && currentLuck >= master.maxLuck;
      if (isLuckMax) {
        luckMaxShipCount += 1;
      }
      const hasRibbonOrTasuki = Boolean(stock.spEffectItems && stock.spEffectItems.some((sp) => sp.kind === 1 || sp.kind === 2));
      const hasAswCond = master.maxAsw <= 0 || stock.improvement.asw >= 9;
      if (stock.level >= Const.MAX_LEVEL && stock.releaseExpand && hasRibbonOrTasuki && hasAswCond && isLuckMax) {
        ultimateWifeCount += 1;
        if (
          !ultimateWifeBest
          || stock.exp > ultimateWifeBest.exp
          || (stock.exp === ultimateWifeBest.exp && master.id < ultimateWifeBest.master.id)
        ) {
          ultimateWifeBest = { master, level: stock.level, exp: stock.exp };
        }
      }
      if ((!master.isFinal || master.id === 184) && master.nextLv > 0 && stock.level >= master.nextLv + 50) {
        remodelOver50Count += 1;
      }
      if (stock.level >= 99) {
        origLv99CountMap.set(orig, (origLv99CountMap.get(orig) || 0) + 1);
      }
      const effLuck = stock.level > 99 ? Math.max(0, stock.improvement.luck - 4.5) : stock.improvement.luck;
      if (effLuck > (origMaxEffLuckMap.get(orig) ?? -1)) {
        origMaxEffLuckMap.set(orig, effLuck);
      }
      let formSet = ownedFormIdsByOrig.get(orig);
      if (!formSet) {
        formSet = new Set<number>();
        ownedFormIdsByOrig.set(orig, formSet);
      }
      formSet.add(master.id);
      if (!(stock.id === 699 && stock.level <= 1)) {
        let convSet = ownedConvertFormIdsByOrig.get(orig);
        if (!convSet) {
          convSet = new Set<number>();
          ownedConvertFormIdsByOrig.set(orig, convSet);
        }
        convSet.add(master.id);
      }
      // 一隻教判定用: Lv1解体待ち・まるゆ(orig=163)を除いた育成艦の重複のみカウント
      if (stock.level >= 2 && orig !== 163) {
        activeOrigCounts.set(orig, (activeOrigCounts.get(orig) || 0) + 1);
      }

      const investKeys = evalMaxLevelInvestKeys(stock, master);
      const oe = origExpMap.get(orig);
      if (!oe) {
        origExpMap.set(orig, {
          exp: stock.exp,
          count: 1,
          maxLevel: stock.level,
          bestExpMaster: master,
          bestExpVal: stock.exp,
          investLevel: investKeys.length >= 2 ? stock.level : 0,
          investExp: investKeys.length >= 2 ? stock.exp : -1,
          investDetailKeys: investKeys,
        });
      } else {
        oe.exp += stock.exp;
        oe.count += 1;
        if (stock.level > oe.maxLevel) oe.maxLevel = stock.level;
        if (stock.exp > oe.bestExpVal || (stock.exp === oe.bestExpVal && master.version > oe.bestExpMaster.version)) {
          oe.bestExpVal = stock.exp;
          oe.bestExpMaster = master;
        }
        if (
          investKeys.length >= 2
          && (investKeys.length > oe.investDetailKeys.length
            || (investKeys.length === oe.investDetailKeys.length && stock.exp > oe.investExp))
        ) {
          oe.investLevel = stock.level;
          oe.investExp = stock.exp;
          oe.investDetailKeys = investKeys;
        }
      }

      if (master.type2 > 0) {
        const normT2 = normalizeShipClassId(master.type2);
        let ce = classExpMap.get(normT2);
        if (!ce) {
          ce = { exp: 0, origMaxLv: new Map<number, number>() };
          classExpMap.set(normT2, ce);
        }
        ce.exp += stock.exp;
        const prevMax = ce.origMaxLv.get(orig) || 0;
        if (stock.level > prevMax) ce.origMaxLv.set(orig, stock.level);

        const nat = natByRawClass.get(master.type2);
        if (nat) {
          let ns = natUserStats.get(nat);
          if (!ns) {
            ns = { exp: 0, grownOrigIds: new Set<number>() };
            natUserStats.set(nat, ns);
          }
          ns.exp += stock.exp;
          if (stock.level >= 50) ns.grownOrigIds.add(orig);
          if (stock.level >= 150) natLv150Set.add(nat);
        }
        if (!jpnClassSet.has(master.type2)) {
          foreignUserExp += stock.exp;
        }
      }

      const mat = matMap.get(master.id);
      if (mat) {
        blueprints += mat.bp;
        actionReports += mat.rep;
        catapults += mat.cat;
      }
      const stIdx = shipTypeGroupIdx.get(master.type);
      if (stIdx !== undefined) {
        typeExps[stIdx] += stock.exp;
        if (stock.level >= 175) typeGroupLv175Set.add(stIdx);
      }
    }
  }

  const maruyu = Math.max(Math.floor(maruyuCount + (improveLuck - marriageTotal * 4.5) / 1.6), 0);
  const lv99Rate = shipStock.length > 0 ? Math.round((1000 * lv99PlusCount) / shipStock.length) / 10 : 0;
  const lv99ExactRate = shipStock.length > 0 ? Math.round((1000 * lv99ExactCount) / shipStock.length) / 10 : 0;
  const lv100Rate = marriageTotal > 0 ? Math.round((1000 * lv100Count) / marriageTotal) / 10 : 0;
  const avgLevel = shipStock.length > 0 ? Math.round((10 * levelSum) / shipStock.length) / 10 : 0;
  const uniqueOrigCount = origCounts.size;

  let multiOrigCount = 0;
  origCounts.forEach((cnt) => {
    if (cnt >= 2) multiOrigCount += 1;
  });

  let activeMultiOrigCount = 0;
  activeOrigCounts.forEach((cnt) => {
    if (cnt >= 2) activeMultiOrigCount += 1;
  });

  let itemRemodelStars = 0;
  let itemMaxRemodels = 0;
  let itemUniqueCount = 0;
  let itemRemodeledUniqueCount = 0;
  let itemTotalCount = 0;
  let itemRemodeledCount = 0;
  let supportGunCount = 0;
  let fighterMaxCount = 0;
  let seaplaneFighterMaxCount = 0;
  let sonarMaxCount = 0;
  let aswDemonMaxCount = 0;
  let heliAsw10Count = 0;
  let tokudaiMaxCount = 0;
  const myItemOwnedMap = new Map<number, number>();
  const myItemMaxStarMap = new Map<number, number>();

  for (let i = 0; i < itemStock.length; i += 1) {
    const it = itemStock[i];
    let itemSum = 0;
    let hasRemodeled = false;
    for (let r = 0; r <= 10; r += 1) {
      const cnt = it.num[r] || 0;
      if (cnt > 0) {
        itemSum += cnt;
        if (r >= 1) {
          hasRemodeled = true;
          itemRemodeledCount += cnt;
          itemRemodelStars += r * cnt;
          if (r === 10) itemMaxRemodels += cnt;
        }
      }
    }
    if (itemSum > 0) {
      itemUniqueCount += 1;
      itemTotalCount += itemSum;
      if (hasRemodeled) itemRemodeledUniqueCount += 1;
      myItemOwnedMap.set(it.id, (myItemOwnedMap.get(it.id) || 0) + itemSum);
      const maxStarCnt = it.num[10] || 0;
      if (maxStarCnt > 0) {
        myItemMaxStarMap.set(it.id, (myItemMaxStarMap.get(it.id) || 0) + maxStarCnt);
      }
      if (it.id === 193) tokudaiMaxCount += maxStarCnt;
      const iMaster = itemMasterMap?.get(it.id);
      if (iMaster && !iMaster.isEnemyItem) {
        if (iMaster.apiTypeId === 3 && iMaster.accuracy >= 6) {
          supportGunCount += itemSum;
        }
        if (iMaster.apiTypeId === 6 && iMaster.canRemodel) {
          fighterMaxCount += maxStarCnt;
        }
        if (iMaster.apiTypeId === 45 && iMaster.canRemodel) {
          seaplaneFighterMaxCount += maxStarCnt;
        }
        if (iMaster.apiTypeId === 14 || iMaster.apiTypeId === 40) {
          sonarMaxCount += maxStarCnt;
          aswDemonMaxCount += maxStarCnt;
        } else if (iMaster.apiTypeId === 15 && !isExcludedAswDemonItem(iMaster.id, iMaster.name)) {
          aswDemonMaxCount += maxStarCnt;
        }
        if ((iMaster.apiTypeId === 25 || iMaster.apiTypeId === 26) && iMaster.asw >= 10) {
          heliAsw10Count += itemSum;
        }
      }
    }
  }

  const pcts = v2.meta.percentiles;
  const metricDefs: { key: string; titleKey: string; value: number; stat: DistStatV2; decimals?: number; unit?: string }[] = [
    { key: 'totalExp', titleKey: '総経験値', value: totalExp, stat: v2.overall.totalExp },
    { key: 'shipTotal', titleKey: '合計艦娘数', value: shipStock.length, stat: v2.overall.shipTotal },
  ];
  if (v2.overall.lv99PlusCount) {
    metricDefs.push({ key: 'lv99PlusCount', titleKey: 'Lv99以上艦', value: lv99PlusCount, stat: v2.overall.lv99PlusCount });
  }
  if (v2.overall.lv99Rate) {
    metricDefs.push({ key: 'lv99Rate', titleKey: 'Lv99以上率', value: lv99Rate, stat: v2.overall.lv99Rate, decimals: 1, unit: '%' });
  }
  if (v2.overall.avgLevel) {
    metricDefs.push({ key: 'avgLevel', titleKey: '艦隊平均Lv', value: avgLevel, stat: v2.overall.avgLevel, decimals: 1 });
  }
  if (v2.overall.uniqueOrigCount) {
    metricDefs.push({ key: 'uniqueOrigCount', titleKey: '着任艦娘数', value: uniqueOrigCount, stat: v2.overall.uniqueOrigCount });
  }
  if (v2.overall.multiOrigCount) {
    metricDefs.push({ key: 'multiOrigCount', titleKey: '複数持ち系統数', value: multiOrigCount, stat: v2.overall.multiOrigCount });
  }
  metricDefs.push(
    { key: 'marriageTotal', titleKey: 'ケッコン艦', value: marriageTotal, stat: v2.overall.marriageTotal },
    { key: 'exSlotTotal', titleKey: '補強増設艦', value: exSlotTotal, stat: v2.overall.exSlotTotal },
    { key: 'improveLuck', titleKey: '総運改修値', value: improveLuck, stat: v2.overall.improveLuck },
    { key: 'improveHp', titleKey: '総耐久改修値', value: improveHp, stat: v2.overall.improveHp },
    { key: 'improveAsw', titleKey: '総対潜改修値', value: improveAsw, stat: v2.overall.improveAsw },
    { key: 'maruyu', titleKey: 'まるゆ指数', value: maruyu, stat: v2.overall.maruyu },
    { key: 'blueprints', titleKey: '改装設計図消費数', value: blueprints, stat: v2.overall.blueprints },
    { key: 'actionReports', titleKey: '戦闘詳報消費数', value: actionReports, stat: v2.overall.actionReports },
    { key: 'catapults', titleKey: 'カタパルト消費数', value: catapults, stat: v2.overall.catapults },
    { key: 'itemRemodelStars', titleKey: '総装備改修値', value: itemRemodelStars, stat: v2.overall.itemRemodelStars },
    { key: 'itemMaxRemodels', titleKey: '★10装備数', value: itemMaxRemodels, stat: v2.overall.itemMaxRemodels },
  );
  if (v2.overall.itemUniqueCount) {
    metricDefs.push({ key: 'itemUniqueCount', titleKey: '所持装備種類数', value: itemUniqueCount, stat: v2.overall.itemUniqueCount });
  }
  if (v2.overall.itemRemodeledUniqueCount) {
    metricDefs.push({
      key: 'itemRemodeledUniqueCount',
      titleKey: '改修済み装備種類数',
      value: itemRemodeledUniqueCount,
      stat: v2.overall.itemRemodeledUniqueCount,
    });
  }
  if (v2.overall.itemTotalCount) {
    metricDefs.push({ key: 'itemTotalCount', titleKey: '総装備保有数', value: itemTotalCount, stat: v2.overall.itemTotalCount });
  }

  const metrics: OverallMetricComparison[] = [];
  const metricByKey = new Map<string, OverallMetricComparison>();
  for (let i = 0; i < metricDefs.length; i += 1) {
    const def = metricDefs[i];
    const pRes = calcPercentileFromDist(def.value, def.stat, pcts);
    const row: OverallMetricComparison = {
      key: def.key,
      titleKey: def.titleKey,
      avg: def.stat.avg,
      med: def.stat.med,
      max: def.stat.max,
      value: def.value,
      deviation: calcDeviation(def.value, def.stat.avg, def.stat.div),
      percentile: pRes.percentile,
      topPercent: pRes.topPercent,
      decimals: def.decimals,
      unit: def.unit,
    };
    metrics.push(row);
    metricByKey.set(def.key, row);
  }

  const hasItems = hasAnyOwnedItem(itemStock);
  const getP = (key: string): number => metricByKey.get(key)?.percentile ?? 50;
  const modPercentile = Math.round(((getP('improveLuck') + getP('improveHp') + getP('improveAsw')) / 3) * 10) / 10;
  const equipPercentile = hasItems
    ? Math.round(((getP('itemRemodelStars') + getP('itemMaxRemodels')) / 2) * 10) / 10
    : null;

  const radarSixUser: (number | null)[] = [
    getP('totalExp'),
    metricByKey.has('lv99PlusCount') ? getP('lv99PlusCount') : getP('marriageTotal'),
    modPercentile,
    getP('exSlotTotal'),
    equipPercentile,
    getP('shipTotal'),
  ];
  const radarSixMedian = [50, 50, 50, 50, 50, 50];
  const radarSixTop10 = [90, 90, 90, 90, 90, 90];

  const shipTypeUserShares = typeExps.map((exp) => (totalExp > 0 ? Math.round((10000 * exp) / totalExp) / 100 : 0));
  const shipTypeServerShares = Const.SHIP_TYPES_ALT2.map((_, idx) => {
    const found = v2.overall.byShipType.find((s) => s.idx === idx);
    return found ? found.expShare : 0;
  });

  const origStatMap = new Map<number, AnalyzeOrigShipV2>();
  for (let i = 0; i < v2.origShips.length; i += 1) {
    origStatMap.set(v2.origShips[i].o, v2.origShips[i]);
  }

  // 全実装艦の艦型別 orig 数・国籍別 orig 数を算出（フォールバック期待比用）＋新規称号用系統集計
  const masterOrigsByClass = new Map<number, number>();
  const masterOrigIdsByClass = new Map<number, number[]>();
  const masterOrigsByNat = new Map<ForeignNatCode, number>();
  let masterForeignOrigTotal = 0;
  let convertCompleteCount = 0;
  let museumCount = 0;
  let k2WaitingCount = 0;
  origGroups.forEach((group, origId) => {
    if (!group.length) return;
    let latest = group[0];
    for (let i = 1; i < group.length; i += 1) {
      if (group[i].version > latest.version) latest = group[i];
    }
    if (latest.type2 > 0) {
      const normT2 = normalizeShipClassId(latest.type2);
      masterOrigsByClass.set(normT2, (masterOrigsByClass.get(normT2) || 0) + 1);
      const classOrigs = masterOrigIdsByClass.get(normT2);
      if (classOrigs) classOrigs.push(origId);
      else masterOrigIdsByClass.set(normT2, [origId]);
      const nat = natByRawClass.get(latest.type2);
      if (nat) {
        masterOrigsByNat.set(nat, (masterOrigsByNat.get(nat) || 0) + 1);
      }
      if (!jpnClassSet.has(latest.type2)) {
        masterForeignOrigTotal += 1;
      }
    }

    const finals = group.filter((s) => s.isFinal && s.id !== 184);
    if (finals.length >= 2) {
      const ownedConv = ownedConvertFormIdsByOrig.get(origId);
      if (ownedConv && finals.every((f) => ownedConv.has(f.id))) {
        convertCompleteCount += 1;
      }
    }

    const initForms = group.filter((s) => s.version === 0 && !s.isFinal);
    const midForms = group.filter((s) => s.version > 0 && !s.isFinal);
    const finalForms = group.filter((s) => s.isFinal);
    if (initForms.length > 0 && midForms.length > 0 && finalForms.length > 0) {
      const ownedForms = ownedFormIdsByOrig.get(origId);
      if (
        ownedForms
        && initForms.some((s) => ownedForms.has(s.id))
        && midForms.some((s) => ownedForms.has(s.id))
        && finalForms.some((s) => ownedForms.has(s.id))
      ) {
        museumCount += 1;
      }
    }

    if (latest.version <= 1 && (origExpMap.get(origId)?.maxLevel ?? 0) >= 99) {
      k2WaitingCount += 1;
    }
  });

  let origLv99PlusCount = 0;
  let origMarriedCount = 0;
  origExpMap.forEach((entry) => {
    if (entry.maxLevel >= 99) origLv99PlusCount += 1;
    if (entry.maxLevel >= 100) origMarriedCount += 1;
  });

  const sameShipAdmiralCandidates: { origId: number; lv99Count: number; exp: number; bestExpMaster: ShipMaster }[] = [];
  origLv99CountMap.forEach((lv99Cnt, origId) => {
    if (lv99Cnt >= 10) {
      const oe = origExpMap.get(origId);
      if (oe) {
        sameShipAdmiralCandidates.push({
          origId,
          lv99Count: lv99Cnt,
          exp: oe.exp,
          bestExpMaster: oe.bestExpMaster,
        });
      }
    }
  });

  const classNameMap = new Map<number, string>();
  for (let i = 0; i < Const.SHIP_TYPES_ALT_INFO.length; i += 1) {
    classNameMap.set(Const.SHIP_TYPES_ALT_INFO[i].id, Const.SHIP_TYPES_ALT_INFO[i].name);
  }
  let sistersAllMarried: { className: string; size: number } | null = null;
  masterOrigIdsByClass.forEach((origIds, normT2) => {
    if (origIds.length < 7) return;
    if (!origIds.every((oId) => (origExpMap.get(oId)?.maxLevel ?? 0) >= 100)) return;
    const className = classNameMap.get(normT2) || String(normT2);
    if (!sistersAllMarried || origIds.length > sistersAllMarried.size) {
      sistersAllMarried = { className, size: origIds.length };
    }
  });

  let starterOshiShip: { origId: number; name: string; shipId: number; maxLv: number } | null = null;
  if (fleetMaxLv >= 180) {
    let bestStarterExp = -1;
    STARTER_ORIG_IDS.forEach((origId) => {
      const oe = origExpMap.get(origId);
      if (oe && oe.maxLevel === fleetMaxLv && oe.exp > bestStarterExp) {
        bestStarterExp = oe.exp;
        const baseInfo = resolveSingleShipBaseName(origId, oe.bestExpMaster, origGroups, shipMasterMap);
        starterOshiShip = {
          origId,
          name: baseInfo.name,
          shipId: baseInfo.shipId,
          maxLv: oe.maxLevel,
        };
      }
    });
  }

  let fateChangerShip: { origId: number; name: string; shipId: number; rate: number; effLuck: number } | null = null;
  origMaxEffLuckMap.forEach((effLuck, origId) => {
    if (effLuck < 20) return;
    const stat = origStatMap.get(origId);
    if (!stat || stat.oc <= 0 || stat.luoc === undefined) return;
    const rate = (100 * stat.luoc) / stat.oc;
    if (rate < 1) {
      const oe = origExpMap.get(origId);
      if (!oe) return;
      if (
        !fateChangerShip
        || rate < fateChangerShip.rate
        || (rate === fateChangerShip.rate && effLuck > fateChangerShip.effLuck)
      ) {
        const baseInfo = resolveSingleShipBaseName(origId, oe.bestExpMaster, origGroups, shipMasterMap);
        fateChangerShip = {
          origId,
          name: baseInfo.name,
          shipId: baseInfo.shipId,
          rate,
          effLuck,
        };
      }
    }
  });

  let rareItemOwnedCount = 0;
  let rareMaxStarItemCount = 0;
  if (hasItems && v2.meta.itemCount > 0) {
    for (let i = 0; i < v2.items.length; i += 1) {
      const stat = v2.items[i];
      if (stat.i > 1500) continue;
      if (itemMasterMap && itemMasterMap.get(stat.i)?.isEnemyItem) continue;
      if (v2.period !== 'all' && (myItemOwnedMap.get(stat.i) || 0) > 0 && (100 * stat.oc) / v2.meta.itemCount < 25) {
        rareItemOwnedCount += 1;
      }
      if (stat.ro !== undefined && (myItemMaxStarMap.get(stat.i) || 0) > 0 && (100 * stat.ro[2]) / v2.meta.itemCount < 1) {
        rareMaxStarItemCount += 1;
      }
    }
  }

  // サーバーの艦型別シェア・国籍別シェア構築（byShipClass 優先、未集計時は実装艦数比へフォールバック）
  const byShipClass = v2.overall.byShipClass || {};
  const hasServerByClass = Object.keys(byShipClass).length > 0;
  const classServerShares = new Map<number, number>();
  const natServerShares = new Map<ForeignNatCode, number>();
  let foreignServerShare = 0;

  if (hasServerByClass) {
    const classKeys = Object.keys(byShipClass);
    for (let i = 0; i < classKeys.length; i += 1) {
      const rawId = Number(classKeys[i]);
      const share = byShipClass[rawId] || 0;
      const normId = normalizeShipClassId(rawId);
      classServerShares.set(normId, (classServerShares.get(normId) || 0) + share);
      if (rawId > 0 && !jpnClassSet.has(rawId)) {
        foreignServerShare += share;
      }
    }
    for (let i = 0; i < NAT_DEFS.length; i += 1) {
      const def = NAT_DEFS[i];
      let sum = 0;
      for (let j = 0; j < def.classIds.length; j += 1) {
        sum += byShipClass[def.classIds[j]] || 0;
      }
      natServerShares.set(def.nat, sum);
    }
  } else {
    const masterBase = Math.max(1, origGroups.size);
    masterOrigsByClass.forEach((cnt, normId) => {
      classServerShares.set(normId, (100 * cnt) / masterBase);
    });
    for (let i = 0; i < NAT_DEFS.length; i += 1) {
      const def = NAT_DEFS[i];
      natServerShares.set(def.nat, (100 * (masterOrigsByNat.get(def.nat) || 0)) / masterBase);
    }
    foreignServerShare = (100 * masterForeignOrigTotal) / masterBase;
  }

  const marriageRate = shipStock.length > 0 ? Math.round((1000 * marriageTotal) / shipStock.length) / 10 : 0;
  const unluckyOver50Ship = unluckyOver50Best
    ? {
      name: unluckyOver50Best.master.name,
      shipId: unluckyOver50Best.master.id,
      baseLuck: unluckyOver50Best.baseLuck,
      currentLuck: unluckyOver50Best.currentLuck,
    }
    : null;
  const ultimateWife = ultimateWifeBest
    ? {
      name: ultimateWifeBest.master.name,
      shipId: ultimateWifeBest.master.id,
      level: ultimateWifeBest.level,
      count: ultimateWifeCount,
    }
    : null;
  const titles = diagnoseAdmiralTitles({
    period: v2.period,
    metricByKey,
    percentiles: pcts,
    shipTypeUserShares,
    shipTypeServerShares,
    shipTotal: shipStock.length,
    levelSum,
    avgLevel,
    totalExp,
    multiOrigCount,
    activeMultiOrigCount,
    uniqueOrigCount,
    origLv99PlusCount,
    origMarriedCount,
    totalMasterOrigCount: origGroups.size,
    marriageTotal,
    marriedMaxLevel,
    marriageRate,
    lv99ExactCount,
    lv99ExactRate,
    lv100Count,
    lv100Rate,
    maxLvCount,
    unremodeledLv99Count,
    typeGroupLv175Count: typeGroupLv175Set.size,
    natLv150Count: natLv150Set.size,
    ribbonShipCount,
    maruyuUnremodeledCount,
    luck100ShipCount,
    escaped4nCount,
    current4nCount,
    validHpShipCount,
    unluckyOver50Ship,
    luckMaxShipCount,
    ultimateWife,
    remodelOver50Count,
    convertCompleteCount,
    museumCount,
    k2WaitingCount,
    sameShipAdmiralCandidates,
    sistersAllMarried,
    starterOshiShip,
    fateChangerShip,
    maruyu,
    hasItems,
    itemMaxRemodels,
    itemRemodeledCount,
    supportGunCount,
    fighterMaxCount,
    seaplaneFighterMaxCount,
    sonarMaxCount,
    aswDemonMaxCount,
    heliAsw10Count,
    tokudaiMaxCount,
    rareItemOwnedCount,
    rareMaxStarItemCount,
    origExpMap,
    classExpMap,
    masterOrigsByClass,
    classServerShares,
    origStatMap,
    origGroups,
    shipMasterMap,
    natUserStats,
    natServerShares,
    byNationality: v2.overall.byNationality,
    foreignUserExp,
    foreignServerShare,
    topFavorite: pickTopFavoriteShip(shipStock, shipMasterMap, origStatMap),
  });

  return {
    metrics,
    radarSixUser,
    radarSixMedian,
    radarSixTop10,
    hasItemData: hasItems,
    shipTypeUserShares,
    shipTypeServerShares,
    titles,
    multiOrigCount,
    marriageRate,
  };
}

/** 艦娘の自分比較（Lv偏差値・総EXP偏差値・偏愛度・レア着任・未着任定番） */
export function computeShipComparisons(
  shipStock: readonly ShipStock[],
  shipMasterMap: ReadonlyMap<number, ShipMaster>,
  v2: AnalyzeResultV2,
  options: {
    useOrigMode: boolean;
    shipTypesFilter: readonly number[] | null;
    includeInitial: boolean;
    includeIntermediate: boolean;
    includeFinal: boolean;
  },
): {
  deviations: ShipDeviationRow[];
  expDeviations: ShipExpDeviationRow[];
  favorites: FavoriteShipRow[];
  expRanking: ShipExpRankingRow[];
  rareOwned: RareOrMissingShipRow[];
  missingPopular: RareOrMissingShipRow[];
} {
  const baseCount = Math.max(1, v2.meta.shipCount);
  const origStatMap = new Map<number, AnalyzeOrigShipV2>();
  for (let i = 0; i < v2.origShips.length; i += 1) {
    origStatMap.set(v2.origShips[i].o, v2.origShips[i]);
  }
  const shipStatMap = new Map<number, AnalyzeShipV2>();
  for (let i = 0; i < v2.ships.length; i += 1) {
    shipStatMap.set(v2.ships[i].i, v2.ships[i]);
  }

  // orig ごとの自分の保有集約
  const myByOrig = aggregateMyShipsByOrig(shipStock, shipMasterMap);

  // 1) 艦娘Lv偏差値
  const deviations: ShipDeviationRow[] = [];
  if (options.useOrigMode) {
    myByOrig.forEach((entry) => {
      const stat = origStatMap.get(entry.origId);
      if (!stat || stat.dv <= 0) return;
      if (options.shipTypesFilter && !options.shipTypesFilter.includes(entry.bestMaster.type)) return;
      const deviation = calcDeviation(entry.maxLevel, stat.av, stat.dv);
      deviations.push({
        data: entry.bestMaster,
        origId: entry.origId,
        level: entry.maxLevel,
        deviation,
        color: getChipColor(deviation),
        isLight: deviation <= 55 && deviation > 38,
        isDark: deviation > 55 || deviation <= 38,
      });
    });
  } else {
    const seenKey = new Set<string>();
    for (let i = 0; i < shipStock.length; i += 1) {
      const stock = shipStock[i];
      const master = shipMasterMap.get(stock.id);
      const stat = shipStatMap.get(stock.id);
      if (!master || !stat || stat.dv <= 0) continue;
      if (options.shipTypesFilter && !options.shipTypesFilter.includes(master.type)) continue;

      const isInitial = master.version === 0 && !master.isFinal;
      const isIntermediate = master.version > 0 && !master.isFinal;
      const { isFinal } = master;
      if (
        (!options.includeInitial && isInitial)
        || (!options.includeIntermediate && isIntermediate)
        || (!options.includeFinal && isFinal)
      ) {
        continue;
      }

      const dupKey = `${stock.id}:${stock.level}`;
      if (seenKey.has(dupKey)) continue;
      seenKey.add(dupKey);

      const deviation = calcDeviation(stock.level, stat.av, stat.dv);
      deviations.push({
        data: master,
        origId: master.originalId || master.id,
        level: stock.level,
        deviation,
        color: getChipColor(deviation),
        isLight: deviation <= 55 && deviation > 38,
        isDark: deviation > 55 || deviation <= 38,
      });
    }
  }
  deviations.sort((a, b) => b.deviation - a.deviation);

  // 1.5) 艦娘総EXP偏差値（艦娘ごと統合 / 改装形態別）
  const expDeviations: ShipExpDeviationRow[] = [];
  if (options.useOrigMode) {
    myByOrig.forEach((entry) => {
      const stat = origStatMap.get(entry.origId);
      if (!stat || stat.eav === undefined || stat.edv === undefined || stat.edv <= 0) return;
      if (options.shipTypesFilter && !options.shipTypesFilter.includes(entry.bestMaster.type)) return;
      const deviation = calcDeviation(entry.expSum, stat.eav, stat.edv);
      expDeviations.push({
        data: entry.bestMaster,
        origId: entry.origId,
        maxLevel: entry.maxLevel,
        count: entry.count,
        totalExp: entry.expSum,
        deviation,
        color: getChipColor(deviation),
        isLight: deviation <= 55 && deviation > 38,
        isDark: deviation > 55 || deviation <= 38,
      });
    });
  } else {
    const myByShipId = new Map<number, { master: ShipMaster; origId: number; maxLevel: number; count: number; expSum: number }>();
    for (let i = 0; i < shipStock.length; i += 1) {
      const stock = shipStock[i];
      const master = shipMasterMap.get(stock.id);
      if (!master) continue;
      if (options.shipTypesFilter && !options.shipTypesFilter.includes(master.type)) continue;

      const isInitial = master.version === 0 && !master.isFinal;
      const isIntermediate = master.version > 0 && !master.isFinal;
      const { isFinal } = master;
      if (
        (!options.includeInitial && isInitial)
        || (!options.includeIntermediate && isIntermediate)
        || (!options.includeFinal && isFinal)
      ) {
        continue;
      }

      const cur = myByShipId.get(stock.id);
      if (!cur) {
        myByShipId.set(stock.id, {
          master,
          origId: master.originalId || master.id,
          maxLevel: stock.level,
          count: 1,
          expSum: stock.exp,
        });
      } else {
        cur.count += 1;
        cur.expSum += stock.exp;
        if (stock.level > cur.maxLevel) cur.maxLevel = stock.level;
      }
    }
    myByShipId.forEach((entry, shipId) => {
      const stat = shipStatMap.get(shipId);
      if (!stat || stat.eav === undefined || stat.edv === undefined || stat.edv <= 0) return;
      const deviation = calcDeviation(entry.expSum, stat.eav, stat.edv);
      expDeviations.push({
        data: entry.master,
        origId: entry.origId,
        maxLevel: entry.maxLevel,
        count: entry.count,
        totalExp: entry.expSum,
        deviation,
        color: getChipColor(deviation),
        isLight: deviation <= 55 && deviation > 38,
        isDark: deviation > 55 || deviation <= 38,
      });
    });
  }
  expDeviations.sort((a, b) => (b.deviation !== a.deviation ? b.deviation - a.deviation : b.totalExp - a.totalExp));

  // 2) 偏愛度（ガチ投資）ランキング（orig 単位）
  const favorites: FavoriteShipRow[] = [];
  myByOrig.forEach((entry) => {
    const stat = origStatMap.get(entry.origId);
    if (!stat) return;
    const score = calcFavoriteScore(entry, stat);
    if (score <= 0) return;

    const tags: string[] = [`Lv${entry.maxLevel}`];
    if (entry.count >= 2) tags.push(`${entry.count}隻`);
    if (entry.exCount > 0) tags.push('補強増設');
    if (entry.effectiveLuck >= 3) tags.push(`運+${Math.round(entry.effectiveLuck)}`);
    if (entry.hpSum > 0) tags.push(`耐久+${entry.hpSum}`);
    if (entry.aswSum > 0) tags.push(`対潜+${entry.aswSum}`);
    if (entry.ribbonCount > 0) tags.push('リボン');
    if (entry.tasukiCount > 0) tags.push('たすき');

    favorites.push({
      data: entry.bestMaster,
      origId: entry.origId,
      maxLevel: entry.maxLevel,
      totalLevel: entry.levelSum,
      totalLuck: Math.round(entry.effectiveLuck),
      totalHp: entry.hpSum,
      totalAsw: entry.aswSum,
      exCount: entry.exCount,
      ribbonCount: entry.ribbonCount,
      tasukiCount: entry.tasukiCount,
      count: entry.count,
      score,
      tags,
    });
  });
  favorites.sort((a, b) => b.score - a.score);

  // 2.5) 艦娘毎 (orig 統合) 合算EXPランキング
  const expRanking: ShipExpRankingRow[] = [];
  myByOrig.forEach((entry) => {
    const stat = origStatMap.get(entry.origId);
    expRanking.push({
      data: entry.bestMaster,
      origId: entry.origId,
      maxLevel: entry.maxLevel,
      count: entry.count,
      totalExp: entry.expSum,
      serverMaxExpTotal: stat?.met ?? 0,
    });
  });
  expRanking.sort((a, b) => (b.totalExp !== a.totalExp ? b.totalExp - a.totalExp : b.maxLevel - a.maxLevel));

  // 3) レア着任艦 & 未着任の定番艦
  const rareOwned: RareOrMissingShipRow[] = [];
  const missingPopular: RareOrMissingShipRow[] = [];

  for (let i = 0; i < v2.origShips.length; i += 1) {
    const stat = v2.origShips[i];
    const baseMaster = shipMasterMap.get(stat.o);
    if (!baseMaster) continue;
    const rate = Math.round((1000 * stat.oc) / baseCount) / 10;
    const cohort = v2.topCohort.origShips[String(stat.o)];
    const topCohortRate = cohort ? cohort[0] : 0;
    const mine = myByOrig.get(stat.o);

    if (mine) {
      rareOwned.push({
        data: mine.bestMaster,
        origId: stat.o,
        rate,
        topCohortRate,
        ownedCount: mine.count,
        maxLevel: mine.maxLevel,
      });
    } else {
      missingPopular.push({
        data: baseMaster,
        origId: stat.o,
        rate,
        topCohortRate,
        ownedCount: 0,
        maxLevel: 0,
      });
    }
  }
  rareOwned.sort((a, b) => (a.rate !== b.rate ? a.rate - b.rate : b.maxLevel - a.maxLevel));
  missingPopular.sort((a, b) => (b.rate !== a.rate ? b.rate - a.rate : b.topCohortRate - a.topCohortRate));

  return {
    deviations,
    expDeviations,
    favorites,
    expRanking,
    rareOwned,
    missingPopular,
  };
}

/** 装備の自分比較（レア装備・★10レア・未所持定番・改修不足おすすめ） */
export function computeItemComparisons(
  itemStock: readonly ItemStock[],
  itemMasterMap: ReadonlyMap<number, ItemMaster>,
  v2: AnalyzeResultV2,
  useTopCohortBase: boolean,
): {
  rareOwned: ItemComparisonRow[];
  rareMaxStar: ItemComparisonRow[];
  missingPopular: ItemComparisonRow[];
  underRemodeled: ItemComparisonRow[];
} {
  const baseCount = Math.max(1, v2.meta.itemCount);
  const myItemMap = new Map<number, { total: number; maxStar: number; maxStarCount: number }>();

  for (let i = 0; i < itemStock.length; i += 1) {
    const st = itemStock[i];
    let total = 0;
    let maxStar = 0;
    let maxStarCount = 0;
    for (let r = 0; r <= 10; r += 1) {
      const cnt = st.num[r] || 0;
      if (cnt > 0) {
        total += cnt;
        maxStar = r;
        if (r === 10) maxStarCount = cnt;
      }
    }
    if (total > 0) {
      myItemMap.set(st.id, { total, maxStar, maxStarCount });
    }
  }

  const rareOwned: ItemComparisonRow[] = [];
  const rareMaxStar: ItemComparisonRow[] = [];
  const missingPopular: ItemComparisonRow[] = [];
  const underRemodeled: ItemComparisonRow[] = [];

  for (let i = 0; i < v2.items.length; i += 1) {
    const stat: AnalyzeItemV2 = v2.items[i];
    const master = itemMasterMap.get(stat.i);
    if (!master || master.isEnemyItem) continue;

    const hasRemodelStat = !!(stat.rm || stat.ro || stat.ar !== undefined);
    const serverRate = Math.round((1000 * stat.oc) / baseCount) / 10;
    const serverMaxStarRate = stat.ro !== undefined ? Math.round((1000 * stat.ro[2]) / baseCount) / 10 : null;
    const serverAvgRemodel = stat.ar !== undefined ? stat.ar : null;
    const cohort = v2.topCohort.items[String(stat.i)];
    const hasTopCohort = v2.topCohort.itemCount > 0 && cohort !== undefined;
    const topCohortRate = hasTopCohort ? cohort[0] : null;
    const topCohortMaxStarRate = hasTopCohort && hasRemodelStat ? cohort[1] : null;
    const topCohortAvgRemodel = hasTopCohort && hasRemodelStat ? cohort[2] : null;

    const mine = myItemMap.get(stat.i);
    let rareScore = 0;
    if (mine) {
      const refRate = useTopCohortBase && topCohortRate !== null ? topCohortRate : serverRate;
      const rarityBase = Math.log2(100 / Math.max(refRate, 0.2)) * 12;

      let starBonus = 0;
      if (mine.maxStar > 0) {
        let starTierRate = refRate;
        if (mine.maxStar === 10) {
          if (useTopCohortBase && topCohortMaxStarRate !== null) {
            starTierRate = topCohortMaxStarRate;
          } else if (stat.ro && stat.ro[2] > 0) {
            starTierRate = (100 * stat.ro[2]) / baseCount;
          }
        } else if (mine.maxStar >= 6 && stat.ro && stat.ro[1] > 0) {
          starTierRate = (100 * stat.ro[1]) / baseCount;
        } else if (stat.ro && stat.ro[0] > 0) {
          starTierRate = (100 * stat.ro[0]) / baseCount;
        }
        const starRarityBonus = Math.log2(100 / Math.max(starTierRate, 0.2)) * 10 * (mine.maxStar / 10);
        const refAvgForEffort = useTopCohortBase && topCohortAvgRemodel !== null
          ? topCohortAvgRemodel
          : (serverAvgRemodel ?? 0);
        const starEffortBonus = mine.maxStar * 2.2
          + Math.min(Math.max(0, mine.maxStarCount - 1), 5) * 6
          + Math.max(0, mine.maxStar - refAvgForEffort) * 1.8;
        starBonus = starRarityBonus + starEffortBonus;
      }

      let countBonus = 0;
      if (mine.total >= 2) {
        const ownerAvg = stat.tc / Math.max(1, stat.oc);
        const rarityWeight = Math.min(1, Math.max(0, (85 - refRate) / 70));
        const countExcess = Math.max(0, mine.total - ownerAvg);
        countBonus = Math.log2(1 + mine.total / Math.max(ownerAvg, 1)) * 14 * (0.3 + 0.7 * rarityWeight)
          + Math.min(countExcess, 6) * 3.5 * rarityWeight;
      }

      let practicalFactor = 1;
      if (topCohortRate !== null) {
        const demandRatio = topCohortRate / Math.max(serverRate, 0.5);
        practicalFactor = Math.min(1.3, Math.max(0.55, 0.55 + 0.3 * Math.min(demandRatio, 2.5)));
      }
      rareScore = Math.round((rarityBase + starBonus + countBonus) * practicalFactor * 10) / 10;
    }

    const row: ItemComparisonRow = {
      data: master,
      ownedCount: mine ? mine.total : 0,
      ownedMaxStar: mine ? mine.maxStar : 0,
      ownedMaxStarCount: mine ? mine.maxStarCount : 0,
      serverRate,
      serverMaxStarRate,
      serverAvgRemodel,
      topCohortRate,
      topCohortMaxStarRate,
      topCohortAvgRemodel,
      rareScore,
      gap: 0,
    };

    if (mine) {
      rareOwned.push(row);
      if (mine.maxStarCount > 0) {
        if (useTopCohortBase) {
          if (topCohortMaxStarRate !== null) {
            rareMaxStar.push(row);
          }
        } else if (serverMaxStarRate !== null && stat.ro !== undefined && stat.ro[2] > 0) {
          rareMaxStar.push(row);
        }
      }
      const refAvg = useTopCohortBase ? topCohortAvgRemodel : serverAvgRemodel;
      const refRate = useTopCohortBase ? topCohortRate : serverRate;
      if (master.canRemodel && refRate !== null && refAvg !== null && refRate >= 25 && refAvg >= 2.5 && mine.maxStar < refAvg - 1.2) {
        underRemodeled.push({ ...row, gap: Math.round((refAvg - mine.maxStar) * 100) / 100 });
      }
    } else {
      const refRate = useTopCohortBase ? topCohortRate : serverRate;
      if (refRate !== null && refRate >= 10) {
        missingPopular.push({ ...row, gap: refRate });
      }
    }
  }

  rareOwned.sort((a, b) => {
    if (b.rareScore !== a.rareScore) return b.rareScore - a.rareScore;
    if (useTopCohortBase) {
      const aTop = a.topCohortRate ?? Infinity;
      const bTop = b.topCohortRate ?? Infinity;
      if (aTop !== bTop) return aTop - bTop;
    }
    return a.serverRate - b.serverRate;
  });
  rareMaxStar.sort((a, b) => {
    if (useTopCohortBase) {
      const aTop = a.topCohortMaxStarRate ?? Infinity;
      const bTop = b.topCohortMaxStarRate ?? Infinity;
      if (aTop !== bTop) return aTop - bTop;
      if (b.ownedMaxStarCount !== a.ownedMaxStarCount) return b.ownedMaxStarCount - a.ownedMaxStarCount;
      return (a.serverMaxStarRate ?? Infinity) - (b.serverMaxStarRate ?? Infinity);
    }
    const aSrv = a.serverMaxStarRate ?? Infinity;
    const bSrv = b.serverMaxStarRate ?? Infinity;
    if (aSrv !== bSrv) return aSrv - bSrv;
    return b.ownedMaxStarCount - a.ownedMaxStarCount;
  });
  missingPopular.sort((a, b) => b.gap - a.gap);
  underRemodeled.sort((a, b) => b.gap - a.gap);

  return {
    rareOwned,
    rareMaxStar,
    missingPopular,
    underRemodeled,
  };
}

const CONVERT_COLORS = ['#1976D2', '#2E7D32', '#F57C00', '#7B1FA2'];
const CONVERT_MULTI_COLOR = '#EC407A';

/** コンバート艦38系統の積み上げバー表示用データを構築 */
export function buildConvertDisplayRows(
  v2: AnalyzeResultV2,
  shipMasterMap: ReadonlyMap<number, ShipMaster>,
): ConvertDisplayRow[] {
  const rows: ConvertDisplayRow[] = [];

  for (let i = 0; i < v2.converts.length; i += 1) {
    const conv: AnalyzeConvertV2 = v2.converts[i];
    if (!conv.owners || !conv.ids.length) continue;

    const base = shipMasterMap.get(conv.ids[0]) || shipMasterMap.get(conv.o);
    if (!base) continue;

    const segments: ConvertDisplaySegment[] = [];
    for (let j = 0; j < conv.ids.length; j += 1) {
      const ship = shipMasterMap.get(conv.ids[j]) || null;
      const count = conv.only[j] || 0;
      const rate = Math.round((1000 * count) / conv.owners) / 10;
      segments.push({
        label: ship ? ship.name : `ID:${conv.ids[j]}`,
        ship,
        rate,
        count,
        isMulti: false,
        color: CONVERT_COLORS[j % CONVERT_COLORS.length],
      });
    }

    const multiRate = Math.round((1000 * conv.multi) / conv.owners) / 10;
    if (conv.multi > 0) {
      segments.push({
        label: '複数形態所持',
        ship: null,
        rate: multiRate,
        count: conv.multi,
        isMulti: true,
        color: CONVERT_MULTI_COLOR,
      });
    }

    rows.push({
      origId: conv.o,
      base,
      owners: conv.owners,
      multiRate,
      segments,
    });
  }

  rows.sort((a, b) => {
    if (a.base.type !== b.base.type) return a.base.type - b.base.type;
    return b.owners - a.owners;
  });

  return rows;
}

const DUPLICATE_FORM_SUFFIX: Record<number, { ja: string; en: string }> = {
  699: { ja: '(特務艦)', en: '(Special)' },
  645: { ja: '(灯台補給船)', en: '(Lighthouse)' },
  650: { ja: '(南極観測船)', en: '(Antarctic)' },
  740: { ja: '(巡洋戦艦)', en: '(BC)' },
  741: { ja: '(正規空母)', en: '(CV)' },
  1022: { ja: '(巡洋戦艦)', en: '(BC)' },
  1027: { ja: '(正規空母)', en: '(CV)' },
};

/** 宗谷・Gloriousなど同名で別形態が存在する艦に区別用サフィックスを付加 */
export function appendDistinctFormSuffix(shipId: number, baseName: string, isJapanese: boolean): string {
  const suffix = DUPLICATE_FORM_SUFFIX[shipId];
  if (!suffix) return baseName;
  return `${baseName}${isJapanese ? suffix.ja : suffix.en}`;
}
