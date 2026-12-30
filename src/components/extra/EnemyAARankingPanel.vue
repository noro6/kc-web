<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import { formatEnemyDisplayName } from '@/composables/enemyMutations';
import { buildEnemyAARanking, type EnemyAARankingRow } from '@/lib/extraCalculatorLogic';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import {
  UiDataTable,
  UiInput,
  type UiDataTableColumn,
} from '@/components/ui';

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const keyword = ref('');

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getEnemyName(name: string): string {
  return formatEnemyDisplayName(name, needTrans.value, t);
}

const rankingRows = computed<EnemyAARankingRow[]>(() => (
  buildEnemyAARanking(masterStore.enemies, masterStore.items)
));

const filteredRows = computed<EnemyAARankingRow[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return rankingRows.value;
  return rankingRows.value.filter((row) => (
    `${row.enemyId} ${row.name} ${getEnemyName(row.name)}`.toLowerCase().includes(kw)
  ));
});

const resetPageKey = computed(() => `${keyword.value}|${filteredRows.value.length}`);

const columns = computed<UiDataTableColumn<EnemyAARankingRow>[]>(() => [
  {
    id: 'rank',
    accessorKey: 'rank',
    header: () => t('Extra.順位'),
    meta: {
      align: 'right',
      numeric: true,
      width: '60px',
    },
  },
  {
    id: 'banner',
    header: '',
    enableSorting: false,
    meta: {
      width: '120px',
      headerClass: 'w-[120px] min-w-[120px] p-0',
      cellClass: 'w-[120px] min-w-[120px] p-0',
    },
    cell: ({ row }) => h('img', {
      src: assetUrl(`img/ship/banner/${row.original.enemyId}.png`),
      alt: getEnemyName(row.original.name),
      loading: 'lazy',
      class: 'block h-[30px] w-[120px] object-contain',
    }),
  },
  {
    id: 'name',
    accessorFn: (row) => getEnemyName(row.name),
    header: () => t('Common.艦娘名'),
    cell: ({ row }) => h(
      'span',
      {
        class: 'block max-w-[200px] truncate text-xs font-medium text-text-primary',
        title: row.original.name,
      },
      getEnemyName(row.original.name),
    ),
  },
  {
    id: 'antiAir',
    accessorKey: 'antiAir',
    header: () => t('Common.対空'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'antiAirWeight',
    accessorKey: 'antiAirWeight',
    header: () => t('Common.加重対空'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'rateDown',
    accessorKey: 'rateDown',
    header: () => `${t('Fleet.割合撃墜')} (%)`,
    meta: { align: 'right', numeric: true },
    cell: ({ row }) => (100 * row.original.rateDown).toFixed(1),
  },
  {
    id: 'fixDown',
    accessorKey: 'fixDown',
    header: () => `${t('Fleet.固定撃墜')} (${t('Extra.機')})`,
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'canCutIn',
    accessorKey: 'canCutIn',
    header: () => t('Extra.備考'),
    enableSorting: false,
    cell: ({ row }) => (row.original.canCutIn ? t('Extra.対空CI発動可能') : ''),
  },
]);
</script>

<template>
  <UiDataTable
    :data="filteredRows"
    :columns="columns"
    :page-size="50"
    :page-size-options="[50, 100]"
    :reset-page-key="resetPageKey"
    show-first-last-page
    max-height="58vh"
    sticky-header
    :get-row-id="(row) => String(row.enemyId)"
  >
    <template #toolbar>
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative w-full sm:w-64">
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
        <span class="ml-auto text-[11px] text-text-muted tabular-nums">
          {{ filteredRows.length.toLocaleString() }}
        </span>
      </div>
    </template>
  </UiDataTable>
</template>
