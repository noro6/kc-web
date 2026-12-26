<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { cn } from '@/lib/utils';

interface Props {
  open?: boolean;
  align?: 'start' | 'center' | 'end';
  side?: 'top' | 'right' | 'bottom' | 'left';
  sideOffset?: number;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  open: undefined,
  align: 'end',
  side: 'bottom',
  sideOffset: 6,
  class: '',
});

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();
</script>

<template>
  <PopoverRoot :open="props.open" @update:open="(val) => emit('update:open', val)">
    <PopoverTrigger as-child>
      <slot name="trigger" />
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        :align="props.align"
        :side="props.side"
        :side-offset="props.sideOffset"
        :avoid-collisions="true"
        fallback-axis-side-direction="end"
        :collision-padding="8"
        sticky="always"
        :class="cn(
          'ui-popover origin-[var(--reka-popover-content-transform-origin)] z-50 max-h-[calc(100vh-16px)] max-w-[calc(100vw-16px)] overflow-y-auto rounded-lg border border-border-strong bg-elevated p-3 text-text-primary shadow-xl focus:outline-none',
          props.class,
        )"
      >
        <slot />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
