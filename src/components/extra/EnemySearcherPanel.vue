<script setup lang="ts">
import { computed, h, onMounted, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconInformationOutline from '~icons/mdi/information-outline';
import IconLoading from '~icons/mdi/loading';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import { formatEnemyDisplayName } from '@/composables/enemyMutations';
import {
  buildEnemyFleetFromCell,
  searchEnemyHabitats,
  type HabitatCellResult,
} from '@/lib/extraCalculatorLogic';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import EnemyDetailDialog from '@/components/enemy/EnemyDetailDialog.vue';
import EnemyPickerDialog from '@/components/enemy/EnemyPickerDialog.vue';
import {
  UiButton,
  UiDataTable,
  UiInput,
  UiSwitch,
  type UiDataTableColumn,
} from '@/components/ui';
import EnemyHabitatMapDialog from './EnemyHabitatMapDialog.vue';

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const keyword = ref('');
const withoutPast = ref(true);
const targetEnemy = shallowRef<Enemy>(new Enemy());
const enemyPickerOpen = ref(false);

const selectedCell = shallowRef<HabitatCellResult | null>(null);
const selectedFleet = shallowRef<EnemyFleet | null>(null);
const mapDialogOpen = ref(false);
const detailDialogOpen = ref(false);

onMounted(() => {
  if (!masterStore.cellsLoaded && !masterStore.cellsLoading) {
    void masterStore.loadCellData();
  }
});

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getEnemyName(name: string): string {
  return formatEnemyDisplayName(name, needTrans.value, t);
}

function getLevelText(level: number): string {
  const label = ['', '丁', '丙', '乙', '甲'][level];
  return label ? t(`Difficulty.${label}`) : '';
}

function getCellName(type: number): string {
  const found = Const.CELL_TYPES.find((v) => v.value === type);
  return found ? t(`Common.${found.text}`) : '';
}

const hitCells = computed<HabitatCellResult[]>(() => {
  if (!targetEnemy.value.data.id || !masterStore.cells.length) return [];
  return searchEnemyHabitats({
    targetEnemyId: targetEnemy.value.data.id,
    cells: masterStore.cells,
    worlds: masterStore.worlds,
    maps: masterStore.maps,
    withoutPast: withoutPast.value,
    translateDetail: (detail) => t(`Enemies.${detail}`),
  });
});

const filteredCells = computed<HabitatCellResult[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return hitCells.value;
  return hitCells.value.filter((cell) => (
    `${cell.area} ${cell.name} ${cell.node} ${cell.detail}`.toLowerCase().includes(kw)
  ));
});

const resetPageKey = computed(() => (
  `${targetEnemy.value.data.id}|${withoutPast.value}|${keyword.value}|${filteredCells.value.length}`
));

function handleSelectEnemy(enemyMaster: EnemyMaster): void {
  if (!enemyMaster?.id) return;
  targetEnemy.value = Enemy.createEnemyFromMasterId(
    enemyMaster.id,
    false,
    masterStore.enemies,
    masterStore.items,
  );
}

function handleOpenMap(cell: HabitatCellResult): void {
  selectedCell.value = cell;
  selectedFleet.value = buildEnemyFleetFromCell(cell.data, masterStore.enemies, masterStore.items);
  mapDialogOpen.value = true;
}

const columns = computed<UiDataTableColumn<HabitatCellResult>[]>(() => [
  {
    id: 'area',
    accessorKey: 'area',
    header: () => t('Enemies.海域'),
    meta: { width: '76px' },
  },
  {
    id: 'name',
    accessorKey: 'name',
    header: () => t('Enemies.海域名'),
    cell: ({ row }) => h('span', { class: 'text-[11.5px] whitespace-nowrap' }, row.original.name),
  },
  {
    id: 'node',
    accessorKey: 'node',
    header: () => t('Enemies.セル'),
  },
  {
    id: 'detail',
    accessorKey: 'detail',
    header: () => t('Enemies.詳細'),
  },
  {
    id: 'type',
    accessorKey: 'type',
    header: () => t('Enemies.戦闘形式'),
    cell: ({ row }) => h('span', { class: 'text-[11.5px] whitespace-nowrap' }, getCellName(row.original.type)),
  },
  {
    id: 'level',
    accessorKey: 'level',
    header: () => t('Difficulty.難易度'),
    cell: ({ row }) => h('span', { class: 'text-[11.5px] whitespace-nowrap' }, getLevelText(row.original.level)),
  },
  {
    id: 'radius',
    accessorKey: 'radius',
    header: () => t('Common.半径'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'actions',
    header: () => t('Extra.艦隊詳細'),
    enableSorting: false,
    meta: { align: 'center', width: '80px' },
    cell: ({ row }) => h(
      UiButton,
      {
        variant: 'ghost',
        size: 'icon',
        class: 'h-7 w-7 text-accent hover:bg-accent-soft',
        onClick: (event: MouseEvent) => {
          event.stopPropagation();
          handleOpenMap(row.original);
        },
      },
      () => h(IconInformationOutline, { class: 'h-4 w-4' }),
    ),
  },
]);
</script>

<template>
  <div class="flex flex-col gap-3">
    <UiDataTable
      :data="filteredCells"
      :columns="columns"
      :page-size="50"
      :page-size-options="[50, 100, 150]"
      :reset-page-key="resetPageKey"
      show-first-last-page
      max-height="50vh"
      sticky-header
      :get-row-id="(row, idx) => `${row.data.area}-${row.node}-${row.level}-${idx}`"
    >
      <template #toolbar>
        <div class="flex flex-col gap-2.5">
          <div class="flex flex-wrap items-center gap-3">
            <UiButton variant="primary" size="sm" @click="enemyPickerOpen = true">
              {{ t('Extra.検索する敵艦を選択') }}
            </UiButton>

            <div v-if="masterStore.cellsLoading" class="inline-flex items-center gap-1.5 text-xs text-text-secondary">
              <IconLoading class="h-3.5 w-3.5 animate-spin text-accent" />
              <span>{{ t('Common.マスターデータ読込中') }}</span>
            </div>

            <template v-if="targetEnemy.data.id">
              <div class="flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-elevated px-2 py-1">
                <img
                  :src="assetUrl(`img/ship/banner/${targetEnemy.data.id}.png`)"
                  :alt="getEnemyName(targetEnemy.data.name)"
                  class="h-[30px] w-[120px] shrink-0 object-contain"
                />
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-x-2 text-[10.5px] tabular-nums">
                    <span class="font-semibold text-accent">id {{ targetEnemy.data.id }}</span>
                    <span class="text-text-secondary">{{ t('Common.耐久') }} <strong class="text-text-primary">{{ targetEnemy.data.hp }}</strong></span>
                    <span class="text-text-secondary">{{ t('Common.装甲') }} <strong class="text-text-primary">{{ targetEnemy.actualArmor }}</strong></span>
                  </div>
                  <div class="truncate text-xs font-medium text-text-primary">
                    {{ getEnemyName(targetEnemy.data.name) }}
                  </div>
                </div>
              </div>

              <UiSwitch
                v-model="withoutPast"
                :label="t('Extra.過去イベを除外')"
              />
            </template>
          </div>

          <div v-if="targetEnemy.data.id" class="flex items-center gap-2">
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
              {{ filteredCells.length.toLocaleString() }}
            </span>
          </div>
        </div>
      </template>
    </UiDataTable>

    <EnemyPickerDialog
      v-model:open="enemyPickerOpen"
      @select="handleSelectEnemy"
    />

    <EnemyHabitatMapDialog
      v-model:open="mapDialogOpen"
      :cell="selectedCell"
      :fleet="selectedFleet"
      @open-detail="detailDialogOpen = true"
    />

    <EnemyDetailDialog
      v-model:open="detailDialogOpen"
      :fleet="selectedFleet"
    />
  </div>
</template>
