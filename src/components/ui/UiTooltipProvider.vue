<script setup lang="ts">
import { defineComponent, watch } from 'vue';
import { TooltipProvider, injectTooltipProviderContext } from 'reka-ui';

interface Props {
  delayDuration?: number;
  skipDelayDuration?: number;
}

const props = withDefaults(defineProps<Props>(), {
  delayDuration: 220,
  skipDelayDuration: 0,
});

// Reka UI は skipDelayDuration=0 でも onOpen で isOpenDelayed=false にし、
// onClose 後の非同期タイマーまで true に戻らないため、別要素への移動直後でも
// 常にディレイを効かせるには onOpen/onClose をガードする必要がある。
// TooltipRoot の watch(open) が onClose の truthy 判定後に TOOLTIP_OPEN イベントを
// 発火して他ツールチップを閉じるため、onClose は必ず関数として維持する。
const SkipDelayGuard = defineComponent({
  name: 'SkipDelayGuard',
  props: {
    disableSkipDelay: {
      type: Boolean,
      required: true,
    },
  },
  setup(guardProps, { slots }) {
    const providerContext = injectTooltipProviderContext();
    const originalOnOpen = providerContext.onOpen;
    const originalOnClose = providerContext.onClose;

    watch(
      () => guardProps.disableSkipDelay,
      (disabled) => {
        if (disabled) {
          providerContext.isOpenDelayed.value = true;
        }
      },
      { immediate: true },
    );

    providerContext.onOpen = () => {
      if (guardProps.disableSkipDelay) {
        providerContext.isOpenDelayed.value = true;
        return;
      }
      originalOnOpen();
    };

    providerContext.onClose = () => {
      if (guardProps.disableSkipDelay) {
        providerContext.isOpenDelayed.value = true;
        return;
      }
      originalOnClose();
    };

    return () => slots.default?.();
  },
});
</script>

<template>
  <TooltipProvider
    :delay-duration="props.delayDuration"
    :skip-delay-duration="Math.max(props.skipDelayDuration, 0)"
  >
    <SkipDelayGuard :disable-skip-delay="props.skipDelayDuration <= 0">
      <slot />
    </SkipDelayGuard>
  </TooltipProvider>
</template>
