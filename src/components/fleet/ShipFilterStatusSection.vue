<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import type ShipFilter from '@/classes/fleet/shipFilter';
import {
  clampShipFilterRange,
  SHIP_FILTER_RANGE_BOUNDS,
  type ShipFilterRangeKey,
} from '@/composables/shipPickerFilter';
import { UiNumberInput, UiSlider } from '@/components/ui';

interface Props {
  shipFilter: ShipFilter;
  isStockOnly: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  updateFilter: [updater: (draft: ShipFilter) => void];
}>();

const { t } = useI18n();

interface RangeConfig {
  key: ShipFilterRangeKey;
  label: string;
  min: number;
  max: number;
  disabled?: boolean;
  presets?: { label: string; low: number }[];
}

const rangeConfigs = computed<RangeConfig[]>(() => [
  {
    key: 'levelRange',
    label: 'Lv',
    min: SHIP_FILTER_RANGE_BOUNDS.levelRange[0],
    max: SHIP_FILTER_RANGE_BOUNDS.levelRange[1],
    disabled: !props.isStockOnly,
    presets: [
      { label: '99+', low: 99 },
      { label: '100+', low: 100 },
    ],
  },
  {
    key: 'luckRange',
    label: t('Common.運'),
    min: SHIP_FILTER_RANGE_BOUNDS.luckRange[0],
    max: SHIP_FILTER_RANGE_BOUNDS.luckRange[1],
    presets: [{ label: '50+', low: 50 }],
  },
  {
    key: 'aswRange',
    label: t('Common.対潜'),
    min: SHIP_FILTER_RANGE_BOUNDS.aswRange[0],
    max: SHIP_FILTER_RANGE_BOUNDS.aswRange[1],
  },
  {
    key: 'HPRange',
    label: t('Common.耐久'),
    min: SHIP_FILTER_RANGE_BOUNDS.HPRange[0],
    max: SHIP_FILTER_RANGE_BOUNDS.HPRange[1],
  },
  {
    key: 'fireRange',
    label: t('Common.火力'),
    min: SHIP_FILTER_RANGE_BOUNDS.fireRange[0],
    max: SHIP_FILTER_RANGE_BOUNDS.fireRange[1],
  },
  {
    key: 'torpedoRange',
    label: t('Common.雷装'),
    min: SHIP_FILTER_RANGE_BOUNDS.torpedoRange[0],
    max: SHIP_FILTER_RANGE_BOUNDS.torpedoRange[1],
  },
  {
    key: 'nightRange',
    label: t('Common.夜戦火力'),
    min: SHIP_FILTER_RANGE_BOUNDS.nightRange[0],
    max: SHIP_FILTER_RANGE_BOUNDS.nightRange[1],
  },
]);

function isModified(cfg: RangeConfig): boolean {
  const [curMin, curMax] = props.shipFilter[cfg.key];
  return curMin !== cfg.min || curMax !== cfg.max;
}

function setRange(key: ShipFilterRangeKey, next: number[]): void {
  const [low, high] = clampShipFilterRange(key, Number(next[0]), Number(next[1]));
  emit('updateFilter', (draft) => {
    draft[key] = [low, high];
  });
}

function setRangeEdge(key: ShipFilterRangeKey, edge: 0 | 1, value: number): void {
  const current = props.shipFilter[key];
  const rawLow = edge === 0 ? value : current[0];
  const rawHigh = edge === 1 ? value : current[1];
  const [low, high] = clampShipFilterRange(key, rawLow, rawHigh);
  emit('updateFilter', (draft) => {
    draft[key] = [low, high];
  });
}

function resetRange(key: ShipFilterRangeKey): void {
  const [min, max] = SHIP_FILTER_RANGE_BOUNDS[key];
  emit('updateFilter', (draft) => {
    draft[key] = [min, max];
  });
}

function applyPresetLow(cfg: RangeConfig, low: number): void {
  if (cfg.disabled) return;
  const [curMin, curMax] = props.shipFilter[cfg.key];
  if (curMin === low && curMax === cfg.max) {
    resetRange(cfg.key);
    return;
  }
  const [clampedLow, clampedHigh] = clampShipFilterRange(cfg.key, low, cfg.max);
  emit('updateFilter', (draft) => {
    draft[cfg.key] = [clampedLow, clampedHigh];
  });
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div
      v-for="cfg in rangeConfigs"
      :key="cfg.key"
      class="flex flex-col gap-1.5 rounded-lg border px-2.5 py-2 transition-colors"
      :class="[
        cfg.disabled
          ? 'border-border-subtle/70 bg-subtle/30 opacity-50'
          : isModified(cfg)
            ? 'border-accent/45 bg-accent-soft/25'
            : 'border-border-subtle bg-surface',
      ]"
    >
      <div class="flex items-center justify-between gap-1.5">
        <div class="flex min-w-0 items-center gap-1.5">
          <span
            class="truncate text-[11px]"
            :class="!cfg.disabled && isModified(cfg) ? 'font-semibold text-accent' : 'font-medium text-text-secondary'"
          >
            {{ cfg.label }}
          </span>
          <span
            v-if="cfg.disabled"
            class="truncate text-[10px] text-text-muted"
          >
            {{ t('UI.在籍艦娘反映時のみ有効') }}
          </span>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <button
            v-for="preset in cfg.presets"
            :key="preset.label"
            type="button"
            :disabled="cfg.disabled"
            class="h-5 cursor-pointer rounded border px-1.5 text-[10px] font-medium tabular-nums transition-colors disabled:cursor-not-allowed"
            :class="props.shipFilter[cfg.key][0] === preset.low && props.shipFilter[cfg.key][1] === cfg.max
              ? 'border-accent/60 bg-accent-soft text-accent'
              : 'border-border-subtle bg-elevated text-text-muted hover:text-text-primary'"
            @click="applyPresetLow(cfg, preset.low)"
          >
            {{ preset.label }}
          </button>

          <button
            v-if="!cfg.disabled && isModified(cfg)"
            type="button"
            class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
            :aria-label="t('Common.リセット')"
            :title="t('Common.リセット')"
            @click="resetRange(cfg.key)"
          >
            <IconClose class="h-3 w-3" />
          </button>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <UiNumberInput
          :model-value="props.shipFilter[cfg.key][0]"
          :min="cfg.min"
          :max="props.shipFilter[cfg.key][1]"
          :disabled="cfg.disabled"
          class="h-7 w-13 shrink-0 px-1.5 text-right text-[11px] tabular-nums"
          @update:model-value="(v) => setRangeEdge(cfg.key, 0, v)"
        />
        <UiSlider
          :model-value="props.shipFilter[cfg.key]"
          :min="cfg.min"
          :max="cfg.max"
          :disabled="cfg.disabled"
          class="min-w-0 flex-1"
          @update:model-value="(v) => setRange(cfg.key, v)"
        />
        <UiNumberInput
          :model-value="props.shipFilter[cfg.key][1]"
          :min="props.shipFilter[cfg.key][0]"
          :max="cfg.max"
          :disabled="cfg.disabled"
          class="h-7 w-13 shrink-0 px-1.5 text-right text-[11px] tabular-nums"
          @update:model-value="(v) => setRangeEdge(cfg.key, 1, v)"
        />
      </div>
    </div>
  </div>
</template>
