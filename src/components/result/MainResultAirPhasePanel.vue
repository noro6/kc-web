<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import type Airbase from '@/classes/airbase/airbase';
import CommonCalc from '@/classes/commonCalc';
import Const from '@/classes/const';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type Fleet from '@/classes/fleet/fleet';
import {
  buildAirbaseWaveResults,
  getAirStateBadgeVariant,
  getDominantRateIndex,
} from '@/composables/mainResultLogic';
import AirStatusResultBar from '@/components/airbase/AirStatusResultBar.vue';
import { UiBadge, UiSelect, UiTooltip } from '@/components/ui';

interface Props {
  battles: EnemyFleet[];
  bossFlags?: boolean[];
  mainBattle: number;
  fleet: Fleet;
  airbases: Airbase[];
  capturing?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  bossFlags: () => [],
  capturing: false,
});

const emit = defineEmits<{
  'change-battle': [index: number];
  'change-formation': [formation: number];
  'select-airbase': [index: number];
}>();

const { t, locale } = useI18n();

const RATE_COLORS = [
  'text-air-as-plus font-semibold',
  'text-air-as font-semibold',
  'text-air-ap font-semibold',
  'text-air-ad font-semibold',
  'text-air-ai font-semibold',
];

const formationOptions = computed(() =>
  Const.FORMATIONS.map((f) => ({
    value: String(f.value),
    label: locale.value !== 'ja' ? t(`Common.${f.text}`) : f.text,
  })),
);

const currentFormationLabel = computed(() => {
  const found = Const.FORMATIONS.find((f) => f.value === props.fleet.formation);
  if (!found) return '-';
  return locale.value !== 'ja' ? t(`Common.${found.text}`) : found.text;
});

const activeBattle = computed(() => props.battles[props.mainBattle]);

const airbaseWaveResults = computed(() =>
  buildAirbaseWaveResults(
    props.airbases,
    props.mainBattle,
    (baseNumber, wave) => (
      locale.value !== 'ja'
        ? t('Result.基地x y波目', { number: baseNumber, wave })
        : `基地${baseNumber} ${wave}波目`
    ),
  ),
);

const mainDominantIndex = computed(() => getDominantRateIndex(props.fleet.mainResult.rates));

function formatBordersText(airPower: number): string {
  return CommonCalc.getAirStatusBorder(airPower).slice(0, 4).join(' / ');
}

function getRateCellClass(rate: number, idx: number, dominantIdx: number): string {
  if (!rate) return 'text-text-muted/45';
  if (idx === dominantIdx) return RATE_COLORS[idx] ?? 'font-semibold text-text-primary';
  return 'text-text-secondary';
}

function handleFormationChange(val: string): void {
  const num = Number(val);
  if (Number.isFinite(num)) emit('change-formation', num);
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- Selected battle tabs & formation selector -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
      <div class="flex flex-wrap items-center gap-1.5">
        <template v-if="props.battles.length > 1 && !props.capturing">
          <button
            v-for="(enemyFleet, i) in props.battles"
            :key="i"
            type="button"
            class="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs font-medium tabular-nums transition-colors"
            :class="i === props.mainBattle
              ? 'border-accent bg-accent-soft text-text-primary shadow-xs'
              : 'border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary'"
            @click="emit('change-battle', i)"
          >
            <span>{{ t('Enemies.x戦目', { number: i + 1 }) }}</span>
            <span
              v-if="enemyFleet.nodeName"
              class="rounded border border-border-subtle bg-subtle/70 px-1 py-px text-[10px] font-medium leading-none text-text-secondary"
            >
              {{ enemyFleet.nodeName }}
            </span>
            <span
              v-if="props.bossFlags[i]"
              class="rounded border border-status-danger/40 bg-status-danger-soft/80 px-1 py-px text-[9px] font-bold leading-none text-status-danger"
            >
              B
            </span>
          </button>
        </template>
        <div v-else class="flex items-center gap-1.5">
          <h4 class="text-xs font-semibold text-text-primary">
            {{ t('Enemies.x戦目', { number: props.mainBattle + 1 }) }}
          </h4>
          <span
            v-if="activeBattle?.nodeName"
            class="rounded border border-border-subtle bg-subtle/70 px-1.5 py-px text-[10px] font-medium leading-none text-text-secondary"
          >
            {{ activeBattle.nodeName }}
          </span>
          <span
            v-if="props.bossFlags[props.mainBattle]"
            class="rounded border border-status-danger/40 bg-status-danger-soft/80 px-1 py-px text-[9px] font-bold leading-none text-status-danger"
          >
            B
          </span>
          <UiBadge :variant="getAirStateBadgeVariant(props.fleet.mainResult.airState.value)" size="xs">
            {{ t(`Common.${props.fleet.mainResult.airState.text}`) }}
          </UiBadge>
        </div>
      </div>

      <div class="flex items-center gap-1.5">
        <span class="text-[11px] text-text-secondary">{{ t('Common.陣形') }}</span>
        <UiBadge v-if="props.capturing" variant="neutral" size="sm">
          {{ currentFormationLabel }}
        </UiBadge>
        <div v-else class="w-36">
          <UiSelect
            :model-value="String(props.fleet.formation)"
            :options="formationOptions"
            @update:model-value="handleFormationChange"
          />
        </div>
        <UiTooltip v-if="!props.capturing" :text="t('Result.このマスで選択する味方艦隊の陣形')" side="bottom">
          <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
        </UiTooltip>
      </div>
    </div>

    <!-- Unified phase air state bar + probability table -->
    <div class="flex flex-col gap-1.5">
      <h5 class="text-[11px] font-semibold text-text-secondary">{{ t('Result.各フェーズ制空状態の確率') }}</h5>
      <div class="overflow-x-auto rounded-md border border-border-subtle bg-surface">
        <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
          <thead>
            <tr class="border-b border-border-strong/80 bg-subtle/70 text-[10px] text-text-secondary">
              <th class="w-px px-2 py-1.5 text-left font-medium"></th>
              <th class="w-px px-2 py-1.5 text-right font-medium">
                <div>{{ t('Common.制空値') }} / {{ t('Common.敵制空値') }}</div>
                <div class="text-[9px] font-normal text-text-muted">
                  ({{ t('Common.確保') }} / {{ t('Common.優勢') }} / {{ t('Common.拮抗') }} / {{ t('Common.劣勢') }})
                </div>
              </th>
              <th class="min-w-[180px] px-2 py-1.5 align-bottom">
                <div class="flex items-end text-[9px] font-normal leading-none text-text-muted">
                  <div class="flex w-[10%] justify-center border-b border-r border-border-strong/60 pb-0.5">{{ t('Common.喪失') }}</div>
                  <div class="flex w-[10%] justify-center border-b border-r border-border-strong/60 pb-0.5">{{ t('Common.劣勢') }}</div>
                  <div class="flex w-[25%] justify-center border-b border-r border-border-strong/60 pb-0.5">{{ t('Common.拮抗') }}</div>
                  <div class="flex w-[45%] justify-center border-b border-r border-border-strong/60 pb-0.5">{{ t('Common.優勢') }}</div>
                  <div class="flex w-[10%] justify-center border-b border-border-subtle pb-0.5">{{ t('Common.確保') }}</div>
                </div>
              </th>
              <th class="w-px px-2 py-1.5 font-medium">{{ t('Common.確保') }}</th>
              <th class="w-px px-2 py-1.5 font-medium">{{ t('Common.優勢') }}</th>
              <th class="w-px px-2 py-1.5 font-medium">{{ t('Common.拮抗') }}</th>
              <th class="w-px px-2 py-1.5 font-medium">{{ t('Common.劣勢') }}</th>
              <th class="w-px px-2 py-1.5 font-medium">{{ t('Common.喪失') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="ab in airbaseWaveResults"
              :key="`${ab.baseIndex}-${ab.wave}`"
              class="group cursor-pointer border-b border-border-subtle transition-colors hover:bg-accent-soft/20"
              @click="emit('select-airbase', ab.baseIndex)"
            >
              <td class="w-px px-2 py-1.5 text-left text-text-secondary">
                <div class="flex items-center gap-0.5">
                  <span>{{ ab.text }}</span>
                  <IconChevronRight
                    v-if="!props.capturing"
                    class="h-3.5 w-3.5 shrink-0 text-text-muted/50 transition-colors group-hover:text-accent"
                  />
                </div>
              </td>
              <td class="w-px px-2 py-1.5">
                <div class="leading-tight">
                  <strong class="font-semibold text-text-primary">{{ ab.result.avgAirPower }}</strong>
                  <span class="mx-1 text-text-muted">/</span>
                  <span :class="ab.result.isUnknownEnemyAirPower ? 'font-semibold text-status-warning' : 'text-text-secondary'">
                    {{ ab.result.avgEnemyAirPower }}{{ ab.result.isUnknownEnemyAirPower ? ' ?' : '' }}
                  </span>
                </div>
                <div class="text-[9px] leading-tight text-text-muted">
                  {{ formatBordersText(ab.result.avgEnemyAirPower) }}
                </div>
              </td>
              <td class="px-2 py-0 align-middle">
                <AirStatusResultBar :result="ab.result" no-label show-guides />
              </td>
              <td
                v-for="j in 5"
                :key="j"
                class="w-px px-2 py-1.5"
                :class="getRateCellClass(ab.result.rates[j - 1], j - 1, getDominantRateIndex(ab.result.rates))"
              >
                {{ ab.result.rates[j - 1] ? `${ab.result.rates[j - 1]}%` : '-' }}
              </td>
            </tr>

            <tr class="border-t border-border-strong/60 bg-subtle/25">
              <td class="w-px px-2 py-1.5 text-left font-semibold text-text-primary">
                {{ t('Result.本隊') }}
              </td>
              <td class="w-px px-2 py-1.5">
                <div class="leading-tight">
                  <strong class="font-semibold text-text-primary">{{ props.fleet.mainResult.avgAirPower }}</strong>
                  <span class="mx-1 text-text-muted">/</span>
                  <span :class="props.fleet.mainResult.isUnknownEnemyAirPower ? 'font-semibold text-status-warning' : 'text-text-secondary'">
                    {{ props.fleet.mainResult.avgEnemyAirPower }}{{ props.fleet.mainResult.isUnknownEnemyAirPower ? ' ?' : '' }}
                  </span>
                </div>
                <div class="text-[9px] leading-tight text-text-muted">
                  {{ formatBordersText(props.fleet.mainResult.avgEnemyAirPower) }}
                </div>
              </td>
              <td class="px-2 py-0 align-middle">
                <AirStatusResultBar :result="props.fleet.mainResult" no-label show-guides />
              </td>
              <td
                v-for="j in 5"
                :key="j"
                class="w-px px-2 py-1.5"
                :class="getRateCellClass(props.fleet.mainResult.rates[j - 1], j - 1, mainDominantIndex)"
              >
                {{ props.fleet.mainResult.rates[j - 1] ? `${props.fleet.mainResult.rates[j - 1]}%` : '-' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
