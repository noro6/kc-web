<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog } from '@/components/ui';

const { t } = useI18n();
const ui = useUiStore();
</script>

<template>
  <UiDialog
    v-model:open="ui.disabledDbDialogOpen"
    :title="t('Home.本ブラウザではデータ保存機能が利用できません。')"
  >
    <div class="flex items-start gap-2.5 text-xs leading-relaxed text-text-secondary">
      <IconAlertOutline class="mt-0.5 h-5 w-5 shrink-0 text-status-danger" />
      <div class="flex flex-col gap-1.5">
        <p>{{ t('Home.お使いのブラウザはIndexedDB非対応のようです。') }}</p>
        <p>{{ t('Home.編成、設定、艦娘/装備を含む全データは本サイトを閉じた時点で削除されます。') }}</p>
        <p>{{ t('Home.別のブラウザのご利用をお勧めします。') }}</p>
      </div>
    </div>
    <template #footer>
      <UiButton variant="secondary" size="sm" @click="ui.disabledDbDialogOpen = false">
        {{ t('Common.OK') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
