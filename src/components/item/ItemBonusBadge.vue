<script setup lang="ts">
import { computed } from 'vue';
import IconChevronDoubleDown from '~icons/mdi/chevron-double-down';
import IconChevronDoubleUp from '~icons/mdi/chevron-double-up';
import IconChevronTripleUp from '~icons/mdi/chevron-triple-up';
import IconChevronUp from '~icons/mdi/chevron-up';
import type { ItemPickerBonusTier } from '@/composables/itemPickerFilter';

interface Props {
  tier: ItemPickerBonusTier;
  ignored?: boolean;
  batchSelected?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  ignored: false,
  batchSelected: false,
});

const badgeClass = computed(() => {
  const classes: string[] = [];
  if (props.tier < 0) {
    classes.push('bg-status-danger-soft text-status-danger ring-status-danger/35');
  } else if (props.batchSelected) {
    classes.push('bg-surface/85 text-bonus ring-bonus/40');
  } else {
    classes.push('bg-bonus-soft text-bonus ring-bonus/30');
  }
  if (props.ignored) {
    classes.push('opacity-45');
  }
  return classes;
});

const badgeIcon = computed(() => {
  if (props.tier === -1) return IconChevronDoubleDown;
  if (props.tier === 1) return IconChevronUp;
  if (props.tier === 2) return IconChevronDoubleUp;
  return IconChevronTripleUp;
});
</script>

<template>
  <span
    v-if="props.tier !== 0"
    class="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm ring-1 ring-inset"
    :class="badgeClass"
  >
    <component :is="badgeIcon" class="h-3.5 w-3.5" />
  </span>
</template>
