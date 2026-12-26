<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { createDefaultBackupFileName } from '@/classes/saveData/backupHelper';
import { downloadBackupArchive } from '@/lib/backupActions';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog, UiInput } from '@/components/ui';

const { t } = useI18n();
const ui = useUiStore();
const settingStore = useSettingStore();

const backupFileName = ref('');

watch(
  () => ui.backupPromptOpen,
  (isOpen) => {
    if (isOpen) {
      backupFileName.value = createDefaultBackupFileName();
    }
  },
);

function selectOnFocus(event: FocusEvent): void {
  (event.target as HTMLInputElement | null)?.select();
}

async function handleBackupNow(): Promise<void> {
  try {
    const resolved = await downloadBackupArchive({ fileName: backupFileName.value });
    ui.backupPromptOpen = false;
    ui.notify(`${t('UI.バックアップを作成しました')}: ${resolved}`, 'success');
  } catch (error) {
    console.error(error);
    ui.notify(t('UI.バックアップの作成に失敗しました'), 'error');
  }
}

async function handleSkip(): Promise<void> {
  await settingStore.patchSetting({ lastBackupPromptAt: Date.now() });
  ui.backupPromptOpen = false;
}
</script>

<template>
  <UiDialog
    v-model:open="ui.backupPromptOpen"
    :title="t('Home.そろそろバックアップしませんか？')"
    class="w-[min(94vw,34rem)]"
  >
    <div class="flex flex-col gap-2 text-xs leading-relaxed text-text-secondary">
      <p>{{ t('Home.前回の編成データのバックアップからわりと時間が経っています。') }}</p>
      <p>{{ t('Home.なんらかの影響で編成データが消えた時のために、バックアップファイルを作成することをオススメします。') }}</p>
      <p class="text-[11px] text-text-muted">
        ※ {{ t('Home.この通知は、最後のバックアップからだいたい1ヵ月くらいに1度表示されます。今回はスキップした場合も、再度1か月後くらいに通知されます。') }}
      </p>
      <div class="mt-2 flex flex-col gap-1">
        <label class="text-[11px] font-medium text-text-secondary">{{ t('Home.バックアップファイル名') }}</label>
        <UiInput
          v-model="backupFileName"
          @focus="selectOnFocus"
          @keydown.enter="handleBackupNow"
        />
      </div>
    </div>
    <template #footer>
      <UiButton variant="ghost" size="sm" @click="handleSkip">
        {{ t('Home.今回はスキップ') }}
      </UiButton>
      <UiButton variant="primary" size="sm" @click="handleBackupNow">
        {{ t('Home.今すぐバックアップ') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
