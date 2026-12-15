import axios from 'axios';

export type AnalyzePeriod = 'all' | '365d' | '180d';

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
    byShipType: ShipTypeOverallStatV2[];
    byShipClass?: Record<number, number>;
  };
  origShips: AnalyzeOrigShipV2[];
  converts: AnalyzeConvertV2[];
  ships: AnalyzeShipV2[];
  items: AnalyzeItemV2[];
  topCohort: AnalyzeTopCohortV2;
}

/** 失敗時の status は HTTP ステータスで、通信エラー（CORS で止められた場合を含む）は 0 */
export type UserStockShareResult<T> = { ok: true; data: T } | { ok: false; status: number };

/**
 * 提督データ統計 API（POST /api/user-stocks, GET /api/analyze-result）クライアント
 */
export default class UserStockShare {
  private static readonly TIMEOUT = 15_000;

  private static get baseURL(): string {
    return (process.env.VUE_APP_SHORTENER_BASE_URL || '').replace(/\/$/, '');
  }

  private static failed(error: unknown): { ok: false; status: number } {
    console.error(error);
    return { ok: false, status: axios.isAxiosError(error) ? error.response?.status ?? 0 : 0 };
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
      const data = response?.data as Partial<AnalyzeResultV2> | undefined;
      if (data && data.v === 2 && data.meta && Array.isArray(data.origShips) && Array.isArray(data.items)) {
        return {
          ok: true,
          data: data as AnalyzeResultV2,
        };
      }
      return UserStockShare.failed(data);
    } catch (error) {
      return UserStockShare.failed(error);
    }
  }
}
