<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Const from '@/classes/const';
import type ShipMaster from '@/classes/fleet/shipMaster';
import { formatShipName } from '@/lib/shipDisplayHelper';
import {
  buildShipGrowthDetail,
  MAX_ASW_IMPROVEMENT,
  STATUS_UP_TARGETS,
  type StatusUpCalcMode,
  type StatusUpRowData,
  type StatusUpStepInfo,
  type StatusUpTargetKey,
} from '@/lib/shipStatusUpHelper';
import { assetUrl } from '@/lib/utils';
import { UiBadge, UiDrawer } from '@/components/ui';

interface Props {
  open: boolean;
  row: StatusUpRowData | null;
  targetKey: StatusUpTargetKey;
  calcMode: StatusUpCalcMode;
  manualTarget: number;
  needTrans: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t } = useI18n();

const targetDef = computed(
  () => STATUS_UP_TARGETS.find((v) => v.value === props.targetKey) ?? STATUS_UP_TARGETS[0],
);
const targetLabel = computed(() => String(t(`Common.${targetDef.value.text}`)));
const isLvMode = computed(() => props.calcMode === 'lv');
const isLuckMode = computed(() => props.calcMode === 'luck');
const isAswModMode = computed(() => props.calcMode === 'aswMod');

function shipName(master: ShipMaster): string {
  return formatShipName(master, props.needTrans, t);
}

const detail = computed(() => {
  if (!props.row) return null;
  return buildShipGrowthDetail({
    row: props.row,
    targetKey: props.targetKey,
    calcMode: props.calcMode,
    manualTarget: props.manualTarget,
    maxLevel: Const.MAX_LEVEL,
  });
});

const drawerTitle = computed(() => {
  if (!props.row) return String(t('UI.成長早見'));
  return `${shipName(props.row.master)} - ${targetLabel.value}`;
});

const progressMetrics = computed(() => {
  if (!detail.value) return { min: 0, max: 1, currentPct: 0, targetPct: 0 };
  const min = Math.min(detail.value.valueAtMin, detail.value.currentValue, props.manualTarget);
  const max = Math.max(detail.value.modeMaxValue, detail.value.currentValue, props.manualTarget, min + 1);
  const span = Math.max(1, max - min);
  return {
    min,
    max,
    currentPct: Math.min(100, Math.max(0, ((detail.value.currentValue - min) / span) * 100)),
    targetPct: Math.min(100, Math.max(0, ((props.manualTarget - min) / span) * 100)),
  };
});

function formatRequiredLabel(step: StatusUpStepInfo, forceLv = false): string {
  if (!forceLv && isLuckMode.value) return `${t('Common.運')}${step.required}`;
  if (!forceLv && isAswModMode.value) return `+${step.required}`;
  return `Lv.${step.required}`;
}
</script>

<template>
  <UiDrawer
    :open="props.open"
    :title="drawerTitle"
    :description="String(t('UI.成長早見'))"
    side="right"
    class="w-[min(94vw,30rem)]"
    @update:open="(v) => emit('update:open', v)"
  >
    <template v-if="props.row" #subHeader>
      <div class="flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-2.5">
          <div class="relative h-[35px] w-[140px] shrink-0">
            <img
              :src="assetUrl(`img/ship/banner/${props.row.master.id}.png`)"
              :alt="props.row.master.name"
              class="h-full w-full object-contain"
              draggable="false"
            />
            <img
              v-if="props.row.stock.releaseExpand"
              :src="assetUrl('img/util/slot_ex.png')"
              alt="ex-slot"
              class="pointer-events-none absolute right-0 bottom-0 h-[24px] w-[24px] object-contain"
              draggable="false"
            />
          </div>
          <div class="flex min-w-0 flex-col gap-0.5 text-[11px] tabular-nums">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-text-secondary">
              <span class="font-semibold text-text-primary">Lv.{{ props.row.stock.level }}</span>
              <span>
                {{ t('Common.運') }} {{ props.row.luck }}
                <span v-if="props.row.impLuck > 0" class="text-[10px] text-text-muted">(+{{ props.row.impLuck }})</span>
              </span>
              <span v-if="props.row.master.maxAsw > 0">
                {{ t('Database.対潜改修') }} +{{ props.row.impAsw }}
                <span class="text-[10px] text-text-muted">/ {{ MAX_ASW_IMPROVEMENT }}</span>
              </span>
            </div>
            <div class="text-[10px] text-text-muted">
              EXP {{ props.row.stock.exp.toLocaleString() }}
            </div>
          </div>
        </div>
      </div>
    </template>

    <div v-if="props.row && detail" class="space-y-4 text-xs">
      <!-- Range summary card -->
      <section class="rounded-lg border border-border-subtle bg-elevated p-3 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-semibold text-text-secondary">{{ targetLabel }}</span>
          <UiBadge v-if="props.row.appliedAddAsw > 0" variant="accent" class="text-[10px] tabular-nums">
            {{ t('UI.仮対潜改修') }} +{{ props.row.appliedAddAsw }} ({{ props.row.actualTarget }} → {{ props.row.target }})
          </UiBadge>
        </div>

        <div class="grid grid-cols-3 gap-2 tabular-nums">
          <div class="rounded-md bg-subtle/70 px-2.5 py-1.5">
            <div class="text-[10px] text-text-muted">{{ t('UI.現在値') }}</div>
            <div class="text-base font-bold text-text-primary">{{ detail.currentValue }}</div>
          </div>
          <div class="rounded-md bg-subtle/70 px-2.5 py-1.5">
            <div class="text-[10px] text-text-muted">Lv.99</div>
            <div class="text-base font-semibold text-text-primary">{{ detail.valueAt99 }}</div>
          </div>
          <div class="rounded-md bg-subtle/70 px-2.5 py-1.5">
            <div class="text-[10px] text-text-muted">Lv.{{ Const.MAX_LEVEL }}</div>
            <div class="text-base font-semibold text-text-primary">{{ detail.valueAtMax }}</div>
          </div>
        </div>

        <div class="space-y-1">
          <div class="relative h-2 overflow-hidden rounded-full bg-subtle">
            <div
              class="h-full rounded-full bg-accent transition-all"
              :style="{ width: `${progressMetrics.currentPct}%` }"
            ></div>
            <div
              class="absolute top-0 bottom-0 w-0.5 bg-status-warning"
              :style="{ left: `${progressMetrics.targetPct}%` }"
              :title="`${t('UI.目標値')}: ${props.manualTarget}`"
            ></div>
          </div>
          <div class="flex items-center justify-between text-[10px] text-text-muted tabular-nums">
            <span>MIN {{ progressMetrics.min }}</span>
            <span class="font-medium text-text-secondary">{{ t('UI.目標値') }} {{ props.manualTarget }}</span>
            <span>MAX {{ detail.modeMaxValue }}</span>
          </div>
        </div>
      </section>

      <!-- Milestones table -->
      <section class="space-y-1.5">
        <h3 class="text-[11px] font-semibold text-text-secondary">
          {{ t('UI.次の成長ステップ') }}
        </h3>
        <div
          v-if="!detail.milestones.length"
          class="rounded-lg border border-border-subtle bg-elevated px-3 py-4 text-center text-[11px] text-text-muted"
        >
          {{ t('UI.これ以上上昇しません') }}
        </div>
        <div v-else class="overflow-hidden rounded-lg border border-border-subtle">
          <table class="w-full border-collapse text-xs tabular-nums">
            <thead class="border-b border-border-subtle bg-subtle/80 text-[10px] text-text-secondary">
              <tr>
                <th class="px-2.5 py-1.5 text-left font-medium">{{ targetLabel }}</th>
                <th class="px-2.5 py-1.5 text-right font-medium">
                  {{ isLuckMode ? t('Common.運') : (isAswModMode ? t('Database.対潜改修') : 'Lv') }}
                </th>
                <th class="px-2.5 py-1.5 text-right font-medium">{{ t('Database.差') }}</th>
                <th v-if="isLvMode" class="px-2.5 py-1.5 text-right font-medium">EXP</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-subtle/70">
              <tr
                v-for="m in detail.milestones"
                :key="`ms-${m.targetValue}`"
                :class="m.isManualMatch ? 'bg-accent-soft/60 font-medium' : 'hover:bg-subtle/40'"
              >
                <td class="px-2.5 py-1.5 text-left">
                  <span>{{ m.targetValue }}</span>
                  <span class="ml-1 text-[10px] text-text-muted">(+{{ m.delta }})</span>
                  <span
                    v-if="m.isManualMatch"
                    class="ml-1.5 rounded bg-accent px-1 py-0.5 text-[9px] font-semibold text-accent-foreground"
                  >
                    {{ t('UI.目標値') }}
                  </span>
                </td>
                <td class="px-2.5 py-1.5 text-right font-medium">
                  {{ formatRequiredLabel(m.step) }}
                </td>
                <td
                  class="px-2.5 py-1.5 text-right"
                  :class="m.step.diff === 1 ? 'font-semibold text-accent' : 'text-text-secondary'"
                >
                  +{{ m.step.diff }}
                </td>
                <td v-if="isLvMode" class="px-2.5 py-1.5 text-right text-text-secondary">
                  {{ m.step.exp >= 0 ? m.step.exp.toLocaleString() : '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Mod matrix table -->
      <section v-if="detail.modMatrix.length" class="space-y-1.5">
        <h3 class="flex items-center justify-between text-[11px] font-semibold text-text-secondary">
          <span>
            {{ t('UI.改修別必要Lv') }}
            <span class="ml-1 font-normal text-text-muted">
              ({{ detail.modMatrixKind === 'aswMod' ? t('Database.対潜改修') : t('Common.運') }})
            </span>
          </span>
          <span class="tabular-nums text-[10px] text-text-muted">
            {{ t('UI.目標値') }}: {{ targetLabel }} {{ props.manualTarget }}
          </span>
        </h3>

        <div class="overflow-hidden rounded-lg border border-border-subtle">
          <table class="w-full border-collapse text-xs tabular-nums">
            <thead class="border-b border-border-subtle bg-subtle/80 text-[10px] text-text-secondary">
              <tr>
                <th class="px-2 py-1.5 text-right font-medium">{{ t('UI.追加') }}</th>
                <th class="px-2 py-1.5 text-right font-medium">{{ t('UI.改修後') }}</th>
                <th class="px-2 py-1.5 text-right font-medium">{{ t('UI.現在Lv時') }}</th>
                <th class="px-2 py-1.5 text-right font-medium">Lv</th>
                <th class="px-2 py-1.5 text-right font-medium">EXP</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-subtle/70">
              <tr
                v-for="item in detail.modMatrix"
                :key="`mm-${detail.modMatrixKind}-${item.addAmount}`"
                :class="item.addAmount === 0 ? 'bg-subtle/40' : 'hover:bg-subtle/40'"
              >
                <td class="px-2 py-1.5 text-right text-text-secondary">
                  +{{ item.addAmount }}
                </td>
                <td class="px-2 py-1.5 text-right font-medium">
                  {{ detail.modMatrixKind === 'aswMod' ? `+${item.resultingModValue}` : item.resultingModValue }}
                </td>
                <td class="px-2 py-1.5 text-right text-text-secondary">
                  {{ item.valueAtCurrentLevel }}
                </td>
                <td class="px-2 py-1.5 text-right">
                  <span
                    v-if="item.step.status === 'achieved'"
                    class="inline-flex items-center rounded-full bg-status-success-soft px-1.5 py-0.5 text-[10px] font-medium text-status-success"
                  >
                    {{ t('UI.達成済') }}
                  </span>
                  <span v-else-if="item.step.status === 'unreachable'" class="text-[10px] text-text-muted">
                    {{ t('UI.到達不可') }}
                  </span>
                  <span v-else class="inline-flex items-baseline gap-1">
                    <span class="font-medium">{{ formatRequiredLabel(item.step, true) }}</span>
                    <span class="text-[10px] text-text-muted">(+{{ item.step.diff }})</span>
                  </span>
                </td>
                <td class="px-2 py-1.5 text-right text-text-secondary">
                  {{ item.step.status === 'reachable' && item.step.exp >= 0 ? item.step.exp.toLocaleString() : '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </UiDrawer>
</template>
