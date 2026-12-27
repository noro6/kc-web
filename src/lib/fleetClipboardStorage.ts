import Fleet from '@/classes/fleet/fleet';
import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ItemMaster from '@/classes/item/itemMaster';
import {
  cloneShipForSlot,
  deserializeClipboardShip,
  getClipboardShipFingerprint,
  MAX_CLIPBOARD_MEMO_LENGTH,
  normalizeSerializedClipboardShip,
  serializeClipboardShip,
  type ClipboardAddStatus,
  type SerializedClipboardShip,
} from './shipClipboardStorage';

export const FLEET_CLIPBOARD_STORAGE_KEY = 'kc-web-v3-fleet-clipboard';
export const MAX_UNPINNED_FLEET_CLIPBOARD_ENTRIES = 20;
export const MAX_FLEET_CLIPBOARD_MEMO_LENGTH = MAX_CLIPBOARD_MEMO_LENGTH;

export interface SerializedClipboardFleet {
  /** 配列長と空スロット位置を保持（空枠・装備置き場 isTray は null） */
  s: Array<SerializedClipboardShip | null>;
}

export interface FleetClipboardRecord {
  id: string;
  fleet: SerializedClipboardFleet;
  pinned: boolean;
  memo: string;
  createdAt: number;
}

export interface FleetClipboardEntry {
  id: string;
  record: FleetClipboardRecord;
  fleet: Fleet;
  pinned: boolean;
  memo: string;
  createdAt: number;
}

export interface FleetClipboardUpsertResult {
  records: FleetClipboardRecord[];
  status: ClipboardAddStatus;
  entryId: string;
}

export interface FleetClipboardUpsertOptions {
  memo?: string;
  now?: number;
  idGenerator?: () => string;
}

function defaultIdGenerator(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function serializeClipboardFleet(fleet: Fleet): SerializedClipboardFleet | null {
  let activeCount = 0;
  const s: Array<SerializedClipboardShip | null> = fleet.ships.map((ship) => {
    if (!ship.isEmpty && !ship.isTray && ship.data.id > 0) {
      activeCount += 1;
      return serializeClipboardShip(ship);
    }
    return null;
  });
  if (activeCount === 0) return null;
  return { s };
}

export function deserializeClipboardFleet(
  data: SerializedClipboardFleet,
  shipMasters: readonly ShipMaster[] | Map<number, ShipMaster>,
  itemMasters: readonly ItemMaster[] | Map<number, ItemMaster>,
): Fleet | null {
  if (!data || !Array.isArray(data.s) || data.s.length === 0) return null;
  const shipMap = shipMasters instanceof Map
    ? shipMasters
    : new Map(shipMasters.map((m) => [m.id, m]));
  const itemMap = itemMasters instanceof Map
    ? itemMasters
    : new Map(itemMasters.map((m) => [m.id, m]));

  let activeCount = 0;
  const ships: Ship[] = data.s.map((raw) => {
    if (!raw) return new Ship();
    const restored = deserializeClipboardShip(raw, shipMap, itemMap);
    if (!restored) return new Ship();
    activeCount += 1;
    return restored;
  });

  if (activeCount === 0) return null;
  return new Fleet({ ships });
}

/** 配列長・空スロット位置・各艦構成まで含めた同一艦隊フィンガープリント */
export function getClipboardFleetFingerprint(data: SerializedClipboardFleet): string {
  return JSON.stringify(data.s.map((ship) => (ship ? getClipboardShipFingerprint(ship) : null)));
}

/** クリップボード艦隊から展開先へ入れる独立コピー配列を作成する */
export function cloneShipsForFleet(source: Fleet, targetIsEscort: boolean): Ship[] {
  return source.ships.map((s) => (
    s.isEmpty || s.isTray || s.data.id <= 0
      ? new Ship({ isEscort: targetIsEscort })
      : cloneShipForSlot(s, targetIsEscort)
  ));
}

/** ピン留め群を先頭、未ピン群を後ろへ整列する */
export function normalizeFleetClipboardRecords(
  records: readonly FleetClipboardRecord[],
): FleetClipboardRecord[] {
  const pinned: FleetClipboardRecord[] = [];
  const unpinned: FleetClipboardRecord[] = [];
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec.pinned) pinned.push(rec);
    else unpinned.push(rec);
  }
  return pinned.concat(unpinned);
}

function enforceUnpinnedLimit(records: readonly FleetClipboardRecord[]): FleetClipboardRecord[] {
  const pinned: FleetClipboardRecord[] = [];
  const unpinned: FleetClipboardRecord[] = [];
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec.pinned) pinned.push(rec);
    else unpinned.push(rec);
  }
  return pinned.concat(unpinned.slice(0, MAX_UNPINNED_FLEET_CLIPBOARD_ENTRIES));
}

export function upsertFleetClipboardRecord(
  records: readonly FleetClipboardRecord[],
  fleet: Fleet,
  options: FleetClipboardUpsertOptions = {},
): FleetClipboardUpsertResult | null {
  const serialized = serializeClipboardFleet(fleet);
  if (!serialized) return null;

  const now = options.now ?? Date.now();
  const idGenerator = options.idGenerator ?? defaultIdGenerator;
  const memoInput = (options.memo ?? '').trim().slice(0, MAX_FLEET_CLIPBOARD_MEMO_LENGTH);
  const fingerprint = getClipboardFleetFingerprint(serialized);

  const normalized = normalizeFleetClipboardRecords(records);
  const existingIndex = normalized.findIndex(
    (rec) => getClipboardFleetFingerprint(rec.fleet) === fingerprint,
  );

  if (existingIndex >= 0) {
    const existing = normalized[existingIndex];
    if (existing.pinned) {
      return {
        records: normalized,
        status: 'existing-pinned',
        entryId: existing.id,
      };
    }
    const pinned = normalized.filter((rec) => rec.pinned);
    const otherUnpinned = normalized.filter((rec) => !rec.pinned && rec.id !== existing.id);
    const moved: FleetClipboardRecord = {
      ...existing,
      fleet: serialized,
      memo: existing.memo ? existing.memo : memoInput,
      createdAt: now,
    };
    return {
      records: enforceUnpinnedLimit([...pinned, moved, ...otherUnpinned]),
      status: 'moved',
      entryId: existing.id,
    };
  }

  const pinned = normalized.filter((rec) => rec.pinned);
  const unpinned = normalized.filter((rec) => !rec.pinned);
  const entryId = idGenerator();
  const created: FleetClipboardRecord = {
    id: entryId,
    fleet: serialized,
    pinned: false,
    memo: memoInput,
    createdAt: now,
  };
  return {
    records: enforceUnpinnedLimit([...pinned, created, ...unpinned]),
    status: 'added',
    entryId,
  };
}

export function removeFleetClipboardRecord(
  records: readonly FleetClipboardRecord[],
  id: string,
): FleetClipboardRecord[] {
  return records.filter((rec) => rec.id !== id);
}

export function togglePinFleetClipboardRecord(
  records: readonly FleetClipboardRecord[],
  id: string,
): FleetClipboardRecord[] {
  const target = records.find((rec) => rec.id === id);
  if (!target) return normalizeFleetClipboardRecords(records);

  const toggled: FleetClipboardRecord = { ...target, pinned: !target.pinned };
  const others = records.filter((rec) => rec.id !== id);
  const pinned = others.filter((rec) => rec.pinned);
  const unpinned = others.filter((rec) => !rec.pinned);

  if (toggled.pinned) {
    return [...pinned, toggled, ...unpinned];
  }
  return enforceUnpinnedLimit([...pinned, toggled, ...unpinned]);
}

export function updateFleetClipboardMemo(
  records: readonly FleetClipboardRecord[],
  id: string,
  memo: string,
): FleetClipboardRecord[] {
  const trimmed = memo.trim().slice(0, MAX_FLEET_CLIPBOARD_MEMO_LENGTH);
  return records.map((rec) => (rec.id === id ? { ...rec, memo: trimmed } : rec));
}

export function clearUnpinnedFleetClipboardRecords(
  records: readonly FleetClipboardRecord[],
): FleetClipboardRecord[] {
  return records.filter((rec) => rec.pinned);
}

export function reorderFleetClipboardGroup(
  records: readonly FleetClipboardRecord[],
  pinned: boolean,
  orderedIds: readonly string[],
): FleetClipboardRecord[] {
  const normalized = normalizeFleetClipboardRecords(records);
  const targetGroup = normalized.filter((rec) => rec.pinned === pinned);
  const otherGroup = normalized.filter((rec) => rec.pinned !== pinned);
  const byId = new Map(targetGroup.map((rec) => [rec.id, rec]));

  const reordered: FleetClipboardRecord[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < orderedIds.length; i += 1) {
    const id = orderedIds[i];
    const found = byId.get(id);
    if (found && !seen.has(id)) {
      reordered.push(found);
      seen.add(id);
    }
  }
  for (let i = 0; i < targetGroup.length; i += 1) {
    if (!seen.has(targetGroup[i].id)) {
      reordered.push(targetGroup[i]);
    }
  }
  return pinned ? [...reordered, ...otherGroup] : [...otherGroup, ...reordered];
}

function normalizeRecord(raw: unknown): FleetClipboardRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id) return null;
  if (!obj.fleet || typeof obj.fleet !== 'object') return null;
  const rawFleet = obj.fleet as Record<string, unknown>;
  if (!Array.isArray(rawFleet.s) || rawFleet.s.length === 0) return null;

  let activeCount = 0;
  const s: Array<SerializedClipboardShip | null> = rawFleet.s.map((entry) => {
    if (entry === null || entry === undefined) return null;
    const normalizedShip = normalizeSerializedClipboardShip(entry);
    if (!normalizedShip) return null;
    activeCount += 1;
    return normalizedShip;
  });

  if (activeCount === 0) return null;

  return {
    id: obj.id,
    fleet: { s },
    pinned: obj.pinned === true,
    memo: typeof obj.memo === 'string' ? obj.memo.slice(0, MAX_FLEET_CLIPBOARD_MEMO_LENGTH) : '',
    createdAt: typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : 0,
  };
}

export function readFleetClipboardRecordsFromStorage(): FleetClipboardRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FLEET_CLIPBOARD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const records: FleetClipboardRecord[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const normalized = normalizeRecord(parsed[i]);
      if (normalized) records.push(normalized);
    }
    return enforceUnpinnedLimit(normalizeFleetClipboardRecords(records));
  } catch {
    return [];
  }
}

export function writeFleetClipboardRecordsToStorage(records: readonly FleetClipboardRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(FLEET_CLIPBOARD_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // private mode 等で書き込みできなくてもアプリ本体には影響させない
  }
}
