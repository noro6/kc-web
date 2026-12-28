import Const from '@/classes/const';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item from '@/classes/item/item';
import ItemMaster from '@/classes/item/itemMaster';
import type ItemPreset from '@/classes/item/itemPreset';

export interface ViewShip {
  ship: ShipMaster;
  count: number;
  area: number;
  level: number;
  /** 耐久 表示値 */
  hp: number;
  /** 運 表示値 */
  luck: number;
  /** 対潜 改修値 */
  asw: number;
  /** 艦娘個体ごとの最大搭載数 */
  slots: number[];
  /** 格納庫増設による総増加機数 */
  expandedSlotTotal: number;
  /** 各スロットの格納庫増設増加機数 */
  expandedSlotDiffs: number[];
  /** 補強増設開放済みかどうか */
  expanded: boolean;
  /** ソート用ステータス */
  sortValue: number;
  /** 所持情報ユニークid */
  uniqueId: number;
  /** お気に入りかどうか */
  isBookmarked: boolean;
  /** 海色リボン 白たすき */
  spEffectItemId: number;
  /** 一括編成リストのインデックス */
  batchListIndex: number;
}

export function createShipTray(): Ship {
  const tray = new ShipMaster();
  tray.slots = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  tray.slotCount = tray.slots.length;
  return new Ship({
    master: tray,
    isActive: false,
    isTray: true,
  });
}

/**
 * 艦隊の指定枠へ艦娘を配置（装備引継ぎ・末尾の空枠配置時は 6 隻まで自動で空枠追加）
 */
export function replaceShipInFleet(fleet: Fleet, shipIndex: number, viewShip: ViewShip): Fleet {
  const ships = fleet.ships.slice();
  const { ship } = viewShip;
  const slots = viewShip.slots.length ? viewShip.slots.slice() : ship.slots.slice();
  const oldShip = ships[shipIndex] ?? new Ship();
  const oldItems = oldShip.items.slice();
  const newItems: Item[] = [];

  if (oldShip.isEmpty && shipIndex === ships.length - 1 && ships.length < 6) {
    ships.push(new Ship());
  }

  for (let slotIndex = 0; slotIndex < ship.slotCount; slotIndex += 1) {
    const slot = slots[slotIndex] > 0 ? slots[slotIndex] : 0;
    if (slotIndex < oldItems.length) {
      const oldItem = oldItems[slotIndex];
      if (ShipValidation.isValidItem(ship, oldItem.data, slotIndex)) {
        newItems.push(new Item({ item: oldItem, slot }));
      } else {
        newItems.push(new Item({ slot }));
      }
    } else {
      newItems.push(new Item({ slot }));
    }
  }

  const oldExItem = oldShip.exItem.data;
  const exItem = oldExItem.id && ShipValidation.isValidItem(ship, oldExItem, Const.EXPAND_SLOT_INDEX, oldShip.exItem.remodel)
    ? new Item({ master: oldExItem, remodel: oldShip.exItem.remodel })
    : new Item();

  ships[shipIndex] = new Ship({
    master: ship,
    slots,
    items: newItems,
    exItem,
    isActive: oldShip.isActive,
    hp: viewShip.hp,
    level: viewShip.level,
    luck: viewShip.luck,
    asw: viewShip.asw + Ship.getStatusFromLevel(viewShip.level, ship.maxAsw, ship.minAsw),
    area: viewShip.area,
    uniqueId: viewShip.uniqueId,
    releaseExpand: viewShip.expanded,
    spEffectItemId: viewShip.spEffectItemId,
    isTray: false,
  });

  return new Fleet({ fleet, ships });
}

export function canConvertShip(ship: Ship, allShipMasters: ShipMaster[]): boolean {
  const master = ship.data;
  if (!master.id) return false;
  if (master.name === '宗谷') return true;
  return master.isFinal && allShipMasters.filter((v) => v.originalId === master.originalId && v.isFinal && v.version >= 1).length >= 2;
}

export function convertShipVersion(ship: Ship, allShipMasters: ShipMaster[]): Ship | null {
  const master = ship.data;
  let versions = allShipMasters
    .filter((v) => v.originalId === master.originalId && v.isFinal && v.version >= 1)
    .sort((a, b) => a.version - b.version);
  if (master.name === '宗谷') {
    versions = allShipMasters.filter((v) => v.name === '宗谷');
  }
  if (versions.length < 2) return null;

  const index = versions.findIndex((v) => v.id === master.id);
  const newVersion = index >= 0 && index < versions.length - 1 ? versions[index + 1] : versions[0];
  if (!newVersion) return null;

  const newItems: Item[] = [];
  for (let i = 0; i < newVersion.slots.length; i += 1) {
    const item = ship.items[i];
    if (item && ShipValidation.isValidItem(newVersion, item.data, i)) {
      newItems.push(new Item({ item, slot: newVersion.slots[i] }));
    } else {
      newItems.push(new Item());
    }
  }

  const newExItem = ShipValidation.isValidItem(newVersion, ship.exItem.data, Const.EXPAND_SLOT_INDEX, ship.exItem.remodel)
    ? new Item({ item: ship.exItem })
    : new Item();

  const bonusHP = ship.hp - (ship.level > 99 ? master.hp2 : master.hp);
  const newHP = (ship.level > 99 ? newVersion.hp2 : newVersion.hp) + bonusHP;
  const newAsw = Ship.getStatusFromLevel(ship.level, newVersion.maxAsw, newVersion.minAsw) + ship.improveAsw;
  const improvementLuck = ship.luck - master.luck;
  const luck = improvementLuck ? newVersion.luck + improvementLuck : newVersion.luck;

  return new Ship({
    master: newVersion,
    level: ship.level,
    hp: newHP,
    luck,
    asw: newAsw,
    items: newItems,
    exItem: newExItem,
    area: ship.area,
    uniqueId: ship.uniqueId,
    releaseExpand: ship.releaseExpand,
    spEffectItemId: ship.spEffectItemId,
    isActive: ship.isActive,
  });
}

export function expandItemPresetToShip(
  ship: Ship,
  preset: ItemPreset,
  allItems: ItemMaster[],
  initialLevels: { id: number; level: number }[],
  isForce: boolean,
): Ship {
  const master = ship.data;
  const masterMap = new Map<number, ItemMaster>();
  for (let i = 0; i < allItems.length; i += 1) {
    masterMap.set(allItems[i].id, allItems[i]);
  }

  const resolvedItems: Item[] = [];
  for (let i = 0; i < preset.items.length; i += 1) {
    const slot = preset.items[i];
    const found = slot.id > 0 ? masterMap.get(slot.id) : undefined;
    if (found) {
      resolvedItems.push(new Item({ master: found, remodel: slot.remodel }));
    } else if (isForce && slot.assumedId) {
      const assumed = masterMap.get(slot.assumedId) ?? new ItemMaster();
      resolvedItems.push(new Item({ master: assumed }));
    } else {
      resolvedItems.push(new Item());
    }
  }

  const newItems = ship.items.slice();
  for (let slotIndex = 0; slotIndex < newItems.length; slotIndex += 1) {
    if (slotIndex < resolvedItems.length) {
      const next = resolvedItems[slotIndex];
      if (next && ShipValidation.isValidItem(master, next.data, slotIndex, next.remodel)) {
        const initData = initialLevels.find((v) => v.id === next.data.apiTypeId);
        const level = initData ? initData.level : 0;
        const slotOverride = next.data.id === 138 && master.type2 === 90 ? 1 : undefined;
        newItems[slotIndex] = new Item({
          master: next.data,
          item: newItems[slotIndex],
          level,
          remodel: next.remodel,
          slot: slotOverride,
        });
      } else {
        newItems[slotIndex] = new Item();
      }
    }
  }

  const presetEx = preset.exItem.id > 0 ? masterMap.get(preset.exItem.id) : undefined;
  let exItem: Item | undefined;
  if (presetEx && ShipValidation.isValidItem(master, presetEx, Const.EXPAND_SLOT_INDEX, preset.exItem.remodel)) {
    exItem = new Item({ master: presetEx, remodel: preset.exItem.remodel });
  } else if (isForce && preset.exItem.assumedId) {
    const assumedEx = masterMap.get(preset.exItem.assumedId);
    if (assumedEx && ShipValidation.isValidItem(master, assumedEx, Const.EXPAND_SLOT_INDEX, preset.exItem.remodel)) {
      exItem = new Item({ master: assumedEx });
    }
  }

  return new Ship({
    ship,
    items: newItems,
    exItem,
  });
}

export function swapShipsInFleetInfo(
  info: FleetInfo,
  fromFleetIndex: number,
  fromShipIndex: number,
  toFleetIndex: number,
  toShipIndex: number,
): FleetInfo {
  if (fromFleetIndex === toFleetIndex && fromShipIndex === toShipIndex) {
    return info;
  }
  const fromFleet = info.fleets[fromFleetIndex];
  const toFleet = info.fleets[toFleetIndex];
  if (!fromFleet || !toFleet) return info;

  const fromShip = fromFleet.ships[fromShipIndex];
  const toShip = toFleet.ships[toShipIndex];
  if (!fromShip || !toShip) return info;

  const nextFleets = info.fleets.slice();
  if (fromFleetIndex === toFleetIndex) {
    const ships = fromFleet.ships.slice();
    ships[fromShipIndex] = toShip;
    ships[toShipIndex] = fromShip;
    nextFleets[fromFleetIndex] = new Fleet({ fleet: fromFleet, ships });
  } else {
    const fromShips = fromFleet.ships.slice();
    const toShips = toFleet.ships.slice();
    fromShips[fromShipIndex] = new Ship({ ship: toShip, isEscort: fromShip.isEscort });
    toShips[toShipIndex] = new Ship({ ship: fromShip, isEscort: toShip.isEscort });
    nextFleets[fromFleetIndex] = new Fleet({ fleet: fromFleet, ships: fromShips });
    nextFleets[toFleetIndex] = new Fleet({ fleet: toFleet, ships: toShips });
  }
  return new FleetInfo({ info, fleets: nextFleets });
}

export function swapFleetsInFleetInfo(
  info: FleetInfo,
  fromIndex: number,
  toIndex: number,
  isShow12 = false,
): FleetInfo {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return info;
  if (fromIndex >= info.fleets.length || toIndex >= info.fleets.length) return info;

  const fleets = info.fleets.slice();
  const fromFleet = fleets[fromIndex];
  const toFleet = fleets[toIndex];
  fleets[toIndex] = new Fleet({ fleet: fromFleet });
  fleets[fromIndex] = new Fleet({ fleet: toFleet });

  const fleetNames = info.fleetNames.slice();
  while (fleetNames.length < fleets.length) fleetNames.push('');
  const movedName = fleetNames[fromIndex];
  fleetNames[fromIndex] = fleetNames[toIndex];
  fleetNames[toIndex] = movedName;

  const nextMainIndex = isShow12 && toIndex === 1 ? info.mainFleetIndex : toIndex;
  return new FleetInfo({
    info,
    fleets,
    fleetNames,
    mainFleetIndex: nextMainIndex,
  });
}
