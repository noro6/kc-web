import Airbase from '@/classes/airbase/airbase';
import { AB_MODE } from '@/classes/const';
import Item from '@/classes/item/item';
import type ItemMaster from '@/classes/item/itemMaster';
import {
  canonicalClipboardItem,
  MAX_CLIPBOARD_MEMO_LENGTH,
  normalizeSerializedClipboardItem,
  serializeClipboardItem,
  type ClipboardAddStatus,
  type SerializedClipboardItem,
} from './shipClipboardStorage';

export const AIRBASE_CLIPBOARD_STORAGE_KEY = 'kc-web-v3-airbase-clipboard';
export const MAX_UNPINNED_AIRBASE_CLIPBOARD_ENTRIES = 30;
export const MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH = MAX_CLIPBOARD_MEMO_LENGTH;
const AIRBASE_SLOT_COUNT = 4;

export interface SerializedClipboardAirbase {
  /** 常に 4 スロット長で空スロット位置 { i: 0 } を保持する（mode / battleTarget は保持しない） */
  is: SerializedClipboardItem[];
}

export interface AirbaseClipboardRecord {
  id: string;
  airbase: SerializedClipboardAirbase;
  pinned: boolean;
  memo: string;
  createdAt: number;
}

export interface AirbaseClipboardEntry {
  id: string;
  record: AirbaseClipboardRecord;
  airbase: Airbase;
  pinned: boolean;
  memo: string;
  createdAt: number;
}

export interface AirbaseClipboardUpsertResult {
  records: AirbaseClipboardRecord[];
  status: ClipboardAddStatus;
  entryId: string;
}

export interface AirbaseClipboardUpsertOptions {
  memo?: string;
  now?: number;
  idGenerator?: () => string;
}

function defaultIdGenerator(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function serializeClipboardAirbase(airbase: Airbase): SerializedClipboardAirbase | null {
  let activeCount = 0;
  const is: SerializedClipboardItem[] = [];
  for (let idx = 0; idx < AIRBASE_SLOT_COUNT; idx += 1) {
    const item = airbase.items[idx];
    if (item && item.data.id > 0) {
      activeCount += 1;
      is.push(serializeClipboardItem(item));
    } else {
      is.push({ i: 0 });
    }
  }
  if (activeCount === 0) return null;
  return { is };
}

export function deserializeClipboardAirbase(
  data: SerializedClipboardAirbase,
  itemMasters: readonly ItemMaster[] | Map<number, ItemMaster>,
): Airbase | null {
  if (!data || !Array.isArray(data.is) || data.is.length === 0) return null;
  const itemMap = itemMasters instanceof Map
    ? itemMasters
    : new Map(itemMasters.map((m) => [m.id, m]));

  let activeCount = 0;
  const items: Item[] = [];
  for (let idx = 0; idx < AIRBASE_SLOT_COUNT; idx += 1) {
    const raw = data.is[idx];
    if (raw && raw.i > 0) {
      const master = itemMap.get(raw.i);
      if (master) {
        activeCount += 1;
        items.push(new Item({
          master,
          slot: raw.s ?? 0,
          level: raw.l,
          remodel: raw.r,
        }));
        continue;
      }
    }
    items.push(new Item());
  }

  if (activeCount === 0) return null;
  return new Airbase({ items, mode: AB_MODE.BATTLE });
}

/** クリップボード基地から展開先へ入れる独立コピー 4 スロット配列を作成する */
export function cloneAirbaseItems(source: Airbase): Item[] {
  const items: Item[] = [];
  for (let idx = 0; idx < AIRBASE_SLOT_COUNT; idx += 1) {
    const item = source.items[idx];
    items.push(item && item.data.id > 0 ? new Item({ item }) : new Item());
  }
  return items;
}

/** 4 スロット固定長・各スロット構成まで含めた同一基地フィンガープリント */
export function getClipboardAirbaseFingerprint(data: SerializedClipboardAirbase): string {
  const slots: SerializedClipboardItem[] = [];
  for (let idx = 0; idx < AIRBASE_SLOT_COUNT; idx += 1) {
    const raw = Array.isArray(data.is) ? data.is[idx] : undefined;
    slots.push(raw ? canonicalClipboardItem(raw) : { i: 0, s: 0, l: 0, r: 0 });
  }
  return JSON.stringify(slots);
}

/** ピン留め群を先頭、未ピン群を後ろへ整列する */
export function normalizeAirbaseClipboardRecords(
  records: readonly AirbaseClipboardRecord[],
): AirbaseClipboardRecord[] {
  const pinned: AirbaseClipboardRecord[] = [];
  const unpinned: AirbaseClipboardRecord[] = [];
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec.pinned) pinned.push(rec);
    else unpinned.push(rec);
  }
  return pinned.concat(unpinned);
}

function enforceUnpinnedLimit(records: readonly AirbaseClipboardRecord[]): AirbaseClipboardRecord[] {
  const pinned: AirbaseClipboardRecord[] = [];
  const unpinned: AirbaseClipboardRecord[] = [];
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec.pinned) pinned.push(rec);
    else unpinned.push(rec);
  }
  return pinned.concat(unpinned.slice(0, MAX_UNPINNED_AIRBASE_CLIPBOARD_ENTRIES));
}

export function upsertAirbaseClipboardRecord(
  records: readonly AirbaseClipboardRecord[],
  airbase: Airbase,
  options: AirbaseClipboardUpsertOptions = {},
): AirbaseClipboardUpsertResult | null {
  const serialized = serializeClipboardAirbase(airbase);
  if (!serialized) return null;

  const now = options.now ?? Date.now();
  const idGenerator = options.idGenerator ?? defaultIdGenerator;
  const memoInput = (options.memo ?? '').trim().slice(0, MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH);
  const fingerprint = getClipboardAirbaseFingerprint(serialized);

  const normalized = normalizeAirbaseClipboardRecords(records);
  const existingIndex = normalized.findIndex(
    (rec) => getClipboardAirbaseFingerprint(rec.airbase) === fingerprint,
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
    const moved: AirbaseClipboardRecord = {
      ...existing,
      airbase: serialized,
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
  const created: AirbaseClipboardRecord = {
    id: entryId,
    airbase: serialized,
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

export function removeAirbaseClipboardRecord(
  records: readonly AirbaseClipboardRecord[],
  id: string,
): AirbaseClipboardRecord[] {
  return records.filter((rec) => rec.id !== id);
}

export function togglePinAirbaseClipboardRecord(
  records: readonly AirbaseClipboardRecord[],
  id: string,
): AirbaseClipboardRecord[] {
  const target = records.find((rec) => rec.id === id);
  if (!target) return normalizeAirbaseClipboardRecords(records);

  const toggled: AirbaseClipboardRecord = { ...target, pinned: !target.pinned };
  const others = records.filter((rec) => rec.id !== id);
  const pinned = others.filter((rec) => rec.pinned);
  const unpinned = others.filter((rec) => !rec.pinned);

  if (toggled.pinned) {
    return [...pinned, toggled, ...unpinned];
  }
  return enforceUnpinnedLimit([...pinned, toggled, ...unpinned]);
}

export function updateAirbaseClipboardMemo(
  records: readonly AirbaseClipboardRecord[],
  id: string,
  memo: string,
): AirbaseClipboardRecord[] {
  const trimmed = memo.trim().slice(0, MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH);
  return records.map((rec) => (rec.id === id ? { ...rec, memo: trimmed } : rec));
}

export function clearUnpinnedAirbaseClipboardRecords(
  records: readonly AirbaseClipboardRecord[],
): AirbaseClipboardRecord[] {
  return records.filter((rec) => rec.pinned);
}

export function reorderAirbaseClipboardGroup(
  records: readonly AirbaseClipboardRecord[],
  pinned: boolean,
  orderedIds: readonly string[],
): AirbaseClipboardRecord[] {
  const normalized = normalizeAirbaseClipboardRecords(records);
  const targetGroup = normalized.filter((rec) => rec.pinned === pinned);
  const otherGroup = normalized.filter((rec) => rec.pinned !== pinned);
  const byId = new Map(targetGroup.map((rec) => [rec.id, rec]));

  const reordered: AirbaseClipboardRecord[] = [];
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

function normalizeRecord(raw: unknown): AirbaseClipboardRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id) return null;
  if (!obj.airbase || typeof obj.airbase !== 'object') return null;
  const rawAirbase = obj.airbase as Record<string, unknown>;
  if (!Array.isArray(rawAirbase.is) || rawAirbase.is.length === 0) return null;

  let activeCount = 0;
  const is: SerializedClipboardItem[] = [];
  for (let idx = 0; idx < AIRBASE_SLOT_COUNT; idx += 1) {
    const normalizedItem = normalizeSerializedClipboardItem(rawAirbase.is[idx]);
    if (normalizedItem.i > 0) {
      activeCount += 1;
      is.push(normalizedItem);
    } else {
      is.push({ i: 0 });
    }
  }

  if (activeCount === 0) return null;

  return {
    id: obj.id,
    airbase: { is },
    pinned: obj.pinned === true,
    memo: typeof obj.memo === 'string' ? obj.memo.slice(0, MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH) : '',
    createdAt: typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : 0,
  };
}

export function readAirbaseClipboardRecordsFromStorage(): AirbaseClipboardRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AIRBASE_CLIPBOARD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const records: AirbaseClipboardRecord[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const normalized = normalizeRecord(parsed[i]);
      if (normalized) records.push(normalized);
    }
    return enforceUnpinnedLimit(normalizeAirbaseClipboardRecords(records));
  } catch {
    return [];
  }
}

export function writeAirbaseClipboardRecordsToStorage(records: readonly AirbaseClipboardRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(AIRBASE_CLIPBOARD_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // private mode 等で書き込みできなくてもアプリ本体には影響させない
  }
}
