import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHIP_TYPE } from '../src/classes/const';
import { AutoEquipGoal, optimizeLoadout } from '../src/classes/fleet/autoEquip';
import { canOpeningAsw, constrainOpeningAsw } from '../src/classes/fleet/openingAswEquip';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';

function shipOf(type: number, asw: number, slots = 3, extra: Partial<MasterShip> = {}): Ship {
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
      ...extra,
    } as MasterShip),
    asw,
    releaseExpand: false,
  });
}

function gear(id: number, type: number, fire = 0, asw = 0): Item {
  return new Item({
    master: new ItemMaster({
      id, type, name: String(id), fire, asw,
    } as MasterItem),
  });
}

const fireGoal: AutoEquipGoal = {
  id: 'fire',
  score: (ship) => ship.items.concat(ship.exItem).reduce((sum, item) => sum + item.data.fire, 0),
  isRelevant: (master) => master.fire > 0,
};

describe('先制対潜の自動搭載', () => {
  it('駆逐は対象で、戦艦と鈴谷型軽空母は対象外', () => {
    equal(canOpeningAsw(shipOf(SHIP_TYPE.DD, 80)), true);
    equal(canOpeningAsw(shipOf(SHIP_TYPE.BB, 0)), false);
    equal(canOpeningAsw(shipOf(SHIP_TYPE.CVL, 0, 3, { id: 508 })), false);
    equal(canOpeningAsw(shipOf(SHIP_TYPE.CL, 0, 3, { min_asw: 60 })), true);
  });

  it('表示対潜が足りる駆逐は、ソナー1つと残りを火力にする', () => {
    const gun = gear(1, 1, 20);
    const sonar = gear(46, 14, 0, 8);
    const depth = gear(226, 15, 6, 10);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.DD, 95),
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: sonar.data, remodel: 0, count: 2 },
        { master: depth.data, remodel: 0, count: 2 },
      ],
      constrainOpeningAsw(fireGoal),
      () => true,
    );
    const ids = result.items.map((item) => item.data.id).filter((id) => id > 0).sort((a, b) => a - b);
    equal(ids.join(','), '1,1,46');
    const equipped = new Ship({ ship: shipOf(SHIP_TYPE.DD, 95), items: result.items });
    equal(equipped.enabledTSBK, true);
  });

  it('1つで届くソナーがあるなら、爆雷を足して火力を稼がない', () => {
    const gun = gear(1, 1, 12);
    const weak = gear(46, 14, 0, 10);
    const strong = gear(47, 14, 0, 40);
    const depth = gear(226, 15, 9, 20);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.DD, 70),
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: weak.data, remodel: 0, count: 2 },
        { master: strong.data, remodel: 0, count: 1 },
        { master: depth.data, remodel: 0, count: 1 },
      ],
      constrainOpeningAsw(fireGoal),
      () => true,
    );
    const ids = result.items.map((item) => item.data.id).filter((id) => id > 0).sort((a, b) => a - b);
    equal(ids.join(','), '1,1,47');
  });

  it('ソナー1つでは届かないときは、届く最小数にして残りを火力にする', () => {
    const gun = gear(1, 1, 15);
    const sonar = gear(46, 14, 0, 10);
    const depth = gear(226, 15, 1, 25);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.DD, 80),
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: sonar.data, remodel: 0, count: 3 },
        { master: depth.data, remodel: 0, count: 1 },
      ],
      constrainOpeningAsw(fireGoal),
      () => true,
    );
    const ids = result.items.map((item) => item.data.id).filter((id) => id > 0).sort((a, b) => a - b);
    equal(ids.join(','), '1,46,226');
    const equipped = new Ship({ ship: shipOf(SHIP_TYPE.DD, 80), items: result.items });
    equal(equipped.enabledTSBK, true);
  });

  it('無条件で先制対潜できる艦は、対潜装備を足さない', () => {
    const gun = gear(1, 1, 10);
    const sonar = gear(46, 14, 30, 10);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.CL, 80, 2, { min_asw: 60 }),
      [
        { master: gun.data, remodel: 0, count: 2 },
        { master: sonar.data, remodel: 0, count: 2 },
      ],
      constrainOpeningAsw(fireGoal),
      () => true,
    );
    const ids = result.items.map((item) => item.data.id).filter((id) => id > 0);
    equal(ids.join(','), '1,1');
  });

  it('軽空母は対潜7未満の攻撃機しか無いとき、表示対潜100まで積む', () => {
    const gun = gear(1, 1, 20);
    const sonar = gear(46, 14, 0, 12);
    const attacker = gear(52, 8, 0, 6);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.CVL, 70, 4),
      [
        { master: gun.data, remodel: 0, count: 4 },
        { master: sonar.data, remodel: 0, count: 1 },
        { master: attacker.data, remodel: 0, count: 3 },
      ],
      constrainOpeningAsw(fireGoal),
      () => true,
    );
    const ids = result.items.map((item) => item.data.id);
    equal(ids.filter((id) => id === 52).length, 3);
    equal(ids.includes(46), true);
    const equipped = new Ship({ ship: shipOf(SHIP_TYPE.CVL, 70, 4), items: result.items });
    equal(equipped.enabledTSBK, true);
  });

  it('軽空母は対潜7以上の艦攻があると、表示対潜65で打ち切る', () => {
    const gun = gear(1, 1, 20);
    const attacker = gear(52, 8, 0, 15);
    const result = optimizeLoadout(
      shipOf(SHIP_TYPE.CVL, 40, 4),
      [
        { master: gun.data, remodel: 0, count: 4 },
        { master: attacker.data, remodel: 0, count: 4 },
      ],
      constrainOpeningAsw(fireGoal),
      () => true,
    );
    const ids = result.items.map((item) => item.data.id);
    equal(ids.filter((id) => id === 52).length, 2);
    equal(ids.filter((id) => id === 1).length, 2);
    const equipped = new Ship({ ship: shipOf(SHIP_TYPE.CVL, 40, 4), items: result.items });
    equal(equipped.enabledTSBK, true);
  });

  it('日向改二は水上爆撃機よりカ号を2機載せる', () => {
    const gun = gear(1, 1, 20);
    const seaplane = gear(500, 11, 5);
    const ka = gear(69, 25, 0, 1);
    const ship = shipOf(SHIP_TYPE.BBV, 0, 3, { id: 554 });
    const result = optimizeLoadout(
      ship,
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: seaplane.data, remodel: 0, count: 1 },
        { master: ka.data, remodel: 0, count: 2 },
      ],
      constrainOpeningAsw(fireGoal),
      () => true,
    );
    const ids = result.items.map((item) => item.data.id);
    equal(ids.filter((id) => id === 69).length, 2);
    equal(ids.includes(500), false);
    const equipped = new Ship({ ship, items: result.items });
    equal(equipped.enabledTSBK, true);
  });

  it('日向改二はS-51Jが1機あればカ号を足さない', () => {
    const gun = gear(1, 1, 20);
    const ka = gear(69, 25, 5, 1);
    const s51 = gear(326, 25, 0, 1);
    const ship = shipOf(SHIP_TYPE.BBV, 0, 3, { id: 554 });
    const result = optimizeLoadout(
      ship,
      [
        { master: gun.data, remodel: 0, count: 3 },
        { master: ka.data, remodel: 0, count: 2 },
        { master: s51.data, remodel: 0, count: 1 },
      ],
      constrainOpeningAsw(fireGoal),
      () => true,
    );
    const ids = result.items.map((item) => item.data.id);
    equal(ids.filter((id) => id === 326).length, 1);
    equal(ids.includes(69), false);
    const equipped = new Ship({ ship, items: result.items });
    equal(equipped.enabledTSBK, true);
  });
});
