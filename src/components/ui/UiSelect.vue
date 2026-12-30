<script setup lang="ts">
import { computed } from 'vue';
import {
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectPortal,
  SelectRoot,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from 'reka-ui';
import IconCheck from '~icons/mdi/check';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconClose from '~icons/mdi/close';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

export interface SelectOptionGroup {
  label: string;
  options: SelectOption[];
}

interface Props {
  modelValue: string;
  options?: SelectOption[];
  groups?: SelectOptionGroup[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  clearable?: boolean;
  clearAriaLabel?: string;
  class?: string;
  contentClass?: string;
}

const props = withDefaults(defineProps<Props>(), {
  options: () => [],
  groups: undefined,
  placeholder: '選択してください',
  ariaLabel: undefined,
  disabled: false,
  clearable: false,
  clearAriaLabel: 'クリア',
  class: '',
  contentClass: '',
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const showClear = computed(() => props.clearable && !props.disabled && props.modelValue !== '');
</script>

<template>
  <SelectRoot
    :model-value="props.modelValue || undefined"
    :disabled="props.disabled"
    @update:model-value="(val) => emit('update:modelValue', val == null ? '' : String(val))"
  >
    <div :class="props.clearable ? 'relative w-full' : 'contents'">
      <SelectTrigger
        :aria-label="props.ariaLabel"
        :class="cn(
          'inline-flex h-7 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border-subtle bg-elevated px-2.5 text-xs text-text-primary transition-colors hover:border-border-strong focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus disabled:cursor-not-allowed disabled:opacity-50',
          props.class,
        )"
      >
        <SelectValue
          :placeholder="props.placeholder"
          :class="cn('truncate data-[placeholder]:text-text-muted', showClear && 'pr-5')"
        />
        <IconChevronDown class="h-3.5 w-3.5 shrink-0 text-text-muted" />
      </SelectTrigger>
      <button
        v-if="showClear"
        type="button"
        :aria-label="props.clearAriaLabel"
        :title="props.clearAriaLabel"
        class="absolute top-1/2 right-6 inline-flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
        @pointerdown.stop
        @click.stop="emit('update:modelValue', '')"
      >
        <IconClose class="h-3.5 w-3.5" />
      </button>
    </div>
    <SelectPortal>
      <SelectContent
        position="popper"
        :side-offset="4"
        class="ui-popover origin-[var(--reka-select-content-transform-origin)] z-50 min-w-[var(--reka-select-trigger-width)] overflow-hidden rounded-lg border border-border-strong bg-elevated p-1 text-text-primary shadow-xl"
      >
        <SelectViewport :class="cn('max-h-64 overflow-y-auto', props.contentClass)">
          <template v-if="props.groups && props.groups.length > 0">
            <template v-for="(group, gIdx) in props.groups" :key="group.label">
              <SelectSeparator v-if="gIdx > 0" class="my-1 h-px bg-border-subtle" />
              <SelectGroup>
                <SelectLabel class="px-2 py-1 text-[10px] font-semibold text-text-muted">
                  {{ group.label }}
                </SelectLabel>
                <SelectItem
                  v-for="opt in group.options"
                  :key="opt.value"
                  :value="opt.value"
                  class="relative flex cursor-pointer items-center justify-between gap-3 rounded px-2 py-1.5 text-xs text-text-primary outline-none select-none data-[highlighted]:bg-subtle data-[state=checked]:bg-accent-soft data-[state=checked]:font-medium"
                >
                  <div class="min-w-0">
                    <SelectItemText class="block truncate">{{ opt.label }}</SelectItemText>
                    <span v-if="opt.hint" class="block truncate text-[10px] text-text-muted">{{ opt.hint }}</span>
                  </div>
                  <SelectItemIndicator class="shrink-0 text-accent">
                    <IconCheck class="h-3.5 w-3.5" />
                  </SelectItemIndicator>
                </SelectItem>
              </SelectGroup>
            </template>
          </template>
          <template v-else>
            <SelectItem
              v-for="opt in props.options"
              :key="opt.value"
              :value="opt.value"
              class="relative flex cursor-pointer items-center justify-between gap-3 rounded px-2 py-1.5 text-xs text-text-primary outline-none select-none data-[highlighted]:bg-subtle data-[state=checked]:bg-accent-soft data-[state=checked]:font-medium"
            >
              <div class="min-w-0">
                <SelectItemText class="block truncate">{{ opt.label }}</SelectItemText>
                <span v-if="opt.hint" class="block truncate text-[10px] text-text-muted">{{ opt.hint }}</span>
              </div>
              <SelectItemIndicator class="shrink-0 text-accent">
                <IconCheck class="h-3.5 w-3.5" />
              </SelectItemIndicator>
            </SelectItem>
          </template>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>
