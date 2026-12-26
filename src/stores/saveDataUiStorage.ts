import max from 'lodash/max';
import type { DeckRecord, SaveDataUiState } from '@/classes/saveData/saveDataRecord';

export const SAVE_UI_STATE_KEY = 'kc-web-v3-save-ui';

export function generateSaveDataId(): string {
  return `${Date.now().toString(16)}${Math.floor(Math.random() * 100000)}`;
}

export function readLocalUiState(): SaveDataUiState | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SAVE_UI_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveDataUiState>;
    return {
      openFolderIds: Array.isArray(parsed.openFolderIds) ? parsed.openFolderIds.map(String) : [],
      activeDeckIds: Array.isArray(parsed.activeDeckIds) ? parsed.activeDeckIds.map(String) : [],
      mainDeckId: typeof parsed.mainDeckId === 'string' ? parsed.mainDeckId : null,
      selectedNodeId: typeof parsed.selectedNodeId === 'string' ? parsed.selectedNodeId : null,
    };
  } catch {
    return null;
  }
}

export function writeLocalUiState(state: SaveDataUiState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SAVE_UI_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function getNewDeckName(
  existingDecks: readonly DeckRecord[],
  basePrefix = '新規データ',
): string {
  const prefixes = Array.from(new Set(['新規データ', 'New File', basePrefix]));
  const numbers = existingDecks
    .filter((v) => prefixes.some((p) => v.name.startsWith(p)))
    .map((v) => Number(v.name.replace(/[^0-9]/g, '')))
    .filter((n) => Number.isFinite(n));
  const maxNumber = max(numbers);
  if (maxNumber !== undefined && maxNumber >= 0) {
    return `${basePrefix}${maxNumber + 1}`;
  }
  return `${basePrefix}1`;
}
