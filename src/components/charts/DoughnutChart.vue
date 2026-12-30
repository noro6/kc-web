<script setup lang="ts">
import { computed } from 'vue';
import { Doughnut } from 'vue-chartjs';
import type { ChartData, ChartOptions } from 'chart.js';
import { useSettingStore } from '@/stores/setting';
import {
  filterVisibleDoughnutSegments,
  type DoughnutSegmentItem,
} from './chartHelpers';
import { ensureChartJsRegistered } from './chartSetup';
import { resolveChartThemePalette } from './chartTheme';

ensureChartJsRegistered();

interface Props {
  segments: DoughnutSegmentItem[];
  size?: number;
  cutout?: string;
  interactive?: boolean;
  valueUnit?: string;
  valueDecimals?: number;
  centerLabel?: string;
  centerValue?: string;
  disableAnimation?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  size: 168,
  cutout: '64%',
  interactive: false,
  valueUnit: '%',
  valueDecimals: undefined,
  centerLabel: '',
  centerValue: '',
  disableAnimation: false,
});

const emit = defineEmits<{
  select: [index: number];
}>();

const settingStore = useSettingStore();
const palette = computed(() =>
  resolveChartThemePalette(settingStore.setting.themeMode === 'dark'),
);

const visibleSegments = computed(() => filterVisibleDoughnutSegments(props.segments));

const wrapperStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
}));

function formatValue(val: number): string {
  const formatted = props.valueDecimals !== undefined ? val.toFixed(props.valueDecimals) : String(val);
  return `${formatted}${props.valueUnit}`;
}

const chartData = computed<ChartData<'doughnut'>>(() => {
  const p = palette.value;
  const visible = visibleSegments.value;
  if (visible.length === 0) {
    return {
      labels: [''],
      datasets: [
        {
          data: [100],
          backgroundColor: [p.gridColor],
          borderWidth: 0,
          hoverOffset: 0,
        },
      ],
    };
  }
  const hasMultiple = visible.length > 1;
  return {
    labels: visible.map((s) => s.label),
    datasets: [
      {
        data: visible.map((s) => s.value),
        backgroundColor: visible.map((s) => s.color),
        borderColor: p.surfaceBorderColor,
        borderWidth: hasMultiple ? 1.5 : 0,
        offset: visible.map((s) => (s.selected ? 7 : 0)),
        hoverOffset: props.interactive ? 5 : 3,
      },
    ],
  };
});

const chartOptions = computed<ChartOptions<'doughnut'>>(() => {
  const visible = visibleSegments.value;
  const empty = visible.length === 0;
  return {
    responsive: true,
    maintainAspectRatio: false,
    cutout: props.cutout,
    layout: {
      padding: 8,
    },
    animation: props.disableAnimation ? false : { duration: 220 },
    onClick: (_event, elements) => {
      if (!props.interactive || empty || elements.length === 0) return;
      const seg = visible[elements[0].index];
      if (seg) {
        emit('select', seg.sourceIndex);
      }
    },
    onHover: (event, elements) => {
      const target = event.native?.target;
      if (target instanceof HTMLElement) {
        target.style.cursor = props.interactive && !empty && elements.length > 0 ? 'pointer' : 'default';
      }
    },
    plugins: {
      legend: { display: false },
      datalabels: { display: false },
      tooltip: {
        enabled: !empty,
        padding: 6,
        titleFont: { size: 11 },
        bodyFont: { size: 11 },
        displayColors: true,
        callbacks: {
          title: (items) => items[0]?.label ?? '',
          label: (ctx) => formatValue(ctx.parsed),
        },
      },
    },
  };
});

const showCenter = computed(() => Boolean(props.centerLabel || props.centerValue));
</script>

<template>
  <div class="relative mx-auto shrink-0" :style="wrapperStyle">
    <Doughnut :data="chartData" :options="chartOptions" />
    <div
      v-if="showCenter"
      class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums"
    >
      <span v-if="props.centerLabel" class="text-[9px] leading-tight text-text-muted">
        {{ props.centerLabel }}
      </span>
      <span v-if="props.centerValue" class="text-sm font-bold text-text-primary">
        {{ props.centerValue }}
      </span>
    </div>
  </div>
</template>
