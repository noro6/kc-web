<script setup lang="ts" generic="TData extends RowData">
import { computed, ref, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useVirtualizer } from '@tanstack/vue-virtual';
import {
  FlexRender,
  useTable,
  type PaginationState,
  type RowData,
  type SortingState,
  type Updater,
} from '@tanstack/vue-table';
import IconArrowDown from '~icons/mdi/arrow-down';
import IconArrowUp from '~icons/mdi/arrow-up';
import IconChevronDoubleLeft from '~icons/mdi/chevron-double-left';
import IconChevronDoubleRight from '~icons/mdi/chevron-double-right';
import IconChevronLeft from '~icons/mdi/chevron-left';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconUnfoldMoreHorizontal from '~icons/mdi/unfold-more-horizontal';
import { cn } from '@/lib/utils';
import {
  uiDataTableFeatures,
  type UiDataTableColumn,
  type UiDataTableColumnMeta,
} from './dataTableTypes';
import UiButton from './UiButton.vue';

interface Props {
  data: readonly TData[];
  columns: readonly UiDataTableColumn<TData>[];
  sorting?: SortingState;
  initialSorting?: SortingState;
  globalFilter?: string;
  resetPageKey?: string | number;
  pageSize?: number;
  pageSizeOptions?: number[];
  showFirstLastPage?: boolean;
  maxHeight?: string;
  virtualized?: boolean;
  estimatedRowHeight?: number;
  stickyHeader?: boolean;
  compact?: boolean;
  emptyText?: string;
  rowClass?: (row: TData) => string | undefined;
  getRowId?: (originalRow: TData, index: number) => string;
}

const props = withDefaults(defineProps<Props>(), {
  sorting: undefined,
  initialSorting: () => [],
  globalFilter: '',
  resetPageKey: undefined,
  pageSize: 0,
  pageSizeOptions: () => [25, 50, 100],
  showFirstLastPage: false,
  maxHeight: '',
  virtualized: false,
  estimatedRowHeight: 36,
  stickyHeader: true,
  compact: true,
  emptyText: '',
  rowClass: undefined,
  getRowId: undefined,
});

const emit = defineEmits<{
  'update:sorting': [value: SortingState];
  'row-click': [row: TData, event: MouseEvent];
}>();

const { t } = useI18n();
const scrollContainerRef = ref<HTMLElement | null>(null);

const internalSorting = ref<SortingState>(props.initialSorting.slice());
const internalPageSize = ref(props.pageSize > 0 ? props.pageSize : 25);
const internalPageIndex = ref(0);

watch(
  () => props.pageSize,
  (nextSize) => {
    if (nextSize > 0) {
      internalPageSize.value = nextSize;
      internalPageIndex.value = 0;
    }
  },
);

watch(
  () => props.globalFilter,
  () => {
    internalPageIndex.value = 0;
  },
);

watch(
  () => props.resetPageKey,
  () => {
    internalPageIndex.value = 0;
  },
);

watch(
  () => props.sorting,
  (next, prev) => {
    if (next !== prev) {
      internalPageIndex.value = 0;
    }
  },
  { deep: true },
);

const isPaginated = computed(() => props.pageSize > 0);
const activeSorting = computed<SortingState>(() =>
  props.sorting !== undefined ? props.sorting : internalSorting.value,
);

const activePagination = computed<PaginationState>(() => {
  if (!isPaginated.value || internalPageSize.value <= 0) {
    return {
      pageIndex: 0,
      pageSize: Math.max(props.data.length, 1),
    };
  }
  return {
    pageIndex: internalPageIndex.value,
    pageSize: internalPageSize.value,
  };
});

const dataRef = toRef(props, 'data');
const columnsRef = toRef(props, 'columns');
const tableState = computed(() => ({
  sorting: activeSorting.value,
  globalFilter: props.globalFilter,
  pagination: activePagination.value,
}));

function resolveUpdater<T>(updater: Updater<T>, prev: T): T {
  return typeof updater === 'function' ? (updater as (old: T) => T)(prev) : updater;
}

const table = useTable({
  features: uiDataTableFeatures,
  data: dataRef,
  columns: columnsRef,
  autoResetPageIndex: false,
  getRowId: props.getRowId,
  state: tableState,
  onSortingChange: (updater) => {
    const next = resolveUpdater(updater, activeSorting.value);
    if (props.sorting === undefined) {
      internalSorting.value = next;
    }
    emit('update:sorting', next);
    internalPageIndex.value = 0;
  },
  onPaginationChange: (updater) => {
    if (!isPaginated.value || internalPageSize.value <= 0) return;
    const next = resolveUpdater(updater, activePagination.value);
    internalPageIndex.value = next.pageIndex;
    internalPageSize.value = next.pageSize;
  },
});

const headerGroups = computed(() => table.getHeaderGroups());
const rows = computed(() => table.getRowModel().rows);
const totalFilteredRows = computed(() => table.getPrePaginatedRowModel().rows.length);
const pageCount = computed(() => Math.max(1, table.getPageCount()));

watch(pageCount, (nextCount) => {
  if (internalPageIndex.value >= nextCount) {
    internalPageIndex.value = Math.max(0, nextCount - 1);
  }
});

watch([internalPageIndex, internalPageSize], () => {
  if (scrollContainerRef.value) {
    scrollContainerRef.value.scrollTop = 0;
  }
});

const rowVirtualizer = useVirtualizer(
  computed(() => ({
    count: props.virtualized ? rows.value.length : 0,
    getScrollElement: () => scrollContainerRef.value,
    estimateSize: () => props.estimatedRowHeight,
    overscan: 8,
    getItemKey: (index: number) => rows.value[index]?.id ?? index,
  })),
);

const virtualItems = computed(() => (props.virtualized ? rowVirtualizer.value.getVirtualItems() : []));
const paddingTop = computed(() => {
  if (!props.virtualized || !virtualItems.value.length) return 0;
  return virtualItems.value[0].start;
});
const paddingBottom = computed(() => {
  if (!props.virtualized || !virtualItems.value.length) return 0;
  const total = rowVirtualizer.value.getTotalSize();
  const lastEnd = virtualItems.value[virtualItems.value.length - 1].end;
  return Math.max(0, total - lastEnd);
});

const displayedRows = computed(() => {
  if (!props.virtualized) return rows.value;
  return virtualItems.value
    .map((vi) => rows.value[vi.index])
    .filter((row): row is (typeof rows.value)[number] => Boolean(row));
});

const visibleColumnCount = computed(() =>
  headerGroups.value[headerGroups.value.length - 1]?.headers.length ?? 1,
);

const pageRangeText = computed(() => {
  const total = totalFilteredRows.value;
  if (total === 0) return '0 / 0';
  if (internalPageSize.value <= 0) {
    return `1–${total.toLocaleString()} / ${total.toLocaleString()}`;
  }
  const start = internalPageIndex.value * internalPageSize.value + 1;
  const end = Math.min(total, start + rows.value.length - 1);
  return `${start.toLocaleString()}–${end.toLocaleString()} / ${total.toLocaleString()}`;
});

function getMeta(meta: unknown): UiDataTableColumnMeta {
  return (meta ?? {}) as UiDataTableColumnMeta;
}

function alignClass(align?: 'left' | 'center' | 'right'): string {
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

function handlePageSizeSelect(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value);
  if (Number.isFinite(value) && (value > 0 || value === -1)) {
    internalPageSize.value = value;
    internalPageIndex.value = 0;
  }
}

function prevPage(): void {
  if (internalPageIndex.value > 0) {
    internalPageIndex.value -= 1;
  }
}

function nextPage(): void {
  if (internalPageIndex.value + 1 < pageCount.value) {
    internalPageIndex.value += 1;
  }
}
</script>

<template>
  <div class="flex min-w-0 flex-col rounded-xl border border-border-subtle bg-surface">
    <div v-if="$slots.toolbar" class="border-b border-border-subtle px-3 py-2">
      <slot name="toolbar" />
    </div>

    <div
      ref="scrollContainerRef"
      class="min-w-0 overflow-auto"
      :style="props.maxHeight ? { maxHeight: props.maxHeight } : undefined"
    >
      <table class="w-full border-collapse text-xs text-text-primary">
        <thead
          :class="cn(
            'bg-subtle/90 text-[11px] font-medium text-text-secondary',
            props.stickyHeader && 'sticky top-0 z-10 backdrop-blur-xs',
          )"
        >
          <tr v-for="group in headerGroups" :key="group.id" class="border-b border-border-subtle">
            <th
              v-for="header in group.headers"
              :key="header.id"
              :colspan="header.colSpan"
              :style="getMeta(header.column.columnDef.meta).width ? { width: getMeta(header.column.columnDef.meta).width } : undefined"
              :class="cn(
                'select-none whitespace-nowrap font-medium',
                props.compact ? 'px-2.5 py-1.5' : 'px-3 py-2',
                alignClass(getMeta(header.column.columnDef.meta).align),
                getMeta(header.column.columnDef.meta).numeric && 'tabular-nums',
                header.column.getCanSort() && 'cursor-pointer transition-colors hover:bg-accent-soft/60 hover:text-text-primary',
                getMeta(header.column.columnDef.meta).headerClass,
              )"
              @click="header.column.getCanSort() ? header.column.getToggleSortingHandler()?.($event) : undefined"
            >
              <span
                v-if="!header.isPlaceholder"
                :class="cn(
                  'inline-flex items-center gap-1',
                  getMeta(header.column.columnDef.meta).align === 'right' && 'justify-end',
                  getMeta(header.column.columnDef.meta).align === 'center' && 'justify-center',
                )"
              >
                <FlexRender :header="header" />
                <template v-if="header.column.getCanSort()">
                  <IconArrowUp
                    v-if="header.column.getIsSorted() === 'asc'"
                    class="h-3.5 w-3.5 shrink-0 text-accent"
                  />
                  <IconArrowDown
                    v-else-if="header.column.getIsSorted() === 'desc'"
                    class="h-3.5 w-3.5 shrink-0 text-accent"
                  />
                  <IconUnfoldMoreHorizontal
                    v-else
                    class="h-3.5 w-3.5 shrink-0 opacity-40"
                  />
                </template>
              </span>
            </th>
          </tr>
        </thead>

        <tbody class="divide-y divide-border-subtle/70">
          <tr v-if="!rows.length">
            <td :colspan="visibleColumnCount" class="px-4 py-8 text-center text-xs text-text-muted">
              <slot name="empty">
                {{ props.emptyText || t('UI.データがありません') }}
              </slot>
            </td>
          </tr>

          <template v-else>
            <tr v-if="props.virtualized && paddingTop > 0" aria-hidden="true">
              <td :colspan="visibleColumnCount" :style="{ height: `${paddingTop}px`, padding: 0, border: 0 }"></td>
            </tr>

            <tr
              v-for="row in displayedRows"
              :key="row.id"
              :class="cn(
                'group/row transition-colors hover:bg-row-hover',
                props.rowClass?.(row.original),
              )"
              @click="emit('row-click', row.original, $event)"
            >
              <td
                v-for="cell in row.getAllCells()"
                :key="cell.id"
                :style="getMeta(cell.column.columnDef.meta).getCellStyle?.(row.original)"
                :class="cn(
                  props.compact ? 'px-2.5 py-1.5' : 'px-3 py-2',
                  alignClass(getMeta(cell.column.columnDef.meta).align),
                  getMeta(cell.column.columnDef.meta).numeric && 'tabular-nums',
                  getMeta(cell.column.columnDef.meta).cellClass,
                )"
              >
                <FlexRender :cell="cell" />
              </td>
            </tr>

            <tr v-if="props.virtualized && paddingBottom > 0" aria-hidden="true">
              <td :colspan="visibleColumnCount" :style="{ height: `${paddingBottom}px`, padding: 0, border: 0 }"></td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>

    <div
      v-if="isPaginated || $slots.footer"
      class="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle px-3 py-2 text-[11px] text-text-secondary"
    >
      <slot name="footer">
        <div class="flex items-center gap-2">
          <span class="tabular-nums">{{ pageRangeText }}</span>
          <select
            :value="internalPageSize"
            class="h-6 rounded border border-border-strong bg-elevated px-1.5 text-[11px] text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
            @change="handlePageSizeSelect"
          >
            <option v-for="size in props.pageSizeOptions" :key="size" :value="size">
              {{ size <= 0 ? t('UI.全件表示') : `${size} / page` }}
            </option>
          </select>
        </div>

        <div class="flex items-center gap-1">
          <UiButton
            v-if="props.showFirstLastPage"
            variant="outline"
            size="icon"
            class="h-6 w-6"
            :aria-label="t('UI.最初のページ')"
            :disabled="internalPageIndex <= 0"
            @click="internalPageIndex = 0"
          >
            <IconChevronDoubleLeft class="h-3.5 w-3.5" />
          </UiButton>
          <UiButton
            variant="outline"
            size="icon"
            class="h-6 w-6"
            :disabled="internalPageIndex <= 0"
            @click="prevPage"
          >
            <IconChevronLeft class="h-3.5 w-3.5" />
          </UiButton>
          <span class="min-w-12 text-center tabular-nums">
            {{ internalPageIndex + 1 }} / {{ pageCount }}
          </span>
          <UiButton
            variant="outline"
            size="icon"
            class="h-6 w-6"
            :disabled="internalPageIndex + 1 >= pageCount"
            @click="nextPage"
          >
            <IconChevronRight class="h-3.5 w-3.5" />
          </UiButton>
          <UiButton
            v-if="props.showFirstLastPage"
            variant="outline"
            size="icon"
            class="h-6 w-6"
            :aria-label="t('UI.最後のページ')"
            :disabled="internalPageIndex + 1 >= pageCount"
            @click="internalPageIndex = pageCount - 1"
          >
            <IconChevronDoubleRight class="h-3.5 w-3.5" />
          </UiButton>
        </div>
      </slot>
    </div>
  </div>
</template>
