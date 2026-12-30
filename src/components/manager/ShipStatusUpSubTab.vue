<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SortingState } from '@tanstack/vue-table';
import Const from '@/classes/const';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import { formatShipName } from '@/lib/shipDisplayHelper';
import {
  buildStatusUpResult,
  getStepSortValue,
  MAX_ASW_IMPROVEMENT,
  resolveCalcMode,
  STATUS_UP_TARGETS,
  supportsLuckMode,
  type StatusUpCalcMode,
  type StatusUpRowData,
  type StatusUpSortBasis,
  type StatusUpStatusFilter,
  type StatusUpStepInfo,
  type StatusUpTargetKey,
} from '@/lib/shipStatusUpHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { UiCard, UiDataTable, type UiDataTableColumn } from '@/components/ui';
import ShipStatusUpDetailDrawer from './ShipStatusUpDetailDrawer.vue';
import ShipStatusUpFilterBar from './ShipStatusUpFilterBar.vue';

interface Props {
  shipStock: readonly ShipStock[];
  isMobile: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'hover-row': [row: StatusUpRowData, event: MouseEvent];
  'leave-row': [];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const targetKey = ref<StatusUpTargetKey>('asw');
const rawCalcMode = ref<StatusUpCalcMode>('lv');
const simulatedAddAsw = ref(0);
const statusFilter = ref<StatusUpStatusFilter>('all');
const sortBasis = ref<StatusUpSortBasis>('diff');
const sorting = ref<SortingState>([]);
const showExtraSteps = ref(false);

const manualByKey = ref<Record<StatusUpTargetKey, number>>({
  asw: 85,
  LoS: 80,
  avoid: 80,
  acc: 30,
  avoidTerm: 65,
  ci: 50,
});
const rangeByKey = ref<Record<StatusUpTargetKey, [number, number]>>({
  asw: [0, 150],
  LoS: [0, 150],
  avoid: [0, 180],
  acc: [0, 50],
  avoidTerm: [0, 100],
  ci: [0, 100],
});
const levelRange = ref<[number, number]>([1, Const.MAX_LEVEL]);
const luckRange = ref<[number, number]>([1, 200]);
const selectedTypeIndices = ref<number[]>([]);
const keyword = ref('');
const isFinalOnly = ref(true);
const enabledOnly = ref(false);
const onlyBookmarked = ref(false);
const excludeLevel99 = ref(false);

const detailDrawerOpen = ref(false);
const selectedUniqueId = ref<number | null>(null);
const failedRemodelIds = ref<Set<number>>(new Set());

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const isNotJapanese = computed(() => locale.value !== 'ja');
const bannerStyle = computed(() => settingStore.setting.shipBannerStyle);

const currentTargetDef = computed(
  () => STATUS_UP_TARGETS.find((v) => v.value === targetKey.value) ?? STATUS_UP_TARGETS[0],
);
const targetLabel = computed(() => String(t(`Common.${currentTargetDef.value.text}`)));
const calcMode = computed(() => resolveCalcMode(targetKey.value, rawCalcMode.value));
const isLvMode = computed(() => calcMode.value === 'lv');
const isLuckMode = computed(() => calcMode.value === 'luck');
const isAswModMode = computed(() => calcMode.value === 'aswMod');
const showSimAsw = computed(() => targetKey.value === 'asw' && isLvMode.value);

function getShipName(ship: ShipMaster): string {
  return formatShipName(ship, needTrans.value, t);
}

const baseResult = computed(() =>
  buildStatusUpResult({
    allShips: masterStore.ships,
    shipStock: props.shipStock,
    targetKey: targetKey.value,
    manualTarget: manualByKey.value[targetKey.value],
    calcMode: calcMode.value,
    simulatedAddAsw: showSimAsw.value ? simulatedAddAsw.value : 0,
    statusFilter: 'all',
    selectedTypeIndices: selectedTypeIndices.value,
    keyword: keyword.value,
    isFinalOnly: isFinalOnly.value,
    enabledOnly: enabledOnly.value,
    onlyBookmarked: onlyBookmarked.value,
    excludeLevel99: excludeLevel99.value,
    bookmarkedShipIds: settingStore.setting.bookmarkedShipIds,
    levelRange: levelRange.value,
    luckRange: luckRange.value,
    targetRange: rangeByKey.value[targetKey.value],
    maxLevel: Const.MAX_LEVEL,
    translateShipName: needTrans.value ? getShipName : undefined,
  }),
);

const filteredRows = computed(() => {
  if (statusFilter.value === 'all') return baseResult.value.allMatchedRows;
  return baseResult.value.allMatchedRows.filter((row) => (
    statusFilter.value === 'nearStep'
      ? row.isNearStep
      : row.manualStep.status === statusFilter.value
  ));
});

// sortBasis 切替時に @tanstack/vue-table v9 が再ソートするよう配列参照を更新する
const tableRows = computed(() => {
  void sortBasis.value;
  return filteredRows.value.slice();
});

const filterResetKey = computed(() => JSON.stringify([
  targetKey.value,
  calcMode.value,
  simulatedAddAsw.value,
  manualByKey.value[targetKey.value],
  rangeByKey.value[targetKey.value],
  levelRange.value,
  luckRange.value,
  selectedTypeIndices.value,
  keyword.value,
  isFinalOnly.value,
  enabledOnly.value,
  onlyBookmarked.value,
  excludeLevel99.value,
  statusFilter.value,
  sortBasis.value,
]));

const selectedRow = computed<StatusUpRowData | null>(() => {
  if (selectedUniqueId.value === null) return null;
  return baseResult.value.allMatchedRows.find((r) => r.stock.uniqueId === selectedUniqueId.value) ?? null;
});

watch(selectedRow, (row) => {
  if (!row && detailDrawerOpen.value) {
    detailDrawerOpen.value = false;
  }
});

function markRemodelFailed(shipId: number): void {
  if (failedRemodelIds.value.has(shipId)) return;
  const next = new Set(failedRemodelIds.value);
  next.add(shipId);
  failedRemodelIds.value = next;
}

function renderShipCell(item: StatusUpRowData) {
  const useRemodel = bannerStyle.value === 'remodel' && !failedRemodelIds.value.has(item.master.id);
  const nameText = getShipName(item.master);

  if (useRemodel) {
    const baseBgGradient = props.isMobile
      ? 'linear-gradient(to right, var(--bg-surface) 0%, var(--bg-surface) 74px, color-mix(in oklch, var(--bg-surface) 75%, transparent) 92px, transparent 122px)'
      : 'linear-gradient(to right, var(--bg-surface) 0%, var(--bg-surface) 92px, color-mix(in oklch, var(--bg-surface) 75%, transparent) 114px, transparent 150px)';
    const imgMaskGradient = props.isMobile
      ? 'linear-gradient(to right, black 0%, black 44%, transparent 74%)'
      : 'linear-gradient(to right, black 0%, black 46%, transparent 78%)';
    return h(
      'div',
      {
        class: props.isMobile
          ? 'relative flex h-[34px] min-w-[148px] max-w-[190px] items-center overflow-hidden pr-1'
          : 'relative flex h-[38px] min-w-[200px] max-w-[250px] items-center overflow-hidden pr-1.5',
        onMouseenter: (e: MouseEvent) => emit('hover-row', item, e),
        onMouseleave: () => emit('leave-row'),
      },
      [
        h('div', { class: 'pointer-events-none absolute inset-0 z-0', style: { background: baseBgGradient } }),
        h('img', {
          src: assetUrl(`img/ship/remodel/${item.master.id}.png`),
          alt: item.master.name,
          class: 'pointer-events-none absolute inset-y-0 -left-2 z-[1] h-full w-auto max-w-none select-none object-contain object-left',
          loading: 'lazy',
          draggable: false,
          style: { maskImage: imgMaskGradient, WebkitMaskImage: imgMaskGradient },
          onError: () => markRemodelFailed(item.master.id),
        }),
        h(
          'div',
          { class: props.isMobile ? 'relative z-10 min-w-0 flex-1 pl-[84px]' : 'relative z-10 min-w-0 flex-1 pl-[108px]' },
          [h('span', { class: 'block truncate text-xs font-medium text-text-primary' }, nameText)],
        ),
      ],
    );
  }

  return h(
    'div',
    {
      class: 'flex items-center gap-1.5',
      onMouseenter: (e: MouseEvent) => emit('hover-row', item, e),
      onMouseleave: () => emit('leave-row'),
    },
    [
      h('div', { class: props.isMobile ? 'relative h-[28px] w-[112px] shrink-0' : 'relative h-[32px] w-[128px] shrink-0' }, [
        h('img', {
          src: assetUrl(`img/ship/banner/${item.master.id}.png`),
          alt: item.master.name,
          class: 'h-full w-full object-contain',
          loading: 'lazy',
          draggable: false,
        }),
        item.stock.releaseExpand
          ? h('img', {
              src: assetUrl('img/util/slot_ex.png'),
              alt: 'ex-slot',
              class: 'pointer-events-none absolute right-0 bottom-0 h-[20px] w-[20px] object-contain',
              draggable: false,
            })
          : null,
      ]),
      !props.isMobile ? h('span', { class: 'max-w-[8.5rem] truncate text-xs' }, nameText) : null,
    ],
  );
}

function renderStepCell(step: StatusUpStepInfo, isManual: boolean) {
  if (step.status === 'achieved' && isManual) {
    return h(
      'span',
      { class: 'inline-flex items-center rounded-full bg-status-success-soft px-2 py-0.5 text-[10px] font-medium text-status-success' },
      String(t('UI.達成済')),
    );
  }
  if (step.status === 'unreachable') {
    return h('div', { class: 'flex flex-col items-end leading-tight text-text-muted' }, [
      h('span', '—'),
      h('span', { class: 'text-[9px] opacity-75' }, String(t('UI.到達不可'))),
    ]);
  }
  const unitPrefix = isLuckMode.value ? String(t('Common.運')) : (isAswModMode.value ? '+' : 'Lv.');
  const diffHighlight = step.diff === 1 ? 'text-accent font-semibold' : 'text-text-muted';
  return h('div', { class: 'flex flex-col items-end leading-tight tabular-nums' }, [
    h('div', { class: 'inline-flex items-baseline gap-1' }, [
      h('span', { class: 'inline-flex items-baseline gap-0.5' }, [
        h('span', { class: 'text-[10px] text-text-muted' }, unitPrefix),
        h('span', { class: 'font-medium text-text-primary' }, String(step.required)),
      ]),
      h('span', { class: `text-[10px] ${diffHighlight}` }, `(+${step.diff})`),
    ]),
    isLvMode.value && step.exp >= 0
      ? h('span', { class: 'text-[10px] text-text-muted' }, `${step.exp.toLocaleString()} EXP`)
      : null,
  ]);
}

const columns = computed<UiDataTableColumn<StatusUpRowData>[]>(() => {
  const cols: UiDataTableColumn<StatusUpRowData>[] = [
    {
      id: 'name',
      header: () => String(t('Common.艦娘名')),
      accessorFn: (row) => row.master.sort,
      enableSorting: true,
      cell: ({ row }) => renderShipCell(row.original),
      meta: { align: 'left', cellClass: 'py-0.5 px-1.5' },
    },
    {
      id: 'level',
      header: 'Lv',
      accessorFn: (row) => row.stock.level,
      meta: { align: 'right', numeric: true },
    },
  ];

  if (targetKey.value === 'asw') {
    cols.push({
      id: 'aswMod',
      header: () => String(t('Database.対潜改修')),
      accessorFn: (row) => (row.master.maxAsw > 0 ? row.impAsw : undefined),
      sortUndefined: 'last',
      cell: ({ row }) => {
        const item = row.original;
        if (item.master.maxAsw <= 0) return h('span', { class: 'text-text-muted' }, '—');
        const maxed = item.impAsw >= MAX_ASW_IMPROVEMENT;
        return h(
          'span',
          {
            class: maxed
              ? 'font-medium text-status-success tabular-nums'
              : (item.impAsw > 0 ? 'font-medium text-text-primary tabular-nums' : 'text-text-muted tabular-nums'),
          },
          `+${item.impAsw}`,
        );
      },
      meta: { align: 'right', numeric: true },
    });
  } else if (supportsLuckMode(targetKey.value)) {
    cols.push({
      id: 'luck',
      header: () => String(t('Common.運')),
      accessorKey: 'luck',
      cell: ({ row }) => h('div', { class: 'inline-flex items-baseline gap-0.5 tabular-nums' }, [
        h('span', String(row.original.luck)),
        row.original.impLuck > 0
          ? h('span', { class: 'text-[10px] text-text-muted' }, `(+${row.original.impLuck})`)
          : null,
      ]),
      meta: { align: 'right', numeric: true },
    });
  }

  cols.push(
    {
      id: 'target',
      header: () => targetLabel.value,
      accessorKey: 'target',
      cell: ({ row }) => {
        const item = row.original;
        if (item.appliedAddAsw > 0) {
          return h('div', { class: 'flex flex-col items-end leading-tight tabular-nums' }, [
            h('span', { class: 'font-semibold text-accent' }, String(item.target)),
            h('span', { class: 'text-[10px] text-text-muted' }, `${item.actualTarget}→`),
          ]);
        }
        return h('div', { class: 'inline-flex items-baseline justify-end gap-0.5 tabular-nums' }, [
          h('span', { class: 'font-semibold text-text-primary' }, String(item.target)),
          targetKey.value === 'asw' && item.impAsw > 0
            ? h('span', { class: 'text-[10px] text-text-muted' }, `(+${item.impAsw})`)
            : null,
        ]);
      },
      meta: { align: 'right', numeric: true },
    },
    {
      id: 'manual',
      header: () => `${t('UI.目標値')}(${manualByKey.value[targetKey.value]})`,
      accessorFn: (row) => getStepSortValue(row.manualStep, sortBasis.value, isLvMode.value),
      sortUndefined: 'last',
      cell: ({ row }) => renderStepCell(row.original.manualStep, true),
      meta: { align: 'right', numeric: true },
    },
    {
      id: 'step1',
      header: () => `${targetLabel.value} +1`,
      accessorFn: (row) => getStepSortValue(row.step1, sortBasis.value, isLvMode.value),
      sortUndefined: 'last',
      cell: ({ row }) => renderStepCell(row.original.step1, false),
      meta: { align: 'right', numeric: true },
    },
  );

  if (showExtraSteps.value) {
    cols.push(
      {
        id: 'step2',
        header: () => `${targetLabel.value} +2`,
        accessorFn: (row) => getStepSortValue(row.step2, sortBasis.value, isLvMode.value),
        sortUndefined: 'last',
        cell: ({ row }) => renderStepCell(row.original.step2, false),
        meta: { align: 'right', numeric: true },
      },
      {
        id: 'step3',
        header: () => `${targetLabel.value} +3`,
        accessorFn: (row) => getStepSortValue(row.step3, sortBasis.value, isLvMode.value),
        sortUndefined: 'last',
        cell: ({ row }) => renderStepCell(row.original.step3, false),
        meta: { align: 'right', numeric: true },
      },
    );
  }

  return cols;
});

function rowClass(row: StatusUpRowData): string {
  return row.isMaximum ? 'cursor-pointer opacity-70' : 'cursor-pointer';
}

function getRowId(row: StatusUpRowData, index: number): string {
  return `su-${row.stock.uniqueId}-${index}`;
}

function openDetail(row: StatusUpRowData): void {
  selectedUniqueId.value = row.stock.uniqueId;
  detailDrawerOpen.value = true;
}
</script>

<template>
  <UiCard class="space-y-2.5 p-3 text-xs">
    <ShipStatusUpFilterBar
      v-model:target-key="targetKey"
      v-model:raw-calc-mode="rawCalcMode"
      v-model:simulated-add-asw="simulatedAddAsw"
      v-model:show-extra-steps="showExtraSteps"
      v-model:manual-by-key="manualByKey"
      v-model:range-by-key="rangeByKey"
      v-model:level-range="levelRange"
      v-model:luck-range="luckRange"
      v-model:selected-type-indices="selectedTypeIndices"
      v-model:keyword="keyword"
      v-model:is-final-only="isFinalOnly"
      v-model:enabled-only="enabledOnly"
      v-model:only-bookmarked="onlyBookmarked"
      v-model:exclude-level-99="excludeLevel99"
      v-model:status-filter="statusFilter"
      v-model:sort-basis="sortBasis"
      v-model:sorting="sorting"
      :summary="baseResult.summary"
      :is-not-japanese="isNotJapanese"
    />

    <UiDataTable
      v-model:sorting="sorting"
      :data="tableRows"
      :columns="columns"
      :reset-page-key="filterResetKey"
      :page-size="50"
      :page-size-options="[50, 100, 200]"
      max-height="68vh"
      :sticky-header="true"
      :compact="true"
      :row-class="rowClass"
      :get-row-id="getRowId"
      :empty-text="String(t('Common.探したけど見つからなかったよ'))"
      @row-click="openDetail"
    />

    <ShipStatusUpDetailDrawer
      v-model:open="detailDrawerOpen"
      :row="selectedRow"
      :target-key="targetKey"
      :calc-mode="calcMode"
      :manual-target="manualByKey[targetKey]"
      :need-trans="needTrans"
    />
  </UiCard>
</template>
