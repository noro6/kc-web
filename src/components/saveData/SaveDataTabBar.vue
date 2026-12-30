<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import IconClose from '~icons/mdi/close';
import IconCloseBoxMultipleOutline from '~icons/mdi/close-box-multiple-outline';
import IconContentDuplicate from '~icons/mdi/content-duplicate';
import IconContentSaveOutline from '~icons/mdi/content-save-outline';
import IconDotsVertical from '~icons/mdi/dots-vertical';
import IconFile from '~icons/mdi/file';
import IconFileImport from '~icons/mdi/file-import';
import IconFileQuestion from '~icons/mdi/file-question';
import IconFolder from '~icons/mdi/folder';
import IconFolderOpen from '~icons/mdi/folder-open';
import IconPencilOutline from '~icons/mdi/pencil-outline';
import IconPlus from '~icons/mdi/plus';
import IconRedoVariant from '~icons/mdi/redo-variant';
import IconShareVariant from '~icons/mdi/share-variant';
import IconTab from '~icons/mdi/tab';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconUndoVariant from '~icons/mdi/undo-variant';
import {
  formatBattleAreaLabel,
  getDeckLastBattleArea,
  type DeckRecord,
} from '@/classes/saveData/saveDataRecord';
import { useDeckHeaderActions } from '@/composables/useDeckHeaderActions';
import { resolveFileColor } from '@/lib/fileColors';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiButton, UiDialog, UiPopover, UiSwitch, UiTooltip } from '@/components/ui';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const ui = useUiStore();

const draggingDeckId = ref<string | null>(null);
const dropIndicator = ref<{ deckId: string; position: 'before' | 'after' } | null>(null);
const externalPopoverOpen = ref(false);
const mobileTabDialogOpen = ref(false);
const mobileActionsOpen = ref(false);
const clearExternalOpen = ref(false);
const {
  isAirCalcPage,
  canSave,
  canSaveAs,
  canShare,
  canUndo,
  canRedo,
  isMainDeckEdited,
  handleSave,
  handleSaveAs,
  handleUndo,
  handleRedo,
  handleOpenShare,
} = useDeckHeaderActions();

function runMobileAction(action: () => void | Promise<void>): void {
  mobileActionsOpen.value = false;
  void action();
}
const closeAllConfirmOpen = ref(false);
const includeExternalOnCloseAll = ref(true);

const closeConfirmDeck = ref<DeckRecord | null>(null);
const disableConfirmNext = ref(false);
const closeConfirmOpen = computed({
  get: () => closeConfirmDeck.value !== null,
  set: (val: boolean) => {
    if (!val) {
      closeConfirmDeck.value = null;
      disableConfirmNext.value = false;
    }
  },
});

const normalTabs = computed<DeckRecord[]>(() =>
  saveDataStore.activeDecks.filter((d) => !(d.isUnsaved && d.isExternal)),
);

function isTabActive(deckId: string): boolean {
  return isAirCalcPage.value && saveDataStore.mainDeckId === deckId;
}

const externalTabs = computed<DeckRecord[]>(() => saveDataStore.externalDecks);
const isExternalMain = computed(() =>
  isAirCalcPage.value && externalTabs.value.some((d) => d.id === saveDataStore.mainDeckId),
);

const unsavedOrEditedNormalCount = computed(() =>
  normalTabs.value.filter((d) => d.isUnsaved || saveDataStore.isDeckEdited(d.id)).length,
);

const totalTabCount = computed(() => normalTabs.value.length + externalTabs.value.length);

function deckIconColor(deck: DeckRecord): string {
  return resolveFileColor(deck.color, settingStore.setting.themeMode, 'deck');
}

function getExternalDisplayName(deck: DeckRecord, index: number): string {
  return deck.name !== '外部データ' ? deck.name : `${t('Common.外部データ')} ${index + 1}`;
}

function getExternalAreaLabel(deck: DeckRecord): string {
  return formatBattleAreaLabel(getDeckLastBattleArea(deck.manager));
}

function openEditDialog(deck: DeckRecord): void {
  ui.renameDialogState = {
    mode: deck.isUnsaved ? 'save' : 'edit',
    deckId: deck.id,
  };
}

function handleClickTab(deck: DeckRecord, fromMobile = false): void {
  if (!isAirCalcPage.value || deck.id !== saveDataStore.mainDeckId) {
    saveDataStore.activateDeck(deck.id);
    if (!isAirCalcPage.value) {
      void router.push('/aircalc');
    }
  } else if (!fromMobile) {
    openEditDialog(deck);
  }
  if (fromMobile) {
    mobileTabDialogOpen.value = false;
  }
  externalPopoverOpen.value = false;
}

function requestCloseTab(deck: DeckRecord): void {
  const needsConfirm = settingStore.setting.confirmCloseTab
    && (saveDataStore.isDeckEdited(deck.id) || deck.isUnsaved);
  if (needsConfirm) {
    disableConfirmNext.value = false;
    closeConfirmDeck.value = deck;
    return;
  }
  void executeCloseTab(deck);
}

async function executeCloseTab(deck: DeckRecord): Promise<void> {
  closeConfirmDeck.value = null;
  if (disableConfirmNext.value && settingStore.setting.confirmCloseTab) {
    disableConfirmNext.value = false;
    await settingStore.patchSetting({ confirmCloseTab: false });
  }
  await saveDataStore.closeActiveTab(deck.id);
  if (!saveDataStore.mainDeckId && route.path === '/aircalc') {
    void router.push('/');
  }
}

function openCloseAllConfirm(): void {
  includeExternalOnCloseAll.value = true;
  closeAllConfirmOpen.value = true;
}

async function executeCloseAllTabs(): Promise<void> {
  closeAllConfirmOpen.value = false;
  mobileTabDialogOpen.value = false;
  const includeExternal = normalTabs.value.length === 0 ? true : includeExternalOnCloseAll.value;
  await saveDataStore.closeAllActiveTabs({ includeExternal });
  if (!saveDataStore.mainDeckId && route.path === '/aircalc') {
    void router.push('/');
  }
}

async function handleAddTab(): Promise<void> {
  await saveDataStore.createUnsavedDeck(undefined, undefined, t('SaveData.新規データ'));
  mobileTabDialogOpen.value = false;
  if (route.path !== '/aircalc') {
    void router.push('/aircalc');
  }
}

async function handleClearExternals(): Promise<void> {
  const removed = await saveDataStore.clearExternalDecks();
  clearExternalOpen.value = false;
  externalPopoverOpen.value = false;
  if (removed > 0) {
    ui.notify(t('Home.削除が完了しました。'), 'info');
  }
  if (!saveDataStore.mainDeckId && route.path === '/aircalc') {
    void router.push('/');
  }
}

function handleDragStart(deckId: string, event: DragEvent): void {
  draggingDeckId.value = deckId;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', deckId);
  }
}

function handleDragOver(targetDeckId: string, event: DragEvent): void {
  if (!draggingDeckId.value || draggingDeckId.value === targetDeckId) {
    dropIndicator.value = null;
    return;
  }
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
  const el = event.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  const isBefore = event.clientX < rect.left + rect.width / 2;
  dropIndicator.value = {
    deckId: targetDeckId,
    position: isBefore ? 'before' : 'after',
  };
}

function handleDragLeave(targetDeckId: string): void {
  if (dropIndicator.value?.deckId === targetDeckId) {
    dropIndicator.value = null;
  }
}

function handleDrop(targetDeckId: string, event: DragEvent): void {
  event.preventDefault();
  const sourceId = draggingDeckId.value;
  const pos = dropIndicator.value?.deckId === targetDeckId ? dropIndicator.value.position : 'after';
  draggingDeckId.value = null;
  dropIndicator.value = null;
  if (!sourceId || sourceId === targetDeckId) return;

  const rest = normalTabs.value.map((d) => d.id).filter((id) => id !== sourceId);
  const targetIdx = rest.indexOf(targetDeckId);
  if (targetIdx < 0) return;

  const insertIdx = pos === 'before' ? targetIdx : targetIdx + 1;
  rest.splice(insertIdx, 0, sourceId);
  saveDataStore.reorderActiveTabs(rest);
}

function handleDragEnd(): void {
  draggingDeckId.value = null;
  dropIndicator.value = null;
}
</script>

<template>
  <!-- Desktop horizontal tab bar -->
  <div
    class="sticky top-12 z-20 flex h-9 shrink-0 items-end gap-0.5 overflow-x-auto bg-sidebar/95 px-2 pt-1 shadow-[inset_0_-1px_0_0_var(--border-subtle)] backdrop-blur-sm max-sm:hidden"
    role="tablist"
  >
    <div
      v-for="tab in normalTabs"
      :key="tab.id"
      draggable="true"
      role="tab"
      :aria-selected="isTabActive(tab.id)"
      :class="[
        'group relative flex max-w-48 min-w-16 shrink-0 cursor-grab items-center gap-1 rounded-t-md border border-b-0 px-2 text-[11px] transition-all select-none active:cursor-grabbing',
        isTabActive(tab.id)
          ? 'z-10 h-full border-border-subtle bg-app font-medium text-text-primary'
          : 'mb-px h-[calc(100%-1px)] border-transparent bg-transparent text-text-secondary hover:bg-subtle/70 hover:text-text-primary',
        draggingDeckId === tab.id ? 'scale-[0.98] opacity-40' : '',
        dropIndicator?.deckId === tab.id ? 'bg-accent/10' : '',
      ]"
      @click="handleClickTab(tab)"
      @mousedown.middle.prevent="requestCloseTab(tab)"
      @dragstart="handleDragStart(tab.id, $event)"
      @dragover="handleDragOver(tab.id, $event)"
      @dragleave="handleDragLeave(tab.id)"
      @drop="handleDrop(tab.id, $event)"
      @dragend="handleDragEnd"
    >
      <span
        v-if="isTabActive(tab.id)"
        class="pointer-events-none absolute inset-x-0 top-0 h-[2px] rounded-t-md bg-accent"
      ></span>
      <span
        v-if="dropIndicator?.deckId === tab.id"
        :class="[
          'pointer-events-none absolute inset-y-0.5 z-10 w-[3px] rounded-full bg-accent',
          dropIndicator.position === 'before' ? '-left-0.5' : '-right-0.5',
        ]"
      ></span>
      <IconFileQuestion v-if="tab.isUnsaved" class="h-3.5 w-3.5 shrink-0 text-status-warning" />
      <IconFile v-else class="h-3.5 w-3.5 shrink-0" :style="{ color: deckIconColor(tab) }" />
      <UiTooltip :text="tab.name" side="bottom">
        <span class="min-w-0 flex-1 truncate">{{ tab.name }}</span>
      </UiTooltip>
      <span
        v-if="saveDataStore.isDeckEdited(tab.id) && !tab.isUnsaved"
        class="h-1.5 w-1.5 shrink-0 rounded-full bg-status-warning"
        :title="t('UI.未保存の変更あり')"
      ></span>
      <button
        type="button"
        class="ml-0.5 inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-elevated hover:text-text-primary"
        :aria-label="t('Common.閉じる')"
        @click.stop="requestCloseTab(tab)"
      >
        <IconClose class="h-3 w-3" />
      </button>
    </div>

    <!-- External data grouped popover tab -->
    <UiPopover
      v-if="externalTabs.length > 0"
      v-model:open="externalPopoverOpen"
      align="start"
      class="w-72 p-1.5"
    >
      <template #trigger>
        <button
          type="button"
          :class="[
            'relative flex shrink-0 cursor-pointer items-center gap-1 rounded-t-md border border-b-0 px-2 text-[11px] transition-colors',
            isExternalMain
              ? 'z-10 h-full border-border-subtle bg-app font-medium text-text-primary'
              : externalPopoverOpen
                ? 'mb-px h-[calc(100%-1px)] border-transparent bg-subtle font-medium text-text-primary'
                : 'mb-px h-[calc(100%-1px)] border-transparent text-text-secondary hover:bg-subtle/70 hover:text-text-primary',
          ]"
        >
          <span
            v-if="isExternalMain"
            class="pointer-events-none absolute inset-x-0 top-0 h-[2px] rounded-t-md bg-accent"
          ></span>
          <IconFolderOpen v-if="externalPopoverOpen" class="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <IconFolder v-else class="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span class="whitespace-nowrap">{{ t('Common.外部データ') }} ({{ externalTabs.length }})</span>
          <span
            class="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded text-text-muted hover:bg-elevated hover:text-status-danger"
            :aria-label="t('UI.外部データを全て削除')"
            @click.stop="clearExternalOpen = true"
          >
            <IconClose class="h-3 w-3" />
          </span>
        </button>
      </template>

      <div class="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
        <div
          v-for="(ext, idx) in externalTabs"
          :key="ext.id"
          :class="[
            'flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-[11px] transition-colors',
            isTabActive(ext.id)
              ? 'bg-accent-soft font-medium text-text-primary'
              : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
          ]"
          @click="handleClickTab(ext)"
          @mousedown.middle.prevent="requestCloseTab(ext)"
        >
          <IconFileImport class="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span class="min-w-0 flex-1 truncate">{{ getExternalDisplayName(ext, idx) }}</span>
          <span v-if="getExternalAreaLabel(ext)" class="text-[10px] font-semibold text-accent tabular-nums">
            {{ getExternalAreaLabel(ext) }}
          </span>
          <button
            type="button"
            class="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-elevated hover:text-text-primary"
            :aria-label="t('Common.閉じる')"
            @click.stop="requestCloseTab(ext)"
          >
            <IconClose class="h-3 w-3" />
          </button>
        </div>
      </div>

      <div class="mt-1.5 border-t border-border-subtle pt-1.5">
        <UiButton variant="ghost" size="xs" class="w-full justify-center text-status-danger" @click="clearExternalOpen = true">
          <IconTrashCanOutline class="h-3 w-3" />
          <span>{{ t('UI.外部データを全て削除') }}</span>
        </UiButton>
      </div>
    </UiPopover>

    <UiTooltip :text="t('SaveData.新しい編成を作成')" side="bottom">
      <button
        type="button"
        class="mb-1 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
        :aria-label="t('SaveData.新しい編成を作成')"
        @click="handleAddTab"
      >
        <IconPlus class="h-3.5 w-3.5" />
      </button>
    </UiTooltip>

    <UiTooltip v-if="totalTabCount > 0" :text="t('UI.全てのタブを閉じる')" side="bottom">
      <button
        type="button"
        class="mb-1 ml-auto inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-status-danger/15 hover:text-status-danger"
        :aria-label="t('UI.全てのタブを閉じる')"
        @click="openCloseAllConfirm"
      >
        <IconCloseBoxMultipleOutline class="h-3.5 w-3.5" />
      </button>
    </UiTooltip>
  </div>

  <!-- Mobile compact tab bar trigger -->
  <div class="sticky top-12 z-20 flex h-9 shrink-0 items-center gap-1 border-b border-border-subtle bg-sidebar/95 px-2 backdrop-blur-sm sm:hidden">
    <button
      type="button"
      class="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11px] text-text-primary hover:bg-subtle"
      @click="mobileTabDialogOpen = true"
    >
      <IconTab class="h-3.5 w-3.5 shrink-0 text-accent" />
      <span class="min-w-0 flex-1 truncate font-medium">
        {{ isAirCalcPage ? (saveDataStore.mainDeck?.name ?? t('UI.開いている編成なし')) : (totalTabCount > 0 ? t('UI.開いている編成タブ') : t('UI.開いている編成なし')) }}
      </span>
      <UiBadge variant="neutral" size="xs">{{ totalTabCount }}</UiBadge>
    </button>
    <template v-if="isAirCalcPage && saveDataStore.mainDeck">
      <UiButton
        variant="ghost"
        size="icon"
        class="relative h-7 w-7 shrink-0"
        :aria-label="t('Common.保存')"
        :disabled="!canSave"
        @click="handleSave"
      >
        <IconContentSaveOutline class="h-4 w-4" />
        <span
          v-if="isMainDeckEdited"
          class="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-status-warning"
        ></span>
      </UiButton>
      <UiButton
        variant="ghost"
        size="icon"
        class="h-7 w-7 shrink-0"
        :aria-label="t('Common.共有')"
        :disabled="!canShare"
        @click="handleOpenShare"
      >
        <IconShareVariant class="h-4 w-4" />
      </UiButton>
      <UiPopover v-model:open="mobileActionsOpen" align="end" class="w-40 p-1">
        <template #trigger>
          <button
            type="button"
            class="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
            :aria-label="t('UI.操作メニュー')"
          >
            <IconDotsVertical class="h-4 w-4" />
          </button>
        </template>
        <div class="flex flex-col gap-0.5 text-xs">
          <button
            type="button"
            class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!canSaveAs"
            @click="runMobileAction(handleSaveAs)"
          >
            <IconContentDuplicate class="h-3.5 w-3.5 text-text-muted" />
            <span>{{ t('Common.別名保存') }}</span>
          </button>
          <button
            type="button"
            class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!canUndo"
            @click="runMobileAction(handleUndo)"
          >
            <IconUndoVariant class="h-3.5 w-3.5 text-text-muted" />
            <span>{{ t('Common.元に戻す') }}</span>
          </button>
          <button
            type="button"
            class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!canRedo"
            @click="runMobileAction(handleRedo)"
          >
            <IconRedoVariant class="h-3.5 w-3.5 text-text-muted" />
            <span>{{ t('Common.やり直す') }}</span>
          </button>
        </div>
      </UiPopover>
    </template>
    <UiButton variant="ghost" size="icon" class="h-7 w-7 shrink-0" :aria-label="t('SaveData.新しい編成を作成')" @click="handleAddTab">
      <IconPlus class="h-3.5 w-3.5" />
    </UiButton>
  </div>

  <!-- Mobile tab list dialog -->
  <UiDialog v-model:open="mobileTabDialogOpen" :title="t('UI.開いている編成タブ')">
    <div class="flex flex-col gap-1.5">
      <div class="flex items-center gap-1.5">
        <UiButton variant="secondary" size="sm" class="flex-1 justify-center" @click="handleAddTab">
          <IconPlus class="h-3.5 w-3.5" />
          <span>{{ t('SaveData.新しい編成を作成') }}</span>
        </UiButton>
        <UiButton
          v-if="totalTabCount > 0"
          variant="ghost"
          size="sm"
          class="shrink-0 text-status-danger"
          @click="openCloseAllConfirm"
        >
          <IconCloseBoxMultipleOutline class="h-3.5 w-3.5" />
          <span>{{ t('UI.全てのタブを閉じる') }}</span>
        </UiButton>
      </div>

      <div
        v-for="tab in normalTabs"
        :key="tab.id"
        :class="[
          'flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs transition-colors',
          isTabActive(tab.id)
            ? 'border-accent bg-accent-soft text-text-primary font-medium'
            : 'border-border-subtle bg-elevated text-text-secondary',
        ]"
        @click="handleClickTab(tab, true)"
      >
        <IconFileQuestion v-if="tab.isUnsaved" class="h-3.5 w-3.5 shrink-0 text-status-warning" />
        <IconFile v-else class="h-3.5 w-3.5 shrink-0" :style="{ color: deckIconColor(tab) }" />
        <span class="min-w-0 flex-1 truncate">{{ tab.name }}</span>
        <button
          v-if="!tab.isUnsaved"
          type="button"
          class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
          :aria-label="t('SaveData.情報を変更')"
          @click.stop="mobileTabDialogOpen = false; openEditDialog(tab)"
        >
          <IconPencilOutline class="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
          :aria-label="t('Common.閉じる')"
          @click.stop="requestCloseTab(tab)"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <div v-if="externalTabs.length > 0" class="mt-2 flex flex-col gap-1 border-t border-border-subtle pt-2">
        <div class="flex items-center justify-between px-1 text-[11px] font-medium text-text-secondary">
          <span class="flex items-center gap-1">
            <IconFolder class="h-3.5 w-3.5 text-amber-400" />
            <span>{{ t('Common.外部データ') }} ({{ externalTabs.length }})</span>
          </span>
          <UiButton variant="ghost" size="xs" class="text-status-danger" @click="clearExternalOpen = true">
            {{ t('Common.削除') }}
          </UiButton>
        </div>
        <div
          v-for="(ext, idx) in externalTabs"
          :key="ext.id"
          :class="[
            'flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs',
            isTabActive(ext.id)
              ? 'border-accent bg-accent-soft text-text-primary font-medium'
              : 'border-border-subtle bg-elevated text-text-secondary',
          ]"
          @click="handleClickTab(ext, true)"
        >
          <IconFileImport class="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span class="min-w-0 flex-1 truncate">{{ getExternalDisplayName(ext, idx) }}</span>
          <span v-if="getExternalAreaLabel(ext)" class="text-[10px] font-semibold text-accent tabular-nums">
            {{ getExternalAreaLabel(ext) }}
          </span>
          <button
            type="button"
            class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
            :aria-label="t('Common.閉じる')"
            @click.stop="requestCloseTab(ext)"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  </UiDialog>

  <!-- Close unsaved/edited tab confirm dialog -->
  <UiDialog v-model:open="closeConfirmOpen" :title="t('Common.確認')">
    <div class="flex flex-col gap-2 text-xs leading-relaxed text-text-secondary">
      <p>{{ t('SaveData.未保存の変更内容がありますが、このまま編成タブを閉じますか？') }}</p>
      <p class="text-[11px] text-text-muted">
        {{ t('SaveData.戻って保存するには、サイト上部の保存ボタンを押してください。') }}
      </p>
      <p class="text-[11px] text-text-muted">
        {{ t('SaveData.変更内容を破棄してタブを閉じる場合は、このままOKボタンを押してください。') }}
      </p>
      <div class="mt-1 border-t border-border-subtle pt-2">
        <UiSwitch v-model="disableConfirmNext" :label="t('SaveData.次回以降表示しない')" />
        <p class="mt-0.5 text-[10px] text-text-muted">
          {{ t('Home.この設定は、設定からいつでも変更できます。') }}
        </p>
      </div>
    </div>
    <template #footer>
      <UiButton variant="ghost" size="sm" @click="closeConfirmOpen = false">{{ t('Common.戻る') }}</UiButton>
      <UiButton
        variant="danger"
        size="sm"
        @click="closeConfirmDeck && executeCloseTab(closeConfirmDeck)"
      >
        {{ t('Common.OK') }}
      </UiButton>
    </template>
  </UiDialog>

  <!-- Close all tabs confirm dialog -->
  <UiDialog v-model:open="closeAllConfirmOpen" :title="t('UI.全てのタブを閉じる')">
    <div class="flex flex-col gap-2 text-xs leading-relaxed text-text-secondary">
      <template v-if="normalTabs.length > 0">
        <p>{{ t('UI.全てのタブを閉じる確認', { count: normalTabs.length }) }}</p>
        <p v-if="unsavedOrEditedNormalCount > 0" class="text-[11px] text-status-warning">
          {{ t('UI.未保存変更タブ件数', { count: unsavedOrEditedNormalCount }) }}
        </p>
        <div v-if="externalTabs.length > 0" class="mt-1 border-t border-border-subtle pt-2">
          <UiSwitch
            v-model="includeExternalOnCloseAll"
            :label="t('UI.外部データも一緒に削除', { count: externalTabs.length })"
          />
        </div>
      </template>
      <template v-else>
        <p>{{ t('SaveData.外部データを全て削除します。よろしいですか？') }}（{{ externalTabs.length }}）</p>
      </template>
    </div>
    <template #footer>
      <UiButton variant="ghost" size="sm" @click="closeAllConfirmOpen = false">{{ t('Common.戻る') }}</UiButton>
      <UiButton variant="danger" size="sm" @click="executeCloseAllTabs">{{ t('Common.OK') }}</UiButton>
    </template>
  </UiDialog>

  <!-- Clear external decks confirm dialog -->
  <UiDialog v-model:open="clearExternalOpen" :title="t('Common.外部データ')">
    <p class="text-xs leading-relaxed text-text-secondary">
      {{ t('SaveData.外部データを全て削除します。よろしいですか？') }}（{{ externalTabs.length }}）
    </p>
    <template #footer>
      <UiButton variant="ghost" size="sm" @click="clearExternalOpen = false">{{ t('Common.戻る') }}</UiButton>
      <UiButton variant="danger" size="sm" @click="handleClearExternals">{{ t('Common.OK') }}</UiButton>
    </template>
  </UiDialog>
</template>
