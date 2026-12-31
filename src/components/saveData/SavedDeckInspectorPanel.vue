<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconContentDuplicate from '~icons/mdi/content-duplicate';
import IconContentSaveOutline from '~icons/mdi/content-save-outline';
import IconDatabaseOutline from '~icons/mdi/database-outline';
import IconFolderMoveOutline from '~icons/mdi/folder-move-outline';
import IconOpenInApp from '~icons/mdi/open-in-app';
import IconShareVariant from '~icons/mdi/share-variant';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import { isDescendantFolder, type DeckRecord, type FolderRecord } from '@/classes/saveData/saveDataRecord';
import FileColorPicker from '@/components/saveData/FileColorPicker.vue';
import type { DeckPreviewSummary } from '@/lib/savedDeckExplorerHelper';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiButton, UiInput, UiSelect, UiSeparator } from '@/components/ui';

interface Props {
  selectedFolderCount: number;
  selectedDeckCount: number;
  inspectedFolder: FolderRecord | undefined;
  inspectedDeck: DeckRecord | undefined;
  previewSummary: DeckPreviewSummary | undefined;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'open-deck': [deckId: string];
  'duplicate-deck': [deckId: string];
  'delete-single': [kind: 'folder' | 'deck', id: string];
  'bulk-move': [];
  'bulk-delete': [];
}>();

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();
const ui = useUiStore();

const draftName = ref('');
const draftRemarks = ref('');
const draftColor = ref('blue lighten-3');

const totalBulkCount = computed(() => props.selectedFolderCount + props.selectedDeckCount);
const isBulkMode = computed(() => totalBulkCount.value > 1);
const isFolderMode = computed(() => !isBulkMode.value && !props.inspectedDeck && !!props.inspectedFolder);
const isDeckMode = computed(() => !isBulkMode.value && !!props.inspectedDeck);

const canShareDeck = computed(() => {
  const deck = props.inspectedDeck;
  if (!deck) return false;
  return Boolean(deck.manager) || airCalcStore.loadedDeckId === deck.id;
});

function resolveFolderDisplayName(folder: FolderRecord): string {
  return folder.name === '保存されたデータ' ? t('SaveData.保存されたデータ') : folder.name;
}

watch(
  () => {
    if (props.inspectedDeck) {
      return {
        key: `deck:${props.inspectedDeck.id}`,
        name: props.inspectedDeck.name,
        remarks: props.inspectedDeck.remarks,
        color: props.inspectedDeck.color || 'blue lighten-3',
      };
    }
    if (props.inspectedFolder) {
      return {
        key: `folder:${props.inspectedFolder.id}`,
        name: props.inspectedFolder.isReadonly
          ? resolveFolderDisplayName(props.inspectedFolder)
          : props.inspectedFolder.name,
        remarks: '',
        color: props.inspectedFolder.color || 'yellow lighten-1',
      };
    }
    return null;
  },
  (next, prev) => {
    if (!next) {
      draftName.value = '';
      draftRemarks.value = '';
      draftColor.value = 'blue lighten-3';
      return;
    }
    const targetChanged = !prev || prev.key !== next.key;
    if (targetChanged || prev.name !== next.name) {
      draftName.value = next.name;
    }
    if (targetChanged || prev.remarks !== next.remarks) {
      draftRemarks.value = next.remarks;
    }
    if (targetChanged || prev.color !== next.color) {
      draftColor.value = next.color;
    }
  },
  { immediate: true },
);

const folderSelectOptions = computed(() => {
  const all = saveDataStore.getFolderOptions();
  if (isFolderMode.value && props.inspectedFolder) {
    return all
      .filter((opt) => !isDescendantFolder(saveDataStore.folders, opt.value, props.inspectedFolder!.id))
      .map((opt) => ({ value: opt.value, label: opt.label.trim() }));
  }
  return all.map((opt) => ({ value: opt.value, label: opt.label.trim() }));
});

const currentParentId = computed({
  get: () => {
    if (props.inspectedDeck) return props.inspectedDeck.folderId ?? '';
    return props.inspectedFolder?.parentId ?? '';
  },
  set: (destId: string) => {
    if (!destId) return;
    if (props.inspectedDeck) {
      void saveDataStore.moveDeck(props.inspectedDeck.id, destId).then((ok) => {
        if (ok) ui.notify(t('Home.更新しました。'), 'success');
      });
    } else if (props.inspectedFolder && !props.inspectedFolder.isReadonly) {
      void saveDataStore.moveFolder(props.inspectedFolder.id, destId).then((ok) => {
        if (ok) ui.notify(t('Home.更新しました。'), 'success');
      });
    }
  },
});

const summaryCounts = computed(() => [
  { labelKey: 'UI.フォルダー', count: saveDataStore.folders.length },
  { labelKey: 'UI.編成', count: saveDataStore.decks.length },
  { labelKey: 'Setting.在籍艦娘データ', count: stockStore.shipStock.length },
  { labelKey: 'Setting.所持装備データ', count: stockStore.itemStock.length },
  { labelKey: 'UI.装備プリセット', count: stockStore.itemPresets.length },
  { labelKey: 'Setting.艦隊URL出力履歴', count: stockStore.outputHistories.length },
  { labelKey: 'UI.任務進捗', count: stockStore.quests.length },
]);

function formatDate(ts?: number): string {
  if (!ts) return '-';
  const lang = locale.value === 'cn' ? 'zh-CN' : locale.value;
  return new Date(ts).toLocaleString(lang);
}

async function handleSaveDetails(): Promise<void> {
  if (props.inspectedDeck) {
    const ok = await saveDataStore.updateDeckMeta(props.inspectedDeck.id, {
      name: draftName.value,
      remarks: draftRemarks.value,
      color: draftColor.value,
    });
    if (ok) ui.notify(t('Home.保存しました。'), 'success');
  } else if (props.inspectedFolder && !props.inspectedFolder.isReadonly) {
    const ok = await saveDataStore.updateFolderMeta(props.inspectedFolder.id, {
      name: draftName.value,
      color: draftColor.value,
    });
    if (ok) ui.notify(t('Home.保存しました。'), 'success');
  }
}

function handleDuplicate(): void {
  if (!props.inspectedDeck) return;
  emit('duplicate-deck', props.inspectedDeck.id);
}

function handleShare(): void {
  if (!props.inspectedDeck || !canShareDeck.value) return;
  saveDataStore.activateDeck(props.inspectedDeck.id);
  ui.shareDialogOpen = true;
}

function handleDelete(): void {
  if (props.inspectedDeck) {
    emit('delete-single', 'deck', props.inspectedDeck.id);
  } else if (props.inspectedFolder && !props.inspectedFolder.isReadonly) {
    emit('delete-single', 'folder', props.inspectedFolder.id);
  }
}
</script>

<template>
  <div class="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-3 text-xs">
    <!-- Bulk selection summary -->
    <template v-if="isBulkMode">
      <div class="flex items-center justify-between">
        <span class="font-semibold text-text-primary">
          {{ t('UI.件数選択中', { count: totalBulkCount }) }}
        </span>
        <UiBadge variant="accent" size="xs">{{ t('UI.一括操作') }}</UiBadge>
      </div>
      <div class="flex flex-col gap-1 text-[11px] text-text-secondary tabular-nums">
        <div class="flex items-center justify-between rounded bg-subtle/60 px-2.5 py-1.5">
          <span>{{ t('UI.フォルダー') }}</span>
          <span class="font-medium text-text-primary">{{ props.selectedFolderCount }}</span>
        </div>
        <div class="flex items-center justify-between rounded bg-subtle/60 px-2.5 py-1.5">
          <span>{{ t('UI.編成') }}</span>
          <span class="font-medium text-text-primary">{{ props.selectedDeckCount }}</span>
        </div>
      </div>
      <div class="flex flex-col gap-1.5">
        <UiButton variant="secondary" size="sm" class="w-full justify-center" @click="emit('bulk-move')">
          <IconFolderMoveOutline class="h-3.5 w-3.5" />
          <span>{{ t('UI.一括移動') }}</span>
        </UiButton>
        <UiButton variant="danger" size="sm" class="w-full justify-center" @click="emit('bulk-delete')">
          <IconTrashCanOutline class="h-3.5 w-3.5" />
          <span>{{ t('Common.削除') }}</span>
        </UiButton>
      </div>
    </template>

    <!-- Single Deck / Folder inspector -->
    <template v-else-if="isDeckMode || isFolderMode">
      <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
        <UiBadge :variant="isFolderMode ? 'warning' : 'accent'" size="xs">
          {{ isFolderMode ? t('UI.フォルダー') : t('UI.編成') }}
        </UiBadge>
        <UiBadge v-if="isDeckMode && props.previewSummary?.areaLabel" variant="neutral" size="xs" class="tabular-nums">
          {{ props.previewSummary.areaLabel }}
        </UiBadge>
        <UiBadge v-if="props.inspectedFolder?.isReadonly" variant="neutral" size="xs">{{ t('UI.読取専用') }}</UiBadge>
      </div>

      <div v-if="isDeckMode && (props.previewSummary?.shipIds.length ?? 0) > 0" class="flex flex-wrap gap-0.5 rounded-md border border-border-subtle bg-elevated/50 p-1.5">
        <img
          v-for="(shipId, idx) in props.previewSummary?.shipIds ?? []"
          :key="`insp-${shipId}-${idx}`"
          :src="assetUrl(`img/ship/banner/${shipId}.png`)"
          alt=""
          draggable="false"
          loading="lazy"
          class="h-[22px] w-[88px] rounded-[2px] object-contain bg-subtle/40"
        />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-[11px] text-text-secondary">
          {{ isFolderMode ? t('SaveData.フォルダー名') : t('SaveData.編成データ名') }}
        </label>
        <UiInput v-model="draftName" :disabled="!!props.inspectedFolder?.isReadonly" maxlength="100" />
      </div>

      <div v-if="!props.inspectedFolder?.isReadonly && folderSelectOptions.length > 0" class="flex flex-col gap-1">
        <label class="text-[11px] text-text-secondary">{{ t('UI.保存先フォルダー') }}</label>
        <UiSelect
          v-model="currentParentId"
          :options="folderSelectOptions"
          :placeholder="t('UI.フォルダーを選択')"
        />
      </div>

      <div v-if="isDeckMode" class="flex flex-col gap-1">
        <label class="text-[11px] text-text-secondary">{{ t('SaveData.補足情報') }}</label>
        <textarea
          v-model="draftRemarks"
          rows="6"
          class="min-h-28 w-full resize-y rounded-md border border-border-subtle bg-elevated px-2.5 py-2 text-xs leading-relaxed text-text-primary placeholder:text-text-muted focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
        ></textarea>
      </div>

      <div v-if="!props.inspectedFolder?.isReadonly" class="flex flex-col gap-1.5">
        <label class="text-[11px] text-text-secondary">{{ t('UI.アイコンカラー') }}</label>
        <FileColorPicker v-model="draftColor" :kind="isFolderMode ? 'folder' : 'deck'" />
      </div>

      <div class="text-[10px] text-text-muted tabular-nums">
        {{ t('Common.最終更新日時') }}: {{ formatDate((props.inspectedDeck ?? props.inspectedFolder)?.editedDate) }}
      </div>

      <div class="flex flex-col gap-1.5">
        <UiButton
          v-if="isDeckMode && props.inspectedDeck"
          variant="primary"
          size="sm"
          class="w-full justify-center"
          @click="emit('open-deck', props.inspectedDeck.id)"
        >
          <IconOpenInApp class="h-3.5 w-3.5" />
          <span>{{ t('UI.計算画面で開く') }}</span>
        </UiButton>

        <div class="flex flex-wrap items-center gap-1.5">
          <UiButton
            variant="secondary"
            size="sm"
            class="flex-1 justify-center"
            :disabled="!!props.inspectedFolder?.isReadonly || !draftName.trim()"
            @click="handleSaveDetails"
          >
            <IconContentSaveOutline class="h-3.5 w-3.5" />
            <span>{{ t('Common.保存') }}</span>
          </UiButton>
          <UiButton v-if="isDeckMode" variant="secondary" size="sm" @click="handleDuplicate">
            <IconContentDuplicate class="h-3.5 w-3.5" />
            <span>{{ t('SaveData.複製して開く') }}</span>
          </UiButton>
          <UiButton
            v-if="isDeckMode"
            variant="secondary"
            size="icon"
            class="h-7 w-7"
            :disabled="!canShareDeck"
            :aria-label="t('Common.共有')"
            @click="handleShare"
          >
            <IconShareVariant class="h-3.5 w-3.5" />
          </UiButton>
          <UiButton
            variant="danger"
            size="icon"
            class="h-7 w-7"
            :disabled="!!props.inspectedFolder?.isReadonly"
            :aria-label="t('Common.削除')"
            @click="handleDelete"
          >
            <IconTrashCanOutline class="h-3.5 w-3.5" />
          </UiButton>
        </div>
      </div>
    </template>

    <!-- Default summary panel -->
    <template v-else>
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 font-semibold text-text-primary">
          <IconDatabaseOutline class="h-4 w-4 text-accent" />
          <span>{{ t('UI.保存データ概要') }}</span>
        </div>
        <UiBadge :variant="settingStore.disabledDatabase ? 'warning' : 'as'" size="xs">
          {{ settingStore.disabledDatabase ? t('UI.保存不可') : t('UI.自動保存中') }}
        </UiBadge>
      </div>

      <div class="grid grid-cols-1 gap-1 text-[11px]">
        <div v-for="row in summaryCounts" :key="row.labelKey" class="flex items-center justify-between rounded bg-subtle/60 px-2.5 py-1.5">
          <span class="text-text-secondary">{{ t(row.labelKey) }}</span>
          <span class="font-medium text-text-primary tabular-nums">{{ row.count }}</span>
        </div>
      </div>

      <UiSeparator />

      <div class="flex flex-col gap-1.5">
        <div class="text-[11px] font-medium text-text-secondary">{{ t('UI.開いている編成タブ') }}</div>
        <div v-if="saveDataStore.activeDecks.length > 0" class="flex flex-wrap gap-1">
          <button
            v-for="tab in saveDataStore.activeDecks"
            :key="tab.id"
            type="button"
            class="max-w-full cursor-pointer truncate rounded border border-border-subtle bg-elevated px-2 py-0.5 text-[11px] text-text-secondary transition-colors hover:border-accent hover:text-text-primary"
            @click="emit('open-deck', tab.id)"
          >
            {{ tab.name }}
          </button>
        </div>
        <p v-else class="text-[11px] text-text-muted">{{ t('UI.開いている編成なし') }}</p>
      </div>

      <UiSeparator />

      <div class="flex justify-end">
        <RouterLink
          to="/settings"
          class="inline-flex h-7 items-center rounded-md border border-border-subtle bg-elevated px-2.5 text-[11px] font-medium text-text-primary hover:bg-subtle"
        >
          {{ t('UI.設定でバックアップ管理') }}
        </RouterLink>
      </div>
    </template>
  </div>
</template>
