import type CalcManager from '../calcManager';
import SaveData from './saveData';

export interface FolderRecord {
  id: string;
  parentId: string | null;
  name: string;
  color: string;
  order: number;
  isReadonly: boolean;
  editedDate: number;
}

export interface DeckRecord {
  id: string;
  folderId: string | null;
  name: string;
  remarks: string;
  manager: string;
  color: string;
  order: number;
  isUnsaved: boolean;
  isExternal: boolean;
  editedDate: number;
}

export interface SaveDataUiState {
  openFolderIds: string[];
  activeDeckIds: string[];
  mainDeckId: string | null;
  selectedNodeId: string | null;
}

export interface DeckHistoryState {
  items: CalcManager[];
  index: number;
  savedIndex: number;
}

const DEFAULT_WORLD_FOLDERS = [
  '1: 鎮守府海域',
  '2: 南西諸島海域',
  '3: 北方海域',
  '4: 西方海域',
  '5: 南方海域',
  '6: 中部海域',
  '7: 南西海域',
];

function createUniqueId(usedIds: Set<string>, preferred?: string): string {
  if (preferred && preferred !== 'root' && !usedIds.has(preferred)) {
    usedIds.add(preferred);
    return preferred;
  }
  let candidate = `${Date.now().toString(16)}${Math.floor(Math.random() * 100000)}`;
  while (candidate === 'root' || usedIds.has(candidate)) {
    candidate = `${Date.now().toString(16)}${Math.floor(Math.random() * 1000000)}`;
  }
  usedIds.add(candidate);
  return candidate;
}

/**
 * 旧 nameSortChild と同一の数値ゼロパディング自然順比較
 */
export function naturalCompareName(a: string, b: string): number {
  const sa = String(a).replace(/(\d+)/g, (m) => m.padStart(30, '0'));
  const sb = String(b).replace(/(\d+)/g, (m) => m.padStart(30, '0'));
  if (sa < sb) return -1;
  return sa > sb ? 1 : 0;
}

/**
 * 初期フォルダー群（「保存されたデータ」＋第 1〜7 海域）を生成する
 */
export function createInitialFolderRecords(now = Date.now()): FolderRecord[] {
  const usedIds = new Set<string>();
  const rootFolderId = createUniqueId(usedIds);
  const records: FolderRecord[] = [
    {
      id: rootFolderId,
      parentId: null,
      name: '保存されたデータ',
      color: 'yellow lighten-1',
      order: 0,
      isReadonly: true,
      editedDate: now,
    },
  ];

  DEFAULT_WORLD_FOLDERS.forEach((name, idx) => {
    records.push({
      id: createUniqueId(usedIds),
      parentId: rootFolderId,
      name,
      color: 'yellow lighten-1',
      order: idx * 10,
      isReadonly: false,
      editedDate: now,
    });
  });

  return records;
}

/**
 * 循環移動防止: candidateParentId が movingFolderId 自身またはその子孫かどうか判定する
 */
export function isDescendantFolder(
  folders: readonly FolderRecord[],
  candidateParentId: string | null,
  movingFolderId: string,
): boolean {
  if (!candidateParentId) return false;
  if (candidateParentId === movingFolderId) return true;

  const parentMap = new Map<string, string | null>();
  for (let i = 0; i < folders.length; i += 1) {
    parentMap.set(folders[i].id, folders[i].parentId);
  }

  let cursor: string | null = candidateParentId;
  const visited = new Set<string>();
  while (cursor) {
    if (cursor === movingFolderId) return true;
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = parentMap.get(cursor) ?? null;
  }
  return false;
}

/**
 * 指定フォルダー自身と配下の全サブフォルダー ID を列挙する
 */
export function collectSubtreeFolderIds(
  folders: readonly FolderRecord[],
  rootFolderId: string,
): string[] {
  const result: string[] = [];
  const visited = new Set<string>();
  const walk = (folderId: string): void => {
    if (visited.has(folderId)) return;
    visited.add(folderId);
    result.push(folderId);
    for (let i = 0; i < folders.length; i += 1) {
      if (folders[i].parentId === folderId) {
        walk(folders[i].id);
      }
    }
  };
  walk(rootFolderId);
  return result;
}

/**
 * manager JSON 文字列から最終戦闘マスの海域 ID（area）を取得する
 */
export function getDeckLastBattleArea(managerJson: string): number {
  if (!managerJson) return 0;
  try {
    const parsed = JSON.parse(managerJson) as {
      battleInfo?: { fleets?: Array<{ area?: number }> };
    };
    const fleets = parsed?.battleInfo?.fleets;
    if (!Array.isArray(fleets) || fleets.length === 0) return 0;
    const area = Number(fleets[fleets.length - 1]?.area ?? 0);
    return Number.isFinite(area) && area > 0 ? area : 0;
  } catch {
    return 0;
  }
}

/**
 * 海域 ID（例: 55, 623）を表示用ラベル（例: #5-5, #E-3）へ整形する
 */
export function formatBattleAreaLabel(area: number): string {
  if (!Number.isFinite(area) || area <= 0) return '';
  const world = Math.floor(area / 10);
  return `#${world > 40 ? 'E' : world}-${area % 10}`;
}

/**
 * 旧 SaveData インスタンスの既存シリアライザを再利用して manager JSON 文字列を生成する
 */
export function serializeCalcManagerToString(calcManager: CalcManager, deckId?: string): string {
  const temp = new SaveData(deckId);
  temp.tempData = [calcManager];
  temp.tempIndex = 0;
  temp.saveManagerData();
  return temp.manager;
}

/**
 * 旧 SaveData ツリー（またはプレーン JSON）を新フラット構造（folders / decks / uiState）へ変換する
 */
export function flattenSaveDataTree(root: SaveData): {
  folders: FolderRecord[];
  decks: DeckRecord[];
  uiState: SaveDataUiState;
} {
  const folders: FolderRecord[] = [];
  const decks: DeckRecord[] = [];
  const openFolderIds: string[] = [];
  const activeEntries: Array<{ id: string; activeOrder: number; seq: number }> = [];
  let mainDeckId: string | null = null;
  let selectedNodeId: string | null = null;
  const usedIds = new Set<string>();
  let activeSeq = 0;

  const walk = (children: readonly SaveData[] | undefined, parentId: string | null): void => {
    if (!children || !children.length) return;
    const sorted = children.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    for (let i = 0; i < sorted.length; i += 1) {
      const node = sorted[i];
      const id = createUniqueId(usedIds, node.id);
      const isRootChild = parentId === null;
      const isDirectory = !!node.isDirectory;
      const editedDate = typeof node.editedDate === 'number' && Number.isFinite(node.editedDate)
        ? node.editedDate
        : Date.now();

      if (isDirectory) {
        const isReadonly = isRootChild ? (node.isReadonly || node.name === '保存されたデータ' || i === 0) : !!node.isReadonly;
        folders.push({
          id,
          parentId,
          name: node.name ?? '無題フォルダー',
          color: node.color || 'yellow lighten-1',
          order: i * 10,
          isReadonly,
          editedDate,
        });
        if (node.isOpen || (isRootChild && isReadonly)) {
          openFolderIds.push(id);
        }
        if (node.selected) {
          selectedNodeId = id;
        }
        walk(node.childItems, id);
      } else {
        const isExternal = !!node.isExternal || node.name === '外部データ';
        // 旧 SaveData.getMinifyData() は isUnsaved を保存しないため、ルート直下のファイルは未保存扱いとする
        const isUnsaved = isRootChild ? true : !!node.isUnsaved;
        decks.push({
          id,
          folderId: parentId,
          name: node.name ?? '無題',
          remarks: node.remarks ?? '',
          manager: node.manager ?? '',
          color: node.color || 'blue lighten-3',
          order: i * 10,
          isUnsaved,
          isExternal,
          editedDate,
        });

        if (node.isActive || (isRootChild && isUnsaved)) {
          activeEntries.push({
            id,
            activeOrder: node.activeOrder ?? 0,
            seq: activeSeq,
          });
          activeSeq += 1;
        }
        if (node.isMain && !mainDeckId) {
          mainDeckId = id;
        }
        if (node.selected) {
          selectedNodeId = id;
        }
      }
    }
  };

  walk(root.childItems, null);

  activeEntries.sort((a, b) => a.activeOrder - b.activeOrder || a.seq - b.seq);
  const activeDeckIds = activeEntries.map((entry) => entry.id);

  return {
    folders,
    decks,
    uiState: {
      openFolderIds,
      activeDeckIds,
      mainDeckId,
      selectedNodeId,
    },
  };
}

/**
 * 新フラット構造（folders / decks / uiState）から旧 SaveData ツリーを再構築する
 * バックアップ JSON（ver: 4）互換出力などに使用する
 */
export function buildSaveDataTree(
  folders: readonly FolderRecord[],
  decks: readonly DeckRecord[],
  uiState?: Partial<SaveDataUiState>,
): SaveData {
  const root = new SaveData('root');
  root.isDirectory = true;
  root.isReadonly = true;
  root.isOpen = true;
  root.isUnsaved = false;

  const openSet = new Set(uiState?.openFolderIds ?? []);
  const activeOrderMap = new Map<string, number>();
  (uiState?.activeDeckIds ?? []).forEach((id, idx) => {
    activeOrderMap.set(id, idx * 10);
  });
  const mainDeckId = uiState?.mainDeckId ?? null;
  const selectedNodeId = uiState?.selectedNodeId ?? null;

  const folderNodeMap = new Map<string, SaveData>();
  const folderRecordMap = new Map<string, FolderRecord>();
  for (let i = 0; i < folders.length; i += 1) {
    const rec = folders[i];
    folderRecordMap.set(rec.id, rec);
    const node = new SaveData(rec.id);
    node.name = rec.name;
    node.isDirectory = true;
    node.isReadonly = rec.isReadonly;
    node.isUnsaved = false;
    node.isOpen = openSet.has(rec.id);
    node.selected = rec.id === selectedNodeId;
    node.color = rec.color || 'yellow lighten-1';
    node.order = rec.order;
    node.editedDate = rec.editedDate;
    folderNodeMap.set(rec.id, node);
  }

  let primaryFolderNode: SaveData | undefined;
  const sortedFolders = folders.slice().sort((a, b) => a.order - b.order);
  for (let i = 0; i < sortedFolders.length; i += 1) {
    const rec = sortedFolders[i];
    const node = folderNodeMap.get(rec.id)!;
    if (rec.parentId === null) {
      root.childItems.push(node);
      if (!primaryFolderNode && rec.isReadonly) {
        primaryFolderNode = node;
      }
    } else if (folderNodeMap.has(rec.parentId) && !isDescendantFolder(folders, rec.parentId, rec.id)) {
      folderNodeMap.get(rec.parentId)!.childItems.push(node);
    } else {
      root.childItems.push(node);
    }
  }

  if (!primaryFolderNode) {
    primaryFolderNode = root.childItems.find((child) => child.isDirectory);
  }

  const sortedDecks = decks.slice().sort((a, b) => a.order - b.order);
  for (let i = 0; i < sortedDecks.length; i += 1) {
    const rec = sortedDecks[i];
    const node = new SaveData(rec.id);
    node.name = rec.name;
    node.remarks = rec.remarks;
    node.manager = rec.manager;
    node.isDirectory = false;
    node.isUnsaved = rec.isUnsaved;
    node.isExternal = rec.isExternal;
    node.isActive = activeOrderMap.has(rec.id);
    node.activeOrder = activeOrderMap.get(rec.id) ?? 0;
    node.isMain = rec.id === mainDeckId;
    node.selected = rec.id === selectedNodeId;
    node.color = rec.color || 'blue lighten-3';
    node.order = rec.order;
    node.editedDate = rec.editedDate;

    if (rec.folderId === null) {
      root.childItems.push(node);
    } else if (folderNodeMap.has(rec.folderId) && folderRecordMap.has(rec.folderId)) {
      folderNodeMap.get(rec.folderId)!.childItems.push(node);
    } else if (primaryFolderNode) {
      primaryFolderNode.childItems.push(node);
    } else {
      root.childItems.push(node);
    }
  }

  // 再帰ソート
  const sortRecursive = (node: SaveData): void => {
    node.childItems.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (let i = 0; i < node.childItems.length; i += 1) {
      sortRecursive(node.childItems[i]);
    }
  };
  sortRecursive(root);

  return root;
}

/**
 * サブツリー（v1 引き継ぎデータ等）を既存 ID と衝突しない新規 ID で
 * 指定親フォルダー配下へ追加するためのフラットレコード群へ変換する
 */
export function flattenSubtreeUnderParent(
  subtreeRoot: SaveData,
  parentFolderId: string | null,
  existingIds: ReadonlySet<string>,
  orderStart = 0,
): { folders: FolderRecord[]; decks: DeckRecord[]; rootFolderId: string } {
  const usedIds = new Set<string>(existingIds);
  const folders: FolderRecord[] = [];
  const decks: DeckRecord[] = [];

  const rootFolderId = createUniqueId(usedIds, subtreeRoot.id);
  const rootEdited = typeof subtreeRoot.editedDate === 'number' && Number.isFinite(subtreeRoot.editedDate)
    ? subtreeRoot.editedDate
    : Date.now();

  folders.push({
    id: rootFolderId,
    parentId: parentFolderId,
    name: subtreeRoot.name || '引き継ぎデータ',
    color: subtreeRoot.color || 'yellow lighten-1',
    order: orderStart,
    isReadonly: false,
    editedDate: rootEdited,
  });

  const walk = (children: readonly SaveData[] | undefined, currentParentId: string): void => {
    if (!children || !children.length) return;
    const sorted = children.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    for (let i = 0; i < sorted.length; i += 1) {
      const node = sorted[i];
      const id = createUniqueId(usedIds, node.id);
      const editedDate = typeof node.editedDate === 'number' && Number.isFinite(node.editedDate)
        ? node.editedDate
        : Date.now();

      if (node.isDirectory) {
        folders.push({
          id,
          parentId: currentParentId,
          name: node.name || '無題フォルダー',
          color: node.color || 'yellow lighten-1',
          order: i * 10,
          isReadonly: false,
          editedDate,
        });
        walk(node.childItems, id);
      } else {
        decks.push({
          id,
          folderId: currentParentId,
          name: node.name || '無題',
          remarks: node.remarks ?? '',
          manager: node.manager ?? '',
          color: node.color || 'blue lighten-3',
          order: i * 10,
          isUnsaved: false,
          isExternal: false,
          editedDate,
        });
      }
    }
  };

  walk(subtreeRoot.childItems, rootFolderId);

  return {
    folders,
    decks,
    rootFolderId,
  };
}
