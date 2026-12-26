<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconFolder from '~icons/mdi/folder';
import IconMagnify from '~icons/mdi/magnify';
import { isDescendantFolder } from '@/classes/saveData/saveDataRecord';
import { resolveFileColor } from '@/lib/fileColors';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiButton, UiDialog, UiInput } from '@/components/ui';

interface Props {
  open: boolean;
  target: { kind: 'folder' | 'deck'; id: string; name: string; currentParentId: string | null } | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  select: [destFolderId: string];
}>();

const { t } = useI18n();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const searchQuery = ref('');
const displayTarget = ref(props.target);

watch(
  () => props.target,
  (next) => {
    if (next) {
      displayTarget.value = next;
    }
  },
  { immediate: true },
);

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      searchQuery.value = '';
    }
  },
);

const candidates = computed(() => {
  const target = displayTarget.value;
  if (!target) return [];
  const all = saveDataStore.getFolderOptions();
  const allowed = target.kind === 'deck'
    ? all
    : all.filter((opt) => !isDescendantFolder(saveDataStore.folders, opt.value, target.id));

  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return allowed;
  return allowed.filter((opt) => opt.path.toLowerCase().includes(q));
});

function iconColor(color: string): string {
  return resolveFileColor(color, settingStore.setting.themeMode, 'folder');
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="`${t('UI.移動先を選択')}: ${displayTarget?.name ?? ''}`"
    class="w-[min(94vw,30rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-2.5">
      <div class="relative">
        <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput v-model="searchQuery" type="search" :placeholder="t('UI.フォルダー絞り込み')" class="pl-7" />
      </div>

      <div class="flex max-h-72 flex-col gap-0.5 overflow-y-auto rounded-md border border-border-subtle bg-elevated/40 p-1">
        <button
          v-for="opt in candidates"
          :key="opt.value"
          type="button"
          class="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent-soft hover:text-text-primary"
          :class="opt.value === displayTarget?.currentParentId ? 'bg-subtle text-text-primary' : 'text-text-secondary'"
          :style="{ paddingLeft: searchQuery.trim() ? '8px' : `${opt.depth * 14 + 8}px` }"
          @click="emit('select', opt.value)"
        >
          <IconFolder class="h-4 w-4 shrink-0" :style="{ color: iconColor(opt.color) }" />
          <span class="min-w-0 flex-1 truncate text-[11px]">
            {{ searchQuery.trim() ? opt.path : opt.label.replace(/^\s*└\s*/, '') }}
          </span>
          <UiBadge v-if="opt.value === displayTarget?.currentParentId" variant="neutral" size="xs" class="shrink-0">
            {{ t('UI.現在') }}
          </UiBadge>
        </button>

        <p v-if="candidates.length === 0" class="px-2 py-4 text-center text-[11px] text-text-muted">
          {{ t('UI.一致するフォルダーがありません') }}
        </p>
      </div>
    </div>

    <template #footer>
      <UiButton variant="ghost" size="sm" @click="emit('update:open', false)">
        {{ t('Common.キャンセル') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
