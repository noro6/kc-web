<script setup lang="ts">
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from 'reka-ui';
import { cn } from '@/lib/utils';

interface Props {
  modelValue: number[];
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  min: 0,
  max: 100,
  step: 1,
  disabled: false,
  class: '',
});

const emit = defineEmits<{
  'update:modelValue': [value: number[]];
}>();
</script>

<template>
  <SliderRoot
    :model-value="props.modelValue"
    :min="props.min"
    :max="props.max"
    :step="props.step"
    :disabled="props.disabled"
    :class="cn('relative flex w-full touch-none select-none items-center py-1.5', props.class)"
    @update:model-value="(val) => emit('update:modelValue', val ?? props.modelValue)"
  >
    <SliderTrack class="relative h-1.5 w-full grow overflow-hidden rounded-full bg-subtle">
      <SliderRange class="absolute h-full bg-accent" />
    </SliderTrack>
    <SliderThumb
      v-for="(_, index) in props.modelValue"
      :key="index"
      class="block h-3.5 w-3.5 cursor-pointer rounded-full border-2 border-accent bg-surface shadow-xs transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus disabled:pointer-events-none disabled:opacity-50"
    />
  </SliderRoot>
</template>
