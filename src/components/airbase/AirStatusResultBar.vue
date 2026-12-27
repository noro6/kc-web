<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type AirCalcResult from '@/classes/airCalcResult';
import CommonCalc from '@/classes/commonCalc';
import Const, { AIR_STATE } from '@/classes/const';
import { UiTooltip } from '@/components/ui';

interface Props {
  result: AirCalcResult;
  dense?: boolean;
  noLabel?: boolean;
  hideLeftLabel?: boolean;
  showGuides?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  dense: false,
  noLabel: false,
  hideLeftLabel: false,
  showGuides: false,
});

const SEGMENTS = [
  { widthClass: 'w-[10%]', threshold: 10 },
  { widthClass: 'w-[10%]', threshold: 20 },
  { widthClass: 'w-[25%]', threshold: 45 },
  { widthClass: 'w-[45%]', threshold: 90 },
  { widthClass: 'w-[10%]', threshold: null },
] as const;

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

const escortAirPower = computed(() => (
  props.result.airState.value !== AIR_STATE.NONE
    ? Math.max(0, props.result.avgEscortAirPower ?? 0)
    : 0
));

const mainAirPower = computed(() => (
  Math.max(0, (props.result.avgAirPower ?? 0) - escortAirPower.value)
));

const mainBarWidth = computed(() => {
  if (barWidth.value <= 0) return 0;
  if (escortAirPower.value <= 0) return barWidth.value;
  return Math.max(0, Math.min(barWidth.value, props.result.mainAirStateBarWidth ?? barWidth.value));
});

const hasEscortBar = computed(() => (
  escortAirPower.value > 0 && barWidth.value - mainBarWidth.value > 0.05
));

const mainOnlyAirStateText = computed(() => {
  if (escortAirPower.value <= 0) return '';
  const state = CommonCalc.getAirState(mainAirPower.value, props.result.avgEnemyAirPower, mainAirPower.value > 0);
  if (state === AIR_STATE.NONE) return '';
  const info = Const.AIR_STATUS.find((v) => v.value === state);
  return info ? t(`Common.${info.text}`) : '';
});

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
      v-if="!props.noLabel && !props.hideLeftLabel"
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

    <UiTooltip :disabled="escortAirPower <= 0" side="top" :delay-duration="150">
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
          v-if="props.showGuides"
          class="relative flex min-h-9 w-full items-center"
        >
          <div class="pointer-events-none absolute inset-0 flex" aria-hidden="true">
            <div
              v-for="(seg, idx) in SEGMENTS"
              :key="idx"
              :class="[seg.widthClass, seg.threshold !== null ? 'border-r border-border-strong/45' : '']"
            ></div>
          </div>
          <div
            class="relative w-full overflow-hidden rounded-full bg-subtle"
            :class="props.dense ? 'h-1' : 'h-2'"
          >
            <div
              class="relative flex h-full overflow-hidden transition-[width] duration-150"
              :class="barWidth >= 99.5 ? 'rounded-full' : 'rounded-l-full rounded-r-[2px]'"
              :style="{ width: `${barWidth}%` }"
            >
              <div
                v-if="!hasEscortBar || mainBarWidth > 0"
                class="h-full shrink-0 transition-[width] duration-150"
                :class="barColorClass"
                :style="{ width: hasEscortBar ? `${(mainBarWidth / barWidth) * 100}%` : '100%' }"
              ></div>
              <div
                v-if="hasEscortBar"
                class="kc-escort-bar-stripe h-full min-w-0 flex-1"
                :class="[barColorClass, mainBarWidth > 0 ? 'border-l border-surface/95' : '']"
              ></div>
            </div>
            <div class="pointer-events-none absolute inset-0 flex" aria-hidden="true">
              <div
                v-for="(seg, idx) in SEGMENTS"
                :key="idx"
                :class="[
                  seg.widthClass,
                  seg.threshold !== null
                    ? ['border-r', barWidth > seg.threshold ? 'border-surface/90' : 'border-border-strong/75']
                    : '',
                ]"
              ></div>
            </div>
          </div>
        </div>

        <div
          v-else
          class="relative w-full overflow-hidden rounded-full bg-subtle"
          :class="props.dense ? 'h-1' : 'h-1.5'"
        >
          <div
            class="relative flex h-full overflow-hidden transition-[width] duration-150"
            :class="barWidth >= 99.5 ? 'rounded-full' : 'rounded-l-full rounded-r-[2px]'"
            :style="{ width: `${barWidth}%` }"
          >
            <div
              v-if="!hasEscortBar || mainBarWidth > 0"
              class="h-full shrink-0 transition-[width] duration-150"
              :class="barColorClass"
              :style="{ width: hasEscortBar ? `${(mainBarWidth / barWidth) * 100}%` : '100%' }"
            ></div>
            <div
              v-if="hasEscortBar"
              class="kc-escort-bar-stripe h-full min-w-0 flex-1"
              :class="[barColorClass, mainBarWidth > 0 ? 'border-l border-surface/95' : '']"
            ></div>
          </div>
          <div class="pointer-events-none absolute inset-0 flex" aria-hidden="true">
            <div
              v-for="(seg, idx) in SEGMENTS"
              :key="idx"
              :class="[
                seg.widthClass,
                seg.threshold !== null
                  ? ['border-r', barWidth > seg.threshold ? 'border-surface/90' : 'border-border-strong/75']
                  : '',
              ]"
            ></div>
          </div>
        </div>
      </div>

      <template #content>
        <div class="flex flex-col gap-1 py-0.5 tabular-nums">
          <div class="border-b border-border-subtle pb-1 text-text-secondary">
            {{ t('Common.制空値') }}
            <strong class="text-text-primary">{{ props.result.avgAirPower }}</strong>
            <span class="mx-1 text-text-muted">/</span>
            {{ t('Common.敵制空値') }}
            <strong class="text-text-primary">{{ props.result.avgEnemyAirPower }}</strong>
          </div>
          <div class="flex items-center justify-between gap-3">
            <span class="inline-flex items-center gap-1.5 text-text-secondary">
              <span class="inline-block h-2 w-3 rounded-[2px]" :class="barColorClass"></span>
              <span>{{ t('Fleet.主力艦隊') }}</span>
            </span>
            <span class="font-semibold text-text-primary">
              {{ mainAirPower }}
              <span v-if="mainOnlyAirStateText" class="ml-0.5 font-normal text-text-muted">({{ mainOnlyAirStateText }})</span>
            </span>
          </div>
          <div class="flex items-center justify-between gap-3">
            <span class="inline-flex items-center gap-1.5 text-text-secondary">
              <span class="kc-escort-bar-stripe inline-block h-2 w-3 rounded-[2px]" :class="barColorClass"></span>
              <span>{{ t('Fleet.随伴艦隊') }}</span>
            </span>
            <span class="font-semibold text-text-primary">+{{ escortAirPower }}</span>
          </div>
        </div>
      </template>
    </UiTooltip>
  </div>
</template>

<style scoped>
.kc-escort-bar-stripe {
  background-image: repeating-linear-gradient(
    -45deg,
    rgba(255, 255, 255, 0.48) 0,
    rgba(255, 255, 255, 0.48) 2.5px,
    transparent 2.5px,
    transparent 5px
  );
}

html[data-theme-mode='dark'] .kc-escort-bar-stripe {
  background-image: repeating-linear-gradient(
    -45deg,
    rgba(0, 0, 0, 0.34) 0,
    rgba(0, 0, 0, 0.34) 2.5px,
    transparent 2.5px,
    transparent 5px
  );
}
</style>
