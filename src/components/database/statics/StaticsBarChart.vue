<template>
  <BarChart :chart-data="chartData" :options="chartOptions" :style="chartStyles" />
</template>

<script lang="ts">
import Vue, { PropType } from 'vue';
import vueCompositionApi from '@vue/composition-api';
import { Chart, registerables } from 'chart.js';
import { BarChart } from 'vue-chart-3';
import ChartDataLabels from 'chartjs-plugin-datalabels';

Chart.register(ChartDataLabels, ...registerables);

export default Vue.use(vueCompositionApi).extend({
  name: 'StaticsBarChart',
  components: { BarChart },
  props: {
    labels: {
      type: Array as PropType<string[]>,
      required: true,
    },
    values: {
      type: Array as PropType<number[]>,
      required: true,
    },
    highlightIndex: {
      type: Number,
      default: -1,
    },
    height: {
      type: Number,
      default: 190,
    },
    unit: {
      type: String,
      default: '',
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
      const { dark } = this.$vuetify.theme;
      const normalBg = dark ? 'rgba(66, 165, 245, 0.55)' : 'rgba(25, 118, 210, 0.6)';
      const normalBorder = dark ? 'rgba(100, 181, 246, 0.95)' : 'rgba(25, 118, 210, 0.95)';
      const highlightBg = dark ? 'rgba(255, 167, 38, 0.85)' : 'rgba(245, 124, 0, 0.85)';
      const highlightBorder = dark ? 'rgba(255, 204, 128, 1)' : 'rgba(230, 81, 0, 1)';

      const bg = this.values.map((_, idx) => (idx === this.highlightIndex ? highlightBg : normalBg));
      const border = this.values.map((_, idx) => (idx === this.highlightIndex ? highlightBorder : normalBorder));

      return {
        labels: this.labels,
        datasets: [
          {
            data: this.values,
            backgroundColor: bg,
            borderColor: border,
            borderWidth: 1,
            borderRadius: 2,
          },
        ],
      };
    },
    chartOptions(): Record<string, unknown> {
      const { dark } = this.$vuetify.theme;
      const fontColor = dark ? 'rgba(220, 220, 220, 0.9)' : 'rgba(64, 64, 64, 0.9)';
      const gridColor = dark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)';
      const { unit } = this;

      return {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        plugins: {
          legend: { display: false },
          datalabels: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx: { parsed: { y: number } }) => `${ctx.parsed.y.toLocaleString()}${unit}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: fontColor,
              font: { size: 10 },
              maxRotation: 45,
              minRotation: 0,
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: {
              color: fontColor,
              font: { size: 10 },
              precision: 0,
            },
          },
        },
      };
    },
  },
});
</script>
