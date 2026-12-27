import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import ReleaseNoteManager, { type ReleaseNote } from '@/classes/releaseNote';
import type { ShipBannerStyle } from '@/classes/siteSetting';
import type { TabSyncScope } from '@/classes/tabSync';
import {
  AIRBASE_PLANE_POOL,
  calcAirbaseAirPower,
  calcAirbaseBauxiteCost,
  calcNodeProbabilities,
  calcShipAirPower,
  createPocPresets,
  getAirState,
  type AirbaseMode,
  type PocPreset,
  type PocShip,
} from '@/data/pocSampleData';
import { useSettingStore } from './setting';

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
  const presetSearch = ref('');

  // Phase 1: トースト通知・他タブ同期状態
  const notifications = ref<ToastNotification[]>([]);
  const tabSyncNotice = ref(false);
  const tabSyncDismissed = ref(false);
  const tabSyncEvents = ref<TabSyncEventEntry[]>([]);

  // Phase 0 PoC 用状態（Phase 2 で本番編成データへ置換）
  const presets = ref<PocPreset[]>(createPocPresets());
  const activePresetId = ref<string>(presets.value[0].id);
  const activeNodeId = ref<string>(presets.value[0].nodes[presets.value[0].nodes.length - 1].id);
  const activeFleetTab = ref<'both' | 'fleet1' | 'fleet2'>('both');

  // 艦娘バナー表示スタイルは SiteSetting と双方向連動
  const shipBannerStyle = computed<ShipBannerStyle>({
    get: () => useSettingStore().setting.shipBannerStyle,
    set: (val) => {
      void useSettingStore().setShipBannerStyle(val);
    },
  });

  const editingShip = ref<PocShip | null>(null);
  const detailDrawerOpen = ref(false);

  const activePreset = computed(() => {
    return presets.value.find((p) => p.id === activePresetId.value) ?? presets.value[0];
  });

  const activeNode = computed(() => {
    const p = activePreset.value;
    return p.nodes.find((n) => n.id === activeNodeId.value) ?? p.nodes[p.nodes.length - 1];
  });

  const filteredPresets = computed(() => {
    const q = presetSearch.value.trim().toLowerCase();
    if (!q) return presets.value;
    return presets.value.filter(
      (p) =>
        p.name.toLowerCase().includes(q)
        || p.mapLabel.toLowerCase().includes(q)
        || p.folder.toLowerCase().includes(q),
    );
  });

  const fleetAirPower = computed(() => {
    const p = activePreset.value;
    const f1 = p.fleet1.reduce((sum, s) => sum + calcShipAirPower(s), 0);
    const f2 = p.fleet2.reduce((sum, s) => sum + calcShipAirPower(s), 0);
    return f1 + f2;
  });

  const airbaseSortieReduction = computed(() => {
    const sortieCount = activePreset.value.airbases.filter((ab) => ab.mode === 'sortie').length;
    if (sortieCount === 0) return 0;
    const total = activePreset.value.airbases
      .filter((ab) => ab.mode === 'sortie')
      .reduce((sum, ab) => sum + calcAirbaseAirPower(ab), 0);
    return Math.min(Math.floor(activeNode.value.enemyAirPower * 0.42), Math.floor(total * 0.19));
  });

  const effectiveEnemyAirPower = computed(() => {
    if (activeNode.value.kind === 'air-raid') {
      return activeNode.value.enemyAirPower;
    }
    return Math.max(0, activeNode.value.enemyAirPower - airbaseSortieReduction.value);
  });

  const airState = computed(() => getAirState(fleetAirPower.value, effectiveEnemyAirPower.value));

  const airProbabilities = computed(() =>
    calcNodeProbabilities(fleetAirPower.value, effectiveEnemyAirPower.value),
  );

  const totalAirbaseBauxite = computed(() => {
    return activePreset.value.airbases.reduce((sum, ab) => sum + calcAirbaseBauxiteCost(ab), 0);
  });

  const maxAaCutInRate = computed(() => {
    const allShips = [...activePreset.value.fleet1, ...activePreset.value.fleet2];
    const rates = allShips.map((s) => s.aaCutIn).filter((r) => r > 0);
    if (rates.length === 0) return 0;
    const missProb = rates.reduce((acc, r) => acc * (1 - r / 100), 1);
    return Math.round((1 - missProb) * 100);
  });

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

  function selectPreset(id: string): void {
    const found = presets.value.find((p) => p.id === id);
    if (!found) return;
    activePresetId.value = id;
    activeNodeId.value = found.nodes[found.nodes.length - 1].id;
    activeFleetTab.value = found.fleet2.length > 0 ? 'both' : 'fleet1';
    mobileSidebarOpen.value = false;
  }

  function selectNode(id: string): void {
    activeNodeId.value = id;
  }

  function setFormation(formation: string): void {
    activePreset.value.formation = formation;
  }

  function setAirbaseMode(airbaseId: number, mode: AirbaseMode): void {
    const unit = activePreset.value.airbases.find((ab) => ab.id === airbaseId);
    if (unit) unit.mode = mode;
  }

  function replaceAirbasePlane(airbaseId: number, slotIndex: number, planeId: string): void {
    const unit = activePreset.value.airbases.find((ab) => ab.id === airbaseId);
    const plane = AIRBASE_PLANE_POOL.find((p) => p.id === planeId);
    if (!unit || !plane || !unit.slots[slotIndex]) return;
    unit.slots[slotIndex] = {
      ...unit.slots[slotIndex],
      name: plane.name,
      iconId: plane.iconId,
      antiAir: plane.antiAir,
      radius: plane.radius,
      cost: plane.cost,
    };
  }

  function openShipEditor(ship: PocShip): void {
    editingShip.value = ship;
  }

  function closeShipEditor(): void {
    editingShip.value = null;
  }

  function updateEditingShipLevel(level: number): void {
    if (!editingShip.value) return;
    editingShip.value.level = Math.max(1, Math.min(185, Math.round(level)));
  }

  function updateEditingSlotRemodel(slotIndex: number, remodel: number): void {
    if (!editingShip.value || !editingShip.value.slots[slotIndex]) return;
    editingShip.value.slots[slotIndex].remodel = Math.max(0, Math.min(10, Math.round(remodel)));
  }

  function updateEditingSlotRank(slotIndex: number, rank: number): void {
    if (!editingShip.value || !editingShip.value.slots[slotIndex]) return;
    editingShip.value.slots[slotIndex].rank = Math.max(0, Math.min(7, Math.round(rank)));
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
    presetSearch,
    notifications,
    tabSyncNotice,
    tabSyncDismissed,
    tabSyncEvents,
    presets,
    activePresetId,
    activeNodeId,
    activeFleetTab,
    shipBannerStyle,
    editingShip,
    detailDrawerOpen,
    activePreset,
    activeNode,
    filteredPresets,
    fleetAirPower,
    airbaseSortieReduction,
    effectiveEnemyAirPower,
    airState,
    airProbabilities,
    totalAirbaseBauxite,
    maxAaCutInRate,
    dismissNotification,
    notify,
    recordTabSyncEvent,
    dismissTabSyncNotice,
    clearTabSyncNotice,
    openReleaseNoteHistory,
    selectPreset,
    selectNode,
    setFormation,
    setAirbaseMode,
    replaceAirbasePlane,
    openShipEditor,
    closeShipEditor,
    updateEditingShipLevel,
    updateEditingSlotRemodel,
    updateEditingSlotRank,
  };
});
