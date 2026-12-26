<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconSort from '~icons/mdi/sort';
import type { ItemPickerController } from '@/composables/useItemPicker';
import { UiButton, UiDrawer, UiSwitch } from '@/components/ui';
import ItemPickerSortPanel from './ItemPickerSortPanel.vue';
import ItemPickerStatusFilter from './ItemPickerStatusFilter.vue';

interface Props {
  picker: ItemPickerController;
}

const props = defineProps<Props>();

const { t } = useI18n();
const sortOpen = ref(false);
const filterOpen = ref(false);

const CHIP_CLASS = 'inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-3 text-[11px] transition-colors';

function getChipClass(active: boolean): string {
  return active
    ? 'border-accent/60 bg-accent-soft font-medium text-accent'
    : 'border-border-subtle bg-elevated text-text-secondary';
}
</script>

<template>
  <div class="flex shrink-0 items-center gap-1.5 border-b border-border-subtle bg-surface px-3 py-1.5">
    <span class="mr-auto text-[11px] text-text-muted tabular-nums">
      {{ t('ItemList.x件', { number: props.picker.entries.value.length }) }}
    </span>
    <button type="button" :class="[CHIP_CLASS, getChipClass(Boolean(props.picker.state.sortKey))]" @click="sortOpen = true">
      <IconSort class="h-3.5 w-3.5" />
      <span v-if="props.picker.state.sortKey">
        {{ props.picker.sortKeyLabel.value }} {{ props.picker.state.isDesc ? '↓' : '↑' }}
      </span>
      <span v-else>{{ t('Common.ソート') }}</span>
    </button>
    <button type="button" :class="[CHIP_CLASS, getChipClass(props.picker.activeFilterCount.value > 0)]" @click="filterOpen = true">
      <IconFilterVariant class="h-3.5 w-3.5" />
      <span>{{ t('Common.絞り込み') }}</span>
      <span v-if="props.picker.activeFilterCount.value > 0" class="tabular-nums">{{ props.picker.activeFilterCount.value }}</span>
    </button>

    <UiDrawer v-model:open="sortOpen" side="bottom" :title="t('Common.ソート')">
      <ItemPickerSortPanel
        :sort-key="props.picker.state.sortKey"
        :is-desc="props.picker.state.isDesc"
        @select="(key) => props.picker.selectSortKey(key)"
        @change-order="(isDesc) => props.picker.setSortOrder(isDesc)"
        @reset="props.picker.resetOrdering()"
      />
    </UiDrawer>

    <UiDrawer v-model:open="filterOpen" side="bottom" :title="t('Common.絞り込み')">
      <div class="flex flex-col gap-4">
        <UiSwitch
          v-if="props.picker.hasItemStock.value && !props.picker.state.isEnemyMode"
          :model-value="props.picker.state.isStockOnly"
          :disabled="props.picker.batchList.value.length > 0 || props.picker.isReadonlyStock.value"
          :label="t('ItemList.所持装備反映')"
          @update:model-value="(val) => props.picker.setStockOnly(val)"
        />
        <ItemPickerStatusFilter
          :filter-status="props.picker.state.filterStatus"
          :filter-status-value="props.picker.state.filterStatusValue"
          :can-save="props.picker.canSaveStatusFilter.value"
          @update="({ key, value }) => props.picker.setStatusFilter(key, value)"
          @save="props.picker.saveStatusFilterPreset()"
        />
        <slot name="chips" />
      </div>
      <template #footer>
        <UiButton variant="secondary" class="h-10" @click="props.picker.resetAllFilters()">
          {{ t('Common.リセット') }}
        </UiButton>
        <UiButton variant="primary" class="h-10 flex-1" @click="filterOpen = false">
          {{ t('ItemList.x件を表示', { number: props.picker.entries.value.length }) }}
        </UiButton>
      </template>
    </UiDrawer>
  </div>
</template>
