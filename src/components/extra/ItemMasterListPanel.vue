<script setup lang="ts">
import { computed, h, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import IconOpenInNew from '~icons/mdi/open-in-new';
import IconSync from '~icons/mdi/sync';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipValidation from '@/classes/fleet/shipValidation';
import ItemMaster from '@/classes/item/itemMaster';
import type { ViewShip } from '@/composables/shipPickerFilter';
import {
  buildNumericStatRanges,
  calcStatMeterPercent,
  filterMasterItems,
  getAntiAirResistItems,
  isPeakStat,
} from '@/lib/extraCalculatorLogic';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import ShipPickerDialog from '@/components/fleet/ShipPickerDialog.vue';
import {
  UiButton,
  UiDataTable,
  UiInput,
  UiSwitch,
  type UiDataTableColumn,
} from '@/components/ui';

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+'];
const STAT_KEYS = [
  'fire',
  'torpedo',
  'bomber',
  'antiAir',
  'asw',
  'scout',
  'accuracy',
  'avoid',
  'armor',
  'interception',
  'antiBomber',
  'radius',
] as const;

type StatKey = (typeof STAT_KEYS)[number];

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const keyword = ref('');
const selectedShip = shallowRef<ShipMaster>(new ShipMaster());
const shipPickerOpen = ref(false);
const isStockOnly = ref(false);
const isEnemyMode = ref(false);
const selectedTypes = ref<number[]>(Const.ITEM_TYPES_ALT.map((v) => v.id));

const activeItemStock = computed(() => (
  stockStore.existsTempStock ? stockStore.tempItemStock : stockStore.itemStock
));
const hasItemStock = computed(() => activeItemStock.value.length > 0);
const effectiveStockOnly = computed(() => isStockOnly.value && hasItemStock.value);

watch(
  () => [settingStore.settingLoadCompleted, stockStore.existsTempStock] as const,
  ([loaded, hasTemp]) => {
    if (hasTemp) {
      isStockOnly.value = true;
    } else if (loaded) {
      isStockOnly.value = settingStore.setting.isStockOnlyForItemList;
    }
  },
  { immediate: true },
);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

function getItemName(item: ItemMaster): string {
  return needTrans.value ? String(t(item.name)) : item.name;
}

const baseItems = computed<readonly ItemMaster[]>(() => {
  if (!selectedShip.value.id) return masterStore.items;
  return masterStore.items.filter((v) => ShipValidation.isValidItem(selectedShip.value, v));
});

const enabledTypes = computed(() => {
  const apis = new Set(baseItems.value.map((v) => v.apiTypeId));
  return Const.ITEM_TYPES_ALT.filter((type) => type.types.some((api) => apis.has(api)));
});

const filteredItems = computed(() => filterMasterItems({
  baseItems: baseItems.value,
  selectedTypeIds: selectedTypes.value,
  isEnemyMode: isEnemyMode.value,
  isStockOnly: effectiveStockOnly.value && !isEnemyMode.value,
  itemStock: activeItemStock.value,
  keyword: keyword.value,
  getItemDisplayName: getItemName,
}));

const statRanges = computed(() => buildNumericStatRanges(filteredItems.value, STAT_KEYS));

const aaResistItems = computed(() => getAntiAirResistItems(masterStore.items));
const avoidTexts = Const.AVOID_TYPE.map((v) => v.text);
const avoidC1 = Const.AVOID_TYPE.map((v) => v.c1);
const avoidC2 = Const.AVOID_TYPE.map((v) => v.c2);

const resetPageKey = computed(() => (
  `${keyword.value}|${selectedShip.value.id}|${effectiveStockOnly.value}|${isEnemyMode.value}|${selectedTypes.value.join(',')}|${filteredItems.value.length}`
));

function toggleType(id: number): void {
  if (id === -1) {
    const allIds = Const.ITEM_TYPES_ALT.map((v) => v.id);
    selectedTypes.value = selectedTypes.value.length === allIds.length ? [] : allIds;
  } else if (selectedTypes.value.includes(id)) {
    selectedTypes.value = selectedTypes.value.filter((v) => v !== id);
  } else {
    selectedTypes.value = selectedTypes.value.concat(id);
  }
}

function handleSelectShip(viewShip: ViewShip): void {
  selectedShip.value = viewShip.ship;
}

function clearShip(): void {
  selectedShip.value = new ShipMaster();
}

function renderMeterCell(key: StatKey, value: number) {
  const range = statRanges.value[key];
  const best = isPeakStat(range, value, false, true);
  const width = calcStatMeterPercent(range, value);
  return h(
    'div',
    {
      class: [
        'relative flex min-h-[22px] min-w-[46px] items-center justify-end overflow-hidden pr-1 tabular-nums',
        best ? 'shadow-[inset_3px_0_0_var(--accent)]' : '',
      ],
    },
    [
      h('i', {
        class: [
          'pointer-events-none absolute left-0 top-1 bottom-1 rounded-xs',
          best ? 'bg-accent/50' : 'bg-accent/22',
        ],
        style: { width: `${width}%` },
      }),
      h(
        'span',
        {
          class: [
            'relative',
            value < 0
              ? 'text-status-danger'
              : best
                ? 'font-bold text-accent'
                : 'text-text-primary',
          ],
        },
        String(value),
      ),
    ],
  );
}

const columns = computed<UiDataTableColumn<ItemMaster>[]>(() => [
  {
    id: 'icon',
    header: '',
    enableSorting: false,
    meta: {
      width: '36px',
      headerClass: 'sticky left-0 z-20 w-[36px] min-w-[36px] bg-subtle p-0',
      cellClass: 'sticky left-0 z-[1] w-[36px] min-w-[36px] bg-surface p-0 transition-colors group-hover/row:bg-row-hover',
    },
    cell: ({ row }) => h('img', {
      src: assetUrl(`img/type/icon${row.original.iconTypeId}.png`),
      alt: '',
      loading: 'lazy',
      class: 'mx-auto block h-[28px] w-[28px] object-contain',
    }),
  },
  {
    id: 'name',
    accessorFn: (row) => getItemName(row),
    header: () => t('Common.装備名'),
    meta: {
      headerClass: 'sticky left-[36px] z-20 min-w-[180px] border-r border-border-subtle/70 bg-subtle',
      cellClass: 'sticky left-[36px] z-[1] min-w-[180px] max-w-[240px] border-r border-border-subtle/70 bg-surface transition-colors group-hover/row:bg-row-hover',
    },
    cell: ({ row }) => h(
      'span',
      {
        class: [
          'block truncate text-[11.5px]',
          row.original.isSpecial ? 'font-medium text-status-success' : 'text-text-primary',
        ],
        title: row.original.name,
      },
      getItemName(row.original),
    ),
  },
  {
    id: 'id',
    accessorKey: 'id',
    header: 'id',
    meta: { align: 'right', numeric: true },
  },
  ...STAT_KEYS.map((key): UiDataTableColumn<ItemMaster> => {
    const labelKeyMap: Record<StatKey, string> = {
      fire: 'Common.火力',
      torpedo: 'Common.雷装',
      bomber: 'Common.爆装',
      antiAir: 'Common.対空',
      asw: 'Common.対潜',
      scout: 'Common.索敵',
      accuracy: 'Common.命中',
      avoid: 'Common.回避',
      armor: 'Common.装甲',
      interception: 'Common.迎撃',
      antiBomber: 'Common.対爆',
      radius: 'Common.半径',
    };
    return {
      id: key,
      accessorKey: key,
      header: () => t(labelKeyMap[key]),
      meta: { align: 'right', numeric: true },
      cell: ({ row }) => renderMeterCell(key, row.original[key]),
    };
  }),
  {
    id: 'range',
    accessorKey: 'range',
    header: () => t('Common.射程'),
    meta: { align: 'right' },
    cell: ({ row }) => h(
      'span',
      { class: 'whitespace-nowrap text-[11px]' },
      RANGE_TEXT[row.original.range] ? t(`Common.${RANGE_TEXT[row.original.range]}`) : '',
    ),
  },
]);
</script>

<template>
  <div class="flex flex-col gap-5">
    <UiDataTable
      :data="filteredItems"
      :columns="columns"
      :page-size="50"
      :page-size-options="[50, 100, 150]"
      :reset-page-key="resetPageKey"
      show-first-last-page
      max-height="48vh"
      sticky-header
      :get-row-id="(row) => String(row.id)"
    >
      <template #toolbar>
        <div class="flex flex-col gap-2.5">
          <div class="flex flex-wrap items-center gap-2.5">
            <div class="relative w-full sm:w-52">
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

            <div class="flex items-center gap-1">
              <template v-if="selectedShip.id">
                <button
                  type="button"
                  class="flex cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-elevated px-1 py-0.5 pr-2 transition-colors hover:border-accent/60 hover:bg-subtle"
                  @click="shipPickerOpen = true"
                >
                  <img
                    :src="assetUrl(`img/ship/banner/${selectedShip.id}.png`)"
                    :alt="getShipName(selectedShip)"
                    class="h-[26px] w-[104px] rounded-xs object-contain"
                  />
                  <span class="max-w-[120px] truncate text-xs text-text-primary">{{ getShipName(selectedShip) }}</span>
                </button>
                <UiButton variant="ghost" size="icon" class="h-7 w-7" @click="shipPickerOpen = true">
                  <IconSync class="h-3.5 w-3.5" />
                </UiButton>
                <UiButton variant="ghost" size="icon" class="h-7 w-7" @click="clearShip">
                  <IconClose class="h-3.5 w-3.5" />
                </UiButton>
              </template>
              <UiButton v-else variant="primary" size="sm" @click="shipPickerOpen = true">
                {{ t('Extra.搭載可能な装備で絞り込み') }}
              </UiButton>
            </div>

            <div class="ml-auto flex flex-wrap items-center gap-3">
              <UiSwitch
                v-if="hasItemStock"
                v-model="isStockOnly"
                :disabled="isEnemyMode"
                :label="t('ItemList.所持装備反映')"
              />
              <UiSwitch
                v-model="isEnemyMode"
                :disabled="Boolean(keyword.trim()) || effectiveStockOnly"
                :label="t('ItemList.敵装備')"
              />
            </div>
          </div>

          <div
            class="flex flex-wrap items-center gap-1"
            :class="keyword.trim() ? 'pointer-events-none opacity-40' : ''"
          >
            <button
              type="button"
              class="cursor-pointer rounded-md border border-border-subtle px-2 py-1 text-[11px] font-semibold text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
              @click="toggleType(-1)"
            >
              ALL
            </button>
            <button
              v-for="typeItem in enabledTypes"
              :key="typeItem.id"
              type="button"
              class="cursor-pointer rounded-md border p-1 transition-colors"
              :class="selectedTypes.includes(typeItem.id)
                ? 'border-accent/60 bg-accent-soft'
                : 'border-transparent hover:bg-subtle'"
              :title="t(`EType.${typeItem.text}`)"
              @click="toggleType(typeItem.id)"
            >
              <img :src="assetUrl(`img/type/type${typeItem.id}.png`)" alt="" class="h-7 w-7 object-contain" />
            </button>
          </div>
        </div>
      </template>
    </UiDataTable>

    <!-- Anti-air shotdown resistance planes -->
    <section class="flex flex-col gap-2">
      <div class="flex items-center gap-2 text-xs font-semibold text-text-secondary">
        <span>{{ t('Extra.対空射撃回避機体一覧') }}</span>
        <span class="h-px flex-1 bg-border-subtle"></span>
      </div>

      <div class="max-h-[65vh] overflow-auto rounded-xl border border-border-subtle bg-surface">
        <table class="w-full border-collapse text-xs text-text-primary">
          <thead class="sticky top-0 z-10 border-b border-border-subtle bg-subtle/95 text-[11px] font-medium text-text-secondary backdrop-blur-xs">
            <tr>
              <th class="px-2.5 py-2 text-right">id</th>
              <th class="sticky left-0 z-20 bg-subtle/95 px-2.5 py-2 text-left">{{ t('Common.装備名') }}</th>
              <th class="px-2.5 py-2 text-right whitespace-nowrap">{{ t('Common.射撃回避') }}</th>
              <th class="px-2.5 py-2 text-right whitespace-nowrap">{{ t('Fleet.加重対空補正') }}</th>
              <th class="px-2.5 py-2 text-right whitespace-nowrap">{{ t('Fleet.艦隊防空補正') }}</th>
              <th class="px-2.5 py-2 text-center">wiki</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle/70">
            <tr
              v-for="item in aaResistItems"
              :key="item.id"
              class="group/row transition-colors hover:bg-row-hover"
            >
              <td class="px-2.5 py-1.5 text-right text-text-muted tabular-nums">{{ item.id }}</td>
              <td class="sticky left-0 z-[1] bg-surface px-2.5 py-1.5 transition-colors group-hover/row:bg-row-hover">
                <div class="flex items-center gap-1.5 whitespace-nowrap">
                  <img :src="assetUrl(`img/type/icon${item.iconTypeId}.png`)" alt="" class="h-6 w-6 shrink-0 object-contain" />
                  <span :class="item.isSpecial ? 'font-medium text-status-success' : ''">
                    {{ getItemName(item) }}
                  </span>
                </div>
              </td>
              <td class="px-2.5 py-1.5 text-right whitespace-nowrap">
                {{ avoidTexts[item.avoidId] ? t(`Common.回避性能.${avoidTexts[item.avoidId]}`) : '' }}
              </td>
              <td class="px-2.5 py-1.5 text-right tabular-nums">{{ avoidC1[item.avoidId] }}</td>
              <td class="px-2.5 py-1.5 text-right tabular-nums">{{ avoidC2[item.avoidId] }}</td>
              <td class="px-2.5 py-1.5 text-center">
                <a
                  v-if="!item.isEnemyItem"
                  :href="ItemMaster.getWikiURL(item)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-0.5 text-accent hover:underline"
                >
                  <span>wiki</span>
                  <IconOpenInNew class="h-3 w-3" />
                </a>
                <span v-else class="text-text-muted">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <ShipPickerDialog
      v-model:open="shipPickerOpen"
      :enabled-user-ship="false"
      @select="handleSelectShip"
    />
  </div>
</template>
