import Fleet from './fleet';
import Ship from './ship';
import ShipMaster from './shipMaster';
import ShipStock from './shipStock';

export interface BatchUpdateFleetAreaTagOptions {
  fleet: Fleet;
  shipStock: ShipStock[];
  shipMasters?: ShipMaster[];
  targetArea: number;
  overwriteTag: boolean;
}

export interface BatchUpdateFleetAreaTagResult {
  fleet: Fleet;
  shipStock: ShipStock[];
  stockChanged: boolean;
  fleetChanged: boolean;
  updatedUniqueIds: number[];
}

export interface SyncFleetsAreaTagResult {
  fleets: Fleet[];
  changed: boolean;
}

function cloneShipStockWithArea(stock: ShipStock, area: number): ShipStock {
  const cloned = new ShipStock();
  cloned.id = stock.id;
  cloned.uniqueId = stock.uniqueId;
  cloned.level = stock.level;
  cloned.exp = stock.exp;
  cloned.improvement = { ...stock.improvement };
  cloned.releaseExpand = stock.releaseExpand;
  cloned.area = area;
  cloned.slots = Array.isArray(stock.slots) ? stock.slots.slice() : [];
  cloned.spEffectItems = Array.isArray(stock.spEffectItems)
    ? stock.spEffectItems.map((item) => ({ ...item }))
    : [];
  cloned.isManualInput = stock.isManualInput;
  return cloned;
}

/**
 * 在籍艦娘の uniqueId が連番ではなく固有 ID として信頼できるか判定する。
 */
export function hasReliableUniqueIds(shipStock: ShipStock[]): boolean {
  return shipStock.length > 0 && shipStock[shipStock.length - 1].uniqueId !== shipStock.length;
}

/**
 * 編成艦に対応する在籍艦娘のインデックスを返す。
 * - uniqueId とマスタ id の双方が正かつ完全一致する艦を最優先する。
 * - 見つからない場合、固有 ID（非連番）が確認でき shipMasters が渡されていれば、
 *   同一 originalId（改造前後・コンバート改造）の同一個体も一致扱いとする。
 */
export function findMatchedShipStockIndex(
  ship: Ship,
  shipStock: ShipStock[],
  shipMasters: ShipMaster[] = [],
): number {
  if (!ship.uniqueId || ship.uniqueId <= 0 || !ship.data.id || ship.data.id <= 0) {
    return -1;
  }

  const exactIndex = shipStock.findIndex((v) => v.uniqueId === ship.uniqueId && v.id === ship.data.id);
  if (exactIndex >= 0) {
    return exactIndex;
  }

  if (!shipMasters.length || !hasReliableUniqueIds(shipStock)) {
    return -1;
  }

  const shipOriginalId = ship.data.originalId || ship.data.id;
  if (shipOriginalId <= 0) {
    return -1;
  }

  return shipStock.findIndex((v) => {
    if (v.uniqueId !== ship.uniqueId) {
      return false;
    }
    const master = shipMasters.find((m) => m.id === v.id);
    const stockOriginalId = master ? (master.originalId || master.id) : 0;
    return stockOriginalId > 0 && stockOriginalId === shipOriginalId;
  });
}

/**
 * 艦隊内に在籍データと一致する艦娘が1隻以上存在するか判定する。
 */
export function hasMatchedShipStock(
  fleet: Fleet,
  shipStock: ShipStock[],
  shipMasters: ShipMaster[] = [],
): boolean {
  if (!shipStock.length) {
    return false;
  }
  return fleet.ships.some((ship) => findMatchedShipStockIndex(ship, shipStock, shipMasters) >= 0);
}

/**
 * 艦隊内に配備されている艦娘のうち、在籍データと一致しない艦が存在するか判定する。
 */
export function hasUnmatchedDeployedShip(
  fleet: Fleet,
  shipStock: ShipStock[],
  shipMasters: ShipMaster[] = [],
): boolean {
  return fleet.ships.some(
    (ship) => !ship.isEmpty && !ship.isTray && findMatchedShipStockIndex(ship, shipStock, shipMasters) < 0,
  );
}

/**
 * 艦隊のお札を一括更新する（純粋関数）。
 * - 元の shipStock / Fleet / Ship は直接変更しない。
 * - 在籍データ（shipStock.area）を正本として上書き判定を行う。
 * - targetArea <= 0（札なし）の場合は overwriteTag に関わらず解除する。
 */
export function batchUpdateFleetAreaTag(options: BatchUpdateFleetAreaTagOptions): BatchUpdateFleetAreaTagResult {
  const area = Math.max(options.targetArea, 0);
  const isClearing = area === 0;
  let nextShipStock = options.shipStock;
  let stockChanged = false;
  let fleetChanged = false;
  const updatedUniqueIdSet = new Set<number>();

  const shipMasters = options.shipMasters ?? [];
  const nextShips = options.fleet.ships.map((ship) => {
    const stockIndex = findMatchedShipStockIndex(ship, options.shipStock, shipMasters);
    if (stockIndex < 0) {
      return ship;
    }

    // 同一 uniqueId が艦隊内に複数ある場合に備え、元配列を正本として判定する
    const originalArea = options.shipStock[stockIndex].area;
    const shouldUpdate = isClearing || originalArea <= 0 || options.overwriteTag;
    let nextArea = nextShipStock[stockIndex].area;

    if (shouldUpdate) {
      nextArea = area;
      if (nextShipStock[stockIndex].area !== area) {
        if (!stockChanged) {
          nextShipStock = options.shipStock.slice();
        }
        nextShipStock[stockIndex] = cloneShipStockWithArea(nextShipStock[stockIndex], area);
        stockChanged = true;
        updatedUniqueIdSet.add(ship.uniqueId);
      }
    }

    if (ship.area !== nextArea) {
      fleetChanged = true;
      return new Ship({ ship, area: nextArea, noStock: ship.noStock });
    }

    return ship;
  });

  return {
    fleet: fleetChanged ? new Fleet({ fleet: options.fleet, ships: nextShips }) : options.fleet,
    shipStock: nextShipStock,
    stockChanged,
    fleetChanged,
    updatedUniqueIds: Array.from(updatedUniqueIdSet),
  };
}

/**
 * お札更新が行われた uniqueId の艦娘を、同一編成内の他艦隊へ同期する（純粋関数）。
 */
export function syncFleetsAreaTag(
  fleets: Fleet[],
  shipStock: ShipStock[],
  updatedUniqueIds: number[],
  excludeFleetIndex?: number,
  shipMasters: ShipMaster[] = [],
): SyncFleetsAreaTagResult {
  if (!updatedUniqueIds.length) {
    return { fleets, changed: false };
  }

  const idSet = new Set(updatedUniqueIds);
  let nextFleets = fleets;
  let anyChanged = false;

  for (let i = 0; i < fleets.length; i += 1) {
    if (i === excludeFleetIndex) {
      continue;
    }
    const fleet = fleets[i];
    let fleetChanged = false;
    const nextShips = fleet.ships.map((ship) => {
      if (!idSet.has(ship.uniqueId)) {
        return ship;
      }
      const stockIndex = findMatchedShipStockIndex(ship, shipStock, shipMasters);
      if (stockIndex < 0) {
        return ship;
      }
      const stockArea = shipStock[stockIndex].area;
      if (ship.area !== stockArea) {
        fleetChanged = true;
        return new Ship({ ship, area: stockArea, noStock: ship.noStock });
      }
      return ship;
    });

    if (fleetChanged) {
      if (!anyChanged) {
        nextFleets = fleets.slice();
      }
      nextFleets[i] = new Fleet({ fleet, ships: nextShips });
      anyChanged = true;
    }
  }

  return {
    fleets: nextFleets,
    changed: anyChanged,
  };
}
