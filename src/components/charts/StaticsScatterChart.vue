<script setup lang="ts">
import { computed } from 'vue';
import { Scatter } from 'vue-chartjs';
import type { ChartData, ChartOptions } from 'chart.js';
import { useSettingStore } from '@/stores/setting';
import { ensureChartJsRegistered } from './chartSetup';
import { resolveChartThemePalette } from './chartTheme';

ensureChartJsRegistered();

export interface ScatterShipPoint {
  x: number;
  y: number;
  origId: number;
  name: string;
  typeGroupIdx: number;
  highlight?: boolean;
  muted?: boolean;
}

interface Props {
  points: ScatterShipPoint[];
  xLabel: string;
  yLabel: string;
  xUnit?: string;
  yUnit?: string;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  xUnit: '%',
  yUnit: '%',
  height: 360,
});

const emit = defineEmits<{
  'select-orig': [origId: number];
}>();

const settingStore = useSettingStore();
const palette = computed(() =>
  resolveChartThemePalette(settingStore.setting.themeMode === 'dark'),
);

const wrapperStyle = computed(() => ({
  height: `${props.height}px`,
  position: 'relative' as const,
  width: '100%',
}));

const chartData = computed<ChartData<'scatter', ScatterShipPoint[]>>(() => {
  const colors = palette.value.shipGroupColors;
  return {
    datasets: [
      {
        label: `${props.xLabel} × ${props.yLabel}`,
        data: props.points,
        backgroundColor: props.points.map((pt) => {
          if (pt.highlight) return 'rgba(255, 87, 34, 0.92)';
          if (pt.muted) return 'rgba(140, 140, 140, 0.22)';
          return colors[pt.typeGroupIdx % colors.length];
        }),
        borderColor: props.points.map((pt) =>
          pt.highlight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.35)',
        ),
        borderWidth: 1,
        pointRadius: props.points.map((pt) => {
          if (pt.highlight) return 7;
          if (pt.muted) return 3.5;
          return 5;
        }),
        pointHoverRadius: 8,
      },
    ],
  };
});

const chartOptions = computed<ChartOptions<'scatter'>>(() => {
  const p = palette.value;
  const { xLabel, yLabel, xUnit, yUnit } = props;

  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 250 },
    onClick: (_event, elements) => {
      if (elements.length > 0) {
        const pt = props.points[elements[0].index];
        if (pt) {
          emit('select-orig', pt.origId);
        }
      }
    },
    plugins: {
      legend: { display: false },
      datalabels: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const pt = ctx.raw as ScatterShipPoint | undefined;
            if (!pt) return '';
            return `${pt.name} (${xLabel}: ${pt.x}${xUnit}, ${yLabel}: ${pt.y}${yUnit})`;
          },
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        title: { display: true, text: xLabel, color: p.textColor },
        grid: { color: p.gridColor },
        ticks: { color: p.textColor },
      },
      y: {
        beginAtZero: true,
        title: { display: true, text: yLabel, color: p.textColor },
        grid: { color: p.gridColor },
        ticks: { color: p.textColor },
      },
    },
  };
});
</script>

<template>
  <div class="cursor-pointer" :style="wrapperStyle">
    <Scatter :data="chartData" :options="chartOptions" />
  </div>
</template>
