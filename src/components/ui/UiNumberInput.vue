<script setup lang="ts">
import { ref, watch } from 'vue';
import { parseNumberInput } from '@/lib/numberInput';
import UiInput from './UiInput.vue';

interface Props {
  modelValue: number;
  min?: number;
  max?: number;
  step?: number | string;
  /** false のとき小数入力を許可する（デフォルト true） */
  integer?: boolean;
  /** min / max をスピナーの範囲だけに使い、手入力の値は補正しない */
  soft?: boolean;
  disabled?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  min: undefined,
  max: undefined,
  step: undefined,
  integer: undefined,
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

function resolveIntegerFlag(): boolean {
  if (props.integer !== undefined) return props.integer;
  if (props.step === undefined) return true;
  if (props.step === 'any') return false;
  const numericStep = Number(props.step);
  return !Number.isFinite(numericStep) || Number.isInteger(numericStep);
}

function onInput(raw: string): void {
  editing.value = true;
  text.value = raw;
  const value = parseNumberInput(raw, {
    min: props.min,
    max: props.max,
    soft: props.soft,
    integer: resolveIntegerFlag(),
  });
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
    :step="props.step"
    :disabled="props.disabled"
    :class="props.class"
    @update:model-value="onInput"
    @blur="onBlur"
  />
</template>
