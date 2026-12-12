import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AutoEquipGoal, AutoEquipSupply, optimizeLoadout } from '../src/classes/fleet/autoEquip';
import { constrainDayAttack, dayAttackRequiredIds, listDayAttacks } from '../src/classes/fleet/dayAttackEquip';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';
import { SHIP_TYPE } from '../src/classes/const';

function hull(slotCount: number, type: number, capacities?: number[]): Ship {
  return new Ship({
    master: new ShipMaster({
      id: 10,
      album: 1,
      type,
      name: 'test',
      yomi: 'test',
      s_count: slotCount,
      slots: capacities ?? Array(slotCount).fill(1),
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

function gear(id: number, fire: number, type: number, extra: Partial<MasterItem> = {}): Item {
  return new Item({
    master: new ItemMaster({
      id, type, name: String(id), fire, ...extra,
    } as MasterItem),
  });
}

function supply(value: Item, count: number): AutoEquipSupply {
  return { master: value.data, remodel: value.remodel, count };
}

function fireSumGoal(): AutoEquipGoal {
  return {
    id: 'testFire',
    score: (ship) => ship.items.concat(ship.exItem).reduce((sum, equipped) => sum + equipped.data.fire, 0),
    isRelevant: (value) => value.fire > 0,
  };
}

describe('昼戦特殊攻撃の自動搭載', () => {
  const gun = gear(1, 10, 1);
  const subGun = gear(4, 4, 4);
  const seaplane = gear(10, 0, 10);
  const ap = gear(19, 0, 19);
  const radar = gear(12, 0, 12);
  const fighter = gear(6, 0, 6);
  const bomber = gear(7, 0, 7);
  const attacker = gear(8, 0, 8);
  const jetFighter = gear(60, 0, 6, { itype: 60 });
  const jetBomber = gear(61, 0, 7, { itype: 60 });

  it('搭載数のある枠が足りない弾着は出さない', () => {
    const masters = [gun.data, subGun.data, seaplane.data, ap.data, radar.data];
    const three = listDayAttacks(hull(3, SHIP_TYPE.BB), masters, () => true, false).map((choice) => choice.id);
    equal(three.includes('連撃'), true);
    equal(three.includes('主副CI'), true);
    equal(three.includes('主主CI'), false);
    equal(three.includes('主電CI'), false);

    const none = listDayAttacks(hull(4, SHIP_TYPE.BB, [0, 0, 0, 0]), masters, () => true, false);
    equal(none.length, 0);
  });

  it('空母カットインは艦攻と艦爆を載せられる艦だけに出す', () => {
    const masters = [fighter.data, bomber.data, attacker.data];
    const ids = listDayAttacks(hull(3, SHIP_TYPE.CV), masters, () => true, false).map((choice) => choice.id);
    equal(ids.includes('FBA'), true);
    equal(ids.includes('BBA'), true);
    equal(ids.includes('BA'), true);
    equal(ids.includes('連撃'), false);
  });

  it('主主CIは徹甲弾と水上機を、火力の高い主砲より優先する', () => {
    const result = optimizeLoadout(
      hull(4, SHIP_TYPE.BB),
      [supply(gun, 4), supply(seaplane, 1), supply(ap, 1)],
      constrainDayAttack(fireSumGoal(), '主主CI'),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.filter((id) => id === 1).length, 2);
    equal(ids.includes(10), true);
    equal(ids.includes(19), true);
  });

  it('連撃は徹甲弾を載せず、水上機と主砲2本にする', () => {
    const result = optimizeLoadout(
      hull(3, SHIP_TYPE.BB),
      [supply(gun, 3), supply(seaplane, 1), supply(ap, 1)],
      constrainDayAttack(fireSumGoal(), '連撃'),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.filter((id) => id === 1).length, 2);
    equal(ids.includes(10), true);
    equal(ids.includes(19), false);
  });

  it('主砲の候補が多くても、主主CIの水上機と徹甲弾は残る', () => {
    const supplies: AutoEquipSupply[] = [supply(seaplane, 1), supply(ap, 1)];
    for (let id = 100; id < 120; id += 1) {
      supplies.push(supply(gear(id, 20, 1), 1));
    }
    const result = optimizeLoadout(
      hull(4, SHIP_TYPE.BB),
      supplies,
      constrainDayAttack(fireSumGoal(), '主主CI'),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.includes(10), true);
    equal(ids.includes(19), true);
  });

  it('主主CIと主徹CIは徹甲弾、主電CIは電探、FBAは艦戦を外せなくする', () => {
    equal(dayAttackRequiredIds('主主CI').join(','), 'apShell');
    equal(dayAttackRequiredIds('主徹CI').join(','), 'apShell');
    equal(dayAttackRequiredIds('主電CI').join(','), 'radar');
    equal(dayAttackRequiredIds('FBA').join(','), 'fighter');
    equal(dayAttackRequiredIds('連撃').length, 0);
    equal(dayAttackRequiredIds('主副CI').length, 0);
  });

  it('噴式攻撃機が2つあれば jFjBjB を出せる', () => {
    const ids = listDayAttacks(
      hull(3, SHIP_TYPE.CV),
      [jetFighter.data, jetBomber.data],
      () => true,
      false,
    ).map((choice) => choice.id);
    equal(ids.includes('jFjBjB'), true);
    equal(ids.includes('jFjB'), true);
  });
});
