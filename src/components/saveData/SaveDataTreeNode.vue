<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconFolder from '~icons/mdi/folder';
import IconFolderOpen from '~icons/mdi/folder-open';
import IconFolderMoveOutline from '~icons/mdi/folder-move-outline';
import IconFile from '~icons/mdi/file';
import IconFileEye from '~icons/mdi/file-eye';
import IconFileImport from '~icons/mdi/file-import';
import IconContentDuplicate from '~icons/mdi/content-duplicate';
import IconPencilOutline from '~icons/mdi/pencil-outline';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconSortAlphabeticalAscending from '~icons/mdi/sort-alphabetical-ascending';
import IconDotsVertical from '~icons/mdi/dots-vertical';
import type { DeckRecord, FolderRecord } from '@/classes/saveData/saveDataRecord';
import { resolveFileColor } from '@/lib/fileColors';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { UiPopover, UiTooltip } from '@/components/ui';

defineOptions({
  name: 'SaveDataTreeNode',
});

export type TreeDragPayload = {
  kind: 'folder' | 'deck';
  id: string;
};

export type TreeDropEvent = {
  drag: TreeDragPayload;
  targetKind: 'folder' | 'deck';
  targetId: string;
  position: 'before' | 'inside' | 'after';
};

export type TreeContextMenuState = {
  kind: 'folder' | 'deck';
  id: string;
  x: number;
  y: number;
};

interface Props {
  kind: 'folder' | 'deck';
  nodeId: string;
  depth?: number;
  searchQuery?: string;
  dragState?: TreeDragPayload | null;
  contextMenu?: TreeContextMenuState | null;
}

const props = withDefaults(defineProps<Props>(), {
  depth: 0,
  searchQuery: '',
  dragState: null,
  contextMenu: null,
});

const emit = defineEmits<{
  'drag-start': [payload: TreeDragPayload];
  'drag-end': [];
  'drop-node': [event: TreeDropEvent];
  'open-context-menu': [payload: TreeContextMenuState];
  edit: [kind: 'folder' | 'deck', id: string];
  move: [kind: 'folder' | 'deck', id: string];
  duplicate: [deckId: string];
  delete: [kind: 'folder' | 'deck', id: string];
  sort: [folderId: string];
  'deck-selected': [];
}>();

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const store = useSaveDataStore();
const settingStore = useSettingStore();
const dropPos = ref<'before' | 'inside' | 'after' | null>(null);
const mobileMenuOpen = ref(false);

const folder = computed<FolderRecord | undefined>(() =>
  props.kind === 'folder' ? store.folders.find((f) => f.id === props.nodeId) : undefined,
);

const deck = computed<DeckRecord | undefined>(() =>
  props.kind === 'deck' ? store.decks.find((d) => d.id === props.nodeId) : undefined,
);

const normalizedQuery = computed(() => props.searchQuery.trim().toLowerCase());

function folderMatches(folderId: string, query: string): boolean {
  if (!query) return true;
  const f = store.folders.find((item) => item.id === folderId);
  if (f && f.name.toLowerCase().includes(query)) return true;
  const subFolders = store.getChildFolders(folderId);
  if (subFolders.some((sf) => folderMatches(sf.id, query))) return true;
  const subDecks = store.getChildDecks(folderId);
  return subDecks.some(
    (sd) => sd.name.toLowerCase().includes(query) || sd.remarks.toLowerCase().includes(query),
  );
}

const isVisible = computed(() => {
  if (props.kind === 'folder') {
    return !!folder.value && folderMatches(props.nodeId, normalizedQuery.value);
  }
  if (!deck.value) return false;
  if (!normalizedQuery.value) return true;
  return (
    deck.value.name.toLowerCase().includes(normalizedQuery.value)
    || deck.value.remarks.toLowerCase().includes(normalizedQuery.value)
  );
});

const childFolders = computed(() => {
  if (props.kind !== 'folder') return [];
  const all = store.getChildFolders(props.nodeId);
  if (!normalizedQuery.value) return all;
  return all.filter((f) => folderMatches(f.id, normalizedQuery.value));
});

const childDecks = computed(() => {
  if (props.kind !== 'folder') return [];
  const all = store.getChildDecks(props.nodeId);
  if (!normalizedQuery.value) return all;
  return all.filter(
    (d) => d.name.toLowerCase().includes(normalizedQuery.value)
      || d.remarks.toLowerCase().includes(normalizedQuery.value),
  );
});

const expanded = computed(() => {
  if (props.kind !== 'folder') return false;
  return normalizedQuery.value
    ? childFolders.value.length > 0 || childDecks.value.length > 0
    : store.isFolderOpen(props.nodeId);
});

const isReadonly = computed(() => (props.kind === 'folder' ? !!folder.value?.isReadonly : false));
const isSelected = computed(() => store.selectedNodeId === props.nodeId);
const isMain = computed(() => props.kind === 'deck' && store.mainDeckId === props.nodeId);
const isActive = computed(() => props.kind === 'deck' && store.activeDeckIds.includes(props.nodeId));
const isEdited = computed(() => props.kind === 'deck' && store.isDeckEdited(props.nodeId));
const isExternalUnsaved = computed(
  () => props.kind === 'deck' && !!deck.value?.isExternal && !!deck.value?.isUnsaved,
);
const iconColor = computed(() =>
  resolveFileColor(
    props.kind === 'folder' ? folder.value?.color : deck.value?.color,
    settingStore.setting.themeMode,
    props.kind,
  ),
);

const displayName = computed(() => {
  if (props.kind === 'folder' && folder.value) {
    return folder.value.name === '保存されたデータ'
      ? t('SaveData.保存されたデータ')
      : folder.value.name;
  }
  return deck.value?.name ?? '';
});

function handleClick(): void {
  if (props.kind === 'folder') {
    store.selectFolder(props.nodeId);
  } else {
    store.activateDeck(props.nodeId);
    emit('deck-selected');
    if (route.path !== '/aircalc' && route.path !== '/savedata') {
      void router.push('/aircalc');
    }
  }
}

function handleContextMenu(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
  emit('open-context-menu', {
    kind: props.kind,
    id: props.nodeId,
    x: event.clientX,
    y: event.clientY,
  });
}

function runMenuAction(action: () => void): void {
  mobileMenuOpen.value = false;
  action();
}

function handleDragStart(event: DragEvent): void {
  if (isReadonly.value) {
    event.preventDefault();
    return;
  }
  const payload: TreeDragPayload = { kind: props.kind, id: props.nodeId };
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/x-kc-tree', JSON.stringify(payload));
  }
  emit('drag-start', payload);
}

function handleDragOver(event: DragEvent): void {
  if (!props.dragState) return;
  if (props.dragState.id === props.nodeId && props.dragState.kind === props.kind) {
    dropPos.value = null;
    return;
  }
  // フォルダー → 編成の上下ドロップは非対応のため挿入線を表示しない
  if (props.dragState.kind === 'folder' && props.kind === 'deck') {
    dropPos.value = null;
    return;
  }

  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const ratio = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;

  if (props.kind === 'folder') {
    if (isReadonly.value) {
      dropPos.value = 'inside';
    } else if (ratio < 0.25) {
      dropPos.value = 'before';
    } else if (ratio > 0.75) {
      dropPos.value = 'after';
    } else {
      dropPos.value = 'inside';
    }
  } else {
    dropPos.value = ratio < 0.5 ? 'before' : 'after';
  }
}

function handleDragLeave(): void {
  dropPos.value = null;
}

function handleDrop(event: DragEvent): void {
  event.preventDefault();
  const position = dropPos.value;
  dropPos.value = null;

  let drag = props.dragState;
  if (!drag && event.dataTransfer) {
    try {
      drag = JSON.parse(event.dataTransfer.getData('application/x-kc-tree')) as TreeDragPayload;
    } catch {
      drag = null;
    }
  }
  if (!drag || !position) return;
  if (drag.kind === props.kind && drag.id === props.nodeId) return;
  if (drag.kind === 'folder' && props.kind === 'deck') return;

  emit('drop-node', {
    drag,
    targetKind: props.kind,
    targetId: props.nodeId,
    position,
  });
}

onBeforeUnmount(() => {
  dropPos.value = null;
});
</script>

<template>
  <div v-if="isVisible" class="flex flex-col">
    <div
      :draggable="!isReadonly"
      :style="{ paddingLeft: `${props.depth * 12 + 4}px` }"
      :class="[
        'density-row group relative flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 transition-colors',
        isSelected || isMain
          ? 'bg-accent-soft text-text-primary font-medium'
          : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
        dropPos === 'inside' ? 'bg-accent/20 ring-1 ring-accent' : '',
        dropPos === 'before' ? 'border-t-2 border-t-accent' : '',
        dropPos === 'after' ? 'border-b-2 border-b-accent' : '',
      ]"
      role="treeitem"
      :aria-expanded="props.kind === 'folder' ? expanded : undefined"
      :aria-selected="isSelected || isMain"
      @click="handleClick"
      @contextmenu="handleContextMenu"
      @dragstart.stop="handleDragStart"
      @dragend.stop="emit('drag-end')"
      @dragover.stop="handleDragOver"
      @dragleave.stop="handleDragLeave"
      @drop.stop="handleDrop"
    >
      <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center text-text-muted">
        <IconChevronDown v-if="props.kind === 'folder' && expanded" class="h-3.5 w-3.5" />
        <IconChevronRight v-else-if="props.kind === 'folder'" class="h-3.5 w-3.5" />
      </span>

      <IconFolderOpen
        v-if="props.kind === 'folder' && expanded"
        class="h-4 w-4 shrink-0"
        :style="{ color: iconColor }"
      />
      <IconFolder
        v-else-if="props.kind === 'folder'"
        class="h-4 w-4 shrink-0"
        :style="{ color: iconColor }"
      />
      <IconFileImport
        v-else-if="isExternalUnsaved"
        class="h-4 w-4 shrink-0"
        :style="{ color: iconColor }"
      />
      <IconFileEye
        v-else-if="isActive || isMain"
        class="h-4 w-4 shrink-0"
        :style="{ color: iconColor }"
      />
      <IconFile
        v-else
        class="h-4 w-4 shrink-0"
        :style="{ color: iconColor }"
      />

      <span class="min-w-0 flex-1 truncate text-[11px]">{{ displayName }}</span>

      <span v-if="isEdited" class="h-1.5 w-1.5 shrink-0 rounded-full bg-status-warning" :title="t('UI.未保存の変更あり')"></span>
      <span
        v-else-if="props.kind === 'deck' && deck?.isUnsaved"
        class="shrink-0 rounded bg-status-warning/20 px-1 text-[9px] font-medium text-status-warning"
      >
        {{ t('UI.未保存') }}
      </span>

      <!-- PC hover actions -->
      <div class="hidden shrink-0 items-center gap-0.5 sm:group-hover:flex [@media(hover:none)]:hidden" @click.stop>
        <UiTooltip v-if="!isReadonly" :text="t('UI.フォルダー移動')" side="top">
          <button
            type="button"
            class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-surface hover:text-text-primary"
            :aria-label="t('UI.フォルダー移動')"
            @click="emit('move', props.kind, props.nodeId)"
          >
            <IconFolderMoveOutline class="h-3 w-3" />
          </button>
        </UiTooltip>
        <UiTooltip v-if="props.kind === 'folder'" :text="t('SaveData.名前順でソート')" side="top">
          <button
            type="button"
            class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-surface hover:text-text-primary"
            :aria-label="t('SaveData.名前順でソート')"
            @click="emit('sort', props.nodeId)"
          >
            <IconSortAlphabeticalAscending class="h-3 w-3" />
          </button>
        </UiTooltip>
        <UiTooltip v-else :text="t('SaveData.複製して開く')" side="top">
          <button
            type="button"
            class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-surface hover:text-text-primary"
            :aria-label="t('SaveData.複製して開く')"
            @click="emit('duplicate', props.nodeId)"
          >
            <IconContentDuplicate class="h-3 w-3" />
          </button>
        </UiTooltip>
        <UiTooltip v-if="!isReadonly" :text="t('SaveData.情報を変更')" side="top">
          <button
            type="button"
            class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-surface hover:text-text-primary"
            :aria-label="t('SaveData.情報を変更')"
            @click="emit('edit', props.kind, props.nodeId)"
          >
            <IconPencilOutline class="h-3 w-3" />
          </button>
        </UiTooltip>
        <UiTooltip v-if="!isReadonly" :text="t('Common.削除')" side="top">
          <button
            type="button"
            class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-status-danger/15 hover:text-status-danger"
            :aria-label="t('Common.削除')"
            @click="emit('delete', props.kind, props.nodeId)"
          >
            <IconTrashCanOutline class="h-3 w-3" />
          </button>
        </UiTooltip>
      </div>

      <!-- Mobile / touch action menu -->
      <div class="inline-flex shrink-0 sm:hidden [@media(hover:none)]:inline-flex" @click.stop>
        <UiPopover v-model:open="mobileMenuOpen" align="end" class="w-44 p-1">
          <template #trigger>
            <button
              type="button"
              class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-surface hover:text-text-primary"
              :aria-label="t('UI.操作メニュー')"
            >
              <IconDotsVertical class="h-3.5 w-3.5" />
            </button>
          </template>
          <div class="flex flex-col gap-0.5 text-xs">
            <button
              v-if="!isReadonly"
              type="button"
              class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle"
              @click="runMenuAction(() => emit('move', props.kind, props.nodeId))"
            >
              <IconFolderMoveOutline class="h-3.5 w-3.5 text-text-muted" />
              <span>{{ t('UI.フォルダー移動') }}</span>
            </button>
            <button
              v-if="props.kind === 'folder'"
              type="button"
              class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle"
              @click="runMenuAction(() => emit('sort', props.nodeId))"
            >
              <IconSortAlphabeticalAscending class="h-3.5 w-3.5 text-text-muted" />
              <span>{{ t('SaveData.名前順でソート') }}</span>
            </button>
            <button
              v-else
              type="button"
              class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle"
              @click="runMenuAction(() => emit('duplicate', props.nodeId))"
            >
              <IconContentDuplicate class="h-3.5 w-3.5 text-text-muted" />
              <span>{{ t('SaveData.複製して開く') }}</span>
            </button>
            <button
              v-if="!isReadonly"
              type="button"
              class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle"
              @click="runMenuAction(() => emit('edit', props.kind, props.nodeId))"
            >
              <IconPencilOutline class="h-3.5 w-3.5 text-text-muted" />
              <span>{{ t('SaveData.情報を変更') }}</span>
            </button>
            <button
              v-if="!isReadonly"
              type="button"
              class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-status-danger hover:bg-status-danger/10"
              @click="runMenuAction(() => emit('delete', props.kind, props.nodeId))"
            >
              <IconTrashCanOutline class="h-3.5 w-3.5" />
              <span>{{ t('Common.削除') }}</span>
            </button>
          </div>
        </UiPopover>
      </div>
    </div>

    <div v-if="expanded && (childFolders.length > 0 || childDecks.length > 0)" class="flex flex-col">
      <SaveDataTreeNode
        v-for="sub in childFolders"
        :key="`f-${sub.id}`"
        kind="folder"
        :node-id="sub.id"
        :depth="props.depth + 1"
        :search-query="props.searchQuery"
        :drag-state="props.dragState"
        :context-menu="props.contextMenu"
        @drag-start="(p) => emit('drag-start', p)"
        @drag-end="emit('drag-end')"
        @drop-node="(e) => emit('drop-node', e)"
        @open-context-menu="(p) => emit('open-context-menu', p)"
        @edit="(k, id) => emit('edit', k, id)"
        @move="(k, id) => emit('move', k, id)"
        @duplicate="(id) => emit('duplicate', id)"
        @delete="(k, id) => emit('delete', k, id)"
        @sort="(id) => emit('sort', id)"
        @deck-selected="emit('deck-selected')"
      />
      <SaveDataTreeNode
        v-for="child in childDecks"
        :key="`d-${child.id}`"
        kind="deck"
        :node-id="child.id"
        :depth="props.depth + 1"
        :search-query="props.searchQuery"
        :drag-state="props.dragState"
        :context-menu="props.contextMenu"
        @drag-start="(p) => emit('drag-start', p)"
        @drag-end="emit('drag-end')"
        @drop-node="(e) => emit('drop-node', e)"
        @open-context-menu="(p) => emit('open-context-menu', p)"
        @edit="(k, id) => emit('edit', k, id)"
        @move="(k, id) => emit('move', k, id)"
        @duplicate="(id) => emit('duplicate', id)"
        @delete="(k, id) => emit('delete', k, id)"
        @sort="(id) => emit('sort', id)"
        @deck-selected="emit('deck-selected')"
      />
    </div>
  </div>
</template>
