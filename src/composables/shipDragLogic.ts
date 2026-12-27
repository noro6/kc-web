import type Ship from '@/classes/fleet/ship';

export interface FleetShipDragSource {
  kind: 'fleet';
  fleetIndex: number;
  shipIndex: number;
  ship: Ship;
}

export interface ClipboardShipDragSource {
  kind: 'clipboard';
  entryId: string;
  ship: Ship;
}

export type ShipDragSource = FleetShipDragSource | ClipboardShipDragSource;

export function canStartShipDrag(ship: Ship): boolean {
  return !ship.isEmpty || ship.isTray;
}

export function canDropShipToTarget(
  source: ShipDragSource | null,
  targetFleetIndex: number,
  targetShipIndex: number,
): boolean {
  if (!source) return false;
  if (source.kind === 'clipboard') return true;
  return source.fleetIndex !== targetFleetIndex || source.shipIndex !== targetShipIndex;
}

export function canDropShipToClipboard(source: ShipDragSource | null): boolean {
  if (!source || source.kind !== 'fleet') return false;
  return !source.ship.isEmpty && !source.ship.isTray && source.ship.data.id > 0;
}
