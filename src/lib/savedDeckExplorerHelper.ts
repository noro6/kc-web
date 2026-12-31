import {
  formatBattleAreaLabel,
  isDescendantFolder,
  naturalCompareName,
  type DeckRecord,
  type FolderRecord,
} from '@/classes/saveData/saveDataRecord';

export type ExplorerSortKey = 'order' | 'name' | 'editedDate' | 'area';
export type ExplorerSortDir = 'asc' | 'desc';
export type ExplorerViewMode = 'list' | 'grid';
export type ExplorerScope = 'folder' | 'all' | 'unsaved' | 'external';

export interface DeckPreviewSummary {
  area: number;
  areaLabel: string;
  shipIds: number[];
  shipCount: number;
  hasAirbase: boolean;
  isUnion: boolean;
}

export interface FolderItemCounts {
  directFolders: number;
  directDecks: number;
  totalDecks: number;
}

const EMPTY_PREVIEW: DeckPreviewSummary = {
  area: 0,
  areaLabel: '',
  shipIds: [],
  shipCount: 0,
  hasAirbase: false,
  isUnion: false,
};

interface RawShipLike {
  i?: unknown;
  data?: { id?: unknown };
  ac?: unknown;
}

interface RawItemLike {
  i?: unknown;
  data?: { id?: unknown };
}

interface RawManagerLike {
  battleInfo?: { fleets?: Array<{ area?: unknown }> };
  fleetInfo?: {
    isUnion?: unknown;
    fleets?: Array<{ ships?: RawShipLike[] }>;
  };
  airbaseInfo?: {
    airbases?: Array<{ items?: RawItemLike[] }>;
  };
}

function readPositiveId(value: unknown): number {
  const num = Math.floor(Number(value));
  return Number.isFinite(num) && num > 0 ? num : 0;
}

/**
 * 保存済み編成 JSON（manager）から一覧カード・表プレビュー用の軽量サマリーを抽出する
 */
export function extractDeckPreviewSummary(managerJson: string): DeckPreviewSummary {
  if (!managerJson) return EMPTY_PREVIEW;
  try {
    const parsed = JSON.parse(managerJson) as RawManagerLike;
    if (!parsed || typeof parsed !== 'object') return EMPTY_PREVIEW;

    const battleFleets = parsed.battleInfo?.fleets;
    let area = 0;
    if (Array.isArray(battleFleets) && battleFleets.length > 0) {
      const rawArea = Number(battleFleets[battleFleets.length - 1]?.area ?? 0);
      area = Number.isFinite(rawArea) && rawArea > 0 ? rawArea : 0;
    }

    const isUnion = Boolean(parsed.fleetInfo?.isUnion);
    const fleets = Array.isArray(parsed.fleetInfo?.fleets) ? parsed.fleetInfo!.fleets! : [];
    const targetFleetCount = isUnion ? Math.min(2, fleets.length) : Math.min(1, fleets.length);

    const shipIds: number[] = [];
    let shipCount = 0;
    for (let f = 0; f < targetFleetCount; f += 1) {
      const ships = fleets[f]?.ships;
      if (!Array.isArray(ships)) continue;
      for (let s = 0; s < ships.length; s += 1) {
        const entry = ships[s];
        if (!entry || typeof entry !== 'object') continue;
        const id = readPositiveId(entry.i ?? entry.data?.id);
        if (id > 0) {
          shipCount += 1;
          if (shipIds.length < 12) {
            shipIds.push(id);
          }
        }
      }
    }

    let hasAirbase = false;
    const airbases = parsed.airbaseInfo?.airbases;
    if (Array.isArray(airbases)) {
      for (let a = 0; a < airbases.length && !hasAirbase; a += 1) {
        const items = airbases[a]?.items;
        if (!Array.isArray(items)) continue;
        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          if (!item || typeof item !== 'object') continue;
          if (readPositiveId(item.i ?? item.data?.id) > 0) {
            hasAirbase = true;
            break;
          }
        }
      }
    }

    return {
      area,
      areaLabel: formatBattleAreaLabel(area),
      shipIds,
      shipCount,
      hasAirbase,
      isUnion,
    };
  } catch {
    return EMPTY_PREVIEW;
  }
}

/**
 * ルートから指定フォルダーまでのパンくずリストを返す（循環ガード付き）
 */
export function buildFolderBreadcrumbs(
  folders: readonly FolderRecord[],
  folderId: string | null,
): FolderRecord[] {
  if (!folderId) return [];
  const folderMap = new Map<string, FolderRecord>();
  for (let i = 0; i < folders.length; i += 1) {
    folderMap.set(folders[i].id, folders[i]);
  }

  const trail: FolderRecord[] = [];
  const visited = new Set<string>();
  let cursor: string | null = folderId;
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const current = folderMap.get(cursor);
    if (!current) break;
    trail.unshift(current);
    cursor = current.parentId;
  }
  return trail;
}

/**
 * 各フォルダーの直下フォルダー数・直下編成数・配下合計編成数を集計する
 */
export function collectFolderItemCounts(
  folders: readonly FolderRecord[],
  decks: readonly DeckRecord[],
): Map<string, FolderItemCounts> {
  const childFoldersMap = new Map<string, string[]>();
  const directDeckCountMap = new Map<string, number>();

  for (let i = 0; i < folders.length; i += 1) {
    const f = folders[i];
    if (f.parentId !== null) {
      const list = childFoldersMap.get(f.parentId);
      if (list) list.push(f.id);
      else childFoldersMap.set(f.parentId, [f.id]);
    }
  }

  for (let i = 0; i < decks.length; i += 1) {
    const d = decks[i];
    if (d.folderId !== null) {
      directDeckCountMap.set(d.folderId, (directDeckCountMap.get(d.folderId) ?? 0) + 1);
    }
  }

  const memo = new Map<string, number>();
  const visiting = new Set<string>();

  const countTotalDecks = (folderId: string): number => {
    const cached = memo.get(folderId);
    if (cached !== undefined) return cached;
    if (visiting.has(folderId)) return 0;

    visiting.add(folderId);
    let total = directDeckCountMap.get(folderId) ?? 0;
    const children = childFoldersMap.get(folderId);
    if (children) {
      for (let i = 0; i < children.length; i += 1) {
        total += countTotalDecks(children[i]);
      }
    }
    visiting.delete(folderId);
    memo.set(folderId, total);
    return total;
  };

  const result = new Map<string, FolderItemCounts>();
  for (let i = 0; i < folders.length; i += 1) {
    const id = folders[i].id;
    result.set(id, {
      directFolders: childFoldersMap.get(id)?.length ?? 0,
      directDecks: directDeckCountMap.get(id) ?? 0,
      totalDecks: countTotalDecks(id),
    });
  }
  return result;
}

/**
 * 編成が検索キーワードに一致するか判定する（編成名・補足メモ・海域ラベル・親パス）
 */
export function matchesDeckSearch(
  deck: DeckRecord,
  summary: DeckPreviewSummary,
  normalizedQuery: string,
  folderPath = '',
): boolean {
  if (!normalizedQuery) return true;
  if (deck.name.toLowerCase().includes(normalizedQuery)) return true;
  if (deck.remarks.toLowerCase().includes(normalizedQuery)) return true;
  if (summary.areaLabel && summary.areaLabel.toLowerCase().includes(normalizedQuery)) return true;
  if (folderPath && folderPath.toLowerCase().includes(normalizedQuery)) return true;
  return false;
}

/**
 * フォルダー配列をソートする（area 指定時は自然順へフォールバック）
 */
export function sortFolders(
  folders: readonly FolderRecord[],
  sortKey: ExplorerSortKey,
  sortDir: ExplorerSortDir,
): FolderRecord[] {
  const factor = sortDir === 'asc' ? 1 : -1;
  return folders.slice().sort((a, b) => {
    let cmp: number;
    if (sortKey === 'order') {
      cmp = a.order - b.order;
    } else if (sortKey === 'editedDate') {
      cmp = (a.editedDate || 0) - (b.editedDate || 0);
    } else {
      cmp = naturalCompareName(a.name, b.name);
    }
    if (cmp !== 0) return cmp * factor;
    return naturalCompareName(a.name, b.name);
  });
}

/**
 * 編成配列をソートする（海域順では area === 0 の編成を常に末尾へ固定する）
 */
export function sortDecks(
  decks: readonly DeckRecord[],
  summaryMap: ReadonlyMap<string, DeckPreviewSummary>,
  sortKey: ExplorerSortKey,
  sortDir: ExplorerSortDir,
): DeckRecord[] {
  const factor = sortDir === 'asc' ? 1 : -1;
  return decks.slice().sort((a, b) => {
    if (sortKey === 'area') {
      const areaA = summaryMap.get(a.id)?.area ?? 0;
      const areaB = summaryMap.get(b.id)?.area ?? 0;
      if (areaA === 0 && areaB === 0) return naturalCompareName(a.name, b.name);
      if (areaA === 0) return 1;
      if (areaB === 0) return -1;
      if (areaA !== areaB) return (areaA - areaB) * factor;
      return naturalCompareName(a.name, b.name);
    }
    let cmp: number;
    if (sortKey === 'order') {
      cmp = a.order - b.order;
    } else if (sortKey === 'editedDate') {
      cmp = (a.editedDate || 0) - (b.editedDate || 0);
    } else {
      cmp = naturalCompareName(a.name, b.name);
    }
    if (cmp !== 0) return cmp * factor;
    return naturalCompareName(a.name, b.name);
  });
}

/**
 * 複数選択の移動対象を簡約・検証する純粋関数：
 * - 読取専用フォルダーを除外
 * - 移動先が自身または子孫となる循環移動フォルダーを除外
 * - 既に移動先直下にある項目を除外
 * - 移動対象の祖先フォルダーが同時選択されている子フォルダー・子編成を二重移動対象から除外
 */
export function filterMovableSelection(
  folders: readonly FolderRecord[],
  decks: readonly DeckRecord[],
  folderIds: readonly string[],
  deckIds: readonly string[],
  destFolderId: string,
): { folderIds: string[]; deckIds: string[] } {
  const folderMap = new Map<string, FolderRecord>();
  for (let i = 0; i < folders.length; i += 1) {
    folderMap.set(folders[i].id, folders[i]);
  }
  if (!folderMap.has(destFolderId)) {
    return { folderIds: [], deckIds: [] };
  }

  const uniqueFolderIds = Array.from(new Set(folderIds));
  const validFolderIds = uniqueFolderIds.filter((id) => {
    const f = folderMap.get(id);
    if (!f || f.isReadonly) return false;
    if (isDescendantFolder(folders, destFolderId, id)) return false;
    return true;
  });

  // 親フォルダーが同時に移動集合へ含まれている場合、その子孫フォルダーは親ごと移動する
  const validFolderSet = new Set(validFolderIds);
  const topFolderIds = validFolderIds.filter((id) => {
    const f = folderMap.get(id);
    if (!f) return false;
    let cursor = f.parentId;
    const visited = new Set<string>([id]);
    while (cursor && !visited.has(cursor)) {
      if (validFolderSet.has(cursor)) return false;
      visited.add(cursor);
      cursor = folderMap.get(cursor)?.parentId ?? null;
    }
    return true;
  });

  // 移動対象の祖先フォルダー配下にある編成を判定（これらは親フォルダーごと移動するため個別移動しない）
  const topFolderSet = new Set(topFolderIds);
  const isInsideMovingFolder = (folderId: string | null): boolean => {
    let cursor = folderId;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor)) {
      if (topFolderSet.has(cursor)) return true;
      visited.add(cursor);
      cursor = folderMap.get(cursor)?.parentId ?? null;
    }
    return false;
  };

  // 実際に移動が必要なフォルダー（既に destFolderId 直下のものは除く）
  const movableFolderIds = topFolderIds.filter((id) => folderMap.get(id)?.parentId !== destFolderId);

  const deckMap = new Map<string, DeckRecord>();
  for (let i = 0; i < decks.length; i += 1) {
    deckMap.set(decks[i].id, decks[i]);
  }

  const movableDeckIds = Array.from(new Set(deckIds)).filter((id) => {
    const d = deckMap.get(id);
    if (!d) return false;
    if (d.folderId === destFolderId) return false;
    if (isInsideMovingFolder(d.folderId)) return false;
    return true;
  });

  return {
    folderIds: movableFolderIds,
    deckIds: movableDeckIds,
  };
}
