<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconEyeOutline from '~icons/mdi/eye-outline';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconViewComfy from '~icons/mdi/view-comfy';
import IconViewHeadline from '~icons/mdi/view-headline';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipTooltip from '@/components/fleet/ShipTooltip.vue';
import type { AreaGroupShip } from '@/lib/shipAreaManagerHelper';
import {
  buildShipAnalysisBoard,
  buildShipManagerRows,
  computeEquipableShipIds,
  createDefaultShipManagerFilter,
  hasActiveShipManagerFilter,
  SHIP_MANUAL_COLUMNS,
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
  UiSelect,
  UiSwitch,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
  type SelectOption,
} from '@/components/ui';
import ShipAnalyticsSubTab from './ShipAnalyticsSubTab.vue';
import ShipAreaManagerSubTab from './ShipAreaManagerSubTab.vue';
import ShipCompareSubTab from './ShipCompareSubTab.vue';
import ShipListBoardView from './ShipListBoardView.vue';
import ShipListTableView from './ShipListTableView.vue';
import ShipManagerFilterDialog from './ShipManagerFilterDialog.vue';
import ShipStatusUpSubTab from './ShipStatusUpSubTab.vue';
import ShipStockEditDialog from './ShipStockEditDialog.vue';

type ShipSubTab = 'list' | 'analytics' | 'status_up' | 'compare' | 'group';

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const subTab = ref<ShipSubTab>('list');
const isMobile = ref(false);
const filterDialogOpen = ref(false);
const editDialogOpen = ref(false);
const editedRow = shallowRef<ShipRowData | null>(null);
const manualKey = ref<ShipManualColumnKey>('fire');
const filter = ref<ShipManagerFilterState>(createDefaultShipManagerFilter(masterStore.areaCount));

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
const modeTable = computed(() => settingStore.setting.viewTableMode);

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

const equipableIds = computed(() =>
  computeEquipableShipIds(masterStore.ships, masterStore.items),
);

const listResult = computed(() =>
  buildShipManagerRows({
    allShips: masterStore.ships,
    shipStock: activeShipStock.value,
    filter: filter.value,
    manualKey: manualKey.value,
    bookmarkedShipIds: settingStore.setting.bookmarkedShipIds,
    okDaihatsu: equipableIds.value.okDaihatsu,
    okKamisha: equipableIds.value.okKamisha,
    translateShipName: needTrans.value ? getShipName : undefined,
  }),
);

const viewRows = computed(() => listResult.value.rows);
const allCount = computed(() => listResult.value.allCount);
const analysisGroups = computed(() =>
  modeTable.value ? [] : buildShipAnalysisBoard(viewRows.value),
);

const hasFilter = computed(() =>
  hasActiveShipManagerFilter(filter.value, masterStore.areaCount),
);

const manualColumnOptions = computed<SelectOption[]>(() =>
  SHIP_MANUAL_COLUMNS.map((col) => ({
    value: col.value,
    label: String(t(`Common.${col.text}`)),
  })),
);

watch(
  () => masterStore.areaCount,
  (nextMax) => {
    if (nextMax > 0 && filter.value.selectedAreas.length === 0 && filter.value.visibleNoArea) {
      filter.value = createDefaultShipManagerFilter(nextMax);
    }
  },
);

watch([readOnly, () => activeShipStock.value.length], ([isReadOnly, len]) => {
  if (subTab.value === 'compare' && !isReadOnly) {
    subTab.value = 'list';
  }
  if (subTab.value === 'group' && len === 0) {
    subTab.value = 'list';
  }
});

function updateViewport(): void {
  isMobile.value = window.innerWidth < 640;
}

onMounted(() => {
  updateViewport();
  window.addEventListener('resize', updateViewport);
  if (isMobile.value && modeTable.value) {
    void settingStore.patchSetting({ viewTableMode: false });
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport);
  window.clearTimeout(tooltipTimer);
});

function setAvoidSpoiler(value: boolean): void {
  void settingStore.patchSetting({ isAvoidSpoiler: value });
}

function setViewMode(tableMode: boolean): void {
  void settingStore.patchSetting({ viewTableMode: tableMode });
}

function resetFilters(): void {
  filter.value = createDefaultShipManagerFilter(masterStore.areaCount);
}

function openEditDialog(row: ShipRowData): void {
  clearTooltip();
  editedRow.value = row;
  editDialogOpen.value = true;
}

function showTooltipAt(ship: Ship, event: MouseEvent): void {
  if (settingStore.setting.disabledShipTooltip || isMobile.value) return;
  window.clearTimeout(tooltipTimer);
  const clientX = event.clientX;
  const clientY = event.clientY;
  tooltipTimer = window.setTimeout(() => {
    const x = Math.min(Math.max(8, clientX + 12), window.innerWidth - 360);
    const y = Math.min(Math.max(8, clientY + 12), window.innerHeight - 280);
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

function hoverAreaShip(ship: AreaGroupShip, event: MouseEvent): void {
  const asw = Ship.getStatusFromLevel(ship.level, ship.data.maxAsw, ship.data.minAsw);
  showTooltipAt(
    new Ship({
      master: ship.data,
      level: ship.level,
      hp: ship.hp,
      luck: ship.luck,
      asw: asw + ship.impASW,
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
        <UiTabsTrigger v-if="activeShipStock.length" value="group">{{ t('Database.札管理') }}</UiTabsTrigger>
      </UiTabsList>

      <!-- List sub-tab -->
      <UiTabsContent value="list" class="space-y-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <UiButton variant="primary" size="sm" @click="filterDialogOpen = true">
            <IconFilterVariant class="mr-1 h-4 w-4" />
            <span>{{ t('Common.絞り込み') }}</span>
            <span class="ml-1 text-[11px] opacity-90 tabular-nums">
              ({{ viewRows.length }}{{ isNotJapanese ? '' : '隻' }} / {{ allCount }}{{ isNotJapanese ? '' : '隻' }})
            </span>
          </UiButton>

          <UiButton
            v-if="hasFilter || viewRows.length !== allCount"
            variant="ghost"
            size="sm"
            @click="resetFilters"
          >
            {{ t('Common.リセット') }}
          </UiButton>

          <UiSwitch
            :model-value="isAvoidSpoiler"
            :label="String(t('Database.ネタバレ防止'))"
            @update:model-value="setAvoidSpoiler"
          />

          <div class="ml-auto flex flex-wrap items-center gap-2">
            <div v-if="modeTable && viewRows.length" class="hidden w-40 items-center gap-1 sm:flex">
              <IconEyeOutline class="h-4 w-4 shrink-0 text-text-muted" />
              <UiSelect
                :model-value="manualKey"
                :options="manualColumnOptions"
                :placeholder="t('Database.任意表示列')"
                class="h-8"
                @update:model-value="(val) => { manualKey = val as ShipManualColumnKey; }"
              />
            </div>

            <div
              v-if="!isMobile"
              class="inline-flex h-8 items-center rounded-md border border-border-subtle bg-subtle p-0.5 text-xs"
            >
              <button
                type="button"
                class="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded px-2 transition-colors"
                :class="modeTable ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary hover:text-text-primary'"
                @click="setViewMode(true)"
              >
                <IconViewHeadline class="h-4 w-4" />
                <span>{{ t('Database.一覧表示') }}</span>
              </button>
              <button
                type="button"
                class="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded px-2 transition-colors"
                :class="!modeTable ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary hover:text-text-primary'"
                @click="setViewMode(false)"
              >
                <IconViewComfy class="h-4 w-4" />
                <span>{{ t('Database.艦隊分析表示') }}</span>
              </button>
            </div>
          </div>
        </div>

        <UiCard v-if="!viewRows.length" class="p-8 text-center text-sm text-text-muted">
          {{ t('Common.探したけど見つからなかったよ') }}
        </UiCard>

        <ShipListTableView
          v-else-if="modeTable"
          :rows="viewRows"
          :manual-key="manualKey"
          :max-areas="masterStore.areaCount"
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

      <!-- Area tag manager sub-tab -->
      <UiTabsContent v-if="activeShipStock.length" value="group">
        <ShipAreaManagerSubTab
          :ship-stock="activeShipStock"
          :read-only="readOnly"
          @hover-ship="hoverAreaShip"
          @leave-ship="clearTooltip"
        />
      </UiTabsContent>
    </UiTabs>

    <ShipManagerFilterDialog
      v-model:open="filterDialogOpen"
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
