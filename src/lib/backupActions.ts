import { saveAs } from 'file-saver';
import Convert from '@/classes/convert';
import {
  buildBackupPayload,
  compressBackupPayload,
  resolveBackupFileName,
  type ParsedBackupData,
} from '@/classes/saveData/backupHelper';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';

export interface BackupStockInspection {
  shipCount: number;
  itemCount: number;
  hasShips: boolean;
  hasItems: boolean;
}

/**
 * バックアップ内の艦娘・装備文字列を実際にパースして件数を判定する
 * （空配列 "[]" が truthy 扱いされて既存所持データを消去するのを防ぐ）
 */
export function inspectBackupStocks(data: ParsedBackupData | null | undefined): BackupStockInspection {
  if (!data || (data.ver ?? 1) < 2) {
    return { shipCount: 0, itemCount: 0, hasShips: false, hasItems: false };
  }

  let shipCount = 0;
  if (data.shipStock) {
    try {
      shipCount = Convert.readShipStockJson(data.shipStock).length;
    } catch {
      shipCount = 0;
    }
  }

  let itemCount = 0;
  if (data.itemStock) {
    try {
      itemCount = Convert.readItemStockJson(data.itemStock).length;
    } catch {
      itemCount = 0;
    }
  }

  return {
    shipCount,
    itemCount,
    hasShips: shipCount > 0,
    hasItems: itemCount > 0,
  };
}

/**
 * 現在の全データからバックアップファイルを生成・ダウンロードし、最終バックアップ日時を更新する
 */
export async function downloadBackupArchive(options?: { fileName?: string }): Promise<string> {
  const saveDataStore = useSaveDataStore();
  const stockStore = useStockStore();
  const settingStore = useSettingStore();

  const legacyTree = saveDataStore.exportLegacySaveDataTree().getMinifyData();
  const payload = buildBackupPayload({
    savedata: legacyTree,
    shipStock: stockStore.shipStock,
    itemStock: stockStore.itemStock,
    outputHistories: stockStore.outputHistories,
    quests: stockStore.quests,
  });
  const compressed = compressBackupPayload(payload);
  const blob = new Blob([compressed], { type: 'application/octet-stream' });
  const resolved = resolveBackupFileName(options?.fileName ?? '');
  saveAs(blob, resolved);

  const now = Date.now();
  await settingStore.patchSetting({
    lastBackupCreatedAt: now,
    lastBackupPromptAt: now,
  });
  return resolved;
}
