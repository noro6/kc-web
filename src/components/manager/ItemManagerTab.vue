<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import Const from '@/classes/const';
import Item from '@/classes/item/item';
import ItemMaster from '@/classes/item/itemMaster';
import ItemBlacklistDialog from '@/components/item/ItemBlacklistDialog.vue';
import ItemTooltip from '@/components/item/ItemTooltip.vue';
import {
  buildItemManagerGroups,
  summarizeItemManagerGroups,
} from '@/lib/itemManagerFilter';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { UiCard } from '@/components/ui';
import ItemManagerCardGrid from './ItemManagerCardGrid.vue';
import ItemManagerFilterBar, {
  type ItemManagerLayoutMode,
  type ItemStockFilterMode,
} from './ItemManagerFilterBar.vue';
import ItemManagerSectionList from './ItemManagerSectionList.vue';
import ItemStockEditDialog from './ItemStockEditDialog.vue';

const ALL_CATEGORY_INDICES = Const.ITEM_TYPES_ALT.map((_, i) => i);

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const blacklistDialogOpen = ref(false);
const editDialogOpen = ref(false);
const editedItem = ref<ItemMaster | null>(null);

const searchWord = ref('');
const stockFilter = ref<ItemStockFilterMode>('all');
const layoutMode = ref<ItemManagerLayoutMode>('section');
const remodelRange = ref<[number, number]>([0, 10]);
const selectedCategoryId = ref<number>(-1);
const sortKeysByTypeId = ref<Record<number, string>>({});

// Single floating tooltip state
const tooltipVisible = ref(false);
const tooltipItem = shallowRef<Item>(new Item());
const tooltipPos = ref({ x: 0, y: 0 });
let tooltipTimer: number | undefined;

const readOnly = computed(() => stockStore.existsTempStock);
const activeItemStock = computed(() =>
  readOnly.value ? stockStore.tempItemStock : stockStore.itemStock,
);
const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(
  () => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate,
);
const visibleAllCount = computed(() => settingStore.setting.visibleItemStockAllCount);
const blacklistCount = computed(() => settingStore.setting.blacklistItemIds.length);

const selectedCategoryIndices = computed(() => {
  if (searchWord.value.trim() || selectedCategoryId.value === -1) {
    return ALL_CATEGORY_INDICES;
  }
  const idx = Const.ITEM_TYPES_ALT.findIndex((cat) => cat.id === selectedCategoryId.value);
  return idx >= 0 ? [idx] : ALL_CATEGORY_INDICES;
});

const hasActiveFilter = computed(
  () => Boolean(searchWord.value.trim())
    || stockFilter.value !== 'all'
    || selectedCategoryId.value !== -1
    || remodelRange.value[0] > 0
    || remodelRange.value[1] < 10,
);

const viewGroups = computed(() =>
  buildItemManagerGroups({
    allItems: masterStore.items,
    itemStock: activeItemStock.value,
    selectedCategoryIndices: selectedCategoryIndices.value,
    searchWord: searchWord.value,
    blacklistItemIds: settingStore.setting.blacklistItemIds,
    onlyStock: stockFilter.value === 'owned',
    onlyHasNot: stockFilter.value === 'unowned',
    remodelRange: remodelRange.value,
    sortKeysByTypeId: sortKeysByTypeId.value,
    translateName: needTrans.value ? (name: string) => t(name) : undefined,
  }),
);

const summary = computed(() => summarizeItemManagerGroups(viewGroups.value));

function handleSelectCategory(categoryId: number): void {
  if (searchWord.value.trim()) {
    searchWord.value = '';
    selectedCategoryId.value = categoryId;
    return;
  }
  if (categoryId !== -1 && selectedCategoryId.value === categoryId) {
    selectedCategoryId.value = -1;
    return;
  }
  selectedCategoryId.value = categoryId;
}

function setVisibleAllCount(value: boolean): void {
  void settingStore.patchSetting({ visibleItemStockAllCount: value });
}

function resetFilters(): void {
  searchWord.value = '';
  stockFilter.value = 'all';
  remodelRange.value = [0, 10];
  selectedCategoryId.value = -1;
}

function selectSortKey(typeId: number, key: string): void {
  sortKeysByTypeId.value = { ...sortKeysByTypeId.value, [typeId]: key };
}

function handleClickItem(master: ItemMaster, event: MouseEvent): void {
  clearTooltip();
  if (event.ctrlKey && !master.isEnemyItem) {
    window.open(ItemMaster.getWikiURL(master), '_blank', 'noopener,noreferrer');
    return;
  }
  editedItem.value = master;
  editDialogOpen.value = true;
}

function bootTooltip(master: ItemMaster, event: MouseEvent): void {
  if (!master.id || settingStore.setting.disabledItemTooltip) return;
  const target = event.currentTarget as HTMLElement | null;
  if (!target) return;
  window.clearTimeout(tooltipTimer);
  tooltipTimer = window.setTimeout(() => {
    const rect = target.getBoundingClientRect();
    const tooltipWidth = 280;
    const tooltipHeight = 220;
    const x = Math.min(
      Math.max(8, rect.left + Math.min(rect.width / 3, 120)),
      window.innerWidth - tooltipWidth - 12,
    );
    const y = rect.bottom + tooltipHeight > window.innerHeight
      ? Math.max(8, rect.top - tooltipHeight)
      : rect.bottom + 4;
    tooltipPos.value = { x, y };
    tooltipItem.value = new Item({ master });
    tooltipVisible.value = true;
  }, Math.max(settingStore.setting.popUpCount, 10));
}

function clearTooltip(): void {
  tooltipVisible.value = false;
  window.clearTimeout(tooltipTimer);
}

onBeforeUnmount(() => {
  window.clearTimeout(tooltipTimer);
});
</script>

<template>
  <div class="space-y-2.5 py-2">
    <!-- Inline filter bar (sticky on PC) -->
    <div class="md:sticky md:top-[5.5rem] md:z-10">
      <ItemManagerFilterBar
        v-model:search-word="searchWord"
        v-model:stock-filter="stockFilter"
        v-model:layout-mode="layoutMode"
        v-model:remodel-range="remodelRange"
        :selected-category-id="selectedCategoryId"
        :visible-all-count="visibleAllCount"
        :blacklist-count="blacklistCount"
        :item-count="summary.itemCount"
        :total-stock-count="summary.totalStockCount"
        :has-active-filter="hasActiveFilter"
        :is-not-japanese="isNotJapanese"
        @update:visible-all-count="setVisibleAllCount"
        @select-category="handleSelectCategory"
        @reset="resetFilters"
        @open-blacklist="blacklistDialogOpen = true"
      />
    </div>

    <p v-if="!isNotJapanese" class="hidden px-1 text-[11px] text-text-muted md:block">
      {{ t('UI.Ctrlキー + 装備をクリックでwikiを展開します。') }}
    </p>

    <!-- Empty state -->
    <UiCard v-if="!viewGroups.length" class="p-8 text-center text-sm text-text-muted">
      {{ t('Common.探したけど見つからなかったよ') }}
    </UiCard>

    <!-- Section list layout (new) -->
    <ItemManagerSectionList
      v-else-if="layoutMode === 'section'"
      :groups="viewGroups"
      :need-trans="needTrans"
      :is-not-japanese="isNotJapanese"
      @select-sort-key="selectSortKey"
      @click-item="handleClickItem"
      @hover-item="bootTooltip"
      @leave-item="clearTooltip"
    />

    <!-- Category card grid layout (previous) -->
    <ItemManagerCardGrid
      v-else
      :groups="viewGroups"
      :visible-all-count="visibleAllCount"
      :need-trans="needTrans"
      :is-not-japanese="isNotJapanese"
      @select-sort-key="selectSortKey"
      @click-item="handleClickItem"
      @hover-item="bootTooltip"
      @leave-item="clearTooltip"
    />

    <!-- Edit stock dialog -->
    <ItemStockEditDialog
      v-model:open="editDialogOpen"
      :item="editedItem"
      :read-only="readOnly"
    />

    <!-- Blacklist dialog (reuse existing) -->
    <ItemBlacklistDialog v-model:open="blacklistDialogOpen" />

    <!-- Single floating tooltip -->
    <Teleport to="body">
      <div
        v-if="tooltipVisible && tooltipItem.data.id"
        class="pointer-events-none fixed z-50"
        :style="{ left: `${tooltipPos.x}px`, top: `${tooltipPos.y}px` }"
      >
        <div class="rounded-lg border border-border-strong bg-surface p-2 shadow-2xl">
          <ItemTooltip :item="tooltipItem" :is-airbase="Boolean(tooltipItem.data.radius)" />
        </div>
      </div>
    </Teleport>
  </div>
</template>
