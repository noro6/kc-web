import { computed, shallowRef } from 'vue';
import { defineStore, storeToRefs } from 'pinia';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemPreset from '@/classes/item/itemPreset';
import type { ItemPresetScope } from '@/classes/item/itemPreset';
import { useAirCalcStore } from '@/stores/airCalc';
import { useItemSlotDrag } from './useItemSlotDrag';

export const ITEM_PRESET_SHIP_DRAG_MIME = 'application/x-kc-item-preset-ship';
export const ITEM_PRESET_AIRBASE_DRAG_MIME = 'application/x-kc-item-preset-airbase';

export interface ActiveItemPresetDrag {
  preset: ItemPreset;
  scope: ItemPresetScope;
  itemMasters: Map<number, ItemMaster>;
}

export function hasShipPresetDragEvent(e: DragEvent): boolean {
  const types = e.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes(ITEM_PRESET_SHIP_DRAG_MIME);
}

export function hasAirbasePresetDragEvent(e: DragEvent): boolean {
  const types = e.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes(ITEM_PRESET_AIRBASE_DRAG_MIME);
}

// Vite HMR でモジュールが再評価されても全コンポーネントが同一状態を共有できるよう Pinia で保持する
export const useItemPresetDragStore = defineStore('itemPresetDrag', () => {
  const activePresetDrag = shallowRef<ActiveItemPresetDrag | null>(null);
  const isAnyPresetDragging = computed(() => activePresetDrag.value !== null);
  const isShipPresetDragging = computed(() => activePresetDrag.value?.scope === 'ship');
  const isAirbasePresetDragging = computed(() => activePresetDrag.value?.scope === 'airbase');

  return {
    activePresetDrag,
    isAnyPresetDragging,
    isShipPresetDragging,
    isAirbasePresetDragging,
  };
});

export function useItemPresetDrag() {
  const itemDrag = useItemSlotDrag();
  const dragStore = useItemPresetDragStore();
  const {
    activePresetDrag,
    isAnyPresetDragging,
    isShipPresetDragging,
    isAirbasePresetDragging,
  } = storeToRefs(dragStore);

  function startPresetDrag(
    preset: ItemPreset,
    scope: ItemPresetScope,
    masterMap: Map<number, ItemMaster>,
  ): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    const hasAnyItem = preset.items.some((it) => it.id > 0) || (scope === 'ship' && preset.exItem.id > 0);
    if (!hasAnyItem) return false;

    const itemMasters = new Map<number, ItemMaster>();
    for (let i = 0; i < preset.items.length; i += 1) {
      const id = preset.items[i].id;
      if (id <= 0) continue;
      const master = masterMap.get(id);
      if (master) itemMasters.set(id, master);
    }
    if (scope === 'ship' && preset.exItem.id > 0) {
      const exMaster = masterMap.get(preset.exItem.id);
      if (exMaster) itemMasters.set(preset.exItem.id, exMaster);
    }

    dragStore.activePresetDrag = { preset, scope, itemMasters };
    useAirCalcStore().setDragging(true);
    return true;
  }

  function finishPresetDrag(): void {
    if (dragStore.activePresetDrag !== null) {
      dragStore.activePresetDrag = null;
      useAirCalcStore().setDragging(false);
    }
  }

  function consumeShipPresetDrop(onDeploy: (preset: ItemPreset) => void): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    const source = dragStore.activePresetDrag;
    if (!source || source.scope !== 'ship') return false;
    const { preset } = source;
    finishPresetDrag();
    onDeploy(preset);
    return true;
  }

  function consumeAirbasePresetDrop(onDeploy: (preset: ItemPreset) => void): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    const source = dragStore.activePresetDrag;
    if (!source || source.scope !== 'airbase') return false;
    const { preset } = source;
    finishPresetDrag();
    onDeploy(preset);
    return true;
  }

  return {
    activePresetDrag,
    isAnyPresetDragging,
    isShipPresetDragging,
    isAirbasePresetDragging,
    startPresetDrag,
    finishPresetDrag,
    consumeShipPresetDrop,
    consumeAirbasePresetDrop,
  };
}
