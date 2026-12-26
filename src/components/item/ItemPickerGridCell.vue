<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronDoubleDown from '~icons/mdi/chevron-double-down';
import IconChevronDoubleUp from '~icons/mdi/chevron-double-up';
import IconChevronTripleUp from '~icons/mdi/chevron-triple-up';
import IconChevronUp from '~icons/mdi/chevron-up';
import IconStar from '~icons/mdi/star';
import type { ItemPickerEntry, ItemPickerViewContext } from '@/composables/itemPickerFilter';
import { assetUrl } from '@/lib/utils';
import { UiTooltip } from '@/components/ui';
import ItemSpecialTags from './ItemSpecialTags.vue';
import ItemTooltip from './ItemTooltip.vue';

interface Props {
  entry: ItemPickerEntry;
  context: ItemPickerViewContext;
  isSelected: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  select: [event: MouseEvent];
  preview: [];
  menu: [x: number, y: number];
}>();

const { t } = useI18n();

const itemName = computed(() => {
  const { name } = props.entry.item.data;
  return props.context.needTrans && name ? t(name) : name;
});

const nameClass = computed(() => {
  if (!props.entry.count || props.entry.lackRemodel) return 'text-status-danger';
  return props.entry.item.data.isSpecial ? 'text-status-success' : 'text-text-primary';
});

const cellClass = computed(() => {
  const { entry, context } = props;
  let state = 'border-border-subtle bg-elevated/50 hover:border-border-strong hover:bg-subtle/80';
  if (entry.batchListIndexes.length) state = 'border-status-success/70 bg-status-success-soft/60';
  else if (props.isSelected) state = 'border-accent bg-elevated/50';
  else if (!entry.count) {
    state = 'border-border-subtle bg-elevated/50 opacity-85 hover:border-status-danger/50 hover:bg-status-danger-soft/50';
  }
  return [state, entry.disabled && !context.isCheckedOnly ? 'ring-1 ring-inset ring-status-danger/50' : ''];
});
</script>

<template>
  <UiTooltip
    :disabled="props.context.tooltipDisabled"
    :delay-duration="props.context.tooltipDelay"
    side="bottom"
    align="start"
    follow-cursor
    class="max-w-[calc(100vw-16px)] p-2.5"
  >
    <div
      class="flex h-full min-w-0 cursor-pointer items-center gap-1 rounded border px-1.5 text-[11px] transition-colors"
      :class="cellClass"
      @click="emit('select', $event)"
      @mouseenter="emit('preview')"
      @contextmenu.prevent="emit('menu', $event.clientX, $event.clientY)"
    >
      <img
        v-if="props.entry.item.data.iconTypeId > 0"
        :src="assetUrl(`img/type/icon${props.entry.item.data.iconTypeId}.png`)"
        alt=""
        class="h-5 w-5 shrink-0 object-contain"
      />
      <span class="min-w-0 flex-1 truncate" :class="nameClass">{{ itemName }}</span>
      <ItemSpecialTags v-if="props.entry.text.length" :texts="props.entry.text" />
      <template v-if="!props.context.isCheckedOnly && props.entry.sumBonus">
        <IconChevronDoubleDown v-if="props.entry.sumBonus < 0" class="h-3.5 w-3.5 shrink-0 text-status-danger" />
        <IconChevronUp v-else-if="props.entry.sumBonus <= 2" class="h-3.5 w-3.5 shrink-0 text-status-info" />
        <IconChevronDoubleUp v-else-if="props.entry.sumBonus <= 5" class="h-3.5 w-3.5 shrink-0 text-status-info" />
        <IconChevronTripleUp v-else class="h-3.5 w-3.5 shrink-0 text-status-info" />
      </template>
      <span
        v-for="index in props.entry.batchListIndexes"
        :key="index"
        class="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-status-success px-1 text-[9px] font-bold text-white tabular-nums"
      >
        {{ props.context.isShipMode && index + 1 === props.context.batchMax ? t('ItemList.補') : index + 1 }}
      </span>
      <span
        v-if="props.context.isStockOnly && props.entry.remodel > 0"
        class="inline-flex shrink-0 items-center text-[10px] font-medium tabular-nums"
        :class="props.entry.lackRemodel ? 'text-status-danger' : 'text-remodel'"
      >
        <IconStar class="h-2.5 w-2.5" />{{ props.entry.remodel }}
      </span>
      <span
        v-if="props.context.isStockOnly && !props.context.isEnemyMode"
        class="shrink-0 text-[10px] tabular-nums"
        :class="!props.entry.count ? 'font-bold text-status-danger' : 'text-text-muted'"
      >
        ×{{ props.entry.count }}
      </span>
    </div>
    <template #content>
      <ItemTooltip :item="props.entry.item" :bonus-status="props.entry.bonus" :is-airbase="props.context.isAirbaseMode" />
    </template>
  </UiTooltip>
</template>
