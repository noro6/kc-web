<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconChevronDoubleUp from '~icons/mdi/chevron-double-up';
import Const from '@/classes/const';
import type { ShipBannerStyle } from '@/classes/siteSetting';
import { formatShipName, formatShipRange, getHpMod4Info } from '@/lib/shipDisplayHelper';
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
  resetPageKey?: string | number;
  bannerStyle: ShipBannerStyle;
  isAvoidSpoiler: boolean;
  needTrans: boolean;
  isMobile: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'click-row': [row: ShipRowData, event: MouseEvent];
  'hover-row': [row: ShipRowData, event: MouseEvent];
  'leave-row': [];
}>();

const { t } = useI18n();

const failedRemodelIds = ref<Set<number>>(new Set());

function markRemodelFailed(shipId: number): void {
  if (failedRemodelIds.value.has(shipId)) return;
  const next = new Set(failedRemodelIds.value);
  next.add(shipId);
  failedRemodelIds.value = next;
}

function shouldUseRemodel(shipId: number): boolean {
  return props.bannerStyle === 'remodel' && !failedRemodelIds.value.has(shipId);
}

const manualColumnLabel = computed(() => {
  const found = SHIP_MANUAL_COLUMNS.find((v) => v.value === props.manualKey);
  return found ? String(t(`Common.${found.text}`)) : '';
});

function rowClass(row: ShipRowData): string {
  if (row.count === 0) {
    return 'cursor-pointer opacity-75 bg-subtle/40 hover:bg-subtle/75';
  }
  if (row.stockData.level === Const.MAX_LEVEL) {
    return 'cursor-pointer bg-[rgba(131,220,255,0.3)] hover:bg-[rgba(131,220,255,0.5)] dark:bg-[rgba(131,220,255,0.2)] dark:hover:bg-[rgba(131,220,255,0.28)]';
  }
  if (row.stockData.level > 99) {
    return 'cursor-pointer bg-[rgba(255,131,131,0.3)] hover:bg-[rgba(255,131,131,0.5)] dark:bg-[rgba(255,131,131,0.2)] dark:hover:bg-[rgba(255,131,131,0.28)]';
  }
  if (row.stockData.level === 99) {
    return 'cursor-pointer bg-[rgba(131,255,131,0.3)] hover:bg-[rgba(131,255,131,0.5)] dark:bg-[rgba(131,255,131,0.2)] dark:hover:bg-[rgba(131,255,131,0.28)]';
  }
  return 'cursor-pointer';
}

function renderShipCell(row: ShipRowData) {
  const isUnowned = row.count === 0;
  const spItem = row.stockData.spEffectItems?.length
    ? row.stockData.spEffectItems.some((v) => v.kind === 1)
      ? 'miiro'
      : 'tasuki'
    : null;
  const hasExSlot = Boolean(row.stockData.releaseExpand);
  const shipName = formatShipName(row.ship, props.needTrans, t);

  if (shouldUseRemodel(row.ship.id)) {
    const remodelImgClass = [
      'pointer-events-none absolute inset-y-0 -left-2 z-[1] h-full w-auto max-w-none select-none object-contain object-left',
      isUnowned && props.isAvoidSpoiler ? 'scale-y-75 blur-[9px] grayscale-[80%]' : '',
      isUnowned && !props.isAvoidSpoiler ? 'grayscale-[60%] opacity-80' : '',
    ].filter(Boolean).join(' ');

    const baseBgGradient = props.isMobile
      ? 'linear-gradient(to right, var(--bg-surface) 0%, var(--bg-surface) 80px, color-mix(in oklch, var(--bg-surface) 75%, transparent) 100px, transparent 136px)'
      : 'linear-gradient(to right, var(--bg-surface) 0%, var(--bg-surface) 104px, color-mix(in oklch, var(--bg-surface) 75%, transparent) 128px, transparent 172px)';
    const imgMaskGradient = props.isMobile
      ? 'linear-gradient(to right, black 0%, black 44%, transparent 74%)'
      : 'linear-gradient(to right, black 0%, black 46%, transparent 78%)';

    const remodelOverlays = [];
    if (row.stockData.area > 0 && row.stockData.area <= props.maxAreas) {
      remodelOverlays.push(
        h('img', {
          src: assetUrl(`img/tags/area${row.stockData.area}.webp`),
          alt: `area-${row.stockData.area}`,
          class: props.isMobile
            ? 'pointer-events-none absolute -top-1 left-1 z-10 h-[42px] w-[30px] object-contain'
            : 'pointer-events-none absolute -top-1 left-1 z-10 h-[48px] w-[34px] object-contain',
        }),
      );
    }
    if (row.expandedSlotTotal > 0) {
      remodelOverlays.push(
        h(
          'span',
          {
            class:
              'pointer-events-none absolute bottom-0.5 left-1 z-20 inline-flex items-center gap-0.5 rounded bg-teal-700/90 px-1 py-px text-[10px] font-bold leading-none text-white tabular-nums shadow-xs',
          },
          [h(IconAirplane, { class: 'h-2.5 w-2.5' }), `+${row.expandedSlotTotal}`],
        ),
      );
    }

    return h(
      'div',
      {
        class: [
          'relative flex items-center overflow-hidden',
          props.isMobile
            ? 'h-[38px] min-w-[176px] max-w-[220px] pr-1.5'
            : 'h-[44px] min-w-[236px] max-w-[300px] pr-2',
        ].join(' '),
        onMouseenter: (e: MouseEvent) => emit('hover-row', row, e),
        onMouseleave: () => emit('leave-row'),
      },
      [
        h('div', {
          class: 'pointer-events-none absolute inset-0 z-0',
          style: { background: baseBgGradient },
        }),
        h('img', {
          src: assetUrl(`img/ship/remodel/${row.ship.id}.png`),
          alt: `ship-${row.ship.id}`,
          class: remodelImgClass,
          loading: 'lazy',
          draggable: false,
          style: {
            maskImage: imgMaskGradient,
            WebkitMaskImage: imgMaskGradient,
          },
          onError: () => markRemodelFailed(row.ship.id),
        }),
        ...remodelOverlays,
        h(
          'div',
          {
            class: [
              'relative z-10 flex min-w-0 flex-1 items-center justify-between gap-1.5',
              props.isMobile ? 'pl-[96px]' : 'pl-[124px]',
            ].join(' '),
          },
          [
            h('div', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' }, [
              h(
                'span',
                {
                  class:
                    'truncate text-xs font-medium text-text-primary [text-shadow:0_0_4px_var(--bg-surface)]',
                  title: shipName,
                },
                shipName,
              ),
              isUnowned
                ? h(
                    'span',
                    { class: 'w-fit rounded bg-subtle/90 px-1 py-px text-[9px] font-medium text-text-muted' },
                    String(t('Database.未着任')),
                  )
                : null,
            ]),
            spItem || hasExSlot
              ? h('div', { class: 'flex shrink-0 items-center gap-0.5' }, [
                  spItem
                    ? h('img', {
                        src: assetUrl(`img/util/${spItem}_min.png`),
                        alt: spItem,
                        class: 'h-6 w-3.5 shrink-0 object-contain',
                      })
                    : null,
                  hasExSlot
                    ? h('img', {
                        src: assetUrl('img/util/slot_ex.png'),
                        alt: 'ex-slot',
                        class: props.isMobile
                          ? 'h-4.5 w-4.5 shrink-0 object-contain'
                          : 'h-5 w-5 shrink-0 object-contain',
                      })
                    : null,
                ])
              : null,
          ],
        ),
      ],
    );
  }

  const imgClass = [
    'block object-contain',
    props.isMobile ? 'h-[30px] w-[120px]' : 'h-[40px] w-[160px]',
    isUnowned && props.isAvoidSpoiler ? 'scale-y-75 blur-[9px] grayscale-[80%]' : '',
    isUnowned && !props.isAvoidSpoiler ? 'grayscale-[60%]' : '',
  ].filter(Boolean).join(' ');

  const overlays = [];
  if (row.stockData.area > 0 && row.stockData.area <= props.maxAreas) {
    overlays.push(
      h('img', {
        src: assetUrl(`img/tags/area${row.stockData.area}.webp`),
        alt: `area-${row.stockData.area}`,
        class: props.isMobile
          ? 'pointer-events-none absolute -top-1 left-5 z-10 h-[44px] w-[32px] object-contain'
          : 'pointer-events-none absolute -top-1 left-7 z-10 h-[52px] w-[38px] object-contain',
      }),
    );
  }
  if (hasExSlot) {
    overlays.push(
      h('img', {
        src: assetUrl('img/util/slot_ex.png'),
        alt: 'ex-slot',
        class: props.isMobile
          ? 'pointer-events-none absolute right-0 bottom-0 z-10 h-5 w-5 object-contain'
          : 'pointer-events-none absolute right-0 bottom-0 z-10 h-6 w-6 object-contain',
      }),
    );
  }
  if (row.expandedSlotTotal > 0) {
    overlays.push(
      h(
        'span',
        {
          class:
            'pointer-events-none absolute bottom-0 left-0 z-20 inline-flex items-center gap-0.5 rounded-tr bg-teal-700/90 px-1 py-px text-[10px] font-bold leading-none text-white tabular-nums shadow-xs',
        },
        [h(IconAirplane, { class: 'h-2.5 w-2.5' }), `+${row.expandedSlotTotal}`],
      ),
    );
  }

  const spItemIcon = spItem
    ? h('img', {
        src: assetUrl(`img/util/${spItem}_min.png`),
        alt: spItem,
        class: 'h-6 w-3.5 shrink-0 object-contain',
      })
    : null;

  return h(
    'div',
    {
      class: props.bannerStyle === 'remodel' ? 'flex items-center gap-1.5 py-1 px-1.5' : 'flex items-center gap-1.5',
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
      props.isMobile
        ? spItemIcon
        : h('div', { class: 'flex min-w-0 items-center gap-1' }, [
            h('div', { class: 'flex min-w-0 flex-col gap-0.5' }, [
              h(
                'span',
                {
                  class: 'max-w-[10rem] truncate text-xs text-text-primary',
                  title: shipName,
                },
                shipName,
              ),
              isUnowned
                ? h(
                    'span',
                    { class: 'w-fit rounded bg-subtle px-1 py-px text-[9px] font-medium text-text-muted' },
                    String(t('Database.未着任')),
                  )
                : null,
            ]),
            spItemIcon,
          ]),
    ],
  );
}

function renderImprovedStat(value: number, improvement: number, danger = false) {
  return h('div', { class: 'inline-flex flex-col items-end leading-tight tabular-nums' }, [
    h('span', { class: danger ? 'text-status-danger' : '' }, String(value)),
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
    header: () => String(t('Common.艦娘名')),
    accessorFn: (row) => row.ship.sort,
    enableSorting: true,
    cell: ({ row }) => renderShipCell(row.original),
    meta: { align: 'left', cellClass: props.bannerStyle === 'remodel' ? 'p-0' : 'py-1 px-1.5' },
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
    header: () => String(t('Common.耐久')),
    accessorKey: 'hp',
    cell: ({ row }) => {
      const mod = getHpMod4Info(row.original.hp);
      return renderImprovedStat(row.original.hp, row.original.impHP, row.original.count > 0 && mod.tone === 'danger');
    },
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'luck',
    header: () => String(t('Common.運')),
    accessorKey: 'luck',
    cell: ({ row }) => renderImprovedStat(row.original.luck, row.original.impLuck),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'impLuck',
    header: () => String(t('Common.運改修')),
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
    header: () => String(t('Common.対潜')),
    accessorKey: 'asw',
    cell: ({ row }) => renderImprovedStat(row.original.asw, row.original.impAsw),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'manualValue',
    header: () => manualColumnLabel.value,
    accessorKey: 'manualValue',
    cell: ({ row }) => (
      props.manualKey === 'range'
        ? formatShipRange(row.original.manualValue, t)
        : String(row.original.manualValue)
    ),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'accuracy',
    header: () => String(t('Common.命中項')),
    accessorKey: 'accuracy',
    cell: ({ row }) => (row.original.count ? String(row.original.accuracy) : '-'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'avoid',
    header: () => String(t('Common.回避項')),
    accessorKey: 'avoid',
    cell: ({ row }) => (row.original.count ? String(row.original.avoid) : '-'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'ci',
    header: () => String(t('Common.CI項')),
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
    :reset-page-key="props.resetPageKey"
    :page-size="100"
    :page-size-options="[50, 100, 200]"
    max-height="72vh"
    :sticky-header="true"
    :compact="true"
    :row-class="rowClass"
    :get-row-id="getRowId"
    :empty-text="String(t('Common.探したけど見つからなかったよ'))"
    @row-click="(row, event) => emit('click-row', row, event)"
  />
</template>
