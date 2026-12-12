import Const, { SHIP_TYPE } from '../const';
import ItemMaster from '../item/itemMaster';
import SpecialAttack, { LOOKOUT_ID, SKILLED_LOOKOUT_ID } from '../specialAttack';
import { AutoEquipGoal, CanEquip } from './autoEquip';
import Ship from './ship';

/** 砲戦火力の差より大きい。選んだ夜間特殊攻撃が発動しない編成は採用しない */
const NIGHT_ATTACK_PENALTY = 1000000;

/**
 * 発動に必要な1つ分。主砲の素点より大きく、未発動ペナルティより小さい
 * これがないと、条件を満たす途中の装備がビームから落ちる
 */
const NIGHT_PROGRESS_WEIGHT = 10000;

/** 砲戦火力の差より小さい。夜間の艦載機は搭載数の多い枠を優先する */
const NIGHT_PLANE_SLOT_WEIGHT = 1e-6;

/** 12.7cm連装砲D型改三。主魚電と魚見電では1つを火力より優先する */
const D_GUN_KAI3_ID = 366;

const D_GUN_ATTACKS = ['主魚電CI', '魚見電CI'];

/** 夜戦未発動より小さく、装備の火力差より大きい。枠が足りないときは特殊攻撃を優先する */
const D_GUN_PENALTY = 100000;

/** ship.ts の空母夜襲判定と同じ。これらの艦は要員なしで夜襲できる */
const INHERENT_NIGHT_CARRIER_IDS = [545, 599, 610, 883, 1008];

const NIGHT_PLANE_IDS = [154, 242, 243, 244, 1582, 1618];

export type NightAttackChoice = {
  id: string;
  labelKey: string;
};

type Need = {
  match: (master: ItemMaster) => boolean;
  plane?: boolean;
};

type NightAttackDef = {
  id: string;
  labelKey: string;
  when: (ship: Ship) => boolean;
  needs: (ship: Ship) => Need[];
};

const isMain = (master: ItemMaster) => [1, 2, 3].includes(master.apiTypeId);
const isSub = (master: ItemMaster) => master.apiTypeId === 4;
const isGun = (master: ItemMaster) => isMain(master) || isSub(master);
const isTorpedo = (master: ItemMaster) => master.apiTypeId === 5 || master.apiTypeId === 32;
const isLateTorpedo = (master: ItemMaster) => master.isLateModelTorpedo;
const isSurfaceTorpedo = (master: ItemMaster) => isTorpedo(master) && !master.isLateModelTorpedo;
const isSurfaceRadar = (master: ItemMaster) => master.iconTypeId === 11 && master.scout > 4;
const isLookout = (master: ItemMaster) => master.id === LOOKOUT_ID || master.id === SKILLED_LOOKOUT_ID;
const isSkilledLookout = (master: ItemMaster) => master.id === SKILLED_LOOKOUT_ID;
const isDrum = (master: ItemMaster) => master.id === 75;
const isSubmarineEquipment = (master: ItemMaster) => master.apiTypeId === 51;
const isNightFighter = (master: ItemMaster) => master.iconTypeId === 45;
const isNightAttacker = (master: ItemMaster) => master.iconTypeId === 46;
const isNightSuisei = (master: ItemMaster) => master.id === 320;
const isNightBomber = (master: ItemMaster) => master.iconTypeId === 58;
const isNightPlane = (master: ItemMaster) => isNightFighter(master)
  || isNightAttacker(master)
  || isNightSuisei(master)
  || isNightBomber(master)
  || NIGHT_PLANE_IDS.includes(master.id);
const isNightPersonnel = (master: ItemMaster) => master.id === 258 || master.id === 259;

const mainNeed: Need = { match: isMain };
const subNeed: Need = { match: isSub };
const gunNeed: Need = { match: isGun };
const torpedoNeed: Need = { match: isTorpedo };
const lateTorpedoNeed: Need = { match: isLateTorpedo };
const surfaceRadarNeed: Need = { match: isSurfaceRadar };
const lookoutNeed: Need = { match: isLookout };
const skilledLookoutNeed: Need = { match: isSkilledLookout };
const drumNeed: Need = { match: isDrum };
const submarineEquipmentNeed: Need = { match: isSubmarineEquipment };
const nightFighterNeed: Need = { match: isNightFighter, plane: true };
const nightAttackerNeed: Need = { match: isNightAttacker, plane: true };
const nightSuiseiNeed: Need = { match: isNightSuisei, plane: true };
const nightBomberNeed: Need = { match: isNightBomber, plane: true };
const nightPlaneNeed: Need = { match: isNightPlane, plane: true };
const nightPersonnelNeed: Need = { match: isNightPersonnel };

/** 搭載必須装備のうち、この攻撃が種別を一つに決めるもの */
const NIGHT_REQUIRED_IDS: { [id: string]: string[] } = {
  主魚電CI: ['radar'],
  魚見電CI: ['radar', 'lookout'],
};

/** 選んだ夜間特殊攻撃が、外せない搭載必須にする装備種別 */
export function nightAttackRequiredIds(attackId: string): string[] {
  const ids = NIGHT_REQUIRED_IDS[attackId];
  return ids ? ids.concat() : [];
}

function isSubmarine(ship: Ship): boolean {
  return ship.data.type === SHIP_TYPE.SS || ship.data.type === SHIP_TYPE.SSV;
}

function isInherentNightCarrier(ship: Ship): boolean {
  return (ship.data.isCV && INHERENT_NIGHT_CARRIER_IDS.includes(ship.data.id)) || ship.data.id === 1008;
}

function canNightAttack(ship: Ship): boolean {
  return ship.data.isCV || isInherentNightCarrier(ship);
}

/** 潜水艦の汎用魚雷CIは、後期魚雷だと潜魚雷CI側に吸われる */
function surfaceTorpedoNeed(ship: Ship): Need {
  return { match: isSubmarine(ship) ? isSurfaceTorpedo : isTorpedo };
}

function withNightPersonnel(ship: Ship, needs: Need[]): Need[] {
  if (isInherentNightCarrier(ship)) {
    return needs;
  }
  return [nightPersonnelNeed].concat(needs);
}

/**
 * SpecialAttack.getNightBattleSpecialAttackRate の発動条件に合わせてある
 * 表示順は、同じ枠で先に判定されるものから
 */
const NIGHT_ATTACKS: NightAttackDef[] = [
  {
    id: '主魚電CI',
    labelKey: 'Fleet.主魚電CI',
    when: (ship) => ship.data.type === SHIP_TYPE.DD,
    needs: () => [mainNeed, torpedoNeed, surfaceRadarNeed],
  },
  {
    id: '魚見電CI',
    labelKey: 'Fleet.魚見電CI',
    when: (ship) => ship.data.type === SHIP_TYPE.DD,
    needs: () => [torpedoNeed, surfaceRadarNeed, lookoutNeed],
  },
  {
    id: '魚水魚CI',
    labelKey: 'Fleet.魚水魚CI',
    when: (ship) => ship.data.type === SHIP_TYPE.DD,
    needs: () => [torpedoNeed, torpedoNeed, skilledLookoutNeed],
  },
  {
    id: '魚ド水CI',
    labelKey: 'Fleet.魚ド水CI',
    when: (ship) => ship.data.type === SHIP_TYPE.DD,
    needs: () => [torpedoNeed, skilledLookoutNeed, drumNeed],
  },
  {
    id: '潜電魚CI',
    labelKey: 'Fleet.潜電魚CI',
    when: isSubmarine,
    needs: () => [lateTorpedoNeed, submarineEquipmentNeed],
  },
  {
    id: '潜魚雷CI',
    labelKey: 'Fleet.潜魚雷CI',
    when: isSubmarine,
    needs: () => [lateTorpedoNeed, lateTorpedoNeed],
  },
  {
    id: '主主主CI',
    labelKey: 'Fleet.主主主CI',
    when: () => true,
    needs: () => [mainNeed, mainNeed, mainNeed],
  },
  {
    id: '主主副CI',
    labelKey: 'Fleet.主主副CI',
    when: () => true,
    needs: () => [mainNeed, mainNeed, subNeed],
  },
  {
    id: '魚雷CI',
    labelKey: 'Fleet.魚雷CI',
    when: () => true,
    needs: (ship) => [surfaceTorpedoNeed(ship), surfaceTorpedoNeed(ship)],
  },
  {
    id: '砲雷CI',
    labelKey: 'Fleet.砲雷CI',
    when: () => true,
    needs: () => [mainNeed, torpedoNeed],
  },
  {
    id: '連撃',
    labelKey: 'Fleet.連撃',
    when: (ship) => !isInherentNightCarrier(ship),
    needs: () => [gunNeed, gunNeed],
  },
  {
    id: '夜襲CIA',
    labelKey: 'Fleet.夜襲CIA',
    when: canNightAttack,
    needs: (ship) => withNightPersonnel(ship, [nightFighterNeed, nightFighterNeed, nightAttackerNeed]),
  },
  {
    id: '夜襲CIB',
    labelKey: 'Fleet.夜襲CIB',
    when: canNightAttack,
    needs: (ship) => withNightPersonnel(ship, [nightFighterNeed, nightAttackerNeed]),
  },
  {
    id: '光電管彗星CI',
    labelKey: 'Fleet.光電管彗星CI',
    when: canNightAttack,
    needs: (ship) => withNightPersonnel(ship, [nightFighterNeed, nightSuiseiNeed]),
  },
  {
    id: '夜爆CI',
    labelKey: 'Fleet.夜爆CI',
    when: canNightAttack,
    needs: (ship) => withNightPersonnel(ship, [nightFighterNeed, nightBomberNeed]),
  },
  {
    id: '夜襲CIC',
    labelKey: 'Fleet.夜襲CIC',
    when: canNightAttack,
    needs: (ship) => withNightPersonnel(ship, [nightFighterNeed, nightPlaneNeed, nightPlaneNeed]),
  },
];

function findAttack(attackId: string): NightAttackDef | undefined {
  for (let i = 0; i < NIGHT_ATTACKS.length; i += 1) {
    if (NIGHT_ATTACKS[i].id === attackId) {
      return NIGHT_ATTACKS[i];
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
 * この艦が搭載できる夜間特殊攻撃
 * 最低限の装備を合法なスロットに分けて載せられるものだけ返す
 */
export function listNightAttacks(
  ship: Ship,
  masters: ItemMaster[],
  canEquip: CanEquip,
  useExpand: boolean,
): NightAttackChoice[] {
  const choices: NightAttackChoice[] = [];
  for (let i = 0; i < NIGHT_ATTACKS.length; i += 1) {
    const attack = NIGHT_ATTACKS[i];
    if (!attack.when(ship)) {
      continue;
    }
    const needs = attack.needs(ship);
    if (!canAssign(needs, ship, masters, canEquip, useExpand)) {
      continue;
    }
    choices.push({ id: attack.id, labelKey: attack.labelKey });
  }
  return choices;
}

function triggers(ship: Ship, attackId: string): boolean {
  const rates = SpecialAttack.getNightBattleSpecialAttackRate(ship, false);
  for (let i = 0; i < rates.length; i += 1) {
    if (rates[i].text === attackId) {
      return true;
    }
  }
  return false;
}

/** 選んだ夜間特殊攻撃が発動しているか */
export function nightAttackTriggers(ship: Ship, attackId: string): boolean {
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

function prefersDGun(attackId: string): boolean {
  return D_GUN_ATTACKS.includes(attackId);
}

function hasDGun(ship: Ship): boolean {
  const equipped = ship.items.concat(ship.exItem);
  for (let i = 0; i < equipped.length; i += 1) {
    if (equipped[i].data.id === D_GUN_KAI3_ID) {
      return true;
    }
  }
  return false;
}

function nightPlaneSlotBonus(ship: Ship, attack: NightAttackDef): number {
  const needs = attack.needs(ship);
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
  return total * NIGHT_PLANE_SLOT_WEIGHT;
}

/**
 * 選んだ夜間特殊攻撃が発動する編成だけを残す
 * 主砲を足すと砲雷CIが主主主CIになる、といった食い替えも発動失敗として落とす
 */
export function constrainNightAttack(goal: AutoEquipGoal, attackId: string): AutoEquipGoal {
  const attack = findAttack(attackId);
  if (!attack) {
    return goal;
  }
  return {
    id: goal.id,
    score: (ship) => {
      const needs = attack.needs(ship);
      const met = triggers(ship, attack.id);
      const missingDGun = prefersDGun(attack.id) && !hasDGun(ship) ? D_GUN_PENALTY : 0;
      return goal.score(ship)
        - (met ? 0 : NIGHT_ATTACK_PENALTY)
        - missingDGun
        + satisfiedCount(ship, needs) * NIGHT_PROGRESS_WEIGHT
        + nightPlaneSlotBonus(ship, attack);
    },
    isRelevant: (master, remodel, ship) => {
      if (goal.isRelevant(master, remodel, ship)) {
        return true;
      }
      if (prefersDGun(attack.id) && master.id === D_GUN_KAI3_ID) {
        return true;
      }
      const needs = attack.needs(ship);
      for (let i = 0; i < needs.length; i += 1) {
        if (needs[i].match(master)) {
          return true;
        }
      }
      return false;
    },
  };
}
