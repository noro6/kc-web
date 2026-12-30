<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronUp from '~icons/mdi/chevron-up';
import { UiTooltip } from '@/components/ui';
import { cn } from '@/lib/utils';

interface Props {
  threshold?: number;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  threshold: 240,
  class: '',
});

const { t } = useI18n();
const visible = ref(false);

function updateVisibility(): void {
  if (typeof window === 'undefined') return;
  const next = window.scrollY >= props.threshold;
  if (visible.value !== next) {
    visible.value = next;
  }
}

function scrollToTop(): void {
  if (typeof window === 'undefined') return;
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  window.scrollTo({
    top: 0,
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
  });
}

onMounted(() => {
  updateVisibility();
  window.addEventListener('scroll', updateVisibility, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateVisibility);
});
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-2 scale-90 opacity-0"
    enter-to-class="translate-y-0 scale-100 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="translate-y-0 scale-100 opacity-100"
    leave-to-class="translate-y-2 scale-90 opacity-0"
  >
    <div
      v-if="visible"
      :class="cn('fixed right-4 bottom-4 z-30 sm:right-6 sm:bottom-6', props.class)"
    >
      <UiTooltip :text="t('UI.先頭へ戻る')" side="left">
        <button
          type="button"
          :aria-label="t('UI.先頭へ戻る')"
          class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-elevated/95 text-text-primary shadow-lg backdrop-blur-sm transition-colors hover:border-accent/60 hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app active:scale-95"
          @click="scrollToTop"
        >
          <IconChevronUp class="h-5 w-5" />
        </button>
      </UiTooltip>
    </div>
  </Transition>
</template>
