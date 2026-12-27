import { computed, shallowRef } from 'vue';
import { defineStore, storeToRefs } from 'pinia';
import type Airbase from '@/classes/airbase/airbase';
import { useAirCalcStore } from '@/stores/airCalc';
import { useItemSlotDrag } from './useItemSlotDrag';
import { useShipDrag } from './useShipDrag';

export const CLIPBOARD_AIRBASE_DRAG_MIME = 'application/x-kc-clipboard-airbase';

export interface ActiveAirbaseClipboardDrag {
  entryId: string;
  airbase: Airbase;
}

export function hasClipboardAirbaseDragEvent(e: DragEvent): boolean {
  const types = e.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes(CLIPBOARD_AIRBASE_DRAG_MIME);
}

// Vite HMR でモジュールが再評価されても全コンポーネントが同一状態を共有できるよう Pinia で保持する
export const useAirbaseClipboardDragStore = defineStore('airbaseClipboardDrag', () => {
  const activeAirbaseDrag = shallowRef<ActiveAirbaseClipboardDrag | null>(null);
  const isAnyAirbaseDragging = computed(() => activeAirbaseDrag.value !== null);

  return {
    activeAirbaseDrag,
    isAnyAirbaseDragging,
  };
});

export function useAirbaseClipboardDrag() {
  const itemDrag = useItemSlotDrag();
  const shipDrag = useShipDrag();
  const dragStore = useAirbaseClipboardDragStore();
  const { activeAirbaseDrag, isAnyAirbaseDragging } = storeToRefs(dragStore);

  function startClipboardAirbaseDrag(entryId: string, airbase: Airbase): boolean {
    if (itemDrag.isAnyDragging.value || shipDrag.isAnyShipDragging.value) return false;
    if (!airbase.items.some((item) => item.data.id > 0)) return false;
    dragStore.activeAirbaseDrag = { entryId, airbase };
    useAirCalcStore().setDragging(true);
    return true;
  }

  function finishAirbaseDrag(): void {
    if (dragStore.activeAirbaseDrag !== null) {
      dragStore.activeAirbaseDrag = null;
      useAirCalcStore().setDragging(false);
    }
  }

  function consumeAirbaseDrop(onDeploy: (airbase: Airbase) => void): boolean {
    if (itemDrag.isAnyDragging.value || shipDrag.isAnyShipDragging.value) return false;
    const source = dragStore.activeAirbaseDrag;
    if (!source) return false;
    const { airbase } = source;
    finishAirbaseDrag();
    onDeploy(airbase);
    return true;
  }

  return {
    activeAirbaseDrag,
    isAnyAirbaseDragging,
    startClipboardAirbaseDrag,
    finishAirbaseDrag,
    consumeAirbaseDrop,
  };
}
