<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronLeft from '~icons/mdi/chevron-left';
import IconClose from '~icons/mdi/close';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconHeart from '~icons/mdi/heart';
import IconHeartPlusOutline from '~icons/mdi/heart-plus-outline';
import IconMagnify from '~icons/mdi/magnify';
import IconViewComfy from '~icons/mdi/view-comfy';
import IconViewHeadline from '~icons/mdi/view-headline';
import type ShipFilter from '@/classes/fleet/shipFilter';
import {
  SHIP_PICKER_SORT_KEYS,
  type ActiveShipFilterChip,
  type ShipPickerTypeDef,
} from '@/composables/shipPickerFilter';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { UiButton, UiInput, UiSelect, UiSwitch, type SelectOption } from '@/components/ui';
import ShipFilterActiveChips from './ShipFilterActiveChips.vue';

const SORT_NONE_VALUE = '__none__';

interface Props {
  keyword: string;
  uniqueIdSearch: string;
  sortKey: string;
  multiLine: boolean;
  isStockOnly: boolean;
  forceStockOnly?: boolean;
  hasShipStock: boolean;
  isReadonlyStock: boolean;
  apiIdSearchEnabled: boolean;
  disabledDetailFilter: boolean;
  hasDetailFilter: boolean;
  filterOpen: boolean;
  activeFilterCount: number;
  activeFilterChips: ActiveShipFilterChip[];
  bookmarkedCount: number;
  totalCount: number;
  isNotJapanese: boolean;
  isMobile: boolean;
  types: ShipPickerTypeDef[];
  typeIndex: number;
  isBatchMode: boolean;
  hasBatchSelection: boolean;
  isCheckedOnly: boolean;
  shipFilter: ShipFilter;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:keyword': [value: string];
  'update:uniqueIdSearch': [value: string];
  'update:sortKey': [value: string];
  'update:multiLine': [value: boolean];
  'update:isStockOnly': [value: boolean];
  changeType: [index: number];
  toggleCheckedOnly: [];
  setAreaMode: [mode: 'all' | 'has' | 'none'];
  selectAreaTag: [area: number];
  toggleFilter: [];
  toggleFinalOnly: [];
  toggleFastOnly: [];
  toggleExSlotOpened: [];
  toggleBookmarkedOnly: [];
  openBookmarks: [];
  clearFilterChip: [chip: ActiveShipFilterChip];
  resetFilter: [];
  close: [];
}>();

const { t } = useI18n();
const masterStore = useMasterStore();

const sortOptions = computed<SelectOption[]>(() => [
  { value: SORT_NONE_VALUE, label: t('Common.リセット') },
  ...SHIP_PICKER_SORT_KEYS.map((k) => ({
    value: k.value,
    label: t(`Common.${k.text}`),
  })),
]);

const sortSelectValue = computed(() => props.sortKey || SORT_NONE_VALUE);

const isFinalOnly = computed(() => (
  !props.shipFilter.includeInitial
  && !props.shipFilter.includeIntermediate
  && props.shipFilter.includeFinal
));

const isFastOnly = computed(() => (
  props.shipFilter.includeFast && !props.shipFilter.includeSlow
));

const needsBookmarkGuide = computed(() => (
  props.bookmarkedCount === 0 && !props.shipFilter.onlyBookmarked
));

const areaMode = computed<'all' | 'has' | 'none'>(() => {
  if (props.shipFilter.hasAreaOnly) return 'has';
  if (props.shipFilter.hasNotAreaOnly) return 'none';
  return 'all';
});

function onSortChange(val: string): void {
  emit('update:sortKey', val === SORT_NONE_VALUE ? '' : val);
}
</script>

<template>
  <div class="flex shrink-0 flex-col border-b border-border-subtle">
    <!-- Top search & controls row -->
    <div class="flex items-center gap-2 px-3 py-2">
      <div class="relative min-w-0 flex-1 sm:max-w-48">
        <IconMagnify class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          :model-value="props.keyword"
          :disabled="Boolean(props.uniqueIdSearch)"
          :placeholder="t('ItemList.図鑑id 名称検索')"
          class="h-8 pl-8 pr-7 text-xs"
          @update:model-value="(val) => emit('update:keyword', val)"
        />
        <button
          v-if="props.keyword"
          type="button"
          class="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
          @click="emit('update:keyword', '')"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <div v-if="!props.isMobile && props.apiIdSearchEnabled" class="relative w-32 shrink-0">
        <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          :model-value="props.uniqueIdSearch"
          :disabled="Boolean(props.keyword)"
          type="number"
          placeholder="api_id"
          class="h-8 pl-7 text-xs tabular-nums"
          @update:model-value="(val) => emit('update:uniqueIdSearch', val)"
        />
      </div>

      <div class="ml-auto hidden items-center gap-2 sm:flex">
        <div class="w-40">
          <UiSelect
            :model-value="sortSelectValue"
            :options="sortOptions"
            :placeholder="t('Common.ソート')"
            class="h-8"
            @update:model-value="onSortChange"
          />
        </div>

        <div class="inline-flex h-8 items-center rounded-md border border-border-subtle bg-subtle p-0.5">
          <button
            type="button"
            class="inline-flex h-6 w-7 cursor-pointer items-center justify-center rounded transition-colors"
            :class="!props.multiLine ? 'bg-surface text-accent shadow-xs' : 'text-text-muted hover:text-text-primary'"
            :title="t('ItemList.一列')"
            @click="emit('update:multiLine', false)"
          >
            <IconViewHeadline class="h-4 w-4" />
          </button>
          <button
            type="button"
            class="inline-flex h-6 w-7 cursor-pointer items-center justify-center rounded transition-colors"
            :class="props.multiLine ? 'bg-surface text-accent shadow-xs' : 'text-text-muted hover:text-text-primary'"
            :title="t('ItemList.複数列')"
            @click="emit('update:multiLine', true)"
          >
            <IconViewComfy class="h-4 w-4" />
          </button>
        </div>
      </div>

      <UiButton variant="ghost" size="icon" class="shrink-0" @click="emit('close')">
        <IconClose class="h-4 w-4" />
      </UiButton>
    </div>

    <!-- Filter & quick toggle bar -->
    <div class="flex flex-wrap items-center gap-1.5 px-3 pb-1.5">
      <div v-if="props.isMobile" class="w-32">
        <UiSelect
          :model-value="sortSelectValue"
          :options="sortOptions"
          :placeholder="t('Common.ソート')"
          class="h-7 text-[11px]"
          @update:model-value="onSortChange"
        />
      </div>

      <button
        type="button"
        class="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors"
        :class="props.filterOpen || props.activeFilterCount > 0
          ? 'border-accent/60 bg-accent-soft text-accent'
          : 'border-border-subtle text-text-secondary hover:bg-subtle hover:text-text-primary'"
        :aria-expanded="props.filterOpen"
        @click="emit('toggleFilter')"
      >
        <IconFilterVariant class="h-3.5 w-3.5" />
        <span>{{ t('Common.絞り込み') }}</span>
        <span
          v-if="props.activeFilterCount > 0"
          class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground tabular-nums"
        >
          {{ props.activeFilterCount }}
        </span>
        <IconChevronLeft
          v-if="!props.isMobile"
          class="h-3.5 w-3.5 transition-transform duration-150"
          :class="props.filterOpen ? 'rotate-0' : 'rotate-180'"
        />
      </button>

      <!-- PC quick toggles: 最終改造のみ → 高速 → 補強増設開放済 → お気に入り -->
      <template v-if="!props.isMobile">
        <button
          type="button"
          :disabled="props.disabledDetailFilter"
          class="inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-40"
          :class="isFinalOnly
            ? 'border-accent/60 bg-accent-soft text-accent'
            : 'border-border-subtle text-text-secondary hover:bg-subtle hover:text-text-primary'"
          @click="emit('toggleFinalOnly')"
        >
          {{ t('UI.最終改造のみ') }}
        </button>

        <button
          type="button"
          :disabled="props.disabledDetailFilter"
          class="inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-40"
          :class="isFastOnly
            ? 'border-accent/60 bg-accent-soft text-accent'
            : 'border-border-subtle text-text-secondary hover:bg-subtle hover:text-text-primary'"
          @click="emit('toggleFastOnly')"
        >
          {{ t('Fleet.高速') }}
        </button>

        <button
          v-if="props.hasShipStock"
          type="button"
          :disabled="!props.isStockOnly || props.disabledDetailFilter"
          :title="!props.isStockOnly ? t('UI.在籍艦娘反映時のみ有効') : undefined"
          class="inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-40"
          :class="props.isStockOnly && props.shipFilter.isReleaseExSlotOnly
            ? 'border-status-success/60 bg-status-success-soft text-status-success'
            : 'border-border-subtle text-text-secondary hover:bg-subtle hover:text-text-primary'"
          @click="emit('toggleExSlotOpened')"
        >
          {{ t('UI.補強増設開放済') }}
        </button>

        <button
          v-if="needsBookmarkGuide"
          type="button"
          :title="t('UI.お気に入り未登録誘導')"
          class="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-dashed border-pink-400/60 bg-pink-500/5 px-2.5 text-[11px] font-medium whitespace-nowrap text-pink-500/90 transition-colors hover:bg-pink-500/12"
          @click="emit('openBookmarks')"
        >
          <IconHeartPlusOutline class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.お気に入り') }}</span>
        </button>
        <button
          v-else
          type="button"
          :disabled="props.disabledDetailFilter"
          class="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-40"
          :class="props.shipFilter.onlyBookmarked
            ? 'border-pink-400/60 bg-pink-500/10 text-pink-500'
            : 'border-border-subtle text-text-secondary hover:bg-subtle hover:text-text-primary'"
          @click="emit('toggleBookmarkedOnly')"
        >
          <IconHeart class="h-3 w-3" />
          <span>{{ t('Fleet.お気に入り') }}</span>
        </button>
      </template>

      <span v-if="!props.isNotJapanese && !props.isMobile" class="hidden text-[10px] text-text-muted xl:inline">
        {{ t('UI.Ctrlキー + 艦娘をクリックでwikiを展開します。') }}
      </span>

      <div v-if="props.hasShipStock" class="ml-auto shrink-0">
        <UiSwitch
          :model-value="props.isStockOnly"
          :disabled="props.isReadonlyStock || props.hasBatchSelection || props.forceStockOnly"
          :label="t('Fleet.在籍艦娘反映')"
          @update:model-value="(val) => emit('update:isStockOnly', val)"
        />
      </div>
    </div>

    <!-- Ship type tabs, count & area quick filter -->
    <div class="flex flex-wrap items-center gap-1 px-2.5 pb-1.5">
      <button
        type="button"
        :disabled="Boolean(props.keyword) || Boolean(props.uniqueIdSearch)"
        class="h-7 cursor-pointer rounded-md border px-2 text-[11px] font-bold transition-colors disabled:pointer-events-none disabled:opacity-40"
        :class="props.typeIndex === -1 && !props.disabledDetailFilter ? 'border-accent/60 bg-accent-soft text-text-primary' : 'border-transparent text-text-secondary hover:bg-subtle'"
        @click="emit('changeType', -1)"
      >
        ALL
      </button>
      <button
        v-for="(def, idx) in props.types"
        :key="def.text"
        type="button"
        :disabled="Boolean(props.keyword) || Boolean(props.uniqueIdSearch)"
        class="h-7 cursor-pointer whitespace-nowrap rounded-md border px-2 text-[11px] transition-colors disabled:pointer-events-none disabled:opacity-40"
        :class="idx === props.typeIndex && !props.disabledDetailFilter ? 'border-accent/60 bg-accent-soft text-text-primary' : 'border-transparent text-text-secondary hover:bg-subtle'"
        @click="emit('changeType', idx)"
      >
        {{ props.isNotJapanese ? t(`SType.${def.text}`) : def.text }}
      </button>
      <button
        v-if="props.isBatchMode && props.hasBatchSelection"
        type="button"
        :disabled="Boolean(props.keyword) || Boolean(props.uniqueIdSearch)"
        class="h-7 cursor-pointer rounded-md border px-2 text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40"
        :class="props.isCheckedOnly ? 'border-accent bg-accent-soft text-accent' : 'border-transparent text-accent hover:bg-subtle'"
        @click="emit('toggleCheckedOnly')"
      >
        {{ t('Fleet.選択済') }}
      </button>

      <!-- Right side: area quick segment + total count -->
      <div class="ml-auto flex flex-wrap items-center gap-1.5">
        <template v-if="props.isStockOnly && !props.isMobile">
          <div v-if="props.shipFilter.hasAreaOnly" class="flex flex-wrap items-center">
            <button
              v-for="area in masterStore.areaCount"
              :key="area"
              type="button"
              class="-ml-1 cursor-pointer transition-opacity first:ml-0"
              :class="props.shipFilter.selectedArea === area || !props.shipFilter.selectedArea ? 'opacity-100' : 'opacity-40 hover:opacity-75'"
              @click="emit('selectAreaTag', area)"
            >
              <img :src="assetUrl(`img/tags/area${area}_min.webp`)" alt="" class="h-6 w-5 object-contain" />
            </button>
          </div>
          <div class="inline-flex h-6 items-center rounded-md border border-border-subtle bg-subtle p-0.5 text-[10px]">
            <button
              type="button"
              class="h-5 cursor-pointer rounded px-1.5 transition-colors"
              :class="areaMode === 'all' ? 'bg-surface font-medium text-text-primary shadow-xs' : 'text-text-muted hover:text-text-primary'"
              @click="emit('setAreaMode', 'all')"
            >
              {{ t('ItemList.すべて') }}
            </button>
            <button
              type="button"
              class="h-5 cursor-pointer rounded px-1.5 transition-colors"
              :class="areaMode === 'has' ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-muted hover:text-text-primary'"
              @click="emit('setAreaMode', 'has')"
            >
              {{ t('UI.お札あり') }}
            </button>
            <button
              type="button"
              class="h-5 cursor-pointer rounded px-1.5 transition-colors"
              :class="areaMode === 'none' ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-muted hover:text-text-primary'"
              @click="emit('setAreaMode', 'none')"
            >
              {{ t('UI.お札なし') }}
            </button>
          </div>
        </template>

        <span class="shrink-0 pr-0.5 text-[11px] font-medium text-text-muted tabular-nums">
          {{ t('ItemList.x件', { number: props.totalCount }) }}
        </span>
      </div>
    </div>

    <!-- Active filter chips bar (fixed single-line height to prevent layout shift) -->
    <ShipFilterActiveChips
      :chips="props.activeFilterChips"
      :disabled-detail-filter="props.disabledDetailFilter"
      @clear="(chip) => emit('clearFilterChip', chip)"
      @reset-all="emit('resetFilter')"
    />
  </div>
</template>
