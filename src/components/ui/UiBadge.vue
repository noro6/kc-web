<script setup lang="ts">
import { computed } from 'vue';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border font-medium leading-none tabular-nums',
  {
    variants: {
      variant: {
        neutral: 'border-border-subtle bg-subtle text-text-secondary',
        accent: 'border-accent/35 bg-accent-soft text-text-primary',
        success: 'border-status-success/35 bg-status-success-soft text-status-success',
        warning: 'border-status-warning/35 bg-status-warning-soft text-status-warning',
        danger: 'border-status-danger/35 bg-status-danger-soft text-status-danger',
        info: 'border-status-info/35 bg-status-info-soft text-status-info',
        'as-plus': 'border-air-as-plus/40 bg-air-as-plus/15 text-air-as-plus font-semibold',
        as: 'border-air-as/40 bg-air-as/15 text-air-as font-semibold',
        ap: 'border-air-ap/40 bg-air-ap/15 text-air-ap font-semibold',
        ad: 'border-air-ad/40 bg-air-ad/15 text-air-ad font-semibold',
        ai: 'border-air-ai/40 bg-air-ai/15 text-air-ai font-semibold',
      },
      size: {
        xs: 'px-1.5 py-0.5 text-[10px]',
        sm: 'px-2 py-0.5 text-[11px]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
      size: 'sm',
    },
  },
);

type BadgeVariants = VariantProps<typeof badgeVariants>;

interface Props {
  variant?: BadgeVariants['variant'];
  size?: BadgeVariants['size'];
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'neutral',
  size: 'sm',
  class: '',
});

const classes = computed(() => cn(badgeVariants({ variant: props.variant, size: props.size }), props.class));
</script>

<template>
  <span :class="classes">
    <slot />
  </span>
</template>
