import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHIP_TYPE } from '../src/classes/const';
import { canEquipRocketBarrage, constrainRocketBarrage } from '../src/classes/fleet/aaGunEquip';
import { AutoEquipGoal, optimizeLoadout } from '../src/classes/fleet/autoEquip';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';

function shipOf(type: number, slots = 3): Ship {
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
    releaseExpand: false,
  });
}

function gear(id: number, type: number, fire = 0, antiAir = 0): Item {
  return new Item({
    master: new ItemMaster({
      id, type, name: String(id), fire, antiAir,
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

describe('噴進弾幕の自動搭載', () => {
  it('噴進弾幕は噴進砲改二を1つ載せて、残りは火力にする', () => {
    const gun = gear(1, 1, 20);
    const hunshin = gear(274, 21, 1, 8);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.CAV),
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: hunshin.data, remodel: 0, count: 2 },
      ],
      constrainRocketBarrage(fireGoal),
      () => true,
    );
    equal(idsOf(result.items).sort((a, b) => a - b).join(','), '1,1,274');
    const loaded = new Ship({
      ship: shipOf(SHIP_TYPE.CAV),
      items: result.items,
      exItem: result.exItem,
      luck: 40,
      antiAir: 10,
    });
    equal(loaded.hunshinRate > 0, true);
  });

  it('噴進弾幕の対象外は選べない', () => {
    const gun = gear(1, 1, 10);
    const hunshin = gear(274, 21, 1, 8);
    const masters = [gun.data, hunshin.data];
    const onlyGun = (_master: ItemMaster, _slot: number) => _master.id === 1;
    const any = () => true;
    equal(canEquipRocketBarrage(shipOf(SHIP_TYPE.DD), masters, any, false), false);
    equal(canEquipRocketBarrage(shipOf(SHIP_TYPE.CV), masters, any, false), true);
    equal(canEquipRocketBarrage(shipOf(SHIP_TYPE.CV), masters, onlyGun, false), false);
  });
});
