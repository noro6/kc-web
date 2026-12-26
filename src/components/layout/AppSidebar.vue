<script setup lang="ts">
import { computed } from 'vue';
import IconFolderOutline from '~icons/mdi/folder-outline';
import IconFileDocumentOutline from '~icons/mdi/file-document-outline';
import IconMagnify from '~icons/mdi/magnify';
import IconPlus from '~icons/mdi/plus';
import { useUiStore } from '@/stores/ui';
import { UiAccordion, UiBadge, UiButton, UiInput, UiSeparator, type AccordionEntry } from '@/components/ui';

const ui = useUiStore();

const grouped = computed(() => {
  const map = new Map<string, typeof ui.filteredPresets>();
  for (const preset of ui.filteredPresets) {
    const list = map.get(preset.folder) ?? [];
    list.push(preset);
    map.set(preset.folder, list);
  }
  return map;
});

const accordionItems = computed<AccordionEntry[]>(() =>
  Array.from(grouped.value.entries()).map(([folder, list]) => ({
    value: folder,
    title: folder,
    meta: `${list.length}`,
  })),
);
</script>

<template>
  <aside class="flex h-full flex-col bg-sidebar text-text-primary">
    <div class="flex items-center justify-between border-b border-border-subtle px-3 py-2">
      <div class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <IconFolderOutline class="h-3.5 w-3.5 text-accent" />
        <span>編成データ</span>
      </div>
      <UiButton variant="ghost" size="icon" class="h-6 w-6" title="新規編成（PoC）" aria-label="新規編成">
        <IconPlus class="h-3.5 w-3.5" />
      </UiButton>
    </div>

    <div class="p-2">
      <div class="relative">
        <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput v-model="ui.presetSearch" type="search" placeholder="編成・海域で絞り込み..." class="pl-7" />
      </div>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
      <UiAccordion
        v-if="accordionItems.length > 0"
        :items="accordionItems"
        :default-value="['イベント海域', '通常海域']"
      >
        <template v-for="[folder, list] in Array.from(grouped.entries())" :key="folder" #[`item-${folder}`]>
          <div class="flex flex-col gap-0.5">
            <button
              v-for="preset in list"
              :key="preset.id"
              type="button"
              :class="[
                'flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-left transition-colors',
                ui.activePresetId === preset.id
                  ? 'bg-accent-soft text-text-primary font-medium'
                  : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
              ]"
              @click="ui.selectPreset(preset.id)"
            >
              <span class="flex min-w-0 items-center gap-1.5">
                <IconFileDocumentOutline class="h-3.5 w-3.5 shrink-0 text-text-muted" />
                <span class="truncate text-[11px]">{{ preset.name }}</span>
              </span>
              <UiBadge variant="neutral" size="xs">{{ preset.mapLabel }}</UiBadge>
            </button>
          </div>
        </template>
      </UiAccordion>
      <p v-else class="px-2 py-4 text-center text-[11px] text-text-muted">
        一致する編成がありません
      </p>
    </div>

    <UiSeparator />

    <div class="p-2.5 text-[10px] leading-relaxed text-text-muted">
      <div class="flex items-center justify-between font-medium text-text-secondary">
        <span>3 層分離 / Phase 0</span>
        <UiBadge variant="info" size="xs">PoC</UiBadge>
      </div>
      <p class="mt-1">
        表示中の数値は UI 検証用の簡易計算です。Phase 2 で <code class="font-mono">CalcManager</code> 本番計算へ接続します。
      </p>
    </div>
  </aside>
</template>
