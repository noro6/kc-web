import Const from '../const';
import ItemMaster from '../item/itemMaster';
import SpecialAttack from '../specialAttack';
import { AutoEquipGoal, CanEquip } from './autoEquip';
import Ship from './ship';

/** 砲戦火力の差より大きい。選んだ昼戦特殊攻撃が発動しない編成は採用しない */
const DAY_ATTACK_PENALTY = 1000000;

/**
 * 発動に必要な1つ分。主砲の素点より大きく、未発動ペナルティより小さい
 * これがないと、条件を満たす途中の装備がビームから落ちる
 */
const DAY_PROGRESS_WEIGHT = 10000;

/** 砲戦火力の差より小さい。水上機や艦載機は搭載数の多い枠を優先する */
const DAY_PLANE_SLOT_WEIGHT = 1e-6;

export type DayAttackChoice = {
  id: string;
  labelKey: string;
};

type Need = {
  match: (master: ItemMaster) => boolean;
  plane?: boolean;
};

type DayAttackDef = {
  id: string;
  labelKey: string;
  when: (ship: Ship) => boolean;
  needs: () => Need[];
};

const isMain = (master: ItemMaster) => [1, 2, 3].includes(master.apiTypeId);
const isSub = (master: ItemMaster) => master.apiTypeId === 4;
const isSeaplane = (master: ItemMaster) => master.apiTypeId === 10 || master.apiTypeId === 11;
const isApShell = (master: ItemMaster) => master.apiTypeId === 19;
const isRadar = (master: ItemMaster) => master.apiTypeId === 12 || master.apiTypeId === 13;
const isJetFighter = (master: ItemMaster) => master.isJet && master.isFighter;
const isJetBomber = (master: ItemMaster) => master.isJet && master.isAttacker;
const isDiveBomber = (master: ItemMaster) => master.apiTypeId === 7;
const isTorpedoBomber = (master: ItemMaster) => master.apiTypeId === 8;
const isFighter = (master: ItemMaster) => master.isFighter;

const seaplaneNeed: Need = { match: isSeaplane, plane: true };
const mainNeed: Need = { match: isMain };
const subNeed: Need = { match: isSub };
const apNeed: Need = { match: isApShell };
const radarNeed: Need = { match: isRadar };
const jetFighterNeed: Need = { match: isJetFighter, plane: true };
const jetBomberNeed: Need = { match: isJetBomber, plane: true };
const diveBomberNeed: Need = { match: isDiveBomber, plane: true };
const torpedoBomberNeed: Need = { match: isTorpedoBomber, plane: true };
const fighterNeed: Need = { match: isFighter, plane: true };

/** 搭載必須装備のうち、この攻撃が種別を一つに決めるもの。水偵と水爆はどちらでもよいので含めない */
const DAY_REQUIRED_IDS: { [id: string]: string[] } = {
  主主CI: ['apShell'],
  主徹CI: ['apShell'],
  主電CI: ['radar'],
  FBA: ['fighter'],
};

/** 選んだ昼戦特殊攻撃が、外せない搭載必須にする装備種別 */
export function dayAttackRequiredIds(attackId: string): string[] {
  const ids = DAY_REQUIRED_IDS[attackId];
  return ids ? ids.concat() : [];
}

/**
 * SpecialAttack.getDayBattleSpecialAttackRate の発動条件に合わせてある
 * 表示順は、同じ観測で先に判定されるものから
 */
const DAY_ATTACKS: DayAttackDef[] = [
  {
    id: '主主CI',
    labelKey: 'Fleet.主主CI',
    when: () => true,
    needs: () => [seaplaneNeed, mainNeed, mainNeed, apNeed],
  },
  {
    id: '主徹CI',
    labelKey: 'Fleet.主徹CI',
    when: () => true,
    needs: () => [seaplaneNeed, mainNeed, subNeed, apNeed],
  },
  {
    id: '主電CI',
    labelKey: 'Fleet.主電CI',
    when: () => true,
    needs: () => [seaplaneNeed, mainNeed, subNeed, radarNeed],
  },
  {
    id: '主副CI',
    labelKey: 'Fleet.主副CI',
    when: () => true,
    needs: () => [seaplaneNeed, mainNeed, subNeed],
  },
  {
    id: '連撃',
    labelKey: 'Fleet.連撃',
    when: () => true,
    needs: () => [seaplaneNeed, mainNeed, mainNeed],
  },
  {
    id: 'jFjBjB',
    labelKey: 'Fleet.jFjBjB',
    when: () => true,
    needs: () => [jetFighterNeed, jetBomberNeed, jetBomberNeed],
  },
  {
    id: 'jFjB',
    labelKey: 'Fleet.jFjB',
    when: () => true,
    needs: () => [jetFighterNeed, jetBomberNeed],
  },
  {
    id: 'jFBA',
    labelKey: 'Fleet.jFBA',
    when: () => true,
    needs: () => [jetFighterNeed, diveBomberNeed, torpedoBomberNeed],
  },
  {
    id: 'FBA',
    labelKey: 'Fleet.FBA',
    when: (ship) => ship.data.speed !== 0,
    needs: () => [torpedoBomberNeed, diveBomberNeed, fighterNeed],
  },
  {
    id: 'BBA',
    labelKey: 'Fleet.BBA',
    when: (ship) => ship.data.speed !== 0,
    needs: () => [torpedoBomberNeed, diveBomberNeed, diveBomberNeed],
  },
  {
    id: 'BA',
    labelKey: 'Fleet.BA',
    when: (ship) => ship.data.speed !== 0,
    needs: () => [torpedoBomberNeed, diveBomberNeed],
  },
];

function findAttack(attackId: string): DayAttackDef | undefined {
  for (let i = 0; i < DAY_ATTACKS.length; i += 1) {
    if (DAY_ATTACKS[i].id === attackId) {
      return DAY_ATTACKS[i];
    }
  }
  return undefined;
}

function attackSlots(ship: Ship, useExpand: boolean): { slot: number; capacity: number }[] {
  const slots: { slot: number; capacity: number }[] = [];
  for (let i = 0; i < ship.items.length; i += 1) {
    slots.push({ slot: i, capacity: ship.slots[i] ?? 0 });
  }
  if (useExpand) {
    slots.push({ slot: Const.EXPAND_SLOT_INDEX, capacity: 0 });
  }
  return slots;
}

function slotAccepts(need: Need, slot: number, capacity: number, masters: ItemMaster[], canEquip: CanEquip): boolean {
  if (need.plane && capacity <= 0) {
    return false;
  }
  for (let i = 0; i < masters.length; i += 1) {
    const master = masters[i];
    if (!master.id || master.isEnemyItem || !need.match(master)) {
      continue;
    }
    if (canEquip(master, slot, 0)) {
      return true;
    }
  }
  return false;
}

/** 必要装備を、別々の搭載可能スロットへ割り当てられるか */
function canAssign(needs: Need[], ship: Ship, masters: ItemMaster[], canEquip: CanEquip, useExpand: boolean): boolean {
  const slots = attackSlots(ship, useExpand);
  if (needs.length > slots.length) {
    return false;
  }
  const accepted: boolean[][] = [];
  for (let needIndex = 0; needIndex < needs.length; needIndex += 1) {
    const row: boolean[] = [];
    for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
      const target = slots[slotIndex];
      row.push(slotAccepts(needs[needIndex], target.slot, target.capacity, masters, canEquip));
    }
    accepted.push(row);
  }

  const used = slots.map(() => false);
  const assign = (needIndex: number): boolean => {
    if (needIndex >= needs.length) {
      return true;
    }
    for (let slotIndex = 0; slotIndex < used.length; slotIndex += 1) {
      if (used[slotIndex] || !accepted[needIndex][slotIndex]) {
        continue;
      }
      used[slotIndex] = true;
      if (assign(needIndex + 1)) {
        return true;
      }
      used[slotIndex] = false;
    }
    return false;
  };
  return assign(0);
}

/**
 * この艦が搭載できる昼戦特殊攻撃
 * 最低限の装備を合法なスロットに分けて載せられるものだけ返す
 */
export function listDayAttacks(
  ship: Ship,
  masters: ItemMaster[],
  canEquip: CanEquip,
  useExpand: boolean,
): DayAttackChoice[] {
  const choices: DayAttackChoice[] = [];
  for (let i = 0; i < DAY_ATTACKS.length; i += 1) {
    const attack = DAY_ATTACKS[i];
    if (!attack.when(ship)) {
      continue;
    }
    if (!canAssign(attack.needs(), ship, masters, canEquip, useExpand)) {
      continue;
    }
    choices.push({ id: attack.id, labelKey: attack.labelKey });
  }
  return choices;
}

function triggers(ship: Ship, attackId: string): boolean {
  const rates = SpecialAttack.getDayBattleSpecialAttackRate(ship, 0, false);
  for (let i = 0; i < rates.length; i += 1) {
    if (rates[i].text === attackId) {
      return true;
    }
  }
  return false;
}

/** 選んだ昼戦特殊攻撃が発動しているか */
export function dayAttackTriggers(ship: Ship, attackId: string): boolean {
  return triggers(ship, attackId);
}

/** 必要装備を何個まで載せたか。同じ装備を二重には数えない */
function satisfiedCount(ship: Ship, needs: Need[]): number {
  const equipped = ship.items.concat(ship.exItem).filter((item) => item.data.id);
  const used = equipped.map(() => false);
  let count = 0;
  for (let needIndex = 0; needIndex < needs.length; needIndex += 1) {
    const need = needs[needIndex];
    for (let itemIndex = 0; itemIndex < equipped.length; itemIndex += 1) {
      if (used[itemIndex]) {
        continue;
      }
      const item = equipped[itemIndex];
      if (need.plane && !item.fullSlot) {
        continue;
      }
      if (!need.match(item.data)) {
        continue;
      }
      used[itemIndex] = true;
      count += 1;
      break;
    }
  }
  return count;
}

function planeSlotBonus(ship: Ship, needs: Need[]): number {
  if (!needs.some((need) => need.plane)) {
    return 0;
  }
  let total = 0;
  for (let slot = 0; slot < ship.items.length; slot += 1) {
    const equipped = ship.items[slot];
    if (!equipped.data.id) {
      continue;
    }
    const counted = needs.some((need) => need.plane && need.match(equipped.data));
    if (counted) {
      total += ship.slots[slot] ?? 0;
    }
  }
  return total * DAY_PLANE_SLOT_WEIGHT;
}

/**
 * 選んだ昼戦特殊攻撃が発動する編成だけを残す
 * 判定は SpecialAttack.getDayBattleSpecialAttackRate に合わせる
 */
export function constrainDayAttack(goal: AutoEquipGoal, attackId: string): AutoEquipGoal {
  const attack = findAttack(attackId);
  if (!attack) {
    return goal;
  }
  return {
    id: goal.id,
    score: (ship) => {
      const needs = attack.needs();
      const met = triggers(ship, attack.id);
      return goal.score(ship)
        - (met ? 0 : DAY_ATTACK_PENALTY)
        + satisfiedCount(ship, needs) * DAY_PROGRESS_WEIGHT
        + planeSlotBonus(ship, needs);
    },
    isRelevant: (master, remodel, ship) => {
      if (goal.isRelevant(master, remodel, ship)) {
        return true;
      }
      const needs = attack.needs();
      for (let i = 0; i < needs.length; i += 1) {
        if (needs[i].match(master)) {
          return true;
        }
      }
      return false;
    },
  };
}
