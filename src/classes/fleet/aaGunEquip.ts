import Const, { SHIP_TYPE } from '../const';
import ItemMaster from '../item/itemMaster';
import { AutoEquipGoal, CanEquip } from './autoEquip';
import Ship from './ship';

/** 12cm30連装噴進砲改二。これを積むと噴進弾幕の対象になる */
const HUNSHIN_ID = 274;

/**
 * ship.ts getHunshinRate と同じ艦種
 * 航空巡洋艦、軽空母、航空戦艦、正規空母、水上機母艦、装甲空母
 */
const HUNSHIN_SHIP_TYPES: number[] = [
  SHIP_TYPE.CAV,
  SHIP_TYPE.CVL,
  SHIP_TYPE.BBV,
  SHIP_TYPE.CV,
  SHIP_TYPE.AV,
  SHIP_TYPE.CVB,
];

/** 砲戦火力の差より大きい。条件を満たさない編成は採用しない */
const AA_PENALTY = 1000000;

/**
 * 火力差より大きく、未達ペナルティより小さい
 * 1つ載れば足りる。2つ目以降は空き枠を目標値に使う
 */
const AA_SLOT_WEIGHT = 10000;

function equipped(ship: Ship) {
  return ship.items.concat(ship.exItem).filter((item) => item.data.id);
}

function slotsOf(ship: Ship, useExpand: boolean): number[] {
  const slots: number[] = [];
  for (let i = 0; i < ship.items.length; i += 1) {
    slots.push(i);
  }
  if (useExpand) {
    slots.push(Const.EXPAND_SLOT_INDEX);
  }
  return slots;
}

export function canRocketBarrage(ship: Ship): boolean {
  return HUNSHIN_SHIP_TYPES.includes(ship.data.type);
}

function hunshinCount(ship: Ship): number {
  return equipped(ship).filter((item) => item.data.id === HUNSHIN_ID).length;
}

/** 艦種が対象で、噴進砲改二を載せられるか */
export function canEquipRocketBarrage(
  ship: Ship,
  masters: ItemMaster[],
  canEquip: CanEquip,
  useExpand: boolean,
): boolean {
  if (!ship.data.id || !canRocketBarrage(ship)) {
    return false;
  }
  const slots = slotsOf(ship, useExpand);
  for (let i = 0; i < masters.length; i += 1) {
    const master = masters[i];
    if (!master.id || master.isEnemyItem || master.id !== HUNSHIN_ID) {
      continue;
    }
    for (let s = 0; s < slots.length; s += 1) {
      if (canEquip(master, slots[s], 0)) {
        return true;
      }
    }
  }
  return false;
}

/** 画面の噴進表示と同じ。発動率が0より大きい */
export function hasRocketBarrage(ship: Ship): boolean {
  return ship.hunshinRate > 0;
}

/**
 * 噴進弾幕が発動する編成だけを残す
 * 噴進砲改二は1つで足りる。空いた枠は元の目標が高い方を載せる
 */
export function constrainRocketBarrage(goal: AutoEquipGoal): AutoEquipGoal {
  return {
    id: goal.id,
    score: (ship) => {
      const count = hunshinCount(ship);
      if (hasRocketBarrage(ship)) {
        return goal.score(ship) - (count - 1) * AA_SLOT_WEIGHT;
      }
      return goal.score(ship) - AA_PENALTY + count * AA_SLOT_WEIGHT;
    },
    isRelevant: (master, remodel, ship) => goal.isRelevant(master, remodel, ship) || master.id === HUNSHIN_ID,
  };
}
