import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import Item from '@/classes/item/item';
import type ItemMaster from '@/classes/item/itemMaster';

export const SHIP_CLIPBOARD_STORAGE_KEY = 'kc-web-v3-ship-clipboard';
export const MAX_UNPINNED_CLIPBOARD_ENTRIES = 30;
export const MAX_CLIPBOARD_MEMO_LENGTH = 40;

export interface SerializedClipboardItem {
  /** 装備マスタ ID */
  i: number;
  /** 搭載数 */
  s?: number;
  /** 熟練度 (0-120) */
  l?: number;
  /** 改修値 (0-10) */
  r?: number;
}

export interface SerializedClipboardShip {
  /** 艦娘マスタ ID */
  i: number;
  /** 通常スロット装備 */
  is: SerializedClipboardItem[];
  /** 補強増設装備 */
  ex?: SerializedClipboardItem;
  /** 個体ごとの最大搭載数（マスタと異なる場合のみ） */
  sl?: number[];
  /** 耐久 */
  hp?: number;
  /** 素対潜 */
  as?: number;
  /** 運 */
  lu?: number;
  /** Lv */
  lv?: number;
  /** 対空 */
  aa?: number;
  /** 有効フラグ */
  ac?: boolean;
  /** 補強増設開放 */
  re?: boolean;
  /** 海色リボン/白たすき */
  sp?: number;
  /** お札海域 */
  ar?: number;
  /** 在籍管理ユニーク ID */
  un?: number;
}

export interface ShipClipboardRecord {
  id: string;
  ship: SerializedClipboardShip;
  pinned: boolean;
  memo: string;
  createdAt: number;
}

export interface ShipClipboardEntry {
  id: string;
  record: ShipClipboardRecord;
  ship: Ship;
  pinned: boolean;
  memo: string;
  createdAt: number;
}

export type ClipboardAddStatus = 'added' | 'moved' | 'existing-pinned';

export interface ClipboardUpsertResult {
  records: ShipClipboardRecord[];
  status: ClipboardAddStatus;
  entryId: string;
}

function defaultIdGenerator(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function serializeClipboardItem(item: Item): SerializedClipboardItem {
  const data: SerializedClipboardItem = { i: item.data.id };
  if (item.fullSlot) data.s = item.fullSlot;
  if (item.level) data.l = item.level;
  if (item.remodel) data.r = item.remodel;
  return data;
}

export function normalizeSerializedClipboardItem(raw: unknown): SerializedClipboardItem {
  if (!raw || typeof raw !== 'object') return { i: 0 };
  const obj = raw as Record<string, unknown>;
  const i = typeof obj.i === 'number' && Number.isFinite(obj.i) ? obj.i : 0;
  const result: SerializedClipboardItem = { i };
  if (typeof obj.s === 'number' && Number.isFinite(obj.s) && obj.s !== 0) result.s = obj.s;
  if (typeof obj.l === 'number' && Number.isFinite(obj.l) && obj.l !== 0) result.l = obj.l;
  if (typeof obj.r === 'number' && Number.isFinite(obj.r) && obj.r !== 0) result.r = obj.r;
  return result;
}

export function serializeClipboardShip(ship: Ship): SerializedClipboardShip {
  const data: SerializedClipboardShip = {
    i: ship.data.id,
    is: ship.items.map(serializeClipboardItem),
  };

  if (ship.exItem.data.id > 0 || ship.exItem.remodel > 0 || ship.exItem.level > 0) {
    data.ex = serializeClipboardItem(ship.exItem);
  }
  if (ship.slots.some((slot, idx) => slot !== ship.data.slots[idx])) {
    data.sl = ship.slots.slice();
  }
  if (ship.hp) data.hp = ship.hp;
  if (ship.asw) data.as = ship.asw;
  if (ship.luck) data.lu = ship.luck;
  if (ship.level) data.lv = ship.level;
  if (ship.antiAir) data.aa = ship.antiAir;
  if (ship.isActive === false) data.ac = false;
  if (ship.releaseExpand) data.re = true;
  if (ship.spEffectItemId) data.sp = ship.spEffectItemId;
  if (ship.area > 0) data.ar = ship.area;
  if (ship.uniqueId) data.un = ship.uniqueId;

  return data;
}

export function deserializeClipboardShip(
  data: SerializedClipboardShip,
  shipMasters: readonly ShipMaster[] | Map<number, ShipMaster>,
  itemMasters: readonly ItemMaster[] | Map<number, ItemMaster>,
): Ship | null {
  const shipMap = shipMasters instanceof Map
    ? shipMasters
    : new Map(shipMasters.map((m) => [m.id, m]));
  const itemMap = itemMasters instanceof Map
    ? itemMasters
    : new Map(itemMasters.map((m) => [m.id, m]));

  const shipMaster = shipMap.get(data.i);
  if (!shipMaster) return null;

  const items: Item[] = (Array.isArray(data.is) ? data.is : []).map((raw) => {
    const master = raw.i > 0 ? itemMap.get(raw.i) : undefined;
    if (master) {
      return new Item({
        master,
        slot: raw.s,
        level: raw.l,
        remodel: raw.r,
      });
    }
    return new Item({ slot: raw.s });
  });

  let exItem = new Item();
  if (data.ex && data.ex.i > 0) {
    const exMaster = itemMap.get(data.ex.i);
    if (exMaster) {
      exItem = new Item({
        master: exMaster,
        level: data.ex.l,
        remodel: data.ex.r,
      });
    }
  }

  return new Ship({
    master: shipMaster,
    slots: data.sl ? data.sl.slice() : undefined,
    items,
    exItem,
    antiAir: data.aa,
    hp: data.hp,
    asw: data.as,
    luck: data.lu,
    level: data.lv,
    isActive: data.ac !== false,
    isEscort: false,
    area: data.ar && data.ar > 0 ? data.ar : undefined,
    uniqueId: data.un ?? undefined,
    releaseExpand: Boolean(data.re),
    spEffectItemId: data.sp ?? 0,
  });
}

export function canonicalClipboardItem(item: SerializedClipboardItem): SerializedClipboardItem {
  return {
    i: item.i || 0,
    s: item.s || 0,
    l: item.l || 0,
    r: item.r || 0,
  };
}

/** キー順を固定した JSON 文字列で同一艦＋装備・ステータス構成を判定する */
export function getClipboardShipFingerprint(data: SerializedClipboardShip): string {
  return JSON.stringify({
    i: data.i,
    is: (Array.isArray(data.is) ? data.is : []).map(canonicalClipboardItem),
    ex: data.ex ? canonicalClipboardItem(data.ex) : { i: 0, s: 0, l: 0, r: 0 },
    sl: data.sl ?? null,
    hp: data.hp ?? 0,
    as: data.as ?? 0,
    lu: data.lu ?? 0,
    lv: data.lv ?? 0,
    aa: data.aa ?? 0,
    ac: data.ac !== false,
    re: Boolean(data.re),
    sp: data.sp ?? 0,
    ar: data.ar && data.ar > 0 ? data.ar : 0,
    un: data.un ?? 0,
  });
}

/** ピン留め群を先頭、未ピン群を後ろへ整列する */
export function normalizeClipboardRecords(records: readonly ShipClipboardRecord[]): ShipClipboardRecord[] {
  const pinned: ShipClipboardRecord[] = [];
  const unpinned: ShipClipboardRecord[] = [];
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec.pinned) pinned.push(rec);
    else unpinned.push(rec);
  }
  return pinned.concat(unpinned);
}

function enforceUnpinnedLimit(records: readonly ShipClipboardRecord[]): ShipClipboardRecord[] {
  const pinned: ShipClipboardRecord[] = [];
  const unpinned: ShipClipboardRecord[] = [];
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec.pinned) pinned.push(rec);
    else unpinned.push(rec);
  }
  return pinned.concat(unpinned.slice(0, MAX_UNPINNED_CLIPBOARD_ENTRIES));
}

export function upsertClipboardRecord(
  records: readonly ShipClipboardRecord[],
  ship: Ship,
  now = Date.now(),
  idGenerator: () => string = defaultIdGenerator,
): ClipboardUpsertResult {
  const serialized = serializeClipboardShip(ship);
  const fingerprint = getClipboardShipFingerprint(serialized);

  const normalized = normalizeClipboardRecords(records);
  const existingIndex = normalized.findIndex(
    (rec) => getClipboardShipFingerprint(rec.ship) === fingerprint,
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
    const moved: ShipClipboardRecord = {
      ...existing,
      ship: serialized,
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
  const created: ShipClipboardRecord = {
    id: entryId,
    ship: serialized,
    pinned: false,
    memo: '',
    createdAt: now,
  };
  return {
    records: enforceUnpinnedLimit([...pinned, created, ...unpinned]),
    status: 'added',
    entryId,
  };
}

export function removeClipboardRecord(
  records: readonly ShipClipboardRecord[],
  id: string,
): ShipClipboardRecord[] {
  return records.filter((rec) => rec.id !== id);
}

export function togglePinClipboardRecord(
  records: readonly ShipClipboardRecord[],
  id: string,
): ShipClipboardRecord[] {
  const target = records.find((rec) => rec.id === id);
  if (!target) return normalizeClipboardRecords(records);

  const toggled: ShipClipboardRecord = { ...target, pinned: !target.pinned };
  const others = records.filter((rec) => rec.id !== id);
  const pinned = others.filter((rec) => rec.pinned);
  const unpinned = others.filter((rec) => !rec.pinned);

  if (toggled.pinned) {
    return [...pinned, toggled, ...unpinned];
  }
  return enforceUnpinnedLimit([...pinned, toggled, ...unpinned]);
}

export function updateClipboardMemo(
  records: readonly ShipClipboardRecord[],
  id: string,
  memo: string,
): ShipClipboardRecord[] {
  const trimmed = memo.trim().slice(0, MAX_CLIPBOARD_MEMO_LENGTH);
  return records.map((rec) => (rec.id === id ? { ...rec, memo: trimmed } : rec));
}

export function clearUnpinnedClipboardRecords(
  records: readonly ShipClipboardRecord[],
): ShipClipboardRecord[] {
  return records.filter((rec) => rec.pinned);
}

export function reorderClipboardGroup(
  records: readonly ShipClipboardRecord[],
  pinned: boolean,
  orderedIds: readonly string[],
): ShipClipboardRecord[] {
  const normalized = normalizeClipboardRecords(records);
  const targetGroup = normalized.filter((rec) => rec.pinned === pinned);
  const otherGroup = normalized.filter((rec) => rec.pinned !== pinned);
  const byId = new Map(targetGroup.map((rec) => [rec.id, rec]));

  const reordered: ShipClipboardRecord[] = [];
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

/** クリップボードから配置先スロットへ展開するための独立コピーを作成する */
export function cloneShipForSlot(source: Ship, targetIsEscort: boolean): Ship {
  return new Ship({
    ship: source,
    isEscort: targetIsEscort,
    items: source.items.map((it) => new Item({ item: it })),
    exItem: new Item({ item: source.exItem }),
  });
}

export function normalizeSerializedClipboardShip(raw: unknown): SerializedClipboardShip | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawShip = raw as Record<string, unknown>;
  if (typeof rawShip.i !== 'number' || !Number.isFinite(rawShip.i) || rawShip.i <= 0) return null;

  const ship: SerializedClipboardShip = {
    i: rawShip.i,
    is: Array.isArray(rawShip.is) ? rawShip.is.map(normalizeSerializedClipboardItem) : [],
  };
  if (rawShip.ex && typeof rawShip.ex === 'object') {
    const ex = normalizeSerializedClipboardItem(rawShip.ex);
    if (ex.i > 0 || ex.r || ex.l) ship.ex = ex;
  }
  if (Array.isArray(rawShip.sl)) {
    ship.sl = rawShip.sl.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0));
  }
  if (typeof rawShip.hp === 'number' && Number.isFinite(rawShip.hp) && rawShip.hp > 0) ship.hp = rawShip.hp;
  if (typeof rawShip.as === 'number' && Number.isFinite(rawShip.as) && rawShip.as > 0) ship.as = rawShip.as;
  if (typeof rawShip.lu === 'number' && Number.isFinite(rawShip.lu) && rawShip.lu > 0) ship.lu = rawShip.lu;
  if (typeof rawShip.lv === 'number' && Number.isFinite(rawShip.lv) && rawShip.lv > 0) ship.lv = rawShip.lv;
  if (typeof rawShip.aa === 'number' && Number.isFinite(rawShip.aa) && rawShip.aa > 0) ship.aa = rawShip.aa;
  if (rawShip.ac === false) ship.ac = false;
  if (rawShip.re === true) ship.re = true;
  if (typeof rawShip.sp === 'number' && Number.isFinite(rawShip.sp) && rawShip.sp > 0) ship.sp = rawShip.sp;
  if (typeof rawShip.ar === 'number' && Number.isFinite(rawShip.ar) && rawShip.ar > 0) ship.ar = rawShip.ar;
  if (typeof rawShip.un === 'number' && Number.isFinite(rawShip.un) && rawShip.un > 0) ship.un = rawShip.un;

  return ship;
}

function normalizeRecord(raw: unknown): ShipClipboardRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id) return null;
  const ship = normalizeSerializedClipboardShip(obj.ship);
  if (!ship) return null;

  return {
    id: obj.id,
    ship,
    pinned: obj.pinned === true,
    memo: typeof obj.memo === 'string' ? obj.memo.slice(0, MAX_CLIPBOARD_MEMO_LENGTH) : '',
    createdAt: typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : 0,
  };
}

export function readClipboardRecordsFromStorage(): ShipClipboardRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SHIP_CLIPBOARD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const records: ShipClipboardRecord[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const normalized = normalizeRecord(parsed[i]);
      if (normalized) records.push(normalized);
    }
    return enforceUnpinnedLimit(normalizeClipboardRecords(records));
  } catch {
    return [];
  }
}

export function writeClipboardRecordsToStorage(records: readonly ShipClipboardRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SHIP_CLIPBOARD_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // private mode 等で書き込みできなくてもアプリ本体には影響させない
  }
}
