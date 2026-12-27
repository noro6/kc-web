<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconStar from '~icons/mdi/star';
import {
  getPickerBonusTier,
  getPickerBonusTone,
  isHighAirRaidRocketHighlight,
  type ItemPickerEntry,
  type ItemPickerViewContext,
} from '@/composables/itemPickerFilter';
import { assetUrl } from '@/lib/utils';
import { UiTooltip } from '@/components/ui';
import ItemBonusBadge from './ItemBonusBadge.vue';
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

const bonusTone = computed(() => getPickerBonusTone(props.entry, props.context.isCheckedOnly));
const bonusTier = computed(() => getPickerBonusTier(props.entry, props.context.isCheckedOnly));
const rocketHighlight = computed(() => isHighAirRaidRocketHighlight(
  props.entry,
  props.context.highlightHighAirRaidRockets,
));

const accentBarClass = computed(() => {
  const ignored = props.context.sortExcludeSynergyStatus;
  if (bonusTone.value === 'negative') return ignored ? 'bg-status-danger/40' : 'bg-status-danger';
  if (bonusTone.value === 'positive') return ignored ? 'bg-bonus/40' : 'bg-bonus';
  return 'bg-status-success';
});

const cellClass = computed(() => {
  const { entry, context } = props;
  const ignored = context.sortExcludeSynergyStatus;
  const hasBatch = entry.batchListIndexes.length > 0;
  let state: string;
  if (hasBatch) {
    state = 'border-status-success/80 bg-status-success-soft/65';
  } else if (rocketHighlight.value) {
    state = 'border-status-success/80 bg-status-success-soft/50 hover:border-status-success hover:bg-status-success-soft/80';
  } else if (bonusTone.value === 'positive') {
    state = ignored
      ? 'border-dashed border-bonus/45 bg-bonus-soft/20 hover:border-bonus/70 hover:bg-bonus-soft/40'
      : 'border-bonus/80 bg-bonus-soft/50 hover:border-bonus hover:bg-bonus-soft/80';
  } else if (bonusTone.value === 'negative') {
    state = ignored
      ? 'border-dashed border-status-danger/45 bg-status-danger-soft/20 hover:border-status-danger/70 hover:bg-status-danger-soft/40'
      : 'border-status-danger/80 bg-status-danger-soft/50 hover:border-status-danger hover:bg-status-danger-soft/80';
  } else if (props.isSelected) {
    state = 'border-accent bg-accent-soft/35';
  } else if (!entry.count) {
    state = 'border-border-subtle bg-elevated/50 opacity-85 hover:border-status-danger/50 hover:bg-status-danger-soft/50';
  } else {
    state = 'border-border-subtle bg-elevated/50 hover:border-border-strong hover:bg-subtle/80';
  }

  const extras: string[] = [];
  if (!entry.count && !hasBatch && (bonusTone.value !== 'none' || rocketHighlight.value)) {
    extras.push('opacity-80');
  }
  if (entry.disabled && !context.isCheckedOnly) {
    extras.push('ring-1 ring-inset ring-status-danger/60');
  } else if (props.isSelected && (bonusTone.value !== 'none' || hasBatch || rocketHighlight.value)) {
    extras.push('ring-1 ring-inset ring-accent/70');
  }
  return [state, ...extras];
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
      class="relative flex h-full min-w-0 cursor-pointer items-center gap-1 overflow-hidden rounded border px-1.5 text-[11px] transition-colors"
      :class="cellClass"
      @click="emit('select', $event)"
      @mouseenter="emit('preview')"
      @contextmenu.prevent="emit('menu', $event.clientX, $event.clientY)"
    >
      <span
        v-if="bonusTone !== 'none' || rocketHighlight"
        aria-hidden="true"
        class="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
        :class="accentBarClass"
      ></span>
      <img
        v-if="props.entry.item.data.iconTypeId > 0"
        :src="assetUrl(`img/type/icon${props.entry.item.data.iconTypeId}.png`)"
        alt=""
        class="h-5 w-5 shrink-0 object-contain"
      />
      <span class="min-w-0 flex-1 truncate" :class="nameClass">{{ itemName }}</span>
      <ItemSpecialTags v-if="props.entry.text.length" :texts="props.entry.text" />
      <ItemBonusBadge
        :tier="bonusTier"
        :ignored="props.context.sortExcludeSynergyStatus"
        :batch-selected="props.entry.batchListIndexes.length > 0"
      />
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
