import { computed, shallowRef } from 'vue';
import type Item from '@/classes/item/item';
import { useAirCalcStore } from '@/stores/airCalc';
import {
  canDropItemToTarget,
  resolveItemSlotDrop,
  type ItemSlotContext,
  type ItemSlotOwner,
} from './itemSlotDragLogic';

export interface ActiveItemDrag extends ItemSlotContext {
  onSourceReplace: (next: Item) => void;
}

export type DropEvaluation = 'self' | 'allowed' | 'forbidden' | 'none';

const activeDrag = shallowRef<ActiveItemDrag | null>(null);
const isAnyDragging = computed(() => activeDrag.value !== null);

export function useItemSlotDrag() {
  function startDrag(payload: ActiveItemDrag): void {
    activeDrag.value = payload;
    useAirCalcStore().setDragging(true);
  }

  function finishDrag(): void {
    if (activeDrag.value !== null) {
      activeDrag.value = null;
      useAirCalcStore().setDragging(false);
    }
  }

  function evaluateDrop(
    targetParent: ItemSlotOwner | undefined,
    targetSlotIndex: number,
    targetSourceId: string,
  ): DropEvaluation {
    const source = activeDrag.value;
    if (!source) return 'none';
    if (source.sourceId === targetSourceId) return 'self';
    return canDropItemToTarget(source.item, targetParent, targetSlotIndex)
      ? 'allowed'
      : 'forbidden';
  }

  function performDrop(
    target: ItemSlotContext,
    copyMode: boolean,
    applyTarget: (next: Item) => void,
  ): boolean {
    const source = activeDrag.value;
    if (!source) return false;
    if (source.sourceId === target.sourceId) return false;
    if (!canDropItemToTarget(source.item, target.parent, target.slotIndex)) {
      return false;
    }

    const result = resolveItemSlotDrop(source, target, copyMode);
    if (!result.changed) return false;

    applyTarget(result.targetItem);
    if (result.sourceItem !== null) {
      source.onSourceReplace(result.sourceItem);
    }
    return true;
  }

  return {
    activeDrag,
    isAnyDragging,
    startDrag,
    finishDrag,
    evaluateDrop,
    performDrop,
  };
}
