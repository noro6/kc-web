import { computed, markRaw, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type Airbase from '@/classes/airbase/airbase';
import {
  AIRBASE_CLIPBOARD_STORAGE_KEY,
  clearUnpinnedAirbaseClipboardRecords,
  deserializeClipboardAirbase,
  readAirbaseClipboardRecordsFromStorage,
  removeAirbaseClipboardRecord,
  reorderAirbaseClipboardGroup,
  togglePinAirbaseClipboardRecord,
  updateAirbaseClipboardMemo,
  upsertAirbaseClipboardRecord,
  writeAirbaseClipboardRecordsToStorage,
  type AirbaseClipboardEntry,
  type AirbaseClipboardRecord,
} from '@/lib/airbaseClipboardStorage';
import type { ClipboardAddStatus } from '@/lib/shipClipboardStorage';
import { useMasterStore } from './master';

export const useAirbaseClipboardStore = defineStore('airbaseClipboard', () => {
  // Airbase / Item クラスインスタンスの Proxy 化を避けるため shallowRef + markRaw で保持する
  const entries = shallowRef<AirbaseClipboardEntry[]>([]);
  // マスタ未収録で表示できない項目も保存時に失わないよう、表示用 entries とは別に全件を保持する
  let allRecords: readonly AirbaseClipboardRecord[] = [];
  let hydrated = false;
  const targetAirbaseIndex = ref<number | null>(null);

  const count = computed(() => entries.value.length);
  const pinnedEntries = computed(() => entries.value.filter((entry) => entry.pinned));
  const unpinnedEntries = computed(() => entries.value.filter((entry) => !entry.pinned));
  const hasUnpinned = computed(() => unpinnedEntries.value.length > 0);

  function buildEntries(records: readonly AirbaseClipboardRecord[]): AirbaseClipboardEntry[] {
    const masterStore = useMasterStore();
    if (!masterStore.completed) return [];
    const itemMap = new Map(masterStore.items.map((m) => [m.id, m]));

    const next: AirbaseClipboardEntry[] = [];
    for (let i = 0; i < records.length; i += 1) {
      const record = records[i];
      const airbase = deserializeClipboardAirbase(record.airbase, itemMap);
      if (!airbase) continue;
      next.push({
        id: record.id,
        record,
        airbase: markRaw(airbase),
        pinned: record.pinned,
        memo: record.memo,
        createdAt: record.createdAt,
      });
    }
    return next;
  }

  function applyAndPersist(records: readonly AirbaseClipboardRecord[]): void {
    allRecords = records;
    entries.value = buildEntries(records);
    writeAirbaseClipboardRecordsToStorage(records);
  }

  function getCurrentRecords(): readonly AirbaseClipboardRecord[] {
    // 起動時の復元より先に操作されても、保存済みの内容を上書きしない
    if (!hydrated) hydrateFromStorage();
    return allRecords;
  }

  function hydrateFromStorage(): void {
    allRecords = readAirbaseClipboardRecordsFromStorage();
    hydrated = true;
    entries.value = buildEntries(allRecords);
  }

  function subscribeStorageSync(): () => void {
    if (typeof window === 'undefined') return () => {};
    const onStorage = (event: StorageEvent): void => {
      if (event.key !== AIRBASE_CLIPBOARD_STORAGE_KEY && event.key !== null) return;
      hydrateFromStorage();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  }

  function addAirbase(
    airbase: Airbase,
    defaultMemo = '',
  ): { status: ClipboardAddStatus; entryId: string } | null {
    const masterStore = useMasterStore();
    if (!masterStore.completed) return null;
    const result = upsertAirbaseClipboardRecord(getCurrentRecords(), airbase, { memo: defaultMemo });
    if (!result) return null;
    applyAndPersist(result.records);
    return { status: result.status, entryId: result.entryId };
  }

  function addAirbases(airbases: readonly Airbase[]): { added: number; moved: number; existingPinned: number } {
    const summary = { added: 0, moved: 0, existingPinned: 0 };
    if (!airbases.length) return summary;
    const masterStore = useMasterStore();
    if (!masterStore.completed) return summary;

    let records = getCurrentRecords();
    const baseNow = Date.now();
    // 一括追加やデッキビルダー読込で第1航空隊が先頭に並ぶよう末尾から順に upsert する
    for (let i = airbases.length - 1; i >= 0; i -= 1) {
      const result = upsertAirbaseClipboardRecord(records, airbases[i], {
        now: baseNow + (airbases.length - i),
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
    const next = removeAirbaseClipboardRecord(getCurrentRecords(), id);
    applyAndPersist(next);
  }

  function clearUnpinned(): void {
    const next = clearUnpinnedAirbaseClipboardRecords(getCurrentRecords());
    applyAndPersist(next);
  }

  function togglePin(id: string): void {
    const next = togglePinAirbaseClipboardRecord(getCurrentRecords(), id);
    applyAndPersist(next);
  }

  function setMemo(id: string, memo: string): void {
    const next = updateAirbaseClipboardMemo(getCurrentRecords(), id, memo);
    applyAndPersist(next);
  }

  function reorderGroup(pinned: boolean, orderedIds: readonly string[]): void {
    const next = reorderAirbaseClipboardGroup(getCurrentRecords(), pinned, orderedIds);
    applyAndPersist(next);
  }

  function setTargetAirbaseIndex(index: number | null): void {
    targetAirbaseIndex.value = index;
  }

  function clearTargetAirbaseIndex(): void {
    targetAirbaseIndex.value = null;
  }

  return {
    entries,
    targetAirbaseIndex,
    count,
    pinnedEntries,
    unpinnedEntries,
    hasUnpinned,
    hydrateFromStorage,
    subscribeStorageSync,
    addAirbase,
    addAirbases,
    removeEntry,
    clearUnpinned,
    togglePin,
    setMemo,
    reorderGroup,
    setTargetAirbaseIndex,
    clearTargetAirbaseIndex,
  };
});
