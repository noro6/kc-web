<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ContactRate } from '@/classes/interfaces/contactRate';
import { useSettingStore } from '@/stores/setting';
import {
  DoughnutChart,
  resolveChartThemePalette,
  type DoughnutSegmentItem,
} from '@/components/charts';

interface Props {
  rates: ContactRate[];
  /** 指定時は「対敵通常艦隊 / 対敵連合艦隊」の 2 系統表示（旧 ContactRates.vue 互換） */
  unionRates?: ContactRate[];
}

const props = withDefaults(defineProps<Props>(), {
  unionRates: undefined,
});

const { t } = useI18n();
const settingStore = useSettingStore();
const airStateIdx = ref(0);
// 同じ画面に複数並んでも選択が干渉しないよう、部品ごとに一意な名前にする
const radioName = useId();

const CONTACT_KEYS = ['x12触接', 'x117触接', 'x112触接', '触接不発'];
const AIR_STATUS_KEYS = ['制空権確保', '航空優勢', '航空劣勢'];

const contactColors = computed(() =>
  resolveChartThemePalette(settingStore.setting.themeMode === 'dark').contactColors,
);

function buildSegments(rates: ContactRate[]): DoughnutSegmentItem[] {
  const rate = rates[airStateIdx.value];
  const values = rate
    ? [rate.contact120, rate.contact117, rate.contact112, Math.max(0, 100 - rate.sumRate)]
    : [0, 0, 0, 100];
  const colors = contactColors.value;
  return CONTACT_KEYS.map((key, i) => ({
    label: t(`Result.${key}`),
    value: values[i],
    color: colors[i],
  }));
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
        <DoughnutChart
          :segments="section.segments"
          :size="168"
          :center-label="t('Result.合計触接率')"
          :center-value="`${(section.rates[airStateIdx]?.sumRate ?? 0).toFixed(1)}%`"
          value-unit="%"
          :value-decimals="1"
        />
      </div>
    </div>

    <div class="flex flex-wrap justify-center gap-3 text-[11px]">
      <span v-for="(key, idx) in CONTACT_KEYS" :key="key" class="inline-flex items-center gap-1">
        <span class="h-2.5 w-2.5 rounded-xs" :style="{ backgroundColor: contactColors[idx] }"></span>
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
