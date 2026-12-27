<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import type Airbase from '@/classes/airbase/airbase';
import CommonCalc from '@/classes/commonCalc';
import Const from '@/classes/const';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type Fleet from '@/classes/fleet/fleet';
import { buildAirbaseWaveResults } from '@/composables/mainResultLogic';
import AirStatusResultBar from '@/components/airbase/AirStatusResultBar.vue';
import { UiSelect, UiTooltip } from '@/components/ui';

interface Props {
  battles: EnemyFleet[];
  mainBattle: number;
  fleet: Fleet;
  airbases: Airbase[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'change-battle': [index: number];
  'change-formation': [formation: number];
  'select-airbase': [index: number];
}>();

const { t, locale } = useI18n();

const formationOptions = computed(() =>
  Const.FORMATIONS.map((f) => ({
    value: String(f.value),
    label: locale.value !== 'ja' ? t(`Common.${f.text}`) : f.text,
  })),
);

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

function formatBorders(airPower: number): string {
  return `${airPower}（ ${CommonCalc.getAirStatusBorder(airPower).slice(0, 4).join(' / ')} ）`;
}

function handleFormationChange(val: string): void {
  const num = Number(val);
  if (Number.isFinite(num)) emit('change-formation', num);
}
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <!-- Battle tabs & formation selector -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-1.5">
      <div class="flex flex-wrap items-center gap-1">
        <button
          v-for="(enemyFleet, i) in props.battles"
          :key="i"
          type="button"
          class="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors"
          :class="i === props.mainBattle
            ? 'border-accent bg-accent-soft text-text-primary'
            : 'border-border-subtle bg-elevated text-text-secondary hover:text-text-primary'"
          @click="emit('change-battle', i)"
        >
          <span>{{ t('Enemies.x戦目', { number: i + 1 }) }}</span>
          <span v-if="enemyFleet.nodeName" class="text-[10px] text-text-muted">({{ enemyFleet.nodeName }})</span>
        </button>
      </div>

      <div class="flex items-center gap-1.5">
        <span class="text-[11px] text-text-secondary">{{ t('Common.陣形') }}</span>
        <div class="w-36">
          <UiSelect
            :model-value="String(props.fleet.formation)"
            :options="formationOptions"
            @update:model-value="handleFormationChange"
          />
        </div>
        <UiTooltip :text="t('Result.このマスで選択する味方艦隊の陣形')" side="bottom">
          <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
        </UiTooltip>
      </div>
    </div>

    <!-- Air state bars -->
    <div class="rounded-md border border-border-subtle bg-elevated/40 p-2.5">
      <div class="mb-1 flex items-center gap-1.5">
        <div class="w-20 shrink-0"></div>
        <div class="flex flex-1 items-end text-[9px] leading-none text-text-muted">
          <div class="flex w-[10%] justify-center border-b border-r border-border-strong/50 pb-0.5">{{ t('Common.喪失') }}</div>
          <div class="flex w-[10%] justify-center border-b border-r border-border-strong/50 pb-0.5">{{ t('Common.劣勢') }}</div>
          <div class="flex w-[25%] justify-center border-b border-r border-border-strong/50 pb-0.5">{{ t('Common.拮抗') }}</div>
          <div class="flex w-[45%] justify-center border-b border-r border-border-strong/50 pb-0.5">{{ t('Common.優勢') }}</div>
          <div class="flex w-[10%] justify-center border-b border-border-subtle pb-0.5">{{ t('Common.確保') }}</div>
        </div>
      </div>

      <div class="flex flex-col gap-1.5">
        <button
          v-for="(ab, i) in airbaseWaveResults"
          :key="i"
          type="button"
          class="flex w-full cursor-pointer items-center gap-1.5 rounded px-0.5 py-0.5 transition-colors hover:bg-accent-soft/20"
          @click="emit('select-airbase', ab.baseIndex)"
        >
          <span class="w-20 shrink-0 truncate text-center text-[11px] text-text-secondary">{{ ab.text }}</span>
          <div class="min-w-0 flex-1">
            <AirStatusResultBar :result="ab.result" no-label />
          </div>
        </button>

        <div class="mt-0.5 flex items-center gap-1.5 px-0.5">
          <span class="w-20 shrink-0 truncate text-center text-[11px] font-medium text-text-primary">{{ t('Result.本隊') }}</span>
          <div class="min-w-0 flex-1">
            <AirStatusResultBar :result="props.fleet.mainResult" no-label />
          </div>
        </div>
      </div>
    </div>

    <!-- Air state probability table -->
    <div class="flex flex-col gap-1.5">
      <h4 class="text-xs font-semibold text-text-primary">{{ t('Result.各フェーズ制空状態の確率') }}</h4>
      <div class="overflow-x-auto rounded-md border border-border-subtle">
        <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
          <thead>
            <tr class="border-b border-border-strong bg-subtle/70 text-[10px] text-text-secondary">
              <th class="px-2 py-1 text-left"></th>
              <th class="px-2 py-1">{{ t('Common.制空値') }}</th>
              <th class="px-2 py-1">
                {{ t('Common.敵制空値') }}( {{ t('Common.確保') }} / {{ t('Common.優勢') }} / {{ t('Common.拮抗') }} / {{ t('Common.劣勢') }} )
              </th>
              <th class="px-2 py-1">{{ t('Common.確保') }}</th>
              <th class="px-2 py-1">{{ t('Common.優勢') }}</th>
              <th class="px-2 py-1">{{ t('Common.拮抗') }}</th>
              <th class="px-2 py-1">{{ t('Common.劣勢') }}</th>
              <th class="px-2 py-1">{{ t('Common.喪失') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(ab, i) in airbaseWaveResults"
              :key="i"
              class="cursor-pointer border-b border-border-subtle transition-colors hover:bg-accent-soft/20"
              @click="emit('select-airbase', ab.baseIndex)"
            >
              <td class="px-2 py-1 text-left text-text-secondary">{{ ab.text }}</td>
              <td class="px-2 py-1 font-medium text-text-primary">{{ ab.result.avgAirPower }}</td>
              <td class="px-2 py-1 text-text-secondary">{{ formatBorders(ab.result.avgEnemyAirPower) }}</td>
              <td v-for="j in 5" :key="j" class="px-2 py-1">
                {{ ab.result.rates[j - 1] ? `${ab.result.rates[j - 1]} %` : '-' }}
              </td>
            </tr>
            <tr class="hover:bg-subtle/40">
              <td class="px-2 py-1 text-left font-medium text-text-primary">{{ t('Result.本隊') }}</td>
              <td class="px-2 py-1 font-medium text-text-primary">{{ props.fleet.mainResult.avgAirPower }}</td>
              <td class="px-2 py-1 text-text-secondary">{{ formatBorders(props.fleet.mainResult.avgEnemyAirPower) }}</td>
              <td v-for="j in 5" :key="j" class="px-2 py-1">
                {{ props.fleet.mainResult.rates[j - 1] ? `${props.fleet.mainResult.rates[j - 1]} %` : '-' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
