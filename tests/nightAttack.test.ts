import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AutoEquipGoal, AutoEquipSupply, optimizeLoadout } from '../src/classes/fleet/autoEquip';
import { constrainNightAttack, listNightAttacks, nightAttackRequiredIds } from '../src/classes/fleet/nightAttackEquip';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';
import { SHIP_TYPE } from '../src/classes/const';

function hull(slotCount: number, type: number): Ship {
  return new Ship({
    master: new ShipMaster({
      id: 10,
      album: 1,
      type,
      name: 'test',
      yomi: 'test',
      s_count: slotCount,
      slots: Array(slotCount).fill(1),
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

describe('夜間特殊攻撃の自動搭載', () => {
  const gun = gear(1, 10, 1);
  const subGun = gear(4, 4, 4);
  const torpedo = gear(5, 0, 5);
  const lateTorpedo = gear(213, 0, 32);
  const radar = gear(12, 0, 12, { itype: 11, scout: 5 });
  const lookout = gear(129, 0, 39);

  it('スロットが足りない攻撃は候補に出さない', () => {
    const masters = [gun.data, subGun.data, torpedo.data];
    const ids = listNightAttacks(hull(2, SHIP_TYPE.BB), masters, () => true, false).map((choice) => choice.id);
    equal(ids.includes('砲雷CI'), true);
    equal(ids.includes('魚雷CI'), true);
    equal(ids.includes('連撃'), true);
    equal(ids.includes('主主主CI'), false);
    equal(ids.includes('主主副CI'), false);
    equal(ids.includes('主魚電CI'), false);
  });

  it('主砲3本と主主副は、載せられる艦だけに出す', () => {
    const masters = [gun.data, subGun.data, torpedo.data];
    const ids = listNightAttacks(hull(4, SHIP_TYPE.BB), masters, () => true, false).map((choice) => choice.id);
    equal(ids.includes('主主主CI'), true);
    equal(ids.includes('主主副CI'), true);
  });

  it('潜水艦の魚雷CIは後期魚雷だけでは選べない', () => {
    const onlyLate = listNightAttacks(hull(2, SHIP_TYPE.SS), [lateTorpedo.data], () => true, false).map((choice) => choice.id);
    equal(onlyLate.includes('潜魚雷CI'), true);
    equal(onlyLate.includes('魚雷CI'), false);

    const withSurface = listNightAttacks(
      hull(2, SHIP_TYPE.SS),
      [lateTorpedo.data, torpedo.data],
      () => true,
      false,
    ).map((choice) => choice.id);
    equal(withSurface.includes('魚雷CI'), true);
  });

  it('砲雷CIは主砲3本や魚雷2本より優先して、主砲と魚雷1本にする', () => {
    const result = optimizeLoadout(
      hull(3, SHIP_TYPE.BB),
      [supply(gun, 3), supply(torpedo, 3)],
      constrainNightAttack(fireSumGoal(), '砲雷CI'),
      () => true,
    );
    const guns = result.items.filter((value) => value.data.apiTypeId === 1).length;
    const torpedoes = result.items.filter((value) => value.data.apiTypeId === 5).length;
    equal(guns, 2);
    equal(torpedoes, 1);
  });

  it('連撃は主砲を3本に増やさず、魚雷も載せない', () => {
    const result = optimizeLoadout(
      hull(3, SHIP_TYPE.BB),
      [supply(gun, 3), supply(torpedo, 3)],
      constrainNightAttack(fireSumGoal(), '連撃'),
      () => true,
    );
    const guns = result.items.filter((value) => value.data.apiTypeId === 1).length;
    const torpedoes = result.items.filter((value) => value.data.apiTypeId === 5).length;
    equal(guns, 2);
    equal(torpedoes, 0);
  });

  it('魚雷CIは火力の高い主砲より魚雷2本を優先する', () => {
    const result = optimizeLoadout(
      hull(3, SHIP_TYPE.BB),
      [supply(gun, 3), supply(torpedo, 3)],
      constrainNightAttack(fireSumGoal(), '魚雷CI'),
      () => true,
    );
    const guns = result.items.filter((value) => value.data.apiTypeId === 1).length;
    const torpedoes = result.items.filter((value) => value.data.apiTypeId === 5).length;
    equal(guns, 1);
    equal(torpedoes, 2);
  });

  it('魚雷CIで雷装が違えば、雷装の高い魚雷を載せる', () => {
    const weak = gear(174, 0, 5, { torpedo: 5 });
    const strong = gear(286, 0, 5, { torpedo: 15 });
    const supplies: AutoEquipSupply[] = [supply(gun, 2), supply(strong, 2)];
    for (let id = 200; id < 220; id += 1) {
      supplies.push(supply(gear(id, 0, 5, { torpedo: 5 }), 1));
    }
    supplies.push(supply(weak, 2));
    const result = optimizeLoadout(
      hull(3, SHIP_TYPE.BB),
      supplies,
      constrainNightAttack(fireSumGoal(), '魚雷CI'),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.filter((id) => id === 286).length, 2);
    equal(ids.includes(174), false);
  });

  it('主砲の候補が多くても、魚雷CIの魚雷は残る', () => {
    const supplies: AutoEquipSupply[] = [supply(torpedo, 2)];
    for (let id = 100; id < 140; id += 1) {
      supplies.push(supply(gear(id, 20, 1), 1));
    }
    const result = optimizeLoadout(
      hull(3, SHIP_TYPE.BB),
      supplies,
      constrainNightAttack(fireSumGoal(), '魚雷CI'),
      () => true,
    );
    const torpedoes = result.items.filter((value) => value.data.apiTypeId === 5).length;
    equal(torpedoes, 2);
  });

  it('主魚電CIは火力の高い主砲よりD型改三を1つ載せる', () => {
    const dGun = gear(366, 3, 1);
    const result = optimizeLoadout(
      hull(3, SHIP_TYPE.DD),
      [supply(gun, 3), supply(dGun, 1), supply(torpedo, 1), supply(radar, 1)],
      constrainNightAttack(fireSumGoal(), '主魚電CI'),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.includes(366), true);
    equal(ids.includes(1), false);
    equal(ids.includes(5), true);
    equal(ids.includes(12), true);
  });

  it('魚見電CIは空いている枠にD型改三を載せる', () => {
    const dGun = gear(366, 3, 1);
    const result = optimizeLoadout(
      hull(4, SHIP_TYPE.DD),
      [supply(gun, 2), supply(dGun, 1), supply(torpedo, 1), supply(radar, 1), supply(lookout, 1)],
      constrainNightAttack(fireSumGoal(), '魚見電CI'),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.includes(366), true);
    equal(ids.includes(5), true);
    equal(ids.includes(12), true);
    equal(ids.includes(129), true);
  });

  it('枠が3つの魚見電CIはD型改三より発動を優先する', () => {
    const dGun = gear(366, 3, 1);
    const result = optimizeLoadout(
      hull(3, SHIP_TYPE.DD),
      [supply(gun, 2), supply(dGun, 1), supply(torpedo, 1), supply(radar, 1), supply(lookout, 1)],
      constrainNightAttack(fireSumGoal(), '魚見電CI'),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.includes(366), false);
    equal(ids.includes(5), true);
    equal(ids.includes(12), true);
    equal(ids.includes(129), true);
  });

  it('駆逐の魚見電CIは魚雷と水上電探と見張員を載せる', () => {
    const result = optimizeLoadout(
      hull(4, SHIP_TYPE.DD),
      [supply(gun, 4), supply(torpedo, 2), supply(radar, 1), supply(lookout, 1)],
      constrainNightAttack(fireSumGoal(), '魚見電CI'),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.includes(5), true);
    equal(ids.includes(12), true);
    equal(ids.includes(129), true);
  });

  it('主魚電CIは電探、魚見電CIは電探と見張員を外せなくする', () => {
    equal(nightAttackRequiredIds('主魚電CI').join(','), 'radar');
    equal(nightAttackRequiredIds('魚見電CI').join(','), 'radar,lookout');
    equal(nightAttackRequiredIds('魚水魚CI').length, 0);
    equal(nightAttackRequiredIds('魚雷CI').length, 0);
  });
});
