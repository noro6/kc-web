<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type Item from '@/classes/item/item';
import { calcRemainingRatio, computeSlotRangeSummary } from '@/composables/mainResultLogic';
import { UiTooltip } from '@/components/ui';

interface Props {
  item: Item;
  variant?: 'ally' | 'enemy';
  capturing?: boolean;
  tooltipDelay?: number;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'ally',
  capturing: false,
  tooltipDelay: undefined,
});

const { t } = useI18n();

const PAD_X = 4;
const PLOT_W = 68;
const MID_Y = 7;

const isEnemy = computed(() => props.variant === 'enemy');

const range = computed(() =>
  isEnemy.value
    ? computeSlotRangeSummary(
      props.item.slotHistogram,
      props.item.fullSlot,
      props.item.slotResult,
    )
    : computeSlotRangeSummary(
      props.item.slotHistogram,
      props.item.fullSlot,
      props.item.slotResult,
      props.item.minSlot,
      props.item.maxSlot,
    ),
);

const ratio = computed(() => calcRemainingRatio(props.item.slotResult, props.item.fullSlot));

const displayedDeathRate = computed(() =>
  isEnemy.value ? Math.floor(props.item.deathRate) : props.item.deathRate,
);

const avgTextClass = computed(() => {
  if (props.item.slotResult <= 0) {
    return isEnemy.value ? 'font-medium text-status-success' : 'text-status-danger/80';
  }
  return 'font-medium text-text-primary';
});

const bandFillClass = computed(() => {
  if (isEnemy.value) {
    if (ratio.value <= 25) return 'fill-status-success/65';
    if (ratio.value <= 60) return 'fill-status-warning/70';
    return 'fill-text-muted/45';
  }
  if (ratio.value >= 60) return 'fill-status-success/65';
  if (ratio.value >= 25) return 'fill-status-warning/70';
  return 'fill-status-danger/70';
});

const dotFillClass = computed(() => {
  if (isEnemy.value) {
    if (ratio.value <= 25) return 'fill-status-success';
    if (ratio.value <= 60) return 'fill-status-warning';
    return 'fill-text-secondary';
  }
  if (ratio.value >= 60) return 'fill-status-success';
  if (ratio.value >= 25) return 'fill-status-warning';
  return 'fill-status-danger';
});

const minCapClass = computed(() => {
  if (range.value.min === 0) {
    return isEnemy.value ? 'stroke-status-success/85' : 'stroke-status-danger/85';
  }
  return 'stroke-text-muted/80';
});

const minTextClass = computed(() => {
  if (range.value.min === 0) {
    return isEnemy.value ? 'font-medium text-status-success' : 'font-medium text-status-danger/85';
  }
  return 'text-text-secondary';
});

const tooltipDeathRateClass = computed(() =>
  isEnemy.value ? 'font-medium text-status-success' : 'font-medium text-status-danger',
);

function xOf(pct: number): number {
  return Math.round((PAD_X + (pct / 100) * PLOT_W) * 10) / 10;
}

const bandX = computed(() => xOf(range.value.p10Pct));
const bandW = computed(() => Math.max(2, Math.round((xOf(range.value.p90Pct) - bandX.value) * 10) / 10));
</script>

<template>
  <UiTooltip
    :disabled="props.capturing || props.item.fullSlot <= 0"
    :delay-duration="props.tooltipDelay"
    side="top"
    class="p-2"
  >
    <div class="inline-flex items-center justify-end gap-1.5 tabular-nums">
      <span
        class="text-right"
        :class="[isEnemy ? 'min-w-[3ch]' : 'min-w-[2ch]', avgTextClass]"
      >
        {{ props.item.slotResult }}
      </span>

      <svg
        v-if="range.fullSlot > 0"
        viewBox="0 0 76 14"
        class="h-3.5 w-[76px] shrink-0"
        aria-hidden="true"
      >
        <!-- Background track (0..fullSlot) -->
        <rect :x="PAD_X" y="5.5" :width="PLOT_W" height="3" rx="1.5" class="fill-subtle" />
        <line :x1="PAD_X" :x2="PAD_X" y1="4.5" y2="9.5" stroke-width="1" class="stroke-border-strong/55" />
        <line :x1="PAD_X + PLOT_W" :x2="PAD_X + PLOT_W" y1="4.5" y2="9.5" stroke-width="1" class="stroke-border-strong/55" />

        <!-- Min–Max whisker -->
        <template v-if="range.max > range.min">
          <line
            :x1="xOf(range.minPct)"
            :x2="xOf(range.maxPct)"
            :y1="MID_Y"
            :y2="MID_Y"
            stroke-width="1.5"
            class="stroke-text-muted/70"
          />
          <line
            :x1="xOf(range.minPct)"
            :x2="xOf(range.minPct)"
            y1="3"
            y2="11"
            stroke-width="1.5"
            stroke-linecap="round"
            :class="minCapClass"
          />
          <line
            :x1="xOf(range.maxPct)"
            :x2="xOf(range.maxPct)"
            y1="3"
            y2="11"
            stroke-width="1.5"
            stroke-linecap="round"
            class="stroke-text-muted/80"
          />
        </template>

        <!-- P10–P90 band -->
        <rect
          v-if="range.hasDistribution && range.p90 > range.p10"
          :x="bandX"
          y="4"
          :width="bandW"
          height="6"
          rx="2"
          :class="bandFillClass"
        />

        <!-- Average dot -->
        <circle
          :cx="xOf(range.avgPct)"
          :cy="MID_Y"
          r="3"
          stroke-width="1.25"
          class="stroke-surface"
          :class="dotFillClass"
        />
      </svg>

      <span class="text-right text-[10px]" :class="isEnemy ? 'min-w-[46px]' : 'min-w-[34px]'">
        <template v-if="range.fullSlot > 0 && range.min !== range.max">
          <span :class="minTextClass">
            {{ range.min }}
          </span>
          <span class="text-text-muted">–</span>
          <span class="text-text-muted">{{ range.max }}</span>
        </template>
        <span v-else class="text-text-muted/45">-</span>
      </span>
    </div>

    <template #content>
      <div class="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-[11px] font-normal tabular-nums">
        <span class="text-text-secondary">{{ t('Result.初期搭載') }}</span>
        <span class="text-right text-text-primary">{{ range.fullSlot }}</span>

        <span class="text-text-secondary">{{ t('Common.平均') }}</span>
        <span class="text-right text-text-primary">{{ range.avg }} ({{ ratio }}%)</span>

        <template v-if="range.hasDistribution">
          <span class="text-text-secondary">{{ t('UI.中央値') }}</span>
          <span class="text-right text-text-primary">{{ range.median }}</span>

          <span class="text-text-secondary">{{ t('UI.80%区間') }}</span>
          <span class="text-right text-text-primary">{{ range.p10 }} – {{ range.p90 }}</span>
        </template>

        <span class="text-text-secondary">{{ t('UI.最小〜最大') }}</span>
        <span class="text-right text-text-primary">{{ range.min }} – {{ range.max }}</span>

        <template v-if="displayedDeathRate > 0">
          <span class="text-text-secondary">{{ t('Result.全滅率') }}</span>
          <span class="text-right" :class="tooltipDeathRateClass">{{ displayedDeathRate }}%</span>
        </template>
      </div>
    </template>
  </UiTooltip>
</template>
