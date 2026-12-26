<script setup lang="ts">
import { TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui';
import { cn } from '@/lib/utils';

interface Props {
  text?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  delayDuration?: number;
  disabled?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  text: '',
  side: 'top',
  delayDuration: undefined,
  disabled: false,
  class: '',
});
</script>

<template>
  <slot v-if="props.disabled" />
  <TooltipRoot v-else :delay-duration="props.delayDuration">
    <TooltipTrigger as-child>
      <slot />
    </TooltipTrigger>
    <TooltipPortal>
      <TooltipContent
        :side="props.side"
        :side-offset="6"
        :class="cn(
          'ui-tooltip origin-[var(--reka-tooltip-content-transform-origin)] z-50 max-w-xs rounded-md border border-border-strong bg-elevated px-2.5 py-1 text-[11px] font-medium text-text-primary shadow-md',
          props.class,
        )"
      >
        <slot name="content">{{ props.text }}</slot>
      </TooltipContent>
    </TooltipPortal>
  </TooltipRoot>
</template>
