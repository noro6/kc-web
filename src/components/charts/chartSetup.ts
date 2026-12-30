import { Chart, registerables } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

let registered = false;

/**
 * Chart.js の組み込み要素と datalabels プラグインを一度だけ登録する
 */
export function ensureChartJsRegistered(): void {
  if (registered) return;
  Chart.register(...registerables, ChartDataLabels);
  registered = true;
}
