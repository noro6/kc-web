<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconContentDuplicate from '~icons/mdi/content-duplicate';
import IconFile from '~icons/mdi/file';
import IconFileImport from '~icons/mdi/file-import';
import IconFileQuestion from '~icons/mdi/file-question';
import IconFolder from '~icons/mdi/folder';
import IconFolderMoveOutline from '~icons/mdi/folder-move-outline';
import IconFolderPlusOutline from '~icons/mdi/folder-plus-outline';
import IconNotePlusOutline from '~icons/mdi/note-plus-outline';
import IconOpenInApp from '~icons/mdi/open-in-app';
import IconPaletteOutline from '~icons/mdi/palette-outline';
import IconSortAlphabeticalAscending from '~icons/mdi/sort-alphabetical-ascending';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import { type DeckRecord, type FolderRecord } from '@/classes/saveData/saveDataRecord';
import FileColorPicker from '@/components/saveData/FileColorPicker.vue';
import type { ExplorerDragPayload } from '@/components/saveData/SavedDeckFolderNav.vue';
import { resolveFileColor } from '@/lib/fileColors';
import {
  filterMovableSelection,
  type DeckPreviewSummary,
  type ExplorerScope,
  type ExplorerViewMode,
  type FolderItemCounts,
} from '@/lib/savedDeckExplorerHelper';
import { assetUrl } from '@/lib/utils';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiButton, UiPopover, UiTooltip } from '@/components/ui';

interface Props {
  scope: ExplorerScope;
  breadcrumbs: FolderRecord[];
  folders: FolderRecord[];
  decks: DeckRecord[];
  folderCounts: ReadonlyMap<string, FolderItemCounts>;
  summaryMap: ReadonlyMap<string, DeckPreviewSummary>;
  viewMode: ExplorerViewMode;
  selectedFolderIds: string[];
  selectedDeckIds: string[];
  activeInspectKey: string | null;
  searchQuery: string;
  searchGlobal: boolean;
  dragPayload: ExplorerDragPayload | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'navigate-folder': [folderId: string];
  'open-deck': [deckId: string];
  'inspect-folder': [folderId: string];
  'inspect-deck': [deckId: string];
  'toggle-folder-check': [folderId: string];
  'toggle-deck-check': [deckId: string];
  'toggle-select-all': [];
  'clear-selection': [];
  'bulk-move': [];
  'bulk-delete': [];
  'bulk-color': [color: string];
  'move-single': [kind: 'folder' | 'deck', id: string];
  'delete-single': [kind: 'folder' | 'deck', id: string];
  'duplicate-deck': [deckId: string];
  'sort-current-folder': [];
  'create-deck': [];
  'create-folder': [];
  'drag-start': [payload: ExplorerDragPayload];
  'drag-end': [];
  'drop-to-folder': [destFolderId: string, payload: ExplorerDragPayload];
}>();

const { t, locale } = useI18n();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();

const colorPopoverOpen = ref(false);
const bulkColorDraft = ref('blue lighten-3');
const dropHoverFolderId = ref<string | null>(null);

watch(
  () => props.dragPayload,
  (val) => {
    if (!val) dropHoverFolderId.value = null;
  },
);

const selectedFolderSet = computed(() => new Set(props.selectedFolderIds));
const selectedDeckSet = computed(() => new Set(props.selectedDeckIds));
const selectedCount = computed(() => props.selectedFolderIds.length + props.selectedDeckIds.length);
const selectableFolders = computed(() => props.folders.filter((f) => !f.isReadonly));
const totalSelectableCount = computed(() => selectableFolders.value.length + props.decks.length);
const allSelected = computed(() => {
  if (totalSelectableCount.value === 0) return false;
  return (
    selectableFolders.value.every((f) => selectedFolderSet.value.has(f.id))
    && props.decks.every((d) => selectedDeckSet.value.has(d.id))
  );
});

const showFolderPath = computed(() => props.scope !== 'folder' || (props.searchGlobal && props.searchQuery.trim().length > 0));

const scopeTitle = computed(() => {
  if (props.scope === 'all') return t('UI.すべての編成');
  if (props.scope === 'unsaved') return t('UI.未保存データ');
  if (props.scope === 'external') return t('Common.外部データ');
  if (props.breadcrumbs.length > 0) {
    const last = props.breadcrumbs[props.breadcrumbs.length - 1];
    return getFolderDisplayName(last);
  }
  return t('UI.フォルダー');
});

function getFolderDisplayName(folder: FolderRecord): string {
  return folder.name === '保存されたデータ' ? t('SaveData.保存されたデータ') : folder.name;
}

function getFolderColor(folder: FolderRecord): string {
  return resolveFileColor(folder.color, settingStore.setting.themeMode, 'folder');
}

function getDeckColor(deck: DeckRecord): string {
  return resolveFileColor(deck.color, settingStore.setting.themeMode, 'deck');
}

function formatDate(ts?: number): string {
  if (!ts) return '-';
  const lang = locale.value === 'cn' ? 'zh-CN' : locale.value;
  return new Date(ts).toLocaleString(lang, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateShort(ts?: number): string {
  if (!ts) return '-';
  const lang = locale.value === 'cn' ? 'zh-CN' : locale.value;
  return new Date(ts).toLocaleDateString(lang, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function buildDragPayload(kind: 'folder' | 'deck', id: string): ExplorerDragPayload {
  const isAlreadySelected = kind === 'folder' ? selectedFolderSet.value.has(id) : selectedDeckSet.value.has(id);
  if (isAlreadySelected && selectedCount.value > 0) {
    return {
      folderIds: props.selectedFolderIds.slice(),
      deckIds: props.selectedDeckIds.slice(),
    };
  }
  return kind === 'folder' ? { folderIds: [id], deckIds: [] } : { folderIds: [], deckIds: [id] };
}

function handleDragStart(kind: 'folder' | 'deck', id: string, event: DragEvent): void {
  const payload = buildDragPayload(kind, id);
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/x-kc-explorer', JSON.stringify(payload));
  }
  emit('drag-start', payload);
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

function handleDragEnterFolder(folderId: string, event: DragEvent): void {
  if (!canDropToFolder(folderId, props.dragPayload)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dropHoverFolderId.value = folderId;
}

function handleDragOverFolder(folderId: string, event: DragEvent): void {
  if (!canDropToFolder(folderId, props.dragPayload)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dropHoverFolderId.value = folderId;
}

function handleDragLeaveFolder(folderId: string, event: DragEvent): void {
  const currentTarget = event.currentTarget as HTMLElement | null;
  const related = event.relatedTarget as Node | null;
  if (currentTarget && related && currentTarget.contains(related)) return;
  if (dropHoverFolderId.value === folderId) {
    dropHoverFolderId.value = null;
  }
}

function handleDropFolder(folderId: string, event: DragEvent): void {
  event.preventDefault();
  dropHoverFolderId.value = null;
  const payload = readDragPayload(event);
  if (!payload || !canDropToFolder(folderId, payload)) return;
  emit('drop-to-folder', folderId, payload);
}

function applyBulkColor(color: string): void {
  bulkColorDraft.value = color;
  colorPopoverOpen.value = false;
  emit('bulk-color', color);
}

function getPreviewSummary(deckId: string): DeckPreviewSummary | undefined {
  return props.summaryMap.get(deckId);
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-2">
    <!-- Breadcrumbs / scope header -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5">
      <nav v-if="props.scope === 'folder' && props.breadcrumbs.length > 0" class="flex min-w-0 flex-wrap items-center gap-0.5 text-xs">
        <template v-for="(crumb, idx) in props.breadcrumbs" :key="crumb.id">
          <IconChevronRight v-if="idx > 0" class="h-3.5 w-3.5 shrink-0 text-text-muted" />
          <button
            type="button"
            :class="[
              'inline-flex max-w-44 cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 transition-colors',
              idx === props.breadcrumbs.length - 1
                ? 'font-semibold text-text-primary'
                : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
              dropHoverFolderId === crumb.id ? 'bg-accent/20 ring-1 ring-accent' : '',
            ]"
            @click="emit('navigate-folder', crumb.id)"
            @dragenter="handleDragEnterFolder(crumb.id, $event)"
            @dragover="handleDragOverFolder(crumb.id, $event)"
            @dragleave="handleDragLeaveFolder(crumb.id, $event)"
            @drop="handleDropFolder(crumb.id, $event)"
          >
            <IconFolder class="h-3.5 w-3.5 shrink-0" :style="{ color: getFolderColor(crumb) }" />
            <span class="truncate">{{ getFolderDisplayName(crumb) }}</span>
          </button>
        </template>
      </nav>
      <div v-else class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <span>{{ scopeTitle }}</span>
        <UiBadge variant="neutral" size="xs">{{ props.decks.length }}</UiBadge>
      </div>

      <div class="flex shrink-0 items-center gap-1 text-[11px] text-text-muted tabular-nums">
        <span>{{ props.folders.length }} {{ t('UI.フォルダー') }} / {{ props.decks.length }} {{ t('UI.編成') }}</span>
        <UiTooltip v-if="props.scope === 'folder' && props.breadcrumbs.length > 0" :text="t('SaveData.名前順でソート')" side="bottom">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-6 w-6"
            :aria-label="t('SaveData.名前順でソート')"
            @click="emit('sort-current-folder')"
          >
            <IconSortAlphabeticalAscending class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </div>

    <!-- Bulk action bar -->
    <div
      v-if="selectedCount > 0"
      class="flex flex-wrap items-center gap-1.5 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1.5 text-xs"
    >
      <span class="font-medium text-text-primary tabular-nums">
        {{ t('UI.件数選択中', { count: selectedCount }) }}
      </span>
      <UiButton variant="ghost" size="xs" @click="emit('toggle-select-all')">
        {{ allSelected ? t('UI.選択を解除') : t('UI.すべて選択') }}
      </UiButton>

      <div class="ml-auto flex flex-wrap items-center gap-1">
        <UiButton variant="secondary" size="xs" @click="emit('bulk-move')">
          <IconFolderMoveOutline class="h-3.5 w-3.5" />
          <span>{{ t('UI.一括移動') }}</span>
        </UiButton>

        <UiPopover v-model:open="colorPopoverOpen" align="end" class="w-64 p-2.5">
          <template #trigger>
            <button
              type="button"
              class="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-border-subtle bg-elevated px-2 text-[11px] font-medium text-text-primary transition-colors hover:bg-subtle"
            >
              <IconPaletteOutline class="h-3.5 w-3.5 text-text-secondary" />
              <span>{{ t('UI.カラー変更') }}</span>
            </button>
          </template>
          <div class="flex flex-col gap-1.5">
            <div class="text-[11px] font-medium text-text-secondary">{{ t('UI.アイコンカラー') }}</div>
            <FileColorPicker
              :model-value="bulkColorDraft"
              :kind="props.selectedDeckIds.length === 0 && props.selectedFolderIds.length > 0 ? 'folder' : 'deck'"
              @update:model-value="applyBulkColor"
            />
          </div>
        </UiPopover>

        <UiButton variant="danger" size="xs" @click="emit('bulk-delete')">
          <IconTrashCanOutline class="h-3.5 w-3.5" />
          <span>{{ t('Common.削除') }}</span>
        </UiButton>
        <UiButton variant="ghost" size="xs" @click="emit('clear-selection')">
          {{ t('Common.キャンセル') }}
        </UiButton>
      </div>
    </div>

    <!-- Empty state -->
    <div
      v-if="props.folders.length === 0 && props.decks.length === 0"
      class="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface/60 px-4 py-12 text-center"
    >
      <p class="text-xs text-text-muted">
        {{ props.searchQuery.trim() ? t('UI.条件に一致する編成がありません') : t('UI.このフォルダーは空です') }}
      </p>
      <div v-if="!props.searchQuery.trim() && props.scope === 'folder'" class="flex flex-wrap items-center justify-center gap-2">
        <UiButton variant="primary" size="sm" @click="emit('create-deck')">
          <IconNotePlusOutline class="h-3.5 w-3.5" />
          <span>{{ t('SaveData.新しい編成を作成') }}</span>
        </UiButton>
        <UiButton variant="secondary" size="sm" @click="emit('create-folder')">
          <IconFolderPlusOutline class="h-3.5 w-3.5" />
          <span>{{ t('SaveData.新しいフォルダーを作成') }}</span>
        </UiButton>
      </div>
    </div>

    <!-- List view -->
    <div
      v-else-if="props.viewMode === 'list'"
      class="overflow-x-auto rounded-lg border border-border-subtle bg-surface"
    >
      <table class="w-full border-collapse text-xs">
        <thead class="border-b border-border-subtle bg-subtle/60 text-[11px] text-text-secondary">
          <tr>
            <th class="w-8 px-2 py-1.5 text-center">
              <input
                type="checkbox"
                class="accent-accent"
                :checked="allSelected"
                :disabled="totalSelectableCount === 0"
                :aria-label="t('UI.すべて選択')"
                @change="emit('toggle-select-all')"
              />
            </th>
            <th class="px-2 py-1.5 text-left font-medium">{{ t('UI.名前') }}</th>
            <th class="hidden px-2 py-1.5 text-left font-medium sm:table-cell">{{ t('UI.プレビュー') }}</th>
            <th class="hidden w-36 px-2 py-1.5 text-right font-medium md:table-cell">{{ t('Common.最終更新日時') }}</th>
            <th class="w-28 px-2 py-1.5 text-right font-medium">{{ t('UI.操作') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle/70">
          <!-- Folders -->
          <tr
            v-for="folder in props.folders"
            :key="`f-${folder.id}`"
            :draggable="!folder.isReadonly"
            :class="[
              'group cursor-pointer transition-colors hover:bg-row-hover',
              props.activeInspectKey === `folder:${folder.id}` ? 'bg-accent-soft' : '',
              dropHoverFolderId === folder.id ? 'bg-accent/20 ring-1 ring-inset ring-accent' : '',
            ]"
            @click="emit('inspect-folder', folder.id)"
            @dblclick="emit('navigate-folder', folder.id)"
            @dragstart="handleDragStart('folder', folder.id, $event)"
            @dragend="emit('drag-end')"
            @dragenter="handleDragEnterFolder(folder.id, $event)"
            @dragover="handleDragOverFolder(folder.id, $event)"
            @dragleave="handleDragLeaveFolder(folder.id, $event)"
            @drop="handleDropFolder(folder.id, $event)"
          >
            <td class="px-2 py-1.5 text-center" @click.stop>
              <input
                type="checkbox"
                class="accent-accent disabled:opacity-30"
                :checked="selectedFolderSet.has(folder.id)"
                :disabled="folder.isReadonly"
                :aria-label="getFolderDisplayName(folder)"
                @change="emit('toggle-folder-check', folder.id)"
              />
            </td>
            <td class="min-w-0 px-2 py-1.5">
              <div class="flex min-w-0 items-center gap-2">
                <IconFolder class="h-4 w-4 shrink-0" :style="{ color: getFolderColor(folder) }" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="truncate font-medium text-text-primary">{{ getFolderDisplayName(folder) }}</span>
                    <UiBadge v-if="folder.isReadonly" variant="neutral" size="xs" class="shrink-0">{{ t('UI.読取専用') }}</UiBadge>
                  </div>
                  <div v-if="showFolderPath && folder.parentId" class="truncate text-[10px] text-text-muted">
                    {{ saveDataStore.getFolderPathLabel(folder.parentId) }}
                  </div>
                </div>
              </div>
            </td>
            <td class="hidden px-2 py-1.5 text-[11px] text-text-muted tabular-nums sm:table-cell">
              {{ props.folderCounts.get(folder.id)?.totalDecks ?? 0 }} {{ t('UI.編成') }}
            </td>
            <td class="hidden px-2 py-1.5 text-right text-[11px] text-text-muted tabular-nums md:table-cell">
              {{ formatDate(folder.editedDate) }}
            </td>
            <td class="px-2 py-1.5 text-right" @click.stop>
              <div class="inline-flex items-center gap-0.5">
                <UiTooltip :text="t('UI.開く')" side="top">
                  <UiButton variant="ghost" size="icon" class="h-6 w-6" :aria-label="t('UI.開く')" @click="emit('navigate-folder', folder.id)">
                    <IconChevronRight class="h-3.5 w-3.5" />
                  </UiButton>
                </UiTooltip>
                <UiTooltip v-if="!folder.isReadonly" :text="t('UI.フォルダー移動')" side="top">
                  <UiButton variant="ghost" size="icon" class="h-6 w-6" :aria-label="t('UI.フォルダー移動')" @click="emit('move-single', 'folder', folder.id)">
                    <IconFolderMoveOutline class="h-3.5 w-3.5" />
                  </UiButton>
                </UiTooltip>
                <UiTooltip v-if="!folder.isReadonly" :text="t('Common.削除')" side="top">
                  <UiButton variant="ghost" size="icon" class="h-6 w-6 text-status-danger" :aria-label="t('Common.削除')" @click="emit('delete-single', 'folder', folder.id)">
                    <IconTrashCanOutline class="h-3.5 w-3.5" />
                  </UiButton>
                </UiTooltip>
              </div>
            </td>
          </tr>

          <!-- Decks -->
          <tr
            v-for="deck in props.decks"
            :key="`d-${deck.id}`"
            draggable="true"
            :class="[
              'group cursor-pointer transition-colors hover:bg-row-hover',
              props.activeInspectKey === `deck:${deck.id}` ? 'bg-accent-soft' : '',
            ]"
            @click="emit('inspect-deck', deck.id)"
            @dblclick="emit('open-deck', deck.id)"
            @dragstart="handleDragStart('deck', deck.id, $event)"
            @dragend="emit('drag-end')"
          >
            <td class="px-2 py-1.5 text-center" @click.stop>
              <input
                type="checkbox"
                class="accent-accent"
                :checked="selectedDeckSet.has(deck.id)"
                :aria-label="deck.name"
                @change="emit('toggle-deck-check', deck.id)"
              />
            </td>
            <td class="min-w-0 max-w-xs px-2 py-1.5">
              <div class="flex min-w-0 items-center gap-2">
                <IconFileImport v-if="deck.isExternal && deck.isUnsaved" class="h-4 w-4 shrink-0 text-amber-400" />
                <IconFileQuestion v-else-if="deck.isUnsaved" class="h-4 w-4 shrink-0 text-status-warning" />
                <IconFile v-else class="h-4 w-4 shrink-0" :style="{ color: getDeckColor(deck) }" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="truncate font-medium text-text-primary">{{ deck.name }}</span>
                    <UiBadge v-if="getPreviewSummary(deck.id)?.areaLabel" variant="accent" size="xs" class="shrink-0 tabular-nums">
                      {{ getPreviewSummary(deck.id)?.areaLabel }}
                    </UiBadge>
                    <UiBadge v-if="deck.isUnsaved" variant="warning" size="xs" class="shrink-0">{{ t('UI.未保存') }}</UiBadge>
                  </div>
                  <div v-if="showFolderPath && deck.folderId" class="truncate text-[10px] text-text-muted">
                    {{ saveDataStore.getFolderPathLabel(deck.folderId) }}
                  </div>
                </div>
              </div>
            </td>
            <td class="hidden px-2 py-1.5 sm:table-cell">
              <div class="flex flex-wrap items-center gap-0.5">
                <img
                  v-for="(shipId, idx) in (getPreviewSummary(deck.id)?.shipIds ?? []).slice(0, 6)"
                  :key="`${deck.id}-${shipId}-${idx}`"
                  :src="assetUrl(`img/ship/banner/${shipId}.png`)"
                  alt=""
                  draggable="false"
                  loading="lazy"
                  class="h-[22px] w-[88px] rounded-[2px] object-contain bg-subtle/40"
                />
                <span
                  v-if="(getPreviewSummary(deck.id)?.shipCount ?? 0) > 6"
                  class="px-1 text-[10px] text-text-muted tabular-nums"
                >
                  +{{ (getPreviewSummary(deck.id)?.shipCount ?? 0) - 6 }}
                </span>
                <span v-else-if="(getPreviewSummary(deck.id)?.shipCount ?? 0) === 0" class="text-[11px] text-text-muted">-</span>
              </div>
            </td>
            <td class="hidden px-2 py-1.5 text-right text-[11px] text-text-muted tabular-nums md:table-cell">
              {{ formatDate(deck.editedDate) }}
            </td>
            <td class="px-2 py-1.5 text-right" @click.stop>
              <div class="inline-flex items-center gap-0.5">
                <UiTooltip :text="t('UI.計算画面で開く')" side="top">
                  <UiButton variant="ghost" size="icon" class="h-6 w-6 text-accent" :aria-label="t('UI.計算画面で開く')" @click="emit('open-deck', deck.id)">
                    <IconOpenInApp class="h-3.5 w-3.5" />
                  </UiButton>
                </UiTooltip>
                <UiTooltip :text="t('SaveData.複製して開く')" side="top">
                  <UiButton variant="ghost" size="icon" class="h-6 w-6" :aria-label="t('SaveData.複製して開く')" @click="emit('duplicate-deck', deck.id)">
                    <IconContentDuplicate class="h-3.5 w-3.5" />
                  </UiButton>
                </UiTooltip>
                <UiTooltip :text="t('UI.フォルダー移動')" side="top">
                  <UiButton variant="ghost" size="icon" class="h-6 w-6" :aria-label="t('UI.フォルダー移動')" @click="emit('move-single', 'deck', deck.id)">
                    <IconFolderMoveOutline class="h-3.5 w-3.5" />
                  </UiButton>
                </UiTooltip>
                <UiTooltip :text="t('Common.削除')" side="top">
                  <UiButton variant="ghost" size="icon" class="h-6 w-6 text-status-danger" :aria-label="t('Common.削除')" @click="emit('delete-single', 'deck', deck.id)">
                    <IconTrashCanOutline class="h-3.5 w-3.5" />
                  </UiButton>
                </UiTooltip>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Grid view -->
    <div v-else class="flex flex-col gap-3">
      <section v-if="props.folders.length > 0" class="flex flex-col gap-1.5">
        <div class="text-[11px] font-medium text-text-secondary">{{ t('UI.フォルダー') }}</div>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          <div
            v-for="folder in props.folders"
            :key="`gf-${folder.id}`"
            :draggable="!folder.isReadonly"
            :class="[
              'flex cursor-pointer items-center gap-2 rounded-lg border bg-surface px-2.5 py-2 transition-colors hover:border-border-strong',
              props.activeInspectKey === `folder:${folder.id}` ? 'border-accent bg-accent-soft' : 'border-border-subtle',
              dropHoverFolderId === folder.id ? 'bg-accent/20 ring-1 ring-accent' : '',
            ]"
            @click="emit('inspect-folder', folder.id)"
            @dblclick="emit('navigate-folder', folder.id)"
            @dragstart="handleDragStart('folder', folder.id, $event)"
            @dragend="emit('drag-end')"
            @dragenter="handleDragEnterFolder(folder.id, $event)"
            @dragover="handleDragOverFolder(folder.id, $event)"
            @dragleave="handleDragLeaveFolder(folder.id, $event)"
            @drop="handleDropFolder(folder.id, $event)"
          >
            <input
              type="checkbox"
              class="shrink-0 accent-accent disabled:opacity-30"
              :checked="selectedFolderSet.has(folder.id)"
              :disabled="folder.isReadonly"
              :aria-label="getFolderDisplayName(folder)"
              @click.stop
              @change="emit('toggle-folder-check', folder.id)"
            />
            <IconFolder class="h-5 w-5 shrink-0" :style="{ color: getFolderColor(folder) }" />
            <div class="min-w-0 flex-1">
              <div class="truncate text-xs font-medium text-text-primary">{{ getFolderDisplayName(folder) }}</div>
              <div v-if="showFolderPath && folder.parentId" class="truncate text-[10px] text-text-muted">
                {{ saveDataStore.getFolderPathLabel(folder.parentId) }}
              </div>
              <div class="text-[10px] text-text-muted tabular-nums">
                {{ props.folderCounts.get(folder.id)?.totalDecks ?? 0 }} {{ t('UI.編成') }}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section v-if="props.decks.length > 0" class="flex flex-col gap-1.5">
        <div class="text-[11px] font-medium text-text-secondary">{{ t('UI.編成') }}</div>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          <article
            v-for="deck in props.decks"
            :key="`gd-${deck.id}`"
            draggable="true"
            :class="[
              'flex cursor-pointer flex-col gap-2 rounded-lg border bg-surface p-2.5 transition-colors hover:border-border-strong',
              props.activeInspectKey === `deck:${deck.id}` ? 'border-accent bg-accent-soft' : 'border-border-subtle',
            ]"
            @click="emit('inspect-deck', deck.id)"
            @dblclick="emit('open-deck', deck.id)"
            @dragstart="handleDragStart('deck', deck.id, $event)"
            @dragend="emit('drag-end')"
          >
            <div class="flex items-start gap-2">
              <input
                type="checkbox"
                class="mt-0.5 shrink-0 accent-accent"
                :checked="selectedDeckSet.has(deck.id)"
                :aria-label="deck.name"
                @click.stop
                @change="emit('toggle-deck-check', deck.id)"
              />
              <IconFileImport v-if="deck.isExternal && deck.isUnsaved" class="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <IconFileQuestion v-else-if="deck.isUnsaved" class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
              <IconFile v-else class="mt-0.5 h-4 w-4 shrink-0" :style="{ color: getDeckColor(deck) }" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <h3 class="truncate text-xs font-semibold text-text-primary">{{ deck.name }}</h3>
                  <UiBadge v-if="getPreviewSummary(deck.id)?.areaLabel" variant="accent" size="xs" class="shrink-0 tabular-nums">
                    {{ getPreviewSummary(deck.id)?.areaLabel }}
                  </UiBadge>
                </div>
                <div v-if="showFolderPath && deck.folderId" class="truncate text-[10px] text-text-muted">
                  {{ saveDataStore.getFolderPathLabel(deck.folderId) }}
                </div>
              </div>
            </div>

            <div v-if="(getPreviewSummary(deck.id)?.shipIds.length ?? 0) > 0" class="flex flex-wrap gap-0.5">
              <img
                v-for="(shipId, idx) in (getPreviewSummary(deck.id)?.shipIds ?? []).slice(0, 6)"
                :key="`${deck.id}-g-${shipId}-${idx}`"
                :src="assetUrl(`img/ship/banner/${shipId}.png`)"
                alt=""
                draggable="false"
                loading="lazy"
                class="h-[22px] w-[88px] rounded-[2px] object-contain bg-subtle/40"
              />
            </div>

            <p v-if="deck.remarks" class="line-clamp-2 text-[11px] leading-snug text-text-secondary">
              {{ deck.remarks }}
            </p>

            <div class="mt-auto flex items-center justify-between gap-2 border-t border-border-subtle/70 pt-1.5 text-[10px] text-text-muted">
              <span class="tabular-nums">{{ formatDateShort(deck.editedDate) }}</span>
              <UiButton variant="secondary" size="xs" @click.stop="emit('open-deck', deck.id)">
                <IconOpenInApp class="h-3 w-3" />
                <span>{{ t('UI.開く') }}</span>
              </UiButton>
            </div>
          </article>
        </div>
      </section>
    </div>
  </div>
</template>
