import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import { CELL_TYPE, FORMATION } from '@/classes/const';
import BattleInfo from '@/classes/enemy/battleInfo';
import Enemy from '@/classes/enemy/enemy';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type { MasterMap } from '@/classes/interfaces/master';
import type ItemMaster from '@/classes/item/itemMaster';

export function clampAirbaseTargetsForBattleCount(
  airbaseInfo: AirbaseInfo,
  battleCount: number,
): AirbaseInfo {
  const maxTarget = Math.max(0, battleCount - 1);
  const airbases = airbaseInfo.airbases.map((ab) => {
    const targets = ab.battleTarget.map((target) => (target >= battleCount ? maxTarget : target));
    return new Airbase({ airbase: ab, battleTarget: targets });
  });
  const next = new AirbaseInfo({ info: airbaseInfo, airbases });
  next.calculated = true;
  return next;
}

export function adjustEnemyFleetFormationForUnion(
  fleet: EnemyFleet,
  isMainFleetUnion: boolean,
): EnemyFleet {
  if (!isMainFleetUnion) {
    return new EnemyFleet({ fleet });
  }
  let formation = fleet.mainFleetFormation;
  if (formation === FORMATION.DIAMOND) formation = FORMATION.FORMATION3;
  else if (formation === FORMATION.LINE_AHEAD) formation = FORMATION.FORMATION4;
  else if (formation === FORMATION.LINE_ABREAST) formation = FORMATION.FORMATION1;
  return new EnemyFleet({ fleet, mainFleetFormation: formation });
}

export function changeEnemyFleetCellType(fleet: EnemyFleet, cellType: number): EnemyFleet {
  const isUnion = cellType === CELL_TYPE.GRAND;
  const enemies = fleet.enemies.slice();
  if (isUnion && enemies.length <= 6) {
    for (let i = 0; i < 6; i += 1) {
      enemies.push(new Enemy(new EnemyMaster(), [], true));
    }
  } else if (!isUnion && enemies.length > 6) {
    enemies.splice(6);
  }
  return new EnemyFleet({ fleet, cellType, enemies });
}

export function replaceEnemyInFleet(
  fleet: EnemyFleet,
  index: number,
  master: EnemyMaster,
  allItems: ItemMaster[],
): EnemyFleet {
  const isEscort = fleet.isUnion && index >= 6;
  const enemies = fleet.enemies.slice();
  enemies[index] = Enemy.createEnemyFromMaster(master, isEscort, allItems);
  return new EnemyFleet({ fleet, enemies });
}

export function removeEnemyFromFleet(fleet: EnemyFleet, index: number): EnemyFleet {
  const isEscort = fleet.isUnion && index >= 6;
  const enemies = fleet.enemies.slice();
  enemies[index] = new Enemy(new EnemyMaster(), [], isEscort);
  return new EnemyFleet({ fleet, enemies });
}

export function toggleEnemyDisabledStage2(fleet: EnemyFleet, index: number): EnemyFleet {
  const target = fleet.enemies[index];
  if (!target) return fleet;
  const cloned = new Enemy(target.data, target.items.slice(), target.isEscort);
  cloned.disabledMainAerialPhase = !target.disabledMainAerialPhase;
  cloned.allPlaneDeathRate = target.allPlaneDeathRate;
  const enemies = fleet.enemies.slice();
  enemies[index] = cloned;
  return new EnemyFleet({ fleet, enemies });
}

function replaceEnemyMasterInFleet(
  fleet: EnemyFleet,
  enemyMaster: EnemyMaster,
  items: ItemMaster[],
): { fleet: EnemyFleet; updated: boolean } {
  let updated = false;
  const nextEnemies = fleet.enemies.map((enemy) => {
    if (enemy.data.id !== enemyMaster.id) {
      return enemy;
    }
    updated = true;
    const replaced = Enemy.createEnemyFromMaster(enemyMaster, enemy.isEscort, items);
    replaced.disabledMainAerialPhase = enemy.disabledMainAerialPhase;
    return replaced;
  });
  return updated
    ? { fleet: new EnemyFleet({ fleet, enemies: nextEnemies }), updated: true }
    : { fleet, updated: false };
}

export function replaceEnemyMasterInBattleInfo(
  battleInfo: BattleInfo,
  enemyMaster: EnemyMaster,
  items: ItemMaster[],
): { battleInfo: BattleInfo; updated: boolean } {
  let updated = false;
  const nextFleets = battleInfo.fleets.map((fleet) => {
    const res = replaceEnemyMasterInFleet(fleet, enemyMaster, items);
    if (res.updated) updated = true;
    return res.fleet;
  });

  let nextAirRaidFleet = battleInfo.airRaidFleet;
  if (battleInfo.airRaidFleet.enemies.length > 0) {
    const airRaidRes = replaceEnemyMasterInFleet(battleInfo.airRaidFleet, enemyMaster, items);
    if (airRaidRes.updated) {
      updated = true;
      nextAirRaidFleet = airRaidRes.fleet;
    }
  }

  if (!updated) {
    return { battleInfo, updated: false };
  }
  return {
    battleInfo: new BattleInfo({
      info: battleInfo,
      fleets: nextFleets,
      airRaidFleet: nextAirRaidFleet,
    }),
    updated: true,
  };
}

export interface BattleRouteNode {
  nodeName: string;
  iconPath: string;
  isBoss: boolean;
}

export interface BattleRouteInfo {
  mapLabel: string;
  nodes: BattleRouteNode[];
}

export function isBossCell(fleet: EnemyFleet, maps: MasterMap[]): boolean {
  return fleet.area > 0
    && fleet.nodeName !== ''
    && maps.some((v) => v.area === fleet.area && v.boss.includes(fleet.nodeName));
}

export function getEnemyCellIconPath(
  fleet: EnemyFleet,
  maps: MasterMap[],
  isDefense = false,
): string {
  if (isDefense) {
    return 'img/util/cells/AIR_RAID.png';
  }
  if (isBossCell(fleet, maps)) {
    return 'img/util/cells/BOSS.png';
  }
  switch (fleet.cellType) {
    case CELL_TYPE.AIR_RAID:
    case CELL_TYPE.HIGH_AIR_RAID:
    case CELL_TYPE.SUPER_HIGH_AIR_RAID:
      return 'img/util/cells/AIR_RAID.png';
    case CELL_TYPE.AERIAL_COMBAT:
      return 'img/util/cells/AERIAL_COMBAT.png';
    case CELL_TYPE.AIR_SUPPORTED_ASW:
      return 'img/util/cells/AIR_SUPPORTED_ASW.png';
    case CELL_TYPE.NIGHT:
      return 'img/util/cells/NIGHT.png';
    case CELL_TYPE.RADAR:
      return 'img/util/cells/RADAR.png';
    case CELL_TYPE.NORMAL:
    case CELL_TYPE.GRAND:
    default:
      return 'img/util/cells/NORMAL.png';
  }
}

export function buildBattleRouteInfo(
  battleInfo: BattleInfo,
  maps: MasterMap[],
): BattleRouteInfo | null {
  if (!battleInfo.fleets.some((v) => v.nodeName !== '')) {
    return null;
  }
  let mapLabel = '';
  const lastBattle = battleInfo.fleets[battleInfo.fleets.length - 1];
  if (lastBattle && lastBattle.area) {
    const { world } = lastBattle;
    mapLabel = `${world > 40 ? 'E' : world}-${lastBattle.map}`;
  }
  const nodes: BattleRouteNode[] = battleInfo.fleets.map((fleet) => ({
    nodeName: fleet.nodeName || '?',
    iconPath: getEnemyCellIconPath(fleet, maps, false),
    isBoss: isBossCell(fleet, maps),
  }));
  return { mapLabel, nodes };
}

export function formatBattleRoute(battleInfo: BattleInfo): string {
  const nodeList = battleInfo.fleets.map((v) => v.nodeName);
  if (!nodeList.some((v) => v !== '')) {
    return '';
  }
  let map = '';
  const lastBattle = battleInfo.fleets[battleInfo.fleets.length - 1];
  if (lastBattle && lastBattle.area) {
    const { world } = lastBattle;
    map = `${world > 40 ? 'E' : world}-${lastBattle.map}`;
  }
  return `${map} : ${nodeList.map((v) => (v === '' ? '?' : v)).join(' → ')}`;
}

export function isOnlyOnceBossBattle(
  battleInfo: BattleInfo,
  maps: MasterMap[],
  isDefense: boolean,
): boolean {
  if (isDefense) return false;
  const battles = battleInfo.fleets.filter((v) => v.enemies.some((w) => w.data.id));
  if (battles.length !== 1) return false;
  return isBossCell(battles[0], maps);
}

export function formatEnemyDisplayName(
  name: string,
  needTrans: boolean,
  translate: (key: string) => string,
): string {
  if (!name) return '';
  if (!needTrans) return name;
  return EnemyMaster.getSuffix(name).map((part) => (part ? translate(part) : '')).join('');
}
