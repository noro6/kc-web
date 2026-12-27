import { computed, markRaw, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type Ship from '@/classes/fleet/ship';
import {
  clearUnpinnedClipboardRecords,
  deserializeClipboardShip,
  readClipboardRecordsFromStorage,
  removeClipboardRecord,
  reorderClipboardGroup,
  SHIP_CLIPBOARD_STORAGE_KEY,
  togglePinClipboardRecord,
  updateClipboardMemo,
  upsertClipboardRecord,
  writeClipboardRecordsToStorage,
  type ClipboardAddStatus,
  type ShipClipboardEntry,
  type ShipClipboardRecord,
} from '@/lib/shipClipboardStorage';
import { useMasterStore } from './master';

export const useShipClipboardStore = defineStore('shipClipboard', () => {
  // Ship / Item クラスインスタンスの Proxy 化を避けるため shallowRef + markRaw で保持する
  const entries = shallowRef<ShipClipboardEntry[]>([]);
  // マスタ未収録で表示できない項目も保存時に失わないよう、表示用 entries とは別に全件を保持する
  let allRecords: readonly ShipClipboardRecord[] = [];
  let hydrated = false;
  const targetSlot = ref<{ fleetIndex: number; shipIndex: number } | null>(null);

  const count = computed(() => entries.value.length);
  const pinnedEntries = computed(() => entries.value.filter((entry) => entry.pinned));
  const unpinnedEntries = computed(() => entries.value.filter((entry) => !entry.pinned));
  const hasUnpinned = computed(() => unpinnedEntries.value.length > 0);

  function buildEntries(records: readonly ShipClipboardRecord[]): ShipClipboardEntry[] {
    const masterStore = useMasterStore();
    if (!masterStore.completed) return [];
    const shipMap = new Map(masterStore.ships.map((m) => [m.id, m]));
    const itemMap = new Map(masterStore.items.map((m) => [m.id, m]));

    const next: ShipClipboardEntry[] = [];
    for (let i = 0; i < records.length; i += 1) {
      const record = records[i];
      const ship = deserializeClipboardShip(record.ship, shipMap, itemMap);
      if (!ship) continue;
      next.push({
        id: record.id,
        record,
        ship: markRaw(ship),
        pinned: record.pinned,
        memo: record.memo,
        createdAt: record.createdAt,
      });
    }
    return next;
  }

  function applyAndPersist(records: readonly ShipClipboardRecord[]): void {
    allRecords = records;
    entries.value = buildEntries(records);
    writeClipboardRecordsToStorage(records);
  }

  function getCurrentRecords(): readonly ShipClipboardRecord[] {
    // 起動時の復元より先に操作されても、保存済みの内容を上書きしない
    if (!hydrated) hydrateFromStorage();
    return allRecords;
  }

  function hydrateFromStorage(): void {
    allRecords = readClipboardRecordsFromStorage();
    hydrated = true;
    entries.value = buildEntries(allRecords);
  }

  function subscribeStorageSync(): () => void {
    if (typeof window === 'undefined') return () => {};
    const onStorage = (event: StorageEvent): void => {
      if (event.key !== SHIP_CLIPBOARD_STORAGE_KEY && event.key !== null) return;
      hydrateFromStorage();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  }

  function addShip(ship: Ship): { status: ClipboardAddStatus; entryId: string } | null {
    if (!ship || ship.isEmpty || ship.isTray || ship.data.id <= 0) return null;
    const masterStore = useMasterStore();
    if (!masterStore.completed) return null;
    const result = upsertClipboardRecord(getCurrentRecords(), ship);
    applyAndPersist(result.records);
    return { status: result.status, entryId: result.entryId };
  }

  function removeEntry(id: string): void {
    const next = removeClipboardRecord(getCurrentRecords(), id);
    applyAndPersist(next);
  }

  function clearUnpinned(): void {
    const next = clearUnpinnedClipboardRecords(getCurrentRecords());
    applyAndPersist(next);
  }

  function togglePin(id: string): void {
    const next = togglePinClipboardRecord(getCurrentRecords(), id);
    applyAndPersist(next);
  }

  function setMemo(id: string, memo: string): void {
    const next = updateClipboardMemo(getCurrentRecords(), id, memo);
    applyAndPersist(next);
  }

  function reorderGroup(pinned: boolean, orderedIds: readonly string[]): void {
    const next = reorderClipboardGroup(getCurrentRecords(), pinned, orderedIds);
    applyAndPersist(next);
  }

  function setTargetSlot(target: { fleetIndex: number; shipIndex: number } | null): void {
    targetSlot.value = target;
  }

  function clearTargetSlot(): void {
    targetSlot.value = null;
  }

  return {
    entries,
    targetSlot,
    count,
    pinnedEntries,
    unpinnedEntries,
    hasUnpinned,
    hydrateFromStorage,
    subscribeStorageSync,
    addShip,
    removeEntry,
    clearUnpinned,
    togglePin,
    setMemo,
    reorderGroup,
    setTargetSlot,
    clearTargetSlot,
  };
});
