import axios from 'axios';

/** 共有する所持データの中身 */
export interface StockShareContent {
  /** LZString 圧縮済みの艦娘データ */
  ships: string;
  /** LZString 圧縮済みの装備データ */
  items: string;
  /** JST の yy/MM/dd HH:mm:ss 形式 */
  date: string;
}

/** 発行成功時の戻り値 */
export interface StockShareCreated {
  code: string;
  url: string;
}

/** 失敗時の status は HTTP ステータスで、通信エラー（CORS で止められた場合を含む）は 0 */
export type StockShareResult<T> = { ok: true; data: T } | { ok: false; status: number };

const LEGACY_FIREBASE_KEY_PATTERN = /^-[0-9A-Za-z_-]{19}$/;

/**
 * 所持データ共有URL（https://kc.noro6.net/f/{code}）の発行と取得
 * 中身は kc-web-server（VUE_APP_SHORTENER_BASE_URL）経由で R2 に保存する
 */
export default class StockShare {
  private static readonly TIMEOUT = 10_000;

  private static get baseURL(): string {
    return (process.env.VUE_APP_SHORTENER_BASE_URL || '').replace(/\/$/, '');
  }

  private static failed(error: unknown): { ok: false; status: number } {
    console.error(error);
    return { ok: false, status: axios.isAxiosError(error) ? error.response?.status ?? 0 : 0 };
  }

  /** 旧 Firebase RTDB の push ID（- 始まりの 20 文字）かどうか */
  public static isLegacyFirebaseKey(code: string): boolean {
    return LEGACY_FIREBASE_KEY_PATTERN.test(code);
  }

  /**
   * 所持データの共有を発行し、共有コードと共有URLを返す
   * @param {{ ships: string, items: string }} content
   * @return {*}  {Promise<StockShareResult<StockShareCreated>>}
   */
  public static async create(content: { ships: string; items: string }): Promise<StockShareResult<StockShareCreated>> {
    const body = {
      v: 1,
      ships: content.ships,
      items: content.items,
    };
    try {
      const response = await axios.post(`${StockShare.baseURL}/api/stocks`, body, { timeout: StockShare.TIMEOUT });
      const code = response?.data?.code as string | undefined;
      if (code) {
        return { ok: true, data: { code, url: `${StockShare.baseURL}/f/${code}` } };
      }
      return StockShare.failed(response?.data);
    } catch (error) {
      return StockShare.failed(error);
    }
  }

  /**
   * 共有コード（新6〜12文字 / 旧Firebase20文字）から所持データを取得する
   * @param {string} code
   * @return {*}  {Promise<StockShareResult<StockShareContent>>}
   */
  public static async fetch(code: string): Promise<StockShareResult<StockShareContent>> {
    try {
      const response = await axios.get(`${StockShare.baseURL}/api/stocks/${encodeURIComponent(code)}`, { timeout: StockShare.TIMEOUT });
      const data = response?.data as Partial<StockShareContent> | undefined;
      if (data && (typeof data.ships === 'string' || typeof data.items === 'string')) {
        return {
          ok: true,
          data: {
            ships: typeof data.ships === 'string' ? data.ships : '',
            items: typeof data.items === 'string' ? data.items : '',
            date: typeof data.date === 'string' ? data.date : '',
          },
        };
      }
      return StockShare.failed(data);
    } catch (error) {
      return StockShare.failed(error);
    }
  }
}
