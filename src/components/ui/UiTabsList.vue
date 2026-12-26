<script setup lang="ts">
import { TabsList } from 'reka-ui';
import { cn } from '@/lib/utils';

interface Props {
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  class: '',
});
</script>

<template>
  <TabsList
    :class="cn(
      'inline-flex h-8 items-center gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5 text-text-secondary',
      props.class,
    )"
  >
    <slot />
  </TabsList>
</template>
