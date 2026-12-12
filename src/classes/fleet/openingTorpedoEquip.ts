import Const, { SHIP_TYPE } from '../const';
import ItemMaster from '../item/itemMaster';
import { AutoEquipGoal, CanEquip } from './autoEquip';
import Ship from './ship';

/** 特殊潜航艇 */
const MIDGET_TYPE = 22;

/** 潜水艦が先制雷撃を持つようになるレベル */
const SUBMARINE_OPENING_LEVEL = 10;

/** 砲戦火力の差より大きい。先制雷撃できない編成は採用しない */
const OPENING_TORPEDO_PENALTY = 1000000;

/**
 * 火力差より大きく、未達ペナルティより小さい
 * 特殊潜航艇は1つで足りる。2つ目以降は空き枠を目標値に使う
 */
const OPENING_TORPEDO_SLOT_WEIGHT = 10000;

function isSubmarine(ship: Ship): boolean {
  return ship.data.type === SHIP_TYPE.SS || ship.data.type === SHIP_TYPE.SSV;
}

/** 潜水艦は Lv10 以上で、特殊潜航艇なしでも先制雷撃できる */
export function hasInnateOpeningTorpedo(ship: Ship): boolean {
  return isSubmarine(ship) && ship.level >= SUBMARINE_OPENING_LEVEL;
}

function isMidget(master: ItemMaster): boolean {
  return master.apiTypeId === MIDGET_TYPE;
}

function midgetCount(ship: Ship): number {
  return ship.items.concat(ship.exItem).filter((item) => item.data.id && isMidget(item.data)).length;
}

/** 特殊潜航艇があるか、潜水艦 Lv10 以上で先制雷撃できるか */
export function hasOpeningTorpedo(ship: Ship): boolean {
  return hasInnateOpeningTorpedo(ship) || midgetCount(ship) > 0;
}

/**
 * 先制雷撃を指定できるか
 * 潜水艦の Lv10 以上か、特殊潜航艇を1つでも載せられるか
 */
export function canOpeningTorpedo(
  ship: Ship,
  masters: ItemMaster[],
  canEquip: CanEquip,
  useExpand: boolean,
): boolean {
  if (!ship.data.id) {
    return false;
  }
  if (hasInnateOpeningTorpedo(ship)) {
    return true;
  }
  const slots: number[] = [];
  for (let i = 0; i < ship.items.length; i += 1) {
    slots.push(i);
  }
  if (useExpand) {
    slots.push(Const.EXPAND_SLOT_INDEX);
  }
  for (let i = 0; i < masters.length; i += 1) {
    const master = masters[i];
    if (!master.id || master.isEnemyItem || !isMidget(master)) {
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

/**
 * 先制雷撃できる編成だけを残す
 * 特殊潜航艇は1つで足りる。Lv10以上の潜水艦は装備しない
 * 空いた枠は元の目標が高い方を載せる
 */
export function constrainOpeningTorpedo(goal: AutoEquipGoal): AutoEquipGoal {
  return {
    id: goal.id,
    score: (ship) => {
      if (hasInnateOpeningTorpedo(ship) || midgetCount(ship) > 0) {
        return goal.score(ship) - midgetCount(ship) * OPENING_TORPEDO_SLOT_WEIGHT;
      }
      return goal.score(ship) - OPENING_TORPEDO_PENALTY;
    },
    isRelevant: (master, remodel, ship) => goal.isRelevant(master, remodel, ship) || isMidget(master),
  };
}
