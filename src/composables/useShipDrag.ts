import { computed, shallowRef } from 'vue';
import { defineStore, storeToRefs } from 'pinia';
import type Ship from '@/classes/fleet/ship';
import { useAirCalcStore } from '@/stores/airCalc';
import {
  canDropShipToClipboard,
  canDropShipToTarget,
  canStartShipDrag,
  type ShipDragSource,
} from './shipDragLogic';
import { useItemSlotDrag } from './useItemSlotDrag';

export type ShipDropEvaluation = 'self' | 'allowed' | 'none';

export const CLIPBOARD_SHIP_DRAG_MIME = 'application/x-kc-clipboard-ship';

export function hasClipboardShipDragEvent(e: DragEvent): boolean {
  const types = e.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes(CLIPBOARD_SHIP_DRAG_MIME);
}

// Vite HMR でモジュールが再評価されても全コンポーネントが同一状態を共有できるよう Pinia で保持する
export const useShipDragStore = defineStore('shipDrag', () => {
  const activeShipDrag = shallowRef<ShipDragSource | null>(null);
  const isAnyShipDragging = computed(() => activeShipDrag.value !== null);
  const isClipboardDragging = computed(() => activeShipDrag.value?.kind === 'clipboard');
  const canDropActiveToClipboard = computed(() => canDropShipToClipboard(activeShipDrag.value));

  return {
    activeShipDrag,
    isAnyShipDragging,
    isClipboardDragging,
    canDropActiveToClipboard,
  };
});

export function useShipDrag() {
  const itemDrag = useItemSlotDrag();
  const dragStore = useShipDragStore();
  const {
    activeShipDrag,
    isAnyShipDragging,
    isClipboardDragging,
    canDropActiveToClipboard,
  } = storeToRefs(dragStore);

  function startShipDrag(fleetIndex: number, shipIndex: number, ship: Ship): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    if (!canStartShipDrag(ship)) return false;
    dragStore.activeShipDrag = { kind: 'fleet', fleetIndex, shipIndex, ship };
    useAirCalcStore().setDragging(true);
    return true;
  }

  function startClipboardShipDrag(entryId: string, ship: Ship): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    if (ship.isEmpty || ship.isTray || ship.data.id <= 0) return false;
    dragStore.activeShipDrag = { kind: 'clipboard', entryId, ship };
    useAirCalcStore().setDragging(true);
    return true;
  }

  function finishShipDrag(): void {
    if (dragStore.activeShipDrag !== null) {
      dragStore.activeShipDrag = null;
      useAirCalcStore().setDragging(false);
    }
  }

  function evaluateShipDrop(targetFleetIndex: number, targetShipIndex: number): ShipDropEvaluation {
    if (itemDrag.isAnyDragging.value) return 'none';
    const source = dragStore.activeShipDrag;
    if (!source) return 'none';
    if (!canDropShipToTarget(source, targetFleetIndex, targetShipIndex)) return 'self';
    return 'allowed';
  }

  function consumeShipDrop(
    targetFleetIndex: number,
    targetShipIndex: number,
    handlers: {
      onSwap: (fromFleetIndex: number, fromShipIndex: number, toFleetIndex: number, toShipIndex: number) => void;
      onPlaceFromClipboard?: (ship: Ship) => void;
    },
  ): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    const source = dragStore.activeShipDrag;
    if (!source) return false;
    if (!canDropShipToTarget(source, targetFleetIndex, targetShipIndex)) {
      finishShipDrag();
      return false;
    }
    finishShipDrag();
    if (source.kind === 'clipboard') {
      handlers.onPlaceFromClipboard?.(source.ship);
      return true;
    }
    handlers.onSwap(source.fleetIndex, source.shipIndex, targetFleetIndex, targetShipIndex);
    return true;
  }

  function consumeDropToClipboard(onAdd: (ship: Ship) => void): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    const source = dragStore.activeShipDrag;
    if (!canDropShipToClipboard(source) || !source || source.kind !== 'fleet') return false;
    const { ship } = source;
    finishShipDrag();
    onAdd(ship);
    return true;
  }

  return {
    activeShipDrag,
    isAnyShipDragging,
    isClipboardDragging,
    canDropActiveToClipboard,
    startShipDrag,
    startClipboardShipDrag,
    finishShipDrag,
    evaluateShipDrop,
    consumeShipDrop,
    consumeDropToClipboard,
  };
}
