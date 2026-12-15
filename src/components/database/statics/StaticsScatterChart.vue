<template>
  <ScatterChart class="statics-scatter-wrap" :chart-data="chartData" :options="chartOptions" :style="chartStyles" />
</template>

<style scoped>
.statics-scatter-wrap {
  cursor: pointer;
}
</style>

<script lang="ts">
import Vue, { PropType } from 'vue';
import vueCompositionApi from '@vue/composition-api';
import { Chart, registerables } from 'chart.js';
import { ScatterChart } from 'vue-chart-3';
import ChartDataLabels from 'chartjs-plugin-datalabels';

Chart.register(ChartDataLabels, ...registerables);

export interface ScatterShipPoint {
  x: number;
  y: number;
  origId: number;
  name: string;
  typeGroupIdx: number;
  highlight?: boolean;
  muted?: boolean;
}

const GROUP_COLORS = [
  'rgba(239, 83, 80, 0.78)', // 正規空母
  'rgba(255, 167, 38, 0.78)', // 軽空母
  'rgba(171, 71, 188, 0.78)', // 戦艦級
  'rgba(255, 202, 40, 0.82)', // 重巡級
  'rgba(38, 198, 218, 0.78)', // 軽巡級
  'rgba(66, 165, 245, 0.78)', // 駆逐艦
  'rgba(102, 187, 106, 0.78)', // 海防艦
  'rgba(120, 144, 156, 0.8)', // 潜水艦
  'rgba(141, 110, 99, 0.78)', // 補助艦艇
];

export default Vue.use(vueCompositionApi).extend({
  name: 'StaticsScatterChart',
  components: { ScatterChart },
  props: {
    points: {
      type: Array as PropType<ScatterShipPoint[]>,
      required: true,
    },
    xLabel: {
      type: String,
      required: true,
    },
    yLabel: {
      type: String,
      required: true,
    },
    xUnit: {
      type: String,
      default: '%',
    },
    yUnit: {
      type: String,
      default: '%',
    },
    height: {
      type: Number,
      default: 360,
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
      const bg = this.points.map((p) => {
        if (p.highlight) return 'rgba(255, 87, 34, 0.92)';
        if (p.muted) return 'rgba(140, 140, 140, 0.22)';
        return GROUP_COLORS[p.typeGroupIdx % GROUP_COLORS.length];
      });
      const border = this.points.map((p) => (p.highlight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.35)'));
      const radius = this.points.map((p) => {
        if (p.highlight) return 7;
        if (p.muted) return 3.5;
        return 5;
      });
      return {
        datasets: [
          {
            label: `${this.xLabel} × ${this.yLabel}`,
            data: this.points,
            backgroundColor: bg,
            borderColor: border,
            borderWidth: 1,
            pointRadius: radius,
            pointHoverRadius: 8,
          },
        ],
      };
    },
    chartOptions(): Record<string, unknown> {
      const { dark } = this.$vuetify.theme;
      const fontColor = dark ? 'rgba(220, 220, 220, 0.9)' : 'rgba(64, 64, 64, 0.9)';
      const gridColor = dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)';
      const { xLabel, yLabel, xUnit, yUnit, points } = this;

      return {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        onClick: (_event: unknown, elements: { index: number }[]) => {
          if (elements && elements.length > 0) {
            const pt = points[elements[0].index];
            if (pt) {
              this.$emit('select-orig', pt.origId);
            }
          }
        },
        plugins: {
          legend: { display: false },
          datalabels: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx: { raw: ScatterShipPoint }) => {
                const pt = ctx.raw;
                return `${pt.name} (${xLabel}: ${pt.x}${xUnit}, ${yLabel}: ${pt.y}${yUnit})`;
              },
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            title: { display: true, text: xLabel, color: fontColor },
            grid: { color: gridColor },
            ticks: { color: fontColor },
          },
          y: {
            beginAtZero: true,
            title: { display: true, text: yLabel, color: fontColor },
            grid: { color: gridColor },
            ticks: { color: fontColor },
          },
        },
      };
    },
  },
});
</script>
