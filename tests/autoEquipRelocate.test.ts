import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHIP_TYPE } from '../src/classes/const';
import { constrainRocketBarrage, hasRocketBarrage } from '../src/classes/fleet/aaGunEquip';
import { createAutoEquipGoal, optimizeLoadout } from '../src/classes/fleet/autoEquip';
import { constrainDayAttack, dayAttackTriggers } from '../src/classes/fleet/dayAttackEquip';
import { constrainNightAttack, nightAttackTriggers } from '../src/classes/fleet/nightAttackEquip';
import { constrainOpeningTorpedo, hasOpeningTorpedo } from '../src/classes/fleet/openingTorpedoEquip';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';
import ItemMaster from '../src/classes/item/itemMaster';

const EXPAND = 99;

function master(partial: Partial<MasterItem> & { id: number; type: number }): ItemMaster {
  return new ItemMaster({ name: String(partial.id), ...partial } as MasterItem);
}

function mogami(): Ship {
  return new Ship({
    master: new ShipMaster({
      id: 506,
      album: 1,
      type: SHIP_TYPE.CAV,
      name: '最上改二特',
      yomi: 'mogami',
      s_count: 4,
      slots: [2, 2, 7, 3],
      final: 1,
      orig: 70,
      ver: 2,
      range: 2,
      type2: 9,
      hp: 61,
      luck: 51,
      anti_air: 86,
    } as MasterShip),
    level: 99,
    luck: 51,
    antiAir: 86,
    releaseExpand: true,
  });
}

describe('枠が足りないときの自動搭載', () => {
  it('増設の三式弾をどかして、甲標的と噴進砲を同時に載せる', () => {
    const gun = master({ id: 520, type: 2, fire: 16, antiAir: 4 });
    const recon = master({ id: 239, type: 10, fire: 2, scout: 8 });
    const midget = master({ id: 364, type: 22 });
    const hunshin = master({ id: 274, type: 21, antiAir: 8 });
    const shell = master({ id: 317, type: 18, fire: 8 });
    const decoys = [];
    for (let i = 0; i < 40; i += 1) {
      decoys.push(master({ id: 700 + i, type: 4, fire: 12 + i }));
    }
    const normal = new Set([2, 4, 10, 18, 21, 22]);
    const ex = new Set([4, 18, 21]);
    const ship = mogami();
    let goal = createAutoEquipGoal('dayBattleFirePower', ship);
    goal = constrainDayAttack(goal, '連撃');
    goal = constrainNightAttack(goal, '連撃');
    goal = constrainOpeningTorpedo(goal);
    goal = constrainRocketBarrage(goal);
    const result = optimizeLoadout(
      ship,
      [gun, recon, midget, hunshin, shell].concat(decoys).map((data) => ({
        master: data,
        remodel: data.id === 520 || data.id === 274 || data.id === 317 ? 10 : 0,
        count: data.id === 520 ? 2 : 1,
      })),
      goal,
      (item, slot) => (slot === EXPAND ? ex.has(item.apiTypeId) : normal.has(item.apiTypeId)),
    );
    const loaded = new Ship({
      ship,
      items: result.items,
      exItem: result.exItem,
      releaseExpand: true,
      luck: 51,
      antiAir: 86,
    });
    const ids = loaded.items.map((item) => item.data.id).concat(loaded.exItem.data.id);
    equal(ids.filter((id) => id === 520).length, 2);
    equal(ids.includes(239), true);
    equal(ids.includes(364), true);
    equal(ids.includes(274), true);
    equal(loaded.exItem.data.id, 274);
    equal(dayAttackTriggers(loaded, '連撃'), true);
    equal(nightAttackTriggers(loaded, '連撃'), true);
    equal(hasOpeningTorpedo(loaded), true);
    equal(hasRocketBarrage(loaded), true);
  });
});
