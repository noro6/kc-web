<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronUp from '~icons/mdi/chevron-up';
import IconClose from '~icons/mdi/close';
import { ITEM_PICKER_HEADER_ITEMS } from '@/composables/itemPickerFilter';
import { UiInput, UiSelect } from '@/components/ui';

interface Props {
  filterStatus: string;
  filterStatusValue: number;
  canSave: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  update: [payload: { key: string; value: number }];
  save: [];
}>();

const { t } = useI18n();

const MAX_VALUE = 30;

const statusOptions = computed(() => {
  const seen = new Set<string>();
  return ITEM_PICKER_HEADER_ITEMS
    .map((item) => ({ value: item.key, label: t(`Common.${item.text}`) }))
    .filter(({ label }) => {
      if (seen.has(label)) return false;
      seen.add(label);
      return true;
    });
});

const valueInput = computed({
  get: () => String(props.filterStatusValue),
  set: (raw: string) => updateValue(Math.floor(Number(raw) || 0)),
});

function updateValue(value: number): void {
  emit('update', { key: props.filterStatus, value: Math.max(0, Math.min(MAX_VALUE, value)) });
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-1.5">
    <div
      class="flex h-8 items-center gap-1 rounded-full border px-2 transition-colors max-sm:h-10 max-sm:flex-1"
      :class="props.filterStatusValue > 0 ? 'border-accent/60 bg-accent-soft/70' : 'border-border-subtle bg-elevated'"
    >
      <div class="w-24 max-sm:flex-1">
        <UiSelect
          :model-value="props.filterStatus"
          :options="statusOptions"
          class="h-6 border-0 bg-transparent px-1 text-[11px] shadow-none max-sm:h-8 max-sm:text-xs"
          @update:model-value="(key) => emit('update', { key, value: props.filterStatusValue })"
        />
      </div>
      <UiInput
        v-model="valueInput"
        type="number"
        :min="0"
        :max="MAX_VALUE"
        class="h-6 w-11 border-0 bg-transparent px-1 text-right text-[11px] tabular-nums shadow-none max-sm:h-8 max-sm:text-xs"
      />
      <div class="flex flex-col max-sm:flex-row-reverse max-sm:gap-1">
        <button
          type="button"
          class="inline-flex h-3 w-3.5 cursor-pointer items-center justify-center rounded-xs text-text-secondary hover:bg-subtle disabled:opacity-30 max-sm:h-8 max-sm:w-8"
          aria-label="+1"
          :disabled="props.filterStatusValue >= MAX_VALUE"
          @click="updateValue(props.filterStatusValue + 1)"
        >
          <IconChevronUp class="h-3 w-3 max-sm:h-4 max-sm:w-4" />
        </button>
        <button
          type="button"
          class="inline-flex h-3 w-3.5 cursor-pointer items-center justify-center rounded-xs text-text-secondary hover:bg-subtle disabled:opacity-30 max-sm:h-8 max-sm:w-8"
          aria-label="-1"
          :disabled="props.filterStatusValue <= 0"
          @click="updateValue(props.filterStatusValue - 1)"
        >
          <IconChevronDown class="h-3 w-3 max-sm:h-4 max-sm:w-4" />
        </button>
      </div>
      <span class="whitespace-nowrap text-[10px] text-text-muted">
        {{ props.filterStatus === 'cost' ? t('ItemList.以下') : t('ItemList.以上') }}
      </span>
      <button
        v-if="props.filterStatusValue > 0"
        type="button"
        class="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-accent hover:bg-subtle max-sm:h-8 max-sm:w-8"
        :aria-label="t('Common.リセット')"
        @click="updateValue(0)"
      >
        <IconClose class="h-3 w-3" />
      </button>
    </div>

    <button
      v-if="props.canSave"
      type="button"
      class="h-8 cursor-pointer rounded-full border border-dashed border-accent/60 px-2.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent-soft"
      @click="emit('save')"
    >
      {{ t('ItemList.この条件を保存') }}
    </button>
  </div>
</template>
