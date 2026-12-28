import { ref } from 'vue';
import { defineStore } from 'pinia';
import type { ItemPresetScope } from '@/classes/item/itemPreset';
import type { PresetExpandMode } from '@/composables/itemPresetLogic';
import { useClipboardTrayStore } from './clipboardTray';

export type ItemPresetTrayTab = 'user' | 'aaci';
export type ItemPresetScopeFilter = ItemPresetScope | 'all';

export type ItemPresetTarget =
  | { kind: 'ship'; fleetIndex: number; shipIndex: number }
  | { kind: 'airbase'; airbaseIndex: number };

const STORAGE_KEY = 'kc-web-v3-item-preset-ui';

function loadSavedExpandMode(): PresetExpandMode {
  try {
    if (typeof localStorage === 'undefined') return 'exact';
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return 'exact';
    const parsed = JSON.parse(raw) as { expandMode?: unknown };
    return parsed.expandMode === 'stock_best' ? 'stock_best' : 'exact';
  } catch {
    return 'exact';
  }
}

function saveExpandMode(mode: PresetExpandMode): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ expandMode: mode }));
  } catch {
    // ストレージ不可環境ではメモリ上の状態のみ維持
  }
}

export const useItemPresetTrayStore = defineStore('itemPresetTray', () => {
  const drawerOpen = ref(false);
  const activeTab = ref<ItemPresetTrayTab>('user');
  const scopeFilter = ref<ItemPresetScopeFilter>('ship');
  const expandMode = ref<PresetExpandMode>(loadSavedExpandMode());
  const onlyCompatible = ref(false);
  const target = ref<ItemPresetTarget | null>(null);

  function closeClipboardTray(): void {
    const clipboardTray = useClipboardTrayStore();
    if (clipboardTray.drawerOpen) {
      clipboardTray.closeDrawer();
    }
  }

  function openForShip(fleetIndex: number, shipIndex: number): void {
    closeClipboardTray();
    const keepAaci = drawerOpen.value && activeTab.value === 'aaci' && target.value?.kind === 'ship';
    target.value = { kind: 'ship', fleetIndex, shipIndex };
    scopeFilter.value = 'ship';
    if (!keepAaci) {
      activeTab.value = 'user';
    }
    drawerOpen.value = true;
  }

  function openForAirbase(airbaseIndex: number): void {
    closeClipboardTray();
    target.value = { kind: 'airbase', airbaseIndex };
    scopeFilter.value = 'airbase';
    activeTab.value = 'user';
    drawerOpen.value = true;
  }

  function openGeneral(scope: ItemPresetScopeFilter = 'ship'): void {
    closeClipboardTray();
    target.value = null;
    scopeFilter.value = scope;
    activeTab.value = 'user';
    drawerOpen.value = true;
  }

  function setTargetShip(fleetIndex: number, shipIndex: number): void {
    target.value = { kind: 'ship', fleetIndex, shipIndex };
    scopeFilter.value = 'ship';
  }

  function setTargetAirbase(airbaseIndex: number): void {
    target.value = { kind: 'airbase', airbaseIndex };
    scopeFilter.value = 'airbase';
    activeTab.value = 'user';
  }

  function setActiveTab(tab: ItemPresetTrayTab): void {
    activeTab.value = tab;
  }

  function setScopeFilter(filter: ItemPresetScopeFilter): void {
    scopeFilter.value = filter;
  }

  function setExpandMode(mode: PresetExpandMode): void {
    expandMode.value = mode;
    saveExpandMode(mode);
  }

  function setOnlyCompatible(value: boolean): void {
    onlyCompatible.value = value;
  }

  function clearTarget(): void {
    target.value = null;
    if (activeTab.value === 'aaci') {
      activeTab.value = 'user';
    }
  }

  function closeDrawer(): void {
    drawerOpen.value = false;
    clearTarget();
  }

  return {
    drawerOpen,
    activeTab,
    scopeFilter,
    expandMode,
    onlyCompatible,
    target,
    openForShip,
    openForAirbase,
    openGeneral,
    setTargetShip,
    setTargetAirbase,
    setActiveTab,
    setScopeFilter,
    setExpandMode,
    setOnlyCompatible,
    clearTarget,
    closeDrawer,
  };
});
