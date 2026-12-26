<script setup lang="ts">
import { computed } from 'vue';
import IconFish from '~icons/mdi/fish';

interface Props {
  texts: string[];
  max?: number;
}

const props = withDefaults(defineProps<Props>(), {
  max: Infinity,
});

const BADGE_CLASSES: Record<string, string> = {
  A3: 'border-blue-500 text-blue-600 dark:text-blue-300',
  C2: 'border-green-500 text-green-600 dark:text-green-300',
  A2: 'border-red-500 text-red-600 dark:text-red-300',
  C3: 'border-orange-500 text-orange-600 dark:text-orange-300',
  A1: 'border-indigo-500 text-indigo-600 dark:text-indigo-300',
  B1: 'border-teal-500 text-teal-600 dark:text-teal-300',
  B2: 'border-purple-500 text-purple-600 dark:text-purple-300',
  B3: 'border-neutral-500 text-neutral-600 dark:text-neutral-300',
  B4: 'border-neutral-700 text-neutral-700 dark:text-neutral-300',
};

const isSaury = computed(() => props.texts[0] === 'Saury');
const visibleTexts = computed(() => props.texts.slice(0, props.max));

function getBadgeClass(text: string): string {
  return BADGE_CLASSES[text.toUpperCase()] ?? BADGE_CLASSES.A3;
}
</script>

<template>
  <IconFish v-if="isSaury" class="h-3.5 w-3.5 shrink-0 -rotate-45 text-sky-500 dark:text-sky-300" />
  <template v-else>
    <span
      v-for="text in visibleTexts"
      :key="text"
      class="shrink-0 rounded border bg-surface/90 px-1 text-[9px] font-bold leading-tight"
      :class="getBadgeClass(text)"
    >
      {{ text }}
    </span>
  </template>
</template>
