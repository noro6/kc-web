<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconCollapseAll from '~icons/mdi/collapse-all';
import IconExpandAll from '~icons/mdi/expand-all';
import IconExportVariant from '~icons/mdi/export-variant';
import IconFormatListBulleted from '~icons/mdi/format-list-bulleted';
import IconMagnify from '~icons/mdi/magnify';
import IconRedo from '~icons/mdi/redo';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconUndo from '~icons/mdi/undo';
import IconViewGridOutline from '~icons/mdi/view-grid-outline';
import IconViewStreamOutline from '~icons/mdi/view-stream-outline';
import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import { restoreAreaTagMemos, type AreaTagMemo } from '@/classes/siteSetting';
import ShipTooltip from '@/components/fleet/ShipTooltip.vue';
import {
  applyAreaSnapshot,
  applyAreaUpdates,
  buildAreaBoardGroups,
  buildAreaShipItems,
  buildStockAreaSignature,
  buildStockFingerprint,
  createDefaultAreaPoolFilter,
  filterAndSortPoolShips,
  type AreaPoolFilter,
  type AreaShipItem,
} from '@/lib/shipAreaManagerHelper';
import { formatShipName } from '@/lib/shipDisplayHelper';
import { computeEquipableShipIds } from '@/lib/shipManagerFilter';
import { useAreaManagerStore } from '@/stores/areaManager';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import {
  UiButton,
  UiCard,
  UiDialog,
  UiInput,
  UiSwitch,
  UiTooltip,
} from '@/components/ui';
import AreaDeckSyncDrawer from './AreaDeckSyncDrawer.vue';
import AreaExportDialog from './AreaExportDialog.vue';
import AreaShipPoolPane from './AreaShipPoolPane.vue';
import AreaTagBoardPane from './AreaTagBoardPane.vue';

const emit = defineEmits<{
  'open-tab': [tab: 'ships' | 'items' | 'areas' | 'import' | 'share' | 'statics'];
}>();

const { t, locale } = useI18n();
const areaStore = useAreaManagerStore();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();
const uiStore = useUiStore();

const poolFilter = ref<AreaPoolFilter>(createDefaultAreaPoolFilter());
const boardSearchWord = ref('');
const hideEmptyAreas = ref(false);
const minimizeAreas = ref<Set<number>>(new Set());
const mobilePane = ref<'pool' | 'board'>('board');

const deckDrawerOpen = ref(false);
const exportDialogOpen = ref(false);
const resetAreaTarget = ref<number | null>(null);
const resetAllOpen = ref(false);
const clearMemosOnResetAll = ref(false);

// Single floating ShipTooltip
const tooltipVisible = ref(false);
const tooltipShip = shallowRef<Ship>(new Ship());
const tooltipStyle = ref<Record<string, string>>({});
const tooltipElRef = ref<HTMLElement | null>(null);
let tooltipTimer: number | undefined;
let lastTouchAt = 0;
let undoEpoch = 0;
const activeUndoToastIds = new Set<number>();

function isTouchOrMobileViewport(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.innerWidth < 640) return true;
  if (window.matchMedia?.('(hover: none), (pointer: coarse)').matches) return true;
  return Date.now() - lastTouchAt < 800;
}

function handleTouchStart(): void {
  lastTouchAt = Date.now();
  clearTooltip();
}

const readOnly = computed(() => stockStore.existsTempStock);
const activeShipStock = computed(() => (
  readOnly.value ? stockStore.tempShipStock : stockStore.shipStock
));
const maxAreas = computed(() => masterStore.areaCount);
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getShipName(ship: ShipMaster): string {
  return formatShipName(ship, needTrans.value, t);
}

const memoMap = computed<Map<number, AreaTagMemo>>(() => {
  const map = new Map<number, AreaTagMemo>();
  const memos = settingStore.setting.areaTagMemos ?? [];
  for (let i = 0; i < memos.length; i += 1) {
    map.set(memos[i].area, memos[i]);
  }
  return map;
});

const equipableIds = computed(() => computeEquipableShipIds(masterStore.ships, masterStore.items));

const allAreaItems = computed(() =>
  buildAreaShipItems({
    allShips: masterStore.ships,
    stocks: activeShipStock.value,
    maxArea: maxAreas.value,
    okDaihatsu: equipableIds.value.okDaihatsu,
    okKamisha: equipableIds.value.okKamisha,
    bookmarkedShipIds: settingStore.setting.bookmarkedShipIds,
  }),
);

const assignedCount = computed(() => allAreaItems.value.filter((s) => s.area > 0).length);
const unassignedCount = computed(() => allAreaItems.value.length - assignedCount.value);

const poolShips = computed(() =>
  filterAndSortPoolShips(
    allAreaItems.value,
    poolFilter.value,
    needTrans.value ? getShipName : undefined,
  ),
);

const allBoardGroups = computed(() =>
  buildAreaBoardGroups(
    allAreaItems.value,
    maxAreas.value,
    '',
    needTrans.value ? getShipName : undefined,
  ),
);

const isBoardFiltered = computed(() => Boolean(boardSearchWord.value.trim()));
const unfilteredAreaCounts = computed(() => (
  new Map(allBoardGroups.value.map((g) => [g.area, g.totalCount]))
));

const filteredBoardGroups = computed(() => (
  isBoardFiltered.value
    ? buildAreaBoardGroups(
      allAreaItems.value,
      maxAreas.value,
      boardSearchWord.value,
      needTrans.value ? getShipName : undefined,
    )
    : allBoardGroups.value
));

const usedAreaCount = computed(() => allBoardGroups.value.filter((g) => g.totalCount > 0).length);
const hasAnyRawArea = computed(() => activeShipStock.value.some((s) => s.area !== 0));
const hasAnyMemo = computed(() => (settingStore.setting.areaTagMemos?.length ?? 0) > 0);

watch(
  activeShipStock,
  (stocks) => {
    areaStore.syncStockFingerprint(buildStockFingerprint(stocks), buildStockAreaSignature(stocks));
  },
  { immediate: true },
);

watch(
  maxAreas,
  (max) => {
    if (max <= 0) {
      areaStore.setActiveTargetArea(0, 0);
      return;
    }
    if (areaStore.activeTargetArea < 1 || areaStore.activeTargetArea > max) {
      areaStore.setActiveTargetArea(Math.min(max, Math.max(1, areaStore.activeTargetArea || 1)), max);
    }
  },
  { immediate: true },
);

watch(resetAllOpen, (open) => {
  if (!open) {
    clearMemosOnResetAll.value = false;
  }
});

watch(readOnly, () => {
  areaStore.clearAllSelections();
});

async function commitAreaUpdates(
  updates: ReadonlyArray<{ stockIndex: number; area: number }>,
  toastMessage?: string,
  offerUndoToast = false,
): Promise<void> {
  if (readOnly.value || !updates.length) return;
  clearTooltip();
  const targetIndices = updates.map((u) => u.stockIndex);
  areaStore.pruneSelections(targetIndices);

  const current = stockStore.shipStock;
  const result = applyAreaUpdates(current, updates, maxAreas.value);
  if (!result.changed) return;

  undoEpoch += 1;
  const expectedEpoch = undoEpoch;
  areaStore.recordSnapshotBeforeEdit(current, buildStockFingerprint(current));
  areaStore.markExpectedAreas(result.nextStocks);
  stockStore.setNeedShipStockDiff(false);
  await stockStore.updateShipStock(result.nextStocks);

  if (toastMessage) {
    const id = uiStore.notify(
      toastMessage,
      'info',
      offerUndoToast ? 4500 : 2500,
      offerUndoToast
        ? {
            label: String(t('Common.元に戻す')),
            onClick: () => {
              if (undoEpoch === expectedEpoch) {
                void performUndo();
              }
            },
          }
        : undefined,
    );
    if (offerUndoToast) {
      activeUndoToastIds.add(id);
    }
  }
}

async function performUndo(): Promise<void> {
  if (readOnly.value || !areaStore.canUndo) return;
  const current = stockStore.shipStock;
  const snapshot = areaStore.popUndo(current.map((s) => s.area));
  if (!snapshot) return;
  const result = applyAreaSnapshot(current, snapshot, maxAreas.value);
  if (!result.changed) return;
  undoEpoch += 1;
  areaStore.clearAllSelections();
  areaStore.markExpectedAreas(result.nextStocks);
  stockStore.setNeedShipStockDiff(false);
  await stockStore.updateShipStock(result.nextStocks);
  uiStore.notify(String(t('UI.元に戻しました')), 'info', 2000);
}

async function performRedo(): Promise<void> {
  if (readOnly.value || !areaStore.canRedo) return;
  const current = stockStore.shipStock;
  const snapshot = areaStore.popRedo(current.map((s) => s.area));
  if (!snapshot) return;
  const result = applyAreaSnapshot(current, snapshot, maxAreas.value);
  if (!result.changed) return;
  undoEpoch += 1;
  areaStore.clearAllSelections();
  areaStore.markExpectedAreas(result.nextStocks);
  stockStore.setNeedShipStockDiff(false);
  await stockStore.updateShipStock(result.nextStocks);
  uiStore.notify(String(t('UI.やり直しました')), 'info', 2000);
}

function handleAssignOrMove(indices: number[], targetArea: number): void {
  const updates = indices.map((stockIndex) => ({ stockIndex, area: targetArea }));
  void commitAreaUpdates(updates);
}

function handleRemoveIndices(indices: number[]): void {
  const updates = indices.map((stockIndex) => ({ stockIndex, area: 0 }));
  const msg = indices.length === 1
    ? String(t('UI.札を解除しました'))
    : String(t('UI.札を一括解除しました', { count: indices.length }));
  void commitAreaUpdates(updates, msg, true);
}

function handleDeckUpdates(updates: Array<{ stockIndex: number; area: number }>, label: string): void {
  void commitAreaUpdates(updates, label, true);
}

async function handleSaveMemo(area: number, name: string, memo: string): Promise<void> {
  if (readOnly.value) return;
  const next = (settingStore.setting.areaTagMemos ?? []).filter((m) => m.area !== area);
  if (name || memo) {
    next.push({ area, name, memo });
  }
  await settingStore.patchSetting({ areaTagMemos: restoreAreaTagMemos(next) });
}

function toggleMinimize(area: number): void {
  const next = new Set(minimizeAreas.value);
  if (next.has(area)) next.delete(area);
  else next.add(area);
  minimizeAreas.value = next;
}

function expandAll(): void {
  minimizeAreas.value = new Set();
}

function collapseAll(): void {
  const next = new Set<number>();
  for (let i = 1; i <= maxAreas.value; i += 1) {
    next.add(i);
  }
  minimizeAreas.value = next;
}

function confirmResetArea(): void {
  const target = resetAreaTarget.value;
  resetAreaTarget.value = null;
  if (!target || readOnly.value) return;
  const updates: Array<{ stockIndex: number; area: number }> = [];
  for (let i = 0; i < stockStore.shipStock.length; i += 1) {
    if (stockStore.shipStock[i].area === target) {
      updates.push({ stockIndex: i, area: 0 });
    }
  }
  areaStore.clearAllSelections();
  void commitAreaUpdates(updates, String(t('UI.札を解散しました', { area: target })), true);
}

async function confirmResetAll(): Promise<void> {
  const clearMemos = clearMemosOnResetAll.value;
  resetAllOpen.value = false;
  clearMemosOnResetAll.value = false;
  if (readOnly.value) return;
  const updates: Array<{ stockIndex: number; area: number }> = [];
  for (let i = 0; i < stockStore.shipStock.length; i += 1) {
    if (stockStore.shipStock[i].area !== 0) {
      updates.push({ stockIndex: i, area: 0 });
    }
  }
  areaStore.clearAllSelections();
  if (updates.length > 0) {
    await commitAreaUpdates(updates, String(t('UI.すべての札を解除しました')), !clearMemos);
  }
  if (clearMemos) {
    await settingStore.patchSetting({ areaTagMemos: [] });
    if (!updates.length) {
      uiStore.notify(String(t('UI.すべての札を解除しました')), 'info', 2500);
    }
  }
}

function computeTooltipStyle(
  anchorRect: DOMRect | null,
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): Record<string, string> {
  const gap = 8;
  const margin = 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (anchorRect) {
    const left = Math.min(Math.max(margin, anchorRect.left), Math.max(margin, vw - width - margin));
    const spaceBelow = vh - anchorRect.bottom - gap - margin;
    const spaceAbove = anchorRect.top - gap - margin;
    if (spaceBelow >= height || spaceBelow >= spaceAbove) {
      return {
        left: `${Math.round(left)}px`,
        top: `${Math.round(anchorRect.bottom + gap)}px`,
      };
    }
    return {
      left: `${Math.round(left)}px`,
      bottom: `${Math.round(vh - anchorRect.top + gap)}px`,
    };
  }

  const left = Math.min(Math.max(margin, clientX + 12), Math.max(margin, vw - width - margin));
  const top = clientY + 12 + height > vh
    ? Math.max(margin, clientY - height - 12)
    : clientY + 12;
  return {
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`,
  };
}

function showTooltipAt(item: AreaShipItem, event: MouseEvent): void {
  if (settingStore.setting.disabledShipTooltip || isTouchOrMobileViewport()) return;
  window.clearTimeout(tooltipTimer);
  const anchorEl = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
  const clientX = event.clientX;
  const clientY = event.clientY;
  tooltipTimer = window.setTimeout(() => {
    const estWidth = 560;
    const estHeight = 360;
    const anchorRect = anchorEl?.isConnected ? anchorEl.getBoundingClientRect() : null;
    tooltipStyle.value = computeTooltipStyle(anchorRect, clientX, clientY, estWidth, estHeight);
    tooltipShip.value = new Ship({
      master: item.master,
      level: item.level,
      hp: item.hp,
      luck: item.luck,
      asw: item.asw,
      slots: item.slots,
      spEffectItemId: item.spEffectItemId,
    });
    tooltipVisible.value = true;
    void nextTick(() => {
      const el = tooltipElRef.value;
      if (!tooltipVisible.value || !el) return;
      const tipRect = el.getBoundingClientRect();
      const latestAnchorRect = anchorEl?.isConnected ? anchorEl.getBoundingClientRect() : null;
      const refined = computeTooltipStyle(latestAnchorRect, clientX, clientY, tipRect.width, tipRect.height);
      const margin = 8;
      if (refined.top) {
        const topVal = Number.parseFloat(refined.top);
        if (topVal + tipRect.height > window.innerHeight - margin && !latestAnchorRect) {
          refined.top = `${Math.max(margin, Math.round(window.innerHeight - tipRect.height - margin))}px`;
        }
      }
      tooltipStyle.value = refined;
    });
  }, Math.max(settingStore.setting.popUpCount, 10));
}

function clearTooltip(): void {
  tooltipVisible.value = false;
  window.clearTimeout(tooltipTimer);
}

function handleKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null;
  if (
    target
    && (target.tagName === 'INPUT'
      || target.tagName === 'TEXTAREA'
      || target.tagName === 'SELECT'
      || target.isContentEditable)
  ) {
    return;
  }

  const mod = event.ctrlKey || event.metaKey;
  if (mod && event.key.toLowerCase() === 'z' && !event.shiftKey) {
    if (areaStore.canUndo && !readOnly.value) {
      event.preventDefault();
      void performUndo();
    }
    return;
  }
  if (mod && (event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey))) {
    if (areaStore.canRedo && !readOnly.value) {
      event.preventDefault();
      void performRedo();
    }
    return;
  }
  if (event.key === 'Escape') {
    if (
      event.defaultPrevented
      || (typeof document !== 'undefined' && document.querySelector('[data-dismissable-layer]'))
    ) {
      return;
    }
    if (areaStore.isDragging) {
      areaStore.endDrag();
    }
    if (areaStore.selectedPoolIndices.size || areaStore.selectedBoardIndices.size) {
      areaStore.clearAllSelections();
    }
  }
}

function handleGlobalDragEnd(): void {
  if (areaStore.isDragging) {
    areaStore.endDrag();
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('scroll', clearTooltip, true);
  window.addEventListener('touchstart', handleTouchStart, { passive: true, capture: true });
  window.addEventListener('dragend', handleGlobalDragEnd, true);
  window.addEventListener('blur', handleGlobalDragEnd);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('scroll', clearTooltip, true);
  window.removeEventListener('touchstart', handleTouchStart, true);
  window.removeEventListener('dragend', handleGlobalDragEnd, true);
  window.removeEventListener('blur', handleGlobalDragEnd);
  window.clearTimeout(tooltipTimer);
  activeUndoToastIds.forEach((id) => uiStore.dismissNotification(id));
  activeUndoToastIds.clear();
  areaStore.endDrag();
});
</script>

<template>
  <!-- Empty state when no ship stock is registered -->
  <UiCard v-if="!activeShipStock.length" class="space-y-3 p-8 text-center">
    <p class="text-sm text-text-secondary">{{ t('UI.データ未登録案内_分析') }}</p>
    <UiButton v-if="!readOnly" variant="primary" size="sm" @click="emit('open-tab', 'import')">
      {{ t('Database.反映') }}
    </UiButton>
  </UiCard>

  <div v-else class="space-y-2.5 py-1 text-xs">
    <!-- Top command bar -->
    <div class="flex flex-wrap items-center gap-2 rounded-xl border border-border-subtle bg-surface px-2.5 py-2 shadow-xs">
      <!-- Summary counters -->
      <div class="flex items-center gap-2 pr-1">
        <span class="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent tabular-nums">
          {{ assignedCount }} / {{ allAreaItems.length }} {{ t('UI.隻') }}
        </span>
        <span class="hidden rounded-full bg-subtle px-2 py-0.5 text-[11px] text-text-secondary tabular-nums sm:inline">
          {{ t('UI.札使用状況', { used: usedAreaCount, total: maxAreas }) }}
        </span>
      </div>

      <!-- Board search -->
      <div class="relative min-w-[140px] flex-1 sm:max-w-[210px]">
        <IconMagnify class="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          v-model="boardSearchWord"
          :placeholder="String(t('UI.札ボード内検索'))"
          class="h-7 pr-6 pl-7 text-xs"
        />
        <button
          v-if="boardSearchWord"
          type="button"
          class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer text-text-muted hover:text-text-primary"
          @click="boardSearchWord = ''"
        >
          <IconClose class="h-3 w-3" />
        </button>
      </div>

      <!-- Right actions -->
      <div class="ml-auto flex flex-wrap items-center gap-1">
        <!-- Undo / Redo -->
        <template v-if="!readOnly">
          <UiTooltip side="bottom">
            <UiButton variant="ghost" size="icon" class="h-7 w-7" :disabled="!areaStore.canUndo" @click="performUndo">
              <IconUndo class="h-4 w-4" />
            </UiButton>
            <template #content>{{ t('Common.元に戻す') }} (Ctrl+Z)</template>
          </UiTooltip>
          <UiTooltip side="bottom">
            <UiButton variant="ghost" size="icon" class="h-7 w-7" :disabled="!areaStore.canRedo" @click="performRedo">
              <IconRedo class="h-4 w-4" />
            </UiButton>
            <template #content>{{ t('Common.やり直す') }} (Ctrl+Y)</template>
          </UiTooltip>
        </template>

        <!-- Deck sync drawer trigger -->
        <UiButton variant="outline" size="xs" class="h-7 gap-1" @click="deckDrawerOpen = true">
          <IconFormatListBulleted class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">{{ t('UI.編成から配備・確認') }}</span>
        </UiButton>

        <!-- View mode toggle -->
        <div class="inline-flex h-7 items-center rounded-md border border-border-subtle bg-subtle p-0.5">
          <UiTooltip side="bottom">
            <button
              type="button"
              class="inline-flex h-5.5 w-6.5 cursor-pointer items-center justify-center rounded transition-colors"
              :class="areaStore.viewMode === 'grid' ? 'bg-surface text-accent shadow-xs' : 'text-text-secondary'"
              @click="areaStore.viewMode = 'grid'"
            >
              <IconViewGridOutline class="h-3.5 w-3.5" />
            </button>
            <template #content>{{ t('UI.グリッド表示') }}</template>
          </UiTooltip>
          <UiTooltip side="bottom">
            <button
              type="button"
              class="inline-flex h-5.5 w-6.5 cursor-pointer items-center justify-center rounded transition-colors"
              :class="areaStore.viewMode === 'focus' ? 'bg-surface text-accent shadow-xs' : 'text-text-secondary'"
              @click="areaStore.viewMode = 'focus'"
            >
              <IconViewStreamOutline class="h-3.5 w-3.5" />
            </button>
            <template #content>{{ t('UI.フォーカス表示') }}</template>
          </UiTooltip>
        </div>

        <UiSwitch
          v-model="hideEmptyAreas"
          :label="String(t('UI.空の札を隠す'))"
          class="hidden px-1 md:inline-flex"
        />

        <UiTooltip side="bottom">
          <UiButton variant="ghost" size="icon" class="h-7 w-7" @click="expandAll">
            <IconExpandAll class="h-4 w-4" />
          </UiButton>
          <template #content>{{ t('Database.全て展開') }}</template>
        </UiTooltip>
        <UiTooltip side="bottom">
          <UiButton variant="ghost" size="icon" class="h-7 w-7" @click="collapseAll">
            <IconCollapseAll class="h-4 w-4" />
          </UiButton>
          <template #content>{{ t('Database.全て折りたたむ') }}</template>
        </UiTooltip>

        <UiButton variant="outline" size="xs" class="h-7 gap-1" @click="exportDialogOpen = true">
          <IconExportVariant class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">{{ t('UI.出力・共有') }}</span>
        </UiButton>

        <UiTooltip side="bottom">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-7 w-7 text-text-secondary hover:text-status-danger"
            :disabled="readOnly || (!hasAnyRawArea && !hasAnyMemo)"
            @click="resetAllOpen = true"
          >
            <IconTrashCanOutline class="h-4 w-4" />
          </UiButton>
          <template #content>{{ t('Database.お札一斉解除') }}</template>
        </UiTooltip>
      </div>
    </div>

    <!-- Mobile pane switcher -->
    <div class="flex flex-wrap items-center justify-between gap-2 lg:hidden">
      <div class="grid min-w-[220px] flex-1 grid-cols-2 gap-1 rounded-lg border border-border-subtle bg-subtle p-0.5">
        <button
          type="button"
          class="h-7.5 cursor-pointer rounded-md text-xs font-medium transition-colors"
          :class="mobilePane === 'pool' ? 'bg-surface text-accent shadow-xs' : 'text-text-secondary'"
          @click="mobilePane = 'pool'"
        >
          {{ t('UI.艦娘プール') }} ({{ unassignedCount }})
        </button>
        <button
          type="button"
          class="h-7.5 cursor-pointer rounded-md text-xs font-medium transition-colors"
          :class="mobilePane === 'board' ? 'bg-surface text-accent shadow-xs' : 'text-text-secondary'"
          @click="mobilePane = 'board'"
        >
          {{ t('UI.札ボード') }} ({{ assignedCount }})
        </button>
      </div>
      <UiSwitch
        v-if="mobilePane === 'board'"
        v-model="hideEmptyAreas"
        :label="String(t('UI.空の札を隠す'))"
        class="shrink-0 md:hidden"
      />
    </div>

    <!-- 2-pane workspace -->
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]">
      <div :class="mobilePane === 'pool' ? 'block' : 'hidden lg:block'">
        <AreaShipPoolPane
          :ships="poolShips"
          :total-count="allAreaItems.length"
          :unassigned-count="unassignedCount"
          :assigned-count="assignedCount"
          :max-areas="maxAreas"
          :filter="poolFilter"
          :memo-map="memoMap"
          :read-only="readOnly"
          :get-ship-name="getShipName"
          @update:filter="poolFilter = $event"
          @reset-filter="poolFilter = createDefaultAreaPoolFilter()"
          @assign-indices="handleAssignOrMove"
          @remove-indices="handleRemoveIndices"
          @hover-ship="showTooltipAt"
          @leave-ship="clearTooltip"
        />
      </div>

      <div :class="mobilePane === 'board' ? 'block' : 'hidden lg:block'">
        <AreaTagBoardPane
          :all-groups="filteredBoardGroups"
          :memo-map="memoMap"
          :max-areas="maxAreas"
          :hide-empty-areas="hideEmptyAreas"
          :minimize-areas="minimizeAreas"
          :read-only="readOnly"
          :is-filtered="isBoardFiltered"
          :unfiltered-counts="unfilteredAreaCounts"
          :get-ship-name="getShipName"
          @toggle-minimize="toggleMinimize"
          @request-reset-area="resetAreaTarget = $event"
          @move-indices="handleAssignOrMove"
          @remove-indices="handleRemoveIndices"
          @save-memo="handleSaveMemo"
          @hover-ship="showTooltipAt"
          @leave-ship="clearTooltip"
        />
      </div>
    </div>

    <!-- Saved deck sync & check drawer -->
    <AreaDeckSyncDrawer
      v-model:open="deckDrawerOpen"
      :ship-stock="activeShipStock"
      :memo-map="memoMap"
      :read-only="readOnly"
      :get-ship-name="getShipName"
      @apply-updates="handleDeckUpdates"
    />

    <!-- Export / Capture dialog -->
    <AreaExportDialog
      v-model:open="exportDialogOpen"
      :groups="allBoardGroups"
      :memo-map="memoMap"
      :get-ship-name="getShipName"
    />

    <!-- Confirm single area reset -->
    <UiDialog
      :open="resetAreaTarget !== null"
      :title="String(t('Common.確認'))"
      class="w-[min(92vw,24rem)]"
      @update:open="(val) => { if (!val) resetAreaTarget = null; }"
    >
      <p class="text-xs text-text-primary">
        {{ t('Database.解散します。よろしいですか？') }}
      </p>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="resetAreaTarget = null">
          {{ t('Common.戻る') }}
        </UiButton>
        <UiButton variant="danger" size="sm" @click="confirmResetArea">
          {{ t('Database.解散') }}
        </UiButton>
      </template>
    </UiDialog>

    <!-- Confirm reset all areas -->
    <UiDialog
      v-model:open="resetAllOpen"
      :title="String(t('Database.お札一斉解除'))"
      class="w-[min(92vw,26rem)]"
    >
      <div class="space-y-3 text-xs">
        <p class="text-text-primary">{{ t('Database.札を解除します。よろしいですか？') }}</p>
        <UiSwitch
          v-model="clearMemosOnResetAll"
          :label="String(t('UI.札名・メモもあわせてクリアする'))"
        />
      </div>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="resetAllOpen = false">
          {{ t('Common.戻る') }}
        </UiButton>
        <UiButton variant="danger" size="sm" @click="confirmResetAll">
          {{ t('Database.解除') }}
        </UiButton>
      </template>
    </UiDialog>

    <!-- Single floating ship tooltip -->
    <Teleport to="body">
      <div
        v-if="tooltipVisible && tooltipShip.data.id"
        ref="tooltipElRef"
        class="pointer-events-none fixed z-50"
        :style="tooltipStyle"
      >
        <div class="rounded-lg border border-border-strong bg-surface p-2 shadow-2xl">
          <ShipTooltip :ship="tooltipShip" />
        </div>
      </div>
    </Teleport>
  </div>
</template>
