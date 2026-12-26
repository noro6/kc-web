<script setup lang="ts">
import { SwitchRoot, SwitchThumb } from 'reka-ui';
import { cn } from '@/lib/utils';

interface Props {
  modelValue: boolean;
  disabled?: boolean;
  label?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  label: '',
  class: '',
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();
</script>

<template>
  <label
    :class="cn(
      'inline-flex items-center gap-2 text-xs text-text-secondary select-none',
      props.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
      props.class,
    )"
  >
    <SwitchRoot
      :model-value="props.modelValue"
      :disabled="props.disabled"
      class="relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border border-border-strong bg-subtle transition-colors data-[state=checked]:border-accent data-[state=checked]:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
      @update:model-value="(val) => emit('update:modelValue', val)"
    >
      <SwitchThumb
        class="pointer-events-none block h-3 w-3 translate-x-0.5 rounded-full bg-text-primary shadow-xs transition-transform data-[state=checked]:translate-x-3.5 data-[state=checked]:bg-accent-foreground"
      />
    </SwitchRoot>
    <span v-if="props.label || $slots.default">
      <slot>{{ props.label }}</slot>
    </span>
  </label>
</template>
