<script setup lang="ts">
import { ref, watch } from 'vue';
import { parseIntegerInput } from '@/lib/numberInput';
import UiInput from './UiInput.vue';

interface Props {
  modelValue: number;
  min?: number;
  max?: number;
  /** min / max をスピナーの範囲だけに使い、手入力の値は補正しない */
  soft?: boolean;
  disabled?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  min: undefined,
  max: undefined,
  soft: false,
  disabled: false,
  class: '',
});

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

// 入力中の文字列は書き換えない。補正後の値は親へだけ伝え、表示はフォーカスが外れたときに揃える
const text = ref(String(props.modelValue));
const editing = ref(false);

watch(
  () => props.modelValue,
  (value) => {
    if (!editing.value) text.value = String(value);
  },
);

function onInput(raw: string): void {
  editing.value = true;
  text.value = raw;
  const value = parseIntegerInput(raw, props);
  if (value !== null && value !== props.modelValue) emit('update:modelValue', value);
}

function onBlur(): void {
  editing.value = false;
  text.value = String(props.modelValue);
}
</script>

<template>
  <UiInput
    :model-value="text"
    type="number"
    :min="props.min"
    :max="props.max"
    :disabled="props.disabled"
    :class="props.class"
    @update:model-value="onInput"
    @blur="onBlur"
  />
</template>
