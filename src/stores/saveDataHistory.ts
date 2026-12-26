import cloneDeep from 'lodash/cloneDeep';
import type CalcManager from '@/classes/calcManager';
import type { DeckHistoryState } from '@/classes/saveData/saveDataRecord';

export const MAX_HISTORY_COUNT = 20;

export function isDeckEditedInMap(
  histories: ReadonlyMap<string, DeckHistoryState>,
  deckId: string | null,
): boolean {
  if (!deckId) return false;
  const state = histories.get(deckId);
  if (!state) return false;
  return state.savedIndex !== state.index;
}

export function pushDeckHistory(
  histories: ReadonlyMap<string, DeckHistoryState>,
  deckId: string,
  nextCalcManager: CalcManager,
): { nextHistories: Map<string, DeckHistoryState>; state: DeckHistoryState } {
  const nextHistories = new Map(histories);
  const prev = nextHistories.get(deckId) ?? { items: [], index: -1, savedIndex: -1 };
  const state: DeckHistoryState = {
    items: prev.items.slice(),
    index: prev.index,
    savedIndex: prev.savedIndex,
  };

  if (state.index < state.items.length - 1) {
    state.items = state.items.slice(0, state.index + 1);
    if (state.savedIndex >= state.items.length) {
      state.savedIndex = -1;
    }
  }
  state.items.push(cloneDeep(nextCalcManager));
  state.index += 1;

  if (state.items.length > MAX_HISTORY_COUNT) {
    state.items = state.items.slice(-MAX_HISTORY_COUNT);
    state.index = MAX_HISTORY_COUNT - 1;
    state.savedIndex -= 1;
  }

  nextHistories.set(deckId, state);
  return { nextHistories, state };
}

export function stepDeckHistory(
  histories: ReadonlyMap<string, DeckHistoryState>,
  deckId: string,
  delta: -1 | 1,
): { nextHistories: Map<string, DeckHistoryState>; restored: CalcManager } | null {
  const state = histories.get(deckId);
  if (!state) return null;
  const nextIndex = state.index + delta;
  if (nextIndex < 0 || nextIndex >= state.items.length) return null;

  const nextState: DeckHistoryState = { ...state, index: nextIndex };
  const nextHistories = new Map(histories);
  nextHistories.set(deckId, nextState);
  return {
    nextHistories,
    restored: cloneDeep(nextState.items[nextState.index]),
  };
}

export function markDeckHistorySaved(
  histories: ReadonlyMap<string, DeckHistoryState>,
  deckId: string,
): Map<string, DeckHistoryState> | null {
  const state = histories.get(deckId);
  if (!state) return null;
  const nextHistories = new Map(histories);
  nextHistories.set(deckId, { ...state, savedIndex: state.index });
  return nextHistories;
}

export function seedDeckHistoryInMap(
  histories: ReadonlyMap<string, DeckHistoryState>,
  deckId: string,
  initialManager: CalcManager,
  force = false,
): { nextHistories: Map<string, DeckHistoryState>; changed: boolean } {
  if (!force && histories.has(deckId)) {
    return { nextHistories: new Map(histories), changed: false };
  }
  const nextHistories = new Map(histories);
  nextHistories.set(deckId, {
    items: [cloneDeep(initialManager)],
    index: 0,
    savedIndex: 0,
  });
  return { nextHistories, changed: true };
}

export function deleteDeckHistories(
  histories: ReadonlyMap<string, DeckHistoryState>,
  deckIds: readonly string[],
): { nextHistories: Map<string, DeckHistoryState>; changed: boolean } {
  if (deckIds.length === 0) {
    return { nextHistories: new Map(histories), changed: false };
  }
  const nextHistories = new Map(histories);
  let changed = false;
  for (let i = 0; i < deckIds.length; i += 1) {
    if (nextHistories.delete(deckIds[i])) {
      changed = true;
    }
  }
  return { nextHistories, changed };
}
