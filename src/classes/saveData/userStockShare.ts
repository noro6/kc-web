import axios from 'axios';

export type AnalyzePeriod = 'all' | '365d' | '180d';

export type ForeignNatCode = 'USA' | 'GBR' | 'ITA' | 'DEU' | 'FRA' | 'RUS';

export interface AnalyzeTitleStatV2 {
  id: string;
  eligibleCount: number;
  earnedCount: number;
  earnedRate: number;
}

export interface AnalyzeResultResponse {
  v: number;
  /** LZString.compressToEncodedURIComponent の出力文字列 */
  data: string;
  updatedAt: string;
}

export interface DistStatV2 {
  avg: number;
  med: number;
  div: number;
  max: number;
  p: number[];
}

export interface NationalityDistStatV2 {
  exp: DistStatV2;
  expShare: DistStatV2;
}

export interface ShipTypeOverallStatV2 {
  idx: number;
  avgCount: number;
  avgLevel: number;
  medLevel: number;
  avgExp: number;
  expShare: number;
}

export interface AnalyzeOrigShipV2 {
  /** origId */
  o: number;
  /** 在籍提督数（1隻以上） */
  oc: number;
  /** 総在籍隻数 */
  tc: number;
  /** 保有隻数分布 [1隻, 2隻, 3隻, 4隻+] の提督数 */
  cd: [number, number, number, number];
  /** 最多保有隻数 */
  mx: number;
  /** ケッコン提督数（1隻以上 Lv>=100） */
  mc: number;
  /** ケッコン総隻数 */
  mtc: number;
  /** メイン艦（最高Lv個体）平均Lv */
  av: number;
  /** メイン艦中央Lv */
  md: number;
  /** メイン艦Lv標準偏差 */
  dv: number;
  /** メイン艦Lv分布ヒストグラム（12区間） */
  lh: number[];
  /** 増設開放総隻数 */
  rc: number;
  /** 増設開放提督数（1隻以上） */
  roc: number;
  /** 海色リボン総数 */
  sc: number;
  /** 白たすき総数 */
  wt: number;
  /** 運改修合計 */
  lu: number;
  /** 実質運改修済み個体数（未婚 luck>0 または 既婚 luck>=7） */
  luc: number;
  /** 実質運改修提督数（1隻以上、未再集計データ互換のためオプショナル） */
  luoc?: number;
  /** 耐久改修合計 */
  hp: number;
  /** 耐久改修済み個体数 */
  hpc: number;
  /** 耐久改修提督数（1隻以上、未再集計データ互換のためオプショナル） */
  hpoc?: number;
  /** 対潜改修合計 */
  as: number;
  /** 対潜改修済み個体数 */
  asc: number;
  /** 対潜改修提督数（1隻以上、未再集計データ互換のためオプショナル） */
  asoc?: number;
  /** 1隻単体最多EXP */
  me1: number;
  /** 1提督のorig合算最多EXP */
  met: number;
  /** 1提督のorig合算EXP平均（サーバー拡張対応） */
  eav?: number;
  /** 1提督のorig合算EXP標準偏差（サーバー拡張対応） */
  edv?: number;
}

export interface AnalyzeConvertV2 {
  o: number;
  ids: number[];
  owners: number;
  only: number[];
  multi: number;
  byIdOwners: number[];
  byIdTotal: number[];
}

export interface AnalyzeShipV2 {
  i: number;
  oc: number;
  tc: number;
  mx: number;
  mc: number;
  rc: number;
  sc: number;
  wt: number;
  lu: number;
  hp: number;
  as: number;
  av: number;
  md: number;
  dv: number;
  me: number;
  /** 1提督の形態別合算EXP平均（サーバー拡張対応） */
  eav?: number;
  /** 1提督の形態別合算EXP標準偏差（サーバー拡張対応） */
  edv?: number;
}

export interface AnalyzeItemV2 {
  i: number;
  oc: number;
  tc: number;
  mx: number;
  cd: [number, number, number, number];
  rm?: number[];
  ms?: number[];
  ro?: [number, number, number];
  ar?: number;
}

export interface AnalyzeTopCohortV2 {
  ratio: number;
  thresholdExp: number;
  shipCount: number;
  itemCount: number;
  /** origId -> [在籍率%, 複数持ち率%, 増設開放率(所持者ベース)%, 運改修率(所持者ベース)%, メイン艦中央Lv] */
  origShips: Record<string, [number, number, number, number, number]>;
  /** itemId -> [所持率%, ★10所持率%, 平均改修値] */
  items: Record<string, [number, number, number]>;
}

/** 格納庫増設の配分パターン */
export interface AnalyzeSlotExpansionPatternV2 {
  /** 各スロットの増設機数 [1スロ, 2スロ, ...]（長さ = master.slotCount） */
  d: number[];
  /** 該当個体数 */
  c: number;
}

/** 改装形態別の格納庫増設統計（増設実績が1隻以上ある shipId のみ出力） */
export interface AnalyzeSlotExpansionShipV2 {
  /** shipId（改装形態ID） */
  i: number;
  /** 対象提督（admirals）のうち、この改装形態を1隻以上所持している提督数 */
  own: number;
  /** この改装形態を1隻以上増設している提督数 */
  oc: number;
  /** この改装形態の増設済み総隻数（サブ艦含む） */
  tc: number;
  /** この改装形態を2隻以上に増設している提督数 */
  mc: number;
  /** 投入された総増設機数 */
  tot: number;
  /** 単体での最多増設機数 */
  mx: number;
  /** 1隻あたり増設機数分布 [+1, +2, +3, +4+] の個体数 */
  dd: [number, number, number, number];
  /** スロット別の増設個体数（+1以上の個体数、長さ = master.slotCount） */
  sc: number[];
  /** スロット別の増設機数合計（長さ = master.slotCount） */
  ss: number[];
  /** 配分パターン上位（最大5件、個体数降順） */
  pt: AnalyzeSlotExpansionPatternV2[];
  /** 上位20%提督（topAdmirals）のうちこの艦を増設している提督数 */
  toc?: number;
  /** 上位20%提督（topAdmirals）のうちこの艦を所持している提督数 */
  town?: number;
}

/** 艦種グループ別の格納庫増設シェア（Const.SHIP_TYPES_ALT2 の idx に一致） */
export interface AnalyzeSlotExpansionShipTypeV2 {
  idx: number;
  /** この艦種に1隻以上増設している提督数 */
  oc: number;
  /** 増設済み総隻数 */
  tc: number;
  /** 投入された総増設機数 */
  tot: number;
  /** 全体総増設機数に占めるシェア (%) */
  share: number;
}

/** 格納庫増設統計（未再集計データ互換のためオプショナル） */
export interface AnalyzeSlotExpansionV2 {
  /** 母数: 1機でも格納庫増設を実施している提督数 */
  admirals: number;
  /** うち topCohort（上位20%提督）に該当する増設実施提督数 */
  topAdmirals: number;
  /** 全対象提督の合計増設機数 */
  totalSlots: number;
  /** 全対象提督の合計増設隻数 */
  totalShips: number;
  /** 1提督あたり総増設機数の分布（母数 = admirals） */
  totalSlotsDist: DistStatV2;
  /** 1提督あたり増設済み隻数の分布（母数 = admirals） */
  expandedShipsDist: DistStatV2;
  /** 艦種グループ別シェア */
  byShipType: AnalyzeSlotExpansionShipTypeV2[];
  /** 改装形態別統計（増設実績ありのみ、oc 降順） */
  ships: AnalyzeSlotExpansionShipV2[];
}

export interface AnalyzeResultV2 {
  v: 2;
  updatedAt: string;
  period: AnalyzePeriod;
  meta: {
    allKeys: number;
    dedupedKeys: number;
    ignoredDuplicates: number;
    shipCount: number;
    itemCount: number;
    activeDays: number | null;
    percentiles: number[];
    levelBins: string[];
  };
  overall: {
    totalExp: DistStatV2;
    improveLuck: DistStatV2;
    improveHp: DistStatV2;
    improveAsw: DistStatV2;
    maruyu: DistStatV2;
    shipTotal: DistStatV2;
    lv99PlusCount?: DistStatV2;
    lv99Rate?: DistStatV2;
    avgLevel?: DistStatV2;
    uniqueOrigCount?: DistStatV2;
    multiOrigCount?: DistStatV2;
    marriageTotal: DistStatV2;
    exSlotTotal: DistStatV2;
    blueprints: DistStatV2;
    actionReports: DistStatV2;
    catapults: DistStatV2;
    itemRemodelStars: DistStatV2;
    itemMaxRemodels: DistStatV2;
    itemUniqueCount?: DistStatV2;
    itemRemodeledUniqueCount?: DistStatV2;
    itemTotalCount?: DistStatV2;
    byShipType: ShipTypeOverallStatV2[];
    byShipClass?: Record<number, number>;
    byNationality?: Partial<Record<ForeignNatCode, NationalityDistStatV2>>;
  };
  origShips: AnalyzeOrigShipV2[];
  converts: AnalyzeConvertV2[];
  ships: AnalyzeShipV2[];
  items: AnalyzeItemV2[];
  topCohort: AnalyzeTopCohortV2;
  titles?: AnalyzeTitleStatV2[];
  slotExpansion?: AnalyzeSlotExpansionV2;
}

/** 失敗時の status は HTTP ステータスで、通信エラー（CORS で止められた場合を含む）は 0 */
export type UserStockShareResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; errorCode?: string; isTimeout?: boolean };

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function isNonNegativeNumber(val: unknown): val is number {
  return isFiniteNumber(val) && val >= 0;
}

function isValidDistStat(val: unknown, expectedPctLen: number): val is DistStatV2 {
  if (!isRecord(val)) return false;
  if (!isFiniteNumber(val.avg) || !isFiniteNumber(val.med) || !isFiniteNumber(val.div) || !isFiniteNumber(val.max)) {
    return false;
  }
  if (!Array.isArray(val.p) || val.p.length !== expectedPctLen) {
    return false;
  }
  for (let i = 0; i < val.p.length; i += 1) {
    if (!isFiniteNumber(val.p[i])) return false;
  }
  return true;
}

function isValidNumberArray(val: unknown, minLen?: number): val is number[] {
  if (!Array.isArray(val)) return false;
  if (minLen !== undefined && val.length < minLen) return false;
  for (let i = 0; i < val.length; i += 1) {
    if (!isFiniteNumber(val[i])) return false;
  }
  return true;
}

function isValidNonNegativeNumberArray(val: unknown, exactLen?: number): val is number[] {
  if (!Array.isArray(val)) return false;
  if (exactLen !== undefined && val.length !== exactLen) return false;
  for (let i = 0; i < val.length; i += 1) {
    if (!isNonNegativeNumber(val[i])) return false;
  }
  return true;
}

/**
 * 統計 API v2 レスポンスのスキーマを検証し、不正・欠損データによる描画クラッシュを防ぐ
 */
export function validateAnalyzeResultV2(raw: unknown): raw is AnalyzeResultV2 {
  if (!isRecord(raw) || raw.v !== 2) return false;
  if (typeof raw.updatedAt !== 'string') return false;
  if (raw.period !== 'all' && raw.period !== '365d' && raw.period !== '180d') return false;

  if (!isRecord(raw.meta)) return false;
  const { meta } = raw;
  if (
    !isNonNegativeNumber(meta.allKeys)
    || !isNonNegativeNumber(meta.dedupedKeys)
    || !isNonNegativeNumber(meta.ignoredDuplicates)
    || !isNonNegativeNumber(meta.shipCount)
    || !isNonNegativeNumber(meta.itemCount)
  ) {
    return false;
  }
  if (meta.activeDays !== null && !isNonNegativeNumber(meta.activeDays)) return false;
  if (!Array.isArray(meta.percentiles) || meta.percentiles.length === 0) return false;
  for (let i = 0; i < meta.percentiles.length; i += 1) {
    if (!isFiniteNumber(meta.percentiles[i])) return false;
  }
  if (!Array.isArray(meta.levelBins)) return false;
  for (let i = 0; i < meta.levelBins.length; i += 1) {
    if (typeof meta.levelBins[i] !== 'string') return false;
  }

  const pctLen = meta.percentiles.length;
  if (!isRecord(raw.overall)) return false;
  const { overall } = raw;

  const requiredDistKeys = [
    'totalExp',
    'improveLuck',
    'improveHp',
    'improveAsw',
    'maruyu',
    'shipTotal',
    'marriageTotal',
    'exSlotTotal',
    'blueprints',
    'actionReports',
    'catapults',
    'itemRemodelStars',
    'itemMaxRemodels',
  ];
  for (let i = 0; i < requiredDistKeys.length; i += 1) {
    if (!isValidDistStat(overall[requiredDistKeys[i]], pctLen)) return false;
  }

  const optionalDistKeys = [
    'lv99PlusCount',
    'lv99Rate',
    'avgLevel',
    'uniqueOrigCount',
    'multiOrigCount',
    'itemUniqueCount',
    'itemRemodeledUniqueCount',
    'itemTotalCount',
  ];
  for (let i = 0; i < optionalDistKeys.length; i += 1) {
    const val = overall[optionalDistKeys[i]];
    if (val !== undefined && !isValidDistStat(val, pctLen)) return false;
  }

  if (!Array.isArray(overall.byShipType)) return false;
  for (let i = 0; i < overall.byShipType.length; i += 1) {
    const st = overall.byShipType[i];
    if (
      !isRecord(st)
      || !isFiniteNumber(st.idx)
      || !isFiniteNumber(st.avgCount)
      || !isFiniteNumber(st.avgLevel)
      || !isFiniteNumber(st.medLevel)
      || !isFiniteNumber(st.avgExp)
      || !isFiniteNumber(st.expShare)
    ) {
      return false;
    }
  }

  if (overall.byShipClass !== undefined) {
    if (!isRecord(overall.byShipClass)) return false;
    const classKeys = Object.keys(overall.byShipClass);
    for (let i = 0; i < classKeys.length; i += 1) {
      if (!isFiniteNumber(overall.byShipClass[classKeys[i]])) return false;
    }
  }

  if (overall.byNationality !== undefined) {
    if (!isRecord(overall.byNationality)) return false;
    const natKeys = Object.keys(overall.byNationality);
    for (let i = 0; i < natKeys.length; i += 1) {
      const natEntry = overall.byNationality[natKeys[i]];
      if (!isRecord(natEntry) || !isValidDistStat(natEntry.exp, pctLen) || !isValidDistStat(natEntry.expShare, pctLen)) {
        return false;
      }
    }
  }

  if (!Array.isArray(raw.origShips)) return false;
  for (let i = 0; i < raw.origShips.length; i += 1) {
    const o = raw.origShips[i];
    if (
      !isRecord(o)
      || !isFiniteNumber(o.o)
      || !isNonNegativeNumber(o.oc)
      || !isNonNegativeNumber(o.tc)
      || !isValidNumberArray(o.cd, 4)
      || !isFiniteNumber(o.av)
      || !isFiniteNumber(o.md)
      || !isFiniteNumber(o.dv)
      || !isValidNumberArray(o.lh)
      || (o.eav !== undefined && !isFiniteNumber(o.eav))
      || (o.edv !== undefined && !isFiniteNumber(o.edv))
    ) {
      return false;
    }
  }

  if (!Array.isArray(raw.converts)) return false;
  for (let i = 0; i < raw.converts.length; i += 1) {
    const c = raw.converts[i];
    if (
      !isRecord(c)
      || !isFiniteNumber(c.o)
      || !isValidNumberArray(c.ids)
      || !isNonNegativeNumber(c.owners)
      || !isValidNumberArray(c.only)
      || !isNonNegativeNumber(c.multi)
      || !isValidNumberArray(c.byIdOwners)
      || !isValidNumberArray(c.byIdTotal)
    ) {
      return false;
    }
  }

  if (!Array.isArray(raw.ships)) return false;
  for (let i = 0; i < raw.ships.length; i += 1) {
    const s = raw.ships[i];
    if (
      !isRecord(s)
      || !isFiniteNumber(s.i)
      || !isNonNegativeNumber(s.oc)
      || !isNonNegativeNumber(s.tc)
      || !isFiniteNumber(s.av)
      || !isFiniteNumber(s.md)
      || !isFiniteNumber(s.dv)
      || (s.eav !== undefined && !isFiniteNumber(s.eav))
      || (s.edv !== undefined && !isFiniteNumber(s.edv))
    ) {
      return false;
    }
  }

  if (!Array.isArray(raw.items)) return false;
  for (let i = 0; i < raw.items.length; i += 1) {
    const it = raw.items[i];
    if (
      !isRecord(it)
      || !isFiniteNumber(it.i)
      || !isNonNegativeNumber(it.oc)
      || !isNonNegativeNumber(it.tc)
      || !isValidNumberArray(it.cd, 4)
    ) {
      return false;
    }
  }

  if (!isRecord(raw.topCohort)) return false;
  const { topCohort } = raw;
  if (
    !isFiniteNumber(topCohort.ratio)
    || !isFiniteNumber(topCohort.thresholdExp)
    || !isNonNegativeNumber(topCohort.shipCount)
    || !isNonNegativeNumber(topCohort.itemCount)
    || !isRecord(topCohort.origShips)
    || !isRecord(topCohort.items)
  ) {
    return false;
  }

  if (raw.titles !== undefined) {
    if (!Array.isArray(raw.titles)) return false;
    for (let i = 0; i < raw.titles.length; i += 1) {
      const t = raw.titles[i];
      if (
        !isRecord(t)
        || typeof t.id !== 'string'
        || !isNonNegativeNumber(t.eligibleCount)
        || !isNonNegativeNumber(t.earnedCount)
        || !isFiniteNumber(t.earnedRate)
      ) {
        return false;
      }
    }
  }

  if (raw.slotExpansion !== undefined) {
    if (!isRecord(raw.slotExpansion)) return false;
    const se = raw.slotExpansion;
    if (
      !isNonNegativeNumber(se.admirals)
      || !isNonNegativeNumber(se.topAdmirals)
      || !isNonNegativeNumber(se.totalSlots)
      || !isNonNegativeNumber(se.totalShips)
      || !isValidDistStat(se.totalSlotsDist, pctLen)
      || !isValidDistStat(se.expandedShipsDist, pctLen)
      || !Array.isArray(se.byShipType)
      || !Array.isArray(se.ships)
    ) {
      return false;
    }

    for (let i = 0; i < se.byShipType.length; i += 1) {
      const st = se.byShipType[i];
      if (
        !isRecord(st)
        || !isFiniteNumber(st.idx)
        || !isNonNegativeNumber(st.oc)
        || !isNonNegativeNumber(st.tc)
        || !isNonNegativeNumber(st.tot)
        || !isFiniteNumber(st.share)
      ) {
        return false;
      }
    }

    for (let i = 0; i < se.ships.length; i += 1) {
      const s = se.ships[i];
      if (
        !isRecord(s)
        || !isFiniteNumber(s.i)
        || !isNonNegativeNumber(s.own)
        || !isNonNegativeNumber(s.oc)
        || !isNonNegativeNumber(s.tc)
        || !isNonNegativeNumber(s.mc)
        || !isNonNegativeNumber(s.tot)
        || !isNonNegativeNumber(s.mx)
        || !isValidNonNegativeNumberArray(s.dd, 4)
        || !isValidNonNegativeNumberArray(s.sc)
        || !isValidNonNegativeNumberArray(s.ss)
        || s.sc.length !== s.ss.length
        || !Array.isArray(s.pt)
        || (s.toc !== undefined && !isNonNegativeNumber(s.toc))
        || (s.town !== undefined && !isNonNegativeNumber(s.town))
      ) {
        return false;
      }
      for (let j = 0; j < s.pt.length; j += 1) {
        const p = s.pt[j];
        if (!isRecord(p) || !isValidNonNegativeNumberArray(p.d) || !isNonNegativeNumber(p.c)) {
          return false;
        }
      }
    }
  }

  return true;
}

/**
 * 提督データ統計 API（POST /api/user-stocks, GET /api/analyze-result）クライアント
 */
export default class UserStockShare {
  private static readonly TIMEOUT = 15_000;

  private static get baseURL(): string {
    return (process.env.VUE_APP_SHORTENER_BASE_URL || '').replace(/\/$/, '');
  }

  private static failed(error: unknown): { ok: false; status: number; errorCode?: string; isTimeout?: boolean } {
    console.error(error);
    if (axios.isAxiosError(error)) {
      const status = error.response?.status ?? 0;
      const respData = error.response?.data as { error?: unknown } | undefined;
      const errorCode = respData && typeof respData.error === 'string' ? respData.error : undefined;
      const isTimeout = error.code === 'ECONNABORTED';
      return {
        ok: false,
        status,
        errorCode,
        isTimeout,
      };
    }
    return { ok: false, status: 0 };
  }

  /**
   * 集計用の所持データを送信する（同一 userId は上書き）
   */
  public static async submit(payload: {
    userId: string;
    ships: string;
    items: string;
  }): Promise<UserStockShareResult<true>> {
    try {
      const response = await axios.post(
        `${UserStockShare.baseURL}/api/user-stocks`,
        {
          v: 1,
          userId: payload.userId,
          ships: payload.ships,
          items: payload.items,
        },
        { timeout: UserStockShare.TIMEOUT },
      );
      if (response?.data?.ok) {
        return { ok: true, data: true };
      }
      return UserStockShare.failed(response?.data);
    } catch (error) {
      return UserStockShare.failed(error);
    }
  }

  /**
   * 最新の全体統計結果（v1互換）を取得する
   */
  public static async fetchAnalyzeResult(): Promise<UserStockShareResult<AnalyzeResultResponse>> {
    try {
      const response = await axios.get(`${UserStockShare.baseURL}/api/analyze-result`, {
        timeout: UserStockShare.TIMEOUT,
      });
      const data = response?.data as Partial<AnalyzeResultResponse> | undefined;
      if (data && typeof data.data === 'string' && data.data.length > 0) {
        return {
          ok: true,
          data: {
            v: Number(data.v ?? 1),
            data: data.data,
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
          },
        };
      }
      return UserStockShare.failed(data);
    } catch (error) {
      return UserStockShare.failed(error);
    }
  }

  /**
   * 最新の全体統計結果（v2・期間指定）を取得する
   */
  public static async fetchAnalyzeResultV2(period: AnalyzePeriod = 'all'): Promise<UserStockShareResult<AnalyzeResultV2>> {
    try {
      const response = await axios.get(`${UserStockShare.baseURL}/api/analyze-result`, {
        params: { v: 2, period },
        timeout: UserStockShare.TIMEOUT,
      });
      const data = response?.data;
      if (validateAnalyzeResultV2(data)) {
        return {
          ok: true,
          data,
        };
      }
      return UserStockShare.failed(data);
    } catch (error) {
      return UserStockShare.failed(error);
    }
  }
}
