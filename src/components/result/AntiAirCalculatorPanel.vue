<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Const from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import {
  buildAntiAirCutInBreakdown,
  buildAntiAirCutInOptions,
  calculateStage2Table,
} from '@/composables/antiAirLogic';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiNumberInput, UiSelect, UiSwitch } from '@/components/ui';

interface Props {
  fleet: Fleet | EnemyFleet;
}

const props = defineProps<Props>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const ships = computed<(Ship | Enemy)[]>(() => {
  if (props.fleet instanceof EnemyFleet) {
    return props.fleet.enemies.filter((v) => v.data.id > 0);
  }
  return props.fleet.ships.filter((v) => v.isActive && !v.isEmpty);
});

const isEnemyMode = computed(() => ships.value[0] instanceof Enemy);

const formation = ref(1);
const avoid = ref(0);
const attackerSlot = ref(18);
const adj1 = ref(1);
const adj2 = ref(1);
const cutInId = ref(0);
const isEnemyFormula = ref(false);
const isAirRaid = ref(false);
const isEnemyUnion = ref(false);
const showAntiAirMode = ref(false);

const isManual = computed(() => avoid.value === Const.MANUAL_AVOID);

watch(
  () => props.fleet,
  (fleet) => {
    const isEnemy = fleet instanceof EnemyFleet;
    isEnemyFormula.value = isEnemy;
    formation.value = fleet.formation;
    cutInId.value = 0;
  },
  { immediate: true },
);

watch(avoid, (val) => {
  if (val !== Const.MANUAL_AVOID) {
    const found = Const.AVOID_TYPE.find((v) => v.value === val);
    if (found) {
      adj1.value = found.c1;
      adj2.value = found.c2;
    }
  }
});

const formationOptions = computed(() =>
  Const.FORMATIONS.map((f) => ({
    value: String(f.value),
    label: locale.value !== 'ja' ? t(`Common.${f.text}`) : f.text,
  })),
);

const avoidOptions = computed(() =>
  Const.AVOID_TYPE.map((a) => ({
    value: String(a.value),
    label: locale.value !== 'ja' ? t(`Common.回避性能.${a.text}`) : a.text,
  })),
);

const cutInOptions = computed(() =>
  buildAntiAirCutInOptions(props.fleet, t('Result.不発')).map((opt) => ({
    value: String(opt.value),
    label: opt.label,
  })),
);

const stage2Result = computed(() => calculateStage2Table({
  fleet: props.fleet,
  ships: ships.value,
  formationValue: formation.value,
  avoidValue: avoid.value,
  adj1: adj1.value,
  adj2: adj2.value,
  attackerSlot: attackerSlot.value,
  cutInId: cutInId.value,
  isEnemyFormula: isEnemyFormula.value,
  isAirRaid: isAirRaid.value,
  isEnemyUnion: isEnemyUnion.value,
}));

const cutInBreakdown = computed(() => buildAntiAirCutInBreakdown(
  props.fleet,
  ships.value,
  t('Result.不発'),
));

interface DonutSegment {
  key: string;
  label: string;
  color: string;
  value: number;
  isFull: boolean;
  path: string;
}

function polarToCartesian(radius: number, angleDeg: number): string {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return `${(50 + radius * Math.cos(rad)).toFixed(3)} ${(50 + radius * Math.sin(rad)).toFixed(3)}`;
}

function buildRingArcPath(startAngle: number, endAngle: number, outerR = 48, innerR = 35): string {
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${polarToCartesian(outerR, startAngle)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${polarToCartesian(outerR, endAngle)}`,
    `L ${polarToCartesian(innerR, endAngle)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${polarToCartesian(innerR, startAngle)}`,
    'Z',
  ].join(' ');
}

const donutSegments = computed<DonutSegment[]>(() => {
  const rows = cutInBreakdown.value.rows;
  let angle = 0;
  const segments: DonutSegment[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row.rate <= 0) continue;
    const sweep = (row.rate / 100) * 360;
    const isFull = sweep >= 359.99;
    segments.push({
      key: `${i}-${row.cutInId}`,
      label: row.cutInId ? `${row.cutInId}${t('UI.種')}` : t('Result.不発'),
      color: row.color,
      value: row.rate,
      isFull,
      path: isFull ? '' : buildRingArcPath(angle, angle + sweep),
    });
    angle += sweep;
  }
  return segments;
});

function getShipName(master: ShipMaster | EnemyMaster): string {
  if (needTrans.value) {
    if (master instanceof ShipMaster) {
      return ShipMaster.getSuffix(master).map((v) => (v ? t(v) : '')).join('');
    }
    if (master.name) {
      return EnemyMaster.getSuffix(master.name).map((v) => (v ? t(v) : '')).join('');
    }
  }
  return master.name || '';
}
</script>

<template>
  <div class="flex flex-col gap-2.5 p-1">
    <!-- Controls -->
    <div class="grid grid-cols-2 gap-2 text-[10px] text-text-secondary sm:grid-cols-3 lg:grid-cols-6">
      <label class="flex flex-col gap-0.5">
        <span>{{ t('Common.陣形') }}</span>
        <UiSelect
          :model-value="String(formation)"
          :options="formationOptions"
          @update:model-value="(v) => { formation = Number(v); }"
        />
      </label>
      <label class="flex flex-col gap-0.5">
        <span>{{ t('Fleet.対空CI') }}</span>
        <UiSelect
          :model-value="String(cutInId)"
          :options="cutInOptions"
          @update:model-value="(v) => { cutInId = Number(v); }"
        />
      </label>
      <label class="flex flex-col gap-0.5">
        <span>{{ t('Fleet.攻撃機搭載数') }}</span>
        <UiNumberInput v-model="attackerSlot" :min="0" :max="999" class="text-right tabular-nums" />
      </label>
      <label class="flex flex-col gap-0.5">
        <span>{{ t('Fleet.対空射撃回避') }}</span>
        <UiSelect
          :model-value="String(avoid)"
          :options="avoidOptions"
          @update:model-value="(v) => { avoid = Number(v); }"
        />
      </label>
      <label class="flex flex-col gap-0.5">
        <span>{{ t('Fleet.加重対空補正') }}</span>
        <UiNumberInput
          v-model="adj1"
          :min="0"
          :max="2"
          :step="0.1"
          :integer="false"
          :disabled="!isManual || showAntiAirMode"
          class="text-right tabular-nums"
        />
      </label>
      <label class="flex flex-col gap-0.5">
        <span>{{ t('Fleet.艦隊防空補正') }}</span>
        <UiNumberInput
          v-model="adj2"
          :min="0"
          :max="2"
          :step="0.1"
          :integer="false"
          :disabled="!isManual || showAntiAirMode"
          class="text-right tabular-nums"
        />
      </label>
    </div>

    <!-- Summary & mode toggles -->
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border-subtle pb-2 text-xs">
      <div class="flex items-center gap-1.5 tabular-nums">
        <span class="text-text-secondary">{{ t('Common.艦隊防空値') }}</span>
        <strong class="text-sm font-bold text-text-primary">{{ stage2Result.fleetAntiAir }}</strong>
      </div>

      <UiSwitch v-model="showAntiAirMode" :label="t('Result.対空CI一覧')" />

      <div v-if="!showAntiAirMode" class="ml-auto flex flex-wrap items-center gap-3 text-[11px] text-text-primary">
        <label class="inline-flex cursor-pointer items-center gap-1.5">
          <input v-model="isAirRaid" type="checkbox" class="accent-accent" />
          <span>{{ t('Fleet.空襲マス') }}</span>
        </label>
        <label v-if="!isEnemyMode && !props.fleet.isUnion" class="inline-flex cursor-pointer items-center gap-1.5">
          <input v-model="isEnemyUnion" type="checkbox" class="accent-accent" />
          <span>{{ t('Result.対敵連合艦隊') }}</span>
        </label>
        <label class="inline-flex cursor-pointer items-center gap-1.5">
          <input v-model="isEnemyFormula" type="checkbox" class="accent-accent" />
          <span>{{ t('Fleet.敵側式') }}</span>
        </label>
      </div>
    </div>

    <!-- Stage 2 Shootdown Table -->
    <div v-if="!showAntiAirMode" class="max-h-[54vh] overflow-auto rounded-md border border-border-subtle">
      <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
        <thead class="sticky top-0 z-10 bg-subtle text-[10px] text-text-secondary">
          <tr class="border-b border-border-strong">
            <th class="px-2 py-1.5 text-left">{{ t('Fleet.艦娘') }}</th>
            <th class="px-2 py-1.5">{{ t('Common.加重対空') }}</th>
            <th class="px-2 py-1.5">{{ t('Fleet.割合撃墜') }}</th>
            <th class="px-2 py-1.5">{{ t('Fleet.固定撃墜') }}</th>
            <th class="px-2 py-1.5">{{ t('Fleet.最低保証') }}</th>
            <th class="px-2 py-1.5">{{ t('Fleet.両成功') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(item, i) in stage2Result.rows"
            :key="i"
            class="border-b border-border-subtle transition-colors"
            :class="item.sum >= attackerSlot
              ? 'bg-status-danger-soft/60 hover:bg-status-danger-soft'
              : item.sum >= attackerSlot / 2
                ? 'bg-status-warning-soft/60 hover:bg-status-warning-soft'
                : 'hover:bg-subtle/40'"
          >
            <td class="px-2 py-0.5 text-left">
              <div class="flex items-center gap-2">
                <img
                  :src="assetUrl(`img/ship/banner/${item.id}.png`)"
                  :alt="getShipName(item.data)"
                  class="h-[30px] w-[120px] shrink-0 object-contain"
                />
                <div class="hidden min-w-0 sm:block">
                  <div v-if="item.isEnemy" class="text-[10px] leading-tight text-accent">id {{ item.id }}</div>
                  <div class="truncate text-xs text-text-primary">{{ getShipName(item.data) }}</div>
                </div>
              </div>
            </td>
            <td class="px-2 py-1">{{ item.antiAirWeight }}</td>
            <td class="px-2 py-1">{{ item.rate }} ( {{ t('Common.x機', { number: item.rateDown }) }} )</td>
            <td class="px-2 py-1">{{ item.fix }}</td>
            <td class="px-2 py-1">{{ item.min }}</td>
            <td class="px-2 py-1 font-semibold text-text-primary">{{ item.sum }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Anti-Air Cut-In Breakdown -->
    <div v-else class="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
      <div class="overflow-x-auto rounded-md border border-border-subtle">
        <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
          <thead class="bg-subtle text-[10px] text-text-secondary">
            <tr class="border-b border-border-strong">
              <th class="px-2 py-1.5 text-left">{{ t('Fleet.艦娘') }}</th>
              <th class="px-2 py-1.5">{{ t('Result.種別id') }}</th>
              <th class="px-2 py-1.5">{{ t('Result.固定') }}</th>
              <th class="px-2 py-1.5">{{ t('Result.変動') }}</th>
              <th class="px-2 py-1.5">{{ t('Result.発動率') }}</th>
              <th class="w-8 px-2 py-1.5"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(item, i) in cutInBreakdown.rows"
              :key="i"
              class="border-b border-border-subtle hover:bg-subtle/40"
            >
              <td class="px-2 py-0.5 text-left">
                <img
                  v-if="item.id"
                  :src="assetUrl(`img/ship/banner/${item.id}.png`)"
                  alt=""
                  class="h-[30px] w-[120px] object-contain"
                />
                <span v-else class="inline-block w-[120px] text-center text-[11px] text-text-muted">
                  {{ t('Result.不発') }}
                </span>
              </td>
              <td class="px-2 py-1">{{ item.cutInId || '-' }}</td>
              <td class="px-2 py-1">{{ item.fix }}</td>
              <td class="px-2 py-1">{{ item.variable }}</td>
              <td class="px-2 py-1">{{ item.rate }} %</td>
              <td class="px-2 py-1">
                <span class="inline-block h-3.5 w-3.5 rounded-xs" :style="{ backgroundColor: item.color }"></span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="relative mx-auto h-44 w-44 shrink-0">
        <svg viewBox="0 0 100 100" class="h-full w-full">
          <template v-for="seg in donutSegments" :key="seg.key">
            <circle v-if="seg.isFull" cx="50" cy="50" r="41.5" fill="none" :stroke="seg.color" stroke-width="13">
              <title>{{ seg.label }}: {{ seg.value }}%</title>
            </circle>
            <path v-else :d="seg.path" :fill="seg.color">
              <title>{{ seg.label }}: {{ seg.value }}%</title>
            </path>
          </template>
        </svg>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
          <span class="text-[10px] text-text-muted">{{ t('Result.合計発動率') }}</span>
          <span class="text-base font-bold text-text-primary">{{ cutInBreakdown.totalCutInRate }} %</span>
        </div>
      </div>
    </div>
  </div>
</template>
