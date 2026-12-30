<script setup lang="ts">
import { TabsContent } from 'reka-ui';
import { cn } from '@/lib/utils';

interface Props {
  value: string;
  /** true の場合、非選択時も破棄せず非表示にして状態を保持する */
  forceMount?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  forceMount: false,
  class: '',
});
</script>

<template>
  <TabsContent
    :value="props.value"
    :force-mount="props.forceMount"
    :class="cn('focus-visible:outline-none', props.forceMount && 'data-[state=inactive]:hidden', props.class)"
  >
    <slot />
  </TabsContent>
</template>
