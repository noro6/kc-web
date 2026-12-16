<template>
  <RadarChart :chart-data="chartData" :options="chartOptions" :style="chartStyles" />
</template>

<script lang="ts">
import Vue, { PropType } from 'vue';
import vueCompositionApi from '@vue/composition-api';
import { Chart, registerables } from 'chart.js';
import { RadarChart } from 'vue-chart-3';
import ChartDataLabels from 'chartjs-plugin-datalabels';

Chart.register(ChartDataLabels, ...registerables);

export interface StaticsRadarDataset {
  label: string;
  data: (number | null)[];
  borderColor: string;
  backgroundColor: string;
  borderDash?: number[];
  pointRadius?: number;
}

export default Vue.use(vueCompositionApi).extend({
  name: 'StaticsRadarChart',
  components: { RadarChart },
  props: {
    labels: {
      type: Array as PropType<string[]>,
      required: true,
    },
    datasets: {
      type: Array as PropType<StaticsRadarDataset[]>,
      required: true,
    },
    max: {
      type: Number,
      default: 100,
    },
    stepSize: {
      type: Number,
      default: 20,
    },
    height: {
      type: Number,
      default: 320,
    },
    disableAnimation: {
      type: Boolean,
      default: false,
    },
    forceDark: {
      type: Boolean,
      default: false,
    },
    unit: {
      type: String,
      default: '',
    },
    showLegend: {
      type: Boolean,
      default: true,
    },
    compact: {
      type: Boolean,
      default: false,
    },
    labelColor: {
      type: String,
      default: '',
    },
    gridColor: {
      type: String,
      default: '',
    },
    hideValueLabels: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    chartStyles(): { height: string; position: string; width: string } {
      return {
        height: `${this.height}px`,
        position: 'relative',
        width: '100%',
      };
    },
    chartData(): Record<string, unknown> {
      return {
        labels: this.labels,
        datasets: this.datasets.map((ds) => ({
          label: ds.label,
          data: ds.data,
          borderColor: ds.borderColor,
          backgroundColor: ds.backgroundColor,
          borderWidth: 2,
          borderDash: ds.borderDash || [],
          pointRadius: ds.pointRadius ?? 2.5,
          spanGaps: true,
          fill: true,
        })),
      };
    },
    chartOptions(): Record<string, unknown> {
      const dark = this.forceDark || this.$vuetify.theme.dark;
      const fontColor = this.labelColor || (dark ? 'rgba(230, 230, 230, 0.92)' : 'rgba(55, 55, 55, 0.92)');
      const gridColor = this.gridColor || (dark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.12)');
      const { unit } = this;

      return {
        responsive: true,
        maintainAspectRatio: false,
        animation: this.disableAnimation ? false : { duration: 300 },
        scales: {
          r: {
            min: 0,
            suggestedMax: this.max,
            ticks: {
              stepSize: this.stepSize,
              color: fontColor,
              backdropColor: 'transparent',
              font: { size: this.compact ? 9 : 10 },
              callback: this.hideValueLabels ? (() => '') : undefined,
            },
            angleLines: { color: gridColor },
            grid: { color: gridColor },
            pointLabels: {
              color: fontColor,
              font: { size: this.compact ? 10 : 11 },
              padding: this.compact ? 4 : 6,
            },
          },
        },
        plugins: {
          datalabels: { display: false },
          legend: {
            display: this.showLegend,
            position: 'bottom',
            labels: {
              color: fontColor,
              boxWidth: 14,
              font: { size: 11 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx: { dataset: { label: string }; parsed: { r: number | null } }) => {
                const val = ctx.parsed.r;
                if (val === null || val === undefined || !Number.isFinite(val)) {
                  return `${ctx.dataset.label}: -`;
                }
                return `${ctx.dataset.label}: ${val}${unit}`;
              },
            },
          },
        },
      };
    },
  },
});
</script>
