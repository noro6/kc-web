<script setup lang="ts">
import { cn } from '@/lib/utils';

interface Props {
  title?: string;
  compact?: boolean;
  class?: string;
  bodyClass?: string;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  compact: false,
  class: '',
  bodyClass: '',
});
</script>

<template>
  <section
    :class="cn(
      'rounded-lg border border-border-subtle bg-surface text-text-primary shadow-[0_1px_2px_0_oklch(0_0_0/0.04)]',
      props.class,
    )"
  >
    <header
      v-if="props.title || $slots.header || $slots.actions"
      :class="cn(
        'flex items-center justify-between gap-2 border-b border-border-subtle',
        props.compact ? 'px-2.5 py-1.5' : 'px-3 py-2',
      )"
    >
      <slot name="header">
        <h3 class="truncate text-xs font-semibold tracking-wide text-text-primary">
          {{ props.title }}
        </h3>
      </slot>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-1.5">
        <slot name="actions" />
      </div>
    </header>
    <div :class="cn(props.compact ? 'p-2' : 'density-pad', props.bodyClass)">
      <slot />
    </div>
  </section>
</template>
