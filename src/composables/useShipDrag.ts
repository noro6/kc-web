import { computed, shallowRef } from 'vue';
import type Ship from '@/classes/fleet/ship';
import { useAirCalcStore } from '@/stores/airCalc';
import {
  canDropShipToTarget,
  canStartShipDrag,
  type ShipDragSource,
} from './shipDragLogic';
import { useItemSlotDrag } from './useItemSlotDrag';

export type ShipDropEvaluation = 'self' | 'allowed' | 'none';

const activeShipDrag = shallowRef<ShipDragSource | null>(null);
const isAnyShipDragging = computed(() => activeShipDrag.value !== null);

export function useShipDrag() {
  const itemDrag = useItemSlotDrag();

  function startShipDrag(fleetIndex: number, shipIndex: number, ship: Ship): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    if (!canStartShipDrag(ship)) return false;
    activeShipDrag.value = { fleetIndex, shipIndex, ship };
    useAirCalcStore().setDragging(true);
    return true;
  }

  function finishShipDrag(): void {
    if (activeShipDrag.value !== null) {
      activeShipDrag.value = null;
      useAirCalcStore().setDragging(false);
    }
  }

  function evaluateShipDrop(targetFleetIndex: number, targetShipIndex: number): ShipDropEvaluation {
    if (itemDrag.isAnyDragging.value) return 'none';
    const source = activeShipDrag.value;
    if (!source) return 'none';
    if (!canDropShipToTarget(source, targetFleetIndex, targetShipIndex)) return 'self';
    return 'allowed';
  }

  function consumeShipDrop(
    targetFleetIndex: number,
    targetShipIndex: number,
    onSwap: (fromFleetIndex: number, fromShipIndex: number, toFleetIndex: number, toShipIndex: number) => void,
  ): boolean {
    if (itemDrag.isAnyDragging.value) return false;
    const source = activeShipDrag.value;
    if (!source) return false;
    if (!canDropShipToTarget(source, targetFleetIndex, targetShipIndex)) {
      finishShipDrag();
      return false;
    }
    const { fleetIndex: fromFleet, shipIndex: fromShip } = source;
    finishShipDrag();
    onSwap(fromFleet, fromShip, targetFleetIndex, targetShipIndex);
    return true;
  }

  return {
    activeShipDrag,
    isAnyShipDragging,
    startShipDrag,
    finishShipDrag,
    evaluateShipDrop,
    consumeShipDrop,
  };
}
