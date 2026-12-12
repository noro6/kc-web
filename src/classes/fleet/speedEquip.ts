import Item from '../item/item';
import ItemMaster from '../item/itemMaster';
import { MasterItem } from '../interfaces/master';
import { AutoEquipGoal } from './autoEquip';
import Ship from './ship';

/** 強化機関 */
const TURBINE_ID = 33;

/** 機関部強化 */
const BOILER_ID = 34;

/** 新型高温高圧缶 */
const NEW_BOILER_ID = 87;

/** 砲戦火力の差より大きい。指定速力に届かない編成は採用しない */
const SPEED_PENALTY = 1000000;

/** 未達の途中経過。主砲の素点より大きく、未達ペナルティより小さい */
const SPEED_PROGRESS_WEIGHT = 10000;

/**
 * 火力差より大きく、未達ペナルティより小さい
 * 指定速力に届いたあとは、タービンや缶を1つ増やすより空き枠を目標値に使う
 */
const SPEED_SLOT_WEIGHT = 10000;

export type SpeedChoice = {
  id: string;
  labelKey: string;
  speed: number;
};

/** 表示順。高速、高速+、最速 */
export const SPEED_CHOICES: SpeedChoice[] = [
  { id: 'fast', labelKey: 'Fleet.高速', speed: 10 },
  { id: 'fastPlus', labelKey: 'Fleet.高速+', speed: 15 },
  { id: 'fastest', labelKey: 'Fleet.最速', speed: 20 },
];

const turbine = { id: TURBINE_ID, remodel: 0 };
const boiler = { id: BOILER_ID, remodel: 0 };
const newBoiler = { id: NEW_BOILER_ID, remodel: 10 };

/** 速力の上限を見るための積み方。判定自体は Ship.getShipSpeed */
const SPEED_PATTERNS = [
  [],
  [turbine],
  [newBoiler],
  [newBoiler, newBoiler],
  [turbine, boiler],
  [turbine, newBoiler],
  [turbine, newBoiler, boiler],
  [turbine, newBoiler, newBoiler],
  [turbine, newBoiler, newBoiler, newBoiler],
  [turbine, boiler, boiler, boiler],
  [turbine, newBoiler, boiler, boiler],
];

function engineItem(id: number, remodel: number): Item {
  return new Item({
    master: new ItemMaster({ id, name: '', type: 17 } as MasterItem),
    remodel,
  });
}

function isSpeedGear(id: number): boolean {
  return id === TURBINE_ID || id === BOILER_ID || id === NEW_BOILER_ID;
}

function speedWith(ship: Ship, engines: { id: number; remodel: number }[]): number {
  const slotCount = ship.items.length;
  const capacity = slotCount + (ship.releaseExpand ? 1 : 0);
  if (engines.length > capacity) {
    return 0;
  }
  const items = engines.slice(0, slotCount).map((engine) => engineItem(engine.id, engine.remodel));
  const extra = engines[slotCount];
  return new Ship({
    ship,
    items,
    exItem: extra ? engineItem(extra.id, extra.remodel) : new Item(),
    releaseExpand: ship.releaseExpand,
  }).speed;
}

/** この艦が装備で届く速力。枠数も見る */
export function maxShipSpeed(ship: Ship): number {
  let best = speedWith(ship, []);
  for (let i = 0; i < SPEED_PATTERNS.length; i += 1) {
    best = Math.max(best, speedWith(ship, SPEED_PATTERNS[i]));
  }
  return best;
}

/** この艦が到達できる速力だけ返す */
export function listSpeedChoices(ship: Ship): SpeedChoice[] {
  const cap = maxShipSpeed(ship);
  return SPEED_CHOICES.filter((choice) => cap >= choice.speed);
}

function speedPieceCount(ship: Ship): number {
  return ship.items.concat(ship.exItem).filter((item) => isSpeedGear(item.data.id)).length;
}

function speedProgress(ship: Ship): number {
  const items = ship.items.concat(ship.exItem).filter((item) => item.data.id);
  let steps = 0;
  if (items.some((item) => item.data.id === TURBINE_ID)) {
    steps += 1;
  }
  const boilers = items.filter((item) => item.data.id === BOILER_ID || item.data.id === NEW_BOILER_ID);
  steps += Math.min(boilers.length, 3);
  const improved = boilers.filter((item) => item.data.id === NEW_BOILER_ID && item.remodel >= 7).length;
  steps += Math.min(improved, 2) * 0.25;
  return steps;
}

/**
 * 指定速力以上の編成だけを残し、届いたあとは機関の数を減らす
 * 空いた枠は元の目標（砲戦火力など）が高い方を載せる
 * 到達判定は ship.speed（getShipSpeed）
 */
export function constrainSpeed(goal: AutoEquipGoal, targetSpeed: number): AutoEquipGoal {
  return {
    id: goal.id,
    score: (ship) => {
      if (ship.speed >= targetSpeed) {
        return goal.score(ship) - speedPieceCount(ship) * SPEED_SLOT_WEIGHT;
      }
      return goal.score(ship) - SPEED_PENALTY + speedProgress(ship) * SPEED_PROGRESS_WEIGHT;
    },
    isRelevant: (master, remodel, ship) => goal.isRelevant(master, remodel, ship) || isSpeedGear(master.id),
  };
}
