import LZString from 'lz-string';
import ItemStock from '../item/itemStock';
import ShipStock from '../fleet/shipStock';
import SaveData from './saveData';

/** バックアップ通知の間隔 (1ヵ月) */
export const BACKUP_PROMPT_INTERVAL = 1000 * 60 * 60 * 24 * 30;

export interface BackupManualMeta {
  shipStockHasManual?: boolean;
  manualShipUniqueIds?: number[];
  itemStockHasManual?: boolean;
  manualItemIds?: number[];
}

export interface BackupPayloadInput {
  savedata: unknown;
  shipStock: readonly ShipStock[];
  itemStock: readonly ItemStock[];
  outputHistories: unknown;
  quests: unknown;
}

export interface BackupPayload extends BackupManualMeta {
  savedata: unknown;
  shipStock: string;
  itemStock: string;
  outputHistories: unknown;
  quests: unknown;
  ver: number;
}

export interface ParsedBackupData extends BackupManualMeta {
  ver?: number;
  savedata?: SaveData;
  shipStock?: string;
  itemStock?: string;
  outputHistories?: unknown;
  quests?: unknown;
}

/**
 * デフォルトのバックアップファイル名を生成する
 */
export function createDefaultBackupFileName(now = new Date()): string {
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `seiku-simulator-backup_${year}${month}${day}`;
}

/**
 * ユーザー入力のバックアップファイル名を安全な形式に正規化する
 */
export function resolveBackupFileName(name: string, now = new Date()): string {
  const sanitized = Array.from(name.trim())
    .map((char) => {
      const code = char.charCodeAt(0);
      if (code < 32 || '\\/:*?"<>|'.includes(char)) {
        return '_';
      }
      return char;
    })
    .join('')
    .replace(/^[. ]+|[. ]+$/g, '');
  if (!sanitized) {
    return createDefaultBackupFileName(now);
  }
  // Windows の予約デバイス名は拡張子付きでも保存できない
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(sanitized)) {
    return `_${sanitized}`;
  }
  return sanitized;
}

/**
 * バックアップペイロードを LZString (UTF-16) 形式で圧縮する
 */
export function compressBackupPayload(payload: BackupPayload): string {
  return LZString.compressToUTF16(JSON.stringify(payload));
}

/**
 * 圧縮済みバックアップ文字列を復号し、v1〜v4 の形式を検証して返す
 */
export function parseBackupText(compressedText: string): ParsedBackupData {
  const dataString = LZString.decompressFromUTF16(compressedText) ?? '{}';
  const data = JSON.parse(dataString);
  if (data && typeof data === 'object') {
    if (
      data.ver === 4
      && data.savedata
      && SaveData.IsSaveData(data.savedata as SaveData)
      && data.shipStock
      && data.itemStock
      && data.outputHistories
      && data.quests
    ) {
      // 艦隊 装備分析 戦果任務データチェック
      return data as ParsedBackupData;
    }
    if (
      data.ver === 3
      && data.savedata
      && SaveData.IsSaveData(data.savedata as SaveData)
      && data.shipStock
      && data.itemStock
      && data.outputHistories
    ) {
      // 艦隊 装備分析データチェック
      return data as ParsedBackupData;
    }
    if (
      data.ver === 2
      && data.savedata
      && SaveData.IsSaveData(data.savedata as SaveData)
      && data.shipStock
      && data.itemStock
    ) {
      // 艦隊 装備分析データチェック
      return data as ParsedBackupData;
    }
    if (SaveData.IsSaveData(data as SaveData)) {
      // セーブデータとして復元できるかチェック
      return data as ParsedBackupData;
    }
  }
  throw new Error('復号に失敗');
}

/**
 * セーブデータツリー内に編成ファイルが1件以上存在するかを判定する
 */
export function hasAnyBackupSaveData(saveData: SaveData): boolean {
  if (!saveData.isDirectory) {
    return true;
  }
  return saveData.childItems.some((v) => hasAnyBackupSaveData(v));
}

/**
 * 定期バックアップ通知を表示すべきかを判定する
 */
export function shouldShowAutoBackupPrompt(params: {
  hasTargetData: boolean;
  firstVisitedAt?: number;
  lastBackupCreatedAt?: number;
  lastBackupPromptAt?: number;
  now?: number;
}): boolean {
  if (!params.hasTargetData) {
    return false;
  }
  const now = params.now ?? Date.now();
  // 初回訪問から1か月未満は出さない。0 は機能追加前からの利用者なので対象外。
  const firstVisitedAt = params.firstVisitedAt ?? 0;
  if (firstVisitedAt && now - firstVisitedAt < BACKUP_PROMPT_INTERVAL) {
    return false;
  }
  const lastActionAt = Math.max(params.lastBackupCreatedAt ?? 0, params.lastBackupPromptAt ?? 0);
  return !lastActionAt || now - lastActionAt >= BACKUP_PROMPT_INTERVAL;
}

/**
 * 在籍艦娘・所持装備の手動更新（統計除外）状態をバックアップ用メタデータとして抽出する
 */
export function extractManualBackupMeta(
  shipStock: readonly ShipStock[],
  itemStock: readonly ItemStock[],
): BackupManualMeta {
  const manualShipUniqueIds: number[] = [];
  let shipStockHasManual = false;
  if (shipStock && shipStock.length) {
    for (let i = 0; i < shipStock.length; i += 1) {
      if (shipStock[i].isManualInput) {
        shipStockHasManual = true;
        if (Number.isFinite(shipStock[i].uniqueId) && shipStock[i].uniqueId > 0) {
          manualShipUniqueIds.push(shipStock[i].uniqueId);
        }
      }
    }
  }

  const manualItemIds: number[] = [];
  let itemStockHasManual = false;
  if (itemStock && itemStock.length) {
    for (let i = 0; i < itemStock.length; i += 1) {
      if (itemStock[i].isManualInput) {
        itemStockHasManual = true;
        if (Number.isFinite(itemStock[i].id) && itemStock[i].id > 0) {
          manualItemIds.push(itemStock[i].id);
        }
      }
    }
  }

  const meta: BackupManualMeta = {};
  if (shipStockHasManual) {
    meta.shipStockHasManual = true;
    meta.manualShipUniqueIds = manualShipUniqueIds;
  }
  if (itemStockHasManual) {
    meta.itemStockHasManual = true;
    meta.manualItemIds = manualItemIds;
  }
  return meta;
}

/**
 * 復元した在籍艦娘配列へバックアップ内の手動更新フラグを再適用する
 */
export function applyManualBackupMetaToShips(
  shipList: ShipStock[],
  meta?: BackupManualMeta,
): ShipStock[] {
  if (!meta) return shipList;
  const ids = Array.isArray(meta.manualShipUniqueIds)
    ? meta.manualShipUniqueIds.filter((v) => typeof v === 'number' && Number.isFinite(v))
    : [];
  const hasManual = !!meta.shipStockHasManual || ids.length > 0;
  if (!hasManual) {
    return shipList;
  }

  const idSet = new Set<number>(ids);
  let matched = false;
  for (let i = 0; i < shipList.length; i += 1) {
    if (idSet.has(shipList[i].uniqueId)) {
      shipList[i].isManualInput = true;
      matched = true;
    }
  }

  if (!matched && shipList.length > 0) {
    shipList[0].isManualInput = true;
  }
  return shipList;
}

/**
 * 復元した所持装備配列へバックアップ内の手動更新フラグを再適用する
 */
export function applyManualBackupMetaToItems(
  itemList: ItemStock[],
  meta?: BackupManualMeta,
): ItemStock[] {
  if (!meta) return itemList;
  const ids = Array.isArray(meta.manualItemIds)
    ? meta.manualItemIds.filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0)
    : [];
  const hasManual = !!meta.itemStockHasManual || ids.length > 0;
  if (!hasManual) {
    return itemList;
  }

  const idSet = new Set<number>(ids);
  const matchedIds = new Set<number>();
  for (let i = 0; i < itemList.length; i += 1) {
    if (idSet.has(itemList[i].id)) {
      itemList[i].isManualInput = true;
      matchedIds.add(itemList[i].id);
    }
  }

  // 手動で所持数0にクリアして艦隊分析コードから消えた装備を忠実に復元
  for (let i = 0; i < ids.length; i += 1) {
    const id = ids[i];
    if (!matchedIds.has(id)) {
      const zeroStock = new ItemStock(id);
      zeroStock.isManualInput = true;
      itemList.push(zeroStock);
      matchedIds.add(id);
    }
  }

  if (matchedIds.size === 0 && itemList.length > 0) {
    itemList[0].isManualInput = true;
  }
  return itemList;
}

/**
 * バックアップ出力用ペイロードを構築する（統計用 userId は含めない）
 */
export function buildBackupPayload(input: BackupPayloadInput): BackupPayload {
  const shipStocks = input.shipStock ? Array.from(input.shipStock) : [];
  const itemStocks = input.itemStock ? Array.from(input.itemStock) : [];
  const manualMeta = extractManualBackupMeta(shipStocks, itemStocks);
  return {
    savedata: input.savedata,
    shipStock: ShipStock.createFleetAnalyticsCode(shipStocks),
    itemStock: ItemStock.createFleetAnalyticsCode(itemStocks),
    outputHistories: input.outputHistories,
    quests: input.quests,
    ver: 4,
    ...manualMeta,
  };
}
