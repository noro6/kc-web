<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import IconViewComfy from '~icons/mdi/view-comfy';
import IconViewHeadline from '~icons/mdi/view-headline';
import { UiButton, UiInput, UiSwitch } from '@/components/ui';
import ItemPickerStatusFilter from './ItemPickerStatusFilter.vue';

interface Props {
  keyword: string;
  filterStatus: string;
  filterStatusValue: number;
  canSaveStatusFilter: boolean;
  isStockOnly: boolean;
  hasItemStock: boolean;
  isReadonlyStock: boolean;
  isEnemyMode: boolean;
  isBatchActive: boolean;
  multiLine: boolean;
  isMobile: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:keyword': [value: string];
  'update:statusFilter': [payload: { key: string; value: number }];
  savePreset: [];
  'update:isStockOnly': [value: boolean];
  'update:multiLine': [value: boolean];
  close: [];
}>();

const { t } = useI18n();
</script>

<template>
  <div class="flex flex-wrap items-center gap-2 border-b border-border-subtle bg-surface px-3 py-2">
    <!-- Search -->
    <div class="relative min-w-[140px] flex-1 sm:max-w-[200px] sm:flex-none">
      <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
      <UiInput
        :model-value="props.keyword"
        :placeholder="t('ItemList.図鑑id 名称検索')"
        class="h-8 pl-7 pr-7 text-xs"
        @update:model-value="(val) => emit('update:keyword', String(val))"
      />
      <button
        v-if="props.keyword"
        type="button"
        class="absolute right-1.5 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
        :aria-label="t('Common.リセット')"
        @click="emit('update:keyword', '')"
      >
        <IconClose class="h-3.5 w-3.5" />
      </button>
    </div>

    <ItemPickerStatusFilter
      v-if="!props.isMobile"
      :filter-status="props.filterStatus"
      :filter-status-value="props.filterStatusValue"
      :can-save="props.canSaveStatusFilter"
      @update="(payload) => emit('update:statusFilter', payload)"
      @save="emit('savePreset')"
    />

    <!-- Right tools -->
    <div class="ml-auto flex items-center gap-2">
      <UiSwitch
        v-if="!props.isMobile && props.hasItemStock && !props.isEnemyMode"
        :model-value="props.isStockOnly"
        :disabled="props.isBatchActive || props.isReadonlyStock"
        :label="t('ItemList.所持装備反映')"
        @update:model-value="(val) => emit('update:isStockOnly', val)"
      />

      <div
        v-if="!props.isMobile"
        class="inline-flex h-8 items-center rounded-md border border-border-subtle bg-subtle p-0.5"
      >
        <button
          type="button"
          class="inline-flex h-6.5 w-7 cursor-pointer items-center justify-center rounded transition-colors"
          :class="!props.multiLine ? 'bg-surface text-accent shadow-xs' : 'text-text-muted hover:text-text-primary'"
          @click="emit('update:multiLine', false)"
        >
          <IconViewHeadline class="h-4 w-4" />
        </button>
        <button
          type="button"
          class="inline-flex h-6.5 w-7 cursor-pointer items-center justify-center rounded transition-colors"
          :class="props.multiLine ? 'bg-surface text-accent shadow-xs' : 'text-text-muted hover:text-text-primary'"
          @click="emit('update:multiLine', true)"
        >
          <IconViewComfy class="h-4 w-4" />
        </button>
      </div>

      <UiButton variant="ghost" size="icon" :aria-label="t('Common.閉じる')" @click="emit('close')">
        <IconClose class="h-4 w-4" />
      </UiButton>
    </div>
  </div>
</template>
