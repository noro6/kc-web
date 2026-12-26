<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import FileColorPicker from '@/components/saveData/FileColorPicker.vue';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog, UiInput, UiSelect } from '@/components/ui';

const { t, locale } = useI18n();
const saveDataStore = useSaveDataStore();
const ui = useUiStore();

const isOpen = computed({
  get: () => ui.renameDialogState !== null,
  set: (val: boolean) => {
    if (!val) ui.renameDialogState = null;
  },
});

const state = computed(() => ui.renameDialogState);
const displayState = ref(ui.renameDialogState);
const displayDeckMeta = ref<{ isUnsaved: boolean; editedDate?: number } | null>(null);

const targetDeck = computed(() => {
  if (!state.value) return undefined;
  return saveDataStore.decks.find((d) => d.id === state.value!.deckId);
});

const editedName = ref('');
const editedRemarks = ref('');
const selectedColor = ref('blue lighten-3');
const selectedFolderId = ref('');

const folderOptions = computed(() =>
  saveDataStore.getFolderOptions().map((opt) => ({
    value: opt.value,
    label: opt.label,
  })),
);

const isEditMode = computed(() => displayState.value?.mode === 'edit');

const dialogTitle = computed(() => {
  if (displayState.value?.mode === 'save-as') return t('Common.別名保存');
  if (displayState.value?.mode === 'edit') return t('SaveData.情報を変更');
  return t('Common.保存');
});

const formattedLastModified = computed(() => {
  const ts = targetDeck.value?.editedDate ?? displayDeckMeta.value?.editedDate;
  if (!ts) return '-';
  const lang = locale.value === 'cn' ? 'zh-CN' : locale.value;
  return new Date(ts).toLocaleString(lang);
});

watch(
  () => ui.renameDialogState,
  (next) => {
    if (!next) return;
    const deck = saveDataStore.decks.find((d) => d.id === next.deckId);
    if (!deck) {
      ui.renameDialogState = null;
      return;
    }
    displayState.value = next;
    displayDeckMeta.value = { isUnsaved: deck.isUnsaved, editedDate: deck.editedDate };
    editedName.value = deck.isUnsaved && deck.name === '外部データ' ? '' : deck.name;
    editedRemarks.value = deck.remarks;
    selectedColor.value = deck.color || 'blue lighten-3';
    selectedFolderId.value = deck.folderId ?? saveDataStore.primarySavedFolder?.id ?? '';
  },
  { immediate: true },
);

function selectOnFocus(event: FocusEvent): void {
  (event.target as HTMLInputElement | null)?.select();
}

async function handleSubmit(): Promise<void> {
  const current = state.value;
  const trimmed = editedName.value.trim();
  if (!current || !trimmed) return;

  if (current.mode === 'edit') {
    const ok = await saveDataStore.updateDeckMeta(current.deckId, {
      name: trimmed,
      remarks: editedRemarks.value.trim(),
      color: selectedColor.value,
    });
    if (ok) {
      ui.notify(t('Home.更新しました。'), 'success');
      ui.renameDialogState = null;
    }
    return;
  }

  const saved = await saveDataStore.saveDeckAs(current.deckId, {
    name: trimmed,
    remarks: editedRemarks.value.trim(),
    color: selectedColor.value,
    folderId: selectedFolderId.value || null,
  });
  if (saved) {
    ui.notify(t('Home.保存しました。'), 'success');
    ui.renameDialogState = null;
  } else {
    ui.notify(t('Home.保存に失敗しました。'), 'error');
  }
}

function handleTextareaKeydown(event: KeyboardEvent): void {
  if (event.ctrlKey && event.code === 'KeyS') {
    event.preventDefault();
    event.stopPropagation();
    void handleSubmit();
  }
}
</script>

<template>
  <UiDialog
    v-model:open="isOpen"
    :title="dialogTitle"
    class="w-[min(94vw,40rem)]"
  >
    <div class="flex flex-col gap-3">
      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs text-text-secondary">
          <label>{{ t('SaveData.編成データ名') }}</label>
          <span class="text-[10px] text-text-muted tabular-nums">{{ editedName.length }} / 100</span>
        </div>
        <UiInput
          v-model="editedName"
          :placeholder="t('SaveData.編成データ名')"
          maxlength="100"
          @focus="selectOnFocus"
          @keydown.enter="handleSubmit"
        />
      </div>

      <div v-if="!isEditMode && folderOptions.length > 0" class="flex flex-col gap-1">
        <label class="text-xs text-text-secondary">{{ t('UI.保存先フォルダー') }}</label>
        <UiSelect
          v-model="selectedFolderId"
          :options="folderOptions"
          :placeholder="t('UI.フォルダーを選択')"
        />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-xs text-text-secondary">{{ t('SaveData.補足情報') }}</label>
        <textarea
          v-model="editedRemarks"
          rows="8"
          class="min-h-36 w-full resize-y rounded-md border border-border-subtle bg-elevated px-2.5 py-2 text-xs leading-relaxed text-text-primary placeholder:text-text-muted focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
          @keydown="handleTextareaKeydown"
        ></textarea>
      </div>

      <div v-if="!(targetDeck?.isUnsaved ?? displayDeckMeta?.isUnsaved) || !isEditMode" class="flex flex-col gap-1.5">
        <label class="text-xs text-text-secondary">{{ t('UI.アイコンカラー') }}</label>
        <FileColorPicker v-model="selectedColor" kind="deck" />
      </div>
    </div>

    <template #footer>
      <div class="flex w-full items-center gap-2">
        <div v-if="isEditMode && (targetDeck || displayDeckMeta)" class="flex items-center gap-1.5 text-[11px] text-text-muted tabular-nums">
          <span>{{ t('Common.最終更新日時') }}</span>
          <span>{{ formattedLastModified }}</span>
        </div>
        <div class="ml-auto flex items-center gap-2">
          <UiButton variant="ghost" size="sm" @click="isOpen = false">{{ t('Common.戻る') }}</UiButton>
          <UiButton variant="primary" size="sm" :disabled="!editedName.trim()" @click="handleSubmit">
            {{ isEditMode ? t('Common.更新') : t('Common.保存') }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiDialog>
</template>
