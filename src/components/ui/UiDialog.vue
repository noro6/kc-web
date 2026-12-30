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
  title?: string;
  description?: string;
  hideHeader?: boolean;
  alignTop?: boolean;
  /** true の場合、外側クリックと Esc では閉じない（閉じるボタンは有効） */
  persistent?: boolean;
  bodyClass?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  description: '',
  hideHeader: false,
  alignTop: false,
  persistent: false,
  bodyClass: '',
  class: '',
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  openAutoFocus: [event: Event];
}>();

function preventDismiss(event: Event): void {
  if (props.persistent) event.preventDefault();
}

function handleInteractOutside(event: Event): void {
  const originalTarget = (event as CustomEvent<{ originalEvent?: Event }>).detail?.originalEvent?.target
    ?? event.target;
  if (originalTarget instanceof Element && originalTarget.closest('[data-toast-container]')) {
    event.preventDefault();
    return;
  }
  preventDismiss(event);
}
</script>

<template>
  <DialogRoot :open="props.open" @update:open="(val) => emit('update:open', val)">
    <DialogPortal>
      <DialogOverlay class="ui-overlay fixed inset-0 z-50 bg-overlay backdrop-blur-[1px]" />
      <div
        :class="cn(
          'pointer-events-none fixed inset-0 z-50 flex justify-center p-2 sm:p-4',
          props.alignTop ? 'items-start pt-2 sm:pt-6' : 'items-center',
        )"
      >
        <DialogContent
          :class="cn(
            'ui-dialog pointer-events-auto relative w-[min(92vw,32rem)] rounded-xl border border-border-strong bg-surface text-text-primary shadow-2xl focus:outline-none',
            props.class,
          )"
          @open-auto-focus="(event) => emit('openAutoFocus', event)"
          @escape-key-down="preventDismiss"
          @interact-outside="handleInteractOutside"
        >
          <header
            v-if="!props.hideHeader"
            class="flex items-start justify-between gap-3 border-b border-border-subtle px-4 py-3"
          >
            <div class="min-w-0">
              <DialogTitle class="text-sm font-semibold text-text-primary">
                {{ props.title }}
              </DialogTitle>
              <DialogDescription v-if="props.description" class="mt-0.5 text-xs text-text-secondary">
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
          <DialogTitle v-else class="sr-only">
            {{ props.title || 'Dialog' }}
          </DialogTitle>
          <div :class="cn('max-h-[75vh] overflow-y-auto p-4', props.bodyClass)">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="flex items-center justify-end gap-2 border-t border-border-subtle px-4 py-2.5">
            <slot name="footer" />
          </footer>
        </DialogContent>
      </div>
    </DialogPortal>
  </DialogRoot>
</template>
