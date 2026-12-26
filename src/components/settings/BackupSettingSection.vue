<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconDatabaseOutline from '~icons/mdi/database-outline';
import IconDownloadOutline from '~icons/mdi/download-outline';
import IconFolderOpenOutline from '~icons/mdi/folder-open-outline';
import {
  createDefaultBackupFileName,
  parseBackupText,
  type ParsedBackupData,
} from '@/classes/saveData/backupHelper';
import { downloadBackupArchive } from '@/lib/backupActions';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiInput, UiSeparator } from '@/components/ui';
import BackupRestoreDialog from './BackupRestoreDialog.vue';

const { t } = useI18n();
const ui = useUiStore();

const fileName = ref(createDefaultBackupFileName());
const fileInput = ref<HTMLInputElement | null>(null);
const restoreDialogOpen = ref(false);
const parsedBackup = shallowRef<ParsedBackupData | null>(null);

watch(
  () => ui.settingsDrawerOpen,
  (open) => {
    if (open) {
      fileName.value = createDefaultBackupFileName();
    }
  },
);

function selectOnFocus(event: FocusEvent): void {
  (event.target as HTMLInputElement | null)?.select();
}

async function handleCreateBackup(): Promise<void> {
  try {
    const resolved = await downloadBackupArchive({ fileName: fileName.value });
    ui.notify(`${t('UI.バックアップを作成しました')}: ${resolved}`, 'success');
  } catch (error) {
    console.error(error);
    ui.notify(t('UI.バックアップの作成に失敗しました'), 'error');
  }
}

function triggerFilePick(): void {
  fileInput.value?.click();
}

async function handleFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  try {
    const text = await file.text();
    parsedBackup.value = parseBackupText(text);
    restoreDialogOpen.value = true;
  } catch (error) {
    console.error(error);
    parsedBackup.value = null;
    ui.notify(t('Home.読み込み失敗 -バックアップデータが壊れてるか、なんか違うファイルです。'), 'error', 4500);
  }
}
</script>

<template>
  <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
    <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
      <IconDatabaseOutline class="h-4 w-4 text-accent" />
      <span>{{ t('Setting.データ管理') }}</span>
    </header>

    <div class="flex flex-col gap-1.5">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.編成データのバックアップ') }}</div>
      <div class="flex items-center gap-1.5">
        <UiInput
          v-model="fileName"
          :placeholder="t('Setting.バックアップファイル名')"
          class="flex-1"
          @focus="selectOnFocus"
          @keydown.enter="handleCreateBackup"
        />
        <UiButton variant="primary" size="sm" @click="handleCreateBackup">
          <IconDownloadOutline class="h-3.5 w-3.5" />
          <span>{{ t('Common.作成') }}</span>
        </UiButton>
      </div>
      <p class="text-[10px] text-text-muted">
        {{ t('Setting.保存した編成データのバックアップファイルを作成します') }}
      </p>
    </div>

    <UiSeparator />

    <div class="flex flex-col gap-1.5">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.復元するバックアップファイルを選択') }}</div>
      <input
        ref="fileInput"
        type="file"
        class="hidden"
        @change="handleFileChange"
      />
      <UiButton variant="secondary" size="sm" class="self-start" @click="triggerFilePick">
        <IconFolderOpenOutline class="h-3.5 w-3.5" />
        <span>{{ t('UI.バックアップファイルを選択して復元') }}</span>
      </UiButton>
      <p class="text-[10px] text-text-muted">
        {{ t('UI.バックアップ復元の補足') }}
      </p>
    </div>

    <BackupRestoreDialog
      v-model:open="restoreDialogOpen"
      :backup-data="parsedBackup"
      @restored="parsedBackup = null"
    />
  </section>
</template>
