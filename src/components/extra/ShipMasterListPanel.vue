<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import ShipFilter from '@/classes/fleet/shipFilter';
import ShipMaster from '@/classes/fleet/shipMaster';
import {
  buildNumericStatRanges,
  calcStatMeterPercent,
  filterMasterShips,
  formatSpeedLabel,
  getShipMasterVisibleFilters,
  isPeakStat,
} from '@/lib/extraCalculatorLogic';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import {
  UiBadge,
  UiButton,
  UiDataTable,
  UiInput,
  type UiDataTableColumn,
} from '@/components/ui';
import ShipMasterFilterDialog from './ShipMasterFilterDialog.vue';

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+'];
const STAT_KEYS = [
  'hp',
  'fire',
  'armor',
  'torpedo',
  'night',
  'maxAvoid',
  'antiAir',
  'maxAsw',
  'maxScout',
  'luck',
  'maxLuck',
  'fuel',
  'ammo',
] as const;

type StatKey = (typeof STAT_KEYS)[number];

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const keyword = ref('');
const filterDialogOpen = ref(false);
const shipFilter = ref<ShipFilter>(createDefaultFilter());

const types = Const.SHIP_TYPES_ALT.map((v, idx) => ({ text: v.text, value: idx }));
const selectedTypes = ref<number[]>(
  types.filter((v) => v.text === '駆逐').map((v) => v.value),
);

function createDefaultFilter(): ShipFilter {
  const f = new ShipFilter();
  f.includeInitial = false;
  f.includeIntermediate = false;
  return f;
}

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

const visibleFilters = computed(() => (
  getShipMasterVisibleFilters(selectedTypes.value, types.length)
));

const filteredShips = computed(() => filterMasterShips({
  allShips: masterStore.ships,
  allItems: masterStore.items,
  selectedTypeIndices: selectedTypes.value,
  shipFilter: shipFilter.value,
  keyword: keyword.value,
  getShipDisplayName: getShipName,
}));

const statRanges = computed(() => buildNumericStatRanges(filteredShips.value, STAT_KEYS));

const activeFilterCount = computed(() => {
  const f = shipFilter.value;
  const v = visibleFilters.value;
  let count = 0;
  if (f.includeInitial || f.includeIntermediate || !f.includeFinal) count += 1;
  if (f.slotCount2 || f.slotCount3 || f.slotCount4 || f.slotCount5) count += 1;
  if (!f.HPIs4n || !f.HPIs4n1 || !f.HPIs4n2 || !f.HPIs4n3) count += 1;
  if (!f.includeFast || !f.includeSlow) count += 1;
  if (!f.includeRange1 || !f.includeRange2 || !f.includeRange3 || !f.includeRange4) count += 1;
  if (f.nationalities.some((n) => !n.isChecked)) count += 1;
  const boolFlags = [
    f.landingCraftOK, f.landingCraftNG, f.tankOK, f.tankNG,
    v.spBomber && f.spBomberOK, v.spBomber && f.spBomberNG,
    v.fighter && f.fighterOK, v.fighter && f.fighterNG,
    v.commander && f.commanderOK, v.commander && f.commanderNG,
    v.armor && f.armorOK, v.armor && f.armorNG,
    v.midgetSubmarine && f.midgetSubmarineOK, f.largeSearchlightOK,
    f.canEquip13RadarOnly, f.canEquip22RadarOnly, f.canEquipMastRadarOnly, f.canEquipRadarOnly,
    f.canEquipExSmallGunOnly, f.canEquipExSubGunOnly, f.canEquipExCommanderOnly,
    f.canEquipExDepthChargeOnly, f.canEquipExArmorOnly, f.canEquipExTankOnly,
  ];
  count += boolFlags.filter(Boolean).length;
  return count;
});

const resetPageKey = computed(() => (
  `${keyword.value}|${selectedTypes.value.join(',')}|${activeFilterCount.value}|${filteredShips.value.length}`
));

const isAllSelected = computed(() => selectedTypes.value.length === types.length);

function toggleType(idx: number): void {
  if (selectedTypes.value.includes(idx)) {
    selectedTypes.value = selectedTypes.value.filter((v) => v !== idx);
  } else {
    selectedTypes.value = selectedTypes.value.concat(idx);
  }
}

function toggleAllTypes(): void {
  if (isAllSelected.value) {
    selectedTypes.value = [];
  } else {
    selectedTypes.value = types.map((v) => v.value);
  }
}

function updateFilter(updater: (draft: ShipFilter) => void): void {
  updater(shipFilter.value);
}

function resetFilter(): void {
  keyword.value = '';
  shipFilter.value = createDefaultFilter();
}

function renderMeterCell(key: StatKey, value: number, lowerBetter = false) {
  const range = statRanges.value[key];
  const best = isPeakStat(range, value, lowerBetter, false);
  const width = calcStatMeterPercent(range, value);
  return h(
    'div',
    {
      class: [
        'relative flex min-h-[22px] min-w-[50px] items-center justify-end overflow-hidden pr-1 tabular-nums',
        best ? 'shadow-[inset_3px_0_0_var(--status-success)]' : '',
      ],
    },
    [
      h('i', {
        class: [
          'pointer-events-none absolute left-0 top-1 bottom-1 rounded-xs',
          lowerBetter
            ? best ? 'bg-status-success/45' : 'bg-status-warning/30'
            : best ? 'bg-status-success/45' : 'bg-accent/25',
        ],
        style: { width: `${width}%` },
      }),
      h(
        'span',
        {
          class: ['relative', best ? 'font-bold text-status-success' : 'text-text-primary'],
        },
        String(value),
      ),
    ],
  );
}

const columns = computed<UiDataTableColumn<ShipMaster>[]>(() => [
  {
    id: 'banner',
    header: '',
    enableSorting: false,
    meta: {
      width: '120px',
      headerClass: 'sticky left-0 z-20 w-[120px] min-w-[120px] bg-subtle p-0',
      cellClass: 'sticky left-0 z-[1] w-[120px] min-w-[120px] bg-surface p-0 transition-colors group-hover/row:bg-row-hover',
    },
    cell: ({ row }) => h('img', {
      src: assetUrl(`img/ship/banner/${row.original.id}.png`),
      alt: getShipName(row.original),
      loading: 'lazy',
      class: 'block h-[30px] w-[120px] object-contain',
    }),
  },
  {
    id: 'name',
    accessorFn: (row) => getShipName(row),
    header: () => t('Common.艦娘名'),
    meta: {
      headerClass: 'sticky left-[120px] z-20 min-w-[120px] border-r border-border-subtle/70 bg-subtle',
      cellClass: 'sticky left-[120px] z-[1] max-w-[150px] border-r border-border-subtle/70 bg-surface transition-colors group-hover/row:bg-row-hover',
    },
    cell: ({ row }) => h(
      'span',
      {
        class: 'block truncate text-[11.5px] font-medium text-text-primary',
        title: row.original.name,
      },
      getShipName(row.original),
    ),
  },
  {
    id: 'hp',
    accessorKey: 'hp',
    header: () => t('Common.耐久'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('hp', row.original.hp),
  },
  {
    id: 'fire',
    accessorKey: 'fire',
    header: () => t('Common.火力'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('fire', row.original.fire),
  },
  {
    id: 'armor',
    accessorKey: 'armor',
    header: () => t('Common.装甲'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('armor', row.original.armor),
  },
  {
    id: 'torpedo',
    accessorKey: 'torpedo',
    header: () => t('Common.雷装'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('torpedo', row.original.torpedo),
  },
  {
    id: 'night',
    accessorKey: 'night',
    header: () => t('Common.夜戦'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('night', row.original.night),
  },
  {
    id: 'maxAvoid',
    accessorKey: 'maxAvoid',
    header: () => t('Common.回避'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('maxAvoid', row.original.maxAvoid),
  },
  {
    id: 'antiAir',
    accessorKey: 'antiAir',
    header: () => t('Common.対空'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('antiAir', row.original.antiAir),
  },
  {
    id: 'maxAsw',
    accessorKey: 'maxAsw',
    header: () => t('Common.対潜'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('maxAsw', row.original.maxAsw),
  },
  {
    id: 'speed',
    accessorKey: 'speed',
    header: () => t('Common.速力'),
    meta: { align: 'right' },
    cell: ({ row }) => h('span', { class: 'whitespace-nowrap text-[11px]' }, formatSpeedLabel(row.original.speed, t)),
  },
  {
    id: 'maxScout',
    accessorKey: 'maxScout',
    header: () => t('Common.索敵'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('maxScout', row.original.maxScout),
  },
  {
    id: 'range',
    accessorKey: 'range',
    header: () => t('Common.射程'),
    meta: { align: 'right' },
    cell: ({ row }) => h(
      'span',
      { class: 'whitespace-nowrap text-[11px]' },
      RANGE_TEXT[row.original.range] ? t(`Common.${RANGE_TEXT[row.original.range]}`) : '-',
    ),
  },
  {
    id: 'luck',
    accessorKey: 'luck',
    header: () => t('Common.運'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('luck', row.original.luck),
  },
  {
    id: 'maxLuck',
    accessorKey: 'maxLuck',
    header: () => t('Database.運上限'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('maxLuck', row.original.maxLuck),
  },
  {
    id: 'fuel',
    accessorKey: 'fuel',
    header: () => t('Common.燃料'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('fuel', row.original.fuel, true),
  },
  {
    id: 'ammo',
    accessorKey: 'ammo',
    header: () => t('Common.弾薬'),
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => renderMeterCell('ammo', row.original.ammo, true),
  },
]);
</script>

<template>
  <div class="flex flex-col gap-2">
    <UiDataTable
      :data="filteredShips"
      :columns="columns"
      :page-size="50"
      :page-size-options="[20, 50, 100]"
      :reset-page-key="resetPageKey"
      show-first-last-page
      max-height="52vh"
      sticky-header
      :get-row-id="(row) => String(row.id)"
    >
      <template #toolbar>
        <div class="flex flex-col gap-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative w-full sm:w-56">
              <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <UiInput
                v-model="keyword"
                :placeholder="t('Database.名称検索')"
                class="h-7 pl-7 pr-7 text-xs"
              />
              <button
                v-if="keyword"
                type="button"
                class="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:bg-subtle hover:text-text-primary"
                @click="keyword = ''"
              >
                <IconClose class="h-3.5 w-3.5" />
              </button>
            </div>

            <UiButton variant="outline" size="sm" @click="filterDialogOpen = true">
              <IconFilterVariant class="h-3.5 w-3.5" />
              <span>{{ t('Common.絞り込み') }}</span>
              <UiBadge v-if="activeFilterCount > 0" variant="accent" size="xs" class="tabular-nums">
                {{ activeFilterCount }}
              </UiBadge>
            </UiButton>

            <UiButton variant="ghost" size="sm" @click="resetFilter">
              {{ t('Common.リセット') }}
            </UiButton>

            <span class="ml-auto text-[11px] text-text-muted tabular-nums">
              {{ filteredShips.length.toLocaleString() }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-1">
            <button
              type="button"
              class="cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors"
              :class="isAllSelected
                ? 'border-accent/60 bg-accent-soft text-accent'
                : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle hover:text-text-primary'"
              @click="toggleAllTypes"
            >
              {{ t('Database.全選択') }}
            </button>
            <button
              v-for="typeItem in types"
              :key="typeItem.value"
              type="button"
              class="cursor-pointer rounded-md border px-2 py-0.5 text-[11px] transition-colors"
              :class="selectedTypes.includes(typeItem.value)
                ? 'border-status-success/60 bg-status-success-soft font-medium text-status-success'
                : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle hover:text-text-primary'"
              @click="toggleType(typeItem.value)"
            >
              {{ t(`SType.${typeItem.text}`) }}
            </button>
          </div>
        </div>
      </template>
    </UiDataTable>

    <ShipMasterFilterDialog
      v-model:open="filterDialogOpen"
      :ship-filter="shipFilter"
      :visible-filters="visibleFilters"
      @update-filter="updateFilter"
      @reset="resetFilter"
    />
  </div>
</template>
