import { ref } from 'vue';
import { defineStore } from 'pinia';
import { useAirbaseClipboardStore } from './airbaseClipboard';
import { useFleetClipboardStore } from './fleetClipboard';
import { useItemPresetTrayStore } from './itemPresetTray';
import { useShipClipboardStore } from './shipClipboard';

export type ClipboardTrayTab = 'ship' | 'fleet' | 'airbase';

export const useClipboardTrayStore = defineStore('clipboardTray', () => {
  const drawerOpen = ref(false);
  const activeTab = ref<ClipboardTrayTab>('ship');
  const fleetDeployedRevision = ref(0);

  function closeItemPresetTray(): void {
    const presetTray = useItemPresetTrayStore();
    if (presetTray.drawerOpen) {
      presetTray.closeDrawer();
    }
  }

  function openShipTab(targetSlot?: { fleetIndex: number; shipIndex: number } | null): void {
    closeItemPresetTray();
    useShipClipboardStore().setTargetSlot(targetSlot ?? null);
    activeTab.value = 'ship';
    drawerOpen.value = true;
  }

  function openFleetTab(targetFleetIndex?: number | null): void {
    closeItemPresetTray();
    useFleetClipboardStore().setTargetFleetIndex(targetFleetIndex ?? null);
    activeTab.value = 'fleet';
    drawerOpen.value = true;
  }

  function openAirbaseTab(targetAirbaseIndex?: number | null): void {
    closeItemPresetTray();
    useAirbaseClipboardStore().setTargetAirbaseIndex(targetAirbaseIndex ?? null);
    activeTab.value = 'airbase';
    drawerOpen.value = true;
  }

  function notifyFleetDeployed(): void {
    fleetDeployedRevision.value += 1;
  }

  function setActiveTab(tab: ClipboardTrayTab): void {
    activeTab.value = tab;
  }

  function clearTargets(): void {
    useShipClipboardStore().clearTargetSlot();
    useFleetClipboardStore().clearTargetFleetIndex();
    useAirbaseClipboardStore().clearTargetAirbaseIndex();
  }

  function closeDrawer(): void {
    drawerOpen.value = false;
    clearTargets();
  }

  function toggleDrawer(tab?: ClipboardTrayTab): void {
    if (drawerOpen.value && (!tab || activeTab.value === tab)) {
      closeDrawer();
      return;
    }
    closeItemPresetTray();
    if (tab) {
      activeTab.value = tab;
    }
    if (!drawerOpen.value) {
      drawerOpen.value = true;
    }
  }

  return {
    drawerOpen,
    activeTab,
    fleetDeployedRevision,
    openShipTab,
    openFleetTab,
    openAirbaseTab,
    notifyFleetDeployed,
    setActiveTab,
    clearTargets,
    closeDrawer,
    toggleDrawer,
  };
});
