<script setup lang="ts">
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui';
import IconClose from '~icons/mdi/close';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  title: string;
  description?: string;
  side?: 'left' | 'right';
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  description: '',
  side: 'right',
  class: '',
});

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();
</script>

<template>
  <DialogRoot :open="props.open" @update:open="(val) => emit('update:open', val)">
    <DialogPortal>
      <DialogOverlay class="ui-overlay fixed inset-0 z-50 bg-overlay backdrop-blur-[1px]" />
      <DialogContent
        :class="cn(
          'fixed top-0 bottom-0 z-50 flex w-[min(92vw,26rem)] flex-col border-border-strong bg-surface text-text-primary shadow-2xl focus:outline-none',
          props.side === 'right' ? 'right-0 border-l ui-drawer-right' : 'left-0 border-r ui-drawer-left',
          props.class,
        )"
      >
        <header class="flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <div class="min-w-0">
            <DialogTitle class="truncate text-sm font-semibold text-text-primary">
              {{ props.title }}
            </DialogTitle>
            <DialogDescription v-if="props.description" class="mt-0.5 text-[11px] text-text-secondary">
              {{ props.description }}
            </DialogDescription>
          </div>
          <DialogClose
            class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-muted transition-colors hover:bg-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
            aria-label="閉じる"
          >
            <IconClose class="h-4 w-4" />
          </DialogClose>
        </header>
        <div class="min-h-0 flex-1 overflow-y-auto p-3">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="flex shrink-0 items-center justify-end gap-2 border-t border-border-subtle px-4 py-2.5">
          <slot name="footer" />
        </footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
