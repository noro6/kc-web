import { onBeforeUnmount, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ReleaseNoteManager from '@/classes/releaseNote';
import { shouldShowAutoBackupPrompt } from '@/classes/saveData/backupHelper';
import TabSync, { type TabSyncScope } from '@/classes/tabSync';
import { captureInitialLocation, useExternalImport } from '@/composables/useExternalImport';
import i18n, { loadKc3Translations } from '@/i18n';
import { useAirbaseClipboardStore } from '@/stores/airbaseClipboard';
import { useFleetClipboardStore } from '@/stores/fleetClipboard';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useShipClipboardStore } from '@/stores/shipClipboard';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';

function getScopeLabel(scope: TabSyncScope): string {
  const t = i18n.global.t;
  switch (scope) {
    case 'folders':
      return t('UI.フォルダー');
    case 'savedata':
    case 'decks':
      return t('Setting.編成データ');
    case 'setting':
      return t('Common.サイト設定');
    case 'ships':
      return t('Setting.在籍艦娘データ');
    case 'items':
      return t('Setting.所持装備データ');
    case 'itemPresets':
      return t('UI.装備プリセット');
    case 'manualEnemies':
      return t('UI.手動敵艦');
    case 'outputHistories':
      return t('Setting.艦隊URL出力履歴');
    case 'quests':
      return t('UI.任務進捗');
    default:
      return t('Setting.編成データ');
  }
}

/**
 * アプリ起動時のマスタ読込・保存データ復元・KC3Kai 翻訳マージ・他タブ同期購読をまとめる
 */
export function useAppBootstrap(): void {
  const masterStore = useMasterStore();
  const settingStore = useSettingStore();
  const shipClipboardStore = useShipClipboardStore();
  const fleetClipboardStore = useFleetClipboardStore();
  const airbaseClipboardStore = useAirbaseClipboardStore();
  const stockStore = useStockStore();
  const saveDataStore = useSaveDataStore();
  const uiStore = useUiStore();
  const route = useRoute();
  const router = useRouter();

  // 起動時に同期的にクエリ / ハッシュを退避する
  captureInitialLocation(router);
  const externalImport = useExternalImport(router);

  let unsubscribeTabSync: (() => void) | null = null;
  let unsubscribeClipboardSync: (() => void) | null = null;
  let unsubscribeFleetClipboardSync: (() => void) | null = null;
  let unsubscribeAirbaseClipboardSync: (() => void) | null = null;
  let unregisterWindowHooks: (() => void) | null = null;

  watch(
    () => [masterStore.completed, route.name, route.params.code] as const,
    ([completed, routeName, code]) => {
      if (!completed || typeof code !== 'string' || !code) return;
      if (routeName === 'DeckShareRedirect') {
        void router.replace({ path: '/' });
        void externalImport.loadDeckShare(code);
      } else if (routeName === 'StockShareRedirect') {
        void router.replace({ path: '/' });
        void externalImport.loadStockShare(code);
      }
    },
  );

  watch(
    () => settingStore.disabledDatabase,
    (disabled) => {
      if (disabled) {
        uiStore.disabledDbDialogOpen = true;
      }
    },
  );

  onMounted(async () => {
    const t = i18n.global.t;
    masterStore.connectShipValidation();

    // 設定・セーブデータ・マスタを並列起動（KC3Kai 翻訳はバックグラウンド取得とし、起動クリティカルパスをブロックしない）
    const settingTask = settingStore.loadSetting();
    const saveDataTask = saveDataStore.loadSaveData().then(() => {
      if (saveDataStore.migratedFromLegacy) {
        uiStore.notify(t('UI.既存データを新形式へ自動移行しました'), 'success');
      }
    });
    const masterTask = masterStore.loadMasterData();
    const cellsTask = masterStore.loadCellData();
    void loadKc3Translations();

    await settingTask;
    await Promise.all([saveDataTask, stockStore.loadAllStocks(), masterTask, cellsTask]);
    shipClipboardStore.hydrateFromStorage();
    unsubscribeClipboardSync = shipClipboardStore.subscribeStorageSync();
    fleetClipboardStore.hydrateFromStorage();
    unsubscribeFleetClipboardSync = fleetClipboardStore.subscribeStorageSync();
    airbaseClipboardStore.hydrateFromStorage();
    unsubscribeAirbaseClipboardSync = airbaseClipboardStore.subscribeStorageSync();
    unregisterWindowHooks = externalImport.registerWindowImportHooks();

    // 起動時 URL 共有 / デッキビルダー / ハッシュフラグメントの復元
    await externalImport.processPendingUrlImports();

    // 起動後 1 回だけバックアップ促進・リリースノート確認を行う
    const hasTargetData = saveDataStore.decks.length > 0
      || stockStore.shipStock.length > 0
      || stockStore.itemStock.length > 0
      || stockStore.outputHistories.length > 0;
    const shouldPromptBackup = shouldShowAutoBackupPrompt({
      hasTargetData,
      firstVisitedAt: settingStore.setting.firstVisitedAt,
      lastBackupCreatedAt: settingStore.setting.lastBackupCreatedAt,
      lastBackupPromptAt: settingStore.setting.lastBackupPromptAt,
    });
    if (shouldPromptBackup) {
      uiStore.backupPromptOpen = true;
    } else {
      void ReleaseNoteManager.fetchReleases(masterStore.siteVersion).then((releases) => {
        if (!releases.length || uiStore.backupPromptOpen) return;
        const unread = ReleaseNoteManager.getUnreadReleases(
          releases,
          settingStore.setting.firstVisitedAt ?? 0,
        );
        ReleaseNoteManager.markAsRead(releases[0].tag);
        if (unread.length > 0) {
          uiStore.releaseNoteMode = 'unread';
          uiStore.releaseNoteLoading = false;
          uiStore.unreadReleases = unread;
          uiStore.releaseNoteOpen = true;
        }
      });
    }

    unsubscribeTabSync = TabSync.subscribe((scope, detail) => {
      uiStore.recordTabSyncEvent(scope);
      if (scope === 'folders' || scope === 'decks') {
        void saveDataStore.syncFromTabSync(scope, detail).then(({ conflicted }) => {
          if (conflicted) {
            uiStore.tabSyncNotice = true;
          } else if (detail?.action === 'bulk') {
            uiStore.notify(t('UI.他タブ更新を反映しました', { target: getScopeLabel(scope) }), 'info');
          }
        });
        return;
      }
      if (scope === 'savedata') {
        if (!uiStore.tabSyncDismissed) {
          uiStore.tabSyncNotice = true;
        }
        return;
      }
      if (scope === 'setting') {
        void settingStore.reloadFromTabSync();
        uiStore.notify(t('UI.他タブ更新を反映しました', { target: getScopeLabel(scope) }), 'info');
        return;
      }
      void stockStore.reloadScope(scope);
      uiStore.notify(t('UI.他タブ更新を反映しました', { target: getScopeLabel(scope) }), 'info');
    });
  });

  onBeforeUnmount(() => {
    if (unsubscribeTabSync) {
      unsubscribeTabSync();
      unsubscribeTabSync = null;
    }
    if (unsubscribeClipboardSync) {
      unsubscribeClipboardSync();
      unsubscribeClipboardSync = null;
    }
    if (unsubscribeFleetClipboardSync) {
      unsubscribeFleetClipboardSync();
      unsubscribeFleetClipboardSync = null;
    }
    if (unsubscribeAirbaseClipboardSync) {
      unsubscribeAirbaseClipboardSync();
      unsubscribeAirbaseClipboardSync = null;
    }
    if (unregisterWindowHooks) {
      unregisterWindowHooks();
      unregisterWindowHooks = null;
    }
  });
}
