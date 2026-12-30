<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ViewShip } from '@/composables/shipPickerFilter';
import { useShipPicker } from '@/composables/useShipPicker';
import { UiButton, UiDialog, UiDrawer } from '@/components/ui';
import ShipBookmarkEditDialog from './ShipBookmarkEditDialog.vue';
import ShipFilterPanel from './ShipFilterPanel.vue';
import ShipPickerList from './ShipPickerList.vue';
import ShipPickerToolbar from './ShipPickerToolbar.vue';

const FILTER_OPEN_STORAGE_KEY = 'kc-web-v3-ship-picker-filter-open';

function readStoredFilterOpen(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(FILTER_OPEN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveStoredFilterOpen(val: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(FILTER_OPEN_STORAGE_KEY, val ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

interface Props {
  open: boolean;
  enabledUserShip?: boolean;
  batchMax?: number;
  forceStockOnly?: boolean;
  specialAttackHint?: {
    flagshipMasterId: number;
    targetSlotIndex: number;
    fleetMasterIds: number[];
  };
}

const props = withDefaults(defineProps<Props>(), {
  enabledUserShip: true,
  batchMax: 0,
  forceStockOnly: false,
  specialAttackHint: undefined,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  select: [ship: ViewShip, event?: MouseEvent];
  'batch-select': [ships: ViewShip[]];
}>();

const { t } = useI18n();
const picker = useShipPicker();

const filterOpen = ref(false);
const bookmarksOpen = ref(false);
const autoEnableBookmarkAfterEdit = ref(false);
const confirmOpen = ref(false);
const confirmShip = shallowRef<ViewShip | null>(null);
const lastEvent = shallowRef<MouseEvent | undefined>(undefined);

function updateViewport(): void {
  picker.isMobile.value = window.innerWidth < 640;
}

onMounted(() => {
  updateViewport();
  window.addEventListener('resize', updateViewport);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport);
  picker.flushPersistFilter();
});

watch(
  () => props.open,
  (open) => {
    if (!open) {
      picker.flushPersistFilter();
      return;
    }
    updateViewport();
    filterOpen.value = picker.isMobile.value ? false : readStoredFilterOpen();
    bookmarksOpen.value = false;
    autoEnableBookmarkAfterEdit.value = false;
    confirmOpen.value = false;
    confirmShip.value = null;
    picker.initialize({
      enabledUserShip: props.enabledUserShip,
      batchMax: props.batchMax,
      forceStockOnly: props.forceStockOnly,
      specialAttackHint: props.specialAttackHint,
    });
  },
  { immediate: true },
);

watch(filterOpen, (val) => {
  if (!picker.isMobile.value && props.open) {
    saveStoredFilterOpen(val);
  }
});

watch(bookmarksOpen, (open) => {
  if (!open && autoEnableBookmarkAfterEdit.value) {
    autoEnableBookmarkAfterEdit.value = false;
    if (picker.bookmarkedCount.value > 0) {
      picker.updateShipFilter((draft) => {
        draft.onlyBookmarked = true;
      });
    }
  }
});

const dialogSizeClass = computed(() => {
  if (picker.isMobile.value) return 'h-[94vh] w-[98vw] max-w-none';
  if (picker.multiLine.value) return 'h-[86vh] w-[min(96vw,78rem)] max-w-none';
  return filterOpen.value
    ? 'h-[86vh] w-[min(96vw,64rem)] max-w-none'
    : 'h-[86vh] w-[min(96vw,46rem)] max-w-none';
});

function handleToggleFilter(): void {
  filterOpen.value = !filterOpen.value;
}

function handleToggleFinalOnly(): void {
  picker.updateShipFilter((draft) => {
    const isFinalOnly = !draft.includeInitial && !draft.includeIntermediate && draft.includeFinal;
    draft.includeInitial = isFinalOnly;
    draft.includeIntermediate = isFinalOnly;
    draft.includeFinal = true;
  });
}

function handleToggleFastOnly(): void {
  picker.updateShipFilter((draft) => {
    const isFastOnly = draft.includeFast && !draft.includeSlow;
    draft.includeFast = true;
    draft.includeSlow = isFastOnly;
  });
}

function handleToggleExSlotOpened(): void {
  if (!picker.isStockOnly.value || !picker.hasShipStock.value) return;
  picker.updateShipFilter((draft) => {
    const next = !draft.isReleaseExSlotOnly;
    draft.isReleaseExSlotOnly = next;
    if (next) draft.isNotReleaseExSlotOnly = false;
  });
}

function handleToggleBookmarkedOnly(): void {
  picker.updateShipFilter((draft) => {
    draft.onlyBookmarked = !draft.onlyBookmarked;
  });
}

function handleOpenBookmarks(): void {
  autoEnableBookmarkAfterEdit.value = false;
  bookmarksOpen.value = true;
}

function handleOpenBookmarksFromFilter(): void {
  autoEnableBookmarkAfterEdit.value = picker.bookmarkedCount.value === 0;
  bookmarksOpen.value = true;
}

function handleClearSearch(): void {
  picker.keyword.value = '';
  picker.uniqueIdSearch.value = '';
}

function handleClose(): void {
  picker.flushPersistFilter();
  if (picker.isBatchMode.value && picker.batchList.value.length > 0) {
    emit('batch-select', picker.batchList.value.slice());
  }
  emit('update:open', false);
}

/** スマホでは開くたびにキーボードが出ないよう、検索欄ではなくダイアログ自体へフォーカスする */
function handleOpenAutoFocus(event: Event): void {
  if (!picker.isMobile.value) return;
  event.preventDefault();
  (event.target as HTMLElement | null)?.focus();
}

function handleSelect(ship: ViewShip, event: MouseEvent): void {
  if (!props.open) return;
  if (picker.isBatchMode.value) {
    picker.toggleBatchShip(ship);
    return;
  }
  if (ship.count > 0) {
    picker.flushPersistFilter();
    emit('select', ship, event);
    emit('update:open', false);
  } else {
    confirmShip.value = ship;
    lastEvent.value = event;
    confirmOpen.value = true;
  }
}

function handleConfirmDeploy(): void {
  if (!confirmShip.value) return;
  const target = confirmShip.value;
  confirmOpen.value = false;
  confirmShip.value = null;
  picker.flushPersistFilter();
  emit('select', target, lastEvent.value);
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.艦娘選択')"
    hide-header
    :class="`flex flex-col overflow-hidden p-0 ${dialogSizeClass}`"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-0"
    @update:open="(val) => { if (!val) handleClose(); }"
    @open-auto-focus="handleOpenAutoFocus"
  >
    <ShipPickerToolbar
      :keyword="picker.keyword.value"
      :unique-id-search="picker.uniqueIdSearch.value"
      :sort-key="picker.sortKey.value"
      :multi-line="picker.multiLine.value"
      :is-stock-only="picker.isStockOnly.value"
      :force-stock-only="picker.forceStockOnly.value"
      :has-ship-stock="picker.hasShipStock.value"
      :is-readonly-stock="picker.isReadonlyStock.value"
      :api-id-search-enabled="picker.apiIdSearchEnabled.value"
      :disabled-detail-filter="picker.disabledDetailFilter.value"
      :has-detail-filter="picker.hasDetailFilter.value"
      :filter-open="filterOpen"
      :active-filter-count="picker.activeFilterCount.value"
      :active-filter-chips="picker.activeFilterChips.value"
      :bookmarked-count="picker.bookmarkedCount.value"
      :total-count="picker.totalCount.value"
      :is-not-japanese="picker.isNotJapanese.value"
      :is-mobile="picker.isMobile.value"
      :types="picker.types.value"
      :type-index="picker.typeIndex.value"
      :is-batch-mode="picker.isBatchMode.value"
      :has-batch-selection="picker.batchList.value.length > 0"
      :is-checked-only="picker.isCheckedOnly.value"
      :ship-filter="picker.shipFilter.value"
      @update:keyword="(v) => { picker.keyword.value = v; }"
      @update:unique-id-search="(v) => { picker.uniqueIdSearch.value = v; }"
      @update:sort-key="(v) => picker.setSortKey(v)"
      @update:multi-line="(v) => picker.setMultiLine(v)"
      @update:is-stock-only="(v) => picker.setStockOnly(v)"
      @change-type="(i) => picker.changeType(i)"
      @toggle-checked-only="picker.isCheckedOnly.value = true"
      @set-area-mode="(mode) => picker.setAreaFilterMode(mode)"
      @select-area-tag="(area) => picker.selectAreaTag(area)"
      @toggle-filter="handleToggleFilter"
      @toggle-final-only="handleToggleFinalOnly"
      @toggle-fast-only="handleToggleFastOnly"
      @toggle-ex-slot-opened="handleToggleExSlotOpened"
      @toggle-bookmarked-only="handleToggleBookmarkedOnly"
      @open-bookmarks="handleOpenBookmarksFromFilter"
      @clear-filter-chip="(chip) => picker.clearFilterChip(chip)"
      @reset-filter="picker.resetFilter()"
      @close="handleClose"
    />

    <!-- Main Split-Pane area -->
    <div class="flex min-h-0 flex-1 overflow-hidden">
      <!-- PC left inline filter pane -->
      <aside
        v-if="!picker.isMobile.value && filterOpen"
        class="flex w-[300px] shrink-0 flex-col overflow-hidden border-r border-border-subtle bg-elevated/40 lg:w-[320px]"
      >
        <ShipFilterPanel
          :ship-filter="picker.shipFilter.value"
          :phase1="picker.phase1.value"
          :phase2="picker.phase2.value"
          :is-stock-only="picker.isStockOnly.value && picker.hasShipStock.value"
          :visible-filters="picker.visibleFilters.value"
          :disabled-detail-filter="picker.disabledDetailFilter.value"
          :tab-counts="picker.tabFilterCounts.value"
          :active-count="picker.activeFilterCount.value"
          :has-detail-filter="picker.hasDetailFilter.value"
          :bookmarked-count="picker.bookmarkedCount.value"
          :total-count="picker.totalCount.value"
          @update:phase1="(v) => { picker.phase1.value = v; }"
          @update:phase2="(v) => { picker.phase2.value = v; }"
          @update-filter="(u) => picker.updateShipFilter(u)"
          @set-area-mode="(mode) => picker.setAreaFilterMode(mode)"
          @set-ex-slot-mode="(mode) => picker.setExSlotMode(mode)"
          @set-slot-expanded-mode="(mode) => picker.setSlotExpandedMode(mode)"
          @select-area-tag="(area) => picker.selectAreaTag(area)"
          @reset="picker.resetFilter()"
          @clear-search="handleClearSearch"
          @open-bookmarks="handleOpenBookmarks"
          @open-bookmarks-guide="handleOpenBookmarksFromFilter"
          @close="filterOpen = false"
        />
      </aside>

      <ShipPickerList
        :groups="picker.groups.value"
        :sort-key="picker.sortKey.value"
        :multi-line="picker.multiLine.value"
        :is-stock-only="picker.isStockOnly.value"
        :is-batch-mode="picker.isBatchMode.value"
        :is-mobile="picker.isMobile.value"
        :tooltip-disabled="picker.setting.value.disabledShipTooltip"
        :tooltip-delay="picker.setting.value.popUpCount"
        :translate-ship-name="picker.translateShipName"
        :translate-type-header="picker.translateTypeHeader"
        :get-special-hint-tier="picker.getSpecialHintTier"
        @select="handleSelect"
        @open-filter="filterOpen = true"
      />
    </div>

    <!-- Batch mode footer -->
    <div
      v-if="picker.isBatchMode.value"
      class="flex shrink-0 items-center justify-between border-t border-border-subtle bg-elevated px-3 py-2"
    >
      <div class="text-xs text-text-secondary tabular-nums">
        <span class="font-medium text-text-primary">{{ t('Fleet.一括編成') }}</span>
        <span class="ml-2">{{ picker.batchList.value.length }} / {{ picker.batchMax.value }} {{ t('ItemList.選択中') }}</span>
      </div>
      <div class="flex items-center gap-2">
        <UiButton variant="secondary" size="sm" @click="picker.batchList.value = []; picker.isCheckedOnly.value = false">
          {{ t('Common.リセット') }}
        </UiButton>
        <UiButton variant="primary" size="sm" :disabled="picker.batchList.value.length === 0" @click="handleClose">
          {{ t('Common.配備') }}
        </UiButton>
      </div>
    </div>

    <!-- Mobile bottom sheet filter -->
    <UiDrawer
      v-if="picker.isMobile.value"
      v-model:open="filterOpen"
      side="bottom"
      :title="t('Common.絞り込み')"
      class="max-h-[85vh]"
    >
      <div class="-m-3 flex h-[62vh] flex-col">
        <ShipFilterPanel
          :ship-filter="picker.shipFilter.value"
          :phase1="picker.phase1.value"
          :phase2="picker.phase2.value"
          :is-stock-only="picker.isStockOnly.value && picker.hasShipStock.value"
          :visible-filters="picker.visibleFilters.value"
          :disabled-detail-filter="picker.disabledDetailFilter.value"
          :tab-counts="picker.tabFilterCounts.value"
          :active-count="picker.activeFilterCount.value"
          :has-detail-filter="picker.hasDetailFilter.value"
          :bookmarked-count="picker.bookmarkedCount.value"
          :total-count="picker.totalCount.value"
          :show-header="false"
          @update:phase1="(v) => { picker.phase1.value = v; }"
          @update:phase2="(v) => { picker.phase2.value = v; }"
          @update-filter="(u) => picker.updateShipFilter(u)"
          @set-area-mode="(mode) => picker.setAreaFilterMode(mode)"
          @set-ex-slot-mode="(mode) => picker.setExSlotMode(mode)"
          @set-slot-expanded-mode="(mode) => picker.setSlotExpandedMode(mode)"
          @select-area-tag="(area) => picker.selectAreaTag(area)"
          @reset="picker.resetFilter()"
          @clear-search="handleClearSearch"
          @open-bookmarks="handleOpenBookmarks"
          @open-bookmarks-guide="handleOpenBookmarksFromFilter"
          @close="filterOpen = false"
        />
      </div>
      <template #footer>
        <UiButton variant="secondary" size="sm" @click="picker.resetFilter()">
          {{ t('Common.リセット') }}
        </UiButton>
        <UiButton variant="primary" size="sm" @click="filterOpen = false">
          {{ t('ItemList.x件を表示', { number: picker.totalCount.value }) }}
        </UiButton>
      </template>
    </UiDrawer>

    <ShipBookmarkEditDialog v-model:open="bookmarksOpen" />

    <!-- Confirm already deployed dialog -->
    <UiDialog
      v-model:open="confirmOpen"
      :title="t('Common.確認')"
      class="w-[min(92vw,24rem)]"
    >
      <div class="flex flex-col gap-1.5 text-xs">
        <p class="text-text-primary">{{ t('Common.既に配備されています。') }}</p>
        <p class="text-[11px] text-text-muted">※ {{ t('Common.配備を押せば無視して配備できます。') }}</p>
      </div>
      <template #footer>
        <UiButton variant="secondary" size="sm" @click="confirmOpen = false">
          {{ t('Common.戻る') }}
        </UiButton>
        <UiButton variant="primary" size="sm" @click="handleConfirmDeploy">
          {{ t('Common.配備') }}
        </UiButton>
      </template>
    </UiDialog>
  </UiDialog>
</template>
