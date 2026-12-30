import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';

/**
 * 計算画面のヘッダー・モバイルバー共通の編成操作（保存・別名保存・共有・Undo/Redo）
 */
export function useDeckHeaderActions() {
  const route = useRoute();
  const { t } = useI18n();
  const airCalcStore = useAirCalcStore();
  const saveDataStore = useSaveDataStore();
  const ui = useUiStore();

  const isAirCalcPage = computed(() => route.path === '/aircalc');
  const mainDeckName = computed(() => saveDataStore.mainDeck?.name ?? '');
  const canSave = computed(() => isAirCalcPage.value && !!saveDataStore.mainDeck);
  const canSaveAs = computed(() => canSave.value && !saveDataStore.mainDeck?.isUnsaved);
  const canShare = computed(() => isAirCalcPage.value && !!saveDataStore.mainDeck);
  const canUndo = computed(() => isAirCalcPage.value && saveDataStore.canUndo);
  const canRedo = computed(() => isAirCalcPage.value && saveDataStore.canRedo);
  const isMainDeckEdited = computed(() => isAirCalcPage.value && saveDataStore.isMainDeckEdited);

  async function handleSave(): Promise<void> {
    if (!canSave.value) return;
    const mainDeck = saveDataStore.mainDeck;
    if (!mainDeck) return;
    if (mainDeck.isUnsaved) {
      ui.renameDialogState = { mode: 'save', deckId: mainDeck.id };
      return;
    }
    const saved = await saveDataStore.saveCurrentDeck();
    if (saved) {
      ui.notify(t('Home.保存しました。'), 'success');
    }
  }

  function handleSaveAs(): void {
    if (!canSaveAs.value) return;
    const mainDeck = saveDataStore.mainDeck;
    if (!mainDeck || mainDeck.isUnsaved) return;
    ui.renameDialogState = { mode: 'save-as', deckId: mainDeck.id };
  }

  async function handleUndo(): Promise<void> {
    if (!canUndo.value) return;
    await airCalcStore.undo();
  }

  async function handleRedo(): Promise<void> {
    if (!canRedo.value) return;
    await airCalcStore.redo();
  }

  function handleOpenShare(): void {
    if (!canShare.value) return;
    ui.shareDialogOpen = true;
  }

  return {
    isAirCalcPage,
    canSave,
    canSaveAs,
    canShare,
    canUndo,
    canRedo,
    isMainDeckEdited,
    mainDeckName,
    handleSave,
    handleSaveAs,
    handleUndo,
    handleRedo,
    handleOpenShare,
  };
}
