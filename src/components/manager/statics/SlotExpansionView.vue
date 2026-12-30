<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SortingState } from '@tanstack/vue-table';
import IconInformationOutline from '~icons/mdi/information-outline';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import {
  appendDistinctFormSuffix,
  getTopPercentColor,
} from '@/classes/fleet/fleetStaticsHelper';
import {
  buildSlotExpansionShipRows,
  computeMySlotExpansionSummary,
  getDistPercentileValue,
  type MySlotExpansionOverallSummary,
  type SlotExpansionPatternBreakdown,
  type SlotExpansionShipRow,
  type SlotExpansionSlotBreakdown,
} from '@/classes/fleet/slotExpansionStaticsHelper';
import type {
  AnalyzeResultV2,
  AnalyzeSlotExpansionV2,
} from '@/classes/saveData/userStockShare';
import {
  UiCard,
  UiDataTable,
  UiSelect,
  type SelectOption,
  type UiDataTableColumn,
} from '@/components/ui';
import {
  buildHeatCellStyle,
  createNameComparator,
  resolveTopPercentChipStyle,
} from '@/lib/staticsUiHelper';
import { assetUrl } from '@/lib/utils';

export type MyExpansionFilter = 'all' | 'ownedUnexpanded' | 'myExpanded' | 'owned' | 'unowned';

interface DisplaySlotExpansionShipRow extends SlotExpansionShipRow {
  name: string;
}

const SHIP_TYPE_COLORS = [
  '#1976D2',
  '#00897B',
  '#FB8C00',
  '#E53935',
  '#5E35B1',
  '#00ACC1',
  '#D81B60',
  '#43A047',
  '#757575',
  '#8D6E63',
];

interface Props {
  analyzeResult: AnalyzeResultV2;
  shipMasterMap: Map<number, ShipMaster>;
  shipStock: readonly ShipStock[];
  keyword?: string;
  selectedTypeSet?: Set<number> | null;
  myExpansionFilter?: MyExpansionFilter;
  needTrans?: boolean;
  isNotJapanese?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  keyword: '',
  selectedTypeSet: null,
  myExpansionFilter: 'all',
  needTrans: false,
  isNotJapanese: false,
});

const emit = defineEmits<{
  'update:my-expansion-filter': [value: MyExpansionFilter];
  'open-detail': [payload: { mode: 'orig' | 'ship' | 'item'; id: number; level?: number }];
}>();

const { t, locale } = useI18n();

const sorting = ref<SortingState>([{ id: 'overallRate', desc: true }]);

const slotExpansion = computed<AnalyzeSlotExpansionV2 | null>(
  () => props.analyzeResult.slotExpansion || null,
);

const hasMyShips = computed(() => props.shipStock.length > 0);
const planeUnit = computed(() => String(t('Database.機')));

const populationText = computed(() => {
  const se = slotExpansion.value;
  if (!se) return '';
  const total = Math.max(1, props.analyzeResult.meta.shipCount);
  const rate = ((100 * se.admirals) / total).toFixed(1);
  return String(
    t('Database.格納庫増設母数説明', {
      count: se.admirals.toLocaleString(),
      total: props.analyzeResult.meta.shipCount.toLocaleString(),
      rate,
    }),
  );
});

const totalSlotsP80 = computed(() =>
  slotExpansion.value
    ? getDistPercentileValue(
        slotExpansion.value.totalSlotsDist,
        props.analyzeResult.meta.percentiles,
        80,
      )
    : null,
);

const expandedShipsP80 = computed(() =>
  slotExpansion.value
    ? getDistPercentileValue(
        slotExpansion.value.expandedShipsDist,
        props.analyzeResult.meta.percentiles,
        80,
      )
    : null,
);

const myOverall = computed<MySlotExpansionOverallSummary>(() =>
  computeMySlotExpansionSummary(
    props.shipStock,
    props.shipMasterMap,
    slotExpansion.value || undefined,
    props.analyzeResult.meta.percentiles,
  ),
);

const shipTypeShareSegments = computed(() => {
  const se = slotExpansion.value;
  if (!se || !se.byShipType.length) return [];
  return se.byShipType
    .filter((st) => st.share > 0 && st.tot > 0)
    .slice()
    .sort((a, b) => b.share - a.share)
    .map((st, order) => {
      const typeDef = Const.SHIP_TYPES_ALT2[st.idx];
      const rawLabel = typeDef ? typeDef.text : String(st.idx);
      const label = props.isNotJapanese && typeDef ? String(t(`SType.${rawLabel}`)) : rawLabel;
      return {
        idx: st.idx,
        label,
        tot: st.tot,
        share: st.share,
        color: SHIP_TYPE_COLORS[order % SHIP_TYPE_COLORS.length],
      };
    });
});

const hasTopCohort = computed(() => {
  const se = slotExpansion.value;
  if (!se || se.topAdmirals <= 0) return false;
  return se.ships.some((s) => s.toc !== undefined && s.town !== undefined);
});

function getShipName(ship: ShipMaster): string {
  let name = ship.name || '';
  if (props.needTrans) {
    const array = ShipMaster.getSuffix(ship);
    name = array.map((v) => (v ? String(t(v)) : '')).join('');
  }
  return appendDistinctFormSuffix(ship.id, name, !props.isNotJapanese);
}

const allRows = computed<DisplaySlotExpansionShipRow[]>(() => {
  if (!slotExpansion.value) return [];
  return buildSlotExpansionShipRows(
    slotExpansion.value,
    props.shipMasterMap,
    myOverall.value.byShipId,
  ).map((row) => ({
    ...row,
    name: getShipName(row.master),
  }));
});

const filteredRows = computed<DisplaySlotExpansionShipRow[]>(() => {
  const kw = (props.keyword || '').trim().toLowerCase();
  return allRows.value.filter((row) => {
    if (props.selectedTypeSet && !props.selectedTypeSet.has(row.master.type)) {
      return false;
    }
    if (kw) {
      const name = row.name.toLowerCase();
      if (!name.includes(kw) && !row.master.yomi.includes(kw)) {
        return false;
      }
    }
    if (hasMyShips.value && props.myExpansionFilter !== 'all') {
      const mine = row.mySummary;
      if (props.myExpansionFilter === 'ownedUnexpanded' && !(mine && mine.expandedCount === 0)) return false;
      if (props.myExpansionFilter === 'myExpanded' && !(mine && mine.expandedCount > 0)) return false;
      if (props.myExpansionFilter === 'owned' && !mine) return false;
      if (props.myExpansionFilter === 'unowned' && mine) return false;
    }
    return true;
  });
});

const myExpansionFilterOptions = computed<SelectOption[]>(() => [
  { value: 'all', label: String(t('Database.絞込_すべて')) },
  { value: 'ownedUnexpanded', label: String(t('Database.絞込_所持未格納庫増設')) },
  { value: 'myExpanded', label: String(t('Database.絞込_格納庫増設済み')) },
  { value: 'owned', label: String(t('Database.絞込_所持済み')) },
  { value: 'unowned', label: String(t('Database.絞込_未所持のみ')) },
]);

const resetPageKey = computed(
  () => `${props.keyword}|${props.myExpansionFilter}|${props.selectedTypeSet ? [...props.selectedTypeSet].join(',') : ''}`,
);

function topPercentText(topPercent: number): string {
  return props.isNotJapanese ? `Top ${topPercent.toFixed(1)}%` : `上位 ${topPercent.toFixed(1)}%`;
}

function slotPillStyle(adoptedRate: number): Record<string, string> | undefined {
  if (adoptedRate <= 0) return undefined;
  const alpha = Math.max(0.08, Math.min(0.42, (adoptedRate / 100) * 0.42));
  return {
    backgroundColor: `rgba(25, 118, 210, ${alpha.toFixed(2)})`,
    borderColor: `rgba(25, 118, 210, ${Math.min(0.75, alpha + 0.2).toFixed(2)})`,
  };
}

function slotTooltip(slot: SlotExpansionSlotBreakdown): string {
  const unit = planeUnit.value;
  return `#${slot.slotIndex + 1} (${t('Database.初期搭載数')} ${slot.baseSlot}${unit})`
    + ` | ${t('Database.スロット採用率')} ${slot.adoptedRate.toFixed(1)}%`
    + ` | ${t('Database.平均増設機数')} +${slot.avgAddedAll.toFixed(2)}`
    + ` (${t('Database.増設後平均')} ${slot.avgResultSlot.toFixed(1)})`
    + ` | ${t('Database.採用者平均')} +${slot.avgAddedAdopted.toFixed(2)}`;
}

function patternTooltip(patterns: SlotExpansionPatternBreakdown[]): string {
  return patterns
    .map((p, idx) => `${idx + 1}. ${p.diffText} [${p.resultText}] ${p.rate.toFixed(1)}% (${p.count})`)
    .join('\n');
}

function baseSlotText(master: ShipMaster): string {
  return master.slots.slice(0, master.slotCount).join('/');
}

const compareNames = computed(() => createNameComparator(locale.value));

const columns = computed<UiDataTableColumn<DisplaySlotExpansionShipRow>[]>(() => {
  const cols: UiDataTableColumn<DisplaySlotExpansionShipRow>[] = [
    {
      id: 'name',
      accessorKey: 'name',
      sortFn: (a, b) => compareNames.value(a.original.name, b.original.name),
      header: () => String(t('Common.艦娘名')),
      cell: ({ row }) => {
        const item = row.original;
        return h('div', { class: 'flex min-w-[205px] items-center' }, [
          h('img', {
            src: assetUrl(`img/ship/banner/${item.shipId}.png`),
            alt: '',
            draggable: false,
            loading: 'lazy',
            class: 'mr-2 h-7 w-28 shrink-0 object-cover',
          }),
          h('div', { class: 'min-w-0' }, [
            h('div', { class: 'max-w-[140px] truncate text-[11px] font-medium text-text-primary' }, item.name),
            h('div', { class: 'whitespace-nowrap text-[10px] leading-tight text-text-secondary tabular-nums' }, `[${baseSlotText(item.master)}]`),
          ]),
        ]);
      },
      meta: { align: 'left', cellClass: 'py-1 pr-2' },
    },
    {
      id: 'overallRate',
      accessorKey: 'overallRate',
      header: () => String(t('Database.増設実施率_全体')),
      cell: ({ row }) => {
        const item = row.original;
        return h('div', { class: 'whitespace-nowrap text-[11px] tabular-nums' }, [
          h('div', { class: 'font-medium' }, `${item.overallRate.toFixed(1)}%`),
          h('div', { class: 'text-[10px] leading-tight text-text-secondary' }, `(${item.stat.oc.toLocaleString()})`),
        ]);
      },
      meta: {
        align: 'right',
        numeric: true,
        cellClass: 'min-w-[80px] whitespace-nowrap',
        getCellStyle: (row) => buildHeatCellStyle((row as DisplaySlotExpansionShipRow).overallRate, 'blue'),
      },
    },
    {
      id: 'ownerRate',
      accessorKey: 'ownerRate',
      header: () => String(t('Database.増設実施率_所持者')),
      cell: ({ row }) => {
        const item = row.original;
        return h('div', { class: 'whitespace-nowrap text-[11px] tabular-nums' }, [
          h('div', { class: 'font-medium' }, `${item.ownerRate.toFixed(1)}%`),
          h('div', { class: 'text-[10px] leading-tight text-text-secondary' }, `(${item.stat.own.toLocaleString()})`),
        ]);
      },
      meta: {
        align: 'right',
        numeric: true,
        cellClass: 'min-w-[80px] whitespace-nowrap',
        getCellStyle: (row) => buildHeatCellStyle((row as DisplaySlotExpansionShipRow).ownerRate, 'teal'),
      },
    },
  ];

  if (hasTopCohort.value) {
    cols.push({
      id: 'topOwnerRate',
      accessorFn: (row) => row.topOwnerRate ?? -1,
      header: () => String(t('Database.上位20%増設実施率')),
      cell: ({ row }) => {
        const item = row.original;
        if (item.topOwnerRate !== null) {
          return h('div', { class: 'text-[11px] font-medium tabular-nums' }, `${item.topOwnerRate.toFixed(1)}%`);
        }
        return h('span', { class: 'text-text-muted/50' }, '-');
      },
      meta: {
        align: 'right',
        numeric: true,
        cellClass: 'min-w-[80px] whitespace-nowrap',
        getCellStyle: (row) => {
          const r = (row as DisplaySlotExpansionShipRow).topOwnerRate;
          return r !== null ? buildHeatCellStyle(r, 'deep-purple') : undefined;
        },
      },
    });
  }

  cols.push(
    {
      id: 'avgAddedPerShip',
      accessorKey: 'avgAddedPerShip',
      header: () => String(t('Database.平均増設機数')),
      cell: ({ row }) => {
        const item = row.original;
        return h('div', { class: 'whitespace-nowrap text-[11px] tabular-nums' }, [
          h('div', { class: 'font-medium' }, `+${item.avgAddedPerShip.toFixed(2)}`),
          h('div', { class: 'text-[10px] leading-tight text-text-secondary' }, `${item.slotShare.toFixed(1)}%`),
        ]);
      },
      meta: { align: 'right', numeric: true, cellClass: 'min-w-[72px] whitespace-nowrap' },
    },
    {
      id: 'slotBreakdowns',
      enableSorting: false,
      header: () => String(t('Database.スロット別内訳')),
      cell: ({ row }) => {
        const item = row.original;
        return h(
          'div',
          { class: 'flex min-w-[230px] items-center gap-1' },
          item.slotBreakdowns.map((slot) =>
            h(
              'div',
              {
                key: `s_${item.shipId}_${slot.slotIndex}`,
                class: [
                  'min-w-[48px] whitespace-nowrap rounded border px-1 py-0.5 text-center leading-[1.15] tabular-nums',
                  slot.adoptedCount === 0
                    ? 'border-border-subtle bg-subtle/60 opacity-55'
                    : 'border-blue-500/30',
                ].join(' '),
                style: slotPillStyle(slot.adoptedRate),
                title: slotTooltip(slot),
              },
              [
                h('div', { class: 'text-[10px] opacity-85' }, `#${slot.slotIndex + 1}(${slot.baseSlot})`),
                h('div', { class: 'text-[11px] font-medium' }, slot.adoptedCount > 0 ? `+${slot.avgAddedAll.toFixed(1)}` : '-'),
                h('div', { class: 'text-[10px] text-text-secondary' }, `${slot.adoptedRate.toFixed(0)}%`),
              ],
            ),
          ),
        );
      },
      meta: { align: 'left', cellClass: 'py-1' },
    },
    {
      id: 'patterns',
      enableSorting: false,
      header: () => String(t('Database.定番配分パターン')),
      cell: ({ row }) => {
        const item = row.original;
        if (!item.patterns.length) {
          return h('span', { class: 'text-[11px] text-text-muted/50' }, '-');
        }
        const tip = patternTooltip(item.patterns);
        const nodes = [
          h('div', { class: 'whitespace-nowrap text-[11px] tabular-nums', title: tip }, [
            h('span', { class: 'font-medium text-text-primary' }, item.patterns[0].diffText),
            h('span', { class: 'ml-1 text-text-secondary' }, `(${item.patterns[0].rate.toFixed(0)}%)`),
          ]),
        ];
        if (item.patterns.length > 1) {
          nodes.push(
            h(
              'div',
              { class: 'whitespace-nowrap text-[10px] leading-tight text-text-secondary tabular-nums', title: tip },
              `${item.patterns[1].diffText} (${item.patterns[1].rate.toFixed(0)}%)`,
            ),
          );
        }
        return h('div', { class: 'min-w-[120px]' }, nodes);
      },
      meta: { align: 'left', cellClass: 'py-1' },
    },
  );

  if (hasMyShips.value) {
    cols.push({
      id: 'mySummary',
      enableSorting: false,
      header: () => String(t('Database.あなたの状況')),
      cell: ({ row }) => {
        const item = row.original;
        if (!item.mySummary) {
          return h('span', { class: 'text-[11px] text-text-muted/60' }, String(t('Database.未着任')));
        }
        if (item.mySummary.expandedCount > 0) {
          return h('div', { class: 'whitespace-nowrap text-[11px] tabular-nums' }, [
            h('div', { class: 'font-medium text-emerald-500' }, [
              `+${item.mySummary.maxAdded}`,
              item.mySummary.expandedCount > 1
                ? h('span', { class: 'ml-1 text-[10px] font-normal text-text-secondary' }, `(${item.mySummary.expandedCount}/${item.mySummary.ownedCount})`)
                : null,
            ]),
            h('div', { class: 'text-[10px] leading-tight text-text-secondary' }, `[${item.mySummary.bestSlots.join('/')}]`),
          ]);
        }
        return h('span', { class: 'text-[11px] text-text-secondary' }, String(t('Database.未増設')));
      },
      meta: { align: 'right', cellClass: 'min-w-[96px] whitespace-nowrap' },
    });
  }

  return cols;
});

function ensureSortColumn(): void {
  const validIds = new Set(columns.value.map((c) => c.id).filter(Boolean));
  if (sorting.value.length && sorting.value.every((s) => validIds.has(s.id))) return;
  sorting.value = [{ id: 'overallRate', desc: true }];
}

watch(
  () => props.myExpansionFilter,
  (val) => {
    if (val === 'ownedUnexpanded') {
      sorting.value = [{ id: 'ownerRate', desc: true }];
    }
  },
);

watch([hasTopCohort, () => props.analyzeResult], () => {
  ensureSortColumn();
});

function handleRowClick(item: DisplaySlotExpansionShipRow): void {
  emit('open-detail', {
    mode: 'ship',
    id: item.shipId,
    level: item.mySummary?.maxLevel ?? 0,
  });
}
</script>

<template>
  <div>
    <div
      v-if="!slotExpansion || slotExpansion.admirals <= 0"
      class="rounded-lg border border-status-info/40 bg-status-info-soft/50 px-3 py-2.5 text-xs text-status-info"
    >
      {{ t('Database.格納庫増設未集計案内') }}
    </div>

    <template v-else>
      <!-- Summary card -->
      <UiCard class="mb-3 p-3">
        <div class="mb-3 flex flex-wrap items-center gap-1.5">
          <div class="mr-3 flex items-center text-[11px] text-text-secondary">
            <IconInformationOutline class="mr-1 h-4 w-4 shrink-0 text-accent" />
            <span>{{ populationText }}</span>
          </div>
          <div v-if="hasMyShips" class="ml-auto flex flex-wrap items-center gap-1.5">
            <template v-if="myOverall.totalAddedSlots > 0">
              <span class="rounded-full border border-accent/50 px-2 py-0.5 text-[10px] font-medium text-accent tabular-nums">
                {{ t('Database.あなた') }}: +{{ myOverall.totalAddedSlots }}{{ planeUnit }}
                / {{ myOverall.expandedShipCount }}{{ t('Database.隻') }}
              </span>
              <span
                v-if="myOverall.totalSlotsPercentile"
                class="rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums"
                :style="resolveTopPercentChipStyle(getTopPercentColor(myOverall.totalSlotsPercentile.topPercent))"
              >
                {{ topPercentText(myOverall.totalSlotsPercentile.topPercent) }}
              </span>
            </template>
            <span
              v-else
              class="rounded-full border border-border-subtle px-2 py-0.5 text-[10px] text-text-secondary"
            >
              {{ t('Database.あなた') }}: {{ t('Database.未実施') }}
            </span>
          </div>
        </div>

        <!-- Overall dist 2 cols -->
        <div class="mb-3 grid grid-cols-1 gap-2 min-[840px]:grid-cols-2">
          <div class="rounded-md border border-border-subtle bg-elevated/40 p-2">
            <div class="mb-1 flex items-center text-[11px]">
              <span class="font-medium text-text-primary">{{ t('Database.総増設機数分布') }}</span>
              <span v-if="hasMyShips" class="ml-auto font-medium text-accent tabular-nums">
                {{ myOverall.totalAddedSlots > 0 ? `+${myOverall.totalAddedSlots}${planeUnit}` : t('Database.未実施') }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] tabular-nums">
              <div class="whitespace-nowrap">
                <span class="text-text-secondary">{{ t('Database.平均_短') }}</span>
                <span class="ml-1 font-medium text-text-primary">{{ slotExpansion.totalSlotsDist.avg.toFixed(1) }}</span>
              </div>
              <div class="whitespace-nowrap">
                <span class="text-text-secondary">{{ t('Database.中央値_短') }}</span>
                <span class="ml-1 font-medium text-text-primary">{{ slotExpansion.totalSlotsDist.med.toFixed(1) }}</span>
              </div>
              <div v-if="totalSlotsP80 !== null" class="whitespace-nowrap">
                <span class="text-text-secondary">{{ t('Database.上位20%ライン') }}</span>
                <span class="ml-1 font-medium text-text-primary">{{ totalSlotsP80.toFixed(1) }}</span>
              </div>
              <div class="whitespace-nowrap">
                <span class="text-text-secondary">{{ t('Database.最大_短') }}</span>
                <span class="ml-1 font-medium text-text-primary">{{ slotExpansion.totalSlotsDist.max.toLocaleString() }}</span>
              </div>
              <span
                v-if="myOverall.totalSlotsPercentile"
                class="ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium"
                :style="resolveTopPercentChipStyle(getTopPercentColor(myOverall.totalSlotsPercentile.topPercent))"
              >
                {{ topPercentText(myOverall.totalSlotsPercentile.topPercent) }}
              </span>
            </div>
          </div>

          <div class="rounded-md border border-border-subtle bg-elevated/40 p-2">
            <div class="mb-1 flex items-center text-[11px]">
              <span class="font-medium text-text-primary">{{ t('Database.増設済み隻数分布') }}</span>
              <span v-if="hasMyShips" class="ml-auto font-medium text-accent tabular-nums">
                {{ myOverall.expandedShipCount > 0 ? `${myOverall.expandedShipCount}${t('Database.隻')}` : t('Database.未実施') }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] tabular-nums">
              <div class="whitespace-nowrap">
                <span class="text-text-secondary">{{ t('Database.平均_短') }}</span>
                <span class="ml-1 font-medium text-text-primary">{{ slotExpansion.expandedShipsDist.avg.toFixed(1) }}</span>
              </div>
              <div class="whitespace-nowrap">
                <span class="text-text-secondary">{{ t('Database.中央値_短') }}</span>
                <span class="ml-1 font-medium text-text-primary">{{ slotExpansion.expandedShipsDist.med.toFixed(1) }}</span>
              </div>
              <div v-if="expandedShipsP80 !== null" class="whitespace-nowrap">
                <span class="text-text-secondary">{{ t('Database.上位20%ライン') }}</span>
                <span class="ml-1 font-medium text-text-primary">{{ expandedShipsP80.toFixed(1) }}</span>
              </div>
              <div class="whitespace-nowrap">
                <span class="text-text-secondary">{{ t('Database.最大_短') }}</span>
                <span class="ml-1 font-medium text-text-primary">{{ slotExpansion.expandedShipsDist.max.toLocaleString() }}</span>
              </div>
              <span
                v-if="myOverall.expandedShipsPercentile"
                class="ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium"
                :style="resolveTopPercentChipStyle(getTopPercentColor(myOverall.expandedShipsPercentile.topPercent))"
              >
                {{ topPercentText(myOverall.expandedShipsPercentile.topPercent) }}
              </span>
            </div>
          </div>
        </div>

        <!-- Ship type share bar -->
        <div v-if="shipTypeShareSegments.length">
          <div class="mb-1 flex items-center text-[11px]">
            <span class="font-medium text-text-primary">{{ t('Database.艦種別増設シェア') }}</span>
            <span class="ml-auto text-text-secondary tabular-nums">
              {{ t('Database.総投入機数') }}: {{ slotExpansion.totalSlots.toLocaleString() }}{{ planeUnit }}
            </span>
          </div>
          <div class="mb-1 flex h-5 w-full overflow-hidden rounded bg-border-subtle/40">
            <div
              v-for="seg in shipTypeShareSegments"
              :key="`st_${seg.idx}`"
              class="flex items-center justify-center overflow-hidden whitespace-nowrap px-0.5 text-[10px] text-white tabular-nums"
              :style="{ width: `${seg.share}%`, backgroundColor: seg.color }"
              :title="`${seg.label}: ${seg.share.toFixed(1)}% (${seg.tot.toLocaleString()}${planeUnit})`"
            >
              <span v-if="seg.share >= 9">{{ seg.label }} {{ seg.share.toFixed(0) }}%</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums">
            <div
              v-for="seg in shipTypeShareSegments"
              :key="`stl_${seg.idx}`"
              class="flex items-center"
            >
              <span class="mr-1 inline-block h-2 w-2 shrink-0 rounded-full" :style="{ backgroundColor: seg.color }"></span>
              <span class="text-text-primary">{{ seg.label }}</span>
              <span class="ml-1 font-medium text-text-primary">{{ seg.share.toFixed(1) }}%</span>
              <span class="ml-1 text-text-secondary">({{ seg.tot.toLocaleString() }})</span>
            </div>
          </div>
        </div>
      </UiCard>

      <!-- Filter bar -->
      <div class="mb-2 flex flex-wrap items-center gap-2">
        <div v-if="hasMyShips" class="w-[240px] max-w-full">
          <div class="mb-0.5 text-[10px] text-text-muted">{{ t('Database.自分の状況で絞込') }}</div>
          <UiSelect
            :model-value="props.myExpansionFilter"
            :options="myExpansionFilterOptions"
            :aria-label="t('Database.自分の状況で絞込')"
            @update:model-value="emit('update:my-expansion-filter', $event as MyExpansionFilter)"
          />
        </div>
        <div class="ml-auto text-[11px] text-text-secondary tabular-nums">
          {{ filteredRows.length }} / {{ allRows.length }}
        </div>
      </div>

      <!-- Table -->
      <UiDataTable
        v-model:sorting="sorting"
        :data="filteredRows"
        :columns="columns"
        :page-size="25"
        :page-size-options="[25, 50, 100, -1]"
        show-first-last-page
        :reset-page-key="resetPageKey"
        :row-class="() => 'cursor-pointer'"
        :get-row-id="(r) => String(r.shipId)"
        @row-click="handleRowClick"
      />
    </template>
  </div>
</template>
