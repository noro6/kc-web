<script setup lang="ts">
import IconCheckCircleOutline from '~icons/mdi/check-circle-outline';
import IconInformationOutline from '~icons/mdi/information-outline';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconClose from '~icons/mdi/close';
import { useUiStore, type ToastVariant } from '@/stores/ui';

const ui = useUiStore();

function borderClass(variant: ToastVariant): string {
  switch (variant) {
    case 'success':
      return 'border-status-success/60 bg-surface text-text-primary';
    case 'warning':
      return 'border-status-warning/60 bg-surface text-text-primary';
    case 'error':
      return 'border-status-danger/60 bg-surface text-text-primary';
    default:
      return 'border-accent/50 bg-surface text-text-primary';
  }
}

function iconClass(variant: ToastVariant): string {
  switch (variant) {
    case 'success':
      return 'text-status-success';
    case 'warning':
      return 'text-status-warning';
    case 'error':
      return 'text-status-danger';
    default:
      return 'text-accent';
  }
}
function handleAction(id: number, onClick: () => void): void {
  onClick();
  ui.dismissNotification(id);
}
</script>

<template>
  <div
    v-if="ui.notifications.length > 0"
    data-toast-container
    class="pointer-events-none fixed right-3 bottom-3 z-[60] flex w-[min(92vw,22rem)] flex-col gap-1.5"
    aria-live="polite"
  >
    <div
      v-for="item in ui.notifications"
      :key="item.id"
      :class="[
        'pointer-events-auto flex items-start gap-2 rounded-lg border px-3 py-2 text-xs shadow-lg backdrop-blur-sm',
        borderClass(item.variant),
      ]"
    >
      <IconCheckCircleOutline v-if="item.variant === 'success'" :class="['mt-0.5 h-4 w-4 shrink-0', iconClass(item.variant)]" />
      <IconAlertOutline v-else-if="item.variant === 'warning' || item.variant === 'error'" :class="['mt-0.5 h-4 w-4 shrink-0', iconClass(item.variant)]" />
      <IconInformationOutline v-else :class="['mt-0.5 h-4 w-4 shrink-0', iconClass(item.variant)]" />
      <div class="min-w-0 flex-1 leading-relaxed">
        <span>{{ item.message }}</span>
        <button
          v-if="item.action"
          type="button"
          class="ml-2 inline-flex cursor-pointer items-center rounded border border-accent/40 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent transition-colors hover:bg-accent-soft/80"
          @click="handleAction(item.id, item.action.onClick)"
        >
          {{ item.action.label }}
        </button>
      </div>
      <button
        type="button"
        class="shrink-0 cursor-pointer rounded p-0.5 text-text-muted hover:bg-subtle hover:text-text-primary"
        aria-label="通知を閉じる"
        @click="ui.dismissNotification(item.id)"
      >
        <IconClose class="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
</template>
