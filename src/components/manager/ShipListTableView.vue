<script setup lang="ts">
import { computed, h } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconChevronDoubleUp from '~icons/mdi/chevron-double-up';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import {
  SHIP_MANUAL_COLUMNS,
  type ShipManualColumnKey,
  type ShipRowData,
} from '@/lib/shipManagerFilter';
import { assetUrl } from '@/lib/utils';
import { UiDataTable, type UiDataTableColumn } from '@/components/ui';

interface Props {
  rows: readonly ShipRowData[];
  manualKey: ShipManualColumnKey;
  maxAreas: number;
  isAvoidSpoiler: boolean;
  needTrans: boolean;
  isMobile: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'click-row': [row: ShipRowData];
  'hover-row': [row: ShipRowData, event: MouseEvent];
  'leave-row': [];
}>();

const { t } = useI18n();

function getShipName(ship: ShipMaster): string {
  if (props.needTrans) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

const manualColumnLabel = computed(() => {
  const found = SHIP_MANUAL_COLUMNS.find((v) => v.value === props.manualKey);
  return found ? t(`Common.${found.text}`) : '';
});

function rowClass(row: ShipRowData): string {
  if (row.count === 0) {
    return 'cursor-pointer opacity-75 bg-subtle/50 hover:bg-subtle/80';
  }
  if (row.stockData.level === Const.MAX_LEVEL) {
    return 'cursor-pointer bg-sky-400/20 hover:bg-sky-400/35 dark:bg-sky-400/15 dark:hover:bg-sky-400/25';
  }
  if (row.stockData.level > 99) {
    return 'cursor-pointer bg-rose-400/20 hover:bg-rose-400/35 dark:bg-rose-400/15 dark:hover:bg-rose-400/25';
  }
  if (row.stockData.level === 99) {
    return 'cursor-pointer bg-emerald-400/20 hover:bg-emerald-400/35 dark:bg-emerald-400/15 dark:hover:bg-emerald-400/25';
  }
  return 'cursor-pointer';
}

function renderShipCell(row: ShipRowData) {
  const isUnowned = row.count === 0;
  const imgClass = [
    'block object-contain',
    props.isMobile ? 'h-[30px] w-[120px]' : 'h-[40px] w-[160px]',
    isUnowned && props.isAvoidSpoiler ? 'scale-y-75 blur-[9px] grayscale-[80%]' : '',
    isUnowned && !props.isAvoidSpoiler ? 'grayscale-[60%]' : '',
  ].filter(Boolean).join(' ');

  const spItem = row.stockData.spEffectItems?.length
    ? row.stockData.spEffectItems.some((v) => v.kind === 1)
      ? 'miiro'
      : 'tasuki'
    : null;

  const overlays = [];
  if (row.stockData.area > 0 && row.stockData.area <= props.maxAreas) {
    overlays.push(
      h('img', {
        src: assetUrl(`img/tags/area${row.stockData.area}.webp`),
        alt: `area-${row.stockData.area}`,
        class: props.isMobile
          ? 'pointer-events-none absolute -top-1 left-5 h-[44px] w-[32px] object-contain'
          : 'pointer-events-none absolute -top-1 left-7 h-[52px] w-[38px] object-contain',
      }),
    );
  }
  if (row.stockData.releaseExpand) {
    overlays.push(
      h('img', {
        src: assetUrl('img/util/slot_ex.png'),
        alt: 'ex-slot',
        class: props.isMobile
          ? 'pointer-events-none absolute right-0 bottom-0 h-[25px] w-[25px] object-contain'
          : 'pointer-events-none absolute right-0 bottom-0 h-[30px] w-[30px] object-contain',
      }),
    );
  }
  if (spItem) {
    overlays.push(
      h('img', {
        src: assetUrl(`img/util/${spItem}${props.isMobile ? '_min' : ''}.png`),
        alt: spItem,
        class: props.isMobile
          ? 'pointer-events-none absolute right-0 bottom-0 h-[30px] w-[18px] object-contain'
          : 'pointer-events-none absolute right-0 bottom-0 h-[40px] w-[16px] object-contain',
      }),
    );
  }
  if (row.expandedSlotTotal > 0) {
    overlays.push(
      h(
        'span',
        {
          class:
            'pointer-events-none absolute bottom-0 left-0 inline-flex items-center gap-0.5 rounded-tr bg-teal-700/90 px-1 py-px text-[10px] font-bold leading-none text-white tabular-nums shadow-xs',
        },
        [h(IconAirplane, { class: 'h-2.5 w-2.5' }), `+${row.expandedSlotTotal}`],
      ),
    );
  }

  return h(
    'div',
    {
      class: 'flex items-center gap-1.5',
      onMouseenter: (e: MouseEvent) => emit('hover-row', row, e),
      onMouseleave: () => emit('leave-row'),
    },
    [
      h(
        'div',
        {
          class: [
            'relative shrink-0 overflow-hidden',
            props.isMobile ? 'h-[30px] w-[120px]' : 'h-[40px] w-[160px]',
          ].join(' '),
        },
        [
          h('img', {
            src: assetUrl(`img/ship/banner/${row.ship.id}.png`),
            alt: `ship-${row.ship.id}`,
            class: imgClass,
            loading: 'lazy',
          }),
          ...overlays,
        ],
      ),
      !props.isMobile
        ? h(
            'span',
            {
              class: 'max-w-[10rem] truncate text-xs text-text-primary',
              title: row.ship.name,
            },
            getShipName(row.ship),
          )
        : null,
    ],
  );
}

function renderImprovedStat(value: number, improvement: number) {
  return h('div', { class: 'inline-flex flex-col items-end leading-tight tabular-nums' }, [
    h('span', String(value)),
    improvement > 0
      ? h(
          'span',
          { class: 'inline-flex items-center text-[10px] font-semibold text-teal-600 dark:text-teal-400' },
          [h(IconChevronDoubleUp, { class: 'h-3 w-3' }), String(improvement)],
        )
      : null,
  ]);
}

const columns = computed<UiDataTableColumn<ShipRowData>[]>(() => [
  {
    id: 'name',
    header: '',
    accessorFn: (row) => row.ship.sort,
    enableSorting: false,
    cell: ({ row }) => renderShipCell(row.original),
    meta: { align: 'left', cellClass: 'py-1 px-1.5' },
  },
  {
    id: 'level',
    header: 'Lv',
    accessorKey: 'level',
    cell: ({ row }) => (row.original.level ? String(row.original.level) : '-'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'hp',
    header: () => t('Common.耐久'),
    accessorKey: 'hp',
    cell: ({ row }) => renderImprovedStat(row.original.hp, row.original.impHP),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'luck',
    header: () => t('Common.運'),
    accessorKey: 'luck',
    cell: ({ row }) => renderImprovedStat(row.original.luck, row.original.impLuck),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'impLuck',
    header: () => t('Common.運改修'),
    accessorKey: 'impLuck',
    cell: ({ row }) => {
      if (!row.original.count) return '-';
      return h(
        'span',
        { class: row.original.impLuck ? 'font-medium text-text-primary' : 'text-text-muted' },
        String(row.original.impLuck),
      );
    },
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'asw',
    header: () => t('Common.対潜'),
    accessorKey: 'asw',
    cell: ({ row }) => renderImprovedStat(row.original.asw, row.original.impAsw),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'manualValue',
    header: () => manualColumnLabel.value,
    accessorKey: 'manualValue',
    cell: ({ row }) => String(row.original.manualValue),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'accuracy',
    header: () => t('Common.命中項'),
    accessorKey: 'accuracy',
    cell: ({ row }) => (row.original.count ? String(row.original.accuracy) : '-'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'avoid',
    header: () => t('Common.回避項'),
    accessorKey: 'avoid',
    cell: ({ row }) => (row.original.count ? String(row.original.avoid) : '-'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'ci',
    header: () => t('Common.CI項'),
    accessorKey: 'ci',
    cell: ({ row }) => (row.original.count ? String(row.original.ci) : '-'),
    meta: { align: 'right', numeric: true },
  },
]);

function getRowId(row: ShipRowData, index: number): string {
  return row.count > 0 ? `u-${row.stockData.uniqueId}-${index}` : `m-${row.ship.id}-${index}`;
}
</script>

<template>
  <UiDataTable
    :data="props.rows"
    :columns="columns"
    :page-size="100"
    :page-size-options="[50, 100, 200]"
    max-height="72vh"
    :sticky-header="true"
    :compact="true"
    :row-class="rowClass"
    :get-row-id="getRowId"
    :empty-text="t('Common.探したけど見つからなかったよ')"
    @row-click="(row) => emit('click-row', row)"
  />
</template>
