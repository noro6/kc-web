<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconAlertOutline from '~icons/mdi/alert-outline';
import { useExternalImport } from '@/composables/useExternalImport';
import { useUiStore } from '@/stores/ui';
import { UiButton } from '@/components/ui';

const { t } = useI18n();
const router = useRouter();
const ui = useUiStore();
const externalImport = useExternalImport(router);

async function handleRetry(): Promise<void> {
  if (!ui.deckShareRetryCode) return;
  await externalImport.loadDeckShare(ui.deckShareRetryCode);
}
</script>

<template>
  <div
    v-if="ui.deckShareRetryCode"
    class="fixed bottom-3 left-1/2 z-50 flex w-[min(92vw,24rem)] -translate-x-1/2 flex-col items-center gap-2 rounded-lg border border-status-warning/60 bg-surface px-4 py-3 text-xs shadow-xl"
  >
    <div class="flex items-center gap-1.5 text-text-primary">
      <IconAlertOutline class="h-4 w-4 shrink-0 text-status-warning" />
      <span>{{ t('Home.共有データの読み込みに失敗しました。') }}</span>
    </div>
    <div class="flex items-center gap-2">
      <UiButton
        variant="primary"
        size="xs"
        :disabled="ui.deckShareRetryLoading"
        @click="handleRetry"
      >
        {{ t('Home.再試行') }}
      </UiButton>
      <UiButton
        variant="secondary"
        size="xs"
        :disabled="ui.deckShareRetryLoading"
        @click="externalImport.dismissDeckShareRetry"
      >
        {{ t('Home.無視') }}
      </UiButton>
    </div>
  </div>
</template>
