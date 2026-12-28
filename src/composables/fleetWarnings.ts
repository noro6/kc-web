import { SHIP_TYPE } from '@/classes/const';
import type BattleInfo from '@/classes/enemy/battleInfo';
import Fleet from '@/classes/fleet/fleet';
import type FleetInfo from '@/classes/fleet/fleetInfo';
import {
  getSpecialAttackWarningCompanionCounts,
  hasSatisfiedBattleshipSpecialAttack,
} from '@/classes/fleet/fleetSpecialAttackPartnerHint';

export interface ScoutWarningResult {
  losRequired: number;
  coefficient: number;
  arScore: number;
  arScoreBorder: number;
}

export type SpecialAttackWarningKind = '' | 'sub4' | 'sub' | 'bbSurface';

export function evaluateScoutWarnings(fleetInfo: FleetInfo, battleInfo: BattleInfo): ScoutWarningResult {
  const fleet = fleetInfo.mainFleet;
  const lastBattle = battleInfo.fleets[battleInfo.fleets.length - 1];
  const arScore = Fleet.getAerialScoutScore(fleet.ships);
  let arScoreBorder = 0;
  let losRequired = 0;
  let coefficient = 0;

  if (lastBattle) {
    const nodeList = battleInfo.fleets.map((v) => v.nodeName);
    const scores = Fleet.getScoutScore(fleet.ships, fleetInfo.admiralLevel).map((v) => Math.floor(100 * v) / 100);
    let score: number;

    switch (lastBattle.area) {
      case 25:
        coefficient = 1;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'O') {
          if (nodeList.includes('J') && score < 49) losRequired = 49;
          else if (nodeList.includes('E') && nodeList.includes('L') && score < 41) losRequired = 41;
          else if (nodeList.includes('E') && score < 34) losRequired = 34;
        }
        break;
      case 35:
        coefficient = 4;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'K') {
          if (nodeList.includes('G') && score < 28) losRequired = 28;
          else if (nodeList.includes('H') && score < 40) losRequired = 40;
        }
        break;
      case 45:
        coefficient = 2;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'T') {
          if (nodeList.includes('S') && score < 59) losRequired = 59;
          else if (nodeList.includes('K') && !nodeList.includes('N') && !nodeList.includes('O') && score < 70) losRequired = 70;
        }
        break;
      case 52:
        coefficient = 2;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'O') {
          if (nodeList.includes('F') && score < 70) losRequired = 70;
          else if (nodeList.includes('L') && score < 62) losRequired = 62;
        }
        break;
      case 54:
        coefficient = 2;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'P') {
          if (nodeList.includes('L') && fleet.fleetSpeed !== '最速' && fleet.fleetSpeed !== '高速+' && score < 60) losRequired = 60;
          else if (nodeList.includes('J') && fleet.fleetSpeed !== '最速' && fleet.fleetSpeed !== '高速+' && score < 45) losRequired = 45;
        }
        break;
      case 55:
        coefficient = 2;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'S') {
          if ((nodeList.includes('N') || nodeList.includes('M')) && fleet.fleetSpeed !== '最速' && fleet.fleetSpeed !== '高速+' && score < 66) losRequired = 66;
          else if (nodeList.includes('P') && fleet.fleetSpeed !== '最速' && score < 80) losRequired = 80;
        }
        break;
      case 61:
        coefficient = 4;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'K') {
          if (nodeList.includes('H') && fleet.ships.some((v) => v.data.type === SHIP_TYPE.AS) && score < 25) losRequired = 25;
          else if (nodeList.includes('H') && score < 36) losRequired = 36;
        }
        break;
      case 62:
        coefficient = 3;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'K') {
          if (nodeList.includes('H') && score < 32) losRequired = 32;
          else if (nodeList.includes('I') && score < 40) losRequired = 40;
        }
        break;
      case 63:
        coefficient = 3;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'J' && score < 38) losRequired = 38;
        arScoreBorder = 16;
        break;
      case 65:
        coefficient = 3;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'M') {
          if (nodeList.includes('G') && score < 50) losRequired = 50;
          else if (nodeList.includes('J') && score < 35) losRequired = 35;
        }
        break;
      case 72:
        coefficient = 4;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'M' && nodeList.includes('I') && score < 69) losRequired = 69;
        break;
      case 74:
        coefficient = 4;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'M' || lastBattle.nodeName === 'P') {
          if (nodeList.includes('M') && score < 47) losRequired = 47;
          else if (nodeList.includes('J') && score < 37) losRequired = 37;
        }
        break;
      case 75:
        coefficient = 4;
        score = scores[coefficient - 1];
        if (lastBattle.nodeName === 'T' && score < 63) losRequired = 63;
        break;
      default:
        break;
    }
  }

  return {
    losRequired,
    coefficient,
    arScore,
    arScoreBorder,
  };
}

export function evaluateSpecialAttackWarnings(fleets: Fleet[]): SpecialAttackWarningKind[] {
  return fleets.map((fleet) => {
    const flagship = fleet.ships[0];
    if (!flagship) return '';

    const fleetMasterIds = fleet.ships.map((ship) => ship.data.id);
    const shipTypeByMasterId = new Map<number, number>();
    for (let i = 0; i < fleet.ships.length; i += 1) {
      const s = fleet.ships[i];
      if (s.data.id > 0) shipTypeByMasterId.set(s.data.id, s.data.type);
    }

    if (flagship.data.type === SHIP_TYPE.AS) {
      const counts = getSpecialAttackWarningCompanionCounts(fleetMasterIds, shipTypeByMasterId);
      if (!counts.length) return '';
      return counts.includes(3) ? 'sub4' : 'sub';
    }

    const surfaceShipCount = fleet.ships.filter(
      (ship) => ship.data.id > 0 && ship.data.type !== SHIP_TYPE.SS && ship.data.type !== SHIP_TYPE.SSV,
    ).length;
    if (hasSatisfiedBattleshipSpecialAttack(fleetMasterIds, shipTypeByMasterId) && surfaceShipCount < 6) {
      return 'bbSurface';
    }

    return '';
  });
}
