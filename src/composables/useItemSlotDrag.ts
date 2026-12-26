import { computed, shallowRef } from 'vue';
import type Item from '@/classes/item/item';
import { useAirCalcStore } from '@/stores/airCalc';
import {
  canDropItemToTarget,
  createRemovedSlotItem,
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
const evaluationCache = new Map<string, DropEvaluation>();

export function useItemSlotDrag() {
  function startDrag(payload: ActiveItemDrag): void {
    evaluationCache.clear();
    activeDrag.value = payload;
    useAirCalcStore().setDragging(true);
  }

  function finishDrag(): void {
    evaluationCache.clear();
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
    const cached = evaluationCache.get(targetSourceId);
    if (cached !== undefined) return cached;
    const result: DropEvaluation = canDropItemToTarget(source.item, targetParent, targetSlotIndex)
      ? 'allowed'
      : 'forbidden';
    evaluationCache.set(targetSourceId, result);
    return result;
  }

  function performDrop(
    target: ItemSlotContext,
    copyMode: boolean,
    applyTarget: (next: Item) => void,
  ): boolean {
    const source = activeDrag.value;
    if (!source) return false;
    if (source.sourceId === target.sourceId) return false;
    if (evaluateDrop(target.parent, target.slotIndex, target.sourceId) !== 'allowed') {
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

  function removeDraggingItem(copyMode = false): boolean {
    const source = activeDrag.value;
    if (!source || copyMode) return false;
    source.onSourceReplace(createRemovedSlotItem(source));
    finishDrag();
    return true;
  }

  return {
    activeDrag,
    isAnyDragging,
    startDrag,
    finishDrag,
    evaluateDrop,
    performDrop,
    removeDraggingItem,
  };
}
