<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ViewShip } from '@/composables/shipPickerFilter';
import { useShipPicker } from '@/composables/useShipPicker';
import { UiButton, UiDialog } from '@/components/ui';
import ShipBookmarkEditDialog from './ShipBookmarkEditDialog.vue';
import ShipPickerFilterDrawer from './ShipPickerFilterDrawer.vue';
import ShipPickerList from './ShipPickerList.vue';
import ShipPickerToolbar from './ShipPickerToolbar.vue';

interface Props {
  open: boolean;
  enabledUserShip?: boolean;
  batchMax?: number;
  specialAttackHint?: {
    flagshipMasterId: number;
    targetSlotIndex: number;
    fleetMasterIds: number[];
  };
}

const props = withDefaults(defineProps<Props>(), {
  enabledUserShip: true,
  batchMax: 0,
  specialAttackHint: undefined,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  select: [ship: ViewShip, event?: MouseEvent];
  'batch-select': [ships: ViewShip[]];
}>();

const { t } = useI18n();
const picker = useShipPicker();

const filterDrawerOpen = ref(false);
const bookmarksOpen = ref(false);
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
});

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    updateViewport();
    filterDrawerOpen.value = false;
    bookmarksOpen.value = false;
    confirmOpen.value = false;
    confirmShip.value = null;
    picker.initialize({
      enabledUserShip: props.enabledUserShip,
      batchMax: props.batchMax,
      specialAttackHint: props.specialAttackHint,
    });
  },
  { immediate: true },
);

const dialogSizeClass = computed(() => {
  if (picker.isMobile.value) return 'h-[94vh] w-[98vw] max-w-none';
  return picker.multiLine.value
    ? 'h-[86vh] w-[min(96vw,78rem)] max-w-none'
    : 'h-[86vh] w-[min(96vw,46rem)] max-w-none';
});

function handleClose(): void {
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
      :has-ship-stock="picker.hasShipStock.value"
      :is-readonly-stock="picker.isReadonlyStock.value"
      :api-id-search-enabled="picker.apiIdSearchEnabled.value"
      :disabled-detail-filter="picker.disabledDetailFilter.value"
      :has-detail-filter="picker.hasDetailFilter.value"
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
      @toggle-area-filter="picker.toggleAreaFilter()"
      @select-area-tag="(area) => picker.selectAreaTag(area)"
      @open-filter="filterDrawerOpen = true"
      @reset-filter="picker.resetFilter()"
      @close="handleClose"
    />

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
      @open-filter="filterDrawerOpen = true"
    />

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

    <ShipPickerFilterDrawer
      v-model:open="filterDrawerOpen"
      :ship-filter="picker.shipFilter.value"
      :phase1="picker.phase1.value"
      :phase2="picker.phase2.value"
      :is-stock-only="picker.isStockOnly.value"
      :visible-filters="picker.visibleFilters.value"
      @update:phase1="(v) => { picker.phase1.value = v; }"
      @update:phase2="(v) => { picker.phase2.value = v; }"
      @update-filter="(u) => picker.updateShipFilter(u)"
      @toggle-area-filter="picker.toggleAreaFilter()"
      @select-area-tag="(area) => picker.selectAreaTag(area)"
      @reset="picker.resetFilter()"
      @open-bookmarks="bookmarksOpen = true"
    />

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
