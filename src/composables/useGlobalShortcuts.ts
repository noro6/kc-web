import { onBeforeUnmount, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import i18n from '@/i18n';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

function hasOpenModal(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[role="dialog"]'));
}

/**
 * 計算画面向けグローバルショートカット（Ctrl+S / Ctrl+Z / Ctrl+Y）
 */
export function useGlobalShortcuts(): void {
  const route = useRoute();
  const saveDataStore = useSaveDataStore();
  const ui = useUiStore();

  function isCalcRoute(): boolean {
    return route.path.endsWith('/aircalc');
  }

  async function triggerSave(): Promise<void> {
    const mainDeck = saveDataStore.mainDeck;
    if (!mainDeck) return;
    if (mainDeck.isUnsaved) {
      ui.renameDialogState = { mode: 'save', deckId: mainDeck.id };
      return;
    }
    const saved = await saveDataStore.saveCurrentDeck();
    if (saved) {
      ui.notify(i18n.global.t('Home.保存しました。'), 'success');
    }
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (!isCalcRoute() || !event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.code === 'KeyS') {
      if (hasOpenModal()) return;
      event.preventDefault();
      void triggerSave();
    }
  }

  function handleKeyup(event: KeyboardEvent): void {
    if (!isCalcRoute() || !event.ctrlKey || event.altKey || event.metaKey) return;
    if (isEditableElement(event.target) || hasOpenModal()) return;
    const deckId = saveDataStore.mainDeckId;
    if (!deckId) return;

    if (event.code === 'KeyZ' && saveDataStore.canUndo) {
      void saveDataStore.undoDeck(deckId).then((restored) => {
        if (restored) saveDataStore.setCalcManager(restored);
      });
    } else if (event.code === 'KeyY' && saveDataStore.canRedo) {
      void saveDataStore.redoDeck(deckId).then((restored) => {
        if (restored) saveDataStore.setCalcManager(restored);
      });
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', handleKeydown);
    window.addEventListener('keyup', handleKeyup);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', handleKeydown);
    window.removeEventListener('keyup', handleKeyup);
  });
}
