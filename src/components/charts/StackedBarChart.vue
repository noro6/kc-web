<script setup lang="ts">
import { computed } from 'vue';
import { Bar } from 'vue-chartjs';
import type { ChartData, ChartOptions } from 'chart.js';
import { useSettingStore } from '@/stores/setting';
import { ensureChartJsRegistered } from './chartSetup';
import { resolveChartThemePalette } from './chartTheme';

ensureChartJsRegistered();

export interface StackedBarDataset {
  label: string;
  data: number[];
  backgroundColor?: string;
}

interface Props {
  labels: string[];
  datasets: StackedBarDataset[];
  xAxisTitle?: string;
  yAxisTitle?: string;
  height?: number;
  showDataLabels?: boolean;
  stacked?: boolean;
  indexAxis?: 'x' | 'y';
}

const props = withDefaults(defineProps<Props>(), {
  xAxisTitle: '',
  yAxisTitle: '',
  height: 420,
  showDataLabels: false,
  stacked: true,
  indexAxis: 'y',
});

const settingStore = useSettingStore();
const palette = computed(() =>
  resolveChartThemePalette(settingStore.setting.themeMode === 'dark'),
);

const wrapperStyle = computed(() => ({
  height: `${props.height}px`,
  position: 'relative' as const,
  width: '100%',
}));

const chartData = computed<ChartData<'bar'>>(() => {
  const colors = palette.value.stackedColors;
  return {
    labels: props.labels,
    datasets: props.datasets.map((ds, index) => ({
      label: ds.label,
      data: ds.data,
      backgroundColor: ds.backgroundColor ?? colors[index % colors.length],
    })),
  };
});

const chartOptions = computed<ChartOptions<'bar'>>(() => {
  const p = palette.value;
  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: props.indexAxis,
    plugins: {
      legend: {
        display: true,
        labels: {
          color: p.textColor,
          boxWidth: 14,
          font: { size: 11 },
        },
      },
      datalabels: {
        display: props.showDataLabels ? (ctx) => Number(ctx.dataset.data[ctx.dataIndex] ?? 0) > 0 : false,
        color: p.textColor,
        font: { size: 10 },
      },
    },
    scales: {
      x: {
        stacked: props.stacked,
        title: {
          display: Boolean(props.xAxisTitle),
          text: props.xAxisTitle,
          color: p.textColor,
        },
        grid: { color: p.gridColor },
        ticks: { color: p.textColor },
      },
      y: {
        stacked: props.stacked,
        title: {
          display: Boolean(props.yAxisTitle),
          text: props.yAxisTitle,
          color: p.textColor,
        },
        grid: { color: p.gridColor },
        ticks: { color: p.textColor },
      },
    },
  };
});
</script>

<template>
  <div :style="wrapperStyle">
    <Bar :data="chartData" :options="chartOptions" />
  </div>
</template>
