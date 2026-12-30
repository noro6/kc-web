import { ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type CalcManager from '@/classes/calcManager';
import type ShipStock from '@/classes/fleet/shipStock';
import ReleaseNoteManager, { type ReleaseNote } from '@/classes/releaseNote';
import type { TabSyncScope } from '@/classes/tabSync';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastNotification {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
}

export interface TabSyncEventEntry {
  scope: TabSyncScope;
  at: number;
}

export interface RenameDialogState {
  mode: 'save' | 'save-as' | 'edit';
  deckId: string;
}

const SIDEBAR_OPEN_STORAGE_KEY = 'kc-web-v3-sidebar-open';

function readInitialSidebarOpen(): boolean {
  if (typeof localStorage === 'undefined') return true;
  try {
    const saved = localStorage.getItem(SIDEBAR_OPEN_STORAGE_KEY);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
  } catch {
    // ignore storage errors
  }
  return true;
}

let nextToastId = 1;

export const useUiStore = defineStore('ui', () => {
  const sidebarOpen = ref(readInitialSidebarOpen());
  const mobileSidebarOpen = ref(false);

  function setSidebarOpen(open: boolean): void {
    sidebarOpen.value = open;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(SIDEBAR_OPEN_STORAGE_KEY, String(open));
      } catch {
        // ignore storage errors
      }
    }
  }

  function toggleSidebar(): void {
    setSidebarOpen(!sidebarOpen.value);
  }
  const settingsDrawerOpen = ref(false);
  const disabledDbDialogOpen = ref(false);
  const backupPromptOpen = ref(false);
  const releaseNoteOpen = ref(false);
  const releaseNoteMode = ref<'unread' | 'history'>('unread');
  const releaseNoteLoading = ref(false);
  const unreadReleases = ref<ReleaseNote[]>([]);
  const renameDialogState = ref<RenameDialogState | null>(null);
  const shareDialogOpen = ref(false);
  const urlImportLoading = ref(false);
  const deckShareRetryCode = ref('');
  const deckShareRetryLoading = ref(false);
  const pendingFleetSelectManager = shallowRef<CalcManager | null>(null);
  const pendingGlobalAreaImportShips = shallowRef<ShipStock[]>([]);
  const globalAreaOverwriteOpen = ref(false);

  // Phase 1: トースト通知・他タブ同期状態
  const notifications = ref<ToastNotification[]>([]);
  const tabSyncNotice = ref(false);
  const tabSyncDismissed = ref(false);
  const tabSyncEvents = ref<TabSyncEventEntry[]>([]);

  function dismissNotification(id: number): void {
    notifications.value = notifications.value.filter((item) => item.id !== id);
  }

  function notify(
    message: string,
    variant: ToastVariant = 'info',
    durationMs = 3200,
    action?: ToastAction,
  ): number {
    const id = nextToastId;
    nextToastId += 1;
    notifications.value.push({ id, message, variant, action });
    if (notifications.value.length > 5) {
      notifications.value = notifications.value.slice(-5);
    }
    if (durationMs > 0 && typeof setTimeout !== 'undefined') {
      setTimeout(() => {
        dismissNotification(id);
      }, durationMs);
    }
    return id;
  }

  function recordTabSyncEvent(scope: TabSyncScope): void {
    tabSyncEvents.value.unshift({ scope, at: Date.now() });
    if (tabSyncEvents.value.length > 20) {
      tabSyncEvents.value = tabSyncEvents.value.slice(0, 20);
    }
  }

  function dismissTabSyncNotice(): void {
    tabSyncNotice.value = false;
    tabSyncDismissed.value = true;
  }

  function clearTabSyncNotice(): void {
    tabSyncNotice.value = false;
  }

  async function openReleaseNoteHistory(siteVersion: string): Promise<void> {
    releaseNoteMode.value = 'history';
    releaseNoteOpen.value = true;
    releaseNoteLoading.value = true;
    try {
      const releases = await ReleaseNoteManager.fetchReleases(siteVersion);
      unreadReleases.value = releases.slice(0, 10);
    } finally {
      releaseNoteLoading.value = false;
    }
  }

  return {
    sidebarOpen,
    mobileSidebarOpen,
    setSidebarOpen,
    toggleSidebar,
    settingsDrawerOpen,
    disabledDbDialogOpen,
    backupPromptOpen,
    releaseNoteOpen,
    releaseNoteMode,
    releaseNoteLoading,
    unreadReleases,
    renameDialogState,
    shareDialogOpen,
    urlImportLoading,
    deckShareRetryCode,
    deckShareRetryLoading,
    pendingFleetSelectManager,
    pendingGlobalAreaImportShips,
    globalAreaOverwriteOpen,
    notifications,
    tabSyncNotice,
    tabSyncDismissed,
    tabSyncEvents,
    dismissNotification,
    notify,
    recordTabSyncEvent,
    dismissTabSyncNotice,
    clearTabSyncNotice,
    openReleaseNoteHistory,
  };
});
