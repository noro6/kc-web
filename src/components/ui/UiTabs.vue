<script setup lang="ts">
import { TabsRoot } from 'reka-ui';
import { cn } from '@/lib/utils';

interface Props {
  modelValue?: string;
  defaultValue?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  defaultValue: undefined,
  class: '',
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>

<template>
  <TabsRoot
    :model-value="props.modelValue"
    :default-value="props.defaultValue"
    :class="cn('flex flex-col gap-2', props.class)"
    @update:model-value="(val) => emit('update:modelValue', String(val))"
  >
    <slot />
  </TabsRoot>
</template>
