<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconViewComfy from '~icons/mdi/view-comfy';
import IconViewHeadline from '~icons/mdi/view-headline';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipTooltip from '@/components/fleet/ShipTooltip.vue';
import { formatShipName } from '@/lib/shipDisplayHelper';
import {
  applyManualColumnToRows,
  buildShipAnalysisBoard,
  buildShipManagerRows,
  computeEquipableShipIds,
  createDefaultShipManagerFilter,
  hasActiveShipManagerFilter,
  type ShipManagerFilterState,
  type ShipManualColumnKey,
  type ShipRowData,
} from '@/lib/shipManagerFilter';
import type { StatusUpRowData } from '@/lib/shipStatusUpHelper';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import {
  UiButton,
  UiCard,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
} from '@/components/ui';
import ShipAnalyticsSubTab from './ShipAnalyticsSubTab.vue';
import ShipCompareSubTab from './ShipCompareSubTab.vue';
import ShipListBoardView from './ShipListBoardView.vue';
import ShipListTableView from './ShipListTableView.vue';
import ShipManagerFilterBar from './ShipManagerFilterBar.vue';
import ShipManagerFilterDrawer from './ShipManagerFilterDrawer.vue';
import ShipStatusUpSubTab from './ShipStatusUpSubTab.vue';
import ShipStockEditDialog from './ShipStockEditDialog.vue';

type ShipSubTab = 'list' | 'analytics' | 'status_up' | 'compare';

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const subTab = ref<ShipSubTab>('list');
const isMobile = ref(false);
const mobileModeOverride = ref<boolean | null>(null);
const filterDrawerOpen = ref(false);
const editDialogOpen = ref(false);
const editedRow = shallowRef<ShipRowData | null>(null);
const manualKey = ref<ShipManualColumnKey>('fire');
const filter = ref<ShipManagerFilterState>(createDefaultShipManagerFilter(masterStore.areaCount));
const tableResetPageKey = computed(() => JSON.stringify(filter.value));

// Single floating tooltip state
const tooltipVisible = ref(false);
const tooltipShip = shallowRef<Ship>(new Ship());
const tooltipPos = ref({ x: 0, y: 0 });
let tooltipTimer: number | undefined;

const readOnly = computed(() => stockStore.existsTempStock);
const activeShipStock = computed(() =>
  readOnly.value ? stockStore.tempShipStock : stockStore.shipStock,
);
const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(
  () => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate,
);
const isAvoidSpoiler = computed(() => settingStore.setting.isAvoidSpoiler);

// On mobile default to board view without mutating user's persisted setting
const modeTable = computed(() => (
  isMobile.value
    ? (mobileModeOverride.value ?? false)
    : settingStore.setting.viewTableMode
));

function getShipName(ship: ShipMaster): string {
  return formatShipName(ship, needTrans.value, t);
}

const equipableIds = computed(() =>
  computeEquipableShipIds(masterStore.ships, masterStore.items),
);

// Separated from manualKey so switching the optional column skips full filtering & board build
const baseListResult = computed(() =>
  buildShipManagerRows({
    allShips: masterStore.ships,
    shipStock: activeShipStock.value,
    filter: filter.value,
    manualKey: 'fire',
    bookmarkedShipIds: settingStore.setting.bookmarkedShipIds,
    okDaihatsu: equipableIds.value.okDaihatsu,
    okKamisha: equipableIds.value.okKamisha,
    translateShipName: needTrans.value ? getShipName : undefined,
  }),
);

const viewRows = computed(() =>
  manualKey.value === 'fire'
    ? baseListResult.value.rows
    : applyManualColumnToRows(baseListResult.value.rows, manualKey.value),
);

const allCount = computed(() => baseListResult.value.allCount);
const analysisGroups = computed(() =>
  modeTable.value ? [] : buildShipAnalysisBoard(baseListResult.value.rows),
);

const hasFilter = computed(() =>
  hasActiveShipManagerFilter(filter.value, masterStore.areaCount),
);

watch(
  () => masterStore.areaCount,
  (nextMax, prevMax) => {
    if (nextMax <= 0) return;
    const prevAll = prevMax > 0 && filter.value.selectedAreas.length === prevMax;
    if (filter.value.selectedAreas.length === 0 || prevAll) {
      filter.value = {
        ...filter.value,
        selectedAreas: Array.from({ length: nextMax }, (_, i) => i + 1),
      };
    } else {
      filter.value = {
        ...filter.value,
        selectedAreas: filter.value.selectedAreas.filter((area) => area <= nextMax),
      };
    }
  },
);

watch(readOnly, (isReadOnly) => {
  if (subTab.value === 'compare' && !isReadOnly) {
    subTab.value = 'list';
  }
});

function updateViewport(): void {
  isMobile.value = window.innerWidth < 640;
}

onMounted(() => {
  updateViewport();
  window.addEventListener('resize', updateViewport);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport);
  window.clearTimeout(tooltipTimer);
});

function setAvoidSpoiler(value: boolean): void {
  void settingStore.patchSetting({ isAvoidSpoiler: value });
}

function setViewMode(tableMode: boolean): void {
  if (isMobile.value) {
    mobileModeOverride.value = tableMode;
  } else {
    void settingStore.patchSetting({ viewTableMode: tableMode });
  }
}

function resetFilters(): void {
  filter.value = createDefaultShipManagerFilter(masterStore.areaCount);
}

function openEditDialog(row: ShipRowData, event?: MouseEvent): void {
  clearTooltip();
  if (event && (event.ctrlKey || event.metaKey)) {
    window.open(ShipMaster.getWikiURL(row.ship), '_blank', 'noopener,noreferrer');
    return;
  }
  editedRow.value = row;
  editDialogOpen.value = true;
}

function showTooltipAt(ship: Ship, event: MouseEvent): void {
  if (settingStore.setting.disabledShipTooltip || isMobile.value) return;
  window.clearTimeout(tooltipTimer);
  const clientX = event.clientX;
  const clientY = event.clientY;
  tooltipTimer = window.setTimeout(() => {
    const estWidth = 560;
    const estHeight = 340;
    const x = Math.min(Math.max(8, clientX + 12), Math.max(8, window.innerWidth - estWidth - 12));
    const y = clientY + 12 + estHeight > window.innerHeight
      ? Math.max(8, clientY - estHeight - 12)
      : clientY + 12;
    tooltipPos.value = { x, y };
    tooltipShip.value = ship;
    tooltipVisible.value = true;
  }, Math.max(settingStore.setting.popUpCount, 10));
}

function hoverRow(row: ShipRowData, event: MouseEvent): void {
  if (!row.count && isAvoidSpoiler.value) return;
  showTooltipAt(
    new Ship({
      master: row.ship,
      level: row.level,
      hp: row.hp,
      luck: row.luck,
      asw: row.asw,
      slots: row.slots,
    }),
    event,
  );
}

function hoverStatusUpRow(row: StatusUpRowData, event: MouseEvent): void {
  showTooltipAt(
    new Ship({
      master: row.master,
      level: row.stock.level,
      hp: row.hp,
      luck: row.luck,
      asw: row.asw,
    }),
    event,
  );
}

function clearTooltip(): void {
  tooltipVisible.value = false;
  window.clearTimeout(tooltipTimer);
}
</script>

<template>
  <div class="py-1">
    <UiTabs v-model="subTab" class="gap-2.5">
      <UiTabsList class="w-fit max-w-full overflow-x-auto">
        <UiTabsTrigger value="list">{{ t('Database.一覧') }}</UiTabsTrigger>
        <UiTabsTrigger value="analytics">{{ t('Database.分析') }}</UiTabsTrigger>
        <UiTabsTrigger value="status_up">{{ t('Database.ステータス上昇') }}</UiTabsTrigger>
        <UiTabsTrigger v-if="readOnly" value="compare">{{ t('Database.比較') }}</UiTabsTrigger>
      </UiTabsList>

      <!-- List sub-tab -->
      <UiTabsContent value="list" class="space-y-2.5">
        <div class="md:sticky md:top-[5.5rem] md:z-10">
          <ShipManagerFilterBar
            v-model:filter="filter"
            v-model:manual-key="manualKey"
            :mode-table="modeTable"
            :is-avoid-spoiler="isAvoidSpoiler"
            :max-areas="masterStore.areaCount"
            :filtered-count="viewRows.length"
            :all-count="allCount"
            :has-filter="hasFilter"
            :is-not-japanese="isNotJapanese"
            :is-mobile="isMobile"
            @update:mode-table="setViewMode"
            @update:is-avoid-spoiler="setAvoidSpoiler"
            @open-drawer="filterDrawerOpen = true"
            @reset="resetFilters"
          />
        </div>

        <UiCard v-if="!viewRows.length" class="space-y-2 p-8 text-center text-sm text-text-muted">
          <p>{{ t('Common.探したけど見つからなかったよ') }}</p>
          <UiButton v-if="hasFilter" variant="outline" size="sm" @click="resetFilters">
            {{ t('Common.リセット') }}
          </UiButton>
        </UiCard>

        <ShipListTableView
          v-else-if="modeTable"
          :rows="viewRows"
          :manual-key="manualKey"
          :max-areas="masterStore.areaCount"
          :reset-page-key="tableResetPageKey"
          :banner-style="settingStore.setting.shipBannerStyle"
          :is-avoid-spoiler="isAvoidSpoiler"
          :need-trans="needTrans"
          :is-mobile="isMobile"
          @click-row="openEditDialog"
          @hover-row="hoverRow"
          @leave-row="clearTooltip"
        />

        <ShipListBoardView
          v-else
          :groups="analysisGroups"
          :max-areas="masterStore.areaCount"
          :banner-style="settingStore.setting.shipBannerStyle"
          :is-avoid-spoiler="isAvoidSpoiler"
          :need-trans="needTrans"
          :is-not-japanese="isNotJapanese"
          @click-row="openEditDialog"
          @hover-row="hoverRow"
          @leave-row="clearTooltip"
        />

        <div v-if="isMobile" class="flex justify-center pt-1">
          <div class="inline-flex h-8 items-center rounded-md border border-border-subtle bg-subtle p-0.5 text-xs">
            <button
              type="button"
              class="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded px-2.5 transition-colors"
              :class="modeTable ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary'"
              @click="setViewMode(true)"
            >
              <IconViewHeadline class="h-4 w-4" />
              <span>{{ t('Database.一覧表示') }}</span>
            </button>
            <button
              type="button"
              class="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded px-2.5 transition-colors"
              :class="!modeTable ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary'"
              @click="setViewMode(false)"
            >
              <IconViewComfy class="h-4 w-4" />
              <span>{{ t('Database.艦隊分析表示') }}</span>
            </button>
          </div>
        </div>
      </UiTabsContent>

      <!-- Analytics sub-tab -->
      <UiTabsContent value="analytics">
        <ShipAnalyticsSubTab :ship-stock="activeShipStock" />
      </UiTabsContent>

      <!-- Status up sub-tab -->
      <UiTabsContent value="status_up">
        <ShipStatusUpSubTab
          :ship-stock="activeShipStock"
          :is-mobile="isMobile"
          @hover-row="hoverStatusUpRow"
          @leave-row="clearTooltip"
        />
      </UiTabsContent>

      <!-- Compare sub-tab -->
      <UiTabsContent v-if="readOnly" value="compare">
        <ShipCompareSubTab />
      </UiTabsContent>
    </UiTabs>

    <ShipManagerFilterDrawer
      v-model:open="filterDrawerOpen"
      v-model:filter="filter"
      :max-areas="masterStore.areaCount"
      :filtered-count="viewRows.length"
      :all-count="allCount"
      :is-not-japanese="isNotJapanese"
      @reset="resetFilters"
    />

    <ShipStockEditDialog
      v-model:open="editDialogOpen"
      :row="editedRow"
      :read-only="readOnly"
    />

    <!-- Single floating tooltip -->
    <Teleport to="body">
      <div
        v-if="tooltipVisible && tooltipShip.data.id"
        class="pointer-events-none fixed z-50"
        :style="{ left: `${tooltipPos.x}px`, top: `${tooltipPos.y}px` }"
      >
        <div class="rounded-lg border border-border-strong bg-surface p-2 shadow-2xl">
          <ShipTooltip :ship="tooltipShip" />
        </div>
      </div>
    </Teleport>
  </div>
</template>
