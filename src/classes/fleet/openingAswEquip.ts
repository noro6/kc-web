import { SHIP_TYPE } from '../const';
import ItemMaster from '../item/itemMaster';
import { AutoEquipGoal } from './autoEquip';
import Ship from './ship';

/** 砲戦火力の差より大きい。先制対潜できない編成は採用しない */
const OASW_PENALTY = 1000000;

/**
 * 未達の途中経過。主砲の素点より大きく、未達ペナルティより小さい
 * これがないと、対潜を足している途中の装備がビームから落ちる
 */
const OASW_PROGRESS_WEIGHT = 10000;

/**
 * 火力差より大きく、未達ペナルティより小さい
 * 先制対潜を満たしたあとは、ソナーや爆雷や対潜機を1つ増やすより空き枠を目標値に使う
 */
const OASW_SLOT_WEIGHT = 10000;

function isSonar(master: ItemMaster): boolean {
  return master.apiTypeId === 14 || master.apiTypeId === 40;
}

function isDepthCharge(master: ItemMaster): boolean {
  return master.apiTypeId === 15;
}

/** 先制対潜のためだけに枠を使う装備。攻撃機や主砲は砲撃側なので数えない */
function isOpeningAswGear(master: ItemMaster): boolean {
  return isSonar(master) || isDepthCharge(master) || master.isAswPlane;
}

function equipped(ship: Ship) {
  return ship.items.concat(ship.exItem).filter((item) => item.data.id);
}

function hasSonar(ship: Ship): boolean {
  return equipped(ship).some((item) => isSonar(item.data));
}

function isTaiyouKai(ship: Ship): boolean {
  return (ship.data.type2 === 76 && ship.data.name.indexOf('改') >= 0) || ship.data.id === 646;
}

/** 日向改二。S-51J 系が1機、またはカ号・オ号系が2機 */
const HYUUGA_KAI2_ID = 554;

const HYUUGA_S51_IDS = [326, 327];

const HYUUGA_KA_IDS = [69, 324, 325];

/**
 * この艦が先制対潜の対象か
 * 判定の分岐は Ship.getEnabledTSBK に合わせてある
 */
export function canOpeningAsw(ship: Ship): boolean {
  const { data } = ship;
  if (!data.id || data.id === 508 || data.id === 509) {
    return false;
  }
  if (data.minAsw >= 50 && !data.isCV && !data.isBB) {
    return true;
  }
  const { type } = data;
  if (
    type === SHIP_TYPE.DE
    || type === SHIP_TYPE.DD
    || type === SHIP_TYPE.CL
    || type === SHIP_TYPE.CLT
    || type === SHIP_TYPE.CT
    || type === SHIP_TYPE.AO
    || type === SHIP_TYPE.AO_2
  ) {
    return true;
  }
  if (data.id === 717 || isTaiyouKai(ship)) {
    return true;
  }
  if (type === SHIP_TYPE.CVL) {
    return true;
  }
  if (data.id === HYUUGA_KAI2_ID || data.id === 411 || data.id === 412) {
    return true;
  }
  return type === SHIP_TYPE.BBV || type === SHIP_TYPE.LHA;
}

/** 軽空母の表示対潜65ルート。搭載数のある対潜機、対潜7以上の艦攻、または搭載数0の対潜機と攻撃機 */
function cvlHasLowAswRoute(ship: Ship): boolean {
  const items = equipped(ship);
  const hasSlotAswPlane = items.some((item) => item.fullSlot > 0 && item.data.isAswPlane);
  const hasHighTorpedoBomber = items.some((item) => item.data.apiTypeId === 8 && item.data.asw >= 7);
  const hasEmptyAswPlane = items.some((item) => item.fullSlot === 0 && item.data.isAswPlane);
  const hasAttackerWithSlot = items.some((item) => item.fullSlot > 0 && item.data.isAttacker && item.data.asw > 0);
  return hasSlotAswPlane || hasHighTorpedoBomber || (hasEmptyAswPlane && hasAttackerWithSlot);
}

/**
 * 軽空母の目標対潜
 * 対潜機か高対潜の艦攻があるときは 65、それにソナーもあるときは 50
 * どちらも無いときは、ソナーと対潜1以上の攻撃機で届く 100 まで伸ばす
 */
function cvlAswTarget(ship: Ship): number {
  if (!cvlHasLowAswRoute(ship)) {
    return 100;
  }
  if (hasSonar(ship)) {
    return 50;
  }
  return 65;
}

/** 表示対潜を寄せる目安。達成そのものは enabledTSBK で見る */
function displayTarget(ship: Ship): number {
  const { data } = ship;
  if (data.id === HYUUGA_KAI2_ID || isTaiyouKai(ship)) {
    return 0;
  }
  if (data.type === SHIP_TYPE.DE) {
    return hasSonar(ship) ? 60 : 75;
  }
  if (data.type === SHIP_TYPE.CVL) {
    return cvlAswTarget(ship);
  }
  return 100;
}

/** 日向改二の対潜機。1機で足りる S-51J 系を優先し、無ければカ号・オ号系を2機まで数える */
function hyuugaPlaneProgress(ship: Ship): number {
  const items = equipped(ship);
  if (items.some((item) => HYUUGA_S51_IDS.includes(item.data.id))) {
    return 1;
  }
  const kaCount = items.filter((item) => HYUUGA_KA_IDS.includes(item.data.id)).length;
  return Math.min(kaCount, 2) / 2;
}

function openingAswPieceCount(ship: Ship): number {
  return equipped(ship).filter((item) => isOpeningAswGear(item.data)).length;
}

function openingAswProgress(ship: Ship): number {
  const items = equipped(ship);
  let steps = 0;
  if (items.some((item) => isSonar(item.data))) {
    steps += 1;
  }
  if (ship.data.id === HYUUGA_KAI2_ID) {
    steps += hyuugaPlaneProgress(ship);
  } else if (items.some((item) => item.data.isAswPlane || item.data.apiTypeId === 11 || (item.data.isAttacker && item.data.asw > 0))) {
    steps += 1;
  }
  const target = displayTarget(ship);
  if (target > 0) {
    steps += Math.min(ship.displayStatus.asw, target) / target;
  }
  return steps;
}

function needsAttacker(ship: Ship): boolean {
  const { type, id } = ship.data;
  return type === SHIP_TYPE.CVL || type === SHIP_TYPE.BBV || type === SHIP_TYPE.LHA || id === 717 || isTaiyouKai(ship);
}

/**
 * 先制対潜を満たす編成だけを残し、満たしたあとは専用装備の数を減らす
 * 空いた枠は元の目標（砲戦火力など）が高い方を載せる
 */
export function constrainOpeningAsw(goal: AutoEquipGoal): AutoEquipGoal {
  return {
    id: goal.id,
    score: (ship) => {
      if (ship.enabledTSBK) {
        return goal.score(ship) - openingAswPieceCount(ship) * OASW_SLOT_WEIGHT;
      }
      return goal.score(ship) - OASW_PENALTY + openingAswProgress(ship) * OASW_PROGRESS_WEIGHT;
    },
    isRelevant: (master, remodel, ship) => {
      if (goal.isRelevant(master, remodel, ship)) {
        return true;
      }
      if (isOpeningAswGear(master) || master.asw > 0) {
        return true;
      }
      if ((ship.data.id === 411 || ship.data.id === 412) && master.apiTypeId === 11) {
        return true;
      }
      return needsAttacker(ship) && master.isAttacker;
    },
  };
}
