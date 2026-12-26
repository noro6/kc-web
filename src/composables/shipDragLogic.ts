import type Ship from '@/classes/fleet/ship';

export interface ShipDragSource {
  fleetIndex: number;
  shipIndex: number;
  ship: Ship;
}

export function canStartShipDrag(ship: Ship): boolean {
  return !ship.isEmpty || ship.isTray;
}

export function canDropShipToTarget(
  source: ShipDragSource | null,
  targetFleetIndex: number,
  targetShipIndex: number,
): boolean {
  if (!source) return false;
  return source.fleetIndex !== targetFleetIndex || source.shipIndex !== targetShipIndex;
}
