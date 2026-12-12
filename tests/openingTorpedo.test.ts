import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHIP_TYPE } from '../src/classes/const';
import { AutoEquipGoal, createNightBattleFirePowerGoal, optimizeLoadout } from '../src/classes/fleet/autoEquip';
import { constrainOpeningTorpedo, defaultOpeningTorpedo } from '../src/classes/fleet/openingTorpedoEquip';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';

function shipOf(type: number, level = 99, slots = 3): Ship {
  return new Ship({
    master: new ShipMaster({
      id: 10,
      album: 1,
      type,
      name: 'test',
      yomi: 'test',
      s_count: slots,
      slots: Array(slots).fill(0),
      final: 0,
      orig: 10,
      ver: 0,
      range: 1,
      type2: 99,
      hp: 30,
    } as MasterShip),
    level,
    releaseExpand: false,
  });
}

function gear(id: number, type: number, fire = 0, torpedo = 0): Item {
  return new Item({
    master: new ItemMaster({
      id, type, name: String(id), fire, torpedo,
    } as MasterItem),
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

describe('先制雷撃の自動搭載', () => {
  it('装備が必要な艦は先制雷撃をオンにし、Lv10以上の潜水艦種はオフにする', () => {
    equal(defaultOpeningTorpedo(shipOf(SHIP_TYPE.CL), true), true);
    equal(defaultOpeningTorpedo(shipOf(SHIP_TYPE.CL), false), false);
    equal(defaultOpeningTorpedo(shipOf(SHIP_TYPE.SS, 9), true), true);
    equal(defaultOpeningTorpedo(shipOf(SHIP_TYPE.SS, 10), true), false);
    equal(defaultOpeningTorpedo(shipOf(SHIP_TYPE.SSV, 99), true), false);
  });

  it('火力が低い特殊潜航艇は1つだけ載せて、残りは火力にする', () => {
    const gun = gear(1, 1, 10);
    const midget = gear(41, 22, 1);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.CL),
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: midget.data, remodel: 0, count: 2 },
      ],
      constrainOpeningTorpedo(fireGoal),
      () => true,
    );
    equal(idsOf(result.items).sort((a, b) => a - b).join(','), '1,1,41');
  });

  it('夜戦火力が伸びるなら特殊潜航艇を2つ載せる', () => {
    const ship = shipOf(SHIP_TYPE.CL);
    const gun = gear(1, 1, 10);
    const midget = gear(41, 22, 0, 20);
    const result = optimizeLoadout(
      ship,
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: midget.data, remodel: 0, count: 2 },
      ],
      constrainOpeningTorpedo(createNightBattleFirePowerGoal(ship)),
      () => true,
    );
    equal(idsOf(result.items).filter((id) => id === 41).length, 2);
    equal(idsOf(result.items).includes(1), true);
  });

  it('Lv10以上の潜水艦は、火力が低い特殊潜航艇を足さない', () => {
    const gun = gear(1, 1, 12);
    const midget = gear(41, 22, 4);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.SS, 10),
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: midget.data, remodel: 0, count: 1 },
      ],
      constrainOpeningTorpedo(fireGoal),
      () => true,
    );
    equal(idsOf(result.items).join(','), '1,1,1');
  });

  it('Lv10未満の潜水艦は特殊潜航艇を1つ載せる', () => {
    const gun = gear(1, 1, 12);
    const midget = gear(41, 22, 4);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.SS, 9),
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: midget.data, remodel: 0, count: 2 },
      ],
      constrainOpeningTorpedo(fireGoal),
      () => true,
    );
    equal(idsOf(result.items).sort((a, b) => a - b).join(','), '1,1,41');
  });
});
