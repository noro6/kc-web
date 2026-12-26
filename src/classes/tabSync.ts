/** 他タブとの IndexedDB 更新通知用スコープ */
export type TabSyncScope =
  | 'savedata'
  | 'folders'
  | 'decks'
  | 'ships'
  | 'items'
  | 'setting'
  | 'itemPresets'
  | 'manualEnemies'
  | 'outputHistories'
  | 'quests';

export interface TabSyncDetail {
  targetId?: string;
  action?: 'upsert' | 'delete' | 'bulk';
}

type TabSyncMessage = {
  tabId: string;
  at: number;
  scope: TabSyncScope;
  detail?: TabSyncDetail;
};

const CHANNEL_NAME = 'kc-web-tab-sync';
const STORAGE_KEY = 'kc-web-tab-sync';

/**
 * 同一オリジンの別タブへ、ローカルDB更新を通知する。
 * BroadcastChannel を優先し、未対応環境では storage イベントにフォールバックする。
 */
export default class TabSync {
  private static readonly tabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  private static channel: BroadcastChannel | null = null;

  /** 自タブで IndexedDB へ書き込んだ直後に呼ぶ */
  public static notify(scope: TabSyncScope, detail?: TabSyncDetail): void {
    const message: TabSyncMessage = {
      tabId: TabSync.tabId,
      at: Date.now(),
      scope,
      detail,
    };

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        if (!TabSync.channel) {
          TabSync.channel = new BroadcastChannel(CHANNEL_NAME);
          // Node.js の BroadcastChannel がイベントループを保持してテストプロセスが終了しないのを防ぐ
          (TabSync.channel as unknown as { unref?: () => void }).unref?.();
        }
        TabSync.channel.postMessage(message);
        return;
      } catch {
        // fall through to localStorage
      }
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(message));
    } catch {
      // private mode 等で失敗してもアプリ本体には影響させない
    }
  }

  /** 共有 BroadcastChannel を閉じる（テスト終了時の後始末用） */
  public static close(): void {
    if (TabSync.channel) {
      TabSync.channel.close();
      TabSync.channel = null;
    }
  }

  /**
   * 他タブからの更新を購読する。
   * @returns 購読解除関数
   */
  public static subscribe(
    onOtherTabUpdate: (scope: TabSyncScope, detail?: TabSyncDetail) => void,
  ): () => void {
    const handleMessage = (raw: unknown) => {
      const message = raw as TabSyncMessage;
      if (!message || typeof message !== 'object' || message.tabId === TabSync.tabId) {
        return;
      }
      if (!message.scope) {
        return;
      }
      onOtherTabUpdate(message.scope, message.detail);
    };

    let channel: BroadcastChannel | null = null;
    const onChannelMessage = (event: MessageEvent) => {
      handleMessage(event.data);
    };

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.addEventListener('message', onChannelMessage);
      } catch {
        channel = null;
      }
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) {
        return;
      }
      try {
        handleMessage(JSON.parse(event.newValue));
      } catch {
        // ignore malformed payload
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('storage', onStorage);
      if (channel) {
        channel.removeEventListener('message', onChannelMessage);
        channel.close();
      }
    };
  }
}
