<script setup lang="ts">
import { AccordionContent, AccordionHeader, AccordionItem, AccordionRoot, AccordionTrigger } from 'reka-ui';
import IconChevronDown from '~icons/mdi/chevron-down';
import { cn } from '@/lib/utils';

export interface AccordionEntry {
  value: string;
  title: string;
  meta?: string;
}

interface Props {
  items: AccordionEntry[];
  type?: 'single' | 'multiple';
  defaultValue?: string | string[];
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'multiple',
  defaultValue: undefined,
  class: '',
});
</script>

<template>
  <AccordionRoot
    :type="props.type"
    :collapsible="props.type === 'single' ? true : undefined"
    :default-value="props.defaultValue"
    :class="cn('flex flex-col gap-1', props.class)"
  >
    <AccordionItem
      v-for="item in props.items"
      :key="item.value"
      :value="item.value"
      class="overflow-hidden rounded-md border border-border-subtle bg-surface"
    >
      <AccordionHeader class="m-0">
        <AccordionTrigger
          class="group flex w-full cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-text-primary transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring-focus"
        >
          <span class="flex min-w-0 items-center gap-2 truncate">
            <slot :name="`title-${item.value}`" :item="item">
              <slot name="title" :item="item">{{ item.title }}</slot>
            </slot>
          </span>
          <span class="flex shrink-0 items-center gap-1">
            <span v-if="item.meta" class="text-[10px] text-text-muted tabular-nums">{{ item.meta }}</span>
            <IconChevronDown class="h-3.5 w-3.5 text-text-muted transition-transform duration-150 group-data-[state=open]:rotate-180" />
          </span>
        </AccordionTrigger>
      </AccordionHeader>
      <AccordionContent class="border-t border-border-subtle px-2 py-1.5 text-xs text-text-secondary">
        <slot :name="`item-${item.value}`" :item="item" />
      </AccordionContent>
    </AccordionItem>
  </AccordionRoot>
</template>
