<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  TooltipContent,
  TooltipPortal,
  TooltipRoot,
  TooltipTrigger,
  type TooltipTriggerProps,
} from 'reka-ui';
import { cn } from '@/lib/utils';

// モジュール共有の最新ポインター座標（capture フェーズで Reka UI の handler より先に更新）
const globalPointer = {
  x: 0,
  y: 0,
  hasValue: false,
  lastPointerAt: 0,
};

let pointerListenerInstalled = false;
function ensureGlobalPointerListener(): void {
  if (pointerListenerInstalled || typeof window === 'undefined') return;
  pointerListenerInstalled = true;
  window.addEventListener(
    'pointermove',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      globalPointer.x = e.clientX;
      globalPointer.y = e.clientY;
      globalPointer.hasValue = true;
      globalPointer.lastPointerAt = Date.now();
    },
    { capture: true, passive: true },
  );
}

ensureGlobalPointerListener();

interface Props {
  text?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  followCursor?: boolean;
  reference?: TooltipTriggerProps['reference'] | null;
  disableHoverableContent?: boolean;
  delayDuration?: number;
  disabled?: boolean;
  /** true の場合、タッチ操作ではタップで開閉する */
  openOnTap?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  text: '',
  side: 'top',
  align: 'center',
  sideOffset: undefined,
  followCursor: false,
  reference: undefined,
  disableHoverableContent: undefined,
  delayDuration: undefined,
  disabled: false,
  openOnTap: false,
  class: '',
});

const isOpen = ref(false);
let frozenPoint: { x: number; y: number } | null = null;
let focusTargetRect: DOMRect | null = null;

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) {
      isOpen.value = false;
      frozenPoint = null;
      focusTargetRect = null;
    }
  },
);

function pointToRect(x: number, y: number): DOMRect {
  return {
    x,
    y,
    top: y,
    left: x,
    right: x,
    bottom: y,
    width: 0,
    height: 0,
    toJSON: () => ({}),
  } as DOMRect;
}

// followCursor 時はオブジェクト参照を常に固定し、PopperAnchor の currentElement フォールバックによる一瞬の位置飛びを防ぐ
const virtualReference: NonNullable<TooltipTriggerProps['reference']> = {
  getBoundingClientRect: () => {
    if (focusTargetRect) return focusTargetRect;
    if (frozenPoint) return pointToRect(frozenPoint.x, frozenPoint.y);
    if (globalPointer.hasValue) return pointToRect(globalPointer.x, globalPointer.y);
    return pointToRect(0, 0);
  },
};

const triggerReference = computed<TooltipTriggerProps['reference']>(() =>
  props.reference ?? (props.followCursor ? virtualReference : undefined),
);

const effectiveSideOffset = computed(() =>
  props.sideOffset ?? (props.followCursor && !props.reference ? 12 : 6),
);

function handlePointerMove(e: PointerEvent): void {
  if (props.disabled) return;
  if (!props.followCursor || e.pointerType === 'touch') return;
  focusTargetRect = null;
  globalPointer.x = e.clientX;
  globalPointer.y = e.clientY;
  globalPointer.hasValue = true;
  globalPointer.lastPointerAt = Date.now();
}

function handleFocus(e: FocusEvent): void {
  if (props.disabled) return;
  if (!props.followCursor) return;
  const recentPointer = Date.now() - globalPointer.lastPointerAt < 100;
  if (!recentPointer && e.currentTarget instanceof Element) {
    focusTargetRect = e.currentTarget.getBoundingClientRect();
  } else {
    focusTargetRect = null;
  }
}

function handleOpenChange(open: boolean): void {
  if (props.disabled && open) {
    isOpen.value = false;
    return;
  }
  if (!props.followCursor) return;
  if (open) {
    if (!focusTargetRect && globalPointer.hasValue) {
      frozenPoint = { x: globalPointer.x, y: globalPointer.y };
    }
  } else {
    frozenPoint = null;
    focusTargetRect = null;
  }
}
const tapMode = ref(false);

function handlePointerDown(e: PointerEvent): void {
  if (!props.openOnTap) return;
  tapMode.value = e.pointerType === 'touch';
}

function handleTapClick(): void {
  if (!props.openOnTap || !tapMode.value || props.disabled) return;
  isOpen.value = !isOpen.value;
}
</script>

<template>
  <TooltipRoot
    v-model:open="isOpen"
    :disabled="props.disabled"
    :disable-closing-trigger="tapMode || undefined"
    :disable-hoverable-content="props.disableHoverableContent"
    :delay-duration="props.delayDuration"
    @update:open="handleOpenChange"
  >
    <TooltipTrigger
      as-child
      :reference="triggerReference"
      @pointerenter="handlePointerMove"
      @pointermove="handlePointerMove"
      @focus="handleFocus"
      @pointerdown="handlePointerDown"
      @click="handleTapClick"
    >
      <slot />
    </TooltipTrigger>
    <TooltipPortal v-if="!props.disabled">
      <TooltipContent
        :side="props.side"
        :align="props.align"
        :side-offset="effectiveSideOffset"
        :avoid-collisions="true"
        fallback-axis-side-direction="end"
        :collision-padding="8"
        sticky="always"
        :class="cn(
          'ui-tooltip origin-[var(--reka-tooltip-content-transform-origin)] z-50 max-h-[calc(100vh-16px)] max-w-[calc(100vw-16px)] overflow-y-auto rounded-md border border-border-strong bg-elevated px-2.5 py-1 text-[11px] font-medium text-text-primary shadow-xl',
          props.disableHoverableContent && 'pointer-events-none',
          props.class,
        )"
      >
        <slot name="content">{{ props.text }}</slot>
      </TooltipContent>
    </TooltipPortal>
  </TooltipRoot>
</template>
