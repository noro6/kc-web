import Convert, { type OldShipStockJson } from '@/classes/convert';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';
import type SaveData from '@/classes/saveData/saveData';

/**
 * 旧制空権シミュレータ (v1) の localStorage `presets` JSON 文字列を解析する。
 * 非空配列のみ返し、空・配列以外・JSON 破損時は null を返す。
 */
export function parseLegacyV1Presets(raw: string | null): string[][] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const valid = parsed.filter((entry): entry is string[] => Array.isArray(entry));
    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  }
}

/**
 * 旧制空権シミュレータ (v1) の localStorage `setting` JSON 文字列を解析する。
 */
export function parseLegacyV1Setting(raw: string | null): { presetFolders: [] } | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
    return parsed as { presetFolders: [] };
  } catch {
    return undefined;
  }
}

/**
 * 旧制空権シミュレータ (v1) の localStorage `shipStock` / `planeStock` JSON 文字列を解析する。
 */
export function parseLegacyV1Stocks(
  shipRaw: string | null,
  itemRaw: string | null,
): { shipStocks: OldShipStockJson[]; itemStocks: ItemStock[]; hasAnyStock: boolean } {
  let shipStocks: OldShipStockJson[] = [];
  let itemStocks: ItemStock[] = [];

  if (shipRaw) {
    try {
      const parsed = JSON.parse(shipRaw) as unknown;
      if (Array.isArray(parsed)) {
        shipStocks = parsed.filter(
          (entry): entry is OldShipStockJson =>
            Boolean(entry)
            && typeof entry === 'object'
            && !Array.isArray(entry)
            && Array.isArray((entry as { details?: unknown }).details),
        );
      }
    } catch {
      shipStocks = [];
    }
  }

  if (itemRaw) {
    try {
      const parsed = JSON.parse(itemRaw) as unknown;
      if (Array.isArray(parsed)) {
        itemStocks = parsed.filter(
          (entry): entry is ItemStock =>
            Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry),
        );
      }
    } catch {
      itemStocks = [];
    }
  }

  return {
    shipStocks,
    itemStocks,
    hasAnyStock: shipStocks.length > 0 || itemStocks.length > 0,
  };
}

/**
 * 旧 v1 編成データ群を SaveData フォルダーツリーへ変換する。
 * 引き継ぎ可能な編成が 1 件も無い場合は undefined を返す。
 */
export function convertLegacyV1Presets(params: {
  presets: string[][];
  setting?: { presetFolders: [] };
  items: ItemMaster[];
  ships: ShipMaster[];
  defaultEnemies: EnemyMaster[];
}): SaveData | undefined {
  const converter = new Convert(params.items, params.ships, params.defaultEnemies);
  const converted = converter.convertOldSimulatorToSaveData(
    params.presets as unknown as string[],
    params.setting ?? { presetFolders: [] },
  );
  if (!converted || converted.childItems.length === 0) {
    return undefined;
  }
  return converted;
}

/**
 * 旧 v1 の在籍艦娘・所持装備データを現行配列へ変換する。
 */
export function convertLegacyV1Stocks(params: {
  shipStocks: OldShipStockJson[];
  itemStocks: ItemStock[];
  ships: ShipMaster[];
}): { restoredShips: ShipStock[]; restoredItems: ItemStock[] } {
  const restoredShips = params.shipStocks.length > 0
    ? Convert.restoreShipStock(params.shipStocks, params.ships)
    : [];
  const restoredItems = params.itemStocks.length > 0
    ? Convert.restoreItemStock(params.itemStocks)
    : [];
  return { restoredShips, restoredItems };
}
