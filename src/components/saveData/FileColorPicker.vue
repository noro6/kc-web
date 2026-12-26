<script setup lang="ts">
import { computed } from 'vue';
import IconCheck from '~icons/mdi/check';
import IconFile from '~icons/mdi/file';
import IconFolder from '~icons/mdi/folder';
import { FILE_COLOR_PALETTE, resolveFileColor } from '@/lib/fileColors';
import { useSettingStore } from '@/stores/setting';

interface Props {
  modelValue: string;
  kind?: 'folder' | 'deck';
}

const props = withDefaults(defineProps<Props>(), {
  kind: 'deck',
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const settingStore = useSettingStore();
const mode = computed(() => settingStore.setting.themeMode);
const previewColor = computed(() => resolveFileColor(props.modelValue, mode.value, props.kind));

function checkIconClass(key: string): string {
  if (key === 'white' && mode.value === 'light') return 'text-white drop-shadow-xs';
  return 'text-black/80 drop-shadow-xs';
}
</script>

<template>
  <div class="flex items-center gap-3">
    <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-elevated">
      <IconFolder v-if="props.kind === 'folder'" class="h-7 w-7" :style="{ color: previewColor }" />
      <IconFile v-else class="h-7 w-7" :style="{ color: previewColor }" />
    </div>
    <div class="grid flex-1 grid-cols-8 gap-1.5 sm:grid-cols-12">
      <button
        v-for="item in FILE_COLOR_PALETTE"
        :key="item.key"
        type="button"
        :title="item.label"
        :aria-label="item.label"
        :aria-pressed="props.modelValue === item.key"
        class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
        :class="props.modelValue === item.key ? 'border-text-primary ring-1 ring-text-primary' : 'border-black/20 dark:border-white/25'"
        :style="{ backgroundColor: mode === 'light' ? item.light : item.dark }"
        @click="emit('update:modelValue', item.key)"
      >
        <IconCheck v-if="props.modelValue === item.key" class="h-3.5 w-3.5" :class="checkIconClass(item.key)" />
      </button>
    </div>
  </div>
</template>
