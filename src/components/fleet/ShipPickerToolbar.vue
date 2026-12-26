<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconMagnify from '~icons/mdi/magnify';
import IconViewComfy from '~icons/mdi/view-comfy';
import IconViewHeadline from '~icons/mdi/view-headline';
import type ShipFilter from '@/classes/fleet/shipFilter';
import {
  SHIP_PICKER_SORT_KEYS,
  type ShipPickerTypeDef,
} from '@/composables/shipPickerFilter';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { UiButton, UiInput, UiSelect, UiSwitch, type SelectOption } from '@/components/ui';

const SORT_NONE_VALUE = '__none__';

interface Props {
  keyword: string;
  uniqueIdSearch: string;
  sortKey: string;
  multiLine: boolean;
  isStockOnly: boolean;
  hasShipStock: boolean;
  isReadonlyStock: boolean;
  apiIdSearchEnabled: boolean;
  disabledDetailFilter: boolean;
  hasDetailFilter: boolean;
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
  toggleAreaFilter: [];
  selectAreaTag: [area: number];
  openFilter: [];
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

    <!-- Filter & stock bar -->
    <div class="flex flex-wrap items-center gap-2 px-3 pb-1.5">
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
        :disabled="props.disabledDetailFilter"
        class="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors disabled:cursor-default disabled:opacity-40"
        :class="props.hasDetailFilter ? 'border-accent/60 bg-accent-soft text-accent' : 'border-border-subtle text-text-secondary hover:bg-subtle'"
        @click="emit('openFilter')"
      >
        <IconFilterVariant class="h-3.5 w-3.5" />
        <span>{{ t('Common.絞り込み') }}</span>
      </button>

      <button
        v-if="!props.isMobile"
        type="button"
        :disabled="props.disabledDetailFilter"
        class="h-7 cursor-pointer px-2 text-[11px] text-text-muted hover:text-text-primary disabled:cursor-default disabled:opacity-35"
        @click="emit('resetFilter')"
      >
        {{ t('Common.リセット') }}
      </button>

      <span v-if="!props.isNotJapanese && !props.isMobile" class="hidden text-[10px] text-text-muted md:inline">
        {{ t('UI.Ctrlキー + 艦娘をクリックでwikiを展開します。') }}
      </span>

      <div v-if="props.hasShipStock" class="ml-auto">
        <UiSwitch
          :model-value="props.isStockOnly"
          :disabled="props.isReadonlyStock || props.hasBatchSelection"
          :label="t('Fleet.在籍艦娘反映')"
          @update:model-value="(val) => emit('update:isStockOnly', val)"
        />
      </div>
    </div>

    <!-- Ship type tabs & area quick filter -->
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

      <!-- Area quick toggle & tag selector -->
      <div v-if="props.isStockOnly && !props.isMobile" class="ml-auto flex items-center gap-1">
        <div v-if="props.shipFilter.hasAreaOnly" class="flex flex-wrap items-center">
          <button
            v-for="area in masterStore.areaCount"
            :key="area"
            type="button"
            class="-ml-1 cursor-pointer transition-opacity first:ml-0"
            :class="props.shipFilter.selectedArea === area || !props.shipFilter.selectedArea ? 'opacity-100' : 'opacity-40 hover:opacity-75'"
            @click="emit('selectAreaTag', area)"
          >
            <img :src="assetUrl(`img/tags/area${area}_min.webp`)" alt="" class="h-7 w-6 object-contain" />
          </button>
        </div>
        <button type="button" class="cursor-pointer" @click="emit('toggleAreaFilter')">
          <img
            :src="assetUrl(`img/util/filtered${props.shipFilter.hasAreaOnly ? 1 : (props.shipFilter.hasNotAreaOnly ? 2 : 0)}.png`)"
            alt=""
            class="h-7 w-12 object-contain"
          />
        </button>
      </div>
    </div>
  </div>
</template>
