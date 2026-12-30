<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SortingState } from '@tanstack/vue-table';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';
import type { AnalyzeItemV2, AnalyzeResultV2 } from '@/classes/saveData/userStockShare';
import { hasAnyOwnedItem } from '@/classes/fleet/fleetStaticsHelper';
import {
  UiButton,
  UiCard,
  UiDataTable,
  UiInput,
  UiSelect,
  type SelectOption,
  type UiDataTableColumn,
} from '@/components/ui';
import { buildHeatCellStyle, createNameComparator } from '@/lib/staticsUiHelper';
import { assetUrl } from '@/lib/utils';

type PracticalFilter = 'all' | 'remodelable' | 'owned' | 'unowned' | 'ownedNotMax' | 'ownedHasMax';

interface MyItemSummary {
  total: number;
  maxStar: number;
  maxStarCount: number;
  num: number[];
}

interface ItemTableRow {
  master: ItemMaster;
  name: string;
  stat: AnalyzeItemV2;
  ownRate: number;
  multiRate: number;
  ownerAvg: number;
  hasRemodelData: boolean;
  avgRemodel: number | null;
  lv6PlusRate: number | null;
  maxStarRate: number | null;
  topMaxStarRate: number | null;
  remodelTotalCount: number;
  remodelAvgCount: number;
  remodelMaxCount: number;
  mySummary: MyItemSummary | null;
  myRemodelCount: number;
}

interface Props {
  analyzeResult: AnalyzeResultV2;
  itemMasterMap: Map<number, ItemMaster>;
  itemStock: readonly ItemStock[];
  needTrans?: boolean;
  isNotJapanese?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  needTrans: false,
  isNotJapanese: false,
});

const emit = defineEmits<{
  'open-detail': [payload: { mode: 'orig' | 'ship' | 'item'; id: number; level?: number }];
}>();

const { t, locale } = useI18n();

const keyword = ref('');
const practicalFilter = ref<PracticalFilter>('all');
const selectedTypeIds = ref<number[]>([]);
const selectedRemodel = ref(-1);
const sorting = ref<SortingState>([{ id: 'ownRate', desc: true }]);

const itemTypes = computed(() => Const.ITEM_TYPES_ALT.map((d) => ({ id: d.id, types: d.types })));
const hasMyItems = computed(() => hasAnyOwnedItem(props.itemStock));
const hasActiveFilters = computed(() =>
  Boolean(keyword.value || selectedTypeIds.value.length || practicalFilter.value !== 'all' || selectedRemodel.value !== -1),
);

const selectedApiTypeSet = computed<Set<number> | null>(() => {
  if (!selectedTypeIds.value.length) return null;
  const set = new Set<number>();
  for (let i = 0; i < selectedTypeIds.value.length; i += 1) {
    const found = itemTypes.value.find((it) => it.id === selectedTypeIds.value[i]);
    if (found) {
      for (let j = 0; j < found.types.length; j += 1) set.add(found.types[j]);
    }
  }
  return set;
});

const myItemMap = computed(() => {
  const map = new Map<number, MyItemSummary>();
  for (let i = 0; i < props.itemStock.length; i += 1) {
    const st = props.itemStock[i];
    let total = 0;
    let maxStar = 0;
    for (let r = 0; r <= 10; r += 1) {
      const cnt = st.num[r] || 0;
      if (cnt > 0) {
        total += cnt;
        maxStar = r;
      }
    }
    map.set(st.id, {
      total,
      maxStar,
      maxStarCount: st.num[10] || 0,
      num: st.num,
    });
  }
  return map;
});

const practicalFilterOptions = computed<SelectOption[]>(() => {
  const opts: SelectOption[] = [
    { value: 'all', label: String(t('Database.絞込_すべて')) },
    { value: 'remodelable', label: String(t('Database.絞込_改修実績あり')) },
  ];
  if (hasMyItems.value) {
    opts.push(
      { value: 'owned', label: String(t('Database.絞込_所持済み')) },
      { value: 'unowned', label: String(t('Database.絞込_未所持のみ')) },
      { value: 'ownedNotMax', label: String(t('Database.絞込_所持済未★10')) },
      { value: 'ownedHasMax', label: String(t('Database.絞込_★10所持済')) },
    );
  }
  return opts;
});

const remodelOptions = computed<SelectOption[]>(() => {
  const opts: SelectOption[] = [{ value: '-1', label: String(t('Database.全体分析')) }];
  for (let r = 0; r <= 10; r += 1) {
    opts.push({ value: String(r), label: `★+${r}` });
  }
  return opts;
});

const totalCount = computed(() => props.analyzeResult.items.length);

const filteredRows = computed<ItemTableRow[]>(() => {
  const base = Math.max(1, props.analyzeResult.meta.itemCount);
  const kw = keyword.value.trim().toLowerCase();
  const r = selectedRemodel.value;
  const rows: ItemTableRow[] = [];

  for (let i = 0; i < props.analyzeResult.items.length; i += 1) {
    const stat = props.analyzeResult.items[i];
    const master = props.itemMasterMap.get(stat.i);
    if (!master || master.isEnemyItem) continue;
    if (selectedApiTypeSet.value && !selectedApiTypeSet.value.has(master.apiTypeId)) continue;

    const name = props.needTrans ? String(t(master.name)) : master.name;
    if (kw && !name.toLowerCase().includes(kw) && !master.name.toLowerCase().includes(kw)) continue;

    const hasRemodelData = Boolean(stat.rm || stat.ar !== undefined);
    const mySummary = myItemMap.value.get(master.id) || null;
    const ownedTotal = mySummary?.total ?? 0;

    if (practicalFilter.value === 'remodelable' && !hasRemodelData && !master.canRemodel) continue;
    if (practicalFilter.value === 'owned' && ownedTotal <= 0) continue;
    if (practicalFilter.value === 'unowned' && ownedTotal > 0) continue;
    if (practicalFilter.value === 'ownedNotMax') {
      if (ownedTotal <= 0 || (!hasRemodelData && !master.canRemodel) || (mySummary?.maxStarCount ?? 0) > 0) {
        continue;
      }
    }
    if (practicalFilter.value === 'ownedHasMax' && (mySummary?.maxStarCount ?? 0) <= 0) continue;

    let remodelTotalCount = stat.tc;
    let remodelMaxCount = stat.mx;
    if (r >= 0) {
      remodelTotalCount = stat.rm ? (stat.rm[r] || 0) : (r === 0 ? stat.tc : 0);
      remodelMaxCount = stat.ms ? (stat.ms[r] || 0) : (r === 0 ? stat.mx : 0);
    }
    if (r >= 0 && remodelTotalCount <= 0) continue;
    const myRemodelCount = r >= 0 && mySummary ? (mySummary.num[r] || 0) : 0;

    const multiOwners = stat.cd[1] + stat.cd[2] + stat.cd[3];
    const cohort = props.analyzeResult.topCohort?.items?.[String(stat.i)];
    const hasTopCohort = (props.analyzeResult.topCohort?.itemCount ?? 0) > 0 && cohort !== undefined;

    rows.push({
      master,
      name,
      stat,
      ownRate: (100 * stat.oc) / base,
      multiRate: (100 * multiOwners) / base,
      ownerAvg: stat.tc / Math.max(1, stat.oc),
      hasRemodelData,
      avgRemodel: stat.ar !== undefined ? stat.ar : null,
      lv6PlusRate: stat.ro !== undefined ? (100 * stat.ro[1]) / base : null,
      maxStarRate: stat.ro !== undefined ? (100 * stat.ro[2]) / base : null,
      topMaxStarRate: hasTopCohort && hasRemodelData ? cohort[1] : null,
      remodelTotalCount,
      remodelAvgCount: remodelTotalCount / base,
      remodelMaxCount,
      mySummary,
      myRemodelCount,
    });
  }
  return rows;
});

const resetPageKey = computed(
  () => `${keyword.value}|${practicalFilter.value}|${selectedRemodel.value}|${selectedTypeIds.value.join(',')}`,
);

const compareNames = computed(() => createNameComparator(locale.value));

const columns = computed<UiDataTableColumn<ItemTableRow>[]>(() => {
  const nameCol: UiDataTableColumn<ItemTableRow> = {
    id: 'name',
    accessorKey: 'name',
    sortFn: (a, b) => compareNames.value(a.original.name, b.original.name),
    header: () => String(t('Common.装備名')),
    cell: ({ row }) => {
      const item = row.original;
      return h('div', { class: 'flex min-w-[205px] items-center' }, [
        h('img', {
          src: assetUrl(`img/type/icon${item.master.iconTypeId}.png`),
          alt: '',
          draggable: false,
          loading: 'lazy',
          class: 'mr-2 h-[26px] w-[26px] shrink-0 object-contain',
        }),
        h('span', { class: 'max-w-[220px] truncate text-[11px] font-medium text-text-primary' }, item.name),
        selectedRemodel.value >= 0
          ? h('span', { class: 'ml-1 text-[11px] text-teal-400 tabular-nums' }, `★+${selectedRemodel.value}`)
          : null,
      ]);
    },
    meta: { align: 'left', cellClass: 'py-1 pr-1' },
  };

  if (selectedRemodel.value >= 0) {
    const cols: UiDataTableColumn<ItemTableRow>[] = [
      nameCol,
      {
        id: 'remodelTotalCount',
        accessorKey: 'remodelTotalCount',
        header: () => String(t('Database.総在庫数')),
        cell: ({ row }) => h('span', { class: 'text-[11px] font-medium tabular-nums' }, row.original.remodelTotalCount.toLocaleString()),
        meta: { align: 'right', numeric: true },
      },
      {
        id: 'remodelAvgCount',
        accessorKey: 'remodelAvgCount',
        header: () => String(t('Database.平均所持数')),
        cell: ({ row }) => h('span', { class: 'text-[11px] tabular-nums' }, row.original.remodelAvgCount.toFixed(2)),
        meta: { align: 'right', numeric: true },
      },
      {
        id: 'remodelMaxCount',
        accessorKey: 'remodelMaxCount',
        header: () => String(t('Database.最多所持数')),
        cell: ({ row }) => h('span', { class: 'text-[11px] tabular-nums' }, row.original.remodelMaxCount.toLocaleString()),
        meta: { align: 'right', numeric: true },
      },
    ];
    if (hasMyItems.value) {
      cols.push({
        id: 'myRemodelCount',
        accessorKey: 'myRemodelCount',
        header: () => String(t('Database.あなたの所持')),
        cell: ({ row }) => {
          const cnt = row.original.myRemodelCount;
          return h(
            'span',
            { class: `text-[11px] tabular-nums ${cnt > 0 ? 'font-medium text-teal-400' : 'text-text-muted/55'}` },
            String(cnt),
          );
        },
        meta: { align: 'right', numeric: true },
      });
    }
    return cols;
  }

  const cols: UiDataTableColumn<ItemTableRow>[] = [
    nameCol,
    {
      id: 'ownRate',
      accessorKey: 'ownRate',
      header: () => String(t('Database.所持率')),
      cell: ({ row }) => h('span', { class: 'text-[11px] tabular-nums' }, `${row.original.ownRate.toFixed(1)}%`),
      meta: {
        align: 'right',
        numeric: true,
        cellClass: 'min-w-[76px] whitespace-nowrap',
        getCellStyle: (row) => buildHeatCellStyle((row as ItemTableRow).ownRate, 'green'),
      },
    },
    {
      id: 'multiRate',
      accessorKey: 'multiRate',
      header: () => String(t('Database.複数持ち率')),
      cell: ({ row }) => h('span', { class: 'text-[11px] tabular-nums' }, `${row.original.multiRate.toFixed(1)}%`),
      meta: {
        align: 'right',
        numeric: true,
        cellClass: 'min-w-[76px] whitespace-nowrap',
        getCellStyle: (row) => buildHeatCellStyle((row as ItemTableRow).multiRate, 'teal'),
      },
    },
    {
      id: 'ownerAvg',
      accessorKey: 'ownerAvg',
      header: () => String(t('Database.実所持者平均')),
      cell: ({ row }) => h('span', { class: 'text-[11px] tabular-nums' }, row.original.ownerAvg.toFixed(2)),
      meta: { align: 'right', numeric: true },
    },
    {
      id: 'avgRemodel',
      accessorFn: (row) => row.avgRemodel ?? -1,
      header: () => String(t('Database.平均改修値')),
      cell: ({ row }) =>
        row.original.avgRemodel !== null
          ? h('span', { class: 'text-[11px] text-teal-400 tabular-nums' }, `★${row.original.avgRemodel.toFixed(2)}`)
          : h('span', { class: 'text-[11px] text-text-muted/55' }, '-'),
      meta: { align: 'right', numeric: true },
    },
    {
      id: 'lv6PlusRate',
      accessorFn: (row) => row.lv6PlusRate ?? -1,
      header: () => String(t('Database.★6以上所持率')),
      cell: ({ row }) =>
        h('span', { class: 'text-[11px] tabular-nums' }, row.original.lv6PlusRate !== null ? `${row.original.lv6PlusRate.toFixed(1)}%` : '-'),
      meta: {
        align: 'right',
        numeric: true,
        cellClass: 'min-w-[76px] whitespace-nowrap',
        getCellStyle: (row) => {
          const r = (row as ItemTableRow).lv6PlusRate;
          return r !== null ? buildHeatCellStyle(r, 'cyan') : undefined;
        },
      },
    },
    {
      id: 'maxStarRate',
      accessorFn: (row) => row.maxStarRate ?? -1,
      header: () => String(t('Database.★10所持率')),
      cell: ({ row }) =>
        h('span', { class: 'text-[11px] tabular-nums' }, row.original.maxStarRate !== null ? `${row.original.maxStarRate.toFixed(1)}%` : '-'),
      meta: {
        align: 'right',
        numeric: true,
        cellClass: 'min-w-[76px] whitespace-nowrap',
        getCellStyle: (row) => {
          const r = (row as ItemTableRow).maxStarRate;
          return r !== null ? buildHeatCellStyle(r, 'indigo') : undefined;
        },
      },
    },
    {
      id: 'topMaxStarRate',
      accessorFn: (row) => row.topMaxStarRate ?? -1,
      header: () => String(t('Database.上位20%★10所持率')),
      cell: ({ row }) =>
        h('span', { class: 'text-[11px] tabular-nums' }, row.original.topMaxStarRate !== null ? `${row.original.topMaxStarRate.toFixed(1)}%` : '-'),
      meta: {
        align: 'right',
        numeric: true,
        cellClass: 'min-w-[76px] whitespace-nowrap',
        getCellStyle: (row) => {
          const r = (row as ItemTableRow).topMaxStarRate;
          return r !== null ? buildHeatCellStyle(r, 'deep-purple') : undefined;
        },
      },
    },
  ];

  if (hasMyItems.value) {
    cols.push({
      id: 'myTotal',
      enableSorting: false,
      header: () => String(t('Database.あなたの所持')),
      cell: ({ row }) => {
        const s = row.original.mySummary;
        if (s && s.total > 0) {
          return h('div', { class: 'whitespace-nowrap text-[11px] tabular-nums' }, [
            h('span', { class: 'font-medium text-text-primary' }, `x${s.total}`),
            s.maxStar > 0
              ? h('span', { class: 'ml-1 text-teal-400' }, `Max ★+${s.maxStar}`)
              : null,
          ]);
        }
        return h('span', { class: 'text-[11px] text-text-muted/55' }, String(t('Database.未所持')));
      },
      meta: { align: 'right', cellClass: 'whitespace-nowrap' },
    });
  }

  return cols;
});

watch(practicalFilter, (val) => {
  if (selectedRemodel.value === -1 && val === 'ownedNotMax') {
    sorting.value = [{ id: 'topMaxStarRate', desc: true }];
  }
});

watch(selectedRemodel, (val) => {
  sorting.value = [{ id: val === -1 ? 'ownRate' : 'remodelTotalCount', desc: true }];
});

function toggleItemType(id: number): void {
  const pos = selectedTypeIds.value.indexOf(id);
  if (pos >= 0) selectedTypeIds.value.splice(pos, 1);
  else selectedTypeIds.value.push(id);
}

function resetFilters(): void {
  keyword.value = '';
  practicalFilter.value = 'all';
  selectedTypeIds.value = [];
  selectedRemodel.value = -1;
}

function handleRowClick(item: ItemTableRow, event: MouseEvent): void {
  if (event.ctrlKey && !item.master.isEnemyItem) {
    window.open(ItemMaster.getWikiURL(item.master), '_blank', 'noopener,noreferrer');
    return;
  }
  emit('open-detail', { mode: 'item', id: item.master.id });
}
</script>

<template>
  <div>
    <UiCard class="mb-3 p-3">
      <div class="mb-2 flex flex-wrap items-end gap-2">
        <div class="relative min-w-[210px] max-w-[320px] flex-1">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            v-model="keyword"
            :placeholder="t('Database.装備検索プレースホルダ')"
            class="pr-7 pl-7"
          />
          <button
            v-if="keyword"
            type="button"
            class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
            aria-label="クリア"
            @click="keyword = ''"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>

        <div class="w-[210px] max-w-full">
          <div class="mb-0.5 text-[10px] text-text-muted">{{ t('Database.絞り込み条件') }}</div>
          <UiSelect
            :model-value="practicalFilter"
            :options="practicalFilterOptions"
            :aria-label="t('Database.絞り込み条件')"
            @update:model-value="practicalFilter = $event as PracticalFilter"
          />
        </div>

        <div class="w-[150px] max-w-full">
          <div class="mb-0.5 text-[10px] text-text-muted">{{ t('Database.改修値表示') }}</div>
          <UiSelect
            :model-value="String(selectedRemodel)"
            :options="remodelOptions"
            :aria-label="t('Database.改修値表示')"
            @update:model-value="selectedRemodel = Number($event)"
          />
        </div>

        <div class="ml-auto flex items-center gap-1.5 text-[11px] text-text-secondary tabular-nums">
          <span>{{ filteredRows.length }} / {{ totalCount }}</span>
          <UiButton v-if="hasActiveFilters" variant="ghost" size="xs" class="text-accent" @click="resetFilters">
            {{ t('Database.フィルタ解除') }}
          </UiButton>
        </div>
      </div>

      <!-- Item type icon selectors -->
      <div class="flex flex-wrap items-center gap-0.5">
        <button
          type="button"
          :class="[
            'inline-flex min-h-[36px] min-w-[38px] cursor-pointer items-center justify-center rounded border px-2 py-1 text-xs font-medium transition-colors',
            selectedTypeIds.length === 0
              ? 'border-emerald-500/70 bg-emerald-500/15 text-text-primary'
              : 'border-transparent text-text-secondary hover:bg-subtle',
          ]"
          @click="selectedTypeIds = []"
        >
          ALL
        </button>
        <button
          v-for="it in itemTypes"
          :key="it.id"
          type="button"
          :class="[
            'inline-flex min-h-[36px] min-w-[38px] cursor-pointer items-center justify-center rounded border px-2 py-1 transition-colors',
            selectedTypeIds.includes(it.id)
              ? 'border-emerald-500/70 bg-emerald-500/15'
              : 'border-transparent hover:bg-subtle',
          ]"
          @click="toggleItemType(it.id)"
        >
          <img
            :src="assetUrl(`img/type/type${it.id}.png`)"
            alt=""
            draggable="false"
            class="h-6 w-6 object-contain"
          />
        </button>
      </div>
      <div v-if="!isNotJapanese" class="mt-1 hidden text-[11px] text-text-secondary md:block">
        Ctrlキー + 装備をクリックでwikiを展開します。
      </div>
    </UiCard>

    <UiDataTable
      v-model:sorting="sorting"
      :data="filteredRows"
      :columns="columns"
      :page-size="25"
      :page-size-options="[25, 50, 100, -1]"
      show-first-last-page
      :reset-page-key="resetPageKey"
      :row-class="() => 'cursor-pointer'"
      :get-row-id="(r) => String(r.master.id)"
      @row-click="handleRowClick"
    />
  </div>
</template>
