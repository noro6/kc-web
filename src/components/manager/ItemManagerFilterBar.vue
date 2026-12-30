<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconEyeOffOutline from '~icons/mdi/eye-off-outline';
import IconMagnify from '~icons/mdi/magnify';
import IconStar from '~icons/mdi/star';
import IconViewAgendaOutline from '~icons/mdi/view-agenda-outline';
import IconViewGridOutline from '~icons/mdi/view-grid-outline';
import Const from '@/classes/const';
import { assetUrl } from '@/lib/utils';
import {
  UiButton,
  UiInput,
  UiNumberInput,
  UiPopover,
  UiSlider,
  UiSwitch,
} from '@/components/ui';

export type ItemStockFilterMode = 'all' | 'owned' | 'unowned';
export type ItemManagerLayoutMode = 'section' | 'cards';

interface Props {
  searchWord: string;
  stockFilter: ItemStockFilterMode;
  layoutMode: ItemManagerLayoutMode;
  remodelRange: [number, number];
  selectedCategoryId: number;
  visibleAllCount: boolean;
  blacklistCount: number;
  itemCount: number;
  totalStockCount: number;
  hasActiveFilter: boolean;
  isNotJapanese: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:searchWord': [value: string];
  'update:stockFilter': [value: ItemStockFilterMode];
  'update:layoutMode': [value: ItemManagerLayoutMode];
  'update:remodelRange': [value: [number, number]];
  'update:visibleAllCount': [value: boolean];
  selectCategory: [categoryId: number];
  reset: [];
  openBlacklist: [];
}>();

const { t } = useI18n();

const isSearching = computed(() => props.searchWord.trim().length > 0);
const isUnownedMode = computed(() => props.stockFilter === 'unowned');
const isRemodelFiltered = computed(
  () => props.remodelRange[0] > 0 || props.remodelRange[1] < 10,
);

const remodelLabel = computed(() => {
  const [min, max] = props.remodelRange;
  if (!isRemodelFiltered.value) return t('Common.改修値');
  if (min === max) return `★+${min}`;
  return `★+${min}〜+${max}`;
});

const stockFilterOptions = computed<{ value: ItemStockFilterMode; label: string }[]>(() => [
  { value: 'all', label: t('ItemList.すべて') },
  { value: 'owned', label: t('UI.所持のみ') },
  { value: 'unowned', label: t('UI.未所持のみ') },
]);

const remodelPresets = computed<{ label: string; range: [number, number] }[]>(() => [
  { label: t('ItemList.すべて'), range: [0, 10] },
  { label: t('UI.改修済み'), range: [1, 10] },
  { label: '★+6〜', range: [6, 10] },
  { label: '★MAX', range: [10, 10] },
]);

function isActivePreset(range: [number, number]): boolean {
  return props.remodelRange[0] === range[0] && props.remodelRange[1] === range[1];
}

function setRemodelRange(values: number[]): void {
  if (values.length < 2) return;
  const minVal = Math.max(0, Math.min(10, Math.round(values[0])));
  const maxVal = Math.max(minVal, Math.min(10, Math.round(values[1])));
  emit('update:remodelRange', [minVal, maxVal]);
}

function setMinRemodel(value: number): void {
  const minVal = Math.max(0, Math.min(props.remodelRange[1], Math.round(value)));
  emit('update:remodelRange', [minVal, props.remodelRange[1]]);
}

function setMaxRemodel(value: number): void {
  const maxVal = Math.max(props.remodelRange[0], Math.min(10, Math.round(value)));
  emit('update:remodelRange', [props.remodelRange[0], maxVal]);
}

function clearRemodelFilter(): void {
  emit('update:remodelRange', [0, 10]);
}
</script>

<template>
  <div class="rounded-xl border border-border-subtle bg-surface/95 shadow-xs backdrop-blur-xs">
    <!-- Row 1: Search / Stock segment / Remodel pill / Right controls -->
    <div class="flex flex-wrap items-center gap-2 border-b border-border-subtle px-3 py-2">
      <!-- Search input -->
      <div class="relative min-w-[140px] flex-1 sm:max-w-[220px] sm:flex-none">
        <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          :model-value="props.searchWord"
          :placeholder="t('ItemList.図鑑id 名称検索')"
          class="h-8 pr-7 pl-7 text-xs"
          @update:model-value="(val) => emit('update:searchWord', String(val))"
        />
        <button
          v-if="props.searchWord"
          type="button"
          class="absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
          :aria-label="t('Common.リセット')"
          @click="emit('update:searchWord', '')"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <!-- Stock 3-way segment -->
      <div class="inline-flex h-8 shrink-0 items-center rounded-md border border-border-subtle bg-subtle p-0.5 text-[11px]">
        <button
          v-for="opt in stockFilterOptions"
          :key="opt.value"
          type="button"
          class="h-6.5 cursor-pointer rounded px-2 whitespace-nowrap transition-colors"
          :class="props.stockFilter === opt.value
            ? 'bg-surface font-medium text-accent shadow-xs'
            : 'text-text-secondary hover:text-text-primary'"
          @click="emit('update:stockFilter', opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>

      <!-- Remodel range pill popover -->
      <div
        class="inline-flex h-8 shrink-0 items-center rounded-full border transition-colors"
        :class="[
          isRemodelFiltered && !isUnownedMode
            ? 'border-accent/60 bg-accent-soft/80 font-medium text-accent'
            : 'border-border-subtle bg-elevated text-text-secondary',
          isUnownedMode ? 'opacity-40' : '',
        ]"
      >
        <UiPopover align="start" class="w-72 space-y-3 p-3">
          <template #trigger>
            <button
              type="button"
              :disabled="isUnownedMode"
              class="inline-flex h-full cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] whitespace-nowrap transition-colors disabled:cursor-not-allowed"
              :class="isRemodelFiltered && !isUnownedMode ? 'pr-1' : ''"
            >
              <IconStar class="h-3.5 w-3.5 shrink-0" :class="isRemodelFiltered && !isUnownedMode ? 'text-[var(--remodel-color)]' : 'text-text-muted'" />
              <span class="tabular-nums">{{ remodelLabel }}</span>
            </button>
          </template>

          <div class="space-y-3 text-xs">
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="preset in remodelPresets"
                :key="preset.label"
                type="button"
                class="h-6 cursor-pointer rounded-full border px-2.5 text-[11px] whitespace-nowrap transition-colors tabular-nums"
                :class="isActivePreset(preset.range)
                  ? 'border-accent/60 bg-accent-soft font-medium text-accent'
                  : 'border-border-subtle bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary'"
                @click="emit('update:remodelRange', [preset.range[0], preset.range[1]])"
              >
                {{ preset.label }}
              </button>
            </div>

            <div class="flex items-center gap-2">
              <label class="flex flex-1 flex-col gap-1">
                <span class="text-[11px] text-text-muted">{{ t('Database.改修下限') }}</span>
                <UiNumberInput
                  :model-value="props.remodelRange[0]"
                  :min="0"
                  :max="props.remodelRange[1]"
                  class="h-8 text-xs tabular-nums"
                  @update:model-value="setMinRemodel"
                />
              </label>
              <span class="pt-5 text-text-muted">〜</span>
              <label class="flex flex-1 flex-col gap-1">
                <span class="text-[11px] text-text-muted">{{ t('Database.改修上限') }}</span>
                <UiNumberInput
                  :model-value="props.remodelRange[1]"
                  :min="props.remodelRange[0]"
                  :max="10"
                  class="h-8 text-xs tabular-nums"
                  @update:model-value="setMaxRemodel"
                />
              </label>
            </div>

            <UiSlider
              :model-value="props.remodelRange"
              :min="0"
              :max="10"
              @update:model-value="setRemodelRange"
            />
          </div>
        </UiPopover>

        <button
          v-if="isRemodelFiltered && !isUnownedMode"
          type="button"
          class="mr-1 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-accent hover:bg-subtle"
          :aria-label="t('Common.リセット')"
          @click="clearRemodelFilter"
        >
          <IconClose class="h-3 w-3" />
        </button>
      </div>

      <!-- Right controls -->
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <UiSwitch
          v-if="props.layoutMode === 'cards'"
          :model-value="props.visibleAllCount"
          :disabled="isUnownedMode"
          :label="t('Database.総所持数表示')"
          @update:model-value="(val) => emit('update:visibleAllCount', val)"
        />

        <div class="inline-flex h-7 items-center rounded-md border border-border-subtle bg-subtle p-0.5">
          <button
            type="button"
            class="inline-flex h-5.5 w-6.5 cursor-pointer items-center justify-center rounded transition-colors"
            :class="props.layoutMode === 'section' ? 'bg-surface text-accent shadow-xs' : 'text-text-muted hover:text-text-primary'"
            :title="t('UI.セクション表示')"
            :aria-label="t('UI.セクション表示')"
            @click="emit('update:layoutMode', 'section')"
          >
            <IconViewAgendaOutline class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="inline-flex h-5.5 w-6.5 cursor-pointer items-center justify-center rounded transition-colors"
            :class="props.layoutMode === 'cards' ? 'bg-surface text-accent shadow-xs' : 'text-text-muted hover:text-text-primary'"
            :title="t('UI.カード並列表示')"
            :aria-label="t('UI.カード並列表示')"
            @click="emit('update:layoutMode', 'cards')"
          >
            <IconViewGridOutline class="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          class="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] transition-colors"
          :class="props.blacklistCount > 0
            ? 'border-accent/60 bg-accent-soft font-medium text-accent'
            : 'border-border-subtle bg-elevated text-text-secondary hover:text-text-primary'"
          :title="t('ItemList.ブラックリスト')"
          :aria-label="t('ItemList.ブラックリスト')"
          @click="emit('openBlacklist')"
        >
          <IconEyeOffOutline class="h-3.5 w-3.5" />
          <span class="tabular-nums">{{ props.blacklistCount }}</span>
        </button>

        <UiButton
          v-if="props.hasActiveFilter"
          variant="ghost"
          size="xs"
          @click="emit('reset')"
        >
          {{ t('Common.リセット') }}
        </UiButton>
      </div>
    </div>

    <!-- Row 2: Equipment category icon bar + summary -->
    <div class="flex items-center gap-0.5 overflow-x-auto px-2.5 py-1.5 sm:flex-wrap">
      <button
        type="button"
        class="inline-flex h-8 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border px-2 text-[11px] font-semibold transition-colors"
        :class="[
          props.selectedCategoryId === -1 && !isSearching
            ? 'border-accent/60 bg-accent-soft text-accent'
            : 'border-transparent text-text-secondary hover:bg-subtle',
          isSearching ? 'opacity-40' : '',
        ]"
        @click="emit('selectCategory', -1)"
      >
        ALL
      </button>

      <button
        v-for="cat in Const.ITEM_TYPES_ALT"
        :key="`cat-${cat.id}`"
        type="button"
        class="inline-flex h-8 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors"
        :class="[
          props.selectedCategoryId === cat.id && !isSearching
            ? 'border-accent/60 bg-accent-soft'
            : 'border-transparent hover:bg-subtle',
          isSearching ? 'opacity-40' : '',
        ]"
        :title="t(`EType.${cat.text}`)"
        :aria-label="t(`EType.${cat.text}`)"
        @click="emit('selectCategory', cat.id)"
      >
        <img
          :src="assetUrl(`img/type/type${cat.id}.png`)"
          :alt="cat.text"
          class="h-6 w-6 object-contain"
        />
      </button>

      <div class="ml-auto flex shrink-0 items-center gap-2 pl-2 text-[11px] text-text-muted tabular-nums">
        <span>{{ t('ItemList.x件', { number: props.itemCount }) }}</span>
        <span v-if="!isUnownedMode" class="border-l border-border-subtle pl-2">
          {{ t('UI.所持計x個', { count: props.totalStockCount }) }}
        </span>
      </div>
    </div>
  </div>
</template>
