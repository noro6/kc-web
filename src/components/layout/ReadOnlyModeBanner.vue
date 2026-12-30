<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconEyeOutline from '~icons/mdi/eye-outline';
import { UiButton } from '@/components/ui';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';

const { t } = useI18n();
const stockStore = useStockStore();
const uiStore = useUiStore();

function exitReadOnlyMode(): void {
  stockStore.resetTempStock();
  uiStore.notify(t('Home.閲覧モードを終了しました。'), 'info');
}
</script>

<template>
  <div v-if="stockStore.existsTempStock" class="mx-auto w-full max-w-[1600px] px-3 pt-2.5 sm:px-5">
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-info/40 bg-status-info-soft/50 px-3 py-2 text-xs text-text-primary">
      <div class="flex items-center gap-2">
        <IconEyeOutline class="h-4 w-4 shrink-0 text-status-info" />
        <span>
          {{ t('UI.閲覧専用モード案内') }}
          <span v-if="stockStore.tempDate" class="ml-1 text-text-secondary tabular-nums">
            ({{ stockStore.tempDate }})
          </span>
        </span>
      </div>
      <UiButton variant="outline" size="xs" @click="exitReadOnlyMode">
        {{ t('UI.自分のデータに戻る') }}
      </UiButton>
    </div>
  </div>
</template>
