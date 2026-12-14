import axios from 'axios';

export interface AnalyzeResultResponse {
  v: number;
  /** LZString.compressToEncodedURIComponent の出力文字列 */
  data: string;
  updatedAt: string;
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
   * 最新の全体統計結果を取得する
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
}
