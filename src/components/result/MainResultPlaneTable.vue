<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type AirCalcResult from '@/classes/airCalcResult';
import Const, { AIR_STATE } from '@/classes/const';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type Item from '@/classes/item/item';
import type { RemainingFuelAndAmmo } from '@/composables/mainResultLogic';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiTooltip } from '@/components/ui';

interface Props {
  fleet: Fleet;
  battleCount: number;
  results: AirCalcResult[];
  formations: number[];
  remainingFuelAndAmmo: RemainingFuelAndAmmo[];
  fleetResource: [number, number];
  airbaseResource: [number, number, number, number];
  hasBattleAirbase: boolean;
  calcSteel: number;
  calcBauxite: number;
  capturing?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  capturing: false,
});

const emit = defineEmits<{
  'select-ship': [ship: Ship];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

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

const formationNames = computed(() =>
  props.formations.map((val) => {
    const found = Const.FORMATIONS.find((v) => v.value === val);
    return found ? t(`Common.${found.text}`) : '-';
  }),
);

function getShipName(master: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(master).map((v) => (v ? t(v) : '')).join('');
  }
  return master.name || '';
}

function getStateBadgeClass(stateVal: number): string {
  if (stateVal === AIR_STATE.KAKUHO) return 'border-air-as-plus/60 bg-air-as-plus/15 text-air-as-plus';
  if (stateVal === AIR_STATE.YUSEI) return 'border-air-as/60 bg-air-as/15 text-air-as';
  if (stateVal === AIR_STATE.KINKO) return 'border-air-ap/60 bg-air-ap/15 text-air-ap';
  if (stateVal === AIR_STATE.RESSEI) return 'border-air-ad/60 bg-air-ad/15 text-air-ad';
  if (stateVal === AIR_STATE.SOSHITSU) return 'border-air-ai/60 bg-air-ai/15 text-air-ai';
  return 'border-border-subtle bg-subtle text-text-muted';
}

function getWarningColorClass(level: 0 | 1 | 2 | 3 | 4 | 5): string {
  if (level === 5) return 'font-bold text-red-600 dark:text-red-400';
  if (level === 4) return 'font-bold text-red-500 dark:text-red-400';
  if (level === 3) return 'font-bold text-orange-600 dark:text-orange-400';
  if (level === 2) return 'font-bold text-orange-500 dark:text-orange-300';
  if (level === 1) return 'font-bold text-amber-600 dark:text-amber-400';
  return 'text-text-primary';
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex flex-wrap items-center justify-between gap-2 px-0.5">
      <h4 class="text-xs font-semibold text-text-primary">{{ t('Result.戦闘開始時の搭載数推移') }}</h4>
      <span v-if="!props.capturing" class="text-[11px] text-text-muted">
        ※ {{ t('Result.行クリックで詳細計算画面展開') }}
      </span>
    </div>

    <div class="overflow-x-auto rounded-md border border-border-subtle">
      <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
        <thead>
          <tr class="border-b border-border-strong bg-subtle/70 text-[10px] text-text-secondary">
            <th class="px-2 py-1 text-center">{{ t('Fleet.艦娘') }}</th>
            <th class="px-2 py-1 text-center">{{ t('Fleet.装備') }}</th>
            <th
              v-for="i in props.battleCount"
              :key="i"
              class="px-1.5 py-1"
              :class="i === 1 ? 'border-l border-border-strong/60' : ''"
            >
              {{ t('Enemies.x戦目', { number: i }) }}
            </th>
            <th class="px-1.5 py-1">{{ t('Result.出撃後') }}</th>
            <th class="px-1.5 py-1">{{ t('Result.全滅率') }}</th>
            <th class="px-1.5 py-1">{{ t('Result.棒立ち率') }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(row, i) in shipRows" :key="i">
            <tr
              v-for="(item, j) in row.items"
              :key="`${i}-${j}`"
              class="cursor-pointer border-b border-border-subtle transition-colors hover:bg-accent-soft/20"
              @click="emit('select-ship', row.ship)"
            >
              <td
                v-if="j === 0"
                :rowspan="row.items.length"
                class="max-w-28 truncate px-2 py-0.5 text-center text-xs text-text-primary"
              >
                {{ getShipName(row.data) }}
              </td>
              <td class="px-1.5 py-0.5 text-left" :class="`type-${item.data.iconTypeId}`">
                <div class="flex items-center gap-1">
                  <img
                    :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                    alt=""
                    class="h-5 w-5 shrink-0 object-contain"
                  />
                  <span class="max-w-36 truncate text-[11px] text-text-primary">
                    {{ needTrans ? t(item.data.name) : item.data.name }}
                  </span>
                </div>
              </td>
              <td
                v-for="k in props.battleCount"
                :key="k"
                class="px-1.5 py-0.5"
                :class="k === 1 ? 'border-l border-border-strong/60' : ''"
              >
                {{ item.slotHistories[k - 1] ?? 0 }}
              </td>
              <td class="px-1.5 py-0.5">{{ item.slotResult }}</td>
              <td class="px-1.5 py-0.5">{{ item.deathRate > 0 ? `${item.deathRate} %` : '-' }}</td>
              <td
                v-if="j === 0"
                :rowspan="row.items.length"
                class="px-1.5 py-0.5"
                :class="!row.data.isCV ? 'opacity-40' : ''"
              >
                {{ row.allDeathRate > 0 ? `${row.allDeathRate} %` : '-' }}
              </td>
            </tr>
          </template>

          <!-- Summary rows -->
          <tr class="border-t border-border-strong">
            <td rowspan="2" class="border-b border-border-subtle px-2 py-1 text-center text-text-secondary">
              {{ t('Common.制空値') }}({{ t('Common.平均') }})
            </td>
            <td class="border-b border-border-subtle px-2 py-1 text-center text-text-secondary">
              {{ t('Fleet.自艦隊') }}
            </td>
            <td
              v-for="(res, i) in props.results"
              :key="i"
              class="border-b border-border-subtle px-1.5 py-1 font-medium text-text-primary"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              {{ res.avgAirPower }}
            </td>
            <td colspan="3" class="border-b border-border-subtle bg-subtle/70 px-2 py-1 text-center text-[10px] font-medium text-text-secondary">
              {{ t('Result.消費予測') }}<span v-if="props.hasBattleAirbase" class="ml-1">( {{ t('Result.基地') }} )</span>
            </td>
          </tr>

          <tr class="border-b border-border-subtle">
            <td class="px-2 py-1 text-center text-text-secondary">{{ t('Enemies.敵艦隊') }}</td>
            <td
              v-for="(res, i) in props.results"
              :key="i"
              class="px-1.5 py-1"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              <span :class="res.isUnknownEnemyAirPower ? 'font-semibold text-status-warning' : 'text-text-primary'">
                {{ res.avgEnemyAirPower }}{{ res.isUnknownEnemyAirPower ? ' ?' : '' }}
              </span>
            </td>
            <td colspan="3" class="px-2 py-0.5">
              <div class="flex items-center justify-center gap-1">
                <img :src="assetUrl('img/util/fuel.png')" alt="" class="h-4 w-4 shrink-0" />
                <span class="w-8 text-right">{{ props.fleetResource[0] }}</span>
                <span v-if="props.hasBattleAirbase" class="text-text-muted">( {{ props.airbaseResource[0] }} )</span>
              </div>
            </td>
          </tr>

          <tr class="border-b border-border-subtle">
            <td colspan="2" class="px-2 py-1 text-center text-text-secondary">{{ t('Result.制空') }}</td>
            <td
              v-for="(res, i) in props.results"
              :key="i"
              class="px-1 py-0.5"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              <span
                class="inline-flex min-w-10 items-center justify-center rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                :class="getStateBadgeClass(res.airState.value)"
              >
                {{ t(`Common.${res.airState.text}`) }}
              </span>
            </td>
            <td colspan="3" class="px-2 py-0.5">
              <div class="flex items-center justify-center gap-1">
                <img :src="assetUrl('img/util/ammo.png')" alt="" class="h-4 w-4 shrink-0" />
                <span class="w-8 text-right">{{ props.fleetResource[1] }}</span>
                <span v-if="props.hasBattleAirbase" class="text-text-muted">( {{ props.airbaseResource[1] }} )</span>
              </div>
            </td>
          </tr>

          <tr class="border-b border-border-subtle">
            <td colspan="2" class="px-2 py-1 text-center text-text-secondary">{{ t('Common.陣形') }}</td>
            <td
              v-for="(name, i) in formationNames"
              :key="i"
              class="px-1.5 py-1 text-text-primary"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              {{ name }}
            </td>
            <td colspan="3" class="px-2 py-0.5">
              <div class="flex items-center justify-center gap-1">
                <img :src="assetUrl('img/util/steel.png')" alt="" class="h-4 w-4 shrink-0" />
                <span class="w-8 text-right">{{ props.calcSteel }}</span>
                <span v-if="props.hasBattleAirbase" class="text-text-muted">( {{ props.airbaseResource[2] }} )</span>
              </div>
            </td>
          </tr>

          <tr>
            <td colspan="2" class="px-2 py-1 text-center text-text-secondary">
              {{ t('Common.燃料') }} &amp; {{ t('Common.弾薬') }}
            </td>
            <td
              v-for="(entry, i) in props.remainingFuelAndAmmo"
              :key="i"
              class="px-1.5 py-0.5"
              :class="i === 0 ? 'border-l border-border-strong/60' : ''"
            >
              <UiTooltip :delay-duration="settingStore.setting.popUpCount" side="top" class="p-2">
                <div class="inline-flex flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5">
                  <span class="inline-flex items-center gap-0.5">
                    <img :src="assetUrl('img/util/fuel.png')" alt="" class="h-4 w-4 shrink-0" />
                    <span :class="getWarningColorClass(entry.fuel.level)">{{ entry.fuel.value }}%</span>
                  </span>
                  <span class="inline-flex items-center gap-0.5">
                    <img :src="assetUrl('img/util/ammo.png')" alt="" class="h-4 w-4 shrink-0" />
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
            <td colspan="3" class="px-2 py-0.5">
              <div class="flex items-center justify-center gap-1">
                <img :src="assetUrl('img/util/bauxite.png')" alt="" class="h-4 w-4 shrink-0" />
                <span class="w-8 text-right">{{ props.calcBauxite }}</span>
                <span v-if="props.hasBattleAirbase" class="text-text-muted">( {{ props.airbaseResource[3] }} )</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
