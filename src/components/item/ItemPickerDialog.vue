<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type Airbase from '@/classes/airbase/airbase';
import Const from '@/classes/const';
import type Enemy from '@/classes/enemy/enemy';
import Ship from '@/classes/fleet/ship';
import Item from '@/classes/item/item';
import ItemMaster from '@/classes/item/itemMaster';
import type { ItemStatusFilterPreset } from '@/classes/siteSetting';
import type { ItemPickerEntry, ItemPickerFilterState } from '@/composables/itemPickerFilter';
import { useItemPicker, type EquippedLocationSummary } from '@/composables/useItemPicker';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog } from '@/components/ui';
import ItemBlacklistDialog from './ItemBlacklistDialog.vue';
import ItemCompareDialog from './ItemCompareDialog.vue';
import ItemConfirmEquipDialog from './ItemConfirmEquipDialog.vue';
import ItemPickerDetailPane from './ItemPickerDetailPane.vue';
import ItemPickerFilterBar from './ItemPickerFilterBar.vue';
import ItemPickerFilterChips from './ItemPickerFilterChips.vue';
import ItemPickerList from './ItemPickerList.vue';
import ItemPickerMobileBar from './ItemPickerMobileBar.vue';
import ItemPickerToolbar from './ItemPickerToolbar.vue';

interface Props {
  open: boolean;
  parent: Ship | Airbase | Enemy | null;
  slotIndex: number;
  batchMax?: number;
  usedItems?: Item[];
  catalogMode?: boolean;
  defaultStockOnly?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  batchMax: 0,
  usedItems: undefined,
  catalogMode: false,
  defaultStockOnly: false,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  equip: [item: Item];
  'batch-equip': [items: Item[]];
}>();

const { t } = useI18n();
const ui = useUiStore();
const picker = useItemPicker();

const selectedEntry = shallowRef<ItemPickerEntry | null>(null);
const compareOpen = ref(false);
const compareEntry = shallowRef<ItemPickerEntry | null>(null);
const blacklistOpen = ref(false);
const confirmOpen = ref(false);
const confirmEntry = shallowRef<ItemPickerEntry | null>(null);
const confirmLocations = shallowRef<EquippedLocationSummary>({ fleets: [], airbases: [] });
const detailPaneFits = ref(false);

function updateViewport(): void {
  picker.isMobile.value = window.innerWidth < 640;
  detailPaneFits.value = window.innerWidth >= 1024;
}

onMounted(() => {
  updateViewport();
  window.addEventListener('resize', updateViewport);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport);
});

watch(
  () => props.open,
  (open) => {
    if (!open || !props.parent) return;
    updateViewport();
    selectedEntry.value = null;
    compareOpen.value = false;
    confirmOpen.value = false;
    picker.initialize({
      parent: props.parent,
      slotIndex: props.slotIndex,
      batchMax: props.batchMax,
      usedItems: props.usedItems,
      catalogMode: props.catalogMode,
      defaultStockOnly: props.defaultStockOnly,
    });
  },
  { immediate: true },
);

const showDetailPane = computed(() => !picker.isMobile.value && detailPaneFits.value);
const canCompare = computed(() => picker.isAirbaseMode.value || picker.isShipMode.value);

const dialogWidthClass = computed(() => {
  if (picker.isMobile.value) return 'w-[98vw] h-[94vh] max-w-none';
  if (picker.multiLine.value) return 'w-[min(96vw,84rem)] h-[86vh] max-w-none';
  return 'w-[min(96vw,74rem)] h-[86vh] max-w-none';
});

function handleClose(): void {
  if (picker.isBatchMode.value && picker.batchList.value.length > 0) {
    emit(
      'batch-equip',
      picker.batchList.value.map((e) => new Item({ item: e.item, remodel: e.remodel })),
    );
  }
  emit('update:open', false);
}

function finalizeEquip(entry: ItemPickerEntry): void {
  compareOpen.value = false;
  confirmOpen.value = false;
  emit('equip', new Item({ item: entry.item, remodel: entry.remodel }));
  emit('update:open', false);
}

function handleSelectEntry(entry: ItemPickerEntry, event: MouseEvent): void {
  if (event.ctrlKey && !entry.item.data.isEnemyItem) {
    window.open(ItemMaster.getWikiURL(entry.item.data), '_blank', 'noopener,noreferrer');
    return;
  }

  if (picker.isBatchMode.value) {
    picker.toggleBatchItem(entry);
    return;
  }

  if (props.catalogMode) {
    finalizeEquip(entry);
    return;
  }

  if (picker.setting.value.showItemCompareDialog && canCompare.value && props.parent) {
    const isExpandSlot = props.slotIndex === Const.EXPAND_SLOT_INDEX && props.parent instanceof Ship;
    const baseItem = isExpandSlot ? props.parent.exItem : props.parent.items[props.slotIndex];
    if (baseItem && baseItem.data.id > 0) {
      compareEntry.value = entry;
      compareOpen.value = true;
      return;
    }
  }

  if (entry.count > 0) {
    finalizeEquip(entry);
  } else {
    confirmEntry.value = entry;
    confirmLocations.value = picker.findEquippedLocations(entry.item.data.id, entry.remodel);
    confirmOpen.value = true;
  }
}

function handleCompare(entry: ItemPickerEntry): void {
  if (!canCompare.value) return;
  compareEntry.value = entry;
  compareOpen.value = true;
}

function handleConfirmEquip(): void {
  if (confirmEntry.value) {
    finalizeEquip(confirmEntry.value);
  }
}

function handleCompareEquip(): void {
  if (compareEntry.value) {
    if (compareEntry.value.count > 0) {
      finalizeEquip(compareEntry.value);
    } else {
      compareOpen.value = false;
      confirmEntry.value = compareEntry.value;
      confirmLocations.value = picker.findEquippedLocations(
        compareEntry.value.item.data.id,
        compareEntry.value.remodel,
      );
      confirmOpen.value = true;
    }
  }
}

function handleCopyName(name: string): void {
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(name);
    ui.notify(t('UI.コピーしました'), 'success');
  }
}

function handleStatusFilter(payload: { key: string; value: number }): void {
  picker.setStatusFilter(payload.key, payload.value);
}

function handleChangeRemodel(entry: ItemPickerEntry, remodel: number): void {
  void picker.changeStockRemodel(entry.item, remodel);
}

// PC の絞り込み行とスマホの絞り込みシートで同じチップを表示する
const filterChipProps = computed(() => ({
  state: picker.state,
  statusFilterPresets: picker.statusFilterPresets.value,
  blacklistCount: picker.setting.value.blacklistItemIds.length,
  displayBonusKey: picker.setting.value.displayBonusKey,
  isAirbaseMode: picker.isAirbaseMode.value,
  isBatchMode: picker.isBatchMode.value,
  showsStatus: picker.isMobile.value || !picker.multiLine.value,
}));
const filterChipListeners = {
  patchState: (patch: Partial<ItemPickerFilterState>) => { Object.assign(picker.state, patch); },
  applyPreset: (preset: ItemStatusFilterPreset) => picker.applyStatusFilterPreset(preset),
  removePreset: (preset: ItemStatusFilterPreset) => picker.removeStatusFilterPreset(preset),
  openBlacklist: () => { blacklistOpen.value = true; },
};
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.装備')"
    hide-header
    :class="`flex flex-col overflow-hidden p-0 ${dialogWidthClass}`"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-0"
    @update:open="(val) => { if (!val) handleClose(); }"
  >
    <ItemPickerToolbar
      :keyword="picker.state.keyword"
      :filter-status="picker.state.filterStatus"
      :filter-status-value="picker.state.filterStatusValue"
      :can-save-status-filter="picker.canSaveStatusFilter.value"
      :is-stock-only="picker.state.isStockOnly"
      :has-item-stock="picker.hasItemStock.value"
      :is-readonly-stock="picker.isReadonlyStock.value"
      :is-enemy-mode="picker.state.isEnemyMode"
      :is-batch-active="picker.batchList.value.length > 0"
      :multi-line="picker.multiLine.value"
      :is-mobile="picker.isMobile.value"
      @update:keyword="(val) => { picker.state.keyword = val; }"
      @update:status-filter="handleStatusFilter"
      @save-preset="picker.saveStatusFilterPreset()"
      @update:is-stock-only="(val) => picker.setStockOnly(val)"
      @update:multi-line="(val) => picker.setMultiLine(val)"
      @close="handleClose"
    />

    <ItemPickerFilterBar
      :state="picker.state"
      :enabled-types="picker.enabledTypes.value"
      :is-airbase-mode="picker.isAirbaseMode.value"
      :is-batch-mode="picker.isBatchMode.value"
      :has-batch-selection="picker.batchList.value.length > 0"
      :result-count="picker.entries.value.length"
      :is-mobile="picker.isMobile.value"
      @change-type="(id) => picker.changeType(id)"
      @toggle-checked-only="picker.state.isCheckedOnly = true"
    >
      <template #chips>
        <ItemPickerFilterChips v-bind="filterChipProps" v-on="filterChipListeners" />
      </template>
    </ItemPickerFilterBar>

    <ItemPickerMobileBar v-if="picker.isMobile.value" :picker="picker">
      <template #chips>
        <ItemPickerFilterChips v-bind="filterChipProps" v-on="filterChipListeners" />
      </template>
    </ItemPickerMobileBar>

    <div class="flex min-h-0 flex-1 overflow-hidden">
      <ItemPickerList
        :entries="picker.entries.value"
        :view-status="picker.viewStatus.value"
        :slot-count="picker.slotCountValue.value"
        :sort-key="picker.state.sortKey"
        :is-desc="picker.state.isDesc"
        :multi-line="picker.multiLine.value"
        :is-stock-only="picker.state.isStockOnly"
        :is-readonly-stock="picker.isReadonlyStock.value"
        :is-enemy-mode="picker.state.isEnemyMode"
        :is-airbase-mode="picker.isAirbaseMode.value"
        :is-ship-mode="picker.isShipMode.value"
        :is-aircraft-mode="picker.isAircraftMode.value"
        :is-batch-mode="picker.isBatchMode.value"
        :batch-max="picker.batchMax.value"
        :is-checked-only="picker.state.isCheckedOnly"
        :sort-exclude-synergy-status="picker.state.sortExcludeSynergyStatus"
        :highlight-high-air-raid-rockets="picker.highlightHighAirRaidRockets.value"
        :has-active-filter="picker.hasActiveFilter.value"
        :need-trans="picker.needTrans.value"
        :is-mobile="picker.isMobile.value"
        :tooltip-disabled="showDetailPane || picker.isMobile.value || picker.setting.value.disabledItemTooltip"
        :tooltip-delay="picker.setting.value.popUpCount"
        :selected-entry="selectedEntry"
        @toggle-sort="(k) => picker.toggleSortKey(k)"
        @select-sort="(k) => picker.selectSortKey(k)"
        @change-sort-order="(isDesc) => picker.setSortOrder(isDesc)"
        @reset-sort="picker.resetOrdering()"
        @select="handleSelectEntry"
        @preview="(e) => { selectedEntry = e; }"
        @compare="handleCompare"
        @change-remodel="handleChangeRemodel"
        @copy-name="handleCopyName"
        @reset-filters="picker.resetAllFilters()"
      />

      <ItemPickerDetailPane
        v-if="showDetailPane"
        :entry="selectedEntry"
        :is-airbase-mode="picker.isAirbaseMode.value"
        :can-compare="canCompare"
        @compare="handleCompare"
      />
    </div>

    <!-- Batch mode footer bar -->
    <div
      v-if="picker.isBatchMode.value"
      class="flex shrink-0 items-center justify-between border-t border-border-subtle bg-elevated px-3 py-2"
    >
      <div class="text-xs text-text-secondary tabular-nums">
        <span class="font-medium text-text-primary">{{ t('ItemList.一括配備') }}</span>
        <span class="ml-2">{{ picker.batchList.value.length }} / {{ picker.batchMax.value }} {{ t('ItemList.選択中') }}</span>
      </div>
      <div class="flex items-center gap-2">
        <UiButton variant="secondary" size="sm" @click="picker.batchList.value = []; picker.state.isCheckedOnly = false">
          {{ t('Common.リセット') }}
        </UiButton>
        <UiButton variant="primary" size="sm" :disabled="picker.batchList.value.length === 0" @click="handleClose">
          {{ t('Common.配備') }}
        </UiButton>
      </div>
    </div>

    <ItemCompareDialog
      v-model:open="compareOpen"
      :target-item="compareEntry?.item ?? null"
      :item-parent="props.parent"
      :slot-index="props.slotIndex"
      :is-batch-mode="picker.isBatchMode.value"
      @equip="handleCompareEquip"
    />

    <ItemBlacklistDialog v-model:open="blacklistOpen" />

    <ItemConfirmEquipDialog
      v-model:open="confirmOpen"
      :locations="confirmLocations"
      @confirm="handleConfirmEquip"
    />
  </UiDialog>
</template>
