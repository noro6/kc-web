<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconFolder from '~icons/mdi/folder';
import IconFolderCogOutline from '~icons/mdi/folder-cog-outline';
import IconFolderOutline from '~icons/mdi/folder-outline';
import IconFolderPlusOutline from '~icons/mdi/folder-plus-outline';
import IconFolderMoveOutline from '~icons/mdi/folder-move-outline';
import IconNotePlusOutline from '~icons/mdi/note-plus-outline';
import IconContentDuplicate from '~icons/mdi/content-duplicate';
import IconPencilOutline from '~icons/mdi/pencil-outline';
import IconSortAlphabeticalAscending from '~icons/mdi/sort-alphabetical-ascending';
import IconUnfoldLessHorizontal from '~icons/mdi/unfold-less-horizontal';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconMagnify from '~icons/mdi/magnify';
import FileColorPicker from '@/components/saveData/FileColorPicker.vue';
import MoveFolderDialog from '@/components/saveData/MoveFolderDialog.vue';
import SaveDataTreeNode, {
  type TreeContextMenuState,
  type TreeDragPayload,
  type TreeDropEvent,
} from '@/components/saveData/SaveDataTreeNode.vue';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog, UiInput, UiTooltip } from '@/components/ui';

const { t, locale } = useI18n();
const router = useRouter();
const saveDataStore = useSaveDataStore();
const ui = useUiStore();

function openSavedDeckExplorer(): void {
  ui.mobileSidebarOpen = false;
  void router.push('/savedata');
}

const searchQuery = ref('');
const dragState = ref<TreeDragPayload | null>(null);
const externalSectionOpen = ref(false);
const clearExternalOpen = ref(false);

// Single shared context menu state (ensures only one menu open at a time)
const contextMenu = ref<TreeContextMenuState | null>(null);
const contextMenuTarget = computed(() => {
  const menu = contextMenu.value;
  if (!menu) return null;
  if (menu.kind === 'folder') {
    const f = saveDataStore.folders.find((item) => item.id === menu.id);
    return f ? { kind: 'folder' as const, id: f.id, isReadonly: f.isReadonly } : null;
  }
  const d = saveDataStore.decks.find((item) => item.id === menu.id);
  return d ? { kind: 'deck' as const, id: d.id, isReadonly: false } : null;
});

const contextMenuStyle = computed(() => {
  const menu = contextMenu.value;
  if (!menu) return {};
  const maxX = typeof window !== 'undefined' ? window.innerWidth - 190 : menu.x;
  const maxY = typeof window !== 'undefined' ? window.innerHeight - 210 : menu.y;
  return {
    left: `${Math.max(8, Math.min(menu.x, maxX))}px`,
    top: `${Math.max(8, Math.min(menu.y, maxY))}px`,
  };
});

function closeContextMenu(): void {
  contextMenu.value = null;
}

function handleOpenContextMenu(payload: TreeContextMenuState): void {
  contextMenu.value = payload;
}

function handleGlobalClick(): void {
  if (contextMenu.value) closeContextMenu();
}

function handleGlobalKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && contextMenu.value) closeContextMenu();
}

onMounted(() => {
  window.addEventListener('click', handleGlobalClick);
  window.addEventListener('keydown', handleGlobalKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('click', handleGlobalClick);
  window.removeEventListener('keydown', handleGlobalKeydown);
});

const rootFolders = computed(() => saveDataStore.getChildFolders(null));
const rootUnsavedDecks = computed(() => saveDataStore.rootUnsavedDecks);
const externalDecks = computed(() => saveDataStore.externalDecks);

// Folder create dialog
const createFolderOpen = ref(false);
const newFolderName = ref('');
const newFolderColor = ref('yellow lighten-1');

// Edit dialog
const editTarget = ref<{ kind: 'folder' | 'deck'; id: string } | null>(null);
const editOpen = ref(false);
const editName = ref('');
const editRemarks = ref('');
const editColor = ref('blue lighten-3');
const editLastModified = ref('');

// Delete dialog
const deleteTarget = ref<{ kind: 'folder' | 'deck'; id: string; name: string } | null>(null);
const deleteOpen = ref(false);

// Sort confirm dialog
const sortTarget = ref<{ id: string; name: string } | null>(null);
const sortOpen = ref(false);

// Move dialog
const moveTarget = ref<{ kind: 'folder' | 'deck'; id: string; name: string; currentParentId: string | null } | null>(null);
const moveOpen = ref(false);

async function handleCreateFile(): Promise<void> {
  await saveDataStore.createNewFile(undefined, undefined, undefined, t('SaveData.新規データ'));
  ui.notify(t('Home.新しい編成を作成しました。'), 'success');
}

function openCreateFolder(): void {
  newFolderName.value = t('SaveData.新しいフォルダー');
  newFolderColor.value = 'yellow lighten-1';
  createFolderOpen.value = true;
}

async function confirmCreateFolder(): Promise<void> {
  const name = newFolderName.value.trim();
  if (!name) return;
  await saveDataStore.createNewFolder(name, undefined, undefined, newFolderColor.value);
  createFolderOpen.value = false;
  newFolderName.value = '';
  ui.notify(t('Home.新しいフォルダーを作成しました。'), 'success');
}

function formatLastModified(timestamp: number | undefined): string {
  if (!timestamp) return '-';
  const lang = locale.value === 'cn' ? 'zh-CN' : locale.value;
  return new Date(timestamp).toLocaleString(lang);
}

function openEdit(kind: 'folder' | 'deck', id: string): void {
  closeContextMenu();
  if (kind === 'folder') {
    const f = saveDataStore.folders.find((item) => item.id === id);
    if (!f) return;
    editName.value = f.name;
    editRemarks.value = '';
    editColor.value = f.color || 'yellow lighten-1';
    editLastModified.value = formatLastModified(f.editedDate);
  } else {
    const d = saveDataStore.decks.find((item) => item.id === id);
    if (!d) return;
    editName.value = d.name;
    editRemarks.value = d.remarks;
    editColor.value = d.color || 'blue lighten-3';
    editLastModified.value = formatLastModified(d.editedDate);
  }
  editTarget.value = { kind, id };
  editOpen.value = true;
}

async function confirmEdit(): Promise<void> {
  if (!editOpen.value || !editTarget.value) return;
  const { kind, id } = editTarget.value;
  const ok = kind === 'folder'
    ? await saveDataStore.updateFolderMeta(id, { name: editName.value, color: editColor.value })
    : await saveDataStore.updateDeckMeta(id, {
      name: editName.value,
      remarks: editRemarks.value,
      color: editColor.value,
    });
  if (ok) {
    ui.notify(t('Home.更新しました。'), 'success');
    editOpen.value = false;
  }
}

function handleEditTextareaKeydown(event: KeyboardEvent): void {
  if (event.ctrlKey && event.code === 'KeyS') {
    event.preventDefault();
    event.stopPropagation();
    void confirmEdit();
  }
}

function openMove(kind: 'folder' | 'deck', id: string): void {
  closeContextMenu();
  if (kind === 'folder') {
    const f = saveDataStore.folders.find((item) => item.id === id);
    if (!f) return;
    moveTarget.value = { kind, id, name: f.name, currentParentId: f.parentId };
  } else {
    const d = saveDataStore.decks.find((item) => item.id === id);
    if (!d) return;
    moveTarget.value = { kind, id, name: d.name, currentParentId: d.folderId };
  }
  moveOpen.value = true;
}

async function confirmMove(destFolderId: string): Promise<void> {
  if (!moveOpen.value || !moveTarget.value) return;
  const target = moveTarget.value;
  moveOpen.value = false;
  const ok = target.kind === 'folder'
    ? await saveDataStore.moveFolder(target.id, destFolderId)
    : await saveDataStore.moveDeck(target.id, destFolderId);
  if (ok) {
    ui.notify(t('Home.更新しました。'), 'success');
  } else {
    ui.notify(t('UI.移動できません'), 'warning');
  }
}

async function handleDropNode(event: TreeDropEvent): Promise<void> {
  dragState.value = null;
  const { drag, targetKind, targetId, position } = event;

  if (drag.kind === 'deck') {
    if (targetKind === 'folder') {
      if (position === 'inside') {
        await saveDataStore.moveDeck(drag.id, targetId);
        return;
      }
      // フォルダー上下端へドロップされた場合は親フォルダーへ移動（ルートなら自身内）
      const targetFolder = saveDataStore.folders.find((f) => f.id === targetId);
      if (!targetFolder) return;
      const destId = targetFolder.parentId ?? targetFolder.id;
      await saveDataStore.moveDeck(drag.id, destId);
      return;
    }
    if (targetKind === 'deck') {
      const targetDeck = saveDataStore.decks.find((d) => d.id === targetId);
      if (!targetDeck) return;
      const siblings = saveDataStore.getChildDecks(targetDeck.folderId).filter((d) => d.id !== drag.id);
      const baseIdx = siblings.findIndex((d) => d.id === targetId);
      const idx = baseIdx < 0 ? siblings.length : position === 'before' ? baseIdx : baseIdx + 1;
      await saveDataStore.moveDeck(drag.id, targetDeck.folderId, idx);
    }
    return;
  }

  if (targetKind === 'folder') {
    if (position === 'inside') {
      const ok = await saveDataStore.moveFolder(drag.id, targetId);
      if (!ok) ui.notify(t('UI.循環移動禁止'), 'warning');
      return;
    }
    const targetFolder = saveDataStore.folders.find((f) => f.id === targetId);
    if (!targetFolder) return;
    const siblings = saveDataStore.getChildFolders(targetFolder.parentId).filter((f) => f.id !== drag.id);
    const baseIdx = siblings.findIndex((f) => f.id === targetId);
    const idx = baseIdx < 0 ? siblings.length : position === 'before' ? baseIdx : baseIdx + 1;
    const ok = await saveDataStore.moveFolder(drag.id, targetFolder.parentId, idx);
    if (!ok) ui.notify(t('UI.循環移動禁止'), 'warning');
  }
}

async function handleDuplicate(deckId: string): Promise<void> {
  closeContextMenu();
  const cloned = await saveDataStore.duplicateDeck(deckId);
  if (cloned) ui.notify(t('Home.新しい編成を作成しました。'), 'success');
}

function openDelete(kind: 'folder' | 'deck', id: string): void {
  closeContextMenu();
  const name = kind === 'folder'
    ? saveDataStore.folders.find((f) => f.id === id)?.name ?? ''
    : saveDataStore.decks.find((f) => f.id === id)?.name ?? '';
  if (!name) return;
  deleteTarget.value = { kind, id, name };
  deleteOpen.value = true;
}

async function confirmDelete(): Promise<void> {
  if (!deleteOpen.value || !deleteTarget.value) return;
  const { kind, id } = deleteTarget.value;
  const ok = kind === 'folder'
    ? await saveDataStore.deleteFolder(id)
    : await saveDataStore.deleteDeck(id);
  deleteOpen.value = false;
  if (ok) ui.notify(t('Home.削除が完了しました。'), 'info');
}

async function confirmClearExternals(): Promise<void> {
  const removed = await saveDataStore.clearExternalDecks();
  clearExternalOpen.value = false;
  externalSectionOpen.value = false;
  if (removed > 0) {
    ui.notify(t('Home.削除が完了しました。'), 'info');
  }
}

function openSortConfirm(folderId: string): void {
  closeContextMenu();
  const folder = saveDataStore.folders.find((f) => f.id === folderId);
  if (!folder) return;
  sortTarget.value = { id: folder.id, name: folder.name };
  sortOpen.value = true;
}

async function confirmSort(): Promise<void> {
  if (!sortOpen.value || !sortTarget.value) return;
  const target = sortTarget.value;
  sortOpen.value = false;
  await saveDataStore.sortFolderByName(target.id);
  ui.notify(t('UI.名前順でソートしました'), 'info');
}
</script>

<template>
  <aside class="flex h-full flex-col bg-sidebar text-text-primary">
    <div class="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-2.5">
      <div class="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-text-primary">
        <IconFolderOutline class="h-4 w-4 shrink-0 text-accent" />
        <span class="whitespace-nowrap">{{ t('Setting.編成データ') }}</span>
      </div>
      <div class="flex shrink-0 items-center gap-0.5">
        <UiTooltip :text="t('SaveData.新しい編成を作成')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-6 w-6" :aria-label="t('SaveData.新しい編成を作成')" @click="handleCreateFile">
            <IconNotePlusOutline class="h-3.5 w-3.5 text-accent" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('SaveData.新しいフォルダーを作成')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-6 w-6" :aria-label="t('SaveData.新しいフォルダーを作成')" @click="openCreateFolder">
            <IconFolderPlusOutline class="h-3.5 w-3.5 text-status-warning" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('UI.編成整理画面を開く')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-6 w-6" :aria-label="t('UI.編成整理画面を開く')" @click="openSavedDeckExplorer">
            <IconFolderCogOutline class="h-3.5 w-3.5 text-text-secondary" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('SaveData.フォルダーを全て閉じる')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-6 w-6" :aria-label="t('SaveData.フォルダーを全て閉じる')" @click="saveDataStore.closeAllDirectories()">
            <IconUnfoldLessHorizontal class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </div>

    <div class="p-2">
      <div class="relative">
        <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput v-model="searchQuery" type="search" :placeholder="t('UI.編成検索プレースホルダ')" class="pl-7" />
      </div>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto px-1.5 pb-3" role="tree">
      <SaveDataTreeNode
        v-for="folder in rootFolders"
        :key="`f-${folder.id}`"
        kind="folder"
        :node-id="folder.id"
        :search-query="searchQuery"
        :drag-state="dragState"
        :context-menu="contextMenu"
        @drag-start="(p) => (dragState = p)"
        @drag-end="dragState = null"
        @drop-node="handleDropNode"
        @open-context-menu="handleOpenContextMenu"
        @edit="openEdit"
        @move="openMove"
        @duplicate="handleDuplicate"
        @delete="openDelete"
        @sort="openSortConfirm"
        @deck-selected="ui.mobileSidebarOpen = false"
      />
      <SaveDataTreeNode
        v-for="deck in rootUnsavedDecks"
        :key="`d-${deck.id}`"
        kind="deck"
        :node-id="deck.id"
        :search-query="searchQuery"
        :drag-state="dragState"
        :context-menu="contextMenu"
        @drag-start="(p) => (dragState = p)"
        @drag-end="dragState = null"
        @drop-node="handleDropNode"
        @open-context-menu="handleOpenContextMenu"
        @edit="openEdit"
        @move="openMove"
        @duplicate="handleDuplicate"
        @delete="openDelete"
        @sort="openSortConfirm"
        @deck-selected="ui.mobileSidebarOpen = false"
      />

      <!-- External Data collapsible section -->
      <div v-if="externalDecks.length > 0" class="mt-2 border-t border-border-subtle pt-1.5">
        <div
          class="group flex min-h-7 cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
          @click="externalSectionOpen = !externalSectionOpen"
        >
          <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center text-text-muted">
            <IconChevronDown v-if="externalSectionOpen" class="h-3.5 w-3.5" />
            <IconChevronRight v-else class="h-3.5 w-3.5" />
          </span>
          <IconFolder class="h-4 w-4 shrink-0 text-amber-400" />
          <span class="min-w-0 flex-1 truncate text-[11px] font-medium">
            {{ t('Common.外部データ') }} ({{ externalDecks.length }})
          </span>
          <UiTooltip :text="t('UI.外部データを全て削除')" side="top">
            <button
              type="button"
              class="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-status-danger/15 hover:text-status-danger sm:hidden sm:group-hover:inline-flex [@media(hover:none)]:inline-flex"
              :aria-label="t('UI.外部データを全て削除')"
              @click.stop="clearExternalOpen = true"
            >
              <IconTrashCanOutline class="h-3 w-3" />
            </button>
          </UiTooltip>
        </div>

        <div v-if="externalSectionOpen" class="flex flex-col">
          <SaveDataTreeNode
            v-for="ext in externalDecks"
            :key="`ext-${ext.id}`"
            kind="deck"
            :node-id="ext.id"
            :depth="1"
            :search-query="searchQuery"
            :drag-state="dragState"
            :context-menu="contextMenu"
            @drag-start="(p) => (dragState = p)"
            @drag-end="dragState = null"
            @drop-node="handleDropNode"
            @open-context-menu="handleOpenContextMenu"
            @edit="openEdit"
            @move="openMove"
            @duplicate="handleDuplicate"
            @delete="openDelete"
            @sort="openSortConfirm"
            @deck-selected="ui.mobileSidebarOpen = false"
          />
        </div>
      </div>

      <p
        v-if="rootFolders.length === 0 && rootUnsavedDecks.length === 0 && externalDecks.length === 0"
        class="px-2 py-4 text-center text-[11px] text-text-muted"
      >
        {{ t('UI.保存データがありません') }}
      </p>
    </div>
  </aside>

  <!-- Right-click context menu (single instance) -->
  <Teleport to="body">
    <div
      v-if="contextMenu && contextMenuTarget"
      class="fixed z-50 flex w-44 flex-col gap-0.5 rounded-lg border border-border-strong bg-elevated p-1 text-xs shadow-xl"
      :style="contextMenuStyle"
      @click.stop
    >
      <button
        v-if="!contextMenuTarget.isReadonly"
        type="button"
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle"
        @click="openMove(contextMenuTarget.kind, contextMenuTarget.id)"
      >
        <IconFolderMoveOutline class="h-3.5 w-3.5 text-text-muted" />
        <span>{{ t('UI.フォルダー移動') }}</span>
      </button>
      <button
        v-if="contextMenuTarget.kind === 'folder'"
        type="button"
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle"
        @click="openSortConfirm(contextMenuTarget.id)"
      >
        <IconSortAlphabeticalAscending class="h-3.5 w-3.5 text-text-muted" />
        <span>{{ t('SaveData.名前順でソート') }}</span>
      </button>
      <button
        v-else
        type="button"
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle"
        @click="handleDuplicate(contextMenuTarget.id)"
      >
        <IconContentDuplicate class="h-3.5 w-3.5 text-text-muted" />
        <span>{{ t('SaveData.複製して開く') }}</span>
      </button>
      <button
        v-if="!contextMenuTarget.isReadonly"
        type="button"
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle"
        @click="openEdit(contextMenuTarget.kind, contextMenuTarget.id)"
      >
        <IconPencilOutline class="h-3.5 w-3.5 text-text-muted" />
        <span>{{ t('SaveData.情報を変更') }}</span>
      </button>
      <button
        v-if="!contextMenuTarget.isReadonly"
        type="button"
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-status-danger hover:bg-status-danger/10"
        @click="openDelete(contextMenuTarget.kind, contextMenuTarget.id)"
      >
        <IconTrashCanOutline class="h-3.5 w-3.5" />
        <span>{{ t('Common.削除') }}</span>
      </button>
      <button
        type="button"
        class="mt-0.5 flex cursor-pointer items-center rounded border-t border-border-subtle px-2 py-1 text-left text-[11px] text-text-muted hover:bg-subtle hover:text-text-primary"
        @click="closeContextMenu"
      >
        {{ t('ItemList.メニューを閉じる') }}
      </button>
    </div>
  </Teleport>

  <!-- Create Folder Dialog (with 24-color picker) -->
  <UiDialog v-model:open="createFolderOpen" :title="t('SaveData.新しいフォルダーを作成')">
    <div class="flex flex-col gap-3">
      <div class="flex flex-col gap-1">
        <label class="text-xs text-text-secondary">{{ t('SaveData.フォルダー名') }}</label>
        <UiInput
          v-model="newFolderName"
          :placeholder="t('SaveData.フォルダー名')"
          @keydown.enter="confirmCreateFolder"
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

  <!-- Edit Dialog (with 24-color picker) -->
  <UiDialog
    v-model:open="editOpen"
    :title="editTarget?.kind === 'folder' ? t('SaveData.フォルダー名') : t('SaveData.情報を変更')"
    :class="editTarget?.kind === 'deck' ? 'w-[min(94vw,40rem)]' : ''"
  >
    <div class="flex flex-col gap-3">
      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs text-text-secondary">
          <label>
            {{ editTarget?.kind === 'folder' ? t('SaveData.フォルダー名') : t('SaveData.編成データ名') }}
          </label>
          <span class="text-[10px] text-text-muted tabular-nums">{{ editName.length }} / 100</span>
        </div>
        <UiInput v-model="editName" maxlength="100" @keydown.enter="confirmEdit" />
      </div>
      <div v-if="editTarget?.kind === 'deck'" class="flex flex-col gap-1">
        <label class="text-xs text-text-secondary">{{ t('SaveData.補足情報') }}</label>
        <textarea
          v-model="editRemarks"
          rows="10"
          class="min-h-40 w-full resize-y rounded-md border border-border-subtle bg-elevated px-2.5 py-2 text-xs leading-relaxed text-text-primary placeholder:text-text-muted focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
          @keydown="handleEditTextareaKeydown"
        ></textarea>
      </div>
      <div class="flex flex-col gap-1.5">
        <label class="text-xs text-text-secondary">{{ t('UI.アイコンカラー') }}</label>
        <FileColorPicker v-model="editColor" :kind="editTarget?.kind ?? 'deck'" />
      </div>
    </div>
    <template #footer>
      <div class="flex w-full items-center gap-2">
        <div v-if="editTarget?.kind === 'deck'" class="flex items-center gap-1.5 text-[11px] text-text-muted tabular-nums">
          <span>{{ t('Common.最終更新日時') }}</span>
          <span>{{ editLastModified }}</span>
        </div>
        <div class="ml-auto flex items-center gap-2">
          <UiButton variant="ghost" size="sm" @click="editOpen = false">{{ t('Common.キャンセル') }}</UiButton>
          <UiButton variant="primary" size="sm" :disabled="!editName.trim()" @click="confirmEdit">{{ t('Common.更新') }}</UiButton>
        </div>
      </div>
    </template>
  </UiDialog>

  <!-- Sort Confirm Dialog -->
  <UiDialog v-model:open="sortOpen" :title="t('SaveData.名前順でソート')">
    <div v-if="sortTarget" class="flex flex-col gap-2 text-xs leading-relaxed text-text-secondary">
      <p>{{ t('SaveData.このフォルダー内の全データ、フォルダーを名前順にソートします。') }}</p>
      <p class="rounded border border-border-subtle bg-elevated px-2.5 py-1.5 font-medium text-text-primary">
        {{ sortTarget.name }}
      </p>
    </div>
    <template #footer>
      <UiButton variant="ghost" size="sm" @click="sortOpen = false">{{ t('Common.戻る') }}</UiButton>
      <UiButton variant="primary" size="sm" @click="confirmSort">{{ t('Common.OK') }}</UiButton>
    </template>
  </UiDialog>

  <!-- Move Dialog (searchable + colored folders) -->
  <MoveFolderDialog
    v-model:open="moveOpen"
    :target="moveTarget"
    @select="confirmMove"
  />

  <!-- Delete Confirm Dialog -->
  <UiDialog v-model:open="deleteOpen" :title="t('Common.削除')">
    <div v-if="deleteTarget" class="flex flex-col gap-2 text-xs text-text-secondary">
      <p>
        {{ deleteTarget.kind === 'folder' ? t('SaveData.本当にこのフォルダーを削除しますか？') : t('SaveData.本当にこのデータを削除しますか？') }}
      </p>
      <p class="rounded border border-border-subtle bg-elevated px-2.5 py-1.5 font-medium text-text-primary">
        {{ deleteTarget.name }}
      </p>
      <p v-if="deleteTarget.kind === 'folder'" class="text-[11px] text-status-warning">
        ※ {{ t('SaveData.フォルダー内の全データ、フォルダーが削除されます。') }}
      </p>
    </div>
    <template #footer>
      <UiButton variant="ghost" size="sm" @click="deleteOpen = false">{{ t('Common.戻る') }}</UiButton>
      <UiButton variant="danger" size="sm" @click="confirmDelete">{{ t('Common.削除') }}</UiButton>
    </template>
  </UiDialog>

  <!-- Clear External Decks Confirm Dialog -->
  <UiDialog v-model:open="clearExternalOpen" :title="t('Common.外部データ')">
    <p class="text-xs leading-relaxed text-text-secondary">
      {{ t('SaveData.外部データを全て削除します。よろしいですか？') }}（{{ externalDecks.length }}）
    </p>
    <template #footer>
      <UiButton variant="ghost" size="sm" @click="clearExternalOpen = false">{{ t('Common.戻る') }}</UiButton>
      <UiButton variant="danger" size="sm" @click="confirmClearExternals">{{ t('Common.削除') }}</UiButton>
    </template>
  </UiDialog>
</template>
