import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type ShipStock from '@/classes/fleet/shipStock';

const MAX_HISTORY_STEPS = 50;

export const useAreaManagerStore = defineStore('areaManager', () => {
  /** 現在の配備先札番号（1..areaCount） */
  const activeTargetArea = ref(1);
  /** ボード表示モード */
  const viewMode = ref<'grid' | 'focus'>('grid');
  /** プール行クリック時の動作 */
  const clickMode = ref<'assign' | 'select'>('select');

  /** プール側で複数選択中の stockIndex */
  const selectedPoolIndices = ref<Set<number>>(new Set());
  /** ボード側で複数選択中の stockIndex */
  const selectedBoardIndices = ref<Set<number>>(new Set());

  /** HTML5 D&D 共有状態（HMR 分断防止のため Pinia に保持） */
  const draggingStockIndices = ref<number[]>([]);
  /** ドラッグ開始元のペイン */
  const draggingSource = ref<'pool' | 'board' | null>(null);
  /** -1: 非ドラッグ、0: 未割当から、1..N: 札から */
  const draggingFromArea = ref(-1);
  /** null: 対象なし、0: 解除ドロップゾーン、1..N: 札 */
  const dragOverArea = ref<number | null>(null);

  /** Undo / Redo スナップショット（各艦娘の area 配列のみを軽量保持） */
  const undoStack = shallowRef<number[][]>([]);
  const redoStack = shallowRef<number[][]>([]);
  const lastFingerprint = ref('');
  const lastAreasSignature = ref('');

  const canUndo = computed(() => undoStack.value.length > 0);
  const canRedo = computed(() => redoStack.value.length > 0);
  const isDragging = computed(() => draggingStockIndices.value.length > 0);

  function setActiveTargetArea(area: number, maxArea: number): void {
    if (!Number.isFinite(maxArea) || maxArea <= 0) {
      activeTargetArea.value = 0;
      return;
    }
    if (!Number.isFinite(area)) {
      activeTargetArea.value = 1;
      return;
    }
    const clamped = Math.min(Math.floor(maxArea), Math.max(1, Math.floor(area)));
    activeTargetArea.value = clamped;
  }

  function clearHistory(): void {
    undoStack.value = [];
    redoStack.value = [];
  }

  function clearPoolSelection(): void {
    if (selectedPoolIndices.value.size > 0) {
      selectedPoolIndices.value = new Set();
    }
  }

  function clearBoardSelection(): void {
    if (selectedBoardIndices.value.size > 0) {
      selectedBoardIndices.value = new Set();
    }
  }

  function clearAllSelections(): void {
    clearPoolSelection();
    clearBoardSelection();
  }

  function pruneSelections(stockIndices: readonly number[]): void {
    if (!stockIndices.length) return;
    if (selectedPoolIndices.value.size > 0) {
      let changed = false;
      const next = new Set(selectedPoolIndices.value);
      for (let i = 0; i < stockIndices.length; i += 1) {
        if (next.delete(stockIndices[i])) changed = true;
      }
      if (changed) selectedPoolIndices.value = next;
    }
    if (selectedBoardIndices.value.size > 0) {
      let changed = false;
      const next = new Set(selectedBoardIndices.value);
      for (let i = 0; i < stockIndices.length; i += 1) {
        if (next.delete(stockIndices[i])) changed = true;
      }
      if (changed) selectedBoardIndices.value = next;
    }
  }

  function markExpectedAreas(stocks: readonly ShipStock[]): void {
    lastAreasSignature.value = stocks.map((s) => s.area).join(',');
  }

  function syncStockFingerprint(fingerprint: string, areasSignature?: string): void {
    if (!lastFingerprint.value) {
      lastFingerprint.value = fingerprint;
      if (areasSignature !== undefined) lastAreasSignature.value = areasSignature;
      return;
    }
    if (lastFingerprint.value !== fingerprint) {
      lastFingerprint.value = fingerprint;
      if (areasSignature !== undefined) lastAreasSignature.value = areasSignature;
      clearHistory();
      clearAllSelections();
      endDrag();
      return;
    }
    if (areasSignature !== undefined) {
      if (lastAreasSignature.value && lastAreasSignature.value !== areasSignature) {
        lastAreasSignature.value = areasSignature;
        clearHistory();
      } else {
        lastAreasSignature.value = areasSignature;
      }
    }
  }

  function recordSnapshotBeforeEdit(stocks: readonly ShipStock[], fingerprint: string): void {
    const snapshot = stocks.map((s) => s.area);
    const nextUndo = undoStack.value.slice();
    nextUndo.push(snapshot);
    if (nextUndo.length > MAX_HISTORY_STEPS) {
      nextUndo.shift();
    }
    undoStack.value = nextUndo;
    redoStack.value = [];
    lastFingerprint.value = fingerprint;
  }

  function popUndo(currentAreas: number[]): number[] | null {
    if (!undoStack.value.length) return null;
    const nextUndo = undoStack.value.slice();
    const target = nextUndo.pop() ?? null;
    undoStack.value = nextUndo;
    if (!target) return null;
    const nextRedo = redoStack.value.slice();
    nextRedo.push(currentAreas);
    if (nextRedo.length > MAX_HISTORY_STEPS) {
      nextRedo.shift();
    }
    redoStack.value = nextRedo;
    return target;
  }

  function popRedo(currentAreas: number[]): number[] | null {
    if (!redoStack.value.length) return null;
    const nextRedo = redoStack.value.slice();
    const target = nextRedo.pop() ?? null;
    redoStack.value = nextRedo;
    if (!target) return null;
    const nextUndo = undoStack.value.slice();
    nextUndo.push(currentAreas);
    if (nextUndo.length > MAX_HISTORY_STEPS) {
      nextUndo.shift();
    }
    undoStack.value = nextUndo;
    return target;
  }

  function togglePoolSelection(stockIndex: number): void {
    const next = new Set(selectedPoolIndices.value);
    if (next.has(stockIndex)) next.delete(stockIndex);
    else next.add(stockIndex);
    selectedPoolIndices.value = next;
  }

  function toggleBoardSelection(stockIndex: number): void {
    const next = new Set(selectedBoardIndices.value);
    if (next.has(stockIndex)) next.delete(stockIndex);
    else next.add(stockIndex);
    selectedBoardIndices.value = next;
  }

  function startDrag(stockIndices: number[], fromArea: number, source: 'pool' | 'board'): void {
    draggingStockIndices.value = stockIndices.slice();
    draggingFromArea.value = fromArea;
    draggingSource.value = source;
    dragOverArea.value = null;
  }

  function setDragOver(area: number | null): void {
    dragOverArea.value = area;
  }

  function endDrag(): void {
    draggingStockIndices.value = [];
    draggingFromArea.value = -1;
    draggingSource.value = null;
    dragOverArea.value = null;
  }

  return {
    activeTargetArea,
    viewMode,
    clickMode,
    selectedPoolIndices,
    selectedBoardIndices,
    draggingStockIndices,
    draggingSource,
    draggingFromArea,
    dragOverArea,
    canUndo,
    canRedo,
    isDragging,
    setActiveTargetArea,
    clearHistory,
    clearPoolSelection,
    clearBoardSelection,
    clearAllSelections,
    pruneSelections,
    markExpectedAreas,
    syncStockFingerprint,
    recordSnapshotBeforeEdit,
    popUndo,
    popRedo,
    togglePoolSelection,
    toggleBoardSelection,
    startDrag,
    setDragOver,
    endDrag,
  };
});
