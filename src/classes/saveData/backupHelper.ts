import ItemStock from '../item/itemStock';
import ShipStock from '../fleet/shipStock';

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
