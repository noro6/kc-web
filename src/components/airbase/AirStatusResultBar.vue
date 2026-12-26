<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type AirCalcResult from '@/classes/airCalcResult';
import { AIR_STATE } from '@/classes/const';

interface Props {
  result: AirCalcResult;
  dense?: boolean;
  noLabel?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  dense: false,
  noLabel: false,
});

const { t } = useI18n();

const rate = computed(() => (
  props.result.airState.value !== AIR_STATE.NONE
    ? Math.round(props.result.rates[props.result.airState.value])
    : 0
));

const barWidth = computed(() => (
  props.result.airState.value !== AIR_STATE.NONE
    ? Math.max(0, Math.min(100, props.result.airStateBarWidth))
    : 0
));

const barColorClass = computed(() => {
  if (props.result.airState.value === AIR_STATE.NONE) return 'bg-border-strong';
  const v = props.result.airStateBarWidth;
  if (v >= 90) return 'bg-air-as-plus';
  if (v >= 45) return 'bg-air-as';
  if (v >= 20) return 'bg-air-ap';
  if (v >= 10) return 'bg-air-ad';
  return 'bg-air-ai';
});
</script>

<template>
  <div class="flex items-center gap-1.5">
    <div
      v-if="!props.noLabel"
      class="flex shrink-0 flex-col items-center leading-tight tabular-nums"
      :class="props.dense ? 'w-7' : 'w-9'"
    >
      <span
        class="whitespace-nowrap font-medium text-text-secondary"
        :class="props.dense ? 'text-[9px]' : 'text-[11px]'"
      >
        {{ t(`Common.${props.result.airState.text}`) }}
      </span>
      <span class="text-text-muted" :class="props.dense ? 'text-[9px]' : 'text-[10px]'">
        {{ rate }}%
      </span>
    </div>

    <div class="min-w-0 flex-1">
      <div
        v-if="!props.noLabel"
        class="mb-0.5 flex items-end text-text-muted leading-none tracking-tighter"
        :class="props.dense ? 'text-[8px]' : 'text-[9px]'"
      >
        <div class="flex w-[10%] justify-center overflow-visible border-b border-r border-border-strong/50 pb-px">
          <span class="whitespace-nowrap">{{ t('Common.喪失') }}</span>
        </div>
        <div class="flex w-[10%] justify-center overflow-visible border-b border-r border-border-strong/50 pb-px">
          <span class="whitespace-nowrap">{{ t('Common.劣勢') }}</span>
        </div>
        <div class="flex w-[25%] justify-center overflow-visible border-b border-r border-border-strong/50 pb-px">
          <span class="whitespace-nowrap">{{ t('Common.拮抗') }}</span>
        </div>
        <div class="flex w-[45%] justify-center overflow-visible border-b border-r border-border-strong/50 pb-px">
          <span class="whitespace-nowrap">{{ t('Common.優勢') }}</span>
        </div>
        <div class="flex w-[10%] justify-center overflow-visible border-b border-border-subtle pb-px">
          <span class="whitespace-nowrap">{{ t('Common.確保') }}</span>
        </div>
      </div>

      <div
        class="relative w-full overflow-hidden rounded-full bg-subtle"
        :class="props.dense ? 'h-[3px]' : 'h-1.5'"
      >
        <div
          class="h-full rounded-full transition-all duration-150"
          :class="barColorClass"
          :style="{ width: `${barWidth}%` }"
        ></div>
      </div>
    </div>
  </div>
</template>
