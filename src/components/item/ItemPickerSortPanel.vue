<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconArrowDown from '~icons/mdi/arrow-down';
import IconArrowUp from '~icons/mdi/arrow-up';
import { getPickerStatusLabelKey, ITEM_PICKER_HEADER_ITEMS } from '@/composables/itemPickerFilter';
import { UiButton } from '@/components/ui';

interface Props {
  sortKey: string;
  isDesc: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  select: [key: string];
  changeOrder: [isDesc: boolean];
  reset: [];
}>();

const { t } = useI18n();

const SORT_KEYS = ['id', ...ITEM_PICKER_HEADER_ITEMS.map((v) => v.key)];
const ORDERS = [
  { isDesc: true, label: '降順', icon: IconArrowDown },
  { isDesc: false, label: '昇順', icon: IconArrowUp },
];
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div class="grid grid-cols-3 gap-1">
      <button
        v-for="key in SORT_KEYS"
        :key="key"
        type="button"
        class="h-7 cursor-pointer truncate rounded border px-1.5 text-[11px] transition-colors max-sm:h-9 max-sm:text-xs"
        :class="props.sortKey === key
          ? 'border-accent/60 bg-accent-soft font-medium text-accent'
          : 'border-border-subtle bg-surface text-text-secondary hover:text-text-primary'"
        :aria-pressed="props.sortKey === key"
        @click="emit('select', key)"
      >
        {{ t(getPickerStatusLabelKey(key)) }}
      </button>
    </div>

    <div class="flex items-center gap-1 border-t border-border-subtle pt-2.5">
      <button
        v-for="order in ORDERS"
        :key="order.label"
        type="button"
        class="inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 rounded border text-[11px] transition-colors disabled:cursor-default disabled:opacity-40 max-sm:h-9 max-sm:text-xs"
        :class="props.sortKey && props.isDesc === order.isDesc
          ? 'border-accent/60 bg-accent-soft font-medium text-accent'
          : 'border-border-subtle bg-surface text-text-secondary'"
        :disabled="!props.sortKey"
        @click="emit('changeOrder', order.isDesc)"
      >
        <component :is="order.icon" class="h-3 w-3" />
        <span>{{ t(`Common.${order.label}`) }}</span>
      </button>
      <UiButton variant="secondary" size="sm" class="max-sm:h-9" :disabled="!props.sortKey" @click="emit('reset')">
        {{ t('Common.リセット') }}
      </UiButton>
    </div>
  </div>
</template>
