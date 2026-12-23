import { deepEqual, equal, notEqual } from 'node:assert/strict';
import { describe, it } from 'node:test';
import Fleet from '../src/classes/fleet/fleet';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import {
  batchUpdateFleetAreaTag,
  findMatchedShipStockIndex,
  hasMatchedShipStock,
  hasReliableUniqueIds,
  hasUnmatchedDeployedShip,
  syncFleetsAreaTag,
} from '../src/classes/fleet/areaTagUpdater';

function createMaster(id: number, name = `Ship-${id}`, originalId = 0): ShipMaster {
  const master = new ShipMaster();
  return Object.assign(master, {
    id,
    originalId,
    name,
    slots: [1, 1, 1, 1],
    slotCount: 4,
    hp: 30,
    hp2: 36,
    maxHp: 38,
    luck: 10,
    maxLuck: 50,
    minAsw: 20,
    maxAsw: 60,
    antiAir: 30,
  });
}

function createStock(id: number, uniqueId: number, area: number): ShipStock {
  const stock = new ShipStock();
  stock.id = id;
  stock.uniqueId = uniqueId;
  stock.level = 99;
  stock.exp = 1000000;
  stock.area = area;
  stock.improvement = {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 2, hp: 1, asw: 3,
  };
  stock.releaseExpand = true;
  stock.slots = [1, 1, 1, 1];
  stock.spEffectItems = [{ kind: 1, torpedo: 1, armor: 1 }];
  stock.isManualInput = false;
  return stock;
}

function createShip(id: number, uniqueId: number, area: number, noStock = false): Ship {
  return new Ship({
    master: createMaster(id),
    uniqueId,
    area,
    level: 99,
    noStock,
  });
}

describe('areaTagUpdater', () => {
  it('無札艦にお札を付与でき、元の shipStock 配列と要素を変更しない', () => {
    const stock1 = createStock(101, 1001, 0);
    const stock2 = createStock(102, 1002, 0);
    const originalStocks = [stock1, stock2];
    const fleet = new Fleet({
      ships: [createShip(101, 1001, 0), createShip(102, 1002, 0)],
    });

    const result = batchUpdateFleetAreaTag({
      fleet,
      shipStock: originalStocks,
      targetArea: 3,
      overwriteTag: false,
    });

    equal(result.stockChanged, true);
    equal(result.fleetChanged, true);
    deepEqual(result.updatedUniqueIds, [1001, 1002]);
    deepEqual(result.shipStock.map((v) => v.area), [3, 3]);
    deepEqual(result.fleet.ships.map((v) => v.area), [3, 3]);

    // 元の配列・オブジェクトが不変であること
    notEqual(result.shipStock, originalStocks);
    notEqual(result.shipStock[0], stock1);
    equal(stock1.area, 0);
    equal(stock2.area, 0);
    equal(fleet.ships[0].area, 0);

    // クローン時に配列・オブジェクト参照が共有されないこと
    result.shipStock[0].improvement.luck = 99;
    result.shipStock[0].slots[0] = 99;
    result.shipStock[0].spEffectItems[0].kind = 2;
    equal(stock1.improvement.luck, 2);
    equal(stock1.slots[0], 1);
    equal(stock1.spEffectItems[0].kind, 1);
  });

  it('在籍上で既札の艦は、編成上の area が古く0でも overwriteTag=false で上書きせず最新札に同期する', () => {
    const originalStocks = [createStock(101, 1001, 2)];
    const fleet = new Fleet({
      ships: [createShip(101, 1001, 0, true)],
    });

    const result = batchUpdateFleetAreaTag({
      fleet,
      shipStock: originalStocks,
      targetArea: 5,
      overwriteTag: false,
    });

    equal(result.stockChanged, false);
    equal(result.fleetChanged, true);
    deepEqual(result.updatedUniqueIds, []);
    equal(result.shipStock, originalStocks);
    equal(result.shipStock[0].area, 2);
    equal(result.fleet.ships[0].area, 2);
    equal(result.fleet.ships[0].noStock, true);
  });

  it('編成上は古い札付きでも在籍上が無札なら overwriteTag=false でも新しい札を付与する', () => {
    const originalStocks = [createStock(101, 1001, 0)];
    const fleet = new Fleet({
      ships: [createShip(101, 1001, 2)],
    });

    const result = batchUpdateFleetAreaTag({
      fleet,
      shipStock: originalStocks,
      targetArea: 4,
      overwriteTag: false,
    });

    equal(result.stockChanged, true);
    equal(result.fleetChanged, true);
    deepEqual(result.updatedUniqueIds, [1001]);
    equal(result.shipStock[0].area, 4);
    equal(result.fleet.ships[0].area, 4);
  });

  it('overwriteTag=true なら在籍上の既存札も上書きする', () => {
    const originalStocks = [createStock(101, 1001, 1), createStock(102, 1002, 0)];
    const fleet = new Fleet({
      ships: [createShip(101, 1001, 1), createShip(102, 1002, 0)],
    });

    const result = batchUpdateFleetAreaTag({
      fleet,
      shipStock: originalStocks,
      targetArea: 6,
      overwriteTag: true,
    });

    equal(result.stockChanged, true);
    equal(result.fleetChanged, true);
    deepEqual(result.updatedUniqueIds, [1001, 1002]);
    deepEqual(result.shipStock.map((v) => v.area), [6, 6]);
    deepEqual(result.fleet.ships.map((v) => v.area), [6, 6]);
  });

  it('札なし（targetArea=-1 / 0）は overwriteTag=false でも在籍と編成の札を解除する', () => {
    [-1, 0].forEach((targetArea) => {
      const originalStocks = [createStock(101, 1001, 3), createStock(102, 1002, 0)];
      const fleet = new Fleet({
        ships: [createShip(101, 1001, 3), createShip(102, 1002, 2)],
      });

      const result = batchUpdateFleetAreaTag({
        fleet,
        shipStock: originalStocks,
        targetArea,
        overwriteTag: false,
      });

      equal(result.stockChanged, true);
      equal(result.fleetChanged, true);
      deepEqual(result.updatedUniqueIds, [1001]);
      deepEqual(result.shipStock.map((v) => v.area), [0, 0]);
      deepEqual(result.fleet.ships.map((v) => v.area), [0, 0]);
    });
  });

  it('空枠・装備置き場・マスタ直配備・在籍不一致（除籍/ID違い/空在庫）は一切変更しない', () => {
    const emptyShip = new Ship();
    const trayShip = new Ship({ master: createMaster(0), isTray: true });
    const directShip = createShip(101, 0, 1);
    const remodeledMismatch = createShip(202, 1001, 1);
    const removedShip = createShip(103, 9999, 2);
    const matchedShip = createShip(101, 1001, 0);

    const originalStocks = [createStock(101, 1001, 0)];
    const fleet = new Fleet({
      ships: [emptyShip, trayShip, directShip, remodeledMismatch, removedShip, matchedShip],
    });

    const result = batchUpdateFleetAreaTag({
      fleet,
      shipStock: originalStocks,
      targetArea: 4,
      overwriteTag: true,
    });

    equal(result.stockChanged, true);
    equal(result.fleetChanged, true);
    deepEqual(result.updatedUniqueIds, [1001]);
    equal(result.shipStock[0].area, 4);
    equal(result.fleet.ships[0].area, 0);
    equal(result.fleet.ships[1].area, 0);
    equal(result.fleet.ships[2].area, 1);
    equal(result.fleet.ships[3].area, 1);
    equal(result.fleet.ships[4].area, 2);
    equal(result.fleet.ships[5].area, 4);

    // 在籍データが空の場合
    const emptyStockResult = batchUpdateFleetAreaTag({
      fleet: new Fleet({ ships: [createShip(101, 1001, 0)] }),
      shipStock: [],
      targetArea: 4,
      overwriteTag: true,
    });
    equal(emptyStockResult.stockChanged, false);
    equal(emptyStockResult.fleetChanged, false);
    equal(emptyStockResult.fleet.ships[0].area, 0);
  });

  it('変更がゼロの場合は元の fleet / shipStock 参照を返す', () => {
    const originalStocks = [createStock(101, 1001, 2), createStock(102, 1002, 3)];
    const fleet = new Fleet({
      ships: [createShip(101, 1001, 2), createShip(102, 1002, 3)],
    });

    const result = batchUpdateFleetAreaTag({
      fleet,
      shipStock: originalStocks,
      targetArea: 5,
      overwriteTag: false,
    });

    equal(result.stockChanged, false);
    equal(result.fleetChanged, false);
    deepEqual(result.updatedUniqueIds, []);
    equal(result.fleet, fleet);
    equal(result.shipStock, originalStocks);
  });

  it('同一艦隊に同じ uniqueId の艦が重複していても一貫して更新される', () => {
    const originalStocks = [createStock(101, 1001, 0)];
    const fleet = new Fleet({
      ships: [createShip(101, 1001, 0), createShip(101, 1001, 0)],
    });

    const result = batchUpdateFleetAreaTag({
      fleet,
      shipStock: originalStocks,
      targetArea: 3,
      overwriteTag: false,
    });

    equal(result.stockChanged, true);
    equal(result.fleetChanged, true);
    deepEqual(result.updatedUniqueIds, [1001]);
    equal(result.shipStock[0].area, 3);
    deepEqual(result.fleet.ships.map((v) => v.area), [3, 3]);
  });

  it('syncFleetsAreaTag は他艦隊の更新対象 uniqueId のみを同期する', () => {
    const stocks = [createStock(101, 1001, 4), createStock(102, 1002, 2)];
    const fleet0 = new Fleet({ ships: [createShip(101, 1001, 0)] });
    const fleet1 = new Fleet({ ships: [createShip(101, 1001, 1), createShip(102, 1002, 0)] });
    const fleet2 = new Fleet({ ships: [createShip(102, 1002, 0)] });
    const fleets = [fleet0, fleet1, fleet2];

    const synced = syncFleetsAreaTag(fleets, stocks, [1001], 0);
    equal(synced.changed, true);
    notEqual(synced.fleets, fleets);
    // 除外艦隊と対象外艦隊は元の参照のまま
    equal(synced.fleets[0], fleet0);
    equal(synced.fleets[2], fleet2);
    // fleet1 の 1001 のみ同期され、1002 は触らない
    equal(synced.fleets[1].ships[0].area, 4);
    equal(synced.fleets[1].ships[1].area, 0);

    // すでに同期済みなら変更なし
    const noChange = syncFleetsAreaTag(synced.fleets, stocks, [1001], 0);
    equal(noChange.changed, false);
    equal(noChange.fleets, synced.fleets);

    // updatedUniqueIds が空なら即返す
    const emptyIds = syncFleetsAreaTag(fleets, stocks, [], 0);
    equal(emptyIds.changed, false);
    equal(emptyIds.fleets, fleets);
  });

  it('findMatchedShipStockIndex / hasMatchedShipStock / hasUnmatchedDeployedShip の境界ケース', () => {
    const stocks = [createStock(101, 1001, 0)];
    const emptyFleet = new Fleet({ ships: [new Ship(), new Ship({ master: createMaster(0), isTray: true })] });
    const directFleet = new Fleet({ ships: [createShip(101, 0, 0)] });
    const mixedFleet = new Fleet({ ships: [createShip(101, 1001, 0), createShip(102, 9999, 0)] });
    const matchedFleet = new Fleet({ ships: [createShip(101, 1001, 0), new Ship()] });

    equal(findMatchedShipStockIndex(createShip(101, 1001, 0), stocks), 0);
    equal(findMatchedShipStockIndex(createShip(102, 1001, 0), stocks), -1);
    equal(findMatchedShipStockIndex(createShip(101, 0, 0), stocks), -1);

    equal(hasMatchedShipStock(emptyFleet, stocks), false);
    equal(hasMatchedShipStock(directFleet, stocks), false);
    equal(hasMatchedShipStock(mixedFleet, stocks), true);
    equal(hasMatchedShipStock(matchedFleet, []), false);

    equal(hasUnmatchedDeployedShip(emptyFleet, stocks), false);
    equal(hasUnmatchedDeployedShip(directFleet, stocks), true);
    equal(hasUnmatchedDeployedShip(mixedFleet, stocks), true);
    equal(hasUnmatchedDeployedShip(matchedFleet, stocks), false);
  });

  it('固有ID（非連番）なら改造後（同一 originalId）の艦娘も一致扱いとなり更新・同期される', () => {
    const beforeMaster = createMaster(101, 'Before', 101);
    const afterMaster = createMaster(201, 'After', 101);
    const otherMaster = createMaster(301, 'Other', 301);
    const shipMasters = [beforeMaster, afterMaster, otherMaster];

    // 末尾 uniqueId !== length なので固有ID扱い
    const stocks = [createStock(201, 1001, 0), createStock(301, 2002, 0)];
    const fleet0 = new Fleet({
      ships: [new Ship({ master: beforeMaster, uniqueId: 1001, area: 0, level: 99 })],
    });
    const fleet1 = new Fleet({
      ships: [new Ship({ master: beforeMaster, uniqueId: 1001, area: 0, level: 99 })],
    });

    equal(hasReliableUniqueIds(stocks), true);
    equal(findMatchedShipStockIndex(fleet0.ships[0], stocks, shipMasters), 0);
    equal(hasMatchedShipStock(fleet0, stocks, shipMasters), true);
    equal(hasUnmatchedDeployedShip(fleet0, stocks, shipMasters), false);

    const result = batchUpdateFleetAreaTag({
      fleet: fleet0,
      shipStock: stocks,
      shipMasters,
      targetArea: 4,
      overwriteTag: false,
    });

    equal(result.stockChanged, true);
    equal(result.fleetChanged, true);
    deepEqual(result.updatedUniqueIds, [1001]);
    equal(result.shipStock[0].area, 4);
    equal(result.fleet.ships[0].area, 4);

    const synced = syncFleetsAreaTag([result.fleet, fleet1], result.shipStock, result.updatedUniqueIds, 0, shipMasters);
    equal(synced.changed, true);
    equal(synced.fleets[1].ships[0].area, 4);
  });

  it('固有IDでも別 originalId や originalId=0 の別 ID には誤一致しない', () => {
    const shipMasters = [
      createMaster(101, 'ShipA', 101),
      createMaster(301, 'ShipB', 301),
      createMaster(401, 'ZeroA', 0),
      createMaster(402, 'ZeroB', 0),
    ];
    const stocks = [createStock(301, 1001, 0), createStock(402, 2002, 0)];
    const fleet = new Fleet({
      ships: [
        new Ship({ master: shipMasters[0], uniqueId: 1001, area: 0, level: 99 }),
        new Ship({ master: shipMasters[2], uniqueId: 2002, area: 0, level: 99 }),
      ],
    });

    equal(findMatchedShipStockIndex(fleet.ships[0], stocks, shipMasters), -1);
    equal(findMatchedShipStockIndex(fleet.ships[1], stocks, shipMasters), -1);
    equal(hasMatchedShipStock(fleet, stocks, shipMasters), false);
    equal(hasUnmatchedDeployedShip(fleet, stocks, shipMasters), true);
  });

  it('連番 uniqueId（末尾 === length）のときは同一 originalId でも改造前後で一致させない', () => {
    const beforeMaster = createMaster(101, 'Before', 101);
    const afterMaster = createMaster(201, 'After', 101);
    const shipMasters = [beforeMaster, afterMaster];

    // 末尾 uniqueId === length なので連番扱い
    const stocks = [createStock(201, 1, 0), createStock(201, 2, 0)];
    const fleet = new Fleet({
      ships: [new Ship({ master: beforeMaster, uniqueId: 1, area: 0, level: 99 })],
    });

    equal(hasReliableUniqueIds(stocks), false);
    equal(findMatchedShipStockIndex(fleet.ships[0], stocks, shipMasters), -1);
    equal(hasMatchedShipStock(fleet, stocks, shipMasters), false);
    equal(hasUnmatchedDeployedShip(fleet, stocks, shipMasters), true);

    const result = batchUpdateFleetAreaTag({
      fleet,
      shipStock: stocks,
      shipMasters,
      targetArea: 4,
      overwriteTag: true,
    });
    equal(result.stockChanged, false);
    equal(result.fleetChanged, false);
    equal(result.shipStock[0].area, 0);
  });
});
