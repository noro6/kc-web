import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHIP_TYPE } from '../src/classes/const';
import { AutoEquipGoal, optimizeLoadout } from '../src/classes/fleet/autoEquip';
import { constrainSpeed, listSpeedChoices } from '../src/classes/fleet/speedEquip';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';

function shipOf(type2: number, speed: number, slots = 4): Ship {
  return new Ship({
    master: new ShipMaster({
      id: 10,
      album: 1,
      type: SHIP_TYPE.DD,
      type2,
      name: 'test',
      yomi: 'test',
      s_count: slots,
      slots: Array(slots).fill(0),
      final: 0,
      orig: 10,
      ver: 0,
      range: 1,
      hp: 30,
      speed,
    } as MasterShip),
    releaseExpand: false,
  });
}

function gear(id: number, fire = 0, remodel = 0): Item {
  return new Item({
    master: new ItemMaster({
      id, type: 1, name: String(id), fire,
    } as MasterItem),
    remodel,
  });
}

const fireGoal: AutoEquipGoal = {
  id: 'fire',
  score: (ship) => ship.items.concat(ship.exItem).reduce((sum, item) => sum + item.data.fire, 0),
  isRelevant: (master) => master.fire > 0,
};

function idsOf(items: Item[]): number[] {
  return items.map((item) => item.data.id).filter((id) => id > 0);
}

function engines(items: Item[]): number {
  return idsOf(items).filter((id) => id === 33 || id === 34 || id === 87).length;
}

describe('速力の自動搭載', () => {
  it('低速の汎用艦は高速と高速+までで、最速は出ない', () => {
    const ids = listSpeedChoices(shipOf(1, 5)).map((choice) => choice.id);
    equal(ids.join(','), 'fast,fastPlus');
  });

  it('高速艦の高速+は、改修済み新型缶1つで足りる', () => {
    const base = shipOf(22, 10);
    const gun = gear(1, 18);
    const turbine = gear(33);
    const boiler = gear(34);
    const improved = gear(87, 0, 10);
    const result = optimizeLoadout(
      base,
      [
        { master: gun.data, remodel: 0, count: 4 },
        { master: turbine.data, remodel: 0, count: 1 },
        { master: boiler.data, remodel: 0, count: 2 },
        { master: improved.data, remodel: 10, count: 2 },
      ],
      constrainSpeed(fireGoal, 15),
      () => true,
    );
    const equipped = new Ship({ ship: base, items: result.items });
    equal(equipped.speed >= 15, true);
    equal(engines(result.items), 1);
    equal(result.items.some((item) => item.data.id === 87), true);
  });

  it('最速は2枠で届く組みを使い、余りは火力にする', () => {
    const base = shipOf(22, 10);
    const gun = gear(1, 18);
    const turbine = gear(33);
    const boiler = gear(34);
    const improved = gear(87, 0, 10);
    const result = optimizeLoadout(
      base,
      [
        { master: gun.data, remodel: 0, count: 4 },
        { master: turbine.data, remodel: 0, count: 1 },
        { master: boiler.data, remodel: 0, count: 3 },
        { master: improved.data, remodel: 10, count: 2 },
      ],
      constrainSpeed(fireGoal, 20),
      () => true,
    );
    const equipped = new Ship({ ship: base, items: result.items });
    equal(equipped.speed, 20);
    equal(engines(result.items), 2);
    equal(idsOf(result.items).filter((id) => id === 1).length, 2);
  });

  it('すでに高速の艦へ高速を指定しても、機関は足さない', () => {
    const base = shipOf(22, 10);
    const gun = gear(1, 10);
    const turbine = gear(33, 30);
    const result = optimizeLoadout(
      base,
      [
        { master: gun.data, remodel: 0, count: 4 },
        { master: turbine.data, remodel: 0, count: 1 },
      ],
      constrainSpeed(fireGoal, 10),
      () => true,
    );
    equal(engines(result.items), 0);
    equal(new Ship({ ship: base, items: result.items }).speed, 10);
  });

  it('低速艦の高速は、タービンと缶の2つにする', () => {
    const base = shipOf(1, 5);
    const gun = gear(1, 12);
    const turbine = gear(33);
    const boiler = gear(34);
    const result = optimizeLoadout(
      base,
      [
        { master: gun.data, remodel: 0, count: 4 },
        { master: turbine.data, remodel: 0, count: 1 },
        { master: boiler.data, remodel: 0, count: 3 },
      ],
      constrainSpeed(fireGoal, 10),
      () => true,
    );
    const equipped = new Ship({ ship: base, items: result.items });
    equal(equipped.speed >= 10, true);
    equal(engines(result.items), 2);
  });
});
