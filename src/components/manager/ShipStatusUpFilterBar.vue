<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SortingState } from '@tanstack/vue-table';
import IconClose from '~icons/mdi/close';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import {
  MAX_ASW_IMPROVEMENT,
  resolveCalcMode,
  STATUS_UP_TARGETS,
  supportsAswModMode,
  supportsLuckMode,
  type StatusUpCalcMode,
  type StatusUpSortBasis,
  type StatusUpStatusFilter,
  type StatusUpSummary,
  type StatusUpTargetKey,
} from '@/lib/shipStatusUpHelper';
import {
  UiButton,
  UiInput,
  UiNumberInput,
  UiPopover,
  UiSlider,
  UiSwitch,
  UiTooltip,
} from '@/components/ui';

interface Props {
  summary: StatusUpSummary;
  isNotJapanese: boolean;
}

const props = defineProps<Props>();

const targetKey = defineModel<StatusUpTargetKey>('targetKey', { required: true });
const rawCalcMode = defineModel<StatusUpCalcMode>('rawCalcMode', { required: true });
const simulatedAddAsw = defineModel<number>('simulatedAddAsw', { required: true });
const showExtraSteps = defineModel<boolean>('showExtraSteps', { required: true });
const manualByKey = defineModel<Record<StatusUpTargetKey, number>>('manualByKey', { required: true });
const rangeByKey = defineModel<Record<StatusUpTargetKey, [number, number]>>('rangeByKey', { required: true });
const levelRange = defineModel<[number, number]>('levelRange', { required: true });
const luckRange = defineModel<[number, number]>('luckRange', { required: true });
const selectedTypeIndices = defineModel<number[]>('selectedTypeIndices', { required: true });
const keyword = defineModel<string>('keyword', { required: true });
const isFinalOnly = defineModel<boolean>('isFinalOnly', { required: true });
const enabledOnly = defineModel<boolean>('enabledOnly', { required: true });
const onlyBookmarked = defineModel<boolean>('onlyBookmarked', { required: true });
const excludeLevel99 = defineModel<boolean>('excludeLevel99', { required: true });
const statusFilter = defineModel<StatusUpStatusFilter>('statusFilter', { required: true });
const sortBasis = defineModel<StatusUpSortBasis>('sortBasis', { required: true });
const sorting = defineModel<SortingState>('sorting', { required: true });

const { t } = useI18n();

const baseTargets = STATUS_UP_TARGETS.filter((v) => v.group === 'base');
const termTargets = STATUS_UP_TARGETS.filter((v) => v.group === 'term');

const currentTargetDef = computed(
  () => STATUS_UP_TARGETS.find((v) => v.value === targetKey.value) ?? STATUS_UP_TARGETS[0],
);
const targetLabel = computed(() => String(t(`Common.${currentTargetDef.value.text}`)));
const calcMode = computed(() => resolveCalcMode(targetKey.value, rawCalcMode.value));
const isLvMode = computed(() => calcMode.value === 'lv');
const isLuckMode = computed(() => calcMode.value === 'luck');
const isAswModMode = computed(() => calcMode.value === 'aswMod');
const canLuckMode = computed(() => supportsLuckMode(targetKey.value));
const canAswModMode = computed(() => supportsAswModMode(targetKey.value));
const showSimAsw = computed(() => targetKey.value === 'asw' && isLvMode.value);

const isAllTypesSelected = computed(
  () => selectedTypeIndices.value.length === 0
    || selectedTypeIndices.value.length === Const.SHIP_TYPES_ALT2.length,
);

const advancedFilterCount = computed(() => {
  let count = 0;
  if (levelRange.value[0] > 1 || levelRange.value[1] < Const.MAX_LEVEL) count += 1;
  if (luckRange.value[0] > 1 || luckRange.value[1] < 200) count += 1;
  const r = rangeByKey.value[targetKey.value];
  if (r[0] > 0 || r[1] < currentTargetDef.value.rangeMax) count += 1;
  if (!isFinalOnly.value) count += 1;
  if (enabledOnly.value) count += 1;
  if (onlyBookmarked.value) count += 1;
  return count;
});

const summaryChips = computed(() => [
  { key: 'all' as const, label: String(t('ItemList.すべて')), count: props.summary.total, active: 'border-accent/60 bg-accent-soft text-accent font-medium' },
  { key: 'reachable' as const, label: String(t('UI.到達可')), count: props.summary.reachable, active: 'border-status-info/60 bg-status-info-soft text-status-info font-medium' },
  { key: 'achieved' as const, label: String(t('UI.達成済')), count: props.summary.achieved, active: 'border-status-success/60 bg-status-success-soft text-status-success font-medium' },
  { key: 'unreachable' as const, label: String(t('UI.到達不可')), count: props.summary.unreachable, active: 'border-border-strong bg-subtle text-text-primary font-medium' },
  { key: 'nearStep' as const, label: String(t('UI.あと1で上昇')), count: props.summary.nearStep, active: 'border-status-warning/60 bg-status-warning-soft text-status-warning font-medium' },
]);

watch(showExtraSteps, (show) => {
  const sortId = sorting.value[0]?.id;
  if (!show && (sortId === 'step2' || sortId === 'step3')) {
    sorting.value = [];
  }
});

function selectTarget(key: StatusUpTargetKey): void {
  targetKey.value = key;
  rawCalcMode.value = resolveCalcMode(key, rawCalcMode.value);
  const sortId = sorting.value[0]?.id;
  if ((sortId === 'aswMod' && key !== 'asw') || (sortId === 'luck' && !supportsLuckMode(key))) {
    sorting.value = [];
  }
}

function selectTypeChip(idx: number, event: MouseEvent): void {
  if (idx === -1) {
    selectedTypeIndices.value = [];
    return;
  }
  if (event.ctrlKey || event.shiftKey || event.metaKey) {
    const set = new Set(isAllTypesSelected.value ? [] : selectedTypeIndices.value);
    if (set.has(idx)) set.delete(idx);
    else set.add(idx);
    selectedTypeIndices.value = Array.from(set).sort((a, b) => a - b);
    return;
  }
  selectedTypeIndices.value = selectedTypeIndices.value.length === 1 && selectedTypeIndices.value[0] === idx
    ? []
    : [idx];
}

function resetAdvancedFilters(): void {
  levelRange.value = [1, Const.MAX_LEVEL];
  luckRange.value = [1, 200];
  rangeByKey.value = { asw: [0, 150], LoS: [0, 150], avoid: [0, 180], acc: [0, 50], avoidTerm: [0, 100], ci: [0, 100] };
  isFinalOnly.value = true;
  enabledOnly.value = false;
  onlyBookmarked.value = false;
}

function setManualTarget(val: number): void {
  manualByKey.value = { ...manualByKey.value, [targetKey.value]: Math.max(1, Math.min(200, Math.round(val))) };
}

function setRangePair(
  current: [number, number],
  minBound: number,
  maxBound: number,
  vals: number[],
): [number, number] | null {
  if (vals.length < 2) return null;
  const a = Math.max(minBound, Math.min(maxBound, Math.round(vals[0])));
  const b = Math.max(a, Math.min(maxBound, Math.round(vals[1])));
  return current[0] === a && current[1] === b ? null : [a, b];
}

function setActiveTargetRange(vals: number[]): void {
  const next = setRangePair(rangeByKey.value[targetKey.value], 0, currentTargetDef.value.rangeMax, vals);
  if (next) rangeByKey.value = { ...rangeByKey.value, [targetKey.value]: next };
}

function setActiveTargetRangeBound(index: 0 | 1, val: number): void {
  const cur = rangeByKey.value[targetKey.value];
  const clamped = Math.max(0, Math.min(currentTargetDef.value.rangeMax, Math.round(val)));
  const next: [number, number] = index === 0 ? [Math.min(clamped, cur[1]), cur[1]] : [cur[0], Math.max(clamped, cur[0])];
  rangeByKey.value = { ...rangeByKey.value, [targetKey.value]: next };
}

function applyQuickSort(mode: 'default' | 'manual' | 'step1'): void {
  sorting.value = mode === 'default' ? [] : [{ id: mode, desc: false }];
}

function isQuickSortActive(mode: 'default' | 'manual' | 'step1'): boolean {
  if (mode === 'default') return sorting.value.length === 0;
  return sorting.value.length === 1 && sorting.value[0].id === mode && !sorting.value[0].desc;
}

function segBtnClass(active: boolean, size: 'sm' | 'xs' = 'sm'): string {
  const base = size === 'sm' ? 'h-6.5 px-2.5 text-[11px]' : 'h-6 px-2 text-[10px]';
  return `${base} cursor-pointer rounded whitespace-nowrap transition-colors ${active ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary hover:text-text-primary'}`;
}
</script>

<template>
  <div class="space-y-2.5">
    <!-- Row 1: Target metrics + Calc mode + simulated ASW + extra steps -->
    <div class="flex flex-wrap items-center gap-2.5">
      <div class="flex items-center gap-1.5">
        <div class="inline-flex flex-wrap items-center gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
          <button v-for="def in baseTargets" :key="def.value" type="button" :class="segBtnClass(targetKey === def.value)" @click="selectTarget(def.value)">
            {{ t(`Common.${def.text}`) }}
          </button>
          <span class="mx-0.5 h-4 w-px bg-border-strong/60"></span>
          <button v-for="def in termTargets" :key="def.value" type="button" :class="segBtnClass(targetKey === def.value)" @click="selectTarget(def.value)">
            {{ t(`Common.${def.text}`) }}
          </button>
        </div>
        <UiTooltip side="top">
          <button type="button" class="inline-flex cursor-help text-text-muted hover:text-text-primary">
            <IconHelpCircleOutline class="h-4 w-4" />
          </button>
          <template #content>
            <span class="text-[11px]">{{ t('Database.選択した項目と、次にその項目が1繰り上がるのは何Lvであるかを表示します。') }}</span>
          </template>
        </UiTooltip>
      </div>

      <div v-if="canAswModMode || canLuckMode" class="flex items-center gap-1.5">
        <div class="inline-flex items-center gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
          <button type="button" :class="segBtnClass(isLvMode)" @click="rawCalcMode = 'lv'">{{ t('UI.Lv上げ') }}</button>
          <button v-if="canAswModMode" type="button" :class="segBtnClass(isAswModMode)" @click="rawCalcMode = 'aswMod'">{{ t('UI.対潜改修モード') }}</button>
          <button v-if="canLuckMode" type="button" :class="segBtnClass(isLuckMode)" @click="rawCalcMode = 'luck'">{{ t('Database.運改修モード') }}</button>
        </div>
        <UiTooltip side="top">
          <button type="button" class="inline-flex cursor-help text-text-muted hover:text-text-primary">
            <IconHelpCircleOutline class="h-3.5 w-3.5" />
          </button>
          <template #content>
            <span class="text-[11px]">
              {{ canAswModMode ? t('UI.対潜改修モード説明') : t('Database.Lvはそのままに、運の改修によってステータスを上昇させようとした場合の結果を計算します。') }}
            </span>
          </template>
        </UiTooltip>
      </div>

      <div v-if="showSimAsw" class="flex items-center gap-1.5">
        <span class="text-[11px] text-text-secondary">{{ t('UI.仮対潜改修') }}</span>
        <span class="text-[11px] text-text-muted">+</span>
        <UiNumberInput
          :model-value="simulatedAddAsw"
          :min="0"
          :max="MAX_ASW_IMPROVEMENT"
          class="h-7 w-14 text-xs tabular-nums"
          @update:model-value="(v) => { simulatedAddAsw = Math.max(0, Math.min(MAX_ASW_IMPROVEMENT, Math.round(v))); }"
        />
        <UiTooltip side="top">
          <button type="button" class="inline-flex cursor-help text-text-muted hover:text-text-primary">
            <IconHelpCircleOutline class="h-3.5 w-3.5" />
          </button>
          <template #content>
            <span class="text-[11px]">{{ t('UI.仮対潜改修説明') }}</span>
          </template>
        </UiTooltip>
      </div>

      <div class="ml-auto flex items-center">
        <UiSwitch v-model="showExtraSteps" :label="String(t('UI.先の節目を表示'))" />
      </div>
    </div>

    <!-- Row 2: Manual target + presets + search + range popover -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="text-[11px] font-medium text-text-secondary">{{ t('UI.目標値') }}</span>
        <UiNumberInput
          :model-value="manualByKey[targetKey]"
          :min="1"
          :max="200"
          class="h-8 w-16 text-xs font-medium tabular-nums"
          @update:model-value="setManualTarget"
        />
        <button
          v-for="preset in currentTargetDef.presets"
          :key="`preset-${preset.value}`"
          type="button"
          class="h-7 cursor-pointer rounded-full border px-2 text-[10px] font-medium tabular-nums transition-colors"
          :class="manualByKey[targetKey] === preset.value
            ? 'border-accent/60 bg-accent-soft text-accent'
            : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle hover:text-text-primary'"
          :title="preset.hintKey ? String(t(preset.hintKey)) : undefined"
          @click="setManualTarget(preset.value)"
        >
          <span>{{ preset.value }}</span>
          <span v-if="preset.hintKey" class="ml-1 hidden font-normal opacity-80 xl:inline">{{ t(preset.hintKey) }}</span>
        </button>
      </div>

      <div class="ml-auto flex flex-wrap items-center gap-2">
        <div class="relative min-w-[160px] flex-1 sm:w-[210px] sm:flex-none">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput v-model="keyword" :placeholder="String(t('Database.空白区切りで複数指定可'))" class="h-8 pr-7 pl-7 text-xs" />
          <button v-if="keyword" type="button" class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary" @click="keyword = ''">
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>

        <UiPopover align="end" class="w-[min(92vw,26rem)] space-y-3 p-3.5 text-xs">
          <template #trigger>
            <button
              type="button"
              class="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors"
              :class="advancedFilterCount > 0 ? 'border-accent/60 bg-accent-soft text-accent' : 'border-border-strong bg-elevated text-text-primary hover:bg-subtle'"
            >
              <IconFilterVariant class="h-3.5 w-3.5" />
              <span>{{ t('UI.範囲・詳細') }}</span>
              <span v-if="advancedFilterCount > 0" class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground tabular-nums">
                {{ advancedFilterCount }}
              </span>
            </button>
          </template>

          <div class="space-y-3">
            <div class="flex items-center gap-2">
              <label class="w-20 shrink-0">
                <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.Lv下限') }}</span>
                <UiNumberInput :model-value="levelRange[0]" :min="1" :max="levelRange[1]" class="h-7 text-xs tabular-nums" @update:model-value="(v) => { levelRange = [Math.max(1, Math.min(levelRange[1], Math.round(v))), levelRange[1]]; }" />
              </label>
              <div class="flex-1 pt-3">
                <UiSlider :model-value="levelRange" :min="1" :max="Const.MAX_LEVEL" @update:model-value="(v) => { const n = setRangePair(levelRange, 1, Const.MAX_LEVEL, v); if (n) levelRange = n; }" />
              </div>
              <label class="w-20 shrink-0">
                <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.Lv上限') }}</span>
                <UiNumberInput :model-value="levelRange[1]" :min="levelRange[0]" :max="Const.MAX_LEVEL" class="h-7 text-xs tabular-nums" @update:model-value="(v) => { levelRange = [levelRange[0], Math.max(levelRange[0], Math.min(Const.MAX_LEVEL, Math.round(v)))]; }" />
              </label>
            </div>

            <div class="flex items-center gap-2">
              <label class="w-20 shrink-0">
                <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.運下限') }}</span>
                <UiNumberInput :model-value="luckRange[0]" :min="1" :max="luckRange[1]" class="h-7 text-xs tabular-nums" @update:model-value="(v) => { luckRange = [Math.max(1, Math.min(luckRange[1], Math.round(v))), luckRange[1]]; }" />
              </label>
              <div class="flex-1 pt-3">
                <UiSlider :model-value="luckRange" :min="1" :max="200" @update:model-value="(v) => { const n = setRangePair(luckRange, 1, 200, v); if (n) luckRange = n; }" />
              </div>
              <label class="w-20 shrink-0">
                <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.運上限') }}</span>
                <UiNumberInput :model-value="luckRange[1]" :min="luckRange[0]" :max="200" class="h-7 text-xs tabular-nums" @update:model-value="(v) => { luckRange = [luckRange[0], Math.max(luckRange[0], Math.min(200, Math.round(v)))]; }" />
              </label>
            </div>

            <div class="flex items-center gap-2">
              <label class="w-20 shrink-0">
                <span class="mb-0.5 block truncate text-[10px] text-text-muted">{{ targetLabel }} (min)</span>
                <UiNumberInput :model-value="rangeByKey[targetKey][0]" :min="0" :max="rangeByKey[targetKey][1]" class="h-7 text-xs tabular-nums" @update:model-value="(v) => setActiveTargetRangeBound(0, v)" />
              </label>
              <div class="flex-1 pt-3">
                <UiSlider :model-value="rangeByKey[targetKey]" :min="0" :max="currentTargetDef.rangeMax" @update:model-value="setActiveTargetRange" />
              </div>
              <label class="w-20 shrink-0">
                <span class="mb-0.5 block truncate text-[10px] text-text-muted">{{ targetLabel }} (max)</span>
                <UiNumberInput :model-value="rangeByKey[targetKey][1]" :min="rangeByKey[targetKey][0]" :max="currentTargetDef.rangeMax" class="h-7 text-xs tabular-nums" @update:model-value="(v) => setActiveTargetRangeBound(1, v)" />
              </label>
            </div>

            <div class="flex flex-col gap-2 border-t border-border-subtle pt-2.5">
              <UiSwitch v-model="isFinalOnly" :label="String(t('Fleet.最終改造'))" />
              <UiSwitch v-model="enabledOnly" :label="String(t('Database.成長限界に到達した艦娘を省略'))" />
              <UiSwitch v-model="onlyBookmarked" :label="String(t('Fleet.お気に入り'))" />
            </div>

            <div class="flex justify-end border-t border-border-subtle pt-2">
              <UiButton variant="ghost" size="xs" @click="resetAdvancedFilters">{{ t('Common.リセット') }}</UiButton>
            </div>
          </div>
        </UiPopover>
      </div>
    </div>

    <!-- Row 3: Ship type chips -->
    <div class="flex items-center gap-1 overflow-x-auto sm:flex-wrap" :class="keyword.trim() ? 'opacity-50' : ''">
      <button
        type="button"
        class="h-6.5 shrink-0 cursor-pointer rounded-md border px-2 text-[11px] font-semibold transition-colors"
        :class="isAllTypesSelected ? 'border-accent/60 bg-accent-soft text-accent' : 'border-transparent text-text-secondary hover:bg-subtle hover:text-text-primary'"
        @click="(e) => selectTypeChip(-1, e)"
      >
        ALL
      </button>
      <button
        v-for="(item, idx) in Const.SHIP_TYPES_ALT2"
        :key="`su-type-${idx}`"
        type="button"
        class="h-6.5 shrink-0 cursor-pointer rounded-md border px-2 text-[11px] whitespace-nowrap transition-colors"
        :class="!isAllTypesSelected && selectedTypeIndices.includes(idx) ? 'border-accent/60 bg-accent-soft font-medium text-accent' : 'border-transparent text-text-secondary hover:bg-subtle hover:text-text-primary'"
        @click="(e) => selectTypeChip(idx, e)"
      >
        {{ isNotJapanese ? t(`SType.${item.text}`) : item.text }}
      </button>
      <span v-if="keyword.trim()" class="ml-1 shrink-0 text-[10px] text-text-muted">{{ t('UI.検索中は全艦種対象') }}</span>
    </div>

    <!-- Row 4: Quick status summary chips + Quick sort & sort basis -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2">
      <div class="flex flex-wrap items-center gap-1">
        <button
          v-for="chip in summaryChips"
          :key="`sc-${chip.key}`"
          type="button"
          class="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] tabular-nums transition-colors"
          :class="statusFilter === chip.key ? chip.active : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle hover:text-text-primary'"
          @click="statusFilter = chip.key"
        >
          <span>{{ chip.label }}</span>
          <span class="text-[10px] opacity-80">{{ chip.count }}</span>
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          class="inline-flex h-6.5 cursor-pointer items-center rounded-md border px-2 text-[10px] whitespace-nowrap transition-colors"
          :class="excludeLevel99
            ? 'border-accent/60 bg-accent-soft font-medium text-accent'
            : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle hover:text-text-primary'"
          :aria-pressed="excludeLevel99"
          @click="excludeLevel99 = !excludeLevel99"
        >
          {{ t('UI.Lv99を除外') }}
        </button>

        <div class="inline-flex items-center gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
          <button type="button" :class="segBtnClass(isQuickSortActive('default'), 'xs')" @click="applyQuickSort('default')">{{ t('UI.母港順') }}</button>
          <button type="button" :class="segBtnClass(isQuickSortActive('manual'), 'xs')" @click="applyQuickSort('manual')">{{ t('UI.目標が近い順') }}</button>
          <button type="button" :class="segBtnClass(isQuickSortActive('step1'), 'xs')" @click="applyQuickSort('step1')">{{ t('UI.次の上昇が近い順') }}</button>
        </div>

        <div v-if="isLvMode" class="inline-flex items-center gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
          <button type="button" :class="segBtnClass(sortBasis === 'diff', 'xs')" @click="sortBasis = 'diff'">{{ t('UI.差分順') }}</button>
          <button type="button" :class="segBtnClass(sortBasis === 'exp', 'xs')" @click="sortBasis = 'exp'">{{ t('UI.EXP順') }}</button>
          <button type="button" :class="segBtnClass(sortBasis === 'targetValue', 'xs')" @click="sortBasis = 'targetValue'">{{ t('UI.到達Lv順') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
