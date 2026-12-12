import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const, { SHIP_TYPE } from '../src/classes/const';
import {
  assignKeptProficiency,
  AUTO_EQUIP_REQUIREMENTS,
  AutoEquipGoal,
  AutoEquipSupply,
  buildAutoEquipSupplies,
  collectDayBattlePins,
  constrainGoal,
  canEquipTransport,
  createBomberGoal,
  createDayBattleFirePowerGoal,
  createNightBattleFirePowerGoal,
  createTransportGoal,
  createTorpedoGoal,
  goalsForShip,
  optimizeLoadout,
} from '../src/classes/fleet/autoEquip';
import { getLookoutCorrection, LOOKOUT_ID, SKILLED_LOOKOUT_ID } from '../src/classes/specialAttack';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';

function master(slotCount: number, type: SHIP_TYPE = SHIP_TYPE.DD): ShipMaster {
  return new ShipMaster({
    id: 10,
    album: 1,
    type,
    name: 'test',
    yomi: 'test',
    s_count: slotCount,
    slots: Array(slotCount).fill(0),
    final: 0,
    orig: 10,
    ver: 0,
    range: 1,
    type2: 99,
    hp: 30,
  } as MasterShip);
}

function item(id: number, fire: number, type = 1, remodel = 0, level = 0): Item {
  return new Item({
    master: new ItemMaster({
      id, type, name: String(id), fire,
    } as MasterItem),
    remodel,
    level,
  });
}

function supply(value: Item, count: number): AutoEquipSupply {
  return { master: value.data, remodel: value.remodel, count };
}

function shipWith(slotCount: number, items: Item[] = [], type: SHIP_TYPE = SHIP_TYPE.DD): Ship {
  return new Ship({
    master: master(slotCount, type),
    items,
    releaseExpand: false,
  });
}

function fireSumGoal(): AutoEquipGoal {
  return {
    id: 'testFire',
    score: (ship) => ship.items.concat(ship.exItem).reduce((sum, equipped) => sum + equipped.data.fire, 0),
    isRelevant: (value) => value.fire > 0,
  };
}

describe('自動搭載', () => {
  it('個数1の装備は2枠に載らない', () => {
    const strong = item(1, 10);
    const weak = item(2, 4, 2);
    const ship = shipWith(2);
    const result = optimizeLoadout(
      ship,
      [supply(strong, 1), supply(weak, 5)],
      fireSumGoal(),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id).sort((a, b) => a - b);
    equal(result.improved, true);
    equal(ids.join(','), '1,2');
  });

  it('禁止スロットには別の装備を載せる', () => {
    const gun = item(1, 10, 1);
    const radar = item(12, 3, 12);
    const ship = shipWith(3);
    const result = optimizeLoadout(
      ship,
      [supply(gun, 5), supply(radar, 5)],
      fireSumGoal(),
      (value, slot) => !(slot === 2 && value.apiTypeId === 1),
    );
    equal(result.items[2].data.id, 12);
    equal(result.items[0].data.apiTypeId, 1);
    equal(result.items[1].data.apiTypeId, 1);
  });

  it('単体では負けても組で大きく上がる装備を選ぶ', () => {
    const gun = item(1, 10, 1);
    const partA = item(10, 1, 1);
    const partB = item(20, 1, 2);
    const ship = shipWith(4);
    const goal: AutoEquipGoal = {
      id: 'testPair',
      score: (value) => {
        const equipped = value.items.concat(value.exItem).filter((equippedItem) => equippedItem.data.id > 0);
        const fire = equipped.reduce((sum, equippedItem) => sum + equippedItem.data.fire, 0);
        const ids = equipped.map((equippedItem) => equippedItem.data.id);
        return fire + (ids.includes(10) && ids.includes(20) ? 1000 : 0);
      },
      isRelevant: (value) => value.fire > 0,
    };
    const result = optimizeLoadout(
      ship,
      [supply(gun, 4), supply(partA, 1), supply(partB, 1)],
      goal,
      () => true,
    );
    const ids = result.items.map((value) => value.data.id).sort((a, b) => a - b);
    equal(ids.join(','), '1,1,10,20');
  });

  it('現装備より悪い解は捨てる', () => {
    const strong = item(50, 50);
    const weak = item(1, 1);
    const ship = shipWith(2, [strong, new Item()]);
    const result = optimizeLoadout(
      ship,
      [supply(strong, 1), supply(weak, 5)],
      fireSumGoal(),
      (value) => value.id !== 50,
    );
    equal(result.improved, false);
    equal(result.items[0].data.id, 50);
    equal(result.items[1].data.id, 0);
  });

  it('開放済みの補強増設にも載せ、未開放の枠は残す', () => {
    const gun = item(3, 6);
    const opened = new Ship({ master: master(1), releaseExpand: true });
    const openedResult = optimizeLoadout(opened, [supply(gun, 2)], fireSumGoal(), () => true);
    equal(openedResult.items[0].data.id, 3);
    equal(openedResult.exItem.data.id, 3);

    const ex = item(7, 1, 4);
    const closed = new Ship({
      master: master(1), exItem: ex, releaseExpand: false,
    });
    const closedResult = optimizeLoadout(closed, [supply(gun, 1), supply(ex, 1)], fireSumGoal(), () => true);
    equal(closedResult.items[0].data.id, 3);
    equal(closedResult.exItem.data.id, 7);
  });

  it('砲戦火力では改修が高い方を選ぶ', () => {
    const base = item(91010, 10, 1, 0);
    const maxed = item(91010, 10, 1, 10);
    const ship = shipWith(1);
    const result = optimizeLoadout(
      ship,
      [supply(base, 1), supply(maxed, 1)],
      createDayBattleFirePowerGoal(ship),
      () => true,
    );
    equal(result.improved, true);
    equal(result.items[0].data.id, 91010);
    equal(result.items[0].remodel, 10);
  });

  it('反映OFFでも搭載中の改修を残して、不足装備を足す', () => {
    const plain = item(1, 10, 1, 0);
    const seaplane = item(25, 0, 10, 0);
    const ship = shipWith(2, [item(1, 10, 1, 10), item(1, 10, 1, 10)]);
    const goal = constrainGoal(createDayBattleFirePowerGoal(ship), [{ types: [10], iconTypes: [] }]);
    const result = optimizeLoadout(
      ship,
      [supply(plain, Number.POSITIVE_INFINITY), supply(seaplane, 1)],
      goal,
      () => true,
    );
    const gun = result.items.find((value) => value.data.id === 1);
    equal(result.improved, true);
    equal(result.items.some((value) => value.data.id === 25), true);
    equal(gun?.remodel, 10);
  });

  it('搭載中の改修は、載っている数までしか使わない', () => {
    const ship = shipWith(2, [item(1, 10, 1, 10), new Item()]);
    const result = optimizeLoadout(
      ship,
      [supply(item(1, 10, 1, 0), Number.POSITIVE_INFINITY)],
      createDayBattleFirePowerGoal(ship),
      () => true,
    );
    equal(result.items.filter((value) => value.remodel === 10).length, 1);
    equal(result.items.filter((value) => value.data.id === 1 && value.remodel === 0).length, 1);
  });

  it('在庫にある改修の残数は、搭載中の数で増やさない', () => {
    const ship = shipWith(2, [item(1, 12, 1, 10), new Item()]);
    const result = optimizeLoadout(
      ship,
      [supply(item(1, 12, 1, 10), 1), supply(item(2, 11, 1, 0), 1)],
      createDayBattleFirePowerGoal(ship),
      () => true,
    );
    equal(result.items.filter((value) => value.remodel === 10).length, 1);
    equal(result.items.some((value) => value.data.id === 2), true);
  });

  it('未開放の増設に載っている改修は、通常枠へ複製しない', () => {
    const ship = new Ship({
      master: master(1),
      items: [new Item()],
      exItem: item(1, 10, 1, 10),
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(item(1, 10, 1, 0), 1)],
      createDayBattleFirePowerGoal(ship),
      () => true,
    );
    equal(result.items[0].remodel, 0);
    equal(result.exItem.data.id, 1);
    equal(result.exItem.remodel, 10);
  });

  it('同じ枠に残った艦載機は熟練度を保ち、移った機体はそれを引きつぐ', () => {
    const before = [item(20, 0, 7, 0, 120), item(21, 0, 6, 0, 7), new Item()];
    const after = [item(21, 0, 6), item(99, 0, 7), item(20, 0, 7)];
    const kept = assignKeptProficiency(before, after);
    equal(kept[0], 7);
    equal(kept[1], undefined);
    equal(kept[2], 120);
  });

  it('同じ装備が枠に残るとき、それぞれの熟練度を混ぜない', () => {
    const before = [item(20, 0, 7, 0, 120), item(20, 0, 7, 0, 7)];
    const after = [item(20, 0, 7), item(20, 0, 7)];
    const kept = assignKeptProficiency(before, after);
    equal(kept.join(','), '120,7');
  });

  it('改修が違う装備には、元の熟練度を付けない', () => {
    const before = [item(20, 0, 7, 10, 120)];
    const after = [item(20, 0, 7, 0, 0)];
    equal(assignKeptProficiency(before, after)[0], undefined);
  });

  it('熟練度を指定した載せ替えは初期熟練度で上書きしない', () => {
    const plane = item(20, 0, 7, 0, 120);
    const ship = shipWith(1, [plane]);
    const fresh = item(20, 0, 7);
    const kept = ship.putItem(fresh, 0, [{ id: 7, level: 0 }], 120);
    const reset = ship.putItem(fresh, 0, [{ id: 7, level: 0 }]);
    equal(kept.items[0].level, 120);
    equal(reset.items[0].level, 0);

    const expanded = new Ship({
      master: master(1),
      exItem: item(21, 0, 6, 0, 15),
      releaseExpand: true,
    });
    const moved = expanded.putItem(fresh, Const.EXPAND_SLOT_INDEX, [{ id: 7, level: 100 }], 120);
    equal(moved.exItem.level, 120);
    equal(moved.exItem.data.id, 20);
  });

  it('夜戦火力では雷装の高い魚雷を、砲戦火力より優先する', () => {
    const gun = item(1, 8, 1);
    const torpedo = new Item({
      master: new ItemMaster({
        id: 5, type: 5, name: 'torpedo', torpedo: 16,
      } as MasterItem),
    });
    const plain = item(9, 0, 99);
    const ship = shipWith(1);
    const night = createNightBattleFirePowerGoal(ship);
    equal(night.id, 'nightBattleFirePower');
    equal(night.score(ship), ship.nightBattleFirePower);
    equal(night.isRelevant(torpedo.data, 0, ship), true);
    equal(night.isRelevant(plain.data, 0, ship), false);
    const result = optimizeLoadout(
      ship,
      [supply(gun, 1), supply(torpedo, 1)],
      night,
      () => true,
    );
    equal(result.items[0].data.id, 5);

    const day = optimizeLoadout(
      ship,
      [supply(gun, 1), supply(torpedo, 1)],
      createDayBattleFirePowerGoal(ship),
      () => true,
    );
    equal(day.items[0].data.id, 1);
  });

  it('夜戦火力では魚雷の改修が高い方を選ぶ', () => {
    const base = new Item({
      master: new ItemMaster({
        id: 5, type: 5, name: 'torpedo', torpedo: 12,
      } as MasterItem),
    });
    const maxed = new Item({
      master: new ItemMaster({
        id: 5, type: 5, name: 'torpedo', torpedo: 12,
      } as MasterItem),
      remodel: 10,
    });
    const result = optimizeLoadout(
      shipWith(1),
      [supply(base, 1), supply(maxed, 1)],
      createNightBattleFirePowerGoal(shipWith(1)),
      () => true,
    );
    equal(result.items[0].remodel, 10);
  });

  it('空母の雷装は雷装の高い方を、爆装は爆装の高い方を載せる', () => {
    const highTorpedo = new Item({
      master: new ItemMaster({
        id: 8, type: 8, name: 'torpedo bomber', torpedo: 12, bomber: 2,
      } as MasterItem),
    });
    const highBomber = new Item({
      master: new ItemMaster({
        id: 7, type: 7, name: 'dive bomber', torpedo: 3, bomber: 11,
      } as MasterItem),
    });
    const ship = new Ship({
      master: master(1, SHIP_TYPE.CV),
      releaseExpand: false,
    });
    const torpedoResult = optimizeLoadout(
      ship,
      [supply(highTorpedo, 1), supply(highBomber, 1)],
      createTorpedoGoal(ship),
      () => true,
    );
    const bomberResult = optimizeLoadout(
      ship,
      [supply(highTorpedo, 1), supply(highBomber, 1)],
      createBomberGoal(ship),
      () => true,
    );
    equal(torpedoResult.items[0].data.id, 8);
    equal(bomberResult.items[0].data.id, 7);
  });

  it('TPは大発をドラム缶と戦闘糧食より優先し、戦闘糧食だけでは増えない', () => {
    const daihatsu = item(68, 0, 24);
    const drum = item(75, 0, 30);
    const ration = item(145, 0, 43);
    const ship = new Ship({
      master: master(1, SHIP_TYPE.DD),
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(daihatsu, 1), supply(drum, 1), supply(ration, 1)],
      createTransportGoal(ship),
      () => true,
    );
    const withRation = new Ship({
      master: master(1, SHIP_TYPE.DD),
      items: [ration],
      releaseExpand: false,
    });
    equal(result.items[0].data.id, 68);
    equal(createTransportGoal(ship).score(withRation), createTransportGoal(ship).score(ship));
  });

  it('戦闘糧食しか載せられない艦にはTPを出さない', () => {
    const ration = new ItemMaster({ id: 145, type: 43, name: 'ration' } as MasterItem);
    const daihatsu = new ItemMaster({ id: 68, type: 24, name: 'daihatsu' } as MasterItem);
    const ship = shipWith(1);
    const onlyRation = goalsForShip(ship, [ration], () => true, false).map((goal) => goal.id);
    const allowed = goalsForShip(
      ship,
      [ration, daihatsu],
      (master) => master.apiTypeId === 24,
      false,
    ).map((goal) => goal.id);
    equal(onlyRation.includes('tp'), false);
    equal(allowed.includes('tp'), true);
    equal(canEquipTransport(ship, [ration], () => true, false), false);
  });

  it('砲戦火力の目的関数は baseDayBattleFirePower', () => {
    const ship = shipWith(1, [item(3, 8)]);
    const goal = createDayBattleFirePowerGoal(ship);
    equal(goal.id, 'dayBattleFirePower');
    equal(goal.score(ship), ship.baseDayBattleFirePower);
    equal(goal.isRelevant(item(3, 8).data, 0, ship), true);
    equal(goal.isRelevant(item(90001, 0, 999).data, 0, ship), false);
  });

  it('所持残数から使用中を引き、反映OFFは改修0で無制限', () => {
    const gun = item(5, 2).data;
    const counted = buildAutoEquipSupplies(
      [gun],
      true,
      [{ id: 5, num: [1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0] }],
      [{ id: 5, remodel: 2 }],
    );
    equal(counted.find((row) => row.remodel === 0)?.count, 1);
    equal(counted.find((row) => row.remodel === 2)?.count, 1);
    equal(counted.length, 2);

    const enemy = item(1600, 99).data;
    const unlimited = buildAutoEquipSupplies([gun, enemy], false, [], [{ id: 5, remodel: 0 }]);
    equal(unlimited.length, 1);
    equal(unlimited[0].master.id, 5);
    equal(unlimited[0].remodel, 0);
    equal(unlimited[0].count, Number.POSITIVE_INFINITY);

    const stockWithoutEnemy = buildAutoEquipSupplies(
      [gun, enemy],
      true,
      [
        { id: 5, num: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        { id: 1600, num: [3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      ],
      [],
    );
    equal(stockWithoutEnemy.length, 1);
    equal(stockWithoutEnemy[0].master.id, 5);
  });

  it('種別の上位から漏れても、その枠にだけ載る装備は入れる', () => {
    const supplies: AutoEquipSupply[] = [];
    for (let id = 1; id <= 9; id += 1) {
      supplies.push(supply(item(id, 20, 4), 1));
    }
    supplies.push(supply(item(134, 8, 4), 1));
    const result = optimizeLoadout(
      shipWith(2),
      supplies,
      fireSumGoal(),
      (master, slot) => slot !== 1 || master.id === 134,
    );
    equal(result.items[0].data.fire, 20);
    equal(result.items[1].data.id, 134);
  });

  it('ボーナス装備で候補が埋まっても、制限スロットの副砲を載せる', () => {
    const ship = new Ship({
      master: new ShipMaster({
        id: 1071,
        type: 4,
        type2: 4,
        name: '北上改三',
        yomi: 'きたかみ',
        s_count: 4,
        slots: [1, 1, 0, 0],
        orig: 25,
        fire: 68,
        torpedo: 128,
      } as MasterShip),
      level: 99,
      releaseExpand: false,
    });
    const supplies: AutoEquipSupply[] = [supply(item(134, 8, 4, 10), 1)];
    const pins = collectDayBattlePins(ship);
    pins.ids.forEach((id) => {
      if (id === 134) {
        return;
      }
      for (let remodel = 0; remodel <= 10; remodel += 1) {
        supplies.push(supply(item(id, 1, 2, remodel), 1));
      }
    });
    const result = optimizeLoadout(
      ship,
      supplies,
      createDayBattleFirePowerGoal(ship),
      (master, slot) => (master.apiTypeId === 4) || (master.apiTypeId === 2 && slot < 2),
    );
    const ids = result.items.map((value) => value.data.id);
    equal(ids.includes(134), true);
  });

  it('指定した種別は火力が低くても1つ載せる', () => {
    const gun = item(1, 10, 1);
    const sub = item(22, 0, 22);
    const result = optimizeLoadout(
      shipWith(2),
      [supply(gun, 2), supply(sub, 1)],
      constrainGoal(fireSumGoal(), [[22]]),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id).sort((a, b) => a - b);
    equal(ids.join(','), '1,22');
  });

  it('指定した艦載機は搭載数の多いスロットに載せる', () => {
    const gun = item(1, 10, 1);
    const recon = item(10, 0, 10);
    const ship = new Ship({
      master: master(3),
      slots: [1, 1, 12],
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(gun, 3), supply(recon, 1)],
      constrainGoal(fireSumGoal(), [[10]]),
      () => true,
    );
    equal(result.items[2].data.id, 10);
    equal(result.items.filter((value) => value.data.apiTypeId === 1).length, 2);
  });

  it('指定した艦戦は搭載数の少ないスロットに載せる', () => {
    const gun = item(1, 10, 1);
    const fighter = item(6, 0, 6);
    const ship = new Ship({
      master: master(2, SHIP_TYPE.CV),
      slots: [40, 4],
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(gun, 2), supply(fighter, 1)],
      constrainGoal(fireSumGoal(), [[6]]),
      () => true,
    );
    equal(result.items[1].data.id, 6);
    equal(result.items[0].data.apiTypeId, 1);
    equal(AUTO_EQUIP_REQUIREMENTS.some((row) => row.id === 'fighter' && row.types.join(',') === '6,56'), true);
  });

  it('艦載機を載せられない大スロットは避け、次に大きい枠へ載せる', () => {
    const gun = item(1, 10, 1);
    const recon = item(10, 0, 10);
    const ship = new Ship({
      master: master(3),
      slots: [12, 4, 1],
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(gun, 3), supply(recon, 1)],
      constrainGoal(fireSumGoal(), [[10]]),
      (value, slot) => !(value.apiTypeId === 10 && slot === 0),
    );
    equal(result.items[1].data.id, 10);
  });

  it('艦載機の指定は、後ろの枠より搭載数を優先する', () => {
    const gun = item(1, 10, 1);
    const recon = item(10, 0, 10);
    const ship = new Ship({
      master: master(3),
      slots: [12, 1, 1],
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(gun, 3), supply(recon, 1)],
      constrainGoal(fireSumGoal(), [[10]]),
      () => true,
    );
    equal(result.items[0].data.id, 10);
  });

  it('指定装備は載せられるいちばん後ろのスロットに置く', () => {
    const gun = item(1, 10, 1);
    const radar = item(12, 0, 12);
    const ship = new Ship({
      master: master(5),
      slots: [12, 1, 1, 0, 0],
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(gun, 5), supply(radar, 1)],
      constrainGoal(fireSumGoal(), [[12]]),
      (value, slot) => value.apiTypeId !== 1 || slot < 3,
    );
    equal(result.items[4].data.id, 12);
    equal(result.items[0].data.apiTypeId, 1);
  });

  it('後ろの枠に載せられない指定は、その手前の枠に置く', () => {
    const gun = item(1, 10, 1);
    const radar = item(12, 0, 12);
    const ship = new Ship({
      master: master(4),
      slots: [1, 1, 1, 1],
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(gun, 4), supply(radar, 1)],
      constrainGoal(fireSumGoal(), [[12]]),
      (value, slot) => !(value.apiTypeId === 12 && slot === 3),
    );
    equal(result.items[2].data.id, 12);
  });

  it('指定が複数なら、後ろの枠から埋める', () => {
    const gun = item(1, 10, 1);
    const radar = item(12, 0, 12);
    const sonar = item(14, 0, 14);
    const ship = new Ship({
      master: master(5),
      slots: [1, 1, 1, 0, 0],
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(gun, 5), supply(radar, 1), supply(sonar, 1)],
      constrainGoal(fireSumGoal(), [[12], [14]]),
      (value, slot) => value.apiTypeId !== 1 || slot < 3,
    );
    const rear = [result.items[3].data.apiTypeId, result.items[4].data.apiTypeId].sort((a, b) => a - b);
    equal(rear.join(','), '12,14');
    equal(result.items[0].data.apiTypeId, 1);
  });

  it('砲戦火力が同じなら、雷装の高い魚雷と改修の高い方を載せる', () => {
    const weak = new Item({
      master: new ItemMaster({
        id: 1, type: 5, name: 'weak', torpedo: 5,
      } as MasterItem),
    });
    const strong = new Item({
      master: new ItemMaster({
        id: 2, type: 5, name: 'strong', torpedo: 16,
      } as MasterItem),
      remodel: 10,
    });
    const flat: AutoEquipGoal = {
      id: 'flat',
      score: () => 0,
      isRelevant: () => true,
    };
    const result = optimizeLoadout(shipWith(1), [supply(weak, 1), supply(strong, 1)], flat, () => true);
    equal(result.items[0].data.id, 2);
    equal(result.items[0].remodel, 10);
  });

  it('砲戦火力が同じなら、偵察機は命中の高い方を載せる', () => {
    const scout = new Item({
      master: new ItemMaster({
        id: 10, type: 10, name: 'scout', accuracy: 1, scout: 12,
      } as MasterItem),
    });
    const accurate = new Item({
      master: new ItemMaster({
        id: 11, type: 10, name: 'accurate', accuracy: 3, scout: 4,
      } as MasterItem),
    });
    const flat: AutoEquipGoal = {
      id: 'flat',
      score: () => 0,
      isRelevant: () => true,
    };
    const result = optimizeLoadout(shipWith(1), [supply(scout, 1), supply(accurate, 1)], flat, () => true);
    equal(result.items[0].data.id, 11);
  });

  it('砲戦火力では雷装が高くても主砲を優先する', () => {
    const gun = item(1, 8, 1);
    const torpedo = new Item({
      master: new ItemMaster({
        id: 5, type: 5, name: 'torpedo', torpedo: 30,
      } as MasterItem),
    });
    const result = optimizeLoadout(
      shipWith(1),
      [supply(gun, 1), supply(torpedo, 1)],
      createDayBattleFirePowerGoal(shipWith(1)),
      () => true,
    );
    equal(result.items[0].data.id, 1);
  });

  it('見張員補正は駆逐・軽巡級なら水雷見張員、それ以外は熟練見張員が高い', () => {
    equal(getLookoutCorrection(SHIP_TYPE.DD, [SKILLED_LOOKOUT_ID]), 7);
    equal(getLookoutCorrection(SHIP_TYPE.CL, [SKILLED_LOOKOUT_ID]), 7);
    equal(getLookoutCorrection(SHIP_TYPE.CLT, [SKILLED_LOOKOUT_ID]), 7);
    equal(getLookoutCorrection(SHIP_TYPE.CT, [SKILLED_LOOKOUT_ID]), 7);
    equal(getLookoutCorrection(SHIP_TYPE.DD, [LOOKOUT_ID]), 5);
    equal(getLookoutCorrection(SHIP_TYPE.CA, [SKILLED_LOOKOUT_ID]), 0);
    equal(getLookoutCorrection(SHIP_TYPE.CA, [LOOKOUT_ID]), 5);
    equal(getLookoutCorrection(SHIP_TYPE.DD, [LOOKOUT_ID, SKILLED_LOOKOUT_ID]), 12);
    equal(AUTO_EQUIP_REQUIREMENTS.some((row) => row.id === 'lookout' && row.types[0] === 39), true);
  });

  it('同点なら駆逐は水雷見張員、重巡は熟練見張員を載せる', () => {
    const normal = new Item({
      master: new ItemMaster({
        id: LOOKOUT_ID, type: 39, name: 'lookout',
      } as MasterItem),
    });
    const skilled = new Item({
      master: new ItemMaster({
        id: SKILLED_LOOKOUT_ID, type: 39, name: 'skilled',
      } as MasterItem),
    });
    const flat: AutoEquipGoal = {
      id: 'flat',
      score: () => 0,
      isRelevant: () => true,
    };
    const supplies = [supply(normal, 1), supply(skilled, 1)];
    const dd = optimizeLoadout(shipWith(1), supplies, flat, () => true);
    const ca = optimizeLoadout(shipWith(1, [], SHIP_TYPE.CA), supplies, flat, () => true);
    equal(dd.items[0].data.id, SKILLED_LOOKOUT_ID);
    equal(ca.items[0].data.id, LOOKOUT_ID);
  });

  it('指定が複数なら、それぞれ1つずつ載せる', () => {
    const gun = item(1, 10, 1);
    const recon = item(10, 0, 10);
    const radar = item(12, 0, 12);
    const result = optimizeLoadout(
      shipWith(3),
      [supply(gun, 3), supply(recon, 1), supply(radar, 1)],
      constrainGoal(fireSumGoal(), [[10], [12]]),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id).sort((a, b) => a - b);
    equal(ids.join(','), '1,10,12');
  });

  it('夜間偵察機は通常の水偵では埋まらず、搭載数の多い枠に載る', () => {
    const gun = item(1, 10, 1);
    const recon = new Item({
      master: new ItemMaster({
        id: 25, type: 10, itype: 10, name: 'recon',
      } as MasterItem),
    });
    const night = new Item({
      master: new ItemMaster({
        id: 102, type: 10, itype: 50, name: 'night',
      } as MasterItem),
    });
    const ship = new Ship({
      master: master(3),
      slots: [1, 1, 12],
      releaseExpand: false,
    });
    const result = optimizeLoadout(
      ship,
      [supply(gun, 3), supply(recon, 1), supply(night, 1)],
      constrainGoal(fireSumGoal(), [{ types: [], iconTypes: [50] }]),
      () => true,
    );
    equal(result.items[2].data.id, 102);
    equal(result.items.filter((value) => value.data.id === 25).length, 0);
  });

  it('探照灯は大型でも埋まり、照明弾は別に1つ載る', () => {
    const gun = item(1, 10, 1);
    const large = item(42, 0, 42);
    const star = item(33, 0, 33);
    const result = optimizeLoadout(
      shipWith(3),
      [supply(gun, 3), supply(large, 1), supply(star, 1)],
      constrainGoal(fireSumGoal(), [{ types: [29, 42], iconTypes: [] }, { types: [33], iconTypes: [] }]),
      () => true,
    );
    const ids = result.items.map((value) => value.data.id).sort((a, b) => a - b);
    equal(ids.join(','), '1,33,42');
    equal(AUTO_EQUIP_REQUIREMENTS.some((row) => row.id === 'nightRecon' && row.iconFile === 'icon50'), true);
    equal(AUTO_EQUIP_REQUIREMENTS.some((row) => row.id === 'searchlight' && row.types.join(',') === '29,42'), true);
    equal(AUTO_EQUIP_REQUIREMENTS.some((row) => row.id === 'starShell' && row.types[0] === 33), true);
    equal(AUTO_EQUIP_REQUIREMENTS.some((row) => row.id === 'damageControl' && row.types[0] === 23 && row.iconId === 23), true);
  });

  it('爆雷と爆雷投射機は別々に1つずつ載り、ソナーの後ろに並ぶ', () => {
    equal(AUTO_EQUIP_REQUIREMENTS.map((row) => row.id).join(','), [
      'fighter', 'recon', 'nightRecon', 'seaplaneBomber', 'seaplaneFighter',
      'radar', 'sonar', 'depthCharge', 'depthChargeLauncher',
      'type3Shell', 'apShell', 'damageControl', 'landing',
      'searchlight', 'starShell', 'lookout',
    ].join(','));
    const charge = new Item({
      master: new ItemMaster({ id: 226, type: 15, name: 'charge' } as MasterItem),
    });
    const launcher = new Item({
      master: new ItemMaster({
        id: 44, type: 15, itype: 17, name: 'launcher',
      } as MasterItem),
    });
    equal(charge.data.iconTypeId, 1700);
    equal(launcher.data.iconTypeId, 17);
    const gun = item(1, 10, 1);
    const onlyCharge = optimizeLoadout(
      shipWith(3),
      [supply(gun, 3), supply(charge, 1), supply(launcher, 1)],
      constrainGoal(fireSumGoal(), [{ types: [], iconTypes: [1700] }]),
      () => true,
    );
    equal(onlyCharge.items.filter((value) => value.data.id === 226).length, 1);
    equal(onlyCharge.items.some((value) => value.data.id === 44), false);
    const both = optimizeLoadout(
      shipWith(3),
      [supply(gun, 3), supply(charge, 1), supply(launcher, 1)],
      constrainGoal(fireSumGoal(), [{ types: [], iconTypes: [1700] }, { types: [], iconTypes: [17] }]),
      () => true,
    );
    const bothIds = both.items.map((value) => value.data.id);
    equal(bothIds.includes(226), true);
    equal(bothIds.includes(44), true);
    equal(bothIds.filter((id) => id === 1).length, 1);
  });

  it('ダメコンは火力が低くても1つ、いちばん後ろの枠に載せる', () => {
    const gun = item(1, 10, 1);
    const damecon = item(42, 0, 23);
    const result = optimizeLoadout(
      shipWith(3),
      [supply(gun, 3), supply(damecon, 1)],
      constrainGoal(fireSumGoal(), [[23]]),
      () => true,
    );
    equal(result.items[2].data.id, 42);
    equal(result.items.filter((value) => value.data.apiTypeId === 1).length, 2);
  });

  it('水上爆撃機は射撃回避、爆装、対空、砲戦火力の順で選ぶ', () => {
    const highFire = new Item({
      master: new ItemMaster({
        id: 11, type: 11, name: 'fire', fire: 12, bomber: 4, antiAir: 8, avoid: 0,
      } as MasterItem),
    });
    const highAvoid = new Item({
      master: new ItemMaster({
        id: 12, type: 11, name: 'avoid', fire: 0, bomber: 1, antiAir: 1, avoid: 2,
      } as MasterItem),
    });
    const highBomber = new Item({
      master: new ItemMaster({
        id: 13, type: 11, name: 'bomber', fire: 0, bomber: 14, antiAir: 0, avoid: 1,
      } as MasterItem),
    });
    const highAntiAir = new Item({
      master: new ItemMaster({
        id: 14, type: 11, name: 'aa', fire: 9, bomber: 3, antiAir: 9, avoid: 1,
      } as MasterItem),
    });
    const lowAntiAir = new Item({
      master: new ItemMaster({
        id: 15, type: 11, name: 'lowaa', fire: 9, bomber: 8, antiAir: 1, avoid: 1,
      } as MasterItem),
    });
    const highAntiAirTie = new Item({
      master: new ItemMaster({
        id: 16, type: 11, name: 'hightie', fire: 0, bomber: 8, antiAir: 7, avoid: 1,
      } as MasterItem),
    });
    const lowFire = new Item({
      master: new ItemMaster({
        id: 17, type: 11, name: 'lowfire', fire: 1, bomber: 8, antiAir: 3, avoid: 1,
      } as MasterItem),
    });
    const betterFire = new Item({
      master: new ItemMaster({
        id: 18, type: 11, name: 'betterfire', fire: 6, bomber: 8, antiAir: 3, avoid: 1,
      } as MasterItem),
    });
    const gun = item(3, 15, 1);
    const ship = shipWith(2);
    const goal = createDayBattleFirePowerGoal(ship);
    const onlySpbSlot = (value: ItemMaster, slot: number) => (
      slot === 0 ? value.apiTypeId === 1 : value.apiTypeId === 11
    );
    const byAvoid = optimizeLoadout(
      ship,
      [supply(gun, 1), supply(highFire, 1), supply(highAvoid, 1)],
      goal,
      onlySpbSlot,
    );
    equal(byAvoid.items[0].data.id, 3);
    equal(byAvoid.items[1].data.id, 12);

    const byBomber = optimizeLoadout(
      ship,
      [supply(gun, 1), supply(highBomber, 1), supply(highAntiAir, 1)],
      goal,
      onlySpbSlot,
    );
    equal(byBomber.items[1].data.id, 13);

    const byAntiAir = optimizeLoadout(
      ship,
      [supply(gun, 1), supply(lowAntiAir, 1), supply(highAntiAirTie, 1)],
      goal,
      onlySpbSlot,
    );
    equal(byAntiAir.items[1].data.id, 16);

    const byFire = optimizeLoadout(
      ship,
      [supply(gun, 1), supply(lowFire, 1), supply(betterFire, 1)],
      goal,
      onlySpbSlot,
    );
    equal(byFire.items[1].data.id, 18);

    const gunWins = optimizeLoadout(
      shipWith(1),
      [supply(gun, 1), supply(highAvoid, 1)],
      goal,
      () => true,
    );
    equal(gunWins.items[0].data.id, 3);
  });

  it('空母は艦戦を小さい枠、艦攻と艦爆を大きい枠にし、第1スロットは攻撃機', () => {
    const fighter = new Item({
      master: new ItemMaster({
        id: 6, type: 6, name: 'fighter', antiAir: 5,
      } as MasterItem),
    });
    const bomber = new Item({
      master: new ItemMaster({ id: 7, type: 7, name: 'bomber' } as MasterItem),
    });
    const torpedo = new Item({
      master: new ItemMaster({ id: 8, type: 8, name: 'torpedo' } as MasterItem),
    });
    const goal: AutoEquipGoal = {
      id: 'placement',
      score: () => 0,
      isRelevant: () => true,
    };
    const spread = new Ship({
      master: master(3, SHIP_TYPE.CV),
      slots: [8, 4, 40],
      releaseExpand: false,
    });
    const placed = optimizeLoadout(
      spread,
      [supply(fighter, 1), supply(bomber, 1), supply(torpedo, 1)],
      goal,
      () => true,
    );
    equal(placed.items[1].data.apiTypeId, 6);
    equal(placed.items[0].data.apiTypeId === 7 || placed.items[0].data.apiTypeId === 8, true);
    equal(placed.items[2].data.apiTypeId === 7 || placed.items[2].data.apiTypeId === 8, true);
    equal(placed.items[0].data.apiTypeId === placed.items[2].data.apiTypeId, false);

    const smallFirst = new Ship({
      master: master(2, SHIP_TYPE.CV),
      slots: [3, 46],
      releaseExpand: false,
    });
    const firstSlot = optimizeLoadout(
      smallFirst,
      [supply(fighter, 1), supply(bomber, 1)],
      goal,
      () => true,
    );
    equal(firstSlot.items[0].data.apiTypeId, 7);
    equal(firstSlot.items[1].data.apiTypeId, 6);
  });

  it('夜間艦爆は射撃回避、爆装の順で選ぶ', () => {
    const highAvoid = new Item({
      master: new ItemMaster({
        id: 58, type: 7, itype: 58, name: 'avoid', bomber: 2, avoid: 4,
      } as MasterItem),
    });
    const highBomber = new Item({
      master: new ItemMaster({
        id: 59, type: 7, itype: 58, name: 'bomber', bomber: 15, avoid: 0,
      } as MasterItem),
    });
    const sameAvoid = new Item({
      master: new ItemMaster({
        id: 60, type: 7, itype: 58, name: 'same', bomber: 3, avoid: 2,
      } as MasterItem),
    });
    const higherBomber = new Item({
      master: new ItemMaster({
        id: 61, type: 7, itype: 58, name: 'higher', bomber: 10, avoid: 2,
      } as MasterItem),
    });
    const ship = shipWith(1, [], SHIP_TYPE.CV);
    const goal = createDayBattleFirePowerGoal(ship);
    const byAvoid = optimizeLoadout(
      ship,
      [supply(highAvoid, 1), supply(highBomber, 1)],
      goal,
      () => true,
    );
    equal(byAvoid.items[0].data.id, 58);
    const byBomber = optimizeLoadout(
      ship,
      [supply(sameAvoid, 1), supply(higherBomber, 1)],
      goal,
      () => true,
    );
    equal(byBomber.items[0].data.id, 61);
  });

  it('点数が同じなら主砲を上の枠に置く', () => {
    const heavy = item(2, 4, 1);
    const light = item(3, 2, 2);
    const radar = new Item({
      master: new ItemMaster({
        id: 12, type: 12, name: 'radar', accuracy: 30,
      } as MasterItem),
    });
    const placed = optimizeLoadout(
      shipWith(3),
      [supply(heavy, 1), supply(light, 1), supply(radar, 1)],
      flatGoal(),
      () => true,
    );
    equal(placed.items.map((value) => value.data.id).join(','), '2,3,12');

    const wide = new Ship({
      master: master(2),
      slots: [2, 8],
      releaseExpand: false,
    });
    const acrossSizes = optimizeLoadout(
      wide,
      [supply(heavy, 1), supply(radar, 1)],
      flatGoal(),
      () => true,
    );
    equal(acrossSizes.items[0].data.id, 2);
    equal(acrossSizes.items[1].data.id, 12);
  });

  it('主砲を上に寄せると艦載機の搭載数が変わるなら動かさない', () => {
    const gun = item(1, 1, 1);
    const fighter = new Item({
      master: new ItemMaster({
        id: 6, type: 6, name: 'fighter', antiAir: 40,
      } as MasterItem),
    });
    const radar = new Item({
      master: new ItemMaster({
        id: 12, type: 12, name: 'radar', accuracy: 20,
      } as MasterItem),
    });
    const sameSize = new Ship({
      master: master(2),
      slots: [5, 5],
      releaseExpand: false,
    });
    const keptCount = optimizeLoadout(
      sameSize,
      [supply(gun, 1), supply(fighter, 1)],
      flatGoal(),
      () => true,
    );
    equal(keptCount.items[0].data.id, 1);
    equal(keptCount.items[1].data.id, 6);

    const differentSize = new Ship({
      master: master(3),
      slots: [12, 0, 0],
      releaseExpand: false,
    });
    const held = optimizeLoadout(
      differentSize,
      [supply(gun, 1), supply(fighter, 1), supply(radar, 1)],
      flatGoal(),
      () => true,
    );
    equal(held.items.map((value) => value.data.id).join(','), '6,1,12');
    equal(held.items[0].fullSlot, 12);
  });

  it('副砲は主砲の並び替え対象にしない', () => {
    const secondary = item(4, 1, 4);
    const radar = new Item({
      master: new ItemMaster({
        id: 12, type: 12, name: 'radar', accuracy: 30,
      } as MasterItem),
    });
    const placed = optimizeLoadout(
      shipWith(2),
      [supply(secondary, 1), supply(radar, 1)],
      flatGoal(),
      () => true,
    );
    equal(placed.items[0].data.id, 12);
    equal(placed.items[1].data.id, 4);
  });
});

function flatGoal(): AutoEquipGoal {
  return {
    id: 'flat',
    score: () => 0,
    isRelevant: () => true,
  };
}
