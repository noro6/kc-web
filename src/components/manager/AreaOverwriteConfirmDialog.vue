<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { UiButton, UiDialog } from '@/components/ui';

interface Props {
  open: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  overwrite: [];
  'keep-area': [];
}>();

const { t } = useI18n();
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Database.お札')"
    class="w-[min(92vw,38rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="space-y-2 text-xs leading-relaxed text-text-secondary">
      <p>{{ t('Database.札上書き注意') }}</p>
      <p>{{ t('Database.このまま取り込むと') }}</p>
    </div>

    <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
      <UiButton variant="primary" size="sm" @click="emit('overwrite')">
        {{ t('Database.札データを上書きして取り込む') }}
      </UiButton>
      <UiButton variant="outline" size="sm" @click="emit('keep-area')">
        {{ t('Database.札データを上書きせず取り込む') }}
      </UiButton>
    </div>

    <div class="mt-4 flex justify-end border-t border-border-subtle pt-3">
      <UiButton variant="ghost" size="sm" @click="emit('update:open', false)">
        {{ t('Common.戻る') }}
      </UiButton>
    </div>
  </UiDialog>
</template>
