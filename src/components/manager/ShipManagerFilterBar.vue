<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconEyeOffOutline from '~icons/mdi/eye-off-outline';
import IconEyeOutline from '~icons/mdi/eye-outline';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconHeart from '~icons/mdi/heart';
import IconHeartOutline from '~icons/mdi/heart-outline';
import IconMagnify from '~icons/mdi/magnify';
import IconRing from '~icons/mdi/ring';
import IconViewComfy from '~icons/mdi/view-comfy';
import IconViewHeadline from '~icons/mdi/view-headline';
import Const from '@/classes/const';
import {
  buildActiveShipManagerFilterChips,
  SHIP_MANUAL_COLUMNS,
  type ShipManagerFilterChip,
  type ShipManagerFilterState,
  type ShipManualColumnKey,
  type TriStateFilter,
} from '@/lib/shipManagerFilter';
import { assetUrl } from '@/lib/utils';
import {
  UiButton,
  UiInput,
  UiSelect,
  UiTooltip,
  type SelectOption,
} from '@/components/ui';

type StockMode = 'all' | 'owned' | 'unowned';

interface Props {
  filter: ShipManagerFilterState;
  manualKey: ShipManualColumnKey;
  modeTable: boolean;
  isAvoidSpoiler: boolean;
  maxAreas: number;
  filteredCount: number;
  allCount: number;
  hasFilter: boolean;
  isNotJapanese: boolean;
  isMobile: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filter': [value: ShipManagerFilterState];
  'update:manualKey': [value: ShipManualColumnKey];
  'update:modeTable': [value: boolean];
  'update:isAvoidSpoiler': [value: boolean];
  openDrawer: [];
  reset: [];
}>();

const { t } = useI18n();

const allTypeIndices = Const.SHIP_TYPES_ALT.map((_, idx) => idx);

const stockMode = computed<StockMode>(() => {
  if (props.filter.onlyStock) return 'owned';
  if (props.filter.onlyNoStock) return 'unowned';
  return 'all';
});

const stockOptions = computed<{ value: StockMode; label: string }[]>(() => [
  { value: 'all', label: String(t('ItemList.すべて')) },
  { value: 'owned', label: String(t('UI.在籍のみ')) },
  { value: 'unowned', label: String(t('UI.未着任のみ')) },
]);

const manualColumnOptions = computed<SelectOption[]>(() =>
  SHIP_MANUAL_COLUMNS.map((col) => ({
    value: col.value,
    label: String(t(`Common.${col.text}`)),
  })),
);

const isAllTypesSelected = computed(
  () => props.filter.selectedTypeIndices.length === Const.SHIP_TYPES_ALT.length,
);

const detailChips = computed(() =>
  buildActiveShipManagerFilterChips(props.filter, props.maxAreas),
);

function patch(partial: Partial<ShipManagerFilterState>): void {
  emit('update:filter', { ...props.filter, ...partial });
}

function setStockMode(mode: StockMode): void {
  patch({
    onlyStock: mode === 'owned',
    onlyNoStock: mode === 'unowned',
  });
}

function cycleExSlot(): void {
  const current = props.filter.exSlotFilter;
  const next: TriStateFilter = current === 'all' ? 'only' : (current === 'only' ? 'without' : 'all');
  patch({ exSlotFilter: next });
}

function selectTypeChip(idx: number, event: MouseEvent): void {
  if (idx === -1) {
    patch({ selectedTypeIndices: allTypeIndices.slice() });
    return;
  }
  if (event.ctrlKey || event.shiftKey || event.metaKey) {
    const set = new Set(props.filter.selectedTypeIndices);
    if (isAllTypesSelected.value) {
      patch({ selectedTypeIndices: [idx] });
      return;
    }
    if (set.has(idx)) set.delete(idx);
    else set.add(idx);
    patch({
      selectedTypeIndices: set.size ? Array.from(set).sort((a, b) => a - b) : allTypeIndices.slice(),
    });
    return;
  }
  if (props.filter.selectedTypeIndices.length === 1 && props.filter.selectedTypeIndices[0] === idx) {
    patch({ selectedTypeIndices: allTypeIndices.slice() });
  } else {
    patch({ selectedTypeIndices: [idx] });
  }
}

function clearChip(chip: ShipManagerFilterChip): void {
  patch(chip.clear(props.filter, props.maxAreas));
}

function chipToneClass(tone?: 'accent' | 'success' | 'danger'): string {
  if (tone === 'success') return 'border-status-success/50 bg-status-success-soft text-status-success';
  if (tone === 'danger') return 'border-status-danger/50 bg-status-danger-soft text-status-danger';
  return 'border-accent/45 bg-accent-soft/80 text-accent';
}

function quickBtnClass(active: boolean, tone?: 'pink' | 'success' | 'danger'): string {
  if (!active) {
    return 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle hover:text-text-primary';
  }
  if (tone === 'pink') return 'border-pink-500/60 bg-pink-500/12 font-medium text-pink-600 dark:text-pink-400';
  if (tone === 'success') return 'border-status-success/60 bg-status-success-soft font-medium text-status-success';
  if (tone === 'danger') return 'border-status-danger/60 bg-status-danger-soft font-medium text-status-danger';
  return 'border-accent/60 bg-accent-soft font-medium text-accent';
}
</script>

<template>
  <div class="rounded-xl border border-border-subtle bg-surface/95 shadow-xs backdrop-blur-xs">
    <!-- Row 1: Search / Stock segment / Quick toggles / Detail drawer / Right controls -->
    <div class="flex flex-wrap items-center gap-2 border-b border-border-subtle px-3 py-2">
      <!-- Inline search -->
      <div class="relative min-w-[140px] flex-1 sm:max-w-[210px] sm:flex-none">
        <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          :model-value="props.filter.searchWord"
          :placeholder="String(t('Database.名称検索'))"
          class="h-8 pr-7 pl-7 text-xs"
          @update:model-value="(val) => patch({ searchWord: String(val) })"
        />
        <button
          v-if="props.filter.searchWord"
          type="button"
          class="absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
          :aria-label="String(t('Common.リセット'))"
          @click="patch({ searchWord: '' })"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <!-- Ownership 3-way segment -->
      <div class="inline-flex h-8 shrink-0 items-center rounded-md border border-border-subtle bg-subtle p-0.5 text-[11px]">
        <button
          v-for="opt in stockOptions"
          :key="opt.value"
          type="button"
          class="h-6.5 cursor-pointer rounded px-2 whitespace-nowrap transition-colors"
          :class="stockMode === opt.value
            ? 'bg-surface font-medium text-accent shadow-xs'
            : 'text-text-secondary hover:text-text-primary'"
          @click="setStockMode(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>

      <!-- Quick toggles -->
      <div class="flex flex-wrap items-center gap-1">
        <button
          type="button"
          class="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] whitespace-nowrap transition-colors"
          :class="quickBtnClass(props.filter.onlyBookmarked, 'pink')"
          :title="String(t('Fleet.お気に入り'))"
          @click="patch({ onlyBookmarked: !props.filter.onlyBookmarked })"
        >
          <IconHeart v-if="props.filter.onlyBookmarked" class="h-3.5 w-3.5" />
          <IconHeartOutline v-else class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">{{ t('Fleet.お気に入り') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] whitespace-nowrap transition-colors"
          :class="quickBtnClass(props.filter.onlyMarriage)"
          :title="String(t('Fleet.ケッコン艦'))"
          @click="patch({ onlyMarriage: !props.filter.onlyMarriage })"
        >
          <IconRing class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">{{ t('Fleet.ケッコン艦') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] whitespace-nowrap transition-colors"
          :class="quickBtnClass(
            props.filter.exSlotFilter !== 'all',
            props.filter.exSlotFilter === 'only' ? 'success' : (props.filter.exSlotFilter === 'without' ? 'danger' : undefined),
          )"
          :title="String(t('Fleet.補強増設'))"
          :aria-label="String(t('Fleet.補強増設'))"
          @click="cycleExSlot"
        >
          <img :src="assetUrl('img/util/slot_ex.png')" alt="" class="h-4 w-4 shrink-0 object-contain" />
          <span class="hidden sm:inline">{{ t('Fleet.補強増設') }}</span>
          <span v-if="props.filter.exSlotFilter === 'only'" class="text-[9px] font-bold">OK</span>
          <span v-else-if="props.filter.exSlotFilter === 'without'" class="text-[9px] font-bold">NG</span>
        </button>

        <UiTooltip side="bottom">
          <button
            type="button"
            class="inline-flex h-8 cursor-pointer items-center justify-center rounded-md border px-2 text-[11px] transition-colors"
            :class="quickBtnClass(props.isAvoidSpoiler)"
            :aria-label="String(t('Database.ネタバレ防止'))"
            @click="emit('update:isAvoidSpoiler', !props.isAvoidSpoiler)"
          >
            <IconEyeOffOutline v-if="props.isAvoidSpoiler" class="h-4 w-4" />
            <IconEyeOutline v-else class="h-4 w-4" />
          </button>
          <template #content>{{ t('Database.ネタバレ防止') }}</template>
        </UiTooltip>

        <UiButton variant="outline" size="sm" class="h-8" @click="emit('openDrawer')">
          <IconFilterVariant class="mr-1 h-3.5 w-3.5" />
          <span>{{ t('UI.詳細絞り込み') }}</span>
          <span
            v-if="detailChips.length > 0"
            class="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground tabular-nums"
          >
            {{ detailChips.length }}
          </span>
        </UiButton>
      </div>

      <!-- Right controls -->
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <div v-if="props.modeTable && props.filteredCount > 0 && !props.isMobile" class="w-36">
          <UiSelect
            :model-value="props.manualKey"
            :options="manualColumnOptions"
            :placeholder="String(t('Database.任意表示列'))"
            class="h-8"
            @update:model-value="(val) => emit('update:manualKey', val as ShipManualColumnKey)"
          />
        </div>

        <div
          v-if="!props.isMobile"
          class="inline-flex h-8 items-center rounded-md border border-border-subtle bg-subtle p-0.5 text-xs"
        >
          <button
            type="button"
            class="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded px-2 transition-colors"
            :class="props.modeTable ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            :title="String(t('Database.一覧表示'))"
            @click="emit('update:modeTable', true)"
          >
            <IconViewHeadline class="h-4 w-4" />
            <span class="hidden lg:inline">{{ t('Database.一覧表示') }}</span>
          </button>
          <button
            type="button"
            class="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded px-2 transition-colors"
            :class="!props.modeTable ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            :title="String(t('Database.艦隊分析表示'))"
            @click="emit('update:modeTable', false)"
          >
            <IconViewComfy class="h-4 w-4" />
            <span class="hidden lg:inline">{{ t('Database.艦隊分析表示') }}</span>
          </button>
        </div>

        <span class="text-[11px] font-medium text-text-muted tabular-nums">
          {{ props.filteredCount.toLocaleString() }}{{ props.isNotJapanese ? '' : '隻' }}
          <span class="opacity-65">/ {{ props.allCount.toLocaleString() }}{{ props.isNotJapanese ? '' : '隻' }}</span>
        </span>

        <UiButton
          v-if="props.hasFilter"
          variant="ghost"
          size="xs"
          @click="emit('reset')"
        >
          {{ t('Common.リセット') }}
        </UiButton>
      </div>
    </div>

    <!-- Row 2: Ship type quick bar -->
    <div class="flex items-center gap-1 overflow-x-auto px-2.5 py-1.5 sm:flex-wrap">
      <button
        type="button"
        class="h-6.5 shrink-0 cursor-pointer rounded-md border px-2 text-[11px] font-semibold transition-colors"
        :class="isAllTypesSelected
          ? 'border-accent/60 bg-accent-soft text-accent'
          : 'border-transparent text-text-secondary hover:bg-subtle hover:text-text-primary'"
        @click="(e) => selectTypeChip(-1, e)"
      >
        ALL
      </button>

      <button
        v-for="(item, idx) in Const.SHIP_TYPES_ALT"
        :key="`stype-chip-${idx}`"
        type="button"
        class="h-6.5 shrink-0 cursor-pointer rounded-md border px-2 text-[11px] whitespace-nowrap transition-colors"
        :class="!isAllTypesSelected && props.filter.selectedTypeIndices.includes(idx)
          ? 'border-accent/60 bg-accent-soft font-medium text-accent'
          : 'border-transparent text-text-secondary hover:bg-subtle hover:text-text-primary'"
        @click="(e) => selectTypeChip(idx, e)"
      >
        {{ t(`SType.${item.text}`) }}
      </button>
    </div>

    <!-- Row 3: Active detail filter chips -->
    <div
      v-if="detailChips.length > 0"
      class="flex items-center gap-1.5 overflow-x-auto border-t border-border-subtle/70 bg-elevated/40 px-3 py-1.5"
    >
      <span
        v-for="chip in detailChips"
        :key="chip.id"
        class="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border pl-2 pr-1 text-[10px] font-medium whitespace-nowrap"
        :class="chipToneClass(chip.tone)"
      >
        <img
          v-if="chip.areaNumber"
          :src="assetUrl(`img/tags/area${chip.areaNumber}_min.webp`)"
          alt=""
          class="-ml-0.5 h-4 w-3.5 shrink-0 object-contain"
        />
        <span>{{ t(chip.labelKey) }}</span>
        <span v-if="chip.valueKey" class="font-semibold">{{ t(chip.valueKey) }}</span>
        <span v-else-if="chip.valueText" class="font-semibold tabular-nums">{{ chip.valueText }}</span>
        <button
          type="button"
          class="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/15"
          :aria-label="String(t('Common.削除'))"
          @click="clearChip(chip)"
        >
          <IconClose class="h-3 w-3" />
        </button>
      </span>
    </div>
  </div>
</template>
