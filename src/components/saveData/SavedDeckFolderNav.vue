<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconFileImport from '~icons/mdi/file-import';
import IconFileQuestion from '~icons/mdi/file-question';
import IconFolder from '~icons/mdi/folder';
import IconFolderOpen from '~icons/mdi/folder-open';
import IconViewListOutline from '~icons/mdi/view-list-outline';
import { type FolderRecord } from '@/classes/saveData/saveDataRecord';
import { resolveFileColor } from '@/lib/fileColors';
import {
  buildFolderBreadcrumbs,
  filterMovableSelection,
  type ExplorerScope,
  type FolderItemCounts,
} from '@/lib/savedDeckExplorerHelper';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';

export interface ExplorerDragPayload {
  folderIds: string[];
  deckIds: string[];
}

interface Props {
  scope: ExplorerScope;
  currentFolderId: string | null;
  folderCounts: ReadonlyMap<string, FolderItemCounts>;
  dragPayload?: ExplorerDragPayload | null;
}

const props = withDefaults(defineProps<Props>(), {
  dragPayload: null,
});

const emit = defineEmits<{
  'select-scope': [scope: ExplorerScope, folderId?: string | null];
  'drop-to-folder': [destFolderId: string, payload: ExplorerDragPayload];
}>();

const { t } = useI18n();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();

const expandedIds = ref<string[]>(saveDataStore.openFolderIds.slice());
const dropHoverFolderId = ref<string | null>(null);

watch(
  () => props.dragPayload,
  (val) => {
    if (!val) dropHoverFolderId.value = null;
  },
);

watch(
  () => props.currentFolderId,
  (folderId) => {
    if (!folderId) return;
    const trail = buildFolderBreadcrumbs(saveDataStore.folders, folderId);
    const next = new Set(expandedIds.value);
    let changed = false;
    // 遷移先の親階層まで自動展開し、現在フォルダーが左ナビ上で常に見えるようにする
    for (let i = 0; i < trail.length - 1; i += 1) {
      if (!next.has(trail[i].id)) {
        next.add(trail[i].id);
        changed = true;
      }
    }
    if (changed) {
      expandedIds.value = Array.from(next);
    }
  },
  { immediate: true },
);

interface FlatFolderRow {
  folder: FolderRecord;
  depth: number;
  hasChildren: boolean;
  isExpanded: boolean;
}

const flatFolders = computed<FlatFolderRow[]>(() => {
  const expandedSet = new Set(expandedIds.value);
  const rows: FlatFolderRow[] = [];

  const walk = (parentId: string | null, depth: number): void => {
    const children = saveDataStore.getChildFolders(parentId);
    for (let i = 0; i < children.length; i += 1) {
      const folder = children[i];
      const subChildren = saveDataStore.getChildFolders(folder.id);
      const isExpanded = expandedSet.has(folder.id);
      rows.push({
        folder,
        depth,
        hasChildren: subChildren.length > 0,
        isExpanded,
      });
      if (isExpanded && subChildren.length > 0) {
        walk(folder.id, depth + 1);
      }
    }
  };

  walk(null, 0);
  return rows;
});

const totalDeckCount = computed(() => saveDataStore.decks.length);
const unsavedCount = computed(() => saveDataStore.rootUnsavedDecks.length);
const externalCount = computed(() => saveDataStore.externalDecks.length);

function toggleExpand(folderId: string): void {
  if (expandedIds.value.includes(folderId)) {
    expandedIds.value = expandedIds.value.filter((id) => id !== folderId);
  } else {
    expandedIds.value = [...expandedIds.value, folderId];
  }
}

function getFolderDisplayName(folder: FolderRecord): string {
  return folder.name === '保存されたデータ' ? t('SaveData.保存されたデータ') : folder.name;
}

function getFolderColor(folder: FolderRecord): string {
  return resolveFileColor(folder.color, settingStore.setting.themeMode, 'folder');
}

function canDropToFolder(destFolderId: string, payload: ExplorerDragPayload | null): boolean {
  if (!payload) return false;
  if (payload.folderIds.length === 0 && payload.deckIds.length === 0) return false;
  const movable = filterMovableSelection(
    saveDataStore.folders,
    saveDataStore.decks,
    payload.folderIds,
    payload.deckIds,
    destFolderId,
  );
  return movable.folderIds.length > 0 || movable.deckIds.length > 0;
}

function readDragPayload(event: DragEvent): ExplorerDragPayload | null {
  if (props.dragPayload) return props.dragPayload;
  if (!event.dataTransfer) return null;
  try {
    const raw = event.dataTransfer.getData('application/x-kc-explorer');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExplorerDragPayload;
    if (Array.isArray(parsed.folderIds) && Array.isArray(parsed.deckIds)) return parsed;
  } catch {
    return null;
  }
  return null;
}

function handleDragEnter(folderId: string, event: DragEvent): void {
  if (!canDropToFolder(folderId, props.dragPayload)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dropHoverFolderId.value = folderId;
}

function handleDragOver(folderId: string, event: DragEvent): void {
  if (!canDropToFolder(folderId, props.dragPayload)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dropHoverFolderId.value = folderId;
}

function handleDragLeave(folderId: string, event: DragEvent): void {
  const currentTarget = event.currentTarget as HTMLElement | null;
  const related = event.relatedTarget as Node | null;
  if (currentTarget && related && currentTarget.contains(related)) return;
  if (dropHoverFolderId.value === folderId) {
    dropHoverFolderId.value = null;
  }
}

function handleDrop(folderId: string, event: DragEvent): void {
  event.preventDefault();
  dropHoverFolderId.value = null;
  const payload = readDragPayload(event);
  if (!payload || !canDropToFolder(folderId, payload)) return;
  emit('drop-to-folder', folderId, payload);
}
</script>

<template>
  <nav class="flex h-full flex-col gap-2 text-xs" :aria-label="t('UI.フォルダー一覧')">
    <!-- Virtual views -->
    <div class="flex flex-col gap-0.5">
      <button
        type="button"
        :class="[
          'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors',
          props.scope === 'all'
            ? 'bg-accent-soft font-medium text-text-primary'
            : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
        ]"
        @click="emit('select-scope', 'all', null)"
      >
        <IconViewListOutline class="h-4 w-4 shrink-0 text-accent" />
        <span class="min-w-0 flex-1 truncate">{{ t('UI.すべての編成') }}</span>
        <span class="shrink-0 text-[10px] text-text-muted tabular-nums">{{ totalDeckCount }}</span>
      </button>

      <button
        type="button"
        :class="[
          'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors',
          props.scope === 'unsaved'
            ? 'bg-accent-soft font-medium text-text-primary'
            : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
        ]"
        @click="emit('select-scope', 'unsaved', null)"
      >
        <IconFileQuestion class="h-4 w-4 shrink-0 text-status-warning" />
        <span class="min-w-0 flex-1 truncate">{{ t('UI.未保存データ') }}</span>
        <span class="shrink-0 text-[10px] text-text-muted tabular-nums">{{ unsavedCount }}</span>
      </button>

      <button
        v-if="externalCount > 0 || props.scope === 'external'"
        type="button"
        :class="[
          'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors',
          props.scope === 'external'
            ? 'bg-accent-soft font-medium text-text-primary'
            : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
        ]"
        @click="emit('select-scope', 'external', null)"
      >
        <IconFileImport class="h-4 w-4 shrink-0 text-amber-400" />
        <span class="min-w-0 flex-1 truncate">{{ t('Common.外部データ') }}</span>
        <span class="shrink-0 text-[10px] text-text-muted tabular-nums">{{ externalCount }}</span>
      </button>
    </div>

    <div class="border-t border-border-subtle pt-2">
      <div class="mb-1 px-2 text-[10px] font-semibold tracking-wider text-text-muted uppercase">
        {{ t('UI.フォルダー') }}
      </div>
      <div class="flex flex-col gap-0.5">
        <div
          v-for="row in flatFolders"
          :key="row.folder.id"
          :class="[
            'flex min-h-7 cursor-pointer items-center gap-1 rounded-md pr-2 py-1 transition-colors',
            props.scope === 'folder' && props.currentFolderId === row.folder.id
              ? 'bg-accent-soft font-medium text-text-primary'
              : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
            dropHoverFolderId === row.folder.id ? 'bg-accent/20 ring-1 ring-accent' : '',
          ]"
          :style="{ paddingLeft: `${row.depth * 12 + 4}px` }"
          @click="emit('select-scope', 'folder', row.folder.id)"
          @dragenter="handleDragEnter(row.folder.id, $event)"
          @dragover="handleDragOver(row.folder.id, $event)"
          @dragleave="handleDragLeave(row.folder.id, $event)"
          @drop="handleDrop(row.folder.id, $event)"
        >
          <button
            v-if="row.hasChildren"
            type="button"
            class="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-surface hover:text-text-primary"
            :aria-label="row.isExpanded ? t('Common.閉じる') : t('UI.開く')"
            @click.stop="toggleExpand(row.folder.id)"
          >
            <IconChevronDown v-if="row.isExpanded" class="h-3.5 w-3.5" />
            <IconChevronRight v-else class="h-3.5 w-3.5" />
          </button>
          <span v-else class="inline-block h-4 w-4 shrink-0"></span>

          <IconFolderOpen
            v-if="row.isExpanded"
            class="h-4 w-4 shrink-0"
            :style="{ color: getFolderColor(row.folder) }"
          />
          <IconFolder
            v-else
            class="h-4 w-4 shrink-0"
            :style="{ color: getFolderColor(row.folder) }"
          />

          <span class="min-w-0 flex-1 truncate text-[11.5px]">{{ getFolderDisplayName(row.folder) }}</span>
          <span class="shrink-0 text-[10px] text-text-muted tabular-nums">
            {{ props.folderCounts.get(row.folder.id)?.totalDecks ?? 0 }}
          </span>
        </div>
      </div>
    </div>
  </nav>
</template>
