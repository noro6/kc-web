<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import { isEventArea } from '@/composables/worldPickerLogic';
import { UiBadge, UiButton, UiSelect } from '@/components/ui';
import type { SelectOptionGroup } from '@/components/ui/UiSelect.vue';

interface Props {
  areaGroups: SelectOptionGroup[];
  selectedArea: number;
  level: number;
  disabled: boolean;
  searchDisabled: boolean;
  resultCount: number;
  hasSearched: boolean;
  resultMapLabel?: string;
  resultMapIsEvent?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  resultMapLabel: '',
  resultMapIsEvent: false,
});

const emit = defineEmits<{
  'update:selectedArea': [area: number];
  'update:level': [level: number];
  search: [];
}>();

const { t, locale } = useI18n();

const areaModel = computed({
  get: () => String(props.selectedArea),
  set: (val: string) => {
    const parsed = Number(val);
    if (Number.isFinite(parsed) && parsed > 0) {
      emit('update:selectedArea', parsed);
    }
  },
});

const isEvent = computed(() => isEventArea(props.selectedArea));

const difficultyOptions = computed(() =>
  Const.DIFFICULTY_LEVELS.map((item) => ({
    value: item.value,
    label: locale.value !== 'ja' ? t(`Difficulty.${item.text}`) : item.text,
  })),
);

function selectLevel(level: number): void {
  emit('update:level', level);
}
</script>

<template>
  <section class="rounded-xl border border-border-subtle bg-surface px-3 py-2.5 shadow-xs">
    <div class="flex flex-wrap items-center gap-2">
      <!-- Area select -->
      <div class="flex min-w-56 flex-1 items-center gap-2 sm:w-80 sm:flex-initial md:w-96">
        <UiSelect
          v-model="areaModel"
          :groups="areaGroups"
          :aria-label="t('Enemies.海域')"
          :disabled="disabled"
          class="h-8"
          content-class="max-h-80"
        />
      </div>

      <!-- Difficulty segmented control (event maps only) -->
      <div
        v-if="isEvent"
        class="inline-flex h-8 shrink-0 items-center rounded-md border border-border-subtle bg-elevated/70 p-0.5"
        role="group"
        :aria-label="t('Difficulty.難易度')"
      >
        <button
          v-for="opt in difficultyOptions"
          :key="opt.value"
          type="button"
          class="h-full cursor-pointer rounded px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
          :class="level === opt.value
            ? 'bg-accent font-semibold text-accent-foreground shadow-2xs'
            : 'text-text-secondary hover:text-text-primary'"
          @click="selectLevel(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>

      <!-- Search button -->
      <UiButton
        variant="primary"
        size="sm"
        class="h-8 shrink-0"
        :disabled="searchDisabled"
        @click="emit('search')"
      >
        <IconMagnify class="h-4 w-4" />
        <span>{{ t('Common.検索') }}</span>
      </UiButton>

      <!-- Result summary -->
      <div
        v-if="hasSearched && resultCount > 0"
        class="ml-auto flex shrink-0 items-center gap-2"
      >
        <UiBadge
          v-if="resultMapLabel"
          :variant="resultMapIsEvent ? 'warning' : 'accent'"
          size="sm"
          class="max-w-52"
        >
          <span class="truncate">{{ resultMapLabel }}</span>
        </UiBadge>
        <span class="text-xs font-medium text-text-secondary tabular-nums">
          {{ resultCount }}{{ t('Common.件') }}
        </span>
      </div>
    </div>
  </section>
</template>
