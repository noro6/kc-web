<script setup lang="ts">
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
  disabled?: boolean;
  class?: string;
  contentClass?: string;
}

const props = withDefaults(defineProps<Props>(), {
  options: () => [],
  groups: undefined,
  placeholder: '選択してください',
  disabled: false,
  class: '',
  contentClass: '',
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>

<template>
  <SelectRoot
    :model-value="props.modelValue"
    :disabled="props.disabled"
    @update:model-value="(val) => emit('update:modelValue', String(val))"
  >
    <SelectTrigger
      :class="cn(
        'inline-flex h-7 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border-subtle bg-elevated px-2.5 text-xs text-text-primary transition-colors hover:border-border-strong focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus disabled:cursor-not-allowed disabled:opacity-50',
        props.class,
      )"
    >
      <SelectValue :placeholder="props.placeholder" class="truncate" />
      <IconChevronDown class="h-3.5 w-3.5 shrink-0 text-text-muted" />
    </SelectTrigger>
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
