<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import type { ShareWarningCode } from '@/composables/useManagerShare';
import { UiButton, UiDialog } from '@/components/ui';

interface Props {
  open: boolean;
  warnings: ShareWarningCode[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  confirm: [];
  'go-to-step': [step: number];
}>();

const { t } = useI18n();

const warningMessageMap = computed<Record<ShareWarningCode, string>>(() => ({
  ship_empty: t('Database.艦隊未登録共有警告'),
  ship_stale: t('Database.艦隊未更新共有警告'),
  item_empty: t('Database.装備未登録共有警告'),
  item_stale: t('Database.装備未更新共有警告'),
  no_expand: t('Database.補強増設0隻共有警告'),
}));

const hasShipWarning = computed(() =>
  props.warnings.some((code) => code === 'ship_empty' || code === 'ship_stale' || code === 'no_expand'),
);
const hasItemWarning = computed(() =>
  props.warnings.some((code) => code === 'item_empty' || code === 'item_stale'),
);
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Database.共有URL発行前の確認')"
    class="w-[min(92vw,34rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex items-start gap-2.5 rounded-lg border border-status-warning/40 bg-status-warning-soft/60 px-3.5 py-3 text-xs leading-relaxed text-text-primary">
      <IconAlertOutline class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
      <p v-if="props.warnings.length === 1">
        {{ warningMessageMap[props.warnings[0]] }}
      </p>
      <ul v-else class="list-disc space-y-1.5 pl-4">
        <li v-for="code in props.warnings" :key="code">
          {{ warningMessageMap[code] }}
        </li>
      </ul>
    </div>

    <div class="mt-4 flex flex-col flex-wrap gap-2 sm:flex-row sm:justify-center">
      <UiButton v-if="hasShipWarning" variant="primary" size="sm" @click="emit('go-to-step', 3)">
        {{ t('Database.艦隊を反映する') }}
      </UiButton>
      <UiButton v-if="hasItemWarning" variant="primary" size="sm" @click="emit('go-to-step', 5)">
        {{ t('Database.装備を反映する') }}
      </UiButton>
      <UiButton variant="outline" size="sm" @click="emit('confirm')">
        {{ t('Database.このまま共有URLを発行する') }}
      </UiButton>
    </div>

    <div class="mt-4 flex justify-end border-t border-border-subtle pt-3">
      <UiButton variant="ghost" size="sm" @click="emit('update:open', false)">
        {{ t('Common.戻る') }}
      </UiButton>
    </div>
  </UiDialog>
</template>
