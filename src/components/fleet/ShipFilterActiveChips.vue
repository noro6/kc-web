<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import type { ActiveShipFilterChip } from '@/composables/shipPickerFilter';
import { assetUrl } from '@/lib/utils';

interface Props {
  chips: ActiveShipFilterChip[];
  disabledDetailFilter: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  clear: [chip: ActiveShipFilterChip];
  resetAll: [];
}>();

const { t } = useI18n();

function isPaused(chip: ActiveShipFilterChip): boolean {
  return props.disabledDetailFilter && chip.id !== 'area';
}

function chipClass(chip: ActiveShipFilterChip): string {
  const paused = isPaused(chip) || Boolean(chip.inactiveByType);
  if (paused) {
    return 'border-dashed border-border-strong bg-elevated text-text-muted opacity-60';
  }
  if (chip.tone === 'success') {
    return 'border-status-success/50 bg-status-success-soft text-status-success';
  }
  if (chip.tone === 'danger') {
    return 'border-status-danger/50 bg-status-danger-soft text-status-danger';
  }
  return 'border-accent/45 bg-accent-soft/80 text-accent';
}

function chipTitle(chip: ActiveShipFilterChip): string | undefined {
  if (chip.inactiveByType) return t('UI.艦種対象外');
  if (isPaused(chip)) return t('UI.検索中は詳細絞り込み一時停止');
  return undefined;
}

function formatLabel(chip: ActiveShipFilterChip): string {
  return chip.labelParams ? t(chip.labelKey, chip.labelParams) : t(chip.labelKey);
}

function formatValueKeys(chip: ActiveShipFilterChip): string {
  if (!chip.valueKeys?.length) return '';
  return chip.valueKeys.map((k) => t(k)).join('・');
}
</script>

<template>
  <div class="flex h-8 shrink-0 items-center gap-1.5 border-t border-border-subtle/70 bg-elevated/35 px-3 max-sm:h-9">
    <div class="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <span
        v-if="props.chips.length === 0"
        class="truncate text-[10px] text-text-muted max-sm:text-[11px]"
      >
        {{ t('UI.絞り込み条件なし') }}
      </span>
      <template v-else>
        <span
          v-for="chip in props.chips"
          :key="chip.id"
          :title="chipTitle(chip)"
          class="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border pl-2 pr-1 text-[10px] font-medium whitespace-nowrap transition-colors max-sm:h-7 max-sm:text-[11px]"
          :class="chipClass(chip)"
        >
          <img
            v-if="chip.areaNumber"
            :src="assetUrl(`img/tags/area${chip.areaNumber}_min.webp`)"
            alt=""
            class="-ml-0.5 h-4 w-3.5 shrink-0 object-contain"
          />
          <span>{{ formatLabel(chip) }}</span>
          <span v-if="chip.valueKeys?.length" class="opacity-85">
            {{ formatValueKeys(chip) }}
          </span>
          <span v-if="chip.suffix" class="font-semibold tabular-nums">
            {{ chip.suffix }}
          </span>
          <button
            type="button"
            class="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/15"
            :aria-label="t('Common.削除')"
            @click="emit('clear', chip)"
          >
            <IconClose class="h-3 w-3" />
          </button>
        </span>
      </template>
    </div>

    <button
      type="button"
      :disabled="props.chips.length === 0 && !props.disabledDetailFilter"
      class="inline-flex h-6 shrink-0 cursor-pointer items-center rounded-full px-2 text-[10px] font-medium text-text-muted transition-colors hover:bg-subtle hover:text-text-primary disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-text-muted max-sm:h-7 max-sm:text-[11px]"
      @click="emit('resetAll')"
    >
      {{ t('Common.リセット') }}
    </button>
  </div>
</template>
