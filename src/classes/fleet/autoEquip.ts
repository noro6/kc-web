import Const from '../const';
import Item from '../item/item';
import ItemBonus, { Bonus } from '../item/ItemBonus';
import ItemMaster from '../item/itemMaster';
import { getLookoutCorrection, LOOKOUT_ID, SKILLED_LOOKOUT_ID } from '../specialAttack';
import Ship from './ship';

/** 速吸・山汐丸・しまね丸。攻撃機を載せると空母式になる */
const CARRIER_SURFACE_IDS = [352, 717, 1008];

const TOP_PER_TYPE = 8;
const BEAM_WIDTH = 32;
const HILL_PASSES = 4;

export type AutoEquipSupply = {
  master: ItemMaster;
  remodel: number;
  count: number;
};

export type CanEquip = (master: ItemMaster, slotIndex: number, remodel: number) => boolean;

export type AutoEquipGoal = {
  id: string;
  score: (ship: Ship) => number;
  isRelevant: (master: ItemMaster, remodel: number, ship: Ship) => boolean;
};

export type AutoEquipResult = {
  improved: boolean;
  items: Item[];
  exItem: Item;
};

type DayBattlePins = {
  ids: Set<number>;
  types: Set<number>;
};

type PreparedSupply = {
  master: ItemMaster;
  remodel: number;
  count: number;
  legal: boolean[];
  solo: number;
  pinned: boolean;
  current: boolean;
};

type SearchState = {
  choices: number[];
  score: number;
  order: number;
};

/**
 * 攻撃機を載せると昼戦が空母式になる艦を含む
 */
export function isCarrierCapable(ship: Ship): boolean {
  return ship.data.isCV || CARRIER_SURFACE_IDS.includes(ship.data.id);
}

function bonusChangesDayPower(bonus: Bonus, carrier: boolean): boolean {
  if (bonus.bonus.firePower) {
    return true;
  }
  return carrier && !!(bonus.bonus.torpedo || bonus.bonus.bomber);
}

function bonusChangesNightPower(bonus: Bonus, nightAir: boolean): boolean {
  if (bonus.bonus.firePower || bonus.bonus.torpedo) {
    return true;
  }
  return nightAir && !!bonus.bonus.bomber;
}

/** 空母夜襲の式に切り替わる艦。装備が揃う前でも夜間機を候補に残す */
function usesAircraftNightPower(ship: Ship): boolean {
  return ship.data.isCV || ship.data.id === 1008;
}

function addIds(target: Set<number>, ids: number[] | undefined) {
  if (!ids) {
    return;
  }
  for (let i = 0; i < ids.length; i += 1) {
    target.add(ids[i]);
  }
}

/**
 * この艦に効き、火力が変わるボーナスの発生源 id と必須 id、種別を集める
 */
function collectPins(ship: Ship, changes: (bonus: Bonus) => boolean): DayBattlePins {
  const ids = new Set<number>();
  const types = new Set<number>();
  const { bonusData } = ItemBonus;

  for (let i = 0; i < bonusData.length; i += 1) {
    const group = bonusData[i];
    const { bonuses } = group;
    if (!bonuses) {
      continue;
    }
    let matched = false;
    for (let j = 0; j < bonuses.length; j += 1) {
      const bonus = bonuses[j];
      if (!Ship.bonusShipMatches(bonus, ship.data) || !changes(bonus)) {
        continue;
      }
      matched = true;
      addIds(ids, bonus.requiresId);
      addIds(ids, bonus.requiresId2);
      const rows = bonus.requiresEquipList;
      if (rows) {
        for (let k = 0; k < rows.length; k += 1) {
          addIds(ids, rows[k].requiresId);
        }
      }
    }
    if (!matched) {
      continue;
    }
    addIds(ids, group.ids);
    const groupTypes = group.types;
    if (groupTypes) {
      for (let j = 0; j < groupTypes.length; j += 1) {
        types.add(groupTypes[j]);
      }
    }
  }

  return { ids, types };
}

/**
 * この艦に効き、砲戦火力が変わるボーナスの発生源 id と必須 id、種別を集める
 */
export function collectDayBattlePins(ship: Ship): DayBattlePins {
  const carrier = isCarrierCapable(ship);
  return collectPins(ship, (bonus) => bonusChangesDayPower(bonus, carrier));
}

/** 夜戦火力が変わるボーナス。火力と雷装、空母夜襲では爆装も見る */
export function collectNightBattlePins(ship: Ship): DayBattlePins {
  const nightAir = usesAircraftNightPower(ship);
  return collectPins(ship, (bonus) => bonusChangesNightPower(bonus, nightAir));
}

export function createDayBattleFirePowerGoal(ship: Ship): AutoEquipGoal {
  const pins = collectDayBattlePins(ship);
  return {
    id: 'dayBattleFirePower',
    score: (value) => value.baseDayBattleFirePower,
    isRelevant: (master, remodel, target) => {
      if (pins.ids.has(master.id) || pins.types.has(master.apiTypeId)) {
        return true;
      }
      if (master.apiTypeId === 11) {
        return true;
      }
      if (master.fire > 0) {
        return true;
      }
      if (isCarrierCapable(target) && (master.torpedo > 0 || master.bomber > 0)) {
        return true;
      }
      return new Item({ master, remodel }).bonusFire > 0;
    },
  };
}

/** 表示雷装。艦の素雷装と装備雷装、装備ボーナスを含む */
export function createTorpedoGoal(ship: Ship): AutoEquipGoal {
  const pins = collectPins(ship, (bonus) => !!bonus.bonus.torpedo);
  return {
    id: 'torpedo',
    score: (value) => value.displayStatus.torpedo,
    isRelevant: (master) => {
      if (pins.ids.has(master.id) || pins.types.has(master.apiTypeId)) {
        return true;
      }
      return master.torpedo > 0;
    },
  };
}

/** 戦闘糧食。TPはあるが、最大化の対象にしない */
const RATION_TYPE = 43;

/** 表示TPに入る装備。戦闘糧食は除く */
const TRANSPORT_TYPES = [24, 30, 46];

export function isTransportItem(master: ItemMaster): boolean {
  return TRANSPORT_TYPES.includes(master.apiTypeId);
}

function rationTransport(ship: Ship): number {
  const items = ship.items.concat(ship.exItem);
  let total = 0;
  for (let i = 0; i < items.length; i += 1) {
    if (items[i].data.apiTypeId === RATION_TYPE) {
      total += items[i].tp;
    }
  }
  return total;
}

/** 表示TP。艦種の素TPと、戦闘糧食以外の装備TP */
export function createTransportGoal(_ship: Ship): AutoEquipGoal {
  return {
    id: 'tp',
    score: (value) => value.tp - rationTransport(value),
    isRelevant: (master) => isTransportItem(master),
  };
}

/** 表示爆装。装備爆装と装備ボーナスを含む */
export function createBomberGoal(ship: Ship): AutoEquipGoal {
  const pins = collectPins(ship, (bonus) => !!bonus.bonus.bomber);
  return {
    id: 'bomber',
    score: (value) => value.displayStatus.bomber,
    isRelevant: (master) => {
      if (pins.ids.has(master.id) || pins.types.has(master.apiTypeId)) {
        return true;
      }
      return master.bomber > 0;
    },
  };
}

export function createNightBattleFirePowerGoal(ship: Ship): AutoEquipGoal {
  const pins = collectNightBattlePins(ship);
  return {
    id: 'nightBattleFirePower',
    score: (value) => value.nightBattleFirePower,
    isRelevant: (master, remodel, target) => {
      if (pins.ids.has(master.id) || pins.types.has(master.apiTypeId)) {
        return true;
      }
      if (master.fire > 0 || master.torpedo > 0) {
        return true;
      }
      if (usesAircraftNightPower(target) && (master.isNightAircraftItem || master.id === 258 || master.id === 259)) {
        return true;
      }
      return new Item({ master, remodel }).bonusNightFire > 0;
    },
  };
}

export type AutoEquipGoalChoice = {
  id: string;
  labelKey: string;
};

export type AutoEquipRequirement = {
  id: string;
  types: number[];
  /** アイコン種別。夜間偵察機は水上偵察機と同じ装備種別なので、こちらで分ける */
  iconTypes?: number[];
  labelKey: string;
  /** 装備一覧の種別アイコン img/type/type{iconId}.png */
  iconId: number;
  /** 省略時は type{iconId}.png。夜間偵察機は icon50.png */
  iconFile?: string;
};

export type AutoEquipGroup = {
  types: number[];
  iconTypes: number[];
};

/** ダイアログの目標。増やすときは id と生成関数を足す */
export const AUTO_EQUIP_GOALS: AutoEquipGoalChoice[] = [
  { id: 'dayBattleFirePower', labelKey: 'Common.砲戦火力' },
  { id: 'nightBattleFirePower', labelKey: 'Common.夜戦火力' },
];

/** 空母・軽空母・装甲空母。雷装と爆装を加え、砲戦火力も残す */
export const CARRIER_AUTO_EQUIP_GOALS: AutoEquipGoalChoice[] = [
  { id: 'torpedo', labelKey: 'Common.雷装' },
  { id: 'bomber', labelKey: 'Common.爆装' },
  { id: 'dayBattleFirePower', labelKey: 'Common.砲戦火力' },
  { id: 'nightBattleFirePower', labelKey: 'Common.夜戦火力' },
];

/** 目標より優先して、各グループから1つは載せる。並びは装備一覧の種別順 */
export const AUTO_EQUIP_REQUIREMENTS: AutoEquipRequirement[] = [
  { id: 'fighter', types: [6, 56], labelKey: 'EType.艦戦', iconId: 6 },
  { id: 'recon', types: [10], labelKey: 'EType.水上偵察機', iconId: 10 },
  {
    id: 'nightRecon', types: [], iconTypes: [50], labelKey: 'EType.夜間偵察機', iconId: 50, iconFile: 'icon50',
  },
  { id: 'seaplaneBomber', types: [11], labelKey: 'EType.水上爆撃機', iconId: 1100 },
  { id: 'seaplaneFighter', types: [45], labelKey: 'EType.水上戦闘機', iconId: 4500 },
  { id: 'radar', types: [12, 13], labelKey: 'EType.電探', iconId: 12 },
  { id: 'sonar', types: [14], labelKey: 'EType.ソナー', iconId: 14 },
  {
    id: 'depthCharge', types: [], iconTypes: [1700], labelKey: 'EType.爆雷', iconId: 1700, iconFile: 'icon1700',
  },
  {
    id: 'depthChargeLauncher', types: [], iconTypes: [17], labelKey: 'EType.爆雷投射機', iconId: 17, iconFile: 'icon17',
  },
  { id: 'type3Shell', types: [18], labelKey: 'EType.三式弾', iconId: 18 },
  { id: 'apShell', types: [19], labelKey: 'EType.徹甲弾', iconId: 19 },
  { id: 'damageControl', types: [23], labelKey: 'EType.応急修理要員', iconId: 23 },
  { id: 'landing', types: [24, 30, 46, 52], labelKey: 'EType.上陸用舟艇', iconId: 24 },
  { id: 'searchlight', types: [29, 42], labelKey: 'EType.探照灯', iconId: 29 },
  { id: 'starShell', types: [33], labelKey: 'EType.照明弾', iconId: 33 },
  { id: 'lookout', types: [39], labelKey: 'EType.見張員', iconId: 39 },
];

const GOAL_FACTORIES: { [key: string]: (ship: Ship) => AutoEquipGoal } = {
  dayBattleFirePower: createDayBattleFirePowerGoal,
  nightBattleFirePower: createNightBattleFirePowerGoal,
  torpedo: createTorpedoGoal,
  bomber: createBomberGoal,
  tp: createTransportGoal,
};

/** 大発・ドラム缶・内火艇を、どれか1つでも載せられるか。戦闘糧食は数えない */
export function canEquipTransport(
  ship: Ship,
  masters: ItemMaster[],
  canEquip: CanEquip,
  useExpand: boolean,
): boolean {
  const slots: number[] = [];
  for (let i = 0; i < ship.items.length; i += 1) {
    slots.push(i);
  }
  if (useExpand) {
    slots.push(Const.EXPAND_SLOT_INDEX);
  }
  for (let i = 0; i < masters.length; i += 1) {
    const master = masters[i];
    if (!master.id || master.isEnemyItem || !isTransportItem(master)) {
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

/** この艦の最大化項目。TPは、対象装備を載せられる艦だけに出す */
export function goalsForShip(
  ship: Ship,
  masters: ItemMaster[],
  canEquip: CanEquip,
  useExpand: boolean,
): AutoEquipGoalChoice[] {
  const goals = ship.data.isCV ? CARRIER_AUTO_EQUIP_GOALS : AUTO_EQUIP_GOALS;
  if (!canEquipTransport(ship, masters, canEquip, useExpand)) {
    return goals.concat();
  }
  return goals.concat({ id: 'tp', labelKey: 'Common.TP' });
}

const MISSING_GROUP_PENALTY = 1000000;

/** 砲戦火力の差より小さい。指定した艦載機を、同点なら搭載数の多い枠へ寄せる */
const SLOT_CAPACITY_WEIGHT = 1e-6;

/** 搭載数の1より小さい。指定装備を、同点なら後ろの枠へ寄せる */
const REAR_SLOT_WEIGHT = 1e-8;

export function createAutoEquipGoal(goalId: string, ship: Ship): AutoEquipGoal {
  const create = GOAL_FACTORIES[goalId] ?? createDayBattleFirePowerGoal;
  return create(ship);
}

function normalizeGroups(groups: Array<number[] | AutoEquipGroup>): AutoEquipGroup[] {
  const normalized: AutoEquipGroup[] = [];
  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    if (Array.isArray(group)) {
      normalized.push({ types: group, iconTypes: [] });
    } else {
      normalized.push(group);
    }
  }
  return normalized;
}

function matchesGroup(apiTypeId: number, iconTypeId: number, group: AutoEquipGroup): boolean {
  if (group.types.includes(apiTypeId)) {
    return true;
  }
  return group.iconTypes.includes(iconTypeId);
}

/** 指定した必須装備が1つ載っているか */
export function shipHasRequirement(ship: Ship, requirement: AutoEquipRequirement): boolean {
  const group: AutoEquipGroup = {
    types: requirement.types,
    iconTypes: requirement.iconTypes ? requirement.iconTypes : [],
  };
  const equipped = ship.items.concat(ship.exItem);
  for (let i = 0; i < equipped.length; i += 1) {
    const item = equipped[i];
    if (item.data.id && matchesGroup(item.data.apiTypeId, item.data.iconTypeId, group)) {
      return true;
    }
  }
  return false;
}

function missingGroupCount(ship: Ship, groups: AutoEquipGroup[]): number {
  const equipped = ship.items.concat(ship.exItem);
  let missing = 0;
  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    let found = false;
    for (let j = 0; j < equipped.length; j += 1) {
      const item = equipped[j];
      if (item.data.id && matchesGroup(item.data.apiTypeId, item.data.iconTypeId, group)) {
        found = true;
        break;
      }
    }
    if (!found) {
      missing += 1;
    }
  }
  return missing;
}

function isSmallSlotPlane(type: number): boolean {
  return type === 6 || type === 56;
}

function prefersSmallSlot(group: AutoEquipGroup): boolean {
  if (!group.types.length) {
    return false;
  }
  for (let i = 0; i < group.types.length; i += 1) {
    if (!isSmallSlotPlane(group.types[i])) {
      return false;
    }
  }
  return true;
}

function prefersLargeSlot(group: AutoEquipGroup): boolean {
  for (let i = 0; i < group.types.length; i += 1) {
    const type = group.types[i];
    if (!Const.PLANE_TYPES.includes(type) || isSmallSlotPlane(type)) {
      return false;
    }
  }
  return group.iconTypes.includes(50) || group.types.length > 0;
}

/** 指定グループのうち艦載機が載っている、いちばん搭載数の多い枠 */
function largeSlotBonus(ship: Ship, groups: AutoEquipGroup[]): number {
  let capacity = 0;
  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    if (!prefersLargeSlot(group)) {
      continue;
    }
    let best = 0;
    for (let slot = 0; slot < ship.items.length; slot += 1) {
      const equipped = ship.items[slot];
      if (!equipped.data.id || !matchesGroup(equipped.data.apiTypeId, equipped.data.iconTypeId, group)) {
        continue;
      }
      const size = ship.slots[slot] ?? 0;
      if (size > best) {
        best = size;
      }
    }
    capacity += best;
  }
  return capacity * SLOT_CAPACITY_WEIGHT;
}

/** 指定した艦戦が載っている、搭載数の少ない枠を優先する */
function smallSlotBonus(ship: Ship, groups: AutoEquipGroup[]): number {
  let maxSlot = 0;
  for (let slot = 0; slot < ship.slots.length; slot += 1) {
    const size = ship.slots[slot] ?? 0;
    if (size > maxSlot) {
      maxSlot = size;
    }
  }
  let saved = 0;
  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    if (!prefersSmallSlot(group)) {
      continue;
    }
    let best = 0;
    for (let slot = 0; slot < ship.items.length; slot += 1) {
      const equipped = ship.items[slot];
      if (!equipped.data.id || !matchesGroup(equipped.data.apiTypeId, equipped.data.iconTypeId, group)) {
        continue;
      }
      const room = maxSlot - (ship.slots[slot] ?? 0);
      if (room > best) {
        best = room;
      }
    }
    saved += best;
  }
  return saved * SLOT_CAPACITY_WEIGHT;
}

/** 指定グループが載っている、いちばん後ろの通常スロット */
function rearSlotBonus(ship: Ship, groups: AutoEquipGroup[]): number {
  let indexSum = 0;
  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    if (prefersSmallSlot(group)) {
      continue;
    }
    let best = -1;
    for (let slot = 0; slot < ship.items.length; slot += 1) {
      const equipped = ship.items[slot];
      if (!equipped.data.id || !matchesGroup(equipped.data.apiTypeId, equipped.data.iconTypeId, group)) {
        continue;
      }
      if (slot > best) {
        best = slot;
      }
    }
    if (best >= 0) {
      indexSum += best;
    }
  }
  return indexSum * REAR_SLOT_WEIGHT;
}

/**
 * 各グループから1つ載っていない分だけ大きく減点する
 * 火力が低くても、指定種別は目標より先に残る
 * 指定した艦載機は、火力が同じなら搭載数の多い枠を優先する
 * 指定した艦戦は、火力が同じなら搭載数の少ない枠を優先する
 * 指定装備は、火力が同じなら載せられるいちばん後ろの枠へ寄せる
 */
export function constrainGoal(goal: AutoEquipGoal, groups: Array<number[] | AutoEquipGroup>): AutoEquipGoal {
  const normalized = normalizeGroups(groups);
  if (!normalized.length) {
    return goal;
  }
  return {
    id: goal.id,
    score: (ship) => goal.score(ship)
      - missingGroupCount(ship, normalized) * MISSING_GROUP_PENALTY
      + largeSlotBonus(ship, normalized)
      + smallSlotBonus(ship, normalized)
      + rearSlotBonus(ship, normalized),
    isRelevant: (master, remodel, ship) => {
      if (goal.isRelevant(master, remodel, ship)) {
        return true;
      }
      return normalized.some((group) => matchesGroup(master.apiTypeId, master.iconTypeId, group));
    },
  };
}

/**
 * 所持反映 ON なら残数、OFF なら図鑑の自軍装備を改修 0・個数無制限で返す。敵装備は候補にしない
 * used は対象艦の現装備を戻したあとの、他で使用中の id と改修
 */
export function buildAutoEquipSupplies(
  masters: ItemMaster[],
  stockMode: boolean,
  stocks: { id: number; num: number[] }[],
  used: { id: number; remodel: number }[],
): AutoEquipSupply[] {
  if (!stockMode) {
    const unlimited: AutoEquipSupply[] = [];
    for (let i = 0; i < masters.length; i += 1) {
      const master = masters[i];
      if (!master.id || master.isEnemyItem) {
        continue;
      }
      unlimited.push({ master, remodel: 0, count: Number.POSITIVE_INFINITY });
    }
    return unlimited;
  }

  const masterById = new Map<number, ItemMaster>();
  for (let i = 0; i < masters.length; i += 1) {
    masterById.set(masters[i].id, masters[i]);
  }
  const usedByKey = new Map<string, number>();
  for (let i = 0; i < used.length; i += 1) {
    const key = `${used[i].id}:${used[i].remodel}`;
    usedByKey.set(key, (usedByKey.get(key) ?? 0) + 1);
  }

  const supplies: AutoEquipSupply[] = [];
  for (let i = 0; i < stocks.length; i += 1) {
    const stock = stocks[i];
    const master = masterById.get(stock.id);
    if (!master || master.isEnemyItem) {
      continue;
    }
    for (let remodel = 0; remodel <= 10; remodel += 1) {
      const owned = stock.num[remodel] ?? 0;
      if (!owned) {
        continue;
      }
      const count = owned - (usedByKey.get(`${stock.id}:${remodel}`) ?? 0);
      if (count > 0) {
        supplies.push({ master, remodel, count });
      }
    }
  }
  return supplies;
}

function targetSlots(ship: Ship): number[] {
  const slots: number[] = [];
  for (let i = 0; i < ship.items.length; i += 1) {
    slots.push(i);
  }
  if (ship.releaseExpand) {
    slots.push(Const.EXPAND_SLOT_INDEX);
  }
  return slots;
}

function itemAt(ship: Ship, slot: number): Item {
  if (slot === Const.EXPAND_SLOT_INDEX) {
    return ship.exItem;
  }
  return ship.items[slot];
}

function placedItem(master: ItemMaster | undefined, remodel: number, fullSlot: number): Item {
  if (!master) {
    return new Item({ slot: fullSlot });
  }
  return new Item({ master, remodel, slot: fullSlot });
}

function compareSolo(a: PreparedSupply, b: PreparedSupply): number {
  if (b.solo !== a.solo) {
    return b.solo - a.solo;
  }
  if (a.master.id !== b.master.id) {
    return a.master.id - b.master.id;
  }
  return b.remodel - a.remodel;
}

function preferState(a: SearchState, b: SearchState): number {
  if (b.score !== a.score) {
    return b.score - a.score;
  }
  return a.order - b.order;
}

function unchangedResult(ship: Ship): AutoEquipResult {
  return { improved: false, items: ship.items, exItem: ship.exItem };
}

function soloScore(ship: Ship, master: ItemMaster, remodel: number, slot: number, goal: AutoEquipGoal): number {
  const items = ship.items.map((existing) => new Item({ slot: existing.fullSlot }));
  let exItem = new Item();
  if (slot === Const.EXPAND_SLOT_INDEX) {
    exItem = new Item({ master, remodel });
  } else {
    items[slot] = new Item({ master, remodel, slot: ship.slots[slot] ?? 0 });
  }
  return goal.score(new Ship({ ship, items, exItem }));
}

function prepareSupplies(
  ship: Ship,
  supplies: AutoEquipSupply[],
  goal: AutoEquipGoal,
  canEquip: CanEquip,
  slots: number[],
  pins: DayBattlePins,
): PreparedSupply[] {
  const currentKeys = new Set<string>();
  for (let i = 0; i < slots.length; i += 1) {
    const equipped = itemAt(ship, slots[i]);
    if (equipped.data.id) {
      currentKeys.add(`${equipped.data.id}:${equipped.remodel}`);
    }
  }

  const prepared: PreparedSupply[] = [];
  for (let i = 0; i < supplies.length; i += 1) {
    const supply = supplies[i];
    if (!supply.master.id || supply.count <= 0) {
      continue;
    }
    const key = `${supply.master.id}:${supply.remodel}`;
    const current = currentKeys.has(key);
    if (!current && !goal.isRelevant(supply.master, supply.remodel, ship)) {
      continue;
    }
    const legal = slots.map((slot) => canEquip(supply.master, slot, supply.remodel));
    if (!legal.some((ok) => ok)) {
      continue;
    }
    const slotPos = legal.findIndex((ok) => ok);
    prepared.push({
      master: supply.master,
      remodel: supply.remodel,
      count: supply.count,
      legal,
      solo: soloScore(ship, supply.master, supply.remodel, slots[slotPos], goal),
      pinned: pins.ids.has(supply.master.id),
      current,
    });
  }
  return prepared;
}

/**
 * ビーム用。種別の素点上位は、ボーナス id が多くても落とさない
 */
function capCandidates(prepared: PreparedSupply[]): PreparedSupply[] {
  const byType = new Map<number, PreparedSupply[]>();
  for (let i = 0; i < prepared.length; i += 1) {
    const row = prepared[i];
    const list = byType.get(row.master.apiTypeId) ?? [];
    list.push(row);
    byType.set(row.master.apiTypeId, list);
  }

  const leaders: PreparedSupply[] = [];
  const pinnedRows: PreparedSupply[] = [];
  const seen = new Set<PreparedSupply>();
  const take = (row: PreparedSupply, into: PreparedSupply[]) => {
    if (seen.has(row)) {
      return;
    }
    seen.add(row);
    into.push(row);
  };
  byType.forEach((list) => {
    list.sort(compareSolo);
    const limit = Math.min(TOP_PER_TYPE, list.length);
    for (let i = 0; i < limit; i += 1) {
      take(list[i], leaders);
    }
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].pinned || list[i].current) {
        take(list[i], pinnedRows);
      }
    }
  });
  return leaders.concat(pinnedRows);
}

function createEvaluator(
  ship: Ship,
  slots: number[],
  candidates: PreparedSupply[],
  goal: AutoEquipGoal,
): (choices: number[]) => number {
  const cache = new Map<string, number>();
  return (choices) => {
    const key = choices.join(',');
    const hit = cache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const items: Item[] = [];
    for (let i = 0; i < ship.items.length; i += 1) {
      const pos = slots.indexOf(i);
      const choice = pos >= 0 ? choices[pos] : -1;
      const cand = choice >= 0 ? candidates[choice] : undefined;
      items.push(placedItem(cand?.master, cand?.remodel ?? 0, ship.slots[i] ?? ship.items[i].fullSlot));
    }
    let { exItem } = ship;
    const exPos = slots.indexOf(Const.EXPAND_SLOT_INDEX);
    if (exPos >= 0) {
      const choice = choices[exPos];
      const cand = choice >= 0 ? candidates[choice] : undefined;
      exItem = placedItem(cand?.master, cand?.remodel ?? 0, 0);
    }
    const score = goal.score(new Ship({ ship, items, exItem }));
    cache.set(key, score);
    return score;
  };
}

function usedCount(choices: number[], candIndex: number, exceptPos = -1): number {
  let used = 0;
  for (let i = 0; i < choices.length; i += 1) {
    if (i !== exceptPos && choices[i] === candIndex) {
      used += 1;
    }
  }
  return used;
}

function usedCountExcept(choices: number[], candIndex: number, exceptA: number, exceptB: number): number {
  let used = 0;
  for (let i = 0; i < choices.length; i += 1) {
    if (i !== exceptA && i !== exceptB && choices[i] === candIndex) {
      used += 1;
    }
  }
  return used;
}

function dedupeStates(states: SearchState[]): SearchState[] {
  const seen = new Map<string, SearchState>();
  for (let i = 0; i < states.length; i += 1) {
    const state = states[i];
    const key = state.choices.join(',');
    const prev = seen.get(key);
    if (!prev || preferState(state, prev) < 0) {
      seen.set(key, state);
    }
  }
  const unique: SearchState[] = [];
  seen.forEach((state) => unique.push(state));
  unique.sort(preferState);
  return unique;
}

function seedCurrent(ship: Ship, slots: number[], candidates: PreparedSupply[]): number[] | undefined {
  const choices = slots.map(() => -1);
  const used = candidates.map(() => 0);
  for (let pos = 0; pos < slots.length; pos += 1) {
    const equipped = itemAt(ship, slots[pos]);
    if (!equipped.data.id) {
      continue;
    }
    let found = -1;
    for (let c = 0; c < candidates.length; c += 1) {
      const cand = candidates[c];
      if (cand.master.id !== equipped.data.id || cand.remodel !== equipped.remodel) {
        continue;
      }
      if (used[c] >= cand.count || !cand.legal[pos]) {
        continue;
      }
      found = c;
      break;
    }
    if (found < 0) {
      return undefined;
    }
    choices[pos] = found;
    used[found] += 1;
  }
  return choices;
}

/**
 * 1枠ずつの入れ替えでは届かない、装備同士の枠交換
 * 火力が落ちないときだけ動かし、指定した艦載機を大きい枠へ移す
 */
function swapChoices(
  best: SearchState,
  candidates: PreparedSupply[],
  evaluate: (choices: number[]) => number,
): SearchState {
  let current = best;
  const count = current.choices.length;
  for (let a = 0; a < count; a += 1) {
    for (let b = a + 1; b < count; b += 1) {
      const choiceA = current.choices[a];
      const choiceB = current.choices[b];
      if (choiceA === choiceB) {
        continue;
      }
      if (choiceA >= 0 && !candidates[choiceA].legal[b]) {
        continue;
      }
      if (choiceB >= 0 && !candidates[choiceB].legal[a]) {
        continue;
      }
      const choices = current.choices.slice();
      choices[a] = choiceB;
      choices[b] = choiceA;
      const score = evaluate(choices);
      if (score > current.score) {
        current = { choices, score, order: current.order };
      }
    }
  }
  return current;
}

/**
 * 1枠の入れ替えでは届かない移動
 * ある枠の装備を別の枠へずらし、空いた枠に別の装備を入れる
 * 増設枠の装備が通常枠を塞ぎ、通常枠にしか置けない必須装備が載らないときに使う
 */
function relocateChoices(
  best: SearchState,
  candidates: PreparedSupply[],
  evaluate: (choices: number[]) => number,
): SearchState {
  const base = best;
  let current = best;
  const count = base.choices.length;
  for (let a = 0; a < count; a += 1) {
    const displaced = base.choices[a];
    if (displaced < 0) {
      continue;
    }
    for (let b = 0; b < count; b += 1) {
      if (b === a || !candidates[displaced].legal[b]) {
        continue;
      }
      for (let candIndex = 0; candIndex < candidates.length; candIndex += 1) {
        if (candIndex === displaced) {
          continue;
        }
        const cand = candidates[candIndex];
        if (!cand.legal[a] || usedCountExcept(base.choices, candIndex, a, b) >= cand.count) {
          continue;
        }
        if (usedCountExcept(base.choices, displaced, a, b) >= candidates[displaced].count) {
          continue;
        }
        const choices = base.choices.slice();
        choices[a] = candIndex;
        choices[b] = displaced;
        const score = evaluate(choices);
        if (score > current.score) {
          current = { choices, score, order: base.order };
        }
      }
    }
  }
  return current;
}

function hillClimb(
  start: SearchState,
  candidates: PreparedSupply[],
  evaluate: (choices: number[]) => number,
): SearchState {
  let best = start;
  for (let pass = 0; pass < HILL_PASSES; pass += 1) {
    let improved = false;
    for (let pos = 0; pos < best.choices.length; pos += 1) {
      for (let candIndex = -1; candIndex < candidates.length; candIndex += 1) {
        if (candIndex === best.choices[pos]) {
          continue;
        }
        if (candIndex >= 0) {
          const cand = candidates[candIndex];
          if (!cand.legal[pos] || usedCount(best.choices, candIndex, pos) >= cand.count) {
            continue;
          }
        }
        const choices = best.choices.slice();
        choices[pos] = candIndex;
        const score = evaluate(choices);
        if (score > best.score) {
          best = { choices, score, order: best.order };
          improved = true;
        }
      }
    }
    const swapped = swapChoices(best, candidates, evaluate);
    if (swapped.score > best.score) {
      best = swapped;
      improved = true;
    }
    if (!improved) {
      break;
    }
  }
  return best;
}

function remapChoices(choices: number[], from: PreparedSupply[], to: PreparedSupply[]): number[] {
  const mapped: number[] = [];
  for (let i = 0; i < choices.length; i += 1) {
    const index = choices[i];
    mapped.push(index < 0 ? -1 : to.indexOf(from[index]));
  }
  return mapped;
}

/** 目標スコアの差より小さい。同点の装備は種別ごとの素点で選ぶ */
const EQUIPMENT_TIEBREAK_WEIGHT = 1e-6;

/** 水上爆撃機と夜間艦爆の火力差。射撃回避の差より小さく、装備の素点に埋もれない */
const SEAPLANE_BOMBER_DAY_WEIGHT = 1e-10;

const SEAPLANE_BOMBER_TYPE = 11;

/** 夜間艦爆のアイコン */
const NIGHT_DIVE_BOMBER_ICON = 58;

/** 空母の艦戦を少ない枠へ、艦攻と艦爆を多い枠へ寄せる。装備の素点より小さい */
const CARRIER_SLOT_SIZE_WEIGHT = 1e-10;

/** 攻撃機を第1スロットへ寄せる。枠サイズの差より大きく、装備の素点より小さい */
const CARRIER_FIRST_SLOT_WEIGHT = 1e-7;

/** 枠位置の補正より小さい。これ未満の差は点数が同じとみなす */
const PLACEMENT_TIE_EPSILON = 1e-12;

function packStats(values: number[]): number {
  let packed = 0;
  let scale = 1;
  for (let i = 0; i < values.length; i += 1) {
    packed += values[i] / scale;
    scale *= 1000;
  }
  return packed;
}

/**
 * 目標値が同じときの装備の強さ
 * 主砲は火力、魚雷・艦攻・特殊潜航艇は雷装、艦爆は爆装、対潜装備は対潜
 * 偵察機は命中それから索敵、戦闘機は出撃対空、電探は命中、機銃は対空
 * 水上爆撃機は射撃回避、爆装、対空。砲戦火力はその次で、艦全体の差分を別で足す
 * 夜間艦爆は射撃回避、爆装。火力はその次で、艦全体の差分を別で足す
 * 見張員は夜戦カットインの見張員補正が高い方
 */
function itemStatRank(item: Item, ship: Ship): number {
  const { data } = item;
  const type = data.apiTypeId;
  if (data.id === LOOKOUT_ID || data.id === SKILLED_LOOKOUT_ID) {
    return getLookoutCorrection(ship.data.type, [data.id]);
  }
  if (type === 1 || type === 2 || type === 3) {
    return packStats([item.actualFire]);
  }
  if (type === 5 || type === 32 || type === 8 || type === 22) {
    return packStats([item.actualTorpedo]);
  }
  if (type === SEAPLANE_BOMBER_TYPE) {
    return data.avoidId * 1e4
      + item.actualBomber * 100
      + item.actualAntiAir * 0.1
      + item.actualTorpedo * 1e-6
      + item.actualAccuracy * 1e-9
      + item.actualAsw * 1e-12
      + item.actualArmor * 1e-15;
  }
  if (data.iconTypeId === NIGHT_DIVE_BOMBER_ICON) {
    return data.avoidId * 1e4 + item.actualBomber * 100;
  }
  if (type === 7) {
    return packStats([item.actualBomber]);
  }
  if (type === 14 || type === 15 || type === 40) {
    return packStats([item.actualAsw]);
  }
  if (data.isRecon) {
    return packStats([item.actualAccuracy, item.actualScout]);
  }
  if (data.isFighter) {
    return packStats([item.actualAntiAir]);
  }
  if (type === 12 || type === 13) {
    return packStats([item.actualAccuracy]);
  }
  if (type === 21) {
    return packStats([data.antiAir + item.bonusAntiAir]);
  }
  return packStats([
    item.actualFire,
    item.actualTorpedo,
    item.actualBomber,
    item.actualAccuracy,
    item.actualAsw,
    item.actualArmor,
  ]);
}

function equipmentTiebreak(ship: Ship): number {
  const equipped = ship.items.concat(ship.exItem);
  let total = 0;
  for (let i = 0; i < equipped.length; i += 1) {
    if (!equipped[i].data.id) {
      continue;
    }
    total += itemStatRank(equipped[i], ship);
  }
  return total * EQUIPMENT_TIEBREAK_WEIGHT;
}

function isSeaplaneBomberItem(item: Item): boolean {
  return item.data.apiTypeId === SEAPLANE_BOMBER_TYPE;
}

function isNightDiveBomberItem(item: Item): boolean {
  return item.data.iconTypeId === NIGHT_DIVE_BOMBER_ICON;
}

/** 条件に合う機体を空にした艦。1つもなければそのまま */
function shipWithoutMatchedItems(ship: Ship, match: (item: Item) => boolean): Ship {
  let found = false;
  const items = ship.items.map((item) => {
    if (item.data.id && match(item)) {
      found = true;
      return new Item({ slot: item.fullSlot });
    }
    return item;
  });
  let { exItem } = ship;
  if (exItem.data.id && match(exItem)) {
    found = true;
    exItem = new Item();
  }
  if (!found) {
    return ship;
  }
  return new Ship({ ship, items, exItem });
}

/**
 * 砲戦火力が目標のとき、水上爆撃機と夜間艦爆の火力差は射撃回避などの後に回す
 * 夜戦火力が目標のとき、夜間艦爆の火力差も同じように後へ回す
 * ほかの目標では、同点のときの次点として水上爆撃機の砲戦火力差だけ足す
 */
function applySeaplaneBomberOrder(goal: AutoEquipGoal, ship: Ship): number {
  if (goal.id === 'dayBattleFirePower') {
    const replaced = shipWithoutMatchedItems(ship, (item) => isSeaplaneBomberItem(item) || isNightDiveBomberItem(item));
    const marginal = ship.baseDayBattleFirePower - replaced.baseDayBattleFirePower;
    return goal.score(ship) - marginal + marginal * SEAPLANE_BOMBER_DAY_WEIGHT;
  }
  let score = goal.score(ship);
  if (goal.id === 'nightBattleFirePower') {
    const replaced = shipWithoutMatchedItems(ship, isNightDiveBomberItem);
    const marginal = ship.nightBattleFirePower - replaced.nightBattleFirePower;
    score = score - marginal + marginal * SEAPLANE_BOMBER_DAY_WEIGHT;
  }
  const seaplane = shipWithoutMatchedItems(ship, isSeaplaneBomberItem);
  const dayMarginal = ship.baseDayBattleFirePower - seaplane.baseDayBattleFirePower;
  return score + dayMarginal * SEAPLANE_BOMBER_DAY_WEIGHT;
}

function isCarrierAttacker(type: number): boolean {
  return type === 7 || type === 8 || type === 57;
}

/** 空母の艦載機を、艦戦は少ない枠、艦攻と艦爆は多い枠、攻撃機は第1スロットへ寄せる */
function carrierSlotPlacement(ship: Ship): number {
  if (!ship.data.isCV) {
    return 0;
  }
  let maxSlot = 0;
  for (let slot = 0; slot < ship.slots.length; slot += 1) {
    const size = ship.slots[slot] ?? 0;
    if (size > maxSlot) {
      maxSlot = size;
    }
  }
  let bonus = 0;
  let hasAttacker = false;
  for (let slot = 0; slot < ship.items.length; slot += 1) {
    const equipped = ship.items[slot];
    if (!equipped.data.id) {
      continue;
    }
    const size = ship.slots[slot] ?? 0;
    const type = equipped.data.apiTypeId;
    if (type === 6) {
      bonus += (maxSlot - size) * CARRIER_SLOT_SIZE_WEIGHT;
    } else if (type === 7 || type === 8) {
      bonus += size * CARRIER_SLOT_SIZE_WEIGHT;
    }
    if (isCarrierAttacker(type)) {
      hasAttacker = true;
    }
  }
  const first = ship.items[0];
  if (hasAttacker && first && first.data.id && isCarrierAttacker(first.data.apiTypeId)) {
    bonus += CARRIER_FIRST_SLOT_WEIGHT;
  }
  return bonus;
}

function withEquipmentTiebreak(goal: AutoEquipGoal): AutoEquipGoal {
  return {
    id: goal.id,
    score: (ship) => applySeaplaneBomberOrder(goal, ship) + equipmentTiebreak(ship) + carrierSlotPlacement(ship),
    isRelevant: (master, remodel, ship) => goal.isRelevant(master, remodel, ship),
  };
}

/**
 * 探索する枠に載っている改修済み装備を候補へ戻す
 * 所持反映 OFF の候補は改修 0 だけなので、これがないと条件を足したときに改修が外れる
 * 数は載っている分まで。在庫の残数の方が多ければ、そちらを使う
 */
function includeEquippedSupplies(ship: Ship, supplies: AutoEquipSupply[]): AutoEquipSupply[] {
  const slots = targetSlots(ship);
  const equipped = new Map<string, AutoEquipSupply>();
  for (let i = 0; i < slots.length; i += 1) {
    const item = itemAt(ship, slots[i]);
    if (!item.data.id || item.data.isEnemyItem || item.remodel <= 0) {
      continue;
    }
    const key = `${item.data.id}:${item.remodel}`;
    const row = equipped.get(key);
    if (row) {
      row.count += 1;
    } else {
      equipped.set(key, { master: item.data, remodel: item.remodel, count: 1 });
    }
  }
  if (!equipped.size) {
    return supplies;
  }

  const next = supplies.concat();
  equipped.forEach((row, key) => {
    const index = next.findIndex((supply) => `${supply.master.id}:${supply.remodel}` === key);
    if (index < 0) {
      next.push(row);
      return;
    }
    if (next[index].count < row.count) {
      next[index] = {
        master: next[index].master,
        remodel: next[index].remodel,
        count: row.count,
      };
    }
  });
  return next;
}

function isMainGun(master: ItemMaster): boolean {
  const type = master.apiTypeId;
  return type === 1 || type === 2 || type === 3;
}

function slotCapacity(ship: Ship, slot: number): number {
  if (slot === Const.EXPAND_SLOT_INDEX) {
    return 0;
  }
  return ship.slots[slot] ?? 0;
}

/**
 * 点数が同じなら主砲を上の枠へ寄せる
 * 艦載機が別の搭載数の枠へ移る交換はしない
 */
function preferMainGunsForward(
  best: SearchState,
  candidates: PreparedSupply[],
  slots: number[],
  ship: Ship,
  evaluate: (choices: number[]) => number,
): SearchState {
  let current = best;
  const count = current.choices.length;
  let moved = true;
  while (moved) {
    moved = false;
    for (let upper = 0; upper < count; upper += 1) {
      for (let lower = upper + 1; lower < count; lower += 1) {
        const lowerChoice = current.choices[lower];
        if (lowerChoice < 0 || !isMainGun(candidates[lowerChoice].master)) {
          continue;
        }
        const upperChoice = current.choices[upper];
        if (upperChoice === lowerChoice) {
          continue;
        }
        if (upperChoice >= 0 && isMainGun(candidates[upperChoice].master)) {
          continue;
        }
        if (!candidates[lowerChoice].legal[upper]) {
          continue;
        }
        if (upperChoice >= 0 && !candidates[upperChoice].legal[lower]) {
          continue;
        }
        const upperSize = slotCapacity(ship, slots[upper]);
        const lowerSize = slotCapacity(ship, slots[lower]);
        if (upperSize !== lowerSize) {
          const upperIsPlane = upperChoice >= 0 && candidates[upperChoice].master.isPlane;
          const lowerIsPlane = candidates[lowerChoice].master.isPlane;
          if (upperIsPlane || lowerIsPlane) {
            continue;
          }
        }
        const choices = current.choices.slice();
        choices[upper] = lowerChoice;
        choices[lower] = upperChoice;
        const score = evaluate(choices);
        if (Math.abs(score - current.score) > PLACEMENT_TIE_EPSILON) {
          continue;
        }
        current = { choices, score, order: current.order };
        moved = true;
      }
    }
  }
  return current;
}

/**
 * 砲戦火力などの目的関数に沿って、スロットごとの装備を探す
 * ビームは種別ごとの素点上位と、ボーナスで id 指定された装備で進める
 * 最後に合法な装備すべてで枠を1つずつ入れ替え、上位から漏れた装備も載せる
 * 目標値が同じなら種別ごとの素点が高い装備を採る
 * そのうえで点数が同じなら、艦載機の搭載数を変えない範囲で主砲を上の枠へ寄せる
 * 探索する枠の改修済み装備は、載っている数まで候補に残す
 * 現在の装備よりスコアが低い結果は返さない
 */
export function optimizeLoadout(
  ship: Ship,
  supplies: AutoEquipSupply[],
  goal: AutoEquipGoal,
  canEquip: CanEquip,
): AutoEquipResult {
  const slots = targetSlots(ship);
  const originals = unchangedResult(ship);

  if (!slots.length) {
    return originals;
  }

  const pool = includeEquippedSupplies(ship, supplies);
  const ranked = withEquipmentTiebreak(goal);
  let pins = { ids: new Set<number>(), types: new Set<number>() };
  if (ranked.id === 'dayBattleFirePower') {
    pins = collectDayBattlePins(ship);
  } else if (ranked.id === 'nightBattleFirePower') {
    pins = collectNightBattlePins(ship);
  } else if (ranked.id === 'torpedo') {
    pins = collectPins(ship, (bonus) => !!bonus.bonus.torpedo);
  } else if (ranked.id === 'bomber') {
    pins = collectPins(ship, (bonus) => !!bonus.bonus.bomber);
  }
  const prepared = prepareSupplies(ship, pool, ranked, canEquip, slots, pins);
  const candidates = capCandidates(prepared);
  const evaluate = createEvaluator(ship, slots, candidates, ranked);
  let order = 0;
  const emptyChoices = slots.map(() => -1);
  let beam: SearchState[] = [{ choices: emptyChoices, score: evaluate(emptyChoices), order }];
  order += 1;

  const slotOrder = slots
    .map((_, pos) => pos)
    .sort((a, b) => {
      const countA = candidates.filter((cand) => cand.legal[a]).length;
      const countB = candidates.filter((cand) => cand.legal[b]).length;
      return countA - countB || a - b;
    });

  for (let step = 0; step < slotOrder.length; step += 1) {
    const pos = slotOrder[step];
    const next: SearchState[] = [];
    for (let s = 0; s < beam.length; s += 1) {
      const state = beam[s];
      const emptyChoice = state.choices.slice();
      emptyChoice[pos] = -1;
      next.push({ choices: emptyChoice, score: evaluate(emptyChoice), order });
      order += 1;
      for (let c = 0; c < candidates.length; c += 1) {
        const cand = candidates[c];
        if (!cand.legal[pos] || usedCount(state.choices, c, pos) >= cand.count) {
          continue;
        }
        const choices = state.choices.slice();
        choices[pos] = c;
        next.push({ choices, score: evaluate(choices), order });
        order += 1;
      }
    }
    next.sort(preferState);
    beam = dedupeStates(next).slice(0, BEAM_WIDTH);
  }

  const lead = beam[0];
  if (!lead) {
    return originals;
  }
  let best = hillClimb(lead, candidates, evaluate);
  const seeded = seedCurrent(ship, slots, candidates);
  if (seeded) {
    const seededState = { choices: seeded, score: evaluate(seeded), order };
    const climbedFromCurrent = hillClimb(seededState, candidates, evaluate);
    if (preferState(climbedFromCurrent, best) < 0) {
      best = climbedFromCurrent;
    }
  }

  const wideEvaluate = createEvaluator(ship, slots, prepared, ranked);
  const remapped = remapChoices(best.choices, candidates, prepared);
  let wideBest: SearchState = { choices: remapped, score: wideEvaluate(remapped), order };
  order += 1;
  wideBest = hillClimb(wideBest, prepared, wideEvaluate);
  const seededWide = seedCurrent(ship, slots, prepared);
  if (seededWide) {
    const seededWideState = { choices: seededWide, score: wideEvaluate(seededWide), order };
    order += 1;
    const climbedWide = hillClimb(seededWideState, prepared, wideEvaluate);
    if (preferState(climbedWide, wideBest) < 0) {
      wideBest = climbedWide;
    }
  }
  best = wideBest;
  const relocated = relocateChoices(best, prepared, wideEvaluate);
  if (relocated.score > best.score) {
    best = hillClimb(relocated, prepared, wideEvaluate);
  }
  best = preferMainGunsForward(best, prepared, slots, ship, wideEvaluate);

  const originalScore = ranked.score(ship);
  if (!(best.score > originalScore)) {
    return originals;
  }

  const items: Item[] = [];
  for (let i = 0; i < ship.items.length; i += 1) {
    const pos = slots.indexOf(i);
    const choice = pos >= 0 ? best.choices[pos] : -1;
    const cand = choice >= 0 ? prepared[choice] : undefined;
    items.push(placedItem(cand?.master, cand?.remodel ?? 0, ship.slots[i] ?? ship.items[i].fullSlot));
  }
  let { exItem } = ship;
  const exPos = slots.indexOf(Const.EXPAND_SLOT_INDEX);
  if (exPos >= 0) {
    const choice = best.choices[exPos];
    const cand = choice >= 0 ? prepared[choice] : undefined;
    exItem = placedItem(cand?.master, cand?.remodel ?? 0, 0);
  }
  return { improved: true, items, exItem };
}

/**
 * 同じ枠を優先して、元の熟練度を結果の枠へ割り当てる
 * 同じ装備が別の枠へ移ったときは、載っていた熟練度を1つずつ使う
 * 新しく載る装備は undefined。呼び側が初期熟練度を入れる
 */
export function assignKeptProficiency(before: Item[], after: Item[]): (number | undefined)[] {
  const used = before.map(() => false);
  const assigned: (number | undefined)[] = [];
  for (let i = 0; i < after.length; i += 1) {
    assigned.push(undefined);
    const next = after[i];
    const prev = before[i];
    if (!next || !next.data.id || !prev || !prev.data.id) {
      continue;
    }
    if (prev.data.id === next.data.id && prev.remodel === next.remodel) {
      assigned[i] = prev.level;
      used[i] = true;
    }
  }

  const pools = new Map<string, number[]>();
  for (let i = 0; i < before.length; i += 1) {
    const prev = before[i];
    if (used[i] || !prev || !prev.data.id) {
      continue;
    }
    const key = `${prev.data.id}:${prev.remodel}`;
    const list = pools.get(key) ?? [];
    list.push(prev.level);
    pools.set(key, list);
  }
  for (let i = 0; i < after.length; i += 1) {
    const next = after[i];
    if (assigned[i] !== undefined || !next || !next.data.id) {
      continue;
    }
    const list = pools.get(`${next.data.id}:${next.remodel}`);
    if (!list || !list.length) {
      continue;
    }
    assigned[i] = list.shift();
  }
  return assigned;
}
