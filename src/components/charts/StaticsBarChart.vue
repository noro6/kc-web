<script setup lang="ts">
import { computed } from 'vue';
import { Bar } from 'vue-chartjs';
import type { ChartData, ChartOptions } from 'chart.js';
import { useSettingStore } from '@/stores/setting';
import { ensureChartJsRegistered } from './chartSetup';
import { resolveChartThemePalette } from './chartTheme';

ensureChartJsRegistered();

interface Props {
  labels: string[];
  values: number[];
  highlightIndex?: number;
  height?: number;
  unit?: string;
  disableAnimation?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  highlightIndex: -1,
  height: 190,
  unit: '',
  disableAnimation: false,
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
  const p = palette.value;
  return {
    labels: props.labels,
    datasets: [
      {
        data: props.values,
        backgroundColor: props.values.map((_, idx) =>
          idx === props.highlightIndex ? p.highlightBarBg : p.normalBarBg,
        ),
        borderColor: props.values.map((_, idx) =>
          idx === props.highlightIndex ? p.highlightBarBorder : p.normalBarBorder,
        ),
        borderWidth: 1,
        borderRadius: 2,
      },
    ],
  };
});

const chartOptions = computed<ChartOptions<'bar'>>(() => {
  const p = palette.value;
  const { unit } = props;
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: props.disableAnimation ? false : { duration: 250 },
    plugins: {
      legend: { display: false },
      datalabels: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `${(ctx.parsed.y ?? 0).toLocaleString()}${unit}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: p.textColor,
          font: { size: 10 },
          maxRotation: 45,
          minRotation: 0,
        },
      },
      y: {
        beginAtZero: true,
        grid: { color: p.gridColor },
        ticks: {
          color: p.textColor,
          font: { size: 10 },
          precision: 0,
        },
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
