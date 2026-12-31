<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconFolderOutline from '~icons/mdi/folder-outline';
import IconFolderPlusOutline from '~icons/mdi/folder-plus-outline';
import IconInformationOutline from '~icons/mdi/information-outline';
import IconMagnify from '~icons/mdi/magnify';
import IconNotePlusOutline from '~icons/mdi/note-plus-outline';
import IconSortAscending from '~icons/mdi/sort-ascending';
import IconSortDescending from '~icons/mdi/sort-descending';
import IconViewGridOutline from '~icons/mdi/view-grid-outline';
import IconViewListOutline from '~icons/mdi/view-list-outline';
import { type FolderRecord } from '@/classes/saveData/saveDataRecord';
import FileColorPicker from '@/components/saveData/FileColorPicker.vue';
import MoveFolderDialog from '@/components/saveData/MoveFolderDialog.vue';
import SavedDeckExplorerContent from '@/components/saveData/SavedDeckExplorerContent.vue';
import SavedDeckFolderNav, { type ExplorerDragPayload } from '@/components/saveData/SavedDeckFolderNav.vue';
import SavedDeckInspectorPanel from '@/components/saveData/SavedDeckInspectorPanel.vue';
import {
  buildFolderBreadcrumbs,
  collectFolderItemCounts,
  extractDeckPreviewSummary,
  matchesDeckSearch,
  sortDecks,
  sortFolders,
  type DeckPreviewSummary,
  type ExplorerScope,
  type ExplorerSortDir,
  type ExplorerSortKey,
  type ExplorerViewMode,
} from '@/lib/savedDeckExplorerHelper';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiButton, UiDialog, UiDrawer, UiInput, UiSelect, UiTooltip } from '@/components/ui';

const { t } = useI18n();
const router = useRouter();
const saveDataStore = useSaveDataStore();
const ui = useUiStore();

// Explorer state
const scope = ref<ExplorerScope>('folder');
const currentFolderId = ref<string | null>(null);
const viewMode = ref<ExplorerViewMode>('list');
const sortKey = ref<ExplorerSortKey>('order');
const sortDir = ref<ExplorerSortDir>('asc');
const searchQuery = ref('');
const searchGlobal = ref(false);

// Selection & inspector
const selectedFolderIds = ref<string[]>([]);
const selectedDeckIds = ref<string[]>([]);
const inspectedTarget = ref<{ kind: 'folder' | 'deck'; id: string } | null>(null);
const dragPayload = ref<ExplorerDragPayload | null>(null);

// Mobile drawers
const mobileNavOpen = ref(false);
const mobileInspectorOpen = ref(false);

// Dialogs
const createFolderOpen = ref(false);
const newFolderName = ref('');
const newFolderColor = ref('yellow lighten-1');

const moveDialogOpen = ref(false);
const moveMode = ref<'single' | 'bulk'>('single');
const moveSingleTarget = ref<{ kind: 'folder' | 'deck'; id: string; name: string; currentParentId: string | null } | null>(null);

const deleteDialogOpen = ref(false);
const deleteMode = ref<'single' | 'bulk'>('single');
const deleteSingleTarget = ref<{ kind: 'folder' | 'deck'; id: string; name: string } | null>(null);

const sortConfirmOpen = ref(false);

// 初期フォルダー選択
watch(
  [
    () => saveDataStore.saveDataLoadCompleted,
    () => saveDataStore.primarySavedFolder,
    () => saveDataStore.folders,
  ],
  ([loaded, primary, folders]) => {
    if (!loaded) return;
    if (scope.value === 'folder' && (!currentFolderId.value || !folders.some((f) => f.id === currentFolderId.value))) {
      currentFolderId.value = primary?.id ?? folders[0]?.id ?? null;
    }
  },
  { immediate: true },
);

watch(
  [() => saveDataStore.folders, () => saveDataStore.decks],
  ([folders, decks]) => {
    const current = inspectedTarget.value;
    if (!current) return;
    const exists = current.kind === 'folder'
      ? folders.some((f) => f.id === current.id)
      : decks.some((d) => d.id === current.id);
    if (!exists) {
      inspectedTarget.value = null;
      mobileInspectorOpen.value = false;
    }
  },
);

const folderCounts = computed(() =>
  collectFolderItemCounts(saveDataStore.folders, saveDataStore.decks),
);

const summaryMap = computed<Map<string, DeckPreviewSummary>>(() => {
  const map = new Map<string, DeckPreviewSummary>();
  for (let i = 0; i < saveDataStore.decks.length; i += 1) {
    const deck = saveDataStore.decks[i];
    map.set(deck.id, extractDeckPreviewSummary(deck.manager));
  }
  return map;
});

const breadcrumbs = computed<FolderRecord[]>(() =>
  scope.value === 'folder' ? buildFolderBreadcrumbs(saveDataStore.folders, currentFolderId.value) : [],
);

const normalizedQuery = computed(() => searchQuery.value.trim().toLowerCase());

const visibleFolders = computed(() => {
  if (scope.value !== 'folder') return [];
  if (normalizedQuery.value && searchGlobal.value) {
    const matched = saveDataStore.folders.filter((f) =>
      f.name.toLowerCase().includes(normalizedQuery.value),
    );
    return sortFolders(matched, sortKey.value, sortDir.value);
  }
  const children = currentFolderId.value
    ? saveDataStore.getChildFolders(currentFolderId.value)
    : saveDataStore.getChildFolders(null);
  const filtered = normalizedQuery.value
    ? children.filter((f) => f.name.toLowerCase().includes(normalizedQuery.value))
    : children;
  return sortFolders(filtered, sortKey.value, sortDir.value);
});

const visibleDecks = computed(() => {
  let base = saveDataStore.decks;
  if (scope.value === 'unsaved') {
    base = saveDataStore.rootUnsavedDecks;
  } else if (scope.value === 'external') {
    base = saveDataStore.externalDecks;
  } else if (scope.value === 'folder' && !(normalizedQuery.value && searchGlobal.value)) {
    base = currentFolderId.value
      ? saveDataStore.getChildDecks(currentFolderId.value)
      : saveDataStore.rootUnsavedDecks;
  }

  const filtered = normalizedQuery.value
    ? base.filter((d) => {
      const summary = summaryMap.value.get(d.id) ?? extractDeckPreviewSummary(d.manager);
      const path = d.folderId ? saveDataStore.getFolderPathLabel(d.folderId) : '';
      return matchesDeckSearch(d, summary, normalizedQuery.value, path);
    })
    : base;

  return sortDecks(filtered, summaryMap.value, sortKey.value, sortDir.value);
});

const inspectedFolder = computed(() => {
  if (inspectedTarget.value?.kind !== 'folder') return undefined;
  return saveDataStore.folders.find((f) => f.id === inspectedTarget.value!.id);
});

const inspectedDeck = computed(() => {
  if (inspectedTarget.value?.kind !== 'deck') return undefined;
  return saveDataStore.decks.find((d) => d.id === inspectedTarget.value!.id);
});

const activeInspectKey = computed(() =>
  inspectedTarget.value ? `${inspectedTarget.value.kind}:${inspectedTarget.value.id}` : null,
);

const sortOptions = computed(() => [
  { value: 'order', label: String(t('UI.手動順')) },
  { value: 'name', label: String(t('UI.名前順')) },
  { value: 'editedDate', label: String(t('UI.更新日時順')) },
  { value: 'area', label: String(t('UI.海域順')) },
]);

const moveExcludedFolderIds = computed(() => {
  if (moveMode.value === 'bulk') return selectedFolderIds.value;
  if (moveSingleTarget.value?.kind === 'folder') return [moveSingleTarget.value.id];
  return [];
});

// 検索や絞り込みで非表示になったアイテムが選択集合に残ると誤削除・誤移動の原因になるため除外する
watch([visibleFolders, visibleDecks], ([folders, decks]) => {
  if (selectedFolderIds.value.length === 0 && selectedDeckIds.value.length === 0) return;
  const visibleFolderSet = new Set(folders.map((f) => f.id));
  const visibleDeckSet = new Set(decks.map((d) => d.id));
  const nextFolders = selectedFolderIds.value.filter((id) => visibleFolderSet.has(id));
  const nextDecks = selectedDeckIds.value.filter((id) => visibleDeckSet.has(id));
  if (nextFolders.length !== selectedFolderIds.value.length) {
    selectedFolderIds.value = nextFolders;
  }
  if (nextDecks.length !== selectedDeckIds.value.length) {
    selectedDeckIds.value = nextDecks;
  }
});

const moveDialogTitle = computed(() => {
  if (moveMode.value === 'bulk') {
    const count = selectedFolderIds.value.length + selectedDeckIds.value.length;
    return `${t('UI.一括移動')} (${t('UI.件数選択中', { count })})`;
  }
  return '';
});

function clearSelection(): void {
  selectedFolderIds.value = [];
  selectedDeckIds.value = [];
}

function handleSelectScope(nextScope: ExplorerScope, folderId?: string | null): void {
  scope.value = nextScope;
  if (nextScope === 'folder') {
    currentFolderId.value = folderId ?? saveDataStore.primarySavedFolder?.id ?? null;
  }
  clearSelection();
  mobileNavOpen.value = false;
}

function handleNavigateFolder(folderId: string): void {
  scope.value = 'folder';
  currentFolderId.value = folderId;
  clearSelection();
}

function handleOpenDeck(deckId: string): void {
  saveDataStore.activateDeck(deckId);
  void router.push('/aircalc');
}

function handleInspectFolder(folderId: string): void {
  inspectedTarget.value = { kind: 'folder', id: folderId };
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    mobileInspectorOpen.value = true;
  }
}

function handleInspectDeck(deckId: string): void {
  inspectedTarget.value = { kind: 'deck', id: deckId };
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    mobileInspectorOpen.value = true;
  }
}

function toggleFolderCheck(folderId: string): void {
  if (selectedFolderIds.value.includes(folderId)) {
    selectedFolderIds.value = selectedFolderIds.value.filter((id) => id !== folderId);
  } else {
    selectedFolderIds.value = [...selectedFolderIds.value, folderId];
  }
}

function toggleDeckCheck(deckId: string): void {
  if (selectedDeckIds.value.includes(deckId)) {
    selectedDeckIds.value = selectedDeckIds.value.filter((id) => id !== deckId);
  } else {
    selectedDeckIds.value = [...selectedDeckIds.value, deckId];
  }
}

function toggleSelectAll(): void {
  const selectableFolderIds = visibleFolders.value.filter((f) => !f.isReadonly).map((f) => f.id);
  const deckIds = visibleDecks.value.map((d) => d.id);
  const isAllSelected = (
    selectableFolderIds.length + deckIds.length > 0
    && selectableFolderIds.every((id) => selectedFolderIds.value.includes(id))
    && deckIds.every((id) => selectedDeckIds.value.includes(id))
  );
  if (isAllSelected) {
    clearSelection();
  } else {
    selectedFolderIds.value = selectableFolderIds;
    selectedDeckIds.value = deckIds;
  }
}

function getTargetParentFolderIdForCreate(): string | null {
  if (scope.value === 'folder' && currentFolderId.value) return currentFolderId.value;
  return saveDataStore.primarySavedFolder?.id ?? null;
}

async function handleCreateDeck(): Promise<void> {
  const targetFolderId = getTargetParentFolderIdForCreate();
  const created = await saveDataStore.createNewFile(
    undefined,
    targetFolderId,
    undefined,
    t('SaveData.新規データ'),
  );
  if (scope.value !== 'folder' && targetFolderId) {
    scope.value = 'folder';
    currentFolderId.value = targetFolderId;
  }
  inspectedTarget.value = { kind: 'deck', id: created.id };
  ui.notify(t('Home.新しい編成を作成しました。'), 'success');
}

function openCreateFolderDialog(): void {
  newFolderName.value = t('SaveData.新しいフォルダー');
  newFolderColor.value = 'yellow lighten-1';
  createFolderOpen.value = true;
}

async function confirmCreateFolder(): Promise<void> {
  const name = newFolderName.value.trim();
  if (!name) return;
  const targetFolderId = getTargetParentFolderIdForCreate();
  const created = await saveDataStore.createNewFolder(
    name,
    targetFolderId,
    undefined,
    newFolderColor.value,
  );
  createFolderOpen.value = false;
  if (scope.value !== 'folder' && targetFolderId) {
    scope.value = 'folder';
    currentFolderId.value = targetFolderId;
  }
  inspectedTarget.value = { kind: 'folder', id: created.id };
  ui.notify(t('Home.新しいフォルダーを作成しました。'), 'success');
}

function handleCreateFolderKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    void confirmCreateFolder();
  }
}

async function handleDuplicateDeck(deckId: string): Promise<void> {
  const cloned = await saveDataStore.duplicateDeck(deckId);
  if (cloned) {
    inspectedTarget.value = { kind: 'deck', id: cloned.id };
    ui.notify(t('Home.新しい編成を作成しました。'), 'success');
  }
}

function openMoveSingle(kind: 'folder' | 'deck', id: string): void {
  moveMode.value = 'single';
  if (kind === 'folder') {
    const f = saveDataStore.folders.find((item) => item.id === id);
    if (!f || f.isReadonly) return;
    moveSingleTarget.value = { kind, id, name: f.name, currentParentId: f.parentId };
  } else {
    const d = saveDataStore.decks.find((item) => item.id === id);
    if (!d) return;
    moveSingleTarget.value = { kind, id, name: d.name, currentParentId: d.folderId };
  }
  moveDialogOpen.value = true;
}

function openBulkMove(): void {
  if (selectedFolderIds.value.length === 0 && selectedDeckIds.value.length === 0) return;
  moveMode.value = 'bulk';
  moveSingleTarget.value = null;
  moveDialogOpen.value = true;
}

async function confirmMove(destFolderId: string): Promise<void> {
  moveDialogOpen.value = false;
  if (moveMode.value === 'bulk') {
    const res = await saveDataStore.bulkMoveItems({
      folderIds: selectedFolderIds.value,
      deckIds: selectedDeckIds.value,
      destFolderId,
    });
    if (res.movedFolders + res.movedDecks > 0) {
      clearSelection();
      ui.notify(t('Home.更新しました。'), 'success');
    } else {
      ui.notify(t('UI.移動できません'), 'warning');
    }
    return;
  }

  const target = moveSingleTarget.value;
  if (!target) return;
  const ok = target.kind === 'folder'
    ? await saveDataStore.moveFolder(target.id, destFolderId)
    : await saveDataStore.moveDeck(target.id, destFolderId);
  if (ok) {
    ui.notify(t('Home.更新しました。'), 'success');
  } else {
    ui.notify(t('UI.移動できません'), 'warning');
  }
}

async function handleDropToFolder(destFolderId: string, payload: ExplorerDragPayload): Promise<void> {
  dragPayload.value = null;
  const res = await saveDataStore.bulkMoveItems({
    folderIds: payload.folderIds,
    deckIds: payload.deckIds,
    destFolderId,
  });
  if (res.movedFolders + res.movedDecks > 0) {
    clearSelection();
    ui.notify(t('Home.更新しました。'), 'success');
  }
}

function openDeleteSingle(kind: 'folder' | 'deck', id: string): void {
  deleteMode.value = 'single';
  if (kind === 'folder') {
    const folder = saveDataStore.folders.find((f) => f.id === id);
    if (!folder || folder.isReadonly) return;
    deleteSingleTarget.value = { kind, id, name: folder.name || t('UI.フォルダー') };
  } else {
    const deck = saveDataStore.decks.find((d) => d.id === id);
    if (!deck) return;
    deleteSingleTarget.value = { kind, id, name: deck.name || t('UI.編成') };
  }
  deleteDialogOpen.value = true;
}

function openBulkDelete(): void {
  if (selectedFolderIds.value.length === 0 && selectedDeckIds.value.length === 0) return;
  deleteMode.value = 'bulk';
  deleteSingleTarget.value = null;
  deleteDialogOpen.value = true;
}

async function confirmDelete(): Promise<void> {
  deleteDialogOpen.value = false;
  if (deleteMode.value === 'bulk') {
    const res = await saveDataStore.bulkDeleteItems({
      folderIds: selectedFolderIds.value,
      deckIds: selectedDeckIds.value,
    });
    clearSelection();
    inspectedTarget.value = null;
    if (res.deletedFolders + res.deletedDecks > 0) {
      ui.notify(t('Home.削除が完了しました。'), 'info');
    }
    return;
  }

  const target = deleteSingleTarget.value;
  if (!target) return;
  const ok = target.kind === 'folder'
    ? await saveDataStore.deleteFolder(target.id)
    : await saveDataStore.deleteDeck(target.id);
  if (ok) {
    if (inspectedTarget.value?.id === target.id && inspectedTarget.value.kind === target.kind) {
      inspectedTarget.value = null;
    }
    selectedFolderIds.value = selectedFolderIds.value.filter((id) => id !== target.id);
    selectedDeckIds.value = selectedDeckIds.value.filter((id) => id !== target.id);
    ui.notify(t('Home.削除が完了しました。'), 'info');
  }
}

async function handleBulkColor(color: string): Promise<void> {
  const updated = await saveDataStore.bulkUpdateColor({
    folderIds: selectedFolderIds.value,
    deckIds: selectedDeckIds.value,
    color,
  });
  if (updated > 0) {
    ui.notify(t('Home.更新しました。'), 'success');
  }
}

async function confirmSortCurrentFolder(): Promise<void> {
  sortConfirmOpen.value = false;
  if (!currentFolderId.value) return;
  await saveDataStore.sortFolderByName(currentFolderId.value);
  ui.notify(t('UI.名前順でソートしました'), 'info');
}

function toggleSortDir(): void {
  sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-[1600px] flex-col gap-3 p-3 sm:p-4">
    <!-- Page header & primary toolbar -->
    <header class="flex flex-col gap-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-2">
          <IconFolderOutline class="h-5 w-5 shrink-0 text-accent" />
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h1 class="truncate text-base font-semibold text-text-primary">{{ t('UI.保存済み編成一覧') }}</h1>
              <UiBadge variant="neutral" size="xs" class="tabular-nums">{{ saveDataStore.decks.length }}</UiBadge>
            </div>
            <p class="truncate text-xs text-text-secondary">{{ t('UI.保存済み編成一覧の説明') }}</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <UiButton variant="primary" size="sm" @click="handleCreateDeck">
            <IconNotePlusOutline class="h-3.5 w-3.5" />
            <span>{{ t('SaveData.新しい編成を作成') }}</span>
          </UiButton>
          <UiButton variant="secondary" size="sm" @click="openCreateFolderDialog">
            <IconFolderPlusOutline class="h-3.5 w-3.5" />
            <span>{{ t('SaveData.新しいフォルダーを作成') }}</span>
          </UiButton>
        </div>
      </div>

      <!-- Search / Sort / View toolbar -->
      <div class="flex flex-wrap items-center gap-1.5 rounded-lg border border-border-subtle bg-surface p-2">
        <!-- Mobile nav & inspector toggles -->
        <UiButton variant="secondary" size="sm" class="lg:hidden" @click="mobileNavOpen = true">
          <IconFolderOutline class="h-3.5 w-3.5" />
          <span>{{ t('UI.フォルダー') }}</span>
        </UiButton>

        <div class="relative min-w-44 flex-1">
          <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            v-model="searchQuery"
            type="search"
            :placeholder="t('UI.編成名メモ海域検索')"
            class="pl-7"
          />
        </div>

        <button
          v-if="scope === 'folder'"
          type="button"
          :class="[
            'inline-flex h-7 shrink-0 cursor-pointer items-center rounded-md border px-2 text-[11px] font-medium transition-colors',
            searchGlobal
              ? 'border-accent bg-accent-soft text-text-primary'
              : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle',
          ]"
          @click="searchGlobal = !searchGlobal"
        >
          {{ searchGlobal ? t('UI.全体検索') : t('UI.このフォルダー内') }}
        </button>

        <UiSelect
          :model-value="sortKey"
          :options="sortOptions"
          class="w-32 shrink-0"
          @update:model-value="(val) => (sortKey = val as ExplorerSortKey)"
        />
        <UiTooltip :text="sortDir === 'asc' ? t('UI.昇順') : t('UI.降順')" side="bottom">
          <UiButton variant="secondary" size="icon" class="h-7 w-7 shrink-0" :aria-label="sortDir === 'asc' ? t('UI.昇順') : t('UI.降順')" @click="toggleSortDir">
            <IconSortAscending v-if="sortDir === 'asc'" class="h-3.5 w-3.5" />
            <IconSortDescending v-else class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>

        <div class="inline-flex shrink-0 rounded-md border border-border-subtle bg-subtle p-0.5">
          <button
            type="button"
            class="inline-flex h-6 w-7 cursor-pointer items-center justify-center rounded transition-colors"
            :class="viewMode === 'list' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            :aria-label="t('UI.リスト表示')"
            @click="viewMode = 'list'"
          >
            <IconViewListOutline class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="inline-flex h-6 w-7 cursor-pointer items-center justify-center rounded transition-colors"
            :class="viewMode === 'grid' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            :aria-label="t('UI.グリッド表示')"
            @click="viewMode = 'grid'"
          >
            <IconViewGridOutline class="h-3.5 w-3.5" />
          </button>
        </div>

        <UiButton variant="secondary" size="icon" class="h-7 w-7 shrink-0 lg:hidden" :aria-label="t('UI.詳細表示')" @click="mobileInspectorOpen = true">
          <IconInformationOutline class="h-3.5 w-3.5" />
        </UiButton>
      </div>
    </header>

    <!-- 3-pane explorer layout -->
    <div class="grid min-h-[calc(100vh-12rem)] grid-cols-1 gap-3 lg:grid-cols-[220px_minmax(0,1fr)_300px] xl:grid-cols-[230px_minmax(0,1fr)_320px]">
      <!-- Left folder nav (Desktop) -->
      <aside class="hidden min-h-0 overflow-y-auto rounded-lg border border-border-subtle bg-surface p-2 lg:block">
        <SavedDeckFolderNav
          :scope="scope"
          :current-folder-id="currentFolderId"
          :folder-counts="folderCounts"
          :drag-payload="dragPayload"
          @select-scope="handleSelectScope"
          @drop-to-folder="handleDropToFolder"
        />
      </aside>

      <!-- Center explorer content -->
      <section class="flex min-w-0 flex-col">
        <SavedDeckExplorerContent
          :scope="scope"
          :breadcrumbs="breadcrumbs"
          :folders="visibleFolders"
          :decks="visibleDecks"
          :folder-counts="folderCounts"
          :summary-map="summaryMap"
          :view-mode="viewMode"
          :selected-folder-ids="selectedFolderIds"
          :selected-deck-ids="selectedDeckIds"
          :active-inspect-key="activeInspectKey"
          :search-query="searchQuery"
          :search-global="searchGlobal"
          :drag-payload="dragPayload"
          @navigate-folder="handleNavigateFolder"
          @open-deck="handleOpenDeck"
          @inspect-folder="handleInspectFolder"
          @inspect-deck="handleInspectDeck"
          @toggle-folder-check="toggleFolderCheck"
          @toggle-deck-check="toggleDeckCheck"
          @toggle-select-all="toggleSelectAll"
          @clear-selection="clearSelection"
          @bulk-move="openBulkMove"
          @bulk-delete="openBulkDelete"
          @bulk-color="handleBulkColor"
          @move-single="openMoveSingle"
          @delete-single="openDeleteSingle"
          @duplicate-deck="handleDuplicateDeck"
          @sort-current-folder="sortConfirmOpen = true"
          @create-deck="handleCreateDeck"
          @create-folder="openCreateFolderDialog"
          @drag-start="(p) => (dragPayload = p)"
          @drag-end="dragPayload = null"
          @drop-to-folder="handleDropToFolder"
        />
      </section>

      <!-- Right inspector (Desktop) -->
      <aside class="hidden lg:block">
        <div class="sticky top-24">
          <SavedDeckInspectorPanel
            :selected-folder-count="selectedFolderIds.length"
            :selected-deck-count="selectedDeckIds.length"
            :inspected-folder="inspectedFolder"
            :inspected-deck="inspectedDeck"
            :preview-summary="inspectedDeck ? summaryMap.get(inspectedDeck.id) : undefined"
            @open-deck="handleOpenDeck"
            @duplicate-deck="handleDuplicateDeck"
            @delete-single="openDeleteSingle"
            @bulk-move="openBulkMove"
            @bulk-delete="openBulkDelete"
          />
        </div>
      </aside>
    </div>

    <!-- Mobile Folder Nav Drawer -->
    <UiDrawer v-model:open="mobileNavOpen" :title="t('UI.フォルダー一覧')" side="left" class="w-72">
      <SavedDeckFolderNav
        :scope="scope"
        :current-folder-id="currentFolderId"
        :folder-counts="folderCounts"
        :drag-payload="dragPayload"
        @select-scope="handleSelectScope"
        @drop-to-folder="handleDropToFolder"
      />
    </UiDrawer>

    <!-- Mobile Inspector Drawer -->
    <UiDrawer v-model:open="mobileInspectorOpen" :title="t('UI.詳細表示')" side="right" class="w-[min(94vw,24rem)]">
      <SavedDeckInspectorPanel
        :selected-folder-count="selectedFolderIds.length"
        :selected-deck-count="selectedDeckIds.length"
        :inspected-folder="inspectedFolder"
        :inspected-deck="inspectedDeck"
        :preview-summary="inspectedDeck ? summaryMap.get(inspectedDeck.id) : undefined"
        @open-deck="handleOpenDeck"
        @duplicate-deck="handleDuplicateDeck"
        @delete-single="openDeleteSingle"
        @bulk-move="openBulkMove"
        @bulk-delete="openBulkDelete"
      />
    </UiDrawer>

    <!-- Create Folder Dialog -->
    <UiDialog v-model:open="createFolderOpen" :title="t('SaveData.新しいフォルダーを作成')">
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-xs text-text-secondary">{{ t('SaveData.フォルダー名') }}</label>
          <UiInput
            v-model="newFolderName"
            maxlength="100"
            :placeholder="t('SaveData.フォルダー名')"
            @keydown="handleCreateFolderKeydown"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="text-xs text-text-secondary">{{ t('UI.アイコンカラー') }}</label>
          <FileColorPicker v-model="newFolderColor" kind="folder" />
        </div>
      </div>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="createFolderOpen = false">{{ t('Common.キャンセル') }}</UiButton>
        <UiButton variant="primary" size="sm" :disabled="!newFolderName.trim()" @click="confirmCreateFolder">
          {{ t('Common.作成') }}
        </UiButton>
      </template>
    </UiDialog>

    <!-- Move Dialog (single & bulk) -->
    <MoveFolderDialog
      v-model:open="moveDialogOpen"
      :target="moveSingleTarget"
      :excluded-folder-ids="moveExcludedFolderIds"
      :title-override="moveDialogTitle"
      @select="confirmMove"
    />

    <!-- Delete Confirm Dialog (single & bulk) -->
    <UiDialog v-model:open="deleteDialogOpen" :title="t('Common.削除')">
      <div class="flex flex-col gap-2 text-xs leading-relaxed text-text-secondary">
        <template v-if="deleteMode === 'bulk'">
          <p>{{ t('UI.選択項目一括削除確認', { count: selectedFolderIds.length + selectedDeckIds.length }) }}</p>
          <p v-if="selectedFolderIds.length > 0" class="text-[11px] text-status-warning">
            ※ {{ t('SaveData.フォルダー内の全データ、フォルダーが削除されます。') }}
          </p>
        </template>
        <template v-else-if="deleteSingleTarget">
          <p>
            {{ deleteSingleTarget.kind === 'folder' ? t('SaveData.本当にこのフォルダーを削除しますか？') : t('SaveData.本当にこのデータを削除しますか？') }}
          </p>
          <p class="rounded border border-border-subtle bg-elevated px-2.5 py-1.5 font-medium text-text-primary">
            {{ deleteSingleTarget.name }}
          </p>
          <p v-if="deleteSingleTarget.kind === 'folder'" class="text-[11px] text-status-warning">
            ※ {{ t('SaveData.フォルダー内の全データ、フォルダーが削除されます。') }}
          </p>
        </template>
      </div>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="deleteDialogOpen = false">{{ t('Common.戻る') }}</UiButton>
        <UiButton variant="danger" size="sm" @click="confirmDelete">{{ t('Common.削除') }}</UiButton>
      </template>
    </UiDialog>

    <!-- Sort Current Folder Confirm -->
    <UiDialog v-model:open="sortConfirmOpen" :title="t('SaveData.名前順でソート')">
      <p class="text-xs leading-relaxed text-text-secondary">
        {{ t('SaveData.このフォルダー内の全データ、フォルダーを名前順にソートします。') }}
      </p>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="sortConfirmOpen = false">{{ t('Common.戻る') }}</UiButton>
        <UiButton variant="primary" size="sm" @click="confirmSortCurrentFolder">{{ t('Common.OK') }}</UiButton>
      </template>
    </UiDialog>
  </div>
</template>
