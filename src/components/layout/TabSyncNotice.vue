<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconSync from '~icons/mdi/sync';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog } from '@/components/ui';

const { t } = useI18n();
const ui = useUiStore();
const saveDataStore = useSaveDataStore();
const helpOpen = ref(false);

const firstConflictDeck = computed(() => {
  const id = saveDataStore.conflictedDeckIds[0];
  if (!id) return undefined;
  return saveDataStore.decks.find((d) => d.id === id);
});

async function applyLatest(): Promise<void> {
  if (firstConflictDeck.value) {
    await saveDataStore.applyConflictedDeck(firstConflictDeck.value.id);
    ui.clearTabSyncNotice();
    ui.notify(t('Home.更新しました。'), 'success');
    return;
  }
  await saveDataStore.loadSaveData();
  ui.clearTabSyncNotice();
  ui.notify(t('Home.更新しました。'), 'success');
}

function dismiss(): void {
  if (firstConflictDeck.value) {
    saveDataStore.dismissConflictedDeck(firstConflictDeck.value.id);
    if (saveDataStore.conflictedDeckIds.length === 0) {
      ui.clearTabSyncNotice();
    }
    return;
  }
  ui.dismissTabSyncNotice();
}

function reloadPage(): void {
  window.location.reload();
}
</script>

<template>
  <div
    v-if="ui.tabSyncNotice || firstConflictDeck"
    class="fixed right-3 bottom-14 z-40 flex w-[min(92vw,24rem)] flex-col gap-2 rounded-lg border border-status-warning/60 bg-surface p-3 shadow-xl"
    role="status"
  >
    <div class="flex items-start justify-between gap-2 text-xs font-medium text-text-primary">
      <div class="flex items-start gap-1.5">
        <IconSync class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
        <span v-if="firstConflictDeck">
          {{ t('UI.編集中編成が別タブで更新', { name: firstConflictDeck.name }) }}
        </span>
        <span v-else>{{ t('Home.他のタブでデータが更新されました') }}</span>
      </div>
      <UiButton variant="ghost" size="icon" class="h-6 w-6 shrink-0" :aria-label="t('Home.他のタブでデータが更新されました')" @click="helpOpen = true">
        <IconHelpCircleOutline class="h-4 w-4" />
      </UiButton>
    </div>
    <div class="flex flex-wrap items-center justify-end gap-1.5">
      <UiButton variant="primary" size="xs" @click="applyLatest">{{ t('UI.別タブの最新を反映') }}</UiButton>
      <UiButton v-if="!firstConflictDeck" variant="secondary" size="xs" @click="reloadPage">{{ t('Home.再読み込み') }}</UiButton>
      <UiButton variant="ghost" size="xs" @click="dismiss">
        {{ firstConflictDeck ? t('UI.このタブを維持') : t('Home.無視') }}
      </UiButton>
    </div>
  </div>

  <UiDialog v-model:open="helpOpen" :title="t('Home.他のタブでデータが更新されました')">
    <div class="flex flex-col gap-2 text-xs leading-relaxed text-text-secondary">
      <p>{{ t('UI.同期ヘルプ1') }}</p>
      <p>{{ t('UI.同期ヘルプ2') }}</p>
    </div>
    <template #footer>
      <UiButton variant="secondary" size="sm" @click="helpOpen = false">{{ t('Common.閉じる') }}</UiButton>
    </template>
  </UiDialog>
</template>
