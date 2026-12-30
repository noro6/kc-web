<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import type ShipStock from '@/classes/fleet/shipStock';
import StackedBarChart from '@/components/charts/StackedBarChart.vue';
import StaticsRadarChart, { type StaticsRadarDataset } from '@/components/charts/StaticsRadarChart.vue';
import {
  buildRemodelItemPlanRows,
  buildShipAnalytics,
  type RemodelItemKind,
} from '@/lib/shipAnalyticsHelper';
import { formatShipName } from '@/lib/shipDisplayHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import {
  UiButton,
  UiCard,
  UiNumberInput,
  UiSlider,
  UiTooltip,
} from '@/components/ui';
import ShipRemodelPlanDialog from './ShipRemodelPlanDialog.vue';

interface Props {
  shipStock: readonly ShipStock[];
}

const props = defineProps<Props>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const levelRange = ref<[number, number]>([1, Const.MAX_LEVEL]);
const planDialogOpen = ref(false);
const planUsedMode = ref(false);
const planItemKind = ref<RemodelItemKind>('blueprint');
const planTitle = ref('');

const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const analytics = computed(() =>
  buildShipAnalytics({
    allShips: masterStore.ships,
    shipStock: props.shipStock,
    levelRange: levelRange.value,
    maxLevel: Const.MAX_LEVEL,
    translateType: isNotJapanese.value ? (name: string) => String(t(`SType.${name}`)) : undefined,
    totalLabel: isNotJapanese.value ? String(t('SType.合計')) : '合計',
  }),
);

const radarDatasets = computed<StaticsRadarDataset[]>(() => [
  {
    label: String(t('Database.最大Lv')),
    data: analytics.value.radarMax,
    borderColor: 'rgb(64, 164, 255)',
    backgroundColor: 'rgba(64, 164, 255, 0.1)',
    fill: false,
  },
  {
    label: String(t('Database.最小Lv')),
    data: analytics.value.radarMin,
    borderColor: 'rgb(255, 64, 64)',
    backgroundColor: 'rgba(255, 64, 64, 0.1)',
    hidden: true,
  },
  {
    label: String(t('Database.中央Lv')),
    data: analytics.value.radarMid,
    borderColor: 'rgb(255, 128, 64)',
    backgroundColor: 'rgba(255, 128, 64, 0.1)',
    fill: false,
  },
  {
    label: String(t('Database.平均Lv')),
    data: analytics.value.radarAvg,
    borderColor: 'rgb(0, 200, 0)',
    backgroundColor: 'rgba(0, 200, 0, 0.1)',
    fill: false,
  },
]);

const planRows = computed(() =>
  planDialogOpen.value
    ? buildRemodelItemPlanRows({
        allShips: masterStore.ships,
        shipStock: props.shipStock,
        levelRange: levelRange.value,
        usedMode: planUsedMode.value,
        itemKind: planItemKind.value,
      })
    : [],
);

function setMinLevel(val: number): void {
  const clamped = Math.max(1, Math.min(levelRange.value[1], Math.round(val)));
  levelRange.value = [clamped, levelRange.value[1]];
}

function setMaxLevel(val: number): void {
  const clamped = Math.max(levelRange.value[0], Math.min(Const.MAX_LEVEL, Math.round(val)));
  levelRange.value = [levelRange.value[0], clamped];
}

function setRange(vals: number[]): void {
  if (vals.length < 2) return;
  const a = Math.max(1, Math.min(Const.MAX_LEVEL, Math.round(vals[0])));
  const b = Math.max(a, Math.min(Const.MAX_LEVEL, Math.round(vals[1])));
  levelRange.value = [a, b];
}

function openPlanDialog(usedMode: boolean, kind: RemodelItemKind, titleKey: string): void {
  planUsedMode.value = usedMode;
  planItemKind.value = kind;
  planTitle.value = String(t(titleKey));
  planDialogOpen.value = true;
}

const remodelButtons = computed(() => [
  {
    usedMode: false,
    kind: 'blueprint' as RemodelItemKind,
    icon: 'img/util/blueprint.png',
    labelKey: 'Database.改装設計図必要数',
    value: analytics.value.kpi.totalBluePrintsPlan,
  },
  {
    usedMode: false,
    kind: 'actionReport' as RemodelItemKind,
    icon: 'img/util/actionReport.png',
    labelKey: 'Database.戦闘詳報必要数',
    value: analytics.value.kpi.totalActionReportsPlan,
  },
  {
    usedMode: false,
    kind: 'catapult' as RemodelItemKind,
    icon: 'img/util/catapult.png',
    labelKey: 'Database.カタパルト必要数',
    value: analytics.value.kpi.totalCatapultsPlan,
  },
  {
    usedMode: true,
    kind: 'blueprint' as RemodelItemKind,
    icon: 'img/util/blueprint.png',
    labelKey: 'Database.改装設計図消費数',
    value: analytics.value.kpi.totalBluePrints,
  },
  {
    usedMode: true,
    kind: 'actionReport' as RemodelItemKind,
    icon: 'img/util/actionReport.png',
    labelKey: 'Database.戦闘詳報消費数',
    value: analytics.value.kpi.totalActionReports,
  },
  {
    usedMode: true,
    kind: 'catapult' as RemodelItemKind,
    icon: 'img/util/catapult.png',
    labelKey: 'Database.カタパルト消費数',
    value: analytics.value.kpi.totalCatapults,
  },
]);

const levelPresets = computed<{ label: string; range: [number, number] }[]>(() => [
  { label: String(t('ItemList.すべて')), range: [1, Const.MAX_LEVEL] },
  { label: 'Lv1–99', range: [1, 99] },
  { label: 'Lv80+', range: [80, Const.MAX_LEVEL] },
  { label: 'Lv100+', range: [100, Const.MAX_LEVEL] },
]);

function isActivePreset(range: [number, number]): boolean {
  return levelRange.value[0] === range[0] && levelRange.value[1] === range[1];
}
</script>

<template>
  <UiCard v-if="!props.shipStock.length" class="p-8 text-center text-sm text-text-muted">
    {{ t('UI.データ未登録案内_分析') }}
  </UiCard>

  <div v-else class="space-y-3 py-2 text-xs">
    <!-- Level range selector -->
    <UiCard class="flex flex-col gap-2.5 p-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="shrink-0 font-medium text-text-primary">{{ t('Database.集計対象Lv') }}</span>
        <div class="flex flex-wrap gap-1">
          <UiButton
            v-for="preset in levelPresets"
            :key="preset.label"
            variant="outline"
            size="xs"
            :class="isActivePreset(preset.range) ? 'border-accent/60 bg-accent-soft text-accent' : ''"
            @click="levelRange = [preset.range[0], preset.range[1]]"
          >
            {{ preset.label }}
          </UiButton>
        </div>
      </div>
      <div class="flex flex-1 items-center gap-2.5">
        <label class="w-20 shrink-0">
          <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.Lv下限') }}</span>
          <UiNumberInput
            :model-value="levelRange[0]"
            :min="1"
            :max="levelRange[1]"
            class="h-8 text-xs tabular-nums"
            @update:model-value="setMinLevel"
          />
        </label>
        <div class="flex-1 pt-3">
          <UiSlider
            :model-value="levelRange"
            :min="1"
            :max="Const.MAX_LEVEL"
            @update:model-value="setRange"
          />
        </div>
        <label class="w-20 shrink-0">
          <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.Lv上限') }}</span>
          <UiNumberInput
            :model-value="levelRange[1]"
            :min="levelRange[0]"
            :max="Const.MAX_LEVEL"
            class="h-8 text-xs tabular-nums"
            @update:model-value="setMaxLevel"
          />
        </label>
      </div>
    </UiCard>

    <!-- Primary KPIs -->
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      <UiCard class="p-3 text-right">
        <div class="text-[11px] text-text-muted">{{ t('Database.合計艦娘数') }}</div>
        <div class="mt-1 text-base font-semibold text-text-primary tabular-nums">
          {{ analytics.kpi.allShipCount.toLocaleString() }}
        </div>
      </UiCard>
      <UiCard class="p-3 text-right">
        <div class="text-[11px] text-text-muted">{{ t('Database.ケッコン艦') }}</div>
        <div class="mt-1 text-base font-semibold text-text-primary tabular-nums">
          {{ analytics.kpi.allMarriageCount.toLocaleString() }}
        </div>
      </UiCard>
      <UiCard class="p-3 text-right">
        <div class="text-[11px] text-text-muted">{{ t('Database.補強増設艦') }}</div>
        <div class="mt-1 text-base font-semibold text-text-primary tabular-nums">
          {{ analytics.kpi.allExSlotCount.toLocaleString() }}
        </div>
      </UiCard>
      <UiCard class="p-3 text-right">
        <div class="text-[11px] text-text-muted">{{ t('Database.耐久改修合計') }}</div>
        <div class="mt-1 text-base font-semibold text-text-primary tabular-nums">
          {{ analytics.kpi.totalHPImprovement.toLocaleString() }}
        </div>
      </UiCard>
      <UiCard class="p-3 text-right">
        <div class="text-[11px] text-text-muted">{{ t('Database.対潜改修合計') }}</div>
        <div class="mt-1 text-base font-semibold text-text-primary tabular-nums">
          {{ analytics.kpi.totalASWImprovement.toLocaleString() }}
        </div>
      </UiCard>
      <UiCard class="p-3 text-right">
        <div class="text-[11px] text-text-muted">{{ t('Database.運改修合計') }}</div>
        <div class="mt-1 text-base font-semibold text-text-primary tabular-nums">
          {{ analytics.kpi.totalLuckImprovement.toLocaleString() }}
        </div>
      </UiCard>
      <UiCard class="p-3 text-right">
        <div class="flex items-center justify-end gap-1 text-[11px] text-text-muted">
          <span>{{ t('Database.まるゆ指数') }}</span>
          <UiTooltip side="top">
            <button type="button" class="inline-flex cursor-help text-text-muted hover:text-text-primary">
              <IconHelpCircleOutline class="h-3.5 w-3.5" />
            </button>
            <template #content>
              <div class="space-y-0.5 text-[11px]">
                <div class="line-through opacity-75">{{ t('Database.まるゆを近代化改修に使えば使うほど上昇します。') }}</div>
                <div>{{ t('Database.ケッコン以外の手段で運改修を進めていると上昇する指標です。') }}</div>
              </div>
            </template>
          </UiTooltip>
        </div>
        <div class="mt-1 text-base font-semibold text-accent tabular-nums">
          {{ analytics.kpi.maruyuRank.toLocaleString() }}
        </div>
      </UiCard>
    </div>

    <!-- Remodel item KPIs (needed / consumed) -->
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      <button
        v-for="btn in remodelButtons"
        :key="`${btn.usedMode ? 'u' : 'p'}-${btn.kind}`"
        type="button"
        :disabled="!btn.value"
        class="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface p-3 text-right transition-colors hover:border-accent/50 hover:bg-subtle/60 disabled:cursor-not-allowed disabled:opacity-55"
        @click="openPlanDialog(btn.usedMode, btn.kind, btn.labelKey)"
      >
        <img :src="assetUrl(btn.icon)" :alt="btn.kind" class="h-8 w-8 shrink-0 object-contain" />
        <div class="flex min-w-0 flex-col items-end">
          <span class="inline-flex max-w-full items-center gap-0.5 text-[10px] text-text-muted">
            <IconMagnify class="h-3 w-3 shrink-0" />
            <span class="truncate">{{ t(btn.labelKey) }}</span>
          </span>
          <span class="mt-0.5 text-base font-semibold text-text-primary tabular-nums">
            {{ btn.value.toLocaleString() }}
          </span>
        </div>
      </button>
    </div>

    <!-- Ship type summary table -->
    <UiCard class="overflow-hidden p-0">
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-xs">
          <thead class="border-b border-border-subtle bg-subtle/80 text-[11px] text-text-secondary">
            <tr>
              <th class="whitespace-nowrap px-3 py-2 text-left font-medium">{{ t('Database.艦種') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.隻数') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.最大Lv') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.最小Lv') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.中央Lv') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.平均Lv') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.総経験値') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.1隻平均') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.経験値割合') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle/70 tabular-nums">
            <tr
              v-for="(row, i) in analytics.summaryRows"
              :key="`sum-${i}`"
              :class="row.isTotal ? 'bg-subtle/60 font-semibold' : 'hover:bg-subtle/40'"
            >
              <td class="whitespace-nowrap px-3 py-1.5 text-left">{{ row.name }}</td>
              <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.count.toLocaleString() }}</td>
              <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.maxLevel }}</td>
              <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.minLevel }}</td>
              <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.midLevel }}</td>
              <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.avgLevel }}</td>
              <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.sumExp.toLocaleString() }}</td>
              <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.avgExp.toLocaleString() }}</td>
              <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.expRate }} %</td>
            </tr>
          </tbody>
        </table>
      </div>
    </UiCard>

    <!-- Radar + EXP ranking -->
    <div class="grid grid-cols-1 gap-3 xl:grid-cols-2">
      <UiCard class="p-4">
        <h3 class="mb-2 text-center text-xs font-medium text-text-secondary">
          {{ t('Database.艦種別Lv帯分析') }}
        </h3>
        <StaticsRadarChart
          :labels="analytics.radarLabels"
          :datasets="radarDatasets"
          :max="Const.MAX_LEVEL"
          :step-size="25"
          :height="380"
        />
      </UiCard>

      <UiCard class="overflow-hidden p-0">
        <div class="max-h-[430px] overflow-auto">
          <table class="w-full border-collapse text-xs">
            <thead class="sticky top-0 z-10 border-b border-border-subtle bg-subtle/90 text-[11px] text-text-secondary backdrop-blur-xs">
              <tr>
                <th class="whitespace-nowrap px-3 py-2 text-right font-medium">Rank</th>
                <th class="whitespace-nowrap px-3 py-2 text-left font-medium">{{ t('Common.艦娘名') }}</th>
                <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.総経験値') }}</th>
                <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.経験値割合') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-subtle/70 tabular-nums">
              <tr v-for="row in analytics.expRankRows" :key="`rank-${row.id}`" class="hover:bg-subtle/40">
                <td class="whitespace-nowrap px-3 py-1.5 text-right text-text-muted">{{ row.rank }}</td>
                <td class="whitespace-nowrap px-3 py-1.5 text-left">
                  {{ row.master ? formatShipName(row.master, needTrans, t) : (needTrans && row.name ? t(row.name) : row.name) }}
                </td>
                <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.exp.toLocaleString() }}</td>
                <td class="whitespace-nowrap px-3 py-1.5 text-right">{{ row.rate }} %</td>
              </tr>
            </tbody>
          </table>
        </div>
      </UiCard>
    </div>

    <!-- Level bucket stacked bar chart -->
    <UiCard class="p-4">
      <h3 class="mb-2 text-center text-xs font-medium text-text-secondary">
        {{ t('Database.Lv帯別艦娘数') }}
      </h3>
      <StackedBarChart
        :labels="analytics.stackedLabels"
        :datasets="analytics.stackedDatasets"
        :x-axis-title="String(t('Database.艦娘数'))"
        :height="460"
        index-axis="y"
      />
    </UiCard>

    <ShipRemodelPlanDialog
      v-model:open="planDialogOpen"
      :title="planTitle"
      :rows="planRows"
      :used-mode="planUsedMode"
      :need-trans="needTrans"
    />
  </div>
</template>
