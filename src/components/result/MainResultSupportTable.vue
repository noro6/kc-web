<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronUp from '~icons/mdi/chevron-up';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type FleetInfo from '@/classes/fleet/fleetInfo';
import {
  buildSupportFleetRows,
  getDominantRateIndex,
} from '@/composables/mainResultLogic';
import { UiBadge, UiButton } from '@/components/ui';

interface Props {
  fleetInfo: FleetInfo;
  enemyFleet: EnemyFleet | undefined;
  battleIndex: number;
  capturing?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  capturing: false,
});

const { t } = useI18n();
const showAllFleets = ref(false);

const RATE_COLORS = [
  'text-air-as-plus font-semibold',
  'text-air-as font-semibold',
  'text-air-ap font-semibold',
  'text-air-ad font-semibold',
  'text-air-ai font-semibold',
];

const rows = computed(() =>
  buildSupportFleetRows(
    props.fleetInfo,
    props.enemyFleet,
    (key) => t(`Result.${key}`),
    t('Result.支援不可(攻撃機なし)'),
    props.battleIndex,
  ),
);

const hasAirOrAswSupport = computed(() => rows.value.some((r) => r.hasAirOrAswSupport));
const hasOtherFleets = computed(() => rows.value.some((r) => !r.hasAirOrAswSupport));

const visibleRows = computed(() => {
  if (showAllFleets.value) return rows.value;
  return rows.value.filter((r) => r.hasAirOrAswSupport);
});

const summaryChips = computed(() =>
  rows.value.filter((r) => r.typeName && r.typeName !== '-'),
);

function getRateCellClass(rate: number, idx: number, dominantIdx: number): string {
  if (!rate) return 'text-text-muted/45';
  if (idx === dominantIdx) return RATE_COLORS[idx] ?? 'font-semibold text-text-primary';
  return 'text-text-secondary';
}
</script>

<template>
  <!-- Compact bar when no air / ASW support is active and collapsed -->
  <div
    v-if="!hasAirOrAswSupport && !showAllFleets"
    class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed border-border-subtle bg-surface/60 px-3 py-1.5 text-[11px]"
  >
    <div class="flex flex-wrap items-center gap-2">
      <span class="font-semibold text-text-secondary">{{ t('Result.支援艦隊') }}</span>
      <UiBadge variant="neutral" size="xs">{{ t('UI.航空・対潜支援なし') }}</UiBadge>
      <div v-if="summaryChips.length > 0" class="flex flex-wrap items-center gap-1">
        <span
          v-for="chip in summaryChips"
          :key="chip.number"
          class="rounded border border-border-subtle bg-elevated px-1.5 py-px text-[10px] text-text-muted"
        >
          {{ t('Fleet.第x艦隊', { number: chip.number }) }}: {{ chip.typeName }}
        </span>
      </div>
    </div>

    <UiButton
      v-if="!props.capturing && rows.length > 0"
      variant="ghost"
      size="sm"
      class="h-6 px-2 text-[10px]"
      @click="showAllFleets = true"
    >
      <span>{{ t('UI.全艦隊を表示') }}</span>
      <IconChevronDown class="h-3.5 w-3.5" />
    </UiButton>
  </div>

  <!-- Full table view -->
  <div v-else class="flex flex-col gap-1.5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h5 class="text-[11px] font-semibold text-text-secondary">{{ t('Result.支援艦隊') }}</h5>
      <UiButton
        v-if="!props.capturing && hasOtherFleets"
        variant="ghost"
        size="sm"
        class="h-6 px-2 text-[10px]"
        @click="showAllFleets = !showAllFleets"
      >
        <span>{{ showAllFleets ? t('UI.他艦隊を隠す') : t('UI.全艦隊を表示') }}</span>
        <IconChevronUp v-if="showAllFleets" class="h-3.5 w-3.5" />
        <IconChevronDown v-else class="h-3.5 w-3.5" />
      </UiButton>
    </div>

    <div class="overflow-x-auto rounded-md border border-border-subtle bg-surface">
      <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
        <thead>
          <tr class="border-b border-border-strong/80 bg-subtle/70 text-[10px] text-text-secondary">
            <th class="px-2 py-1.5 text-left font-medium">{{ t('Result.艦隊') }}</th>
            <th class="px-2 py-1.5 text-left font-medium">{{ t('Result.種別') }}</th>
            <th class="px-2 py-1.5 font-medium">{{ t('Common.制空値') }}</th>
            <th class="px-2 py-1.5 font-medium">{{ t('Result.対潜支援制空') }}</th>
            <th class="px-2 py-1.5 text-right font-medium">
              <div>{{ t('Common.敵制空値') }}</div>
              <div class="text-[9px] font-normal text-text-muted">
                ({{ t('Common.確保') }} / {{ t('Common.優勢') }} / {{ t('Common.拮抗') }} / {{ t('Common.劣勢') }})
              </div>
            </th>
            <th class="px-1.5 py-1.5 font-medium">{{ t('Common.確保') }}</th>
            <th class="px-1.5 py-1.5 font-medium">{{ t('Common.優勢') }}</th>
            <th class="px-1.5 py-1.5 font-medium">{{ t('Common.拮抗') }}</th>
            <th class="px-1.5 py-1.5 font-medium">{{ t('Common.劣勢') }}</th>
            <th class="px-1.5 py-1.5 font-medium">{{ t('Common.喪失') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, i) in visibleRows"
            :key="i"
            class="border-b border-border-subtle last:border-b-0 hover:bg-subtle/40"
          >
            <td class="px-2 py-1.5 text-left font-medium text-text-primary">
              {{ t('Fleet.第x艦隊', { number: row.number }) }}
            </td>
            <td class="px-2 py-1.5 text-left text-text-secondary">{{ row.typeName }}</td>
            <td class="px-2 py-1.5" :class="row.airPower > 0 ? 'font-medium text-text-primary' : 'text-text-muted/60'">
              {{ row.airPower }}
            </td>
            <td class="px-2 py-1.5" :class="row.aswAirPower > 0 ? 'font-medium text-text-primary' : 'text-text-muted/60'">
              {{ row.aswAirPower }}
            </td>
            <td class="px-2 py-1.5">
              <template v-if="row.avgEnemyAirPower > 0">
                <div class="leading-tight font-medium text-text-primary">{{ row.avgEnemyAirPower }}</div>
                <div class="text-[9px] leading-tight text-text-muted">
                  {{ row.enemyBorders.join(' / ') }}
                </div>
              </template>
              <span v-else-if="row.enemyAirPower" class="text-[10px] text-text-muted">
                {{ row.enemyAirPower }}
              </span>
              <span v-else class="text-text-muted/45">-</span>
            </td>
            <td
              v-for="(rate, j) in row.rates"
              :key="j"
              class="px-1.5 py-1.5"
              :class="getRateCellClass(rate, j, getDominantRateIndex(row.rates))"
            >
              {{ rate ? `${rate}%` : '-' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="flex flex-col gap-0.5 text-[10px] text-text-muted">
      <p>※ {{ t('Result.制空値は航空支援専用の制空値です。熟練度や改修値に影響されません。') }}</p>
      <p>※ {{ t('Result.敵制空値は本隊航空戦終了時点での制空値の平均です。') }}</p>
    </div>
  </div>
</template>
