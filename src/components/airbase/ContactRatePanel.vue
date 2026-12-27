<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ContactRate } from '@/classes/interfaces/contactRate';

interface Props {
  rates: ContactRate[];
  /** 指定時は「対敵通常艦隊 / 対敵連合艦隊」の 2 系統表示（旧 ContactRates.vue 互換） */
  unionRates?: ContactRate[];
}

const props = withDefaults(defineProps<Props>(), {
  unionRates: undefined,
});

const { t } = useI18n();
const airStateIdx = ref(0);
// 同じ画面に複数並んでも選択が干渉しないよう、部品ごとに一意な名前にする
const radioName = useId();

const CONTACT_COLORS = ['#64b4ff', '#50dc78', '#ffa064', '#808080'];
const CONTACT_KEYS = ['x12触接', 'x117触接', 'x112触接', '触接不発'];
const AIR_STATUS_KEYS = ['制空権確保', '航空優勢', '航空劣勢'];

interface DonutSegment {
  color: string;
  labelKey: string;
  value: number;
  isFull: boolean;
  path: string;
}

function polarToCartesian(radius: number, angleDeg: number): string {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return `${(50 + radius * Math.cos(rad)).toFixed(3)} ${(50 + radius * Math.sin(rad)).toFixed(3)}`;
}

function buildRingArcPath(startAngle: number, endAngle: number, outerR = 48, innerR = 36): string {
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${polarToCartesian(outerR, startAngle)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${polarToCartesian(outerR, endAngle)}`,
    `L ${polarToCartesian(innerR, endAngle)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${polarToCartesian(innerR, startAngle)}`,
    'Z',
  ].join(' ');
}

function buildSegments(rates: ContactRate[]): DonutSegment[] {
  const rate = rates[airStateIdx.value];
  const values = rate
    ? [rate.contact120, rate.contact117, rate.contact112, Math.max(0, 100 - rate.sumRate)]
    : [0, 0, 0, 100];
  let angle = 0;
  const segments: DonutSegment[] = [];
  for (let i = 0; i < values.length; i += 1) {
    if (values[i] <= 0) continue;
    const sweep = (values[i] / 100) * 360;
    const isFull = sweep >= 359.99;
    segments.push({
      color: CONTACT_COLORS[i],
      labelKey: CONTACT_KEYS[i],
      value: values[i],
      isFull,
      path: isFull ? '' : buildRingArcPath(angle, angle + sweep),
    });
    angle += sweep;
  }
  return segments;
}

const isDualMode = computed(() => Array.isArray(props.unionRates));

const chartSections = computed(() => {
  if (isDualMode.value && props.unionRates) {
    return [
      { key: 'normal', title: t('Result.対敵通常艦隊'), rates: props.rates, segments: buildSegments(props.rates) },
      { key: 'union', title: t('Result.対敵連合艦隊'), rates: props.unionRates, segments: buildSegments(props.unionRates) },
    ];
  }
  return [
    { key: 'single', title: '', rates: props.rates, segments: buildSegments(props.rates) },
  ];
});
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap justify-center gap-4 text-xs">
      <label v-for="(label, idx) in AIR_STATUS_KEYS" :key="label" class="inline-flex cursor-pointer items-center gap-1.5">
        <input type="radio" :name="radioName" class="accent-accent" :checked="airStateIdx === idx" @change="airStateIdx = idx" />
        <span>{{ t(`Common.${label}`) }}</span>
      </label>
    </div>

    <div
      class="grid gap-4"
      :class="isDualMode ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'"
    >
      <div v-for="section in chartSections" :key="section.key" class="flex flex-col items-center gap-1.5">
        <span v-if="section.title" class="text-[11px] font-medium text-text-secondary">{{ section.title }}</span>
        <div class="relative mx-auto h-36 w-36">
          <svg viewBox="0 0 100 100" class="h-full w-full">
            <template v-for="seg in section.segments" :key="seg.labelKey">
              <circle v-if="seg.isFull" cx="50" cy="50" r="42" fill="none" :stroke="seg.color" stroke-width="12">
                <title>{{ t(`Result.${seg.labelKey}`) }}: {{ seg.value.toFixed(1) }}%</title>
              </circle>
              <path v-else :d="seg.path" :fill="seg.color">
                <title>{{ t(`Result.${seg.labelKey}`) }}: {{ seg.value.toFixed(1) }}%</title>
              </path>
            </template>
          </svg>
          <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
            <span class="text-[9px] text-text-muted">{{ t('Result.合計触接率') }}</span>
            <span class="text-sm font-bold text-text-primary">{{ (section.rates[airStateIdx]?.sumRate ?? 0).toFixed(1) }}%</span>
          </div>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap justify-center gap-3 text-[11px]">
      <span v-for="(key, idx) in CONTACT_KEYS" :key="key" class="inline-flex items-center gap-1">
        <span class="h-2.5 w-2.5 rounded-xs" :style="{ backgroundColor: CONTACT_COLORS[idx] }"></span>
        <span>{{ t(`Result.${key}`) }}</span>
      </span>
    </div>

    <div v-for="section in chartSections" :key="`table-${section.key}`" class="flex flex-col gap-1">
      <span v-if="section.title" class="text-[11px] font-medium text-text-secondary">{{ section.title }}</span>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[28rem] border-collapse text-right text-[11px] tabular-nums">
          <thead>
            <tr class="border-y border-border-strong bg-subtle/70 text-[10px] text-text-secondary">
              <th class="px-2 py-1 text-left">{{ t('Result.制空状態') }}</th>
              <th class="px-2 py-1">{{ t('Result.触接開始率') }}</th>
              <th class="px-2 py-1">×1.2{{ t('Result.触接率') }}</th>
              <th class="px-2 py-1">×1.17{{ t('Result.触接率') }}</th>
              <th class="px-2 py-1">×1.12{{ t('Result.触接率') }}</th>
              <th class="px-2 py-1">{{ t('Result.合計触接率') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, rIdx) in section.rates"
              :key="rIdx"
              class="border-b border-border-subtle"
              :class="rIdx === airStateIdx ? 'bg-accent-soft/50 font-medium' : ''"
            >
              <td class="px-2 py-1 text-left">{{ t(`Common.${AIR_STATUS_KEYS[rIdx]}`) }}</td>
              <td class="px-2 py-1">{{ row.startRate.toFixed(1) }} %</td>
              <td class="px-2 py-1">{{ row.contact120.toFixed(1) }} %</td>
              <td class="px-2 py-1">{{ row.contact117.toFixed(1) }} %</td>
              <td class="px-2 py-1">{{ row.contact112.toFixed(1) }} %</td>
              <td class="px-2 py-1">{{ row.sumRate.toFixed(1) }} %</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
