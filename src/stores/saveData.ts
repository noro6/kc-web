import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type CalcManager from '@/classes/calcManager';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import Ship from '@/classes/fleet/ship';
import type ItemMaster from '@/classes/item/itemMaster';
import SaveData from '@/classes/saveData/saveData';
import { replaceEnemyMasterInBattleInfo } from '@/composables/enemyMutations';
import {
  buildSaveDataTree,
  collectSubtreeFolderIds,
  createInitialFolderRecords,
  flattenSaveDataTree,
  flattenSubtreeUnderParent,
  isDescendantFolder,
  naturalCompareName,
  serializeCalcManagerToString,
  type DeckHistoryState,
  type DeckRecord,
  type FolderRecord,
} from '@/classes/saveData/saveDataRecord';
import TabSync, { type TabSyncDetail, type TabSyncScope } from '@/classes/tabSync';
import { getKcWebDatabase, toPlainRecord, type SaveDataDbLike } from '@/lib/database';
import { filterMovableSelection } from '@/lib/savedDeckExplorerHelper';
import {
  deleteDeckHistories,
  isDeckEditedInMap,
  markDeckHistorySaved,
  pushDeckHistory,
  seedDeckHistoryInMap,
  stepDeckHistory,
} from './saveDataHistory';
import {
  generateSaveDataId,
  getNewDeckName,
  readLocalUiState,
  writeLocalUiState,
} from './saveDataUiStorage';
import { useSettingStore } from './setting';

export const useSaveDataStore = defineStore('saveData', () => {
  // 永続データ（folders / decks テーブルと 1 対 1）
  const folders = ref<FolderRecord[]>([]);
  const decks = ref<DeckRecord[]>([]);

  // UI 状態（DB 本体から分離し、タブ独立の localStorage へ保存）
  const openFolderIds = ref<string[]>([]);
  const activeDeckIds = ref<string[]>([]);
  const mainDeckId = ref<string | null>(null);
  const selectedNodeId = ref<string | null>(null);

  // Undo / Redo 履歴（メモリのみ）
  const deckHistories = shallowRef<Map<string, DeckHistoryState>>(new Map());
  const historyVersion = ref(0);

  // 他タブ競合中の編成 ID
  const conflictedDeckIds = ref<string[]>([]);

  // 他タブ同期・復元など、このタブの操作以外で編成が差し替わった回数（計算画面の再読込判定用）
  const externalDeckRevisions = ref<Record<string, number>>({});

  // 状態フラグ
  const saveDataLoadCompleted = ref(false);
  const migratedFromLegacy = ref(false);

  // 既存クリップボード / 計算中参照
  const calcManager = shallowRef<CalcManager | undefined>(undefined);
  const draggingShipData = shallowRef<Ship>(new Ship());

  function bumpHistory(): void {
    historyVersion.value += 1;
  }

  function persistUiState(): void {
    writeLocalUiState({
      openFolderIds: openFolderIds.value,
      activeDeckIds: activeDeckIds.value,
      mainDeckId: mainDeckId.value,
      selectedNodeId: selectedNodeId.value,
    });
  }

  function pruneUiState(): void {
    const folderIdSet = new Set(folders.value.map((f) => f.id));
    const deckIdSet = new Set(decks.value.map((d) => d.id));

    openFolderIds.value = openFolderIds.value.filter((id) => folderIdSet.has(id));
    activeDeckIds.value = activeDeckIds.value.filter((id) => deckIdSet.has(id));
    if (mainDeckId.value && !deckIdSet.has(mainDeckId.value)) {
      mainDeckId.value = activeDeckIds.value[0] ?? null;
    }
    if (
      selectedNodeId.value
      && !folderIdSet.has(selectedNodeId.value)
      && !deckIdSet.has(selectedNodeId.value)
    ) {
      selectedNodeId.value = mainDeckId.value;
    }
    persistUiState();
  }

  function ensureDbWritable(): boolean {
    return !useSettingStore().disabledDatabase;
  }

  async function runDbWrite(
    db: SaveDataDbLike | undefined,
    task: (targetDb: SaveDataDbLike) => Promise<void>,
  ): Promise<boolean> {
    if (!ensureDbWritable()) return false;
    try {
      const targetDb = db ?? getKcWebDatabase();
      await task(targetDb);
      return true;
    } catch (error) {
      console.error(error);
      useSettingStore().setDisabledDatabase(true);
      return false;
    }
  }

  const primarySavedFolder = computed<FolderRecord | undefined>(() => {
    const rootFolders = folders.value
      .filter((f) => f.parentId === null)
      .sort((a, b) => a.order - b.order);
    return rootFolders.find((f) => f.isReadonly) ?? rootFolders[0];
  });

  const activeDecks = computed<DeckRecord[]>(() => {
    const map = new Map(decks.value.map((d) => [d.id, d]));
    return activeDeckIds.value
      .map((id) => map.get(id))
      .filter((d): d is DeckRecord => d !== undefined);
  });

  const mainDeck = computed<DeckRecord | undefined>(() => {
    if (!mainDeckId.value) return undefined;
    return decks.value.find((d) => d.id === mainDeckId.value);
  });

  const selectedFolder = computed<FolderRecord | undefined>(() => {
    if (!selectedNodeId.value) return undefined;
    return folders.value.find((f) => f.id === selectedNodeId.value);
  });

  const selectedDeck = computed<DeckRecord | undefined>(() => {
    if (!selectedNodeId.value) return undefined;
    return decks.value.find((d) => d.id === selectedNodeId.value);
  });

  const rootUnsavedDecks = computed<DeckRecord[]>(() => {
    return decks.value
      .filter((d) => d.folderId === null && !d.isExternal)
      .sort((a, b) => a.order - b.order);
  });

  const externalDecks = computed<DeckRecord[]>(() => {
    return decks.value
      .filter((d) => d.folderId === null && d.isExternal)
      .sort((a, b) => a.order - b.order);
  });

  const treeCounts = computed(() => ({
    folders: folders.value.length,
    files: decks.value.length,
  }));

  function isFolderOpen(folderId: string): boolean {
    return openFolderIds.value.includes(folderId);
  }

  function isDeckEdited(deckId: string | null): boolean {
    void historyVersion.value;
    return isDeckEditedInMap(deckHistories.value, deckId);
  }

  const canUndo = computed<boolean>(() => {
    void historyVersion.value;
    if (!mainDeckId.value) return false;
    const state = deckHistories.value.get(mainDeckId.value);
    return !!state && state.index > 0;
  });

  const canRedo = computed<boolean>(() => {
    void historyVersion.value;
    if (!mainDeckId.value) return false;
    const state = deckHistories.value.get(mainDeckId.value);
    return !!state && state.index < state.items.length - 1;
  });

  const isMainDeckEdited = computed<boolean>(() => isDeckEdited(mainDeckId.value));

  function getChildFolders(parentId: string | null): FolderRecord[] {
    return folders.value
      .filter((f) => f.parentId === parentId)
      .sort((a, b) => a.order - b.order);
  }

  function getChildDecks(folderId: string | null): DeckRecord[] {
    return decks.value
      .filter((d) => d.folderId === folderId)
      .sort((a, b) => a.order - b.order);
  }

  function getFolderPathLabel(folderId: string | null): string {
    if (!folderId) return '';
    const map = new Map(folders.value.map((f) => [f.id, f]));
    const segments: string[] = [];
    let cursor: string | null = folderId;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor)) {
      visited.add(cursor);
      const found = map.get(cursor);
      if (!found) break;
      segments.unshift(found.name);
      cursor = found.parentId;
    }
    return segments.join(' / ');
  }

  function getFolderOptions(): Array<{
    value: string;
    label: string;
    depth: number;
    color: string;
    path: string;
  }> {
    const options: Array<{
      value: string;
      label: string;
      depth: number;
      color: string;
      path: string;
    }> = [];
    const walk = (parentId: string | null, depth: number, parentPath: string): void => {
      const children = getChildFolders(parentId);
      for (let i = 0; i < children.length; i += 1) {
        const folder = children[i];
        const prefix = depth > 0 ? `${'  '.repeat(depth)}└ ` : '';
        const path = parentPath ? `${parentPath} / ${folder.name}` : folder.name;
        options.push({
          value: folder.id,
          label: `${prefix}${folder.name}`,
          depth,
          color: folder.color || 'yellow lighten-1',
          path,
        });
        walk(folder.id, depth + 1, path);
      }
    };
    walk(null, 0, '');
    return options;
  }

  function getTargetParentFolderId(preferredFolderId?: string | null): string | null {
    if (preferredFolderId && folders.value.some((f) => f.id === preferredFolderId)) {
      return preferredFolderId;
    }
    if (selectedFolder.value) return selectedFolder.value.id;
    if (selectedDeck.value?.folderId) return selectedDeck.value.folderId;
    return primarySavedFolder.value?.id ?? null;
  }

  function removeDeckHistories(deckIds: readonly string[]): void {
    const { nextHistories, changed } = deleteDeckHistories(deckHistories.value, deckIds);
    if (changed) {
      deckHistories.value = nextHistories;
      bumpHistory();
    }
  }

  /** 外部の内容で差し替わった編成の履歴を破棄し、計算画面へ再読込が必要なことを伝える */
  function markDecksReplacedExternally(deckIds: readonly string[]): void {
    if (deckIds.length === 0) return;
    removeDeckHistories(deckIds);
    const next = { ...externalDeckRevisions.value };
    for (let i = 0; i < deckIds.length; i += 1) {
      next[deckIds[i]] = (next[deckIds[i]] ?? 0) + 1;
    }
    externalDeckRevisions.value = next;
  }

  function isSameDeckRecord(a: DeckRecord | undefined, b: DeckRecord | undefined): boolean {
    return !!a && !!b && a.manager === b.manager && a.editedDate === b.editedDate;
  }

  async function loadSaveData(db?: SaveDataDbLike): Promise<void> {
    saveDataLoadCompleted.value = false;
    migratedFromLegacy.value = false;
    const settingStore = useSettingStore();

    let loadedFolders: FolderRecord[];
    let loadedDecks: DeckRecord[];
    try {
      const targetDb = db ?? getKcWebDatabase();
      [loadedFolders, loadedDecks] = await Promise.all([
        targetDb.folders.toArray(),
        targetDb.decks.toArray(),
      ]);

      if (loadedFolders.length === 0 && loadedDecks.length === 0) {
        const legacyRoot = await targetDb.savedata.get('root');
        if (legacyRoot && legacyRoot.childItems && legacyRoot.childItems.length > 0) {
          const normalized = SaveData.getInstance(legacyRoot);
          const converted = flattenSaveDataTree(normalized);
          await Promise.all([
            converted.folders.length ? targetDb.folders.bulkPut(converted.folders) : Promise.resolve(),
            converted.decks.length ? targetDb.decks.bulkPut(converted.decks) : Promise.resolve(),
          ]);
          folders.value = converted.folders;
          decks.value = converted.decks;
          openFolderIds.value = converted.uiState.openFolderIds;
          activeDeckIds.value = converted.uiState.activeDeckIds;
          mainDeckId.value = converted.uiState.mainDeckId ?? converted.uiState.activeDeckIds[0] ?? null;
          selectedNodeId.value = converted.uiState.selectedNodeId ?? mainDeckId.value;
          migratedFromLegacy.value = true;
          pruneUiState();
          saveDataLoadCompleted.value = true;
          return;
        }

        const initialFolders = createInitialFolderRecords();
        await targetDb.folders.bulkPut(initialFolders);
        folders.value = initialFolders;
        decks.value = [];
        openFolderIds.value = initialFolders[0] ? [initialFolders[0].id] : [];
        activeDeckIds.value = [];
        mainDeckId.value = null;
        selectedNodeId.value = null;
        persistUiState();
        saveDataLoadCompleted.value = true;
        return;
      }
    } catch (error) {
      console.error(error);
      settingStore.setDisabledDatabase(true);
      const fallbackFolders = createInitialFolderRecords();
      folders.value = fallbackFolders;
      decks.value = [];
      openFolderIds.value = fallbackFolders[0] ? [fallbackFolders[0].id] : [];
      activeDeckIds.value = [];
      mainDeckId.value = null;
      selectedNodeId.value = null;
      saveDataLoadCompleted.value = true;
      return;
    }

    const loadedDeckMap = new Map(loadedDecks.map((d) => [d.id, d]));
    const replacedDeckIds = decks.value
      .filter((d) => !isSameDeckRecord(d, loadedDeckMap.get(d.id)))
      .map((d) => d.id);
    folders.value = loadedFolders;
    decks.value = loadedDecks;
    markDecksReplacedExternally(replacedDeckIds);

    const storedUi = readLocalUiState();
    if (storedUi) {
      openFolderIds.value = storedUi.openFolderIds;
      activeDeckIds.value = storedUi.activeDeckIds;
      mainDeckId.value = storedUi.mainDeckId;
      selectedNodeId.value = storedUi.selectedNodeId;
    } else {
      openFolderIds.value = [];
      activeDeckIds.value = [];
      mainDeckId.value = null;
      selectedNodeId.value = null;
    }

    pruneUiState();
    if (openFolderIds.value.length === 0 && primarySavedFolder.value) {
      openFolderIds.value = [primarySavedFolder.value.id];
      persistUiState();
    }
    saveDataLoadCompleted.value = true;
  }

  function toggleFolderOpen(folderId: string): void {
    if (openFolderIds.value.includes(folderId)) {
      openFolderIds.value = openFolderIds.value.filter((id) => id !== folderId);
    } else {
      openFolderIds.value = [...openFolderIds.value, folderId];
    }
    persistUiState();
  }

  function selectFolder(folderId: string): void {
    selectedNodeId.value = folderId;
    toggleFolderOpen(folderId);
  }

  function openAllDirectories(): void {
    openFolderIds.value = folders.value.map((f) => f.id);
    persistUiState();
  }

  function closeAllDirectories(): void {
    openFolderIds.value = primarySavedFolder.value ? [primarySavedFolder.value.id] : [];
    persistUiState();
  }

  function activateDeck(deckId: string): void {
    const found = decks.value.find((d) => d.id === deckId);
    if (!found) return;
    selectedNodeId.value = deckId;
    mainDeckId.value = deckId;
    if (!activeDeckIds.value.includes(deckId)) {
      activeDeckIds.value = [...activeDeckIds.value, deckId];
    }
    persistUiState();
  }

  function reorderActiveTabs(orderedDeckIds: string[]): void {
    const deckIdSet = new Set(decks.value.map((d) => d.id));
    const seen = new Set<string>();
    const next: string[] = [];
    for (let i = 0; i < orderedDeckIds.length; i += 1) {
      const id = orderedDeckIds[i];
      if (deckIdSet.has(id) && !seen.has(id)) {
        seen.add(id);
        next.push(id);
      }
    }
    // 欠落していた既存アクティブタブ（例: 外部データタブ）は末尾に保持
    for (let i = 0; i < activeDeckIds.value.length; i += 1) {
      const id = activeDeckIds.value[i];
      if (deckIdSet.has(id) && !seen.has(id)) {
        seen.add(id);
        next.push(id);
      }
    }
    activeDeckIds.value = next;
    persistUiState();
  }

  async function closeActiveTab(deckId: string, db?: SaveDataDbLike): Promise<void> {
    const target = decks.value.find((d) => d.id === deckId);
    activeDeckIds.value = activeDeckIds.value.filter((id) => id !== deckId);
    if (mainDeckId.value === deckId) {
      mainDeckId.value = activeDeckIds.value[0] ?? null;
    }
    if (target?.isUnsaved) {
      await deleteDeck(deckId, db);
    } else {
      removeDeckHistories([deckId]);
      persistUiState();
    }
  }

  async function closeAllActiveTabs(options?: {
    includeExternal?: boolean;
    db?: SaveDataDbLike;
  }): Promise<number> {
    const includeExternal = options?.includeExternal ?? false;
    const deckMap = new Map(decks.value.map((d) => [d.id, d]));
    const targetIdList = activeDeckIds.value.filter((id) => {
      const deck = deckMap.get(id);
      if (!deck) return false;
      return includeExternal || !(deck.isUnsaved && deck.isExternal);
    });
    if (includeExternal) {
      const seen = new Set(targetIdList);
      externalDecks.value.forEach((d) => {
        if (!seen.has(d.id)) {
          seen.add(d.id);
          targetIdList.push(d.id);
        }
      });
    }
    if (targetIdList.length === 0) return 0;

    const targetIdSet = new Set(targetIdList);
    const unsavedIds = targetIdList.filter((id) => {
      const deck = deckMap.get(id);
      return !!deck && (deck.isUnsaved || (includeExternal && deck.isExternal && deck.folderId === null));
    });

    if (unsavedIds.length > 0) {
      const unsavedSet = new Set(unsavedIds);
      decks.value = decks.value.filter((d) => !unsavedSet.has(d.id));
      conflictedDeckIds.value = conflictedDeckIds.value.filter((id) => !unsavedSet.has(id));
      const wrote = await runDbWrite(options?.db, async (targetDb) => {
        await targetDb.decks.bulkDelete(unsavedIds);
      });
      if (wrote) TabSync.notify('decks', { action: 'bulk' });
    }

    activeDeckIds.value = activeDeckIds.value.filter((id) => !targetIdSet.has(id));
    if (mainDeckId.value && targetIdSet.has(mainDeckId.value)) {
      mainDeckId.value = activeDeckIds.value[0] ?? null;
    }
    removeDeckHistories(targetIdList);
    pruneUiState();
    return targetIdList.length;
  }

  async function createNewFile(
    name?: string,
    parentFolderId?: string | null,
    db?: SaveDataDbLike,
    namePrefix = '新規データ',
  ): Promise<DeckRecord> {
    const targetFolderId = getTargetParentFolderId(parentFolderId);
    const siblings = getChildDecks(targetFolderId);
    const nextOrder = siblings.length ? Math.max(...siblings.map((d) => d.order)) + 10 : 0;

    const deck: DeckRecord = {
      id: generateSaveDataId(),
      folderId: targetFolderId,
      name: name?.trim() || getNewDeckName(siblings, namePrefix),
      remarks: '',
      manager: '',
      color: 'blue lighten-3',
      order: nextOrder,
      isUnsaved: false,
      isExternal: false,
      editedDate: Date.now(),
    };

    decks.value = [...decks.value, deck];
    if (targetFolderId && !openFolderIds.value.includes(targetFolderId)) {
      openFolderIds.value = [...openFolderIds.value, targetFolderId];
    }
    activateDeck(deck.id);

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.decks.put(toPlainRecord(deck));
    });
    if (wrote) TabSync.notify('decks', { targetId: deck.id, action: 'upsert' });

    return deck;
  }

  async function createUnsavedDeck(
    name?: string,
    db?: SaveDataDbLike,
    namePrefix = '新規データ',
  ): Promise<DeckRecord> {
    const rootDecks = getChildDecks(null);
    const nextOrder = rootDecks.length ? Math.max(...rootDecks.map((d) => d.order)) + 10 : 0;

    const deck: DeckRecord = {
      id: generateSaveDataId(),
      folderId: null,
      name: name?.trim() || getNewDeckName(rootDecks, namePrefix),
      remarks: '',
      manager: '',
      color: 'blue lighten-3',
      order: nextOrder,
      isUnsaved: true,
      isExternal: false,
      editedDate: Date.now(),
    };

    decks.value = [...decks.value, deck];
    activateDeck(deck.id);

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.decks.put(toPlainRecord(deck));
    });
    if (wrote) TabSync.notify('decks', { targetId: deck.id, action: 'upsert' });

    return deck;
  }

  async function createImportedDeck(params: {
    name: string;
    remarks?: string;
    manager: string;
    isExternal: boolean;
    color?: string;
    db?: SaveDataDbLike;
  }): Promise<DeckRecord> {
    const rootDecks = getChildDecks(null);
    const nextOrder = rootDecks.length ? Math.max(...rootDecks.map((d) => d.order)) + 10 : 0;

    const deck: DeckRecord = {
      id: generateSaveDataId(),
      folderId: null,
      name: params.name.trim() || '外部データ',
      remarks: params.remarks ?? '',
      manager: params.manager,
      color: params.color ?? 'blue lighten-3',
      order: nextOrder,
      isUnsaved: true,
      isExternal: params.isExternal,
      editedDate: Date.now(),
    };

    decks.value = [...decks.value, deck];
    activateDeck(deck.id);

    const wrote = await runDbWrite(params.db, async (targetDb) => {
      await targetDb.decks.put(toPlainRecord(deck));
    });
    if (wrote) TabSync.notify('decks', { targetId: deck.id, action: 'upsert' });

    return deck;
  }

  async function createNewFolder(
    name: string,
    parentFolderId?: string | null,
    db?: SaveDataDbLike,
    color = 'yellow lighten-1',
  ): Promise<FolderRecord> {
    const targetParentId = getTargetParentFolderId(parentFolderId);
    const siblings = getChildFolders(targetParentId);
    const nextOrder = siblings.length ? Math.max(...siblings.map((f) => f.order)) + 10 : 0;

    const folder: FolderRecord = {
      id: generateSaveDataId(),
      parentId: targetParentId,
      name: name.trim() || '新しいフォルダー',
      color: color || 'yellow lighten-1',
      order: nextOrder,
      isReadonly: false,
      editedDate: Date.now(),
    };

    folders.value = [...folders.value, folder];
    if (targetParentId && !openFolderIds.value.includes(targetParentId)) {
      openFolderIds.value = [...openFolderIds.value, targetParentId];
    }
    openFolderIds.value = [...openFolderIds.value, folder.id];
    selectedNodeId.value = folder.id;
    persistUiState();

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.folders.put(toPlainRecord(folder));
    });
    if (wrote) TabSync.notify('folders', { targetId: folder.id, action: 'upsert' });

    return folder;
  }

  async function updateFolderMeta(
    folderId: string,
    patch: { name?: string; color?: string },
    db?: SaveDataDbLike,
  ): Promise<boolean> {
    const target = folders.value.find((f) => f.id === folderId);
    if (!target || target.isReadonly) return false;
    const nextName = patch.name !== undefined ? patch.name.trim() : target.name;
    if (!nextName) return false;

    const updated: FolderRecord = {
      ...target,
      name: nextName,
      color: patch.color !== undefined ? patch.color : target.color,
      editedDate: Date.now(),
    };
    folders.value = folders.value.map((f) => (f.id === folderId ? updated : f));

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.folders.put(toPlainRecord(updated));
    });
    if (wrote) TabSync.notify('folders', { targetId: folderId, action: 'upsert' });
    return true;
  }

  async function renameFolder(folderId: string, name: string, db?: SaveDataDbLike): Promise<boolean> {
    return updateFolderMeta(folderId, { name }, db);
  }

  async function clearExternalDecks(db?: SaveDataDbLike): Promise<number> {
    const targetIds = externalDecks.value.map((d) => d.id);
    if (targetIds.length === 0) return 0;

    const idSet = new Set(targetIds);
    decks.value = decks.value.filter((d) => !idSet.has(d.id));
    conflictedDeckIds.value = conflictedDeckIds.value.filter((id) => !idSet.has(id));
    removeDeckHistories(targetIds);
    pruneUiState();

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.decks.bulkDelete(targetIds);
    });
    if (wrote) TabSync.notify('decks', { action: 'bulk' });
    return targetIds.length;
  }

  async function updateDeckMeta(
    deckId: string,
    patch: { name?: string; remarks?: string; color?: string },
    db?: SaveDataDbLike,
  ): Promise<boolean> {
    const target = decks.value.find((d) => d.id === deckId);
    if (!target) return false;
    const nextName = patch.name !== undefined ? patch.name.trim() : target.name;
    if (!nextName) return false;

    const updated: DeckRecord = {
      ...target,
      name: nextName,
      remarks: patch.remarks !== undefined ? patch.remarks : target.remarks,
      color: patch.color !== undefined ? patch.color : target.color,
      editedDate: Date.now(),
    };
    decks.value = decks.value.map((d) => (d.id === deckId ? updated : d));

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.decks.put(toPlainRecord(updated));
    });
    if (wrote) TabSync.notify('decks', { targetId: deckId, action: 'upsert' });
    return true;
  }

  async function duplicateDeck(deckId: string, db?: SaveDataDbLike): Promise<DeckRecord | undefined> {
    const source = decks.value.find((d) => d.id === deckId);
    if (!source) return undefined;

    const targetFolderId = source.folderId ?? primarySavedFolder.value?.id ?? null;
    const siblings = getChildDecks(targetFolderId);
    const cloned: DeckRecord = {
      ...source,
      id: generateSaveDataId(),
      folderId: targetFolderId,
      name: `${source.name} のコピー`,
      isUnsaved: false,
      isExternal: false,
      order: source.order + 5,
      editedDate: Date.now(),
    };

    const nextSiblings = [...siblings, cloned].sort((a, b) => a.order - b.order);
    const changed: DeckRecord[] = [];
    const updatedMap = new Map<string, DeckRecord>();
    nextSiblings.forEach((d, idx) => {
      const nextOrder = idx * 10;
      if (d.id === cloned.id || d.order !== nextOrder) {
        const rec = { ...d, order: nextOrder };
        updatedMap.set(rec.id, rec);
        changed.push(rec);
      }
    });

    decks.value = [
      ...decks.value.map((d) => updatedMap.get(d.id) ?? d),
      updatedMap.get(cloned.id) ?? cloned,
    ];
    activateDeck(cloned.id);

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.decks.bulkPut(changed.map((d) => toPlainRecord(d)));
    });
    if (wrote) TabSync.notify('decks', { targetId: cloned.id, action: 'upsert' });
    return cloned;
  }

  async function deleteDeck(deckId: string, db?: SaveDataDbLike): Promise<boolean> {
    const exists = decks.value.some((d) => d.id === deckId);
    if (!exists) return false;

    decks.value = decks.value.filter((d) => d.id !== deckId);
    conflictedDeckIds.value = conflictedDeckIds.value.filter((id) => id !== deckId);
    removeDeckHistories([deckId]);
    pruneUiState();

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.decks.delete(deckId);
    });
    if (wrote) TabSync.notify('decks', { targetId: deckId, action: 'delete' });
    return true;
  }

  async function deleteFolder(folderId: string, db?: SaveDataDbLike): Promise<boolean> {
    const target = folders.value.find((f) => f.id === folderId);
    if (!target || target.isReadonly) return false;

    const removedFolderIds = collectSubtreeFolderIds(folders.value, folderId);
    const removedFolderSet = new Set(removedFolderIds);
    const removedDeckIds = decks.value
      .filter((d) => d.folderId !== null && removedFolderSet.has(d.folderId))
      .map((d) => d.id);
    const removedDeckSet = new Set(removedDeckIds);

    folders.value = folders.value.filter((f) => !removedFolderSet.has(f.id));
    decks.value = decks.value.filter((d) => !removedDeckSet.has(d.id));
    conflictedDeckIds.value = conflictedDeckIds.value.filter((id) => !removedDeckSet.has(id));
    removeDeckHistories(removedDeckIds);
    pruneUiState();

    const wrote = await runDbWrite(db, async (targetDb) => {
      await Promise.all([
        targetDb.folders.bulkDelete(removedFolderIds),
        removedDeckIds.length ? targetDb.decks.bulkDelete(removedDeckIds) : Promise.resolve(),
      ]);
    });
    if (wrote) {
      TabSync.notify('folders', { action: 'bulk' });
      if (removedDeckIds.length) TabSync.notify('decks', { action: 'bulk' });
    }
    return true;
  }

  async function moveDeck(
    deckId: string,
    targetFolderId: string | null,
    targetIndex?: number,
    db?: SaveDataDbLike,
  ): Promise<boolean> {
    const moving = decks.value.find((d) => d.id === deckId);
    if (!moving) return false;
    if (targetFolderId !== null && !folders.value.some((f) => f.id === targetFolderId)) {
      return false;
    }

    const updatedMoving: DeckRecord = {
      ...moving,
      folderId: targetFolderId,
      isUnsaved: targetFolderId === null ? moving.isUnsaved : false,
      isExternal: targetFolderId === null ? moving.isExternal : false,
      editedDate: Date.now(),
    };

    const destSiblings = decks.value
      .filter((d) => d.folderId === targetFolderId && d.id !== deckId)
      .sort((a, b) => a.order - b.order);
    const insertAt = targetIndex === undefined
      ? destSiblings.length
      : Math.max(0, Math.min(destSiblings.length, targetIndex));
    destSiblings.splice(insertAt, 0, updatedMoving);

    const changed: DeckRecord[] = [];
    const updatedMap = new Map<string, DeckRecord>();
    destSiblings.forEach((d, idx) => {
      const nextOrder = idx * 10;
      if (d.id === deckId || d.order !== nextOrder) {
        const rec = { ...d, order: nextOrder };
        updatedMap.set(rec.id, rec);
        changed.push(rec);
      }
    });

    decks.value = decks.value.map((d) => updatedMap.get(d.id) ?? d);
    if (targetFolderId && !openFolderIds.value.includes(targetFolderId)) {
      openFolderIds.value = [...openFolderIds.value, targetFolderId];
      persistUiState();
    }

    if (changed.length > 0) {
      const wrote = await runDbWrite(db, async (targetDb) => {
        await targetDb.decks.bulkPut(changed.map((d) => toPlainRecord(d)));
      });
      if (wrote) {
        TabSync.notify('decks', {
          targetId: deckId,
          action: changed.length > 1 ? 'bulk' : 'upsert',
        });
      }
    }
    return true;
  }

  async function moveFolder(
    folderId: string,
    targetParentId: string | null,
    targetIndex?: number,
    db?: SaveDataDbLike,
  ): Promise<boolean> {
    const moving = folders.value.find((f) => f.id === folderId);
    if (!moving || moving.isReadonly) return false;
    if (targetParentId !== null && !folders.value.some((f) => f.id === targetParentId)) {
      return false;
    }
    if (isDescendantFolder(folders.value, targetParentId, folderId)) {
      return false;
    }

    const updatedMoving: FolderRecord = {
      ...moving,
      parentId: targetParentId,
      editedDate: Date.now(),
    };

    const destSiblings = folders.value
      .filter((f) => f.parentId === targetParentId && f.id !== folderId)
      .sort((a, b) => a.order - b.order);
    const insertAt = targetIndex === undefined
      ? destSiblings.length
      : Math.max(0, Math.min(destSiblings.length, targetIndex));
    destSiblings.splice(insertAt, 0, updatedMoving);

    const changed: FolderRecord[] = [];
    const updatedMap = new Map<string, FolderRecord>();
    destSiblings.forEach((f, idx) => {
      const nextOrder = idx * 10;
      if (f.id === folderId || f.order !== nextOrder) {
        const rec = { ...f, order: nextOrder };
        updatedMap.set(rec.id, rec);
        changed.push(rec);
      }
    });

    folders.value = folders.value.map((f) => updatedMap.get(f.id) ?? f);
    if (targetParentId && !openFolderIds.value.includes(targetParentId)) {
      openFolderIds.value = [...openFolderIds.value, targetParentId];
      persistUiState();
    }

    if (changed.length > 0) {
      const wrote = await runDbWrite(db, async (targetDb) => {
        await targetDb.folders.bulkPut(changed.map((f) => toPlainRecord(f)));
      });
      if (wrote) {
        TabSync.notify('folders', {
          targetId: folderId,
          action: changed.length > 1 ? 'bulk' : 'upsert',
        });
      }
    }
    return true;
  }

  /**
   * 対象フォルダーおよび配下の全サブフォルダー内のフォルダー・編成を再帰的に自然順ソートする
   */
  async function sortFolderByName(folderId: string, db?: SaveDataDbLike): Promise<void> {
    const scopeIds = collectSubtreeFolderIds(folders.value, folderId);
    const folderMap = new Map<string, FolderRecord>();
    const deckMap = new Map<string, DeckRecord>();

    for (let i = 0; i < scopeIds.length; i += 1) {
      const currentId = scopeIds[i];
      const childFolders = getChildFolders(currentId).sort((a, b) => naturalCompareName(a.name, b.name));
      childFolders.forEach((f, idx) => {
        const nextOrder = idx * 10;
        if (f.order !== nextOrder) {
          folderMap.set(f.id, { ...f, order: nextOrder });
        }
      });

      const childDecks = getChildDecks(currentId).sort((a, b) => naturalCompareName(a.name, b.name));
      childDecks.forEach((d, idx) => {
        const nextOrder = idx * 10;
        if (d.order !== nextOrder) {
          deckMap.set(d.id, { ...d, order: nextOrder });
        }
      });
    }

    const updatedFolders = Array.from(folderMap.values());
    const updatedDecks = Array.from(deckMap.values());
    if (updatedFolders.length === 0 && updatedDecks.length === 0) return;

    folders.value = folders.value.map((f) => folderMap.get(f.id) ?? f);
    decks.value = decks.value.map((d) => deckMap.get(d.id) ?? d);

    const wrote = await runDbWrite(db, async (targetDb) => {
      await Promise.all([
        updatedFolders.length ? targetDb.folders.bulkPut(updatedFolders.map((f) => toPlainRecord(f))) : Promise.resolve(),
        updatedDecks.length ? targetDb.decks.bulkPut(updatedDecks.map((d) => toPlainRecord(d))) : Promise.resolve(),
      ]);
    });
    if (wrote) {
      if (updatedFolders.length) TabSync.notify('folders', { action: 'bulk' });
      if (updatedDecks.length) TabSync.notify('decks', { action: 'bulk' });
    }
  }

  /**
   * 旧 v1 引き継ぎ等のサブツリーを、既存 ID と衝突しない新規 ID で親フォルダー配下へ追記する
   */
  async function appendLegacySaveDataFolder(
    legacyFolder: SaveData,
    parentFolderId?: string | null,
    db?: SaveDataDbLike,
  ): Promise<{ folderCount: number; deckCount: number; rootFolderId: string }> {
    const targetParentId = parentFolderId && folders.value.some((f) => f.id === parentFolderId)
      ? parentFolderId
      : (primarySavedFolder.value?.id ?? null);
    const siblings = getChildFolders(targetParentId);
    const orderStart = siblings.length ? Math.max(...siblings.map((f) => f.order)) + 10 : 0;

    const existingIds = new Set<string>([
      ...folders.value.map((f) => f.id),
      ...decks.value.map((d) => d.id),
    ]);
    const converted = flattenSubtreeUnderParent(legacyFolder, targetParentId, existingIds, orderStart);

    folders.value = [...folders.value, ...converted.folders];
    decks.value = [...decks.value, ...converted.decks];

    const nextOpen = new Set(openFolderIds.value);
    if (targetParentId) nextOpen.add(targetParentId);
    nextOpen.add(converted.rootFolderId);
    openFolderIds.value = Array.from(nextOpen);
    selectedNodeId.value = converted.rootFolderId;
    persistUiState();

    const wrote = await runDbWrite(db, async (targetDb) => {
      await Promise.all([
        converted.folders.length
          ? targetDb.folders.bulkPut(converted.folders.map((f) => toPlainRecord(f)))
          : Promise.resolve(),
        converted.decks.length
          ? targetDb.decks.bulkPut(converted.decks.map((d) => toPlainRecord(d)))
          : Promise.resolve(),
      ]);
    });
    if (wrote) {
      if (converted.folders.length) TabSync.notify('folders', { action: 'bulk' });
      if (converted.decks.length) TabSync.notify('decks', { action: 'bulk' });
    }

    return {
      folderCount: converted.folders.length,
      deckCount: converted.decks.length,
      rootFolderId: converted.rootFolderId,
    };
  }

  /**
   * 複数フォルダー・複数編成を指定フォルダー直下へ一括移動する
   */
  async function bulkMoveItems(
    params: { folderIds: string[]; deckIds: string[]; destFolderId: string },
    db?: SaveDataDbLike,
  ): Promise<{ movedFolders: number; movedDecks: number }> {
    const { destFolderId } = params;
    const { folderIds: movableFolderIds, deckIds: movableDeckIds } = filterMovableSelection(
      folders.value,
      decks.value,
      params.folderIds,
      params.deckIds,
      destFolderId,
    );
    if (movableFolderIds.length === 0 && movableDeckIds.length === 0) {
      return { movedFolders: 0, movedDecks: 0 };
    }

    const now = Date.now();
    const updatedFolderMap = new Map<string, FolderRecord>();
    if (movableFolderIds.length > 0) {
      const existingFolderSiblings = getChildFolders(destFolderId);
      let nextFolderOrder = existingFolderSiblings.length
        ? Math.max(...existingFolderSiblings.map((f) => f.order)) + 10
        : 0;
      const folderMap = new Map(folders.value.map((f) => [f.id, f]));
      for (let i = 0; i < movableFolderIds.length; i += 1) {
        const target = folderMap.get(movableFolderIds[i]);
        if (!target) continue;
        updatedFolderMap.set(target.id, {
          ...target,
          parentId: destFolderId,
          order: nextFolderOrder,
          editedDate: now,
        });
        nextFolderOrder += 10;
      }
      folders.value = folders.value.map((f) => updatedFolderMap.get(f.id) ?? f);
    }

    const updatedDeckMap = new Map<string, DeckRecord>();
    if (movableDeckIds.length > 0) {
      const existingDeckSiblings = getChildDecks(destFolderId);
      let nextDeckOrder = existingDeckSiblings.length
        ? Math.max(...existingDeckSiblings.map((d) => d.order)) + 10
        : 0;
      const deckMap = new Map(decks.value.map((d) => [d.id, d]));
      for (let i = 0; i < movableDeckIds.length; i += 1) {
        const target = deckMap.get(movableDeckIds[i]);
        if (!target) continue;
        updatedDeckMap.set(target.id, {
          ...target,
          folderId: destFolderId,
          isUnsaved: false,
          isExternal: false,
          order: nextDeckOrder,
          editedDate: now,
        });
        nextDeckOrder += 10;
      }
      decks.value = decks.value.map((d) => updatedDeckMap.get(d.id) ?? d);
    }

    if (!openFolderIds.value.includes(destFolderId)) {
      openFolderIds.value = [...openFolderIds.value, destFolderId];
      persistUiState();
    }

    const updatedFolders = Array.from(updatedFolderMap.values());
    const updatedDecks = Array.from(updatedDeckMap.values());
    const wrote = await runDbWrite(db, async (targetDb) => {
      await Promise.all([
        updatedFolders.length
          ? targetDb.folders.bulkPut(updatedFolders.map((f) => toPlainRecord(f)))
          : Promise.resolve(),
        updatedDecks.length
          ? targetDb.decks.bulkPut(updatedDecks.map((d) => toPlainRecord(d)))
          : Promise.resolve(),
      ]);
    });
    if (wrote) {
      if (updatedFolders.length) TabSync.notify('folders', { action: 'bulk' });
      if (updatedDecks.length) TabSync.notify('decks', { action: 'bulk' });
    }

    return {
      movedFolders: updatedFolders.length,
      movedDecks: updatedDecks.length,
    };
  }

  /**
   * 複数フォルダー（配下サブツリー含む）・複数編成を一括削除する（読取専用フォルダーは保護）
   */
  async function bulkDeleteItems(
    params: { folderIds: string[]; deckIds: string[] },
    db?: SaveDataDbLike,
  ): Promise<{ deletedFolders: number; deletedDecks: number }> {
    const folderMap = new Map(folders.value.map((f) => [f.id, f]));
    const removedFolderSet = new Set<string>();
    for (let i = 0; i < params.folderIds.length; i += 1) {
      const target = folderMap.get(params.folderIds[i]);
      if (!target || target.isReadonly) continue;
      const subtreeIds = collectSubtreeFolderIds(folders.value, target.id);
      for (let j = 0; j < subtreeIds.length; j += 1) {
        const sub = folderMap.get(subtreeIds[j]);
        if (sub && !sub.isReadonly) {
          removedFolderSet.add(sub.id);
        }
      }
    }

    const deckIdSet = new Set(decks.value.map((d) => d.id));
    const removedDeckSet = new Set<string>();
    for (let i = 0; i < params.deckIds.length; i += 1) {
      const id = params.deckIds[i];
      if (deckIdSet.has(id)) {
        removedDeckSet.add(id);
      }
    }
    for (let i = 0; i < decks.value.length; i += 1) {
      const d = decks.value[i];
      if (d.folderId !== null && removedFolderSet.has(d.folderId)) {
        removedDeckSet.add(d.id);
      }
    }

    const removedFolderIds = Array.from(removedFolderSet);
    const removedDeckIds = Array.from(removedDeckSet);
    if (removedFolderIds.length === 0 && removedDeckIds.length === 0) {
      return { deletedFolders: 0, deletedDecks: 0 };
    }

    folders.value = folders.value.filter((f) => !removedFolderSet.has(f.id));
    decks.value = decks.value.filter((d) => !removedDeckSet.has(d.id));
    conflictedDeckIds.value = conflictedDeckIds.value.filter((id) => !removedDeckSet.has(id));
    removeDeckHistories(removedDeckIds);
    pruneUiState();

    const wrote = await runDbWrite(db, async (targetDb) => {
      await Promise.all([
        removedFolderIds.length ? targetDb.folders.bulkDelete(removedFolderIds) : Promise.resolve(),
        removedDeckIds.length ? targetDb.decks.bulkDelete(removedDeckIds) : Promise.resolve(),
      ]);
    });
    if (wrote) {
      if (removedFolderIds.length) TabSync.notify('folders', { action: 'bulk' });
      if (removedDeckIds.length) TabSync.notify('decks', { action: 'bulk' });
    }

    return {
      deletedFolders: removedFolderIds.length,
      deletedDecks: removedDeckIds.length,
    };
  }

  /**
   * 複数フォルダー（読取専用除く）・複数編成のアイコンカラーを一括更新する
   */
  async function bulkUpdateColor(
    params: { folderIds: string[]; deckIds: string[]; color: string },
    db?: SaveDataDbLike,
  ): Promise<number> {
    const folderIdSet = new Set(params.folderIds);
    const deckIdSet = new Set(params.deckIds);
    const now = Date.now();

    const updatedFolders: FolderRecord[] = [];
    const updatedFolderMap = new Map<string, FolderRecord>();
    for (let i = 0; i < folders.value.length; i += 1) {
      const f = folders.value[i];
      if (!folderIdSet.has(f.id) || f.isReadonly) continue;
      const next: FolderRecord = { ...f, color: params.color, editedDate: now };
      updatedFolders.push(next);
      updatedFolderMap.set(f.id, next);
    }

    const updatedDecks: DeckRecord[] = [];
    const updatedDeckMap = new Map<string, DeckRecord>();
    for (let i = 0; i < decks.value.length; i += 1) {
      const d = decks.value[i];
      if (!deckIdSet.has(d.id)) continue;
      const next: DeckRecord = { ...d, color: params.color, editedDate: now };
      updatedDecks.push(next);
      updatedDeckMap.set(d.id, next);
    }

    const total = updatedFolders.length + updatedDecks.length;
    if (total === 0) return 0;

    if (updatedFolders.length > 0) {
      folders.value = folders.value.map((f) => updatedFolderMap.get(f.id) ?? f);
    }
    if (updatedDecks.length > 0) {
      decks.value = decks.value.map((d) => updatedDeckMap.get(d.id) ?? d);
    }

    const wrote = await runDbWrite(db, async (targetDb) => {
      await Promise.all([
        updatedFolders.length
          ? targetDb.folders.bulkPut(updatedFolders.map((f) => toPlainRecord(f)))
          : Promise.resolve(),
        updatedDecks.length
          ? targetDb.decks.bulkPut(updatedDecks.map((d) => toPlainRecord(d)))
          : Promise.resolve(),
      ]);
    });
    if (wrote) {
      if (updatedFolders.length) TabSync.notify('folders', { action: 'bulk' });
      if (updatedDecks.length) TabSync.notify('decks', { action: 'bulk' });
    }

    return total;
  }

  /**
   * 装備・艦娘変更時の計算確定フック。
   * 履歴を積み、isUnsaved または enabledAutoSave が true なら対象 1 編成レコードだけ即座に自動保存する。
   */
  async function commitCalcManagerUpdate(
    deckId: string,
    nextCalcManager: CalcManager,
    options?: { ignoreHistory?: boolean; db?: SaveDataDbLike },
  ): Promise<{ autoSaved: boolean }> {
    const target = decks.value.find((d) => d.id === deckId);
    if (!target) return { autoSaved: false };

    let nextHistories: Map<string, DeckHistoryState>;
    let state: DeckHistoryState;
    if (!options?.ignoreHistory) {
      const pushed = pushDeckHistory(deckHistories.value, deckId, nextCalcManager);
      nextHistories = pushed.nextHistories;
      state = pushed.state;
    } else {
      nextHistories = new Map(deckHistories.value);
      state = nextHistories.get(deckId) ?? { items: [], index: -1, savedIndex: -1 };
    }

    const settingStore = useSettingStore();
    if (target.isUnsaved || settingStore.setting.enabledAutoSave) {
      const updated: DeckRecord = {
        ...target,
        manager: serializeCalcManagerToString(nextCalcManager, deckId),
        editedDate: Date.now(),
      };
      decks.value = decks.value.map((d) => (d.id === deckId ? updated : d));
      state = { ...state, savedIndex: state.index };
      nextHistories.set(deckId, state);
      // DB 書込の待機中に次の編集が来ても履歴を取りこぼさないよう、待機前に反映する
      deckHistories.value = nextHistories;
      bumpHistory();

      const wrote = await runDbWrite(options?.db, async (targetDb) => {
        await targetDb.decks.put(toPlainRecord(updated));
      });
      if (wrote) TabSync.notify('decks', { targetId: deckId, action: 'upsert' });
      return { autoSaved: true };
    }

    deckHistories.value = nextHistories;
    bumpHistory();
    return { autoSaved: false };
  }

  function resolveSerializedManager(deck: DeckRecord): string {
    const history = deckHistories.value.get(deck.id);
    if (history && history.index >= 0 && history.items[history.index]) {
      return serializeCalcManagerToString(history.items[history.index], deck.id);
    }
    return deck.manager;
  }

  async function saveDeck(deckId: string, db?: SaveDataDbLike): Promise<DeckRecord | undefined> {
    const target = decks.value.find((d) => d.id === deckId);
    if (!target) return undefined;

    const nextFolderId = target.isUnsaved && target.folderId === null
      ? (primarySavedFolder.value?.id ?? null)
      : target.folderId;

    const updated: DeckRecord = {
      ...target,
      folderId: nextFolderId,
      manager: resolveSerializedManager(target),
      isUnsaved: nextFolderId !== null ? false : target.isUnsaved,
      isExternal: nextFolderId !== null ? false : target.isExternal,
      editedDate: Date.now(),
    };

    decks.value = decks.value.map((d) => (d.id === deckId ? updated : d));
    const savedHistories = markDeckHistorySaved(deckHistories.value, deckId);
    if (savedHistories) {
      deckHistories.value = savedHistories;
      bumpHistory();
    }

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.decks.put(toPlainRecord(updated));
    });
    if (wrote) TabSync.notify('decks', { targetId: deckId, action: 'upsert' });
    return updated;
  }

  async function saveDeckAs(
    deckId: string,
    params: { name: string; remarks?: string; color?: string; folderId?: string | null },
    db?: SaveDataDbLike,
  ): Promise<DeckRecord | undefined> {
    const source = decks.value.find((d) => d.id === deckId);
    if (!source) return undefined;
    const trimmedName = params.name.trim();
    if (!trimmedName) return undefined;

    const resolvedFolderId = params.folderId && folders.value.some((f) => f.id === params.folderId)
      ? params.folderId
      : (source.folderId ?? primarySavedFolder.value?.id ?? null);
    const nextManager = resolveSerializedManager(source);
    const now = Date.now();

    if (source.isUnsaved) {
      const siblings = getChildDecks(resolvedFolderId).filter((d) => d.id !== source.id);
      const nextOrder = siblings.length ? Math.max(...siblings.map((d) => d.order)) + 10 : 0;
      const promoted: DeckRecord = {
        ...source,
        folderId: resolvedFolderId,
        name: trimmedName,
        remarks: params.remarks !== undefined ? params.remarks : source.remarks,
        color: params.color !== undefined ? params.color : source.color,
        manager: nextManager,
        order: nextOrder,
        isUnsaved: resolvedFolderId === null,
        isExternal: false,
        editedDate: now,
      };
      decks.value = decks.value.map((d) => (d.id === source.id ? promoted : d));
      const savedHistories = markDeckHistorySaved(deckHistories.value, source.id);
      if (savedHistories) {
        deckHistories.value = savedHistories;
        bumpHistory();
      }
      if (resolvedFolderId && !openFolderIds.value.includes(resolvedFolderId)) {
        openFolderIds.value = [...openFolderIds.value, resolvedFolderId];
      }
      activateDeck(promoted.id);

      const wrote = await runDbWrite(db, async (targetDb) => {
        await targetDb.decks.put(toPlainRecord(promoted));
      });
      if (wrote) TabSync.notify('decks', { targetId: promoted.id, action: 'upsert' });
      return promoted;
    }

    const siblings = getChildDecks(resolvedFolderId);
    const baseOrder = source.folderId === resolvedFolderId
      ? source.order + 5
      : (siblings.length ? Math.max(...siblings.map((d) => d.order)) + 10 : 0);
    const cloned: DeckRecord = {
      id: generateSaveDataId(),
      folderId: resolvedFolderId,
      name: trimmedName,
      remarks: params.remarks !== undefined ? params.remarks : source.remarks,
      color: params.color !== undefined ? params.color : source.color,
      manager: nextManager,
      order: baseOrder,
      isUnsaved: false,
      isExternal: false,
      editedDate: now,
    };

    const nextSiblings = [...siblings, cloned].sort((a, b) => a.order - b.order);
    const changed: DeckRecord[] = [];
    const updatedMap = new Map<string, DeckRecord>();
    nextSiblings.forEach((d, idx) => {
      const nextOrder = idx * 10;
      if (d.id === cloned.id || d.order !== nextOrder) {
        const rec = { ...d, order: nextOrder };
        updatedMap.set(rec.id, rec);
        changed.push(rec);
      }
    });

    decks.value = [
      ...decks.value.map((d) => updatedMap.get(d.id) ?? d),
      updatedMap.get(cloned.id) ?? cloned,
    ];
    if (resolvedFolderId && !openFolderIds.value.includes(resolvedFolderId)) {
      openFolderIds.value = [...openFolderIds.value, resolvedFolderId];
    }
    activateDeck(cloned.id);

    const wrote = await runDbWrite(db, async (targetDb) => {
      await targetDb.decks.bulkPut(changed.map((d) => toPlainRecord(d)));
    });
    if (wrote) {
      TabSync.notify('decks', {
        targetId: cloned.id,
        action: changed.length > 1 ? 'bulk' : 'upsert',
      });
    }
    return cloned;
  }

  async function saveCurrentDeck(db?: SaveDataDbLike): Promise<DeckRecord | undefined> {
    if (!mainDeckId.value) return undefined;
    return saveDeck(mainDeckId.value, db);
  }

  async function stepHistory(
    deckId: string,
    delta: -1 | 1,
    db?: SaveDataDbLike,
  ): Promise<CalcManager | undefined> {
    const stepped = stepDeckHistory(deckHistories.value, deckId, delta);
    if (!stepped) return undefined;
    deckHistories.value = stepped.nextHistories;
    bumpHistory();

    const target = decks.value.find((d) => d.id === deckId);
    if (target && (target.isUnsaved || useSettingStore().setting.enabledAutoSave)) {
      await commitCalcManagerUpdate(deckId, stepped.restored, { ignoreHistory: true, db });
    }
    return stepped.restored;
  }

  async function undoDeck(deckId: string, db?: SaveDataDbLike): Promise<CalcManager | undefined> {
    return stepHistory(deckId, -1, db);
  }

  async function redoDeck(deckId: string, db?: SaveDataDbLike): Promise<CalcManager | undefined> {
    return stepHistory(deckId, 1, db);
  }

  async function syncFromTabSync(
    scope: Extract<TabSyncScope, 'folders' | 'decks'>,
    detail?: TabSyncDetail,
    db?: SaveDataDbLike,
  ): Promise<{ conflicted: boolean }> {
    if (!ensureDbWritable()) return { conflicted: false };

    try {
      const targetDb = db ?? getKcWebDatabase();
      if (scope === 'folders') {
        if (detail?.action === 'upsert' && detail.targetId) {
          const remote = await targetDb.folders.get(detail.targetId);
          if (remote) {
            const exists = folders.value.some((f) => f.id === remote.id);
            folders.value = exists
              ? folders.value.map((f) => (f.id === remote.id ? remote : f))
              : [...folders.value, remote];
            return { conflicted: false };
          }
        }
        folders.value = await targetDb.folders.toArray();
        pruneUiState();
        return { conflicted: false };
      }

      if (detail?.action === 'upsert' && detail.targetId) {
        const remote = await targetDb.decks.get(detail.targetId);
        if (!remote) return { conflicted: false };

        if (isDeckEditedInMap(deckHistories.value, detail.targetId)) {
          if (!conflictedDeckIds.value.includes(detail.targetId)) {
            conflictedDeckIds.value = [...conflictedDeckIds.value, detail.targetId];
          }
          return { conflicted: true };
        }

        const exists = decks.value.some((d) => d.id === remote.id);
        decks.value = exists
          ? decks.value.map((d) => (d.id === remote.id ? remote : d))
          : [...decks.value, remote];
        markDecksReplacedExternally([detail.targetId]);
        return { conflicted: false };
      }

      if (detail?.action === 'delete' && detail.targetId) {
        decks.value = decks.value.filter((d) => d.id !== detail.targetId);
        conflictedDeckIds.value = conflictedDeckIds.value.filter((id) => id !== detail.targetId);
        removeDeckHistories([detail.targetId]);
        pruneUiState();
        return { conflicted: false };
      }

      // bulk 同期: 編集中編成の変更衝突を保護し、内容が変わった未編集編成のキャッシュを破棄
      const [nextFolders, nextDecks] = await Promise.all([
        targetDb.folders.toArray(),
        targetDb.decks.toArray(),
      ]);
      const localDeckMap = new Map(decks.value.map((d) => [d.id, d]));
      const nextConflictIds = new Set(conflictedDeckIds.value);
      const protectedLocalDecks = new Map<string, DeckRecord>();
      const nextDeckMap = new Map(nextDecks.map((d) => [d.id, d]));
      const staleHistoryIds: string[] = [];
      let foundConflict = false;

      deckHistories.value.forEach((_, deckId) => {
        const local = localDeckMap.get(deckId);
        const remote = nextDeckMap.get(deckId);
        if (isDeckEditedInMap(deckHistories.value, deckId)) {
          if (local && remote && !isSameDeckRecord(local, remote)) {
            nextConflictIds.add(deckId);
            protectedLocalDecks.set(deckId, local);
            foundConflict = true;
          }
        } else if (!isSameDeckRecord(local, remote)) {
          staleHistoryIds.push(deckId);
        }
      });

      folders.value = nextFolders;
      decks.value = nextDecks.map((d) => protectedLocalDecks.get(d.id) ?? d);
      conflictedDeckIds.value = Array.from(nextConflictIds);
      markDecksReplacedExternally(staleHistoryIds);
      pruneUiState();
      return { conflicted: foundConflict };
    } catch (error) {
      console.error(error);
      return { conflicted: false };
    }
  }

  async function applyConflictedDeck(deckId: string, db?: SaveDataDbLike): Promise<void> {
    conflictedDeckIds.value = conflictedDeckIds.value.filter((id) => id !== deckId);
    if (!ensureDbWritable()) return;
    try {
      const targetDb = db ?? getKcWebDatabase();
      const remote = await targetDb.decks.get(deckId);
      if (remote) {
        const exists = decks.value.some((d) => d.id === remote.id);
        decks.value = exists
          ? decks.value.map((d) => (d.id === remote.id ? remote : d))
          : [...decks.value, remote];
      }
      markDecksReplacedExternally([deckId]);
    } catch (error) {
      console.error(error);
    }
  }

  function dismissConflictedDeck(deckId: string): void {
    conflictedDeckIds.value = conflictedDeckIds.value.filter((id) => id !== deckId);
  }

  function exportLegacySaveDataTree(): SaveData {
    return buildSaveDataTree(folders.value, decks.value, {
      openFolderIds: openFolderIds.value,
      activeDeckIds: activeDeckIds.value,
      mainDeckId: mainDeckId.value,
      selectedNodeId: selectedNodeId.value,
    });
  }

  async function importFromLegacySaveData(
    legacyRoot: SaveData,
    db?: SaveDataDbLike,
  ): Promise<{ folderCount: number; deckCount: number }> {
    const normalized = SaveData.getInstance(legacyRoot);
    const converted = flattenSaveDataTree(normalized);

    const wrote = await runDbWrite(db, async (targetDb) => {
      await Promise.all([targetDb.folders.clear(), targetDb.decks.clear()]);
      await Promise.all([
        converted.folders.length ? targetDb.folders.bulkPut(converted.folders) : Promise.resolve(),
        converted.decks.length ? targetDb.decks.bulkPut(converted.decks) : Promise.resolve(),
      ]);
    });
    if (wrote) {
      TabSync.notify('folders', { action: 'bulk' });
      TabSync.notify('decks', { action: 'bulk' });
    }

    folders.value = converted.folders;
    decks.value = converted.decks;
    deckHistories.value = new Map();
    conflictedDeckIds.value = [];
    openFolderIds.value = converted.uiState.openFolderIds;
    activeDeckIds.value = converted.uiState.activeDeckIds;
    mainDeckId.value = converted.uiState.mainDeckId ?? converted.uiState.activeDeckIds[0] ?? null;
    selectedNodeId.value = converted.uiState.selectedNodeId ?? mainDeckId.value;
    bumpHistory();
    markDecksReplacedExternally(converted.decks.map((d) => d.id));
    pruneUiState();

    return {
      folderCount: converted.folders.length,
      deckCount: converted.decks.length,
    };
  }

  function setCalcManager(value: CalcManager | undefined): void {
    calcManager.value = value;
  }

  function seedDeckHistory(deckId: string, initialManager: CalcManager, force = false): void {
    const { nextHistories, changed } = seedDeckHistoryInMap(
      deckHistories.value,
      deckId,
      initialManager,
      force,
    );
    if (changed) {
      deckHistories.value = nextHistories;
      bumpHistory();
    }
  }

  function updateEnemyMasterInHistories(enemyMaster: EnemyMaster, items: ItemMaster[]): void {
    let anyChanged = false;
    deckHistories.value.forEach((state) => {
      for (let i = 0; i < state.items.length; i += 1) {
        const manager = state.items[i];
        if (!manager) continue;
        const res = replaceEnemyMasterInBattleInfo(manager.battleInfo, enemyMaster, items);
        if (res.updated) {
          manager.battleInfo = res.battleInfo;
          anyChanged = true;
        }
      }
    });
    if (anyChanged) {
      bumpHistory();
    }
  }

  return {
    folders,
    decks,
    openFolderIds,
    activeDeckIds,
    mainDeckId,
    selectedNodeId,
    deckHistories,
    historyVersion,
    conflictedDeckIds,
    externalDeckRevisions,
    saveDataLoadCompleted,
    migratedFromLegacy,
    calcManager,
    draggingShipData,
    primarySavedFolder,
    activeDecks,
    mainDeck,
    selectedFolder,
    selectedDeck,
    rootUnsavedDecks,
    externalDecks,
    treeCounts,
    canUndo,
    canRedo,
    isMainDeckEdited,
    isFolderOpen,
    isDeckEdited,
    getChildFolders,
    getChildDecks,
    getFolderPathLabel,
    getFolderOptions,
    loadSaveData,
    toggleFolderOpen,
    selectFolder,
    openAllDirectories,
    closeAllDirectories,
    activateDeck,
    reorderActiveTabs,
    closeActiveTab,
    closeAllActiveTabs,
    createNewFile,
    createUnsavedDeck,
    createImportedDeck,
    createNewFolder,
    updateFolderMeta,
    renameFolder,
    clearExternalDecks,
    updateDeckMeta,
    duplicateDeck,
    deleteDeck,
    deleteFolder,
    moveDeck,
    moveFolder,
    sortFolderByName,
    appendLegacySaveDataFolder,
    bulkMoveItems,
    bulkDeleteItems,
    bulkUpdateColor,
    commitCalcManagerUpdate,
    saveDeck,
    saveDeckAs,
    saveCurrentDeck,
    undoDeck,
    redoDeck,
    seedDeckHistory,
    updateEnemyMasterInHistories,
    syncFromTabSync,
    applyConflictedDeck,
    dismissConflictedDeck,
    exportLegacySaveDataTree,
    importFromLegacySaveData,
    setCalcManager,
  };
});
