<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconLoading from '~icons/mdi/loading';
import IconMapMarkerPath from '~icons/mdi/map-marker-path';
import IconPlus from '~icons/mdi/plus';
import Const, { DIFFICULTY_LEVEL } from '@/classes/const';
import type CellMaster from '@/classes/enemy/cellMaster';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import {
  buildCommittedNodesByEntries,
  buildEnemyFleetPatternsForCell,
  buildMapNodeMetas,
  buildWorldAreaGroups,
  getAreaCellOptions,
  getCellIconPathByType,
  getDifficultyRawLevel,
  isEventArea,
  resolveInitialWorldArea,
} from '@/composables/worldPickerLogic';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiDialog, UiSelect } from '@/components/ui';
import EnemyDetailDialog from './EnemyDetailDialog.vue';
import WorldMapStage from './WorldMapStage.vue';
import WorldPatternPreview from './WorldPatternPreview.vue';
import WorldRouteQueue, { type QueuedBattleItem } from './WorldRouteQueue.vue';

interface Props {
  open: boolean;
  continuousMode: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'select-single': [fleet: EnemyFleet];
  'commit-continuous': [fleets: EnemyFleet[]];
  'select-air-raid': [fleet: EnemyFleet];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const airCalcStore = useAirCalcStore();

const MAX_CONTINUOUS_COUNT = 10;

const selectedArea = ref(11);
const difficulty = ref<number>(DIFFICULTY_LEVEL.HARD);
const cellIndex = ref(-1);
const imgMapItems = shallowRef<CellMaster[]>([]);
const cellOptions = ref<{ value: string; label: string }[]>([]);
const fleetPatterns = shallowRef<EnemyFleet[]>([]);
const tabNames = ref<string[]>([]);
const activeTabIndex = ref(0);
const isAirRaid = ref(false);
const queuedItems = shallowRef<QueuedBattleItem[]>([]);
const detailOpen = ref(false);
const detailFleet = shallowRef<EnemyFleet | null>(null);
const expandMapOpen = ref(false);
const isMobile = ref(false);

let emittedContinuous = false;
// 同じ編成で開き直したときは、直前に選んでいた海域を保つ
let hasOpened = false;
let openedDeckId: string | null = null;

function updateViewport(): void {
  isMobile.value = window.innerWidth < 640;
}

onMounted(() => {
  updateViewport();
  window.addEventListener('resize', updateViewport);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport);
});

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const isEvent = computed(() => isEventArea(selectedArea.value));
const rawLevel = computed(() => getDifficultyRawLevel(difficulty.value));

const areaGroups = computed(() => buildWorldAreaGroups(masterStore.worlds, masterStore.maps));

const difficultyOptions = computed(() => Const.DIFFICULTY_LEVELS.map((d) => ({
  value: d.value,
  label: locale.value !== 'ja' ? t(`Difficulty.${d.text}`) : d.text,
})));

const hasBigMap = computed(() => masterStore.maps.some((m) => m.area === selectedArea.value && m.has_detail));
const mapNodes = computed(() => buildMapNodeMetas(imgMapItems.value, masterStore.maps));

const currentAreaEntries = computed(() => queuedItems.value
  .map((item, idx) => ({ item, order: idx + 1 }))
  .filter(({ item }) => item.area === selectedArea.value)
  .map(({ item, order }) => ({ nodeName: item.nodeName, order })));

const committedNodes = computed(() => buildCommittedNodesByEntries(mapNodes.value, currentAreaEntries.value));

const selectedNodePoint = computed(() => (
  cellIndex.value >= 0 ? mapNodes.value.find((n) => n.index === cellIndex.value) : undefined
));

const selectedFleet = computed(() => fleetPatterns.value[activeTabIndex.value]);
const isAirRaidSelection = computed(() => {
  const fleet = selectedFleet.value;
  return Boolean(fleet && (fleet.nodeName === '空襲' || airCalcStore.calcManager.isDefense));
});

const selectedCellMeta = computed(() => {
  const clickedCell = imgMapItems.value[cellIndex.value];
  if (!clickedCell) return { iconPath: '', isBoss: false };
  const isBoss = masterStore.maps.some((m) => m.area === clickedCell.area && m.boss.includes(clickedCell.node));
  return {
    iconPath: getCellIconPathByType(clickedCell.cellType, isBoss),
    isBoss,
  };
});

function clearCell(): void {
  cellIndex.value = -1;
  fleetPatterns.value = [];
  tabNames.value = [];
  activeTabIndex.value = 0;
  isAirRaid.value = false;
}

function refreshAreaCells(): void {
  if (!masterStore.cells.length) {
    imgMapItems.value = [];
    cellOptions.value = [];
    clearCell();
    return;
  }
  const res = getAreaCellOptions(masterStore.cells, selectedArea.value, rawLevel.value);
  imgMapItems.value = res.imgMapItems;
  cellOptions.value = res.cellOptions;
  clearCell();
}

function selectCell(index: number): void {
  const clickedCell = imgMapItems.value[index];
  if (!clickedCell) {
    clearCell();
    return;
  }
  cellIndex.value = index;
  activeTabIndex.value = 0;
  const res = buildEnemyFleetPatternsForCell({
    allCells: masterStore.cells,
    clickedCell,
    rawLevel: rawLevel.value,
    enemiesMaster: masterStore.enemies,
    items: masterStore.items,
  });
  fleetPatterns.value = res.fleetPatterns;
  tabNames.value = res.tabNames;
  isAirRaid.value = res.isAirRaid;
}

function resolveInitialArea(): number {
  const deckId = airCalcStore.loadedDeckId;
  const rememberedArea = hasOpened && openedDeckId === deckId ? selectedArea.value : 0;
  hasOpened = true;
  openedDeckId = deckId;
  return resolveInitialWorldArea(
    rememberedArea,
    airCalcStore.calcManager.battleInfo.fleets.map((v) => v.area),
    masterStore.worlds,
  );
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return;
    updateViewport();
    emittedContinuous = false;
    queuedItems.value = [];
    selectedArea.value = resolveInitialArea();
    if (!masterStore.cellsLoaded && !masterStore.cellsLoading) {
      await masterStore.loadCellData();
    }
    refreshAreaCells();
  },
);

watch(
  () => masterStore.cellsLoaded,
  (loaded) => {
    if (loaded && props.open) {
      refreshAreaCells();
    }
  },
);

function handleAreaChange(val: string): void {
  selectedArea.value = Number(val);
  refreshAreaCells();
}

function handleDifficultyChange(val: number): void {
  if (difficulty.value === val) return;
  difficulty.value = val;
  refreshAreaCells();
}

function handleCellSelectChange(val: string): void {
  selectCell(Number(val));
}

function flushContinuousAndClose(): void {
  if (props.continuousMode && queuedItems.value.length > 0 && !emittedContinuous) {
    emittedContinuous = true;
    emit('commit-continuous', queuedItems.value.map((item) => item.fleet));
  }
  emit('update:open', false);
}

function handleDialogOpenChange(val: boolean): void {
  if (!val) {
    flushContinuousAndClose();
  }
}

function addSelectedToQueue(): void {
  const fleet = selectedFleet.value;
  if (!fleet || queuedItems.value.length >= MAX_CONTINUOUS_COUNT) return;
  if (isAirRaidSelection.value) {
    emittedContinuous = true;
    emit('select-air-raid', fleet);
    emit('update:open', false);
    return;
  }

  const nextItem: QueuedBattleItem = {
    fleet,
    area: selectedArea.value,
    nodeName: fleet.nodeName,
    iconPath: selectedCellMeta.value.iconPath,
    isBoss: selectedCellMeta.value.isBoss,
  };
  queuedItems.value = [...queuedItems.value, nextItem];
  if (queuedItems.value.length >= MAX_CONTINUOUS_COUNT) {
    flushContinuousAndClose();
  }
}

function commitPrimary(): void {
  const fleet = selectedFleet.value;
  if (!fleet) return;

  if (isAirRaidSelection.value) {
    emittedContinuous = true;
    emit('select-air-raid', fleet);
    emit('update:open', false);
    return;
  }

  if (props.continuousMode) {
    addSelectedToQueue();
    return;
  }

  emit('select-single', fleet);
  emit('update:open', false);
}

function handleUndoQueue(): void {
  if (queuedItems.value.length === 0) return;
  queuedItems.value = queuedItems.value.slice(0, -1);
}

function handleRemoveQueueItem(index: number): void {
  queuedItems.value = queuedItems.value.filter((_, i) => i !== index);
}

function handleClearQueue(): void {
  queuedItems.value = [];
}

function handleFocusQueueItem(item: QueuedBattleItem): void {
  if (item.area !== selectedArea.value) {
    selectedArea.value = item.area;
    refreshAreaCells();
  }
  const idx = imgMapItems.value.findIndex((cell) => cell.node === item.nodeName);
  if (idx >= 0) {
    selectCell(idx);
  }
}

function handleUpdateShowHp(val: boolean): void {
  void settingStore.patchSetting({ showHPandArmor: val });
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="props.continuousMode ? t('Enemies.海域から一括入力') : t('Enemies.海域選択')"
    hide-header
    align-top
    class="flex h-[94dvh] w-[min(640px,calc(100vw-16px))] max-w-none flex-col overflow-hidden p-0 sm:h-[min(90vh,820px)] lg:h-[min(86vh,720px)] lg:w-[min(1140px,calc(100vw-32px))]"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-0"
    @update:open="handleDialogOpenChange"
  >
    <!-- Custom header & control bar -->
    <div class="shrink-0 border-b border-border-subtle bg-surface px-3 pb-2.5 pt-2.5">
      <div class="mb-2 flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-1.5">
          <IconMapMarkerPath class="h-4 w-4 shrink-0 text-accent" />
          <h2 class="truncate text-sm font-semibold text-text-primary">
            {{ props.continuousMode ? t('Enemies.海域から一括入力') : t('Enemies.海域選択') }}
          </h2>
        </div>
        <button
          type="button"
          class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-muted transition-colors hover:bg-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
          :aria-label="t('Common.閉じる')"
          @click="flushContinuousAndClose"
        >
          <IconClose class="h-4 w-4" />
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div class="flex h-8 min-w-[200px] flex-1 items-center gap-2 rounded-md border border-border-subtle bg-elevated pl-2.5 pr-1">
          <span class="shrink-0 text-[11px] text-text-muted">{{ t('Enemies.海域') }}</span>
          <UiSelect
            :model-value="String(selectedArea)"
            :groups="areaGroups"
            class="h-6 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
            content-class="max-h-96"
            @update:model-value="handleAreaChange"
          />
        </div>

        <div class="flex h-8 w-24 shrink-0 items-center gap-1.5 rounded-md border border-border-subtle bg-elevated pl-2.5 pr-1 sm:w-28">
          <span class="shrink-0 text-[11px] text-text-muted">{{ t('Enemies.セル') }}</span>
          <UiSelect
            :model-value="cellIndex >= 0 ? String(cellIndex) : ''"
            :options="cellOptions"
            placeholder="-"
            class="h-6 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
            @update:model-value="handleCellSelectChange"
          />
        </div>

        <div
          v-if="isEvent"
          class="flex h-8 shrink-0 items-center gap-0.5 rounded-md border border-border-subtle bg-subtle/60 p-0.5"
          :aria-label="t('Difficulty.難易度')"
        >
          <button
            v-for="opt in difficultyOptions"
            :key="opt.value"
            type="button"
            class="h-full cursor-pointer rounded px-2.5 text-[11px] transition-colors"
            :class="difficulty === opt.value
              ? 'bg-accent font-semibold text-accent-foreground shadow-xs'
              : 'font-medium text-text-secondary hover:bg-surface/80 hover:text-text-primary'"
            @click="handleDifficultyChange(opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>

    <!-- Main 2-pane content (stacks vertically below lg) -->
    <div class="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(480px,1.08fr)] lg:overflow-hidden">
      <!-- Left pane: Map stage & route queue -->
      <div class="flex flex-col gap-2.5 p-3 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-border-subtle lg:bg-subtle/15">
        <div v-if="masterStore.cellsLoading" class="flex aspect-[467/268] w-full shrink-0 flex-col items-center justify-center gap-2 rounded-lg border border-border-subtle bg-subtle/30 text-xs text-text-secondary">
          <IconLoading class="h-5 w-5 animate-spin text-accent" />
          <span>{{ t('UI.マップデータ読込中') }}</span>
        </div>
        <WorldMapStage
          v-else
          :area="selectedArea"
          :has-big-map="hasBigMap"
          :map-nodes="mapNodes"
          :committed-nodes="committedNodes"
          :selected-node-point="selectedNodePoint"
          @click-node="selectCell"
          @dblclick-node="commitPrimary"
          @expand-map="expandMapOpen = true"
        />

        <p class="text-[11px] leading-snug text-text-muted">
          {{ props.continuousMode ? t('UI.マップ操作ヒント_連続') : t('UI.マップ操作ヒント_単体') }}
        </p>

        <WorldRouteQueue
          v-if="props.continuousMode"
          :items="queuedItems"
          :max-count="MAX_CONTINUOUS_COUNT"
          @focus-item="handleFocusQueueItem"
          @remove-item="handleRemoveQueueItem"
          @undo="handleUndoQueue"
          @clear="handleClearQueue"
        />
      </div>

      <!-- Right pane: Enemy pattern preview -->
      <div class="flex min-h-0 flex-col border-t border-border-subtle p-3 lg:overflow-y-auto lg:border-t-0">
        <WorldPatternPreview
          v-if="selectedFleet"
          :fleet-patterns="fleetPatterns"
          :tab-names="tabNames"
          :active-tab-index="activeTabIndex"
          :is-air-raid="isAirRaid"
          :show-hp="settingStore.setting.showHPandArmor"
          :need-trans="needTrans"
          :tooltip-delay="settingStore.setting.popUpCount"
          :is-mobile="isMobile"
          :cell-icon-path="selectedCellMeta.iconPath"
          :is-boss="selectedCellMeta.isBoss"
          @update:active-tab-index="(i) => { activeTabIndex = i; }"
          @dblclick-tab="commitPrimary"
          @open-detail="(f) => { detailFleet = f; detailOpen = true; }"
          @update:show-hp="handleUpdateShowHp"
        />
        <div
          v-else
          class="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-subtle bg-subtle/20 px-4 py-12 text-center text-xs text-text-muted"
        >
          <IconMapMarkerPath class="h-7 w-7 opacity-40" />
          <span>{{ t('Enemies.展開したい海域、セル、敵編成を選択してください。') }}</span>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <footer class="flex shrink-0 items-center justify-between gap-2 border-t border-border-subtle bg-surface px-3 py-2">
      <div class="flex min-w-0 items-center gap-2 text-[11px] text-text-muted tabular-nums">
        <template v-if="selectedFleet">
          <img
            v-if="selectedCellMeta.iconPath"
            :src="assetUrl(selectedCellMeta.iconPath)"
            alt=""
            class="h-3.5 w-auto max-w-[18px] shrink-0 object-contain"
          />
          <span class="truncate font-semibold text-text-primary">{{ selectedFleet.nodeName }}</span>
        </template>
        <span v-if="props.continuousMode && queuedItems.length > 0" class="shrink-0 rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary">
          {{ queuedItems.length }} / {{ MAX_CONTINUOUS_COUNT }}
        </span>
      </div>

      <div class="ml-auto flex shrink-0 items-center gap-2">
        <template v-if="props.continuousMode && !isAirRaidSelection">
          <!-- 追加の連打で展開を誤って押さないよう、件数によらずボタンの並びを固定する -->
          <UiButton
            :variant="queuedItems.length === 0 ? 'primary' : 'secondary'"
            size="sm"
            :disabled="!selectedFleet || queuedItems.length >= MAX_CONTINUOUS_COUNT"
            @click="addSelectedToQueue"
          >
            <IconPlus class="h-3.5 w-3.5" />
            <span>{{ t('UI.ルートに追加') }}</span>
          </UiButton>
          <UiButton
            :variant="queuedItems.length === 0 ? 'secondary' : 'primary'"
            size="sm"
            :disabled="queuedItems.length === 0"
            @click="flushContinuousAndClose"
          >
            {{ t('UI.x戦を展開', { count: queuedItems.length }) }}
          </UiButton>
          <UiButton variant="ghost" size="sm" @click="flushContinuousAndClose">
            {{ t('Common.閉じる') }}
          </UiButton>
        </template>
        <template v-else>
          <UiButton variant="primary" size="sm" :disabled="!selectedFleet" @click="commitPrimary">
            {{ t('Common.展開') }}
          </UiButton>
          <UiButton variant="secondary" size="sm" @click="flushContinuousAndClose">
            {{ t('Common.閉じる') }}
          </UiButton>
        </template>
      </div>
    </footer>

    <EnemyDetailDialog v-model:open="detailOpen" :fleet="detailFleet" />

    <UiDialog
      v-model:open="expandMapOpen"
      :title="t('UI.拡大マップ')"
      class="w-[min(96vw,75rem)] max-w-none"
      body-class="max-h-[85vh] overflow-auto p-2"
    >
      <img
        :src="assetUrl(`img/maps/details/${selectedArea}.webp`)"
        alt="map detail"
        class="mx-auto block max-w-full rounded"
      />
    </UiDialog>
  </UiDialog>
</template>
