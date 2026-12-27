<script setup lang="ts">
import { useVirtualizer } from '@tanstack/vue-virtual';
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot, type PopoverAnchorProps } from 'reka-ui';
import { computed, nextTick, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import IconArrowDown from '~icons/mdi/arrow-down';
import IconArrowUp from '~icons/mdi/arrow-up';
import IconSort from '~icons/mdi/sort';
import ItemMaster from '@/classes/item/itemMaster';
import {
  getPickerNumericStatus,
  getPickerStatusLabelKey,
  groupEntriesByApiType,
  ITEM_PICKER_TEXT_STATUS_KEYS,
  type ItemPickerEntry,
  type ItemPickerViewContext,
} from '@/composables/itemPickerFilter';
import { UiButton, UiPopover } from '@/components/ui';
import ItemPickerGridCell from './ItemPickerGridCell.vue';
import ItemPickerRow from './ItemPickerRow.vue';
import ItemPickerSortPanel from './ItemPickerSortPanel.vue';

interface Props {
  entries: ItemPickerEntry[];
  viewStatus: string[];
  slotCount: number;
  sortKey: string;
  isDesc: boolean;
  multiLine: boolean;
  isStockOnly: boolean;
  isReadonlyStock: boolean;
  isEnemyMode: boolean;
  isAirbaseMode: boolean;
  isShipMode: boolean;
  isAircraftMode: boolean;
  isBatchMode: boolean;
  batchMax: number;
  isCheckedOnly: boolean;
  sortExcludeSynergyStatus: boolean;
  highlightHighAirRaidRockets: boolean;
  hasActiveFilter: boolean;
  needTrans: boolean;
  isMobile: boolean;
  tooltipDisabled: boolean;
  tooltipDelay: number;
  selectedEntry: ItemPickerEntry | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  toggleSort: [key: string];
  selectSort: [key: string];
  changeSortOrder: [isDesc: boolean];
  resetSort: [];
  select: [entry: ItemPickerEntry, event: MouseEvent];
  preview: [entry: ItemPickerEntry];
  compare: [entry: ItemPickerEntry];
  changeRemodel: [entry: ItemPickerEntry, remodel: number];
  copyName: [name: string];
  resetFilters: [];
}>();

const GRID_COLUMNS = 3;

const { t } = useI18n();
const scrollEl = ref<HTMLElement | null>(null);
const sortOpen = ref(false);

const contextMenu = shallowRef<{ entry: ItemPickerEntry; x: number; y: number } | null>(null);
const contextMenuOpen = ref(false);

const contextAnchor = computed<PopoverAnchorProps['reference']>(() => {
  const ctx = contextMenu.value;
  if (!ctx) return undefined;
  const { x, y } = ctx;
  return {
    getBoundingClientRect: () => ({
      x,
      y,
      top: y,
      left: x,
      right: x,
      bottom: y,
      width: 0,
      height: 0,
      toJSON: () => ({}),
    }) as DOMRect,
  };
});

type VirtualRow =
  | { kind: 'single'; entry: ItemPickerEntry; key: string }
  | { kind: 'header'; title: string; key: string }
  | { kind: 'grid'; items: ItemPickerEntry[]; key: string };

const virtualRows = computed<VirtualRow[]>(() => {
  if (!props.multiLine || props.isMobile) {
    return props.entries.map((entry) => ({ kind: 'single', entry, key: `s-${entryKey(entry)}` }));
  }

  const groups = groupEntriesByApiType(props.entries);
  const rows: VirtualRow[] = [];
  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    rows.push({ kind: 'header', title: t(`EType.${group.typeName}`), key: `h-${group.typeId}` });
    for (let j = 0; j < group.items.length; j += GRID_COLUMNS) {
      rows.push({ kind: 'grid', items: group.items.slice(j, j + GRID_COLUMNS), key: `g-${group.typeId}-${j}` });
    }
  }
  return rows;
});

const virtualizer = useVirtualizer(computed(() => {
  const singleHeight = props.isMobile ? 52 : 34;
  return {
    count: virtualRows.value.length,
    getScrollElement: () => scrollEl.value,
    estimateSize: (index: number) => {
      const kind = virtualRows.value[index]?.kind;
      if (kind === 'header') return 26;
      return kind === 'grid' ? 36 : singleHeight;
    },
    // 行数が同じまま見出しの位置だけ変わったときも行の高さを計算し直させるため、毎回新しい関数を渡す
    getItemKey: (index: number) => virtualRows.value[index]?.key ?? index,
    overscan: 10,
  };
}));

const visibleRows = computed(() => (
  virtualizer.value.getVirtualItems().flatMap((v) => {
    const row = virtualRows.value[v.index];
    return row ? [{ row, size: v.size, start: v.start }] : [];
  })
));

const barKey = computed(() => {
  if (props.isCheckedOnly) return '';
  if (props.sortKey && !ITEM_PICKER_TEXT_STATUS_KEYS.has(props.sortKey)) return props.sortKey;
  const first = props.viewStatus[0];
  return first && !ITEM_PICKER_TEXT_STATUS_KEYS.has(first) ? first : '';
});

const barMaxValue = computed(() => {
  if (!barKey.value) return 0;
  let max = 0;
  for (let i = 0; i < props.entries.length; i += 1) {
    max = Math.max(max, getPickerNumericStatus(props.entries[i], barKey.value, props.isAircraftMode));
  }
  return max;
});

const viewContext = computed<ItemPickerViewContext>(() => ({
  viewStatus: props.viewStatus,
  sortKey: props.sortKey,
  barKey: barKey.value,
  barMaxValue: barMaxValue.value,
  isStockOnly: props.isStockOnly,
  isEnemyMode: props.isEnemyMode,
  isAirbaseMode: props.isAirbaseMode,
  isShipMode: props.isShipMode,
  isAircraftMode: props.isAircraftMode,
  isBatchMode: props.isBatchMode,
  batchMax: props.batchMax,
  isCheckedOnly: props.isCheckedOnly,
  sortExcludeSynergyStatus: props.sortExcludeSynergyStatus,
  highlightHighAirRaidRockets: props.highlightHighAirRaidRockets,
  needTrans: props.needTrans,
  tooltipDisabled: props.tooltipDisabled || contextMenuOpen.value,
  tooltipDelay: props.tooltipDelay,
}));

function entryKey(entry: ItemPickerEntry): string {
  return `${entry.item.data.id}-${entry.remodel}`;
}

function isSelected(entry: ItemPickerEntry): boolean {
  return props.selectedEntry !== null && entryKey(props.selectedEntry) === entryKey(entry);
}

function openWiki(entry: ItemPickerEntry): void {
  if (entry.item.data.isEnemyItem) return;
  window.open(ItemMaster.getWikiURL(entry.item.data), '_blank', 'noopener,noreferrer');
}

async function openContextMenu(entry: ItemPickerEntry, x: number, y: number): Promise<void> {
  if (contextMenuOpen.value) {
    contextMenuOpen.value = false;
    await nextTick();
  }
  contextMenu.value = { entry, x, y };
  await nextTick();
  contextMenuOpen.value = true;
}

function closeContextMenu(): void {
  contextMenuOpen.value = false;
}

function handleMenuOpenChange(open: boolean): void {
  contextMenuOpen.value = open;
  if (!open) contextMenu.value = null;
}
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-1 flex-col">
    <!-- Single-line table header (PC) -->
    <div
      v-if="!props.multiLine && !props.isMobile && props.entries.length > 0"
      class="flex shrink-0 items-center border-b border-border-strong bg-elevated py-1 pl-3.5 pr-6 text-[10px] font-medium text-text-secondary"
    >
      <UiPopover v-model:open="sortOpen" align="start" side="bottom" class="w-72">
        <template #trigger>
          <button
            type="button"
            class="mr-1.5 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-subtle hover:text-text-primary"
            :class="props.sortKey ? 'text-accent' : ''"
            :aria-label="t('Common.ソート')"
            :title="t('Common.ソート')"
          >
            <IconSort class="h-4 w-4" />
          </button>
        </template>
        <ItemPickerSortPanel
          :sort-key="props.sortKey"
          :is-desc="props.isDesc"
          @select="(key) => emit('selectSort', key)"
          @change-order="(isDesc) => emit('changeSortOrder', isDesc)"
          @reset="emit('resetSort')"
        />
      </UiPopover>
      <button
        type="button"
        class="flex min-w-0 flex-1 cursor-pointer items-center gap-1 text-left hover:text-text-primary"
        @click="emit('toggleSort', 'name')"
      >
        <span>{{ t('Common.装備名称') }}</span>
        <template v-if="props.sortKey === 'name'">
          <component :is="props.isDesc ? IconArrowDown : IconArrowUp" class="h-3 w-3 text-accent" />
        </template>
      </button>

      <div v-if="props.isBatchMode" class="w-12 shrink-0"></div>
      <div v-if="props.isStockOnly" class="w-9 shrink-0"></div>
      <div v-if="props.isStockOnly && !props.isEnemyMode" class="w-9 shrink-0 text-right">{{ t('ItemList.所持') }}</div>

      <button
        v-for="col in props.viewStatus"
        :key="col"
        type="button"
        class="flex w-16 shrink-0 cursor-pointer items-center justify-end gap-0.5 text-right hover:text-text-primary"
        :class="props.sortKey === col ? 'font-semibold text-accent' : ''"
        @click="emit('toggleSort', col)"
      >
        <component :is="props.isDesc ? IconArrowDown : IconArrowUp" v-if="props.sortKey === col" class="h-3 w-3 shrink-0" />
        <span class="truncate">{{ t(getPickerStatusLabelKey(col)) }}</span>
        <span
          v-if="(col === 'airPower' || col === 'defenseAirPower') && props.slotCount > 0"
          class="text-[9px] text-text-muted tabular-nums"
        >
          ({{ props.slotCount }})
        </span>
      </button>
    </div>

    <!-- Empty state -->
    <div v-if="props.entries.length === 0" class="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-xs text-text-muted">
      <p>{{ t('Common.探したけど見つからなかったよ') }}</p>
      <UiButton v-if="props.hasActiveFilter" variant="secondary" size="sm" @click="emit('resetFilters')">
        {{ t('ItemList.条件をリセット') }}
      </UiButton>
    </div>

    <!-- Virtualized scroll container -->
    <div v-else ref="scrollEl" class="min-h-0 flex-1 overflow-y-auto px-2 py-1">
      <div class="relative w-full" :style="{ height: `${virtualizer.getTotalSize()}px` }">
        <div
          v-for="{ row, size, start } in visibleRows"
          :key="row.key"
          class="absolute left-0 top-0 w-full"
          :style="{ height: `${size}px`, transform: `translateY(${start}px)` }"
        >
          <div v-if="row.kind === 'header'" class="flex h-full items-center gap-2 px-1 text-[10px] font-semibold text-text-muted">
            <span class="shrink-0">{{ row.title }}</span>
            <span class="h-px flex-1 bg-border-subtle"></span>
          </div>
          <div v-else-if="row.kind === 'grid'" class="grid h-full grid-cols-3 gap-1 py-0.5">
            <ItemPickerGridCell
              v-for="entry in row.items"
              :key="entryKey(entry)"
              :entry="entry"
              :context="viewContext"
              :is-selected="isSelected(entry)"
              @select="(event) => emit('select', entry, event)"
              @preview="emit('preview', entry)"
              @menu="(x, y) => openContextMenu(entry, x, y)"
            />
          </div>
          <ItemPickerRow
            v-else
            :entry="row.entry"
            :context="viewContext"
            :is-mobile="props.isMobile"
            :is-selected="isSelected(row.entry)"
            @select="(event) => emit('select', row.entry, event)"
            @preview="emit('preview', row.entry)"
            @menu="(x, y) => openContextMenu(row.entry, x, y)"
          />
        </div>
      </div>
    </div>

    <p v-if="!props.isMobile" class="shrink-0 border-t border-border-subtle px-3 py-1 text-[10px] text-text-muted">
      {{ t('UI.Ctrlキー + 装備をクリックでwikiを展開します。') }}
    </p>

    <!-- Single shared context menu anchored to right-click cursor position -->
    <PopoverRoot :open="contextMenuOpen" @update:open="handleMenuOpenChange">
      <PopoverAnchor :reference="contextAnchor" />
      <PopoverPortal>
        <PopoverContent
          v-if="contextMenu"
          side="bottom"
          align="start"
          :side-offset="4"
          :avoid-collisions="true"
          fallback-axis-side-direction="end"
          :collision-padding="8"
          sticky="always"
          class="ui-popover origin-[var(--reka-popover-content-transform-origin)] z-[60] w-44 max-h-[calc(100vh-16px)] max-w-[calc(100vw-16px)] overflow-y-auto rounded-lg border border-border-strong bg-elevated p-1 text-text-primary shadow-xl focus:outline-none"
        >
          <div class="flex flex-col text-[11px]" @click.stop>
            <button
              type="button"
              class="cursor-pointer rounded px-2 py-1.5 text-left hover:bg-subtle disabled:opacity-40"
              :disabled="!props.isAirbaseMode && !props.isShipMode"
              @click="emit('compare', contextMenu.entry); closeContextMenu()"
            >
              {{ t('ItemList.装備比較') }}
            </button>
            <button
              type="button"
              class="cursor-pointer rounded px-2 py-1.5 text-left hover:bg-subtle"
              @click="emit('select', contextMenu.entry, $event); closeContextMenu()"
            >
              {{ t('Common.配備') }}
            </button>
            <div v-if="props.isStockOnly && !props.isReadonlyStock" class="border-y border-border-subtle py-1">
              <div class="px-2 pb-1 text-[10px] text-text-muted">{{ t('ItemList.改修値変更') }}</div>
              <div class="grid grid-cols-6 gap-0.5 px-1">
                <button
                  v-for="r in 11"
                  :key="r - 1"
                  type="button"
                  class="h-6 cursor-pointer rounded text-[10px] text-remodel hover:bg-subtle tabular-nums"
                  @click="emit('changeRemodel', contextMenu.entry, r - 1); closeContextMenu()"
                >
                  {{ r - 1 }}
                </button>
              </div>
            </div>
            <button
              type="button"
              class="cursor-pointer rounded px-2 py-1.5 text-left hover:bg-subtle"
              @click="emit('copyName', contextMenu.entry.item.data.name); closeContextMenu()"
            >
              {{ t('ItemList.装備名コピー') }}
            </button>
            <button
              type="button"
              class="cursor-pointer rounded px-2 py-1.5 text-left hover:bg-subtle disabled:opacity-40"
              :disabled="contextMenu.entry.item.data.isEnemyItem"
              @click="openWiki(contextMenu.entry); closeContextMenu()"
            >
              {{ t('ItemList.wikiを開く') }}
            </button>
            <button
              type="button"
              class="cursor-pointer rounded border-t border-border-subtle px-2 py-1.5 text-left text-text-muted hover:bg-subtle hover:text-text-primary"
              @click="closeContextMenu()"
            >
              {{ t('ItemList.メニューを閉じる') }}
            </button>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>
