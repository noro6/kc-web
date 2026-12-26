<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconFileTableOutline from '~icons/mdi/file-table-outline';
import type Item from '@/classes/item/item';
import { useUiStore } from '@/stores/ui';
import { UiButton } from '@/components/ui';

interface Props {
  item: Item | null;
}

const props = defineProps<Props>();

const { t } = useI18n();
const ui = useUiStore();

const PLOT = { x: 30, y: 18, width: 340, height: 140 };
const TICKS = [0, 0.25, 0.5, 0.75, 1];

interface HistogramBar {
  slot: number;
  ratio: number;
  rate: number;
  cumulativeRate: number;
}

const bars = computed<HistogramBar[]>(() => {
  const { item } = props;
  if (!item?.data.isPlane) return [];
  const histogram = item.slotHistogram;
  const total = histogram.reduce((acc, v) => acc + (v || 0), 0);
  if (total <= 0) return [];

  const result: HistogramBar[] = [];
  let cumulative = 0;
  for (let slot = 0; slot <= Math.max(item.fullSlot, histogram.length - 1); slot += 1) {
    const ratio = (histogram[slot] ?? 0) / total;
    cumulative += ratio;
    result.push({ slot, ratio, rate: 100 * ratio, cumulativeRate: Math.min(100, 100 * cumulative) });
  }
  return result;
});

/** 確率分布側の軸は最大値に合わせて 10% 単位で伸縮する */
const maxRate = computed(() => {
  const max = bars.value.reduce((acc, v) => Math.max(acc, v.rate), 0);
  return Math.min(100, Math.max(10, 10 * Math.ceil(max / 10)));
});

const barWidth = computed(() => PLOT.width / Math.max(1, bars.value.length));

const cumulativeLine = computed(() => bars.value.map((bar, i) => {
  const x = PLOT.x + (i + 0.5) * barWidth.value;
  const y = PLOT.y + PLOT.height * (1 - bar.cumulativeRate / 100);
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}).join(' '));

function tickY(tick: number): number {
  return PLOT.y + PLOT.height * (1 - tick);
}

function formatTick(value: number): string {
  return String(Math.round(10 * value) / 10);
}

function copyDistribution(): void {
  if (!bars.value.length || !navigator.clipboard?.writeText) return;
  // 表計算ソフトへ貼り付ける用途のため、丸めずに搭載数の降順で出力する
  const text = bars.value.slice().reverse().map((v) => `${v.slot}\t${v.ratio}\r\n`).join('');
  void navigator.clipboard.writeText(text);
  ui.notify(t('UI.コピーしました'), 'success');
}
</script>

<template>
  <div class="flex flex-col gap-2 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-semibold text-text-primary">{{ t('Result.残機数分布') }}</span>
      <UiButton variant="secondary" size="sm" :disabled="bars.length === 0" @click="copyDistribution">
        <IconFileTableOutline class="h-3.5 w-3.5" />
        <span>{{ t('Result.残機数分布をコピー') }}</span>
      </UiButton>
    </div>

    <div v-if="bars.length === 0" class="flex h-48 items-center justify-center text-xs text-text-muted">-</div>
    <svg v-else viewBox="0 0 400 186" class="h-48 w-full tabular-nums">
      <text :x="PLOT.x" y="8" text-anchor="start" class="fill-text-secondary text-[8px]">{{ t('Result.確率分布') }}</text>
      <text :x="PLOT.x + PLOT.width" y="8" text-anchor="end" class="fill-accent text-[8px]">{{ t('Result.累積確率') }}</text>

      <g v-for="tick in TICKS" :key="tick">
        <line
          :x1="PLOT.x"
          :x2="PLOT.x + PLOT.width"
          :y1="tickY(tick)"
          :y2="tickY(tick)"
          class="stroke-border-subtle"
          stroke-dasharray="2 2"
        />
        <text :x="PLOT.x - 4" :y="tickY(tick) + 3" text-anchor="end" class="fill-text-muted text-[8px]">
          {{ formatTick(maxRate * tick) }}
        </text>
        <text :x="PLOT.x + PLOT.width + 4" :y="tickY(tick) + 3" text-anchor="start" class="fill-text-muted text-[8px]">
          {{ formatTick(100 * tick) }}
        </text>
      </g>

      <g v-for="(bar, i) in bars" :key="bar.slot">
        <rect
          :x="PLOT.x + i * barWidth + 1"
          :y="tickY(bar.rate / maxRate)"
          :width="Math.max(2, barWidth - 2)"
          :height="(bar.rate / maxRate) * PLOT.height"
          class="fill-accent/45"
          rx="1"
        />
        <text :x="PLOT.x + (i + 0.5) * barWidth" :y="PLOT.y + PLOT.height + 11" text-anchor="middle" class="fill-text-muted text-[8px]">
          {{ bar.slot }}
        </text>
      </g>

      <polyline :points="cumulativeLine" fill="none" class="stroke-accent" stroke-width="1.5" />

      <!-- 棒が低くても値を確認できるよう、列全体をホバー対象にする -->
      <rect
        v-for="(bar, i) in bars"
        :key="`hit-${bar.slot}`"
        :x="PLOT.x + i * barWidth"
        :y="PLOT.y"
        :width="barWidth"
        :height="PLOT.height"
        fill="transparent"
      >
        <title>{{ bar.slot }}: {{ bar.rate.toFixed(1) }}% (Σ {{ bar.cumulativeRate.toFixed(1) }}%)</title>
      </rect>

      <text :x="PLOT.x + PLOT.width / 2" y="183" text-anchor="middle" class="fill-text-secondary text-[8px]">{{ t('Result.残機数') }}</text>
    </svg>
  </div>
</template>
