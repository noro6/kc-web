import type Airbase from '@/classes/airbase/airbase';
import { AB_MODE } from '@/classes/const';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import type Item from '@/classes/item/item';

export interface AirbaseRangeErrorResult {
  airbaseNumbers: number[];
  hasVariableRadius: boolean;
}

export interface SlotLossRiskEntry {
  ship: Ship;
  item: Item;
  deathRate: number;
  fullSlot: number;
  avgSlot: number;
}

export interface CarrierLossRiskEntry {
  ship: Ship;
  allPlaneDeathRate: number;
}

export interface FleetLossRiskSummary {
  hasAnyPlane: boolean;
  hasAnyCarrier: boolean;
  maxSlotDeathRate: number;
  slotRisks: SlotLossRiskEntry[];
  maxAllPlaneDeathRate: number;
  carrierRisks: CarrierLossRiskEntry[];
}

/**
 * 出撃中の基地航空隊が派遣先の行動半径を満たしているか判定する。
 * 6-4 N マスのジェット機による半径緩和・複数半径の曖昧判定も含む。
 */
export function evaluateAirbaseRangeErrors(
  airbases: readonly Airbase[],
  battles: readonly EnemyFleet[],
): AirbaseRangeErrorResult {
  const airbaseNumbers: number[] = [];
  let hasVariableRadius = false;

  for (let i = 0; i < airbases.length; i += 1) {
    const ab = airbases[i];
    if (ab.mode !== AB_MODE.BATTLE || !ab.items.some((v) => v.data.id > 0)) continue;
    const [cell1, cell2] = ab.battleTarget.map((v) => battles[v]);
    const check = (cell: EnemyFleet | undefined): boolean => {
      if (!cell || !cell.radius.some((r) => ab.radius < r)) return false;
      if (cell.area === 64 && cell.nodeName === 'N' && ab.hasJet && ab.can64BaseRadiusRelax) return false;
      hasVariableRadius = hasVariableRadius || cell.radius.length > 1;
      return true;
    };
    if (check(cell1) || check(cell2)) airbaseNumbers.push(i + 1);
  }

  return { airbaseNumbers, hasVariableRadius };
}

/**
 * 自艦隊の艦載機全滅率・空母棒立ち率のリスク要約を算出する。
 */
export function summarizeFleetLossRisk(fleet: Fleet): FleetLossRiskSummary {
  let hasAnyPlane = false;
  let hasAnyCarrier = false;
  let maxSlotDeathRate = 0;
  let maxAllPlaneDeathRate = 0;
  const slotRisks: SlotLossRiskEntry[] = [];
  const carrierRisks: CarrierLossRiskEntry[] = [];

  for (let i = 0; i < fleet.ships.length; i += 1) {
    const ship = fleet.ships[i];
    if (!ship.isActive || ship.isEmpty) continue;

    let shipHasPlane = false;
    for (let j = 0; j < ship.items.length; j += 1) {
      const item = ship.items[j];
      if (!item.data.isPlane || item.fullSlot <= 0) continue;

      hasAnyPlane = true;
      shipHasPlane = true;

      const deathRate = item.deathRate ?? 0;
      if (deathRate > maxSlotDeathRate) maxSlotDeathRate = deathRate;
      if (deathRate > 0) {
        const avgSlot = item.slotResult ?? item.slotHistories[item.slotHistories.length - 1] ?? item.slot;
        slotRisks.push({
          ship,
          item,
          deathRate,
          fullSlot: item.fullSlot,
          avgSlot,
        });
      }
    }

    if (ship.data.isCV && shipHasPlane) {
      hasAnyCarrier = true;
      const allPlaneDeathRate = ship.allPlaneDeathRate ?? 0;
      if (allPlaneDeathRate > maxAllPlaneDeathRate) maxAllPlaneDeathRate = allPlaneDeathRate;
      if (allPlaneDeathRate > 0) {
        carrierRisks.push({ ship, allPlaneDeathRate });
      }
    }
  }

  slotRisks.sort((a, b) => b.deathRate - a.deathRate);
  carrierRisks.sort((a, b) => b.allPlaneDeathRate - a.allPlaneDeathRate);

  return {
    hasAnyPlane,
    hasAnyCarrier,
    maxSlotDeathRate,
    slotRisks,
    maxAllPlaneDeathRate,
    carrierRisks,
  };
}
