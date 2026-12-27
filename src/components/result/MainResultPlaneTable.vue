<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronRight from '~icons/mdi/chevron-right';
import type AirCalcResult from '@/classes/airCalcResult';
import Const from '@/classes/const';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type Item from '@/classes/item/item';
import {
  getAirStateBadgeVariant,
  getDeathRateSeverity,
  type RemainingFuelAndAmmo,
} from '@/composables/mainResultLogic';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiTooltip } from '@/components/ui';
import SlotRangeBar from './SlotRangeBar.vue';

interface Props {
  fleet: Fleet;
  battles: EnemyFleet[];
  bossFlags: boolean[];
  results: AirCalcResult[];
  formations: number[];
  remainingFuelAndAmmo: RemainingFuelAndAmmo[];
  fleetResource: [number, number];
  airbaseResource: [number, number, number, number];
  hasBattleAirbase: boolean;
  calcSteel: number;
  calcBauxite: number;
  isCalculating?: boolean;
  capturing?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isCalculating: false,
  capturing: false,
});

const emit = defineEmits<{
  'select-ship': [ship: Ship];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

// 再計算直後の一時的な results 縮小（長さ 1 リセット等）でバッジが消えてシフトするのを防ぐ
const displayedResults = shallowRef<AirCalcResult[]>(props.results);

watch(
  [() => props.results, () => props.isCalculating, () => props.battles.length],
  ([nextResults, calculating, battleCount]) => {
    if (
      !calculating
      || displayedResults.value.length !== battleCount
      || nextResults.length >= battleCount
    ) {
      displayedResults.value = nextResults;
    }
  },
  { immediate: true },
);

const shipRows = computed(() => {
  const activeShips = props.fleet.ships.filter((v) => v.isActive && !v.isEmpty);
  const rows: { ship: Ship; data: ShipMaster; items: Item[]; allDeathRate: number }[] = [];
  for (let i = 0; i < activeShips.length; i += 1) {
    const ship = activeShips[i];
    const planes = ship.items.filter((v) => v.data.isPlane);
    if (planes.length) {
      rows.push({
        ship,
        data: ship.data,
        items: planes,
        allDeathRate: ship.allPlaneDeathRate,
      });
    }
  }
  return rows;
});

const battleCount = computed(() => props.battles.length);
const hasAnyNodeOrBoss = computed(() =>
  props.battles.some((ef, i) => Boolean(ef.nodeName || props.bossFlags[i])),
);
const totalColumns = computed(() => 2 + battleCount.value + (props.capturing ? 3 : 4));

const formationNames = computed(() =>
  props.formations.map((val) => {
    const found = Const.FORMATIONS.find((v) => v.value === val);
    return found ? t(`Common.${found.text}`) : '-';
  }),
);

const resourceItems = computed(() => [
  {
    key: 'fuel',
    icon: 'img/util/fuel.png',
    label: t('Common.燃料'),
    fleet: props.fleetResource[0],
    airbase: props.airbaseResource[0],
  },
  {
    key: 'ammo',
    icon: 'img/util/ammo.png',
    label: t('Common.弾薬'),
    fleet: props.fleetResource[1],
    airbase: props.airbaseResource[1],
  },
  {
    key: 'steel',
    icon: 'img/util/steel.png',
    label: t('UI.鋼材'),
    fleet: props.calcSteel,
    airbase: props.airbaseResource[2],
  },
  {
    key: 'bauxite',
    icon: 'img/util/bauxite.png',
    label: t('UI.ボーキ'),
    fleet: props.calcBauxite,
    airbase: props.airbaseResource[3],
  },
]);

function getShipName(master: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(master).map((v) => (v ? t(v) : '')).join('');
  }
  return master.name || '';
}

function getDeathRateClass(rate: number): string {
  const severity = getDeathRateSeverity(rate);
  if (severity === 3) return 'inline-block rounded bg-status-danger-soft/75 px-1 py-0.5 font-semibold leading-tight text-status-danger';
  if (severity === 2) return 'inline-block rounded px-1 py-0.5 font-medium leading-tight text-status-warning';
  if (severity === 1) return 'inline-block rounded px-1 py-0.5 leading-tight text-text-secondary';
  return 'inline-block rounded px-1 py-0.5 leading-tight text-text-muted/45';
}

function getWarningColorClass(level: 0 | 1 | 2 | 3 | 4 | 5): string {
  if (level === 5) return 'font-bold text-red-600 dark:text-red-400';
  if (level === 4) return 'font-bold text-red-500 dark:text-red-400';
  if (level === 3) return 'font-bold text-orange-600 dark:text-orange-400';
  if (level === 2) return 'font-bold text-orange-500 dark:text-orange-300';
  if (level === 1) return 'font-bold text-amber-600 dark:text-amber-400';
  return 'text-text-secondary';
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex flex-wrap items-center justify-between gap-2 px-0.5">
      <h4 class="text-xs font-semibold text-text-primary">{{ t('Result.戦闘開始時の搭載数推移') }}</h4>
      <div v-if="shipRows.length > 0" class="flex flex-wrap items-center gap-3">
        <div class="inline-flex items-center gap-2 text-[10px] text-text-muted">
          <span class="inline-flex items-center gap-1">
            <svg viewBox="0 0 10 10" class="h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <circle cx="5" cy="5" r="3" stroke-width="1" class="fill-status-success stroke-surface" />
            </svg>
            <span>{{ t('Common.平均') }}</span>
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="inline-block h-1.5 w-3 rounded-[2px] bg-status-success/65" aria-hidden="true"></span>
            <span>{{ t('UI.80%区間') }}</span>
          </span>
          <span class="inline-flex items-center gap-1">
            <svg viewBox="0 0 14 10" class="h-2.5 w-3.5 shrink-0" aria-hidden="true">
              <line x1="1.5" x2="12.5" y1="5" y2="5" stroke-width="1.2" class="stroke-text-muted/80" />
              <line x1="1.5" x2="1.5" y1="2" y2="8" stroke-width="1.2" stroke-linecap="round" class="stroke-text-muted/80" />
              <line x1="12.5" x2="12.5" y1="2" y2="8" stroke-width="1.2" stroke-linecap="round" class="stroke-text-muted/80" />
            </svg>
            <span>{{ t('UI.最小〜最大') }}</span>
          </span>
        </div>
        <span v-if="!props.capturing" class="text-[11px] text-text-muted">
          ※ {{ t('Result.行クリックで詳細計算画面展開') }}
        </span>
      </div>
    </div>

    <div class="overflow-x-auto rounded-md border border-border-subtle bg-surface">
      <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
        <thead>
          <tr class="border-b border-border-strong/80 bg-subtle/70 text-[10px] text-text-secondary">
            <th class="px-2 py-1.5 text-left font-medium align-middle">{{ t('Fleet.艦娘') }}</th>
            <th class="px-2 py-1.5 text-left font-medium align-middle">{{ t('Fleet.装備') }}</th>
            <th
              v-for="(enemyFleet, i) in props.battles"
              :key="i"
              class="min-w-[52px] px-1.5 py-1 text-center font-medium align-middle"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              <div class="leading-tight">{{ t('Enemies.x戦目', { number: i + 1 }) }}</div>
              <div
                v-if="hasAnyNodeOrBoss"
                class="mt-0.5 flex min-h-[15px] items-center justify-center gap-0.5"
              >
                <span
                  v-if="enemyFleet.nodeName"
                  class="rounded border border-border-subtle bg-surface/80 px-1 py-px text-[9px] font-medium leading-none text-text-secondary"
                >
                  {{ enemyFleet.nodeName }}
                </span>
                <span
                  v-if="props.bossFlags[i]"
                  class="rounded border border-status-danger/40 bg-status-danger-soft/80 px-1 py-px text-[9px] font-bold leading-none text-status-danger"
                >
                  B
                </span>
              </div>
            </th>
            <th class="border-l border-border-strong/40 px-2 py-1.5 text-center font-medium align-middle">{{ t('Result.出撃後') }}</th>
            <th class="px-2 py-1.5 font-medium align-middle">{{ t('Result.全滅率') }}</th>
            <th class="px-2 py-1.5 font-medium align-middle">{{ t('Result.棒立ち率') }}</th>
            <th v-if="!props.capturing" class="w-6 px-1 py-1.5"></th>
          </tr>
        </thead>

        <tbody>
          <tr v-if="shipRows.length === 0" class="border-b border-border-subtle">
            <td :colspan="totalColumns" class="px-3 py-2 text-center text-[11px] text-text-muted">
              {{ t('UI.搭載航空機なし') }}
            </td>
          </tr>

          <template v-for="(row, i) in shipRows" :key="i">
            <tr
              v-for="(item, j) in row.items"
              :key="`${i}-${j}`"
              class="group cursor-pointer border-b border-border-subtle transition-colors hover:bg-accent-soft/20"
              :class="i > 0 && j === 0 ? 'border-t border-border-strong/60' : ''"
              @click="emit('select-ship', row.ship)"
            >
              <td
                v-if="j === 0"
                :rowspan="row.items.length"
                class="px-2 py-1 text-left align-middle"
              >
                <div class="flex items-center gap-1.5">
                  <img
                    v-if="row.data.id > 0"
                    :src="assetUrl(`img/ship/banner/${row.data.id}.png`)"
                    :alt="getShipName(row.data)"
                    class="h-3.5 w-14 shrink-0 rounded-[2px] object-contain"
                  />
                  <span
                    class="max-w-20 truncate text-xs font-medium text-text-primary sm:max-w-24"
                    :title="getShipName(row.data)"
                  >
                    {{ getShipName(row.data) }}
                  </span>
                </div>
              </td>
              <td class="px-1.5 py-0.5 text-left" :class="`type-${item.data.iconTypeId}`">
                <div class="flex items-center gap-1">
                  <img
                    :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                    alt=""
                    class="h-4 w-4 shrink-0 object-contain"
                  />
                  <span
                    class="max-w-28 truncate text-[11px] text-text-primary sm:max-w-36"
                    :title="needTrans ? t(item.data.name) : item.data.name"
                  >
                    {{ needTrans ? t(item.data.name) : item.data.name }}
                  </span>
                </div>
              </td>
              <td
                v-for="k in battleCount"
                :key="k"
                class="px-1.5 py-0.5"
                :class="[
                  k === 1 ? 'border-l border-border-strong/60' : '',
                  (item.slotHistories[k - 1] ?? 0) === 0 ? 'text-status-danger/75' : 'text-text-primary',
                ]"
              >
                {{ item.slotHistories[k - 1] ?? 0 }}
              </td>
              <td class="border-l border-border-strong/40 px-2 py-0.5">
                <SlotRangeBar
                  :item="item"
                  :capturing="props.capturing"
                  :tooltip-delay="settingStore.setting.popUpCount"
                />
              </td>
              <td class="px-2 py-0.5">
                <span :class="getDeathRateClass(item.deathRate)">
                  {{ item.deathRate > 0 ? `${item.deathRate}%` : '-' }}
                </span>
              </td>
              <td
                v-if="j === 0"
                :rowspan="row.items.length"
                class="px-2 py-0.5 align-middle"
                :class="!row.data.isCV ? 'opacity-40' : ''"
              >
                <span :class="getDeathRateClass(row.allDeathRate)">
                  {{ row.allDeathRate > 0 ? `${row.allDeathRate}%` : '-' }}
                </span>
              </td>
              <td v-if="j === 0 && !props.capturing" :rowspan="row.items.length" class="px-1 py-0.5 text-center align-middle">
                <IconChevronRight class="inline-block h-3.5 w-3.5 text-text-muted/50 transition-colors group-hover:text-accent" />
              </td>
            </tr>
          </template>
        </tbody>

        <!-- Aligned per-battle summary rows + embedded resource consumption KPI panel -->
        <tfoot class="border-t-2 border-border-strong/70 bg-elevated/35">
          <!-- Row 1: Ally average air power + embedded resource consumption panel -->
          <tr class="border-b border-border-subtle/70">
            <td rowspan="2" class="border-b border-border-subtle px-2 py-1 text-left align-middle text-text-secondary">
              <div class="font-medium text-text-primary leading-tight">{{ t('Common.制空値') }}</div>
              <div class="text-[9px] text-text-muted leading-tight">({{ t('Common.平均') }})</div>
            </td>
            <td class="px-2 py-1 text-left text-[10px] text-text-secondary">
              {{ t('Fleet.自艦隊') }}
            </td>
            <td
              v-for="(_, i) in props.battles"
              :key="i"
              class="px-1.5 py-1 text-center font-semibold text-text-primary"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              {{ displayedResults[i] ? displayedResults[i].avgAirPower : '-' }}
            </td>
            <td
              rowspan="5"
              :colspan="props.capturing ? 3 : 4"
              class="border-l border-border-strong/60 bg-elevated/65 px-3 py-2 align-middle text-left"
            >
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between gap-2 border-b border-border-subtle pb-1">
                  <span class="text-[10px] font-semibold text-text-primary">{{ t('Result.消費予測') }}</span>
                  <span v-if="props.hasBattleAirbase" class="text-[9px] text-text-muted">( {{ t('Result.基地') }} )</span>
                </div>
                <div class="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 text-[11px] tabular-nums">
                  <template v-for="res in resourceItems" :key="res.key">
                    <img :src="assetUrl(res.icon)" alt="" class="h-4 w-4 shrink-0" :title="res.label" />
                    <div class="flex items-baseline justify-end gap-1 whitespace-nowrap">
                      <span class="font-semibold text-text-primary">{{ res.fleet.toLocaleString() }}</span>
                      <span v-if="props.hasBattleAirbase" class="text-[10px] text-text-muted">
                        ( {{ res.airbase.toLocaleString() }} )
                      </span>
                    </div>
                  </template>
                </div>
              </div>
            </td>
          </tr>

          <!-- Row 2: Enemy average air power -->
          <tr class="border-b border-border-subtle">
            <td class="px-2 py-1 text-left text-[10px] text-text-secondary">
              {{ t('Enemies.敵艦隊') }}
            </td>
            <td
              v-for="(_, i) in props.battles"
              :key="i"
              class="px-1.5 py-1 text-center"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              <span :class="displayedResults[i]?.isUnknownEnemyAirPower ? 'font-semibold text-status-warning' : 'text-text-secondary'">
                {{ displayedResults[i] ? displayedResults[i].avgEnemyAirPower : '-' }}{{ displayedResults[i]?.isUnknownEnemyAirPower ? ' ?' : '' }}
              </span>
            </td>
          </tr>

          <!-- Row 3: Air state badge (fixed height, never unmounts during recalc) -->
          <tr class="border-b border-border-subtle">
            <td colspan="2" class="px-2 py-1 text-left text-[10px] font-medium text-text-secondary">
              {{ t('Result.制空') }}
            </td>
            <td
              v-for="(_, i) in props.battles"
              :key="i"
              class="px-1.5 py-1 text-center"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              <div class="flex min-h-[20px] items-center justify-center">
                <UiBadge
                  :variant="displayedResults[i] ? getAirStateBadgeVariant(displayedResults[i].airState.value) : 'neutral'"
                  size="xs"
                  class="min-w-10 justify-center"
                >
                  {{ displayedResults[i] ? t(`Common.${displayedResults[i].airState.text}`) : '-' }}
                </UiBadge>
              </div>
            </td>
          </tr>

          <!-- Row 4: Formation -->
          <tr class="border-b border-border-subtle">
            <td colspan="2" class="px-2 py-1 text-left text-[10px] font-medium text-text-secondary">
              {{ t('Common.陣形') }}
            </td>
            <td
              v-for="(name, i) in formationNames"
              :key="i"
              class="px-1.5 py-1 text-center text-[10px] text-text-secondary"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              {{ name }}
            </td>
          </tr>

          <!-- Row 5: Remaining fuel & ammo stacked vertically per battle -->
          <tr>
            <td colspan="2" class="px-2 py-1.5 text-left text-[10px] font-medium text-text-secondary">
              {{ t('Common.燃料') }} &amp; {{ t('Common.弾薬') }}
            </td>
            <td
              v-for="(entry, i) in props.remainingFuelAndAmmo"
              :key="i"
              class="px-1.5 py-1 text-center"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              <UiTooltip
                :disabled="props.capturing"
                :delay-duration="settingStore.setting.popUpCount"
                side="top"
                class="p-2"
              >
                <div class="inline-flex flex-col items-end gap-0.5 text-[10px] leading-tight">
                  <span class="inline-flex items-center gap-0.5">
                    <img :src="assetUrl('img/util/fuel.png')" alt="" class="h-3.5 w-3.5 shrink-0" />
                    <span :class="getWarningColorClass(entry.fuel.level)">{{ entry.fuel.value }}%</span>
                  </span>
                  <span class="inline-flex items-center gap-0.5">
                    <img :src="assetUrl('img/util/ammo.png')" alt="" class="h-3.5 w-3.5 shrink-0" />
                    <span :class="getWarningColorClass(entry.ammo.level)">{{ entry.ammo.value }}%</span>
                  </span>
                </div>
                <template #content>
                  <div class="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-[11px] font-normal tabular-nums">
                    <div class="flex items-center gap-1">
                      <img :src="assetUrl('img/util/fuel.png')" alt="" class="h-4 w-4" />
                      <span class="text-text-secondary">{{ t('Result.燃料補正') }}</span>
                    </div>
                    <div class="text-right text-text-primary">
                      {{ entry.fuel.corrText ? t('Result.回避項x', { value: entry.fuel.corrText }) : '-' }}
                    </div>
                    <div class="flex items-center gap-1">
                      <img :src="assetUrl('img/util/ammo.png')" alt="" class="h-4 w-4" />
                      <span class="text-text-secondary">{{ t('Result.残弾薬補正') }}</span>
                    </div>
                    <div class="text-right text-text-primary">
                      {{ entry.ammo.corrText || '-' }}
                    </div>
                  </div>
                </template>
              </UiTooltip>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>
