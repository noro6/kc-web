import { computed, markRaw, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type Fleet from '@/classes/fleet/fleet';
import {
  clearUnpinnedFleetClipboardRecords,
  deserializeClipboardFleet,
  FLEET_CLIPBOARD_STORAGE_KEY,
  readFleetClipboardRecordsFromStorage,
  removeFleetClipboardRecord,
  reorderFleetClipboardGroup,
  togglePinFleetClipboardRecord,
  updateFleetClipboardMemo,
  upsertFleetClipboardRecord,
  writeFleetClipboardRecordsToStorage,
  type FleetClipboardEntry,
  type FleetClipboardRecord,
} from '@/lib/fleetClipboardStorage';
import type { ClipboardAddStatus } from '@/lib/shipClipboardStorage';
import { useMasterStore } from './master';

export const useFleetClipboardStore = defineStore('fleetClipboard', () => {
  // Fleet / Ship / Item クラスインスタンスの Proxy 化を避けるため shallowRef + markRaw で保持する
  const entries = shallowRef<FleetClipboardEntry[]>([]);
  // マスタ未収録で表示できない項目も保存時に失わないよう、表示用 entries とは別に全件を保持する
  let allRecords: readonly FleetClipboardRecord[] = [];
  let hydrated = false;
  const targetFleetIndex = ref<number | null>(null);

  const count = computed(() => entries.value.length);
  const pinnedEntries = computed(() => entries.value.filter((entry) => entry.pinned));
  const unpinnedEntries = computed(() => entries.value.filter((entry) => !entry.pinned));
  const hasUnpinned = computed(() => unpinnedEntries.value.length > 0);

  function buildEntries(records: readonly FleetClipboardRecord[]): FleetClipboardEntry[] {
    const masterStore = useMasterStore();
    if (!masterStore.completed) return [];
    const shipMap = new Map(masterStore.ships.map((m) => [m.id, m]));
    const itemMap = new Map(masterStore.items.map((m) => [m.id, m]));

    const next: FleetClipboardEntry[] = [];
    for (let i = 0; i < records.length; i += 1) {
      const record = records[i];
      const fleet = deserializeClipboardFleet(record.fleet, shipMap, itemMap);
      if (!fleet) continue;
      next.push({
        id: record.id,
        record,
        fleet: markRaw(fleet),
        pinned: record.pinned,
        memo: record.memo,
        createdAt: record.createdAt,
      });
    }
    return next;
  }

  function applyAndPersist(records: readonly FleetClipboardRecord[]): void {
    allRecords = records;
    entries.value = buildEntries(records);
    writeFleetClipboardRecordsToStorage(records);
  }

  function getCurrentRecords(): readonly FleetClipboardRecord[] {
    // 起動時の復元より先に操作されても、保存済みの内容を上書きしない
    if (!hydrated) hydrateFromStorage();
    return allRecords;
  }

  function hydrateFromStorage(): void {
    allRecords = readFleetClipboardRecordsFromStorage();
    hydrated = true;
    entries.value = buildEntries(allRecords);
  }

  function subscribeStorageSync(): () => void {
    if (typeof window === 'undefined') return () => {};
    const onStorage = (event: StorageEvent): void => {
      if (event.key !== FLEET_CLIPBOARD_STORAGE_KEY && event.key !== null) return;
      hydrateFromStorage();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  }

  function addFleet(
    fleet: Fleet,
    defaultMemo = '',
  ): { status: ClipboardAddStatus; entryId: string } | null {
    const masterStore = useMasterStore();
    if (!masterStore.completed) return null;
    const result = upsertFleetClipboardRecord(getCurrentRecords(), fleet, { memo: defaultMemo });
    if (!result) return null;
    applyAndPersist(result.records);
    return { status: result.status, entryId: result.entryId };
  }

  function addFleets(fleets: readonly Fleet[]): { added: number; moved: number; existingPinned: number } {
    const summary = { added: 0, moved: 0, existingPinned: 0 };
    if (!fleets.length) return summary;
    const masterStore = useMasterStore();
    if (!masterStore.completed) return summary;

    let records = getCurrentRecords();
    const baseNow = Date.now();
    // デッキビルダー一括読込で第1艦隊が先頭に並ぶよう末尾から順に upsert する
    for (let i = fleets.length - 1; i >= 0; i -= 1) {
      const result = upsertFleetClipboardRecord(records, fleets[i], {
        now: baseNow + (fleets.length - i),
      });
      if (!result) continue;
      records = result.records;
      if (result.status === 'added') summary.added += 1;
      else if (result.status === 'moved') summary.moved += 1;
      else summary.existingPinned += 1;
    }

    if (summary.added > 0 || summary.moved > 0) {
      applyAndPersist(records);
    }
    return summary;
  }

  function removeEntry(id: string): void {
    const next = removeFleetClipboardRecord(getCurrentRecords(), id);
    applyAndPersist(next);
  }

  function clearUnpinned(): void {
    const next = clearUnpinnedFleetClipboardRecords(getCurrentRecords());
    applyAndPersist(next);
  }

  function togglePin(id: string): void {
    const next = togglePinFleetClipboardRecord(getCurrentRecords(), id);
    applyAndPersist(next);
  }

  function setMemo(id: string, memo: string): void {
    const next = updateFleetClipboardMemo(getCurrentRecords(), id, memo);
    applyAndPersist(next);
  }

  function reorderGroup(pinned: boolean, orderedIds: readonly string[]): void {
    const next = reorderFleetClipboardGroup(getCurrentRecords(), pinned, orderedIds);
    applyAndPersist(next);
  }

  function setTargetFleetIndex(index: number | null): void {
    targetFleetIndex.value = index;
  }

  function clearTargetFleetIndex(): void {
    targetFleetIndex.value = null;
  }

  return {
    entries,
    targetFleetIndex,
    count,
    pinnedEntries,
    unpinnedEntries,
    hasUnpinned,
    hydrateFromStorage,
    subscribeStorageSync,
    addFleet,
    addFleets,
    removeEntry,
    clearUnpinned,
    togglePin,
    setMemo,
    reorderGroup,
    setTargetFleetIndex,
    clearTargetFleetIndex,
  };
});
