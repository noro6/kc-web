<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconFolderOutline from '~icons/mdi/folder-outline';
import IconNotePlusOutline from '~icons/mdi/note-plus-outline';
import IconFolderPlusOutline from '~icons/mdi/folder-plus-outline';
import IconContentSaveOutline from '~icons/mdi/content-save-outline';
import IconContentDuplicate from '~icons/mdi/content-duplicate';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconClose from '~icons/mdi/close';
import IconDatabaseOutline from '~icons/mdi/database-outline';
import { isDescendantFolder, type DeckRecord } from '@/classes/saveData/saveDataRecord';
import FileColorPicker from '@/components/saveData/FileColorPicker.vue';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiButton, UiCard, UiDialog, UiInput, UiSelect, UiSeparator, UiSwitch } from '@/components/ui';

const { t, locale } = useI18n();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();
const ui = useUiStore();

const draftName = ref('');
const draftRemarks = ref('');
const draftColor = ref('blue lighten-3');
const newFolderName = ref('');

// タブ閉じ確認ダイアログ
const closeConfirmDeck = ref<DeckRecord | null>(null);
const disableConfirmNext = ref(false);
const closeConfirmOpen = computed({
  get: () => closeConfirmDeck.value !== null,
  set: (val: boolean) => {
    if (!val) {
      closeConfirmDeck.value = null;
      disableConfirmNext.value = false;
    }
  },
});

const currentDeck = computed(() => saveDataStore.selectedDeck ?? saveDataStore.mainDeck);
const currentFolder = computed(() =>
  !saveDataStore.selectedDeck && !saveDataStore.mainDeck ? saveDataStore.selectedFolder : undefined,
);

const isFolderView = computed(() => !currentDeck.value && !!currentFolder.value);

watch(
  [currentDeck, currentFolder],
  ([deck, folder]) => {
    if (deck) {
      draftName.value = deck.name;
      draftRemarks.value = deck.remarks;
      draftColor.value = deck.color || 'blue lighten-3';
    } else if (folder) {
      draftName.value = folder.name;
      draftRemarks.value = '';
      draftColor.value = folder.color || 'yellow lighten-1';
    } else {
      draftName.value = '';
      draftRemarks.value = '';
      draftColor.value = 'blue lighten-3';
    }
  },
  { immediate: true },
);

const folderSelectOptions = computed(() => {
  const all = saveDataStore.getFolderOptions();
  if (currentFolder.value) {
    return all
      .filter((opt) => !isDescendantFolder(saveDataStore.folders, opt.value, currentFolder.value!.id))
      .map((opt) => ({ value: opt.value, label: opt.label.trim() }));
  }
  return all.map((opt) => ({ value: opt.value, label: opt.label.trim() }));
});

const currentParentId = computed({
  get: () => {
    if (currentDeck.value) return currentDeck.value.folderId ?? '';
    return currentFolder.value?.parentId ?? '';
  },
  set: (destId: string) => {
    if (!destId) return;
    if (currentDeck.value) {
      void saveDataStore.moveDeck(currentDeck.value.id, destId).then((ok) => {
        if (ok) ui.notify(t('Home.更新しました。'), 'success');
      });
    } else if (currentFolder.value && !currentFolder.value.isReadonly) {
      void saveDataStore.moveFolder(currentFolder.value.id, destId).then((ok) => {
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

async function handleCreateFile(): Promise<void> {
  await saveDataStore.createNewFile(undefined, undefined, undefined, t('SaveData.新規データ'));
  ui.notify(t('Home.新しい編成を作成しました。'), 'success');
}

async function handleCreateFolder(): Promise<void> {
  const name = newFolderName.value.trim() || t('SaveData.新しいフォルダー');
  await saveDataStore.createNewFolder(name);
  newFolderName.value = '';
  ui.notify(t('Home.新しいフォルダーを作成しました。'), 'success');
}

async function handleSaveDetails(): Promise<void> {
  if (currentDeck.value) {
    const ok = await saveDataStore.updateDeckMeta(currentDeck.value.id, {
      name: draftName.value,
      remarks: draftRemarks.value,
      color: draftColor.value,
    });
    if (ok) ui.notify(t('Home.保存しました。'), 'success');
  } else if (currentFolder.value && !currentFolder.value.isReadonly) {
    const ok = await saveDataStore.updateFolderMeta(currentFolder.value.id, {
      name: draftName.value,
      color: draftColor.value,
    });
    if (ok) ui.notify(t('Home.保存しました。'), 'success');
  }
}

async function handleDuplicate(): Promise<void> {
  if (!currentDeck.value) return;
  const cloned = await saveDataStore.duplicateDeck(currentDeck.value.id);
  if (cloned) ui.notify(t('Home.新しい編成を作成しました。'), 'success');
}

async function handleDelete(): Promise<void> {
  if (currentDeck.value) {
    const ok = await saveDataStore.deleteDeck(currentDeck.value.id);
    if (ok) ui.notify(t('Home.削除が完了しました。'), 'info');
  } else if (currentFolder.value && !currentFolder.value.isReadonly) {
    const ok = await saveDataStore.deleteFolder(currentFolder.value.id);
    if (ok) ui.notify(t('Home.削除が完了しました。'), 'info');
  }
}

function requestCloseTab(deck: DeckRecord): void {
  const needsConfirm = settingStore.setting.confirmCloseTab
    && (saveDataStore.isDeckEdited(deck.id) || deck.isUnsaved);
  if (needsConfirm) {
    disableConfirmNext.value = false;
    closeConfirmDeck.value = deck;
    return;
  }
  void saveDataStore.closeActiveTab(deck.id);
}

async function confirmCloseTab(): Promise<void> {
  const target = closeConfirmDeck.value;
  closeConfirmDeck.value = null;
  if (!target) return;
  if (disableConfirmNext.value && settingStore.setting.confirmCloseTab) {
    disableConfirmNext.value = false;
    await settingStore.patchSetting({ confirmCloseTab: false });
  }
  await saveDataStore.closeActiveTab(target.id);
}
</script>

<template>
  <div class="mx-auto flex max-w-6xl flex-col gap-3 p-3 sm:p-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <IconFolderOutline class="h-5 w-5 text-accent" />
        <div>
          <h1 class="text-base font-semibold text-text-primary">{{ t('UI.保存済み編成一覧') }}</h1>
          <p class="text-xs text-text-secondary">
            {{ t('UI.保存済み編成一覧の説明') }}
          </p>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <UiButton variant="primary" size="sm" @click="handleCreateFile">
          <IconNotePlusOutline class="h-3.5 w-3.5" />
          <span>{{ t('SaveData.新しい編成を作成') }}</span>
        </UiButton>
        <div class="flex items-center gap-1">
          <UiInput
            v-model="newFolderName"
            :placeholder="t('SaveData.フォルダー名')"
            class="w-36"
            @keydown.enter="handleCreateFolder"
          />
          <UiButton variant="secondary" size="sm" @click="handleCreateFolder">
            <IconFolderPlusOutline class="h-3.5 w-3.5" />
            <span>{{ t('Common.作成') }}</span>
          </UiButton>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-3 lg:grid-cols-12">
      <div class="flex flex-col gap-3 lg:col-span-7">
        <UiCard :title="t('UI.開いている編成タブ')">
          <div v-if="saveDataStore.activeDecks.length > 0" class="flex flex-wrap gap-1.5">
            <div
              v-for="tab in saveDataStore.activeDecks"
              :key="tab.id"
              :class="[
                'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors',
                saveDataStore.mainDeckId === tab.id
                  ? 'border-accent bg-accent-soft text-text-primary font-medium'
                  : 'border-border-subtle bg-elevated text-text-secondary hover:border-border-strong',
              ]"
            >
              <button type="button" class="cursor-pointer truncate" @click="saveDataStore.activateDeck(tab.id)">
                {{ tab.name }}
              </button>
              <button
                type="button"
                class="cursor-pointer rounded p-0.5 text-text-muted hover:bg-subtle hover:text-text-primary"
                :aria-label="t('Common.閉じる')"
                @click="requestCloseTab(tab)"
              >
                <IconClose class="h-3 w-3" />
              </button>
            </div>
          </div>
          <p v-else class="text-xs text-text-muted">{{ t('UI.開いている編成なし') }}</p>
        </UiCard>

        <UiCard :title="t('SaveData.情報を変更')">
          <div v-if="currentDeck || currentFolder" class="flex flex-col gap-3">
            <div class="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
              <UiBadge :variant="isFolderView ? 'warning' : 'accent'" size="xs">
                {{ isFolderView ? t('UI.フォルダー') : t('UI.編成') }}
              </UiBadge>
              <UiBadge :variant="settingStore.setting.enabledAutoSave ? 'as' : 'neutral'" size="xs">
                {{ t('UI.自動保存') }}: {{ settingStore.setting.enabledAutoSave ? 'ON' : 'OFF' }}
              </UiBadge>
              <UiBadge v-if="currentFolder?.isReadonly" variant="neutral" size="xs">{{ t('UI.読取専用') }}</UiBadge>
              <span>{{ t('Common.最終更新日時') }}: {{ formatDate((currentDeck ?? currentFolder)?.editedDate) }}</span>
            </div>

            <div class="flex flex-col gap-1">
              <label class="text-xs text-text-secondary">
                {{ isFolderView ? t('SaveData.フォルダー名') : t('SaveData.編成データ名') }}
              </label>
              <UiInput v-model="draftName" :disabled="!!currentFolder?.isReadonly" />
            </div>

            <div v-if="!currentFolder?.isReadonly && folderSelectOptions.length > 0" class="flex flex-col gap-1">
              <label class="text-xs text-text-secondary">{{ t('UI.保存先フォルダー') }}</label>
              <UiSelect
                v-model="currentParentId"
                :options="folderSelectOptions"
                :placeholder="t('UI.フォルダーを選択')"
              />
            </div>

            <div v-if="currentDeck" class="flex flex-col gap-1">
              <label class="text-xs text-text-secondary">{{ t('SaveData.補足情報') }}</label>
              <textarea
                v-model="draftRemarks"
                rows="8"
                class="min-h-36 w-full resize-y rounded-md border border-border-subtle bg-elevated px-2.5 py-2 text-xs leading-relaxed text-text-primary placeholder:text-text-muted focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
              ></textarea>
            </div>

            <div v-if="!currentFolder?.isReadonly" class="flex flex-col gap-1.5">
              <label class="text-xs text-text-secondary">{{ t('UI.アイコンカラー') }}</label>
              <FileColorPicker v-model="draftColor" :kind="isFolderView ? 'folder' : 'deck'" />
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              <UiButton
                variant="primary"
                size="sm"
                :disabled="!!currentFolder?.isReadonly || !draftName.trim()"
                @click="handleSaveDetails"
              >
                <IconContentSaveOutline class="h-3.5 w-3.5" />
                <span>{{ t('Common.保存') }}</span>
              </UiButton>
              <UiButton v-if="currentDeck" variant="secondary" size="sm" @click="handleDuplicate">
                <IconContentDuplicate class="h-3.5 w-3.5" />
                <span>{{ t('SaveData.複製して開く') }}</span>
              </UiButton>
              <UiButton
                variant="danger"
                size="sm"
                class="ml-auto"
                :disabled="!!currentFolder?.isReadonly"
                @click="handleDelete"
              >
                <IconTrashCanOutline class="h-3.5 w-3.5" />
                <span>{{ t('Common.削除') }}</span>
              </UiButton>
            </div>
          </div>
          <p v-else class="text-xs text-text-muted">{{ t('UI.ツリー選択案内') }}</p>
        </UiCard>
      </div>

      <div class="flex flex-col gap-3 lg:col-span-5">
        <UiCard>
          <template #header>
            <div class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <IconDatabaseOutline class="h-4 w-4 text-accent" />
              <span>{{ t('UI.保存データ概要') }}</span>
            </div>
          </template>
          <template #actions>
            <UiBadge :variant="settingStore.disabledDatabase ? 'warning' : 'as'" size="xs">
              {{ settingStore.disabledDatabase ? t('UI.保存不可') : t('UI.自動保存中') }}
            </UiBadge>
          </template>

          <div class="grid grid-cols-1 gap-1 text-xs">
            <div v-for="row in summaryCounts" :key="row.labelKey" class="flex items-center justify-between rounded bg-subtle/60 px-2.5 py-1.5">
              <span class="text-text-secondary">{{ t(row.labelKey) }}</span>
              <span class="font-medium text-text-primary tabular-nums">{{ row.count }}</span>
            </div>
          </div>

          <UiSeparator class="my-2.5" />

          <div class="flex justify-end">
            <RouterLink
              to="/settings"
              class="inline-flex h-7 items-center rounded-md border border-border-subtle bg-elevated px-2.5 text-[11px] font-medium text-text-primary hover:bg-subtle"
            >
              {{ t('UI.設定でバックアップ管理') }}
            </RouterLink>
          </div>
        </UiCard>
      </div>
    </div>

    <UiDialog v-model:open="closeConfirmOpen" :title="t('Common.確認')">
      <div class="flex flex-col gap-2 text-xs leading-relaxed text-text-secondary">
        <p>{{ t('SaveData.未保存の変更内容がありますが、このまま編成タブを閉じますか？') }}</p>
        <div class="mt-1 border-t border-border-subtle pt-2">
          <UiSwitch v-model="disableConfirmNext" :label="t('SaveData.次回以降表示しない')" />
        </div>
      </div>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="closeConfirmOpen = false">{{ t('Common.戻る') }}</UiButton>
        <UiButton variant="danger" size="sm" @click="confirmCloseTab">{{ t('Common.OK') }}</UiButton>
      </template>
    </UiDialog>
  </div>
</template>
