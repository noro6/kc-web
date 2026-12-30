<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui';
import IconChevronLeft from '~icons/mdi/chevron-left';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconClose from '~icons/mdi/close';
import IconMagnifyMinusOutline from '~icons/mdi/magnify-minus-outline';
import IconMagnifyPlusOutline from '~icons/mdi/magnify-plus-outline';
import { cn } from '@/lib/utils';

export interface LightboxImage {
  src: string;
  alt?: string;
  caption?: string;
}

interface Props {
  open: boolean;
  images: LightboxImage[];
  initialIndex?: number;
}

const props = withDefaults(defineProps<Props>(), {
  initialIndex: 0,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t } = useI18n();

const currentIndex = ref(0);
const zoomed = ref(false);

const hasMultiple = computed(() => props.images.length > 1);
const currentImage = computed<LightboxImage | null>(() => {
  if (!props.images.length) return null;
  const clamped = Math.min(Math.max(currentIndex.value, 0), props.images.length - 1);
  return props.images[clamped] ?? null;
});

function clampIndex(idx: number): number {
  if (!props.images.length) return 0;
  return Math.min(Math.max(idx, 0), props.images.length - 1);
}

function goPrev(): void {
  if (!hasMultiple.value) return;
  currentIndex.value = (currentIndex.value - 1 + props.images.length) % props.images.length;
  zoomed.value = false;
}

function goNext(): void {
  if (!hasMultiple.value) return;
  currentIndex.value = (currentIndex.value + 1) % props.images.length;
  zoomed.value = false;
}

function selectIndex(idx: number): void {
  currentIndex.value = clampIndex(idx);
  zoomed.value = false;
}

function toggleZoom(): void {
  zoomed.value = !zoomed.value;
}

function onKeydown(event: KeyboardEvent): void {
  if (!hasMultiple.value) return;
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    goPrev();
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    goNext();
  }
}

function attachKeyListener(): void {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeydown);
  }
}

function detachKeyListener(): void {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeydown);
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      currentIndex.value = clampIndex(props.initialIndex);
      zoomed.value = false;
      attachKeyListener();
    } else {
      detachKeyListener();
    }
  },
  { immediate: true },
);

watch(
  () => props.initialIndex,
  (nextIdx) => {
    if (props.open) {
      currentIndex.value = clampIndex(nextIdx);
      zoomed.value = false;
    }
  },
);

onBeforeUnmount(() => {
  detachKeyListener();
});
</script>

<template>
  <DialogRoot :open="props.open" @update:open="(val) => emit('update:open', val)">
    <DialogPortal>
      <DialogOverlay class="ui-overlay fixed inset-0 z-50 bg-overlay backdrop-blur-[2px]" />
      <div class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
        <DialogContent
          class="ui-dialog pointer-events-auto relative flex max-h-[94vh] w-[min(96vw,1200px)] flex-col overflow-hidden rounded-xl border border-border-strong bg-surface text-text-primary shadow-2xl focus:outline-none"
        >
          <DialogTitle class="sr-only">
            {{ currentImage?.alt || t('Database.クリックで拡大') }}
          </DialogTitle>
          <DialogDescription v-if="currentImage?.caption" class="sr-only">
            {{ currentImage.caption }}
          </DialogDescription>

          <!-- Top toolbar -->
          <div class="flex items-center justify-between gap-2 border-b border-border-subtle bg-elevated px-3 py-2">
            <div class="flex items-center gap-2 text-xs text-text-secondary">
              <span v-if="hasMultiple" class="font-medium tabular-nums">
                {{ currentIndex + 1 }} / {{ props.images.length }}
              </span>
              <span v-if="currentImage?.alt" class="truncate text-text-muted">
                {{ currentImage.alt }}
              </span>
            </div>

            <div class="flex items-center gap-1">
              <button
                type="button"
                class="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
                :aria-label="zoomed ? t('Database.縮小') : t('Database.拡大')"
                @click="toggleZoom"
              >
                <IconMagnifyMinusOutline v-if="zoomed" class="h-4 w-4" />
                <IconMagnifyPlusOutline v-else class="h-4 w-4" />
                <span class="hidden sm:inline">
                  {{ zoomed ? t('Database.縮小') : t('Database.拡大') }}
                </span>
              </button>
              <DialogClose
                class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-text-muted transition-colors hover:bg-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
                aria-label="閉じる"
              >
                <IconClose class="h-4 w-4" />
              </DialogClose>
            </div>
          </div>

          <!-- Image stage -->
          <div
            :class="cn(
              'relative flex min-h-[240px] flex-1 bg-app/70',
              zoomed ? 'items-start justify-start overflow-auto p-3' : 'items-center justify-center overflow-hidden p-2 sm:p-4',
            )"
          >
            <img
              v-if="currentImage"
              :src="currentImage.src"
              :alt="currentImage.alt || ''"
              draggable="false"
              :class="cn(
                'select-none rounded border border-border-subtle bg-surface transition-transform duration-150',
                zoomed
                  ? 'w-auto max-w-none min-w-[min(1100px,140vw)] cursor-zoom-out'
                  : 'max-h-[76vh] max-w-full cursor-zoom-in object-contain',
              )"
              @click="toggleZoom"
            />

            <template v-if="hasMultiple">
              <button
                type="button"
                class="absolute left-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-surface/90 text-text-primary shadow-md transition-colors hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
                :aria-label="t('Database.前の画像')"
                @click.stop="goPrev"
              >
                <IconChevronLeft class="h-5 w-5" />
              </button>
              <button
                type="button"
                class="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-surface/90 text-text-primary shadow-md transition-colors hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
                :aria-label="t('Database.次の画像')"
                @click.stop="goNext"
              >
                <IconChevronRight class="h-5 w-5" />
              </button>
            </template>
          </div>

          <!-- Caption & dots footer -->
          <div
            v-if="currentImage?.caption || hasMultiple"
            class="flex flex-col items-center gap-2 border-t border-border-subtle bg-elevated px-4 py-2.5 text-center"
          >
            <p v-if="currentImage?.caption" class="text-xs leading-relaxed text-text-secondary">
              {{ currentImage.caption }}
            </p>
            <div v-if="hasMultiple" class="flex items-center gap-1.5">
              <button
                v-for="(img, idx) in props.images"
                :key="`${img.src}-${idx}`"
                type="button"
                :aria-label="`${idx + 1} / ${props.images.length}`"
                :class="cn(
                  'h-2 cursor-pointer rounded-full transition-all',
                  idx === currentIndex ? 'w-5 bg-accent' : 'w-2 bg-border-strong hover:bg-text-muted',
                )"
                @click="selectIndex(idx)"
              ></button>
            </div>
          </div>
        </DialogContent>
      </div>
    </DialogPortal>
  </DialogRoot>
</template>
