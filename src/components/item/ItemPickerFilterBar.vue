<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ItemPickerFilterState, ItemPickerTypeDef } from '@/composables/itemPickerFilter';
import { assetUrl } from '@/lib/utils';

interface Props {
  state: ItemPickerFilterState;
  enabledTypes: ItemPickerTypeDef[];
  isAirbaseMode: boolean;
  isBatchMode: boolean;
  hasBatchSelection: boolean;
  resultCount: number;
  isMobile: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  changeType: [typeId: number];
  toggleCheckedOnly: [];
}>();

const { t } = useI18n();

const disabledDetailFilter = computed(() =>
  Boolean(props.state.keyword.trim()) || (props.isBatchMode && props.state.isCheckedOnly),
);

function isActiveType(typeId: number): boolean {
  return props.state.type === typeId && !disabledDetailFilter.value;
}
</script>

<template>
  <div class="flex flex-col border-b border-border-subtle bg-surface">
    <!-- Filter chips row (PC) -->
    <div v-if="!props.isMobile" class="px-3 pt-2">
      <slot name="chips" />
    </div>

    <!-- Category icon bar -->
    <div class="flex items-center gap-0.5 overflow-x-auto px-2.5 py-1.5 sm:flex-wrap">
      <button
        type="button"
        class="inline-flex h-8 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border px-2 text-[11px] font-semibold transition-colors"
        :class="[
          isActiveType(-1)
            ? 'border-accent/60 bg-accent-soft text-accent'
            : 'border-transparent text-text-secondary hover:bg-subtle',
          disabledDetailFilter ? 'opacity-40' : '',
        ]"
        @click="emit('changeType', -1)"
      >
        ALL
      </button>

      <button
        v-for="cat in props.enabledTypes"
        :key="cat.id"
        type="button"
        class="inline-flex h-8 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors"
        :class="[
          isActiveType(cat.id) ? 'border-accent/60 bg-accent-soft' : 'border-transparent hover:bg-subtle',
          disabledDetailFilter ? 'opacity-40' : '',
        ]"
        :title="t(`EType.${cat.text}`)"
        @click="emit('changeType', cat.id)"
      >
        <img
          :src="assetUrl(`img/type/type${props.isAirbaseMode && cat.id === 17 ? 26 : cat.id}.png`)"
          :alt="cat.text"
          class="h-6 w-6 object-contain"
        />
      </button>

      <button
        v-if="props.hasBatchSelection"
        type="button"
        class="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-md border px-2 text-[11px] font-semibold transition-colors"
        :class="props.state.isCheckedOnly
          ? 'border-accent/60 bg-accent-soft text-accent'
          : 'border-transparent text-text-secondary hover:bg-subtle'"
        @click="emit('toggleCheckedOnly')"
      >
        {{ t('Fleet.選択済') }}
      </button>

      <span v-if="!props.isMobile" class="ml-auto shrink-0 pr-1 text-[11px] text-text-muted tabular-nums">
        {{ t('ItemList.x件', { number: props.resultCount }) }}
      </span>
    </div>
  </div>
</template>
