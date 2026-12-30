<script setup lang="ts">
import { computed } from 'vue';
import { Radar } from 'vue-chartjs';
import type { ChartData, ChartOptions } from 'chart.js';
import { useSettingStore } from '@/stores/setting';
import { ensureChartJsRegistered } from './chartSetup';
import { resolveChartThemePalette } from './chartTheme';

ensureChartJsRegistered();

export interface StaticsRadarDataset {
  label: string;
  data: (number | null)[];
  borderColor: string;
  backgroundColor: string;
  borderDash?: number[];
  pointRadius?: number;
  hidden?: boolean;
  fill?: boolean;
}

interface Props {
  labels: string[];
  datasets: StaticsRadarDataset[];
  max?: number;
  stepSize?: number;
  height?: number;
  disableAnimation?: boolean;
  forceDark?: boolean;
  unit?: string;
  showLegend?: boolean;
  compact?: boolean;
  labelColor?: string;
  gridColor?: string;
  hideValueLabels?: boolean;
  titleText?: string;
}

const props = withDefaults(defineProps<Props>(), {
  max: 100,
  stepSize: 20,
  height: 320,
  disableAnimation: false,
  forceDark: false,
  unit: '',
  showLegend: true,
  compact: false,
  labelColor: '',
  gridColor: '',
  hideValueLabels: false,
  titleText: '',
});

const settingStore = useSettingStore();
const palette = computed(() =>
  resolveChartThemePalette(settingStore.setting.themeMode === 'dark', props.forceDark),
);

const wrapperStyle = computed(() => ({
  height: `${props.height}px`,
  position: 'relative' as const,
  width: '100%',
}));

const chartData = computed<ChartData<'radar'>>(() => ({
  labels: props.labels,
  datasets: props.datasets.map((ds) => ({
    label: ds.label,
    data: ds.data,
    borderColor: ds.borderColor,
    backgroundColor: ds.backgroundColor,
    borderWidth: 2,
    borderDash: ds.borderDash ?? [],
    pointRadius: ds.pointRadius ?? 2.5,
    spanGaps: true,
    fill: ds.fill ?? true,
    hidden: ds.hidden ?? false,
  })),
}));

const chartOptions = computed<ChartOptions<'radar'>>(() => {
  const p = palette.value;
  const fontColor = props.labelColor || p.textColor;
  const gridColor = props.gridColor || p.angleLineColor;
  const { unit } = props;

  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: props.disableAnimation ? false : { duration: 300 },
    scales: {
      r: {
        min: 0,
        suggestedMax: props.max,
        ticks: {
          stepSize: props.stepSize,
          color: fontColor,
          backdropColor: p.backdropColor,
          font: { size: props.compact ? 9 : 10 },
          callback: props.hideValueLabels ? () => '' : undefined,
        },
        angleLines: { color: gridColor },
        grid: { color: gridColor },
        pointLabels: {
          color: fontColor,
          font: { size: props.compact ? 10 : 11 },
          padding: props.compact ? 4 : 6,
        },
      },
    },
    plugins: {
      datalabels: { display: false },
      title: {
        display: Boolean(props.titleText),
        text: props.titleText,
        color: fontColor,
      },
      legend: {
        display: props.showLegend,
        position: 'bottom',
        labels: {
          color: fontColor,
          boxWidth: 14,
          font: { size: 11 },
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const val = ctx.parsed.r;
            if (val === null || val === undefined || !Number.isFinite(val)) {
              return `${ctx.dataset.label ?? ''}: -`;
            }
            return `${ctx.dataset.label ?? ''}: ${val}${unit}`;
          },
        },
      },
    },
  };
});
</script>

<template>
  <div :style="wrapperStyle">
    <Radar :data="chartData" :options="chartOptions" />
  </div>
</template>
