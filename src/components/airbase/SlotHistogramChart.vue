<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Chart } from 'vue-chartjs';
import type { ChartData, ChartOptions } from 'chart.js';
import IconFileTableOutline from '~icons/mdi/file-table-outline';
import type Item from '@/classes/item/item';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import {
  buildSlotHistogramPoints,
  calcHistogramMaxRate,
  ensureChartJsRegistered,
  resolveChartThemePalette,
} from '@/components/charts';
import { UiButton } from '@/components/ui';

ensureChartJsRegistered();

interface Props {
  item: Item | null;
}

const props = defineProps<Props>();

const { t } = useI18n();
const ui = useUiStore();
const settingStore = useSettingStore();

const palette = computed(() =>
  resolveChartThemePalette(settingStore.setting.themeMode === 'dark'),
);

const points = computed(() => {
  const { item } = props;
  if (!item?.data.isPlane) return [];
  return buildSlotHistogramPoints(item.slotHistogram, item.fullSlot);
});

const maxRate = computed(() => calcHistogramMaxRate(points.value));

const chartData = computed<ChartData<'bar' | 'line', number[], string>>(() => {
  const p = palette.value;
  const list = points.value;
  return {
    labels: list.map((pt) => String(pt.slot)),
    datasets: [
      {
        type: 'line',
        label: t('Result.累積確率'),
        yAxisID: 'yCumulative',
        order: 0,
        data: list.map((pt) => pt.cumulativeRate),
        borderColor: p.cumulativeLineColor,
        backgroundColor: p.cumulativeLineColor,
        borderWidth: 2,
        tension: 0.25,
        pointRadius: list.length <= 24 ? 2 : 0,
        pointHoverRadius: 4,
        pointBackgroundColor: p.cumulativePointBg,
        pointBorderColor: p.cumulativeLineColor,
        fill: false,
      },
      {
        type: 'bar',
        label: t('Result.確率分布'),
        yAxisID: 'yRate',
        order: 1,
        data: list.map((pt) => pt.rate),
        backgroundColor: p.histogramBarBg,
        borderColor: p.histogramBarBorder,
        borderWidth: 1,
        borderRadius: 2,
        maxBarThickness: 28,
      },
    ],
  };
});

const chartOptions = computed<ChartOptions<'bar' | 'line'>>(() => {
  const p = palette.value;
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 220 },
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      datalabels: { display: false },
      legend: {
        display: true,
        position: 'top',
        align: 'end',
        labels: {
          color: p.textColor,
          boxWidth: 12,
          boxHeight: 8,
          font: { size: 10 },
          padding: 8,
        },
      },
      tooltip: {
        callbacks: {
          title: (items) => `${t('Result.残機数')}: ${items[0]?.label ?? ''}`,
          label: (ctx) => `${ctx.dataset.label ?? ''}: ${Number(ctx.parsed.y ?? 0).toFixed(1)}%`,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: t('Result.残機数'),
          color: p.textColor,
          font: { size: 10 },
        },
        grid: { display: false },
        ticks: {
          color: p.mutedTextColor,
          font: { size: 10 },
          autoSkip: true,
          maxTicksLimit: 14,
          maxRotation: 0,
        },
      },
      yRate: {
        type: 'linear',
        position: 'left',
        min: 0,
        max: maxRate.value,
        title: {
          display: true,
          text: t('Result.確率分布'),
          color: p.histogramBarBorder,
          font: { size: 10 },
        },
        grid: { color: p.gridColor },
        ticks: {
          color: p.mutedTextColor,
          font: { size: 10 },
          callback: (value) => `${value}%`,
        },
      },
      yCumulative: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 100,
        title: {
          display: true,
          text: t('Result.累積確率'),
          color: p.cumulativeLineColor,
          font: { size: 10 },
        },
        grid: { drawOnChartArea: false },
        ticks: {
          color: p.mutedTextColor,
          font: { size: 10 },
          stepSize: 25,
          callback: (value) => `${value}%`,
        },
      },
    },
  };
});

function copyDistribution(): void {
  if (!points.value.length || !navigator.clipboard?.writeText) return;
  // 表計算ソフトへ貼り付ける用途のため、丸めずに搭載数の降順で出力する
  const text = points.value.slice().reverse().map((v) => `${v.slot}\t${v.ratio}\r\n`).join('');
  void navigator.clipboard.writeText(text);
  ui.notify(t('UI.コピーしました'), 'success');
}
</script>

<template>
  <div class="flex flex-col gap-2 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-semibold text-text-primary">{{ t('Result.残機数分布') }}</span>
      <UiButton variant="secondary" size="sm" :disabled="points.length === 0" @click="copyDistribution">
        <IconFileTableOutline class="h-3.5 w-3.5" />
        <span>{{ t('Result.残機数分布をコピー') }}</span>
      </UiButton>
    </div>

    <div v-if="points.length === 0" class="flex h-56 items-center justify-center text-xs text-text-muted">-</div>
    <div v-else class="relative h-56 w-full">
      <Chart type="bar" :data="chartData" :options="chartOptions" />
    </div>
  </div>
</template>
