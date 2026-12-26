import Airbase from '@/classes/airbase/airbase';
import Enemy from '@/classes/enemy/enemy';
import Ship from '@/classes/fleet/ship';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item from '@/classes/item/item';

export type ItemSlotOwner = Ship | Airbase | Enemy;

export interface ItemSlotContext {
  sourceId: string;
  item: Item;
  parent?: ItemSlotOwner;
  slotIndex: number;
  dragSlot: boolean;
  maxSlot: number;
  initSlot: number;
}

export interface ItemSlotDropResult {
  changed: boolean;
  targetItem: Item;
  sourceItem: Item | null;
}

const LARGE_FLYING_BOAT_API_TYPE = 41;

export function createRemovedSlotItem(source: ItemSlotContext): Item {
  return new Item(source.dragSlot ? {} : { slot: source.item.fullSlot });
}

export function canDropItemToTarget(
  sourceItem: Item,
  targetParent: ItemSlotOwner | undefined,
  targetSlotIndex: number,
): boolean {
  if (!sourceItem.data.id) return false;
  if (targetParent instanceof Ship) {
    return ShipValidation.isValidItem(
      targetParent.data,
      sourceItem.data,
      targetSlotIndex,
      sourceItem.remodel,
    );
  }
  if (targetParent instanceof Airbase) {
    return Boolean(sourceItem.data.isPlane);
  }
  if (targetParent instanceof Enemy) {
    return true;
  }
  return false;
}

export function resolveItemSlotDrop(
  source: ItemSlotContext,
  target: ItemSlotContext,
  copyMode: boolean,
): ItemSlotDropResult {
  if (source.sourceId === target.sourceId) {
    return {
      changed: false,
      targetItem: target.item,
      sourceItem: null,
    };
  }

  // ドロップ先の搭載数解決
  let targetSlot: number | undefined;
  if (!target.dragSlot) {
    if (source.item.data.apiTypeId === LARGE_FLYING_BOAT_API_TYPE) {
      targetSlot = 1;
    } else if (target.item.data.apiTypeId === LARGE_FLYING_BOAT_API_TYPE) {
      targetSlot = target.initSlot;
    } else {
      targetSlot = target.item.fullSlot;
    }
  }
  if (target.parent instanceof Airbase) {
    const baseSlot = targetSlot ?? source.item.fullSlot;
    targetSlot = Math.min(baseSlot, source.item.data.airbaseMaxSlot);
  }

  const nextTargetItem = new Item({
    item: source.item,
    slot: targetSlot,
  });

  // Ctrl 押下時はコピー（ドラッグ元は維持）
  if (copyMode) {
    return {
      changed: true,
      targetItem: nextTargetItem,
      sourceItem: null,
    };
  }

  // 交換または移動
  let nextSourceItem: Item;
  if (target.item.data.id > 0) {
    if (source.parent instanceof Ship) {
      const canSwap = ShipValidation.isValidItem(
        source.parent.data,
        target.item.data,
        source.slotIndex,
        target.item.remodel,
      );
      if (!canSwap) {
        nextSourceItem = createRemovedSlotItem(source);
      } else {
        let swapSlot: number | undefined;
        if (!source.dragSlot) {
          if (target.item.data.apiTypeId === LARGE_FLYING_BOAT_API_TYPE) {
            swapSlot = 1;
          } else if (source.item.data.apiTypeId === LARGE_FLYING_BOAT_API_TYPE) {
            swapSlot = source.initSlot;
          } else {
            swapSlot = source.item.fullSlot;
          }
        }
        nextSourceItem = new Item({
          item: target.item,
          slot: swapSlot,
        });
      }
    } else if (source.parent instanceof Airbase) {
      if (target.item.data.isPlane) {
        const swapSlot = Math.min(target.item.fullSlot, target.item.data.airbaseMaxSlot);
        nextSourceItem = new Item({
          item: target.item,
          slot: swapSlot,
        });
      } else {
        nextSourceItem = new Item();
      }
    } else {
      nextSourceItem = new Item({ item: target.item });
    }
  } else {
    nextSourceItem = createRemovedSlotItem(source);
  }

  return {
    changed: true,
    targetItem: nextTargetItem,
    sourceItem: nextSourceItem,
  };
}
