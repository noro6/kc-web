import axios from 'axios';

/** サーバーへ投稿するみんなの編成ペイロード */
export interface PresetCreatePayload {
  name: string;
  data: string;
  memo: string;
  map: number;
  level: number;
  user: string;
  ver: 2;
}

/** サーバーから取得するみんなの編成レコード */
export interface PresetRecord {
  id: string;
  map: number;
  level: number;
  name: string;
  data: string;
  memo: string;
  user: string;
  ver: number;
  /** Unix ミリ秒 */
  createdAt: number;
}

export interface PresetSearchResponse {
  items: PresetRecord[];
  nextCursor: string | null;
}

/** 失敗時の status は HTTP ステータスで、通信エラー（CORS で止められた場合を含む）は 0 */
export type PresetShareResult<T> = { ok: true; data: T } | { ok: false; status: number };

/**
 * みんなの編成 API（POST /api/presets, GET /api/presets/search）クライアント
 */
export default class PresetShare {
  public static readonly MAX_NAME_LENGTH = 100;

  public static readonly MAX_MEMO_LENGTH = 10000;

  public static readonly MAX_USER_LENGTH = 20;

  private static readonly TIMEOUT = 10_000;

  private static get baseURL(): string {
    return (process.env.VUE_APP_SHORTENER_BASE_URL || '').replace(/\/$/, '');
  }

  private static failed(error: unknown): { ok: false; status: number } {
    console.error(error);
    return { ok: false, status: axios.isAxiosError(error) ? error.response?.status ?? 0 : 0 };
  }

  /**
   * 編成をアップロードする
   */
  public static async create(payload: PresetCreatePayload): Promise<PresetShareResult<{ id: string; createdAt: number }>> {
    try {
      const response = await axios.post(`${PresetShare.baseURL}/api/presets`, payload, { timeout: PresetShare.TIMEOUT });
      const data = response?.data as { id?: string; createdAt?: number } | undefined;
      if (data && typeof data.id === 'string') {
        return { ok: true, data: { id: data.id, createdAt: Number(data.createdAt ?? Date.now()) } };
      }
      return PresetShare.failed(data);
    } catch (error) {
      return PresetShare.failed(error);
    }
  }

  /**
   * 海域・難易度でみんなの編成を検索する
   */
  public static async search(params: {
    map: number;
    level: number;
    cursor?: string | null;
    limit?: number;
  }): Promise<PresetShareResult<PresetSearchResponse>> {
    try {
      const query: Record<string, string | number> = {
        map: params.map,
        level: params.level,
      };
      if (params.cursor) {
        query.cursor = params.cursor;
      }
      if (params.limit) {
        query.limit = params.limit;
      }
      const response = await axios.get(`${PresetShare.baseURL}/api/presets/search`, {
        params: query,
        timeout: PresetShare.TIMEOUT,
      });
      const data = response?.data as Partial<PresetSearchResponse> | undefined;
      if (data && Array.isArray(data.items)) {
        return {
          ok: true,
          data: {
            items: data.items,
            nextCursor: typeof data.nextCursor === 'string' ? data.nextCursor : null,
          },
        };
      }
      return PresetShare.failed(data);
    } catch (error) {
      return PresetShare.failed(error);
    }
  }
}
