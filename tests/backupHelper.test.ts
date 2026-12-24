import { deepEqual, equal, throws } from 'node:assert/strict';
import { describe, it } from 'node:test';
import LZString from 'lz-string';
import ShipStock from '../src/classes/fleet/shipStock';
import ItemStock from '../src/classes/item/itemStock';
import SaveData from '../src/classes/saveData/saveData';
import {
  applyManualBackupMetaToItems,
  applyManualBackupMetaToShips,
  BACKUP_PROMPT_INTERVAL,
  buildBackupPayload,
  compressBackupPayload,
  createDefaultBackupFileName,
  hasAnyBackupSaveData,
  parseBackupText,
  resolveBackupFileName,
  shouldShowAutoBackupPrompt,
} from '../src/classes/saveData/backupHelper';

describe('backupHelper', () => {
  it('buildBackupPayload は統計用 userId を出力に含めない', () => {
    const s = new ShipStock();
    s.id = 1;
    s.uniqueId = 1001;
    s.level = 99;
    s.exp = 1_000_000;
    const payload = buildBackupPayload({
      savedata: { id: 'root' },
      shipStock: [s],
      itemStock: [new ItemStock(1, 5)],
      outputHistories: [],
      quests: [],
    });
    equal('userId' in payload, false);
    equal(payload.ver, 4);
    equal(payload.shipStockHasManual, undefined);
    equal(payload.itemStockHasManual, undefined);
  });

  it('手動更新（統計除外）状態がバックアップ出力→復元で維持される（装備0個クリア含む）', () => {
    const s1 = new ShipStock();
    s1.id = 1;
    s1.uniqueId = 101;
    s1.level = 99;
    s1.exp = 1_000_000;
    s1.isManualInput = false;

    const s2 = new ShipStock();
    s2.id = 2;
    s2.uniqueId = 202;
    s2.level = 120;
    s2.exp = 2_000_000;
    s2.isManualInput = true;

    const i1 = new ItemStock(10, 6);
    i1.isManualInput = false;
    // 手動で 0 個にクリアした装備（艦隊分析コードには出力されない）
    const i2 = new ItemStock(20);
    i2.isManualInput = true;

    const payload = buildBackupPayload({
      savedata: {},
      shipStock: [s1, s2],
      itemStock: [i1, i2],
      outputHistories: [],
      quests: [],
    });

    equal(payload.shipStockHasManual, true);
    deepEqual(payload.manualShipUniqueIds, [202]);
    equal(payload.itemStockHasManual, true);
    deepEqual(payload.manualItemIds, [20]);

    // 復元を模倣（Convert 後は全員 isManualInput = false）
    const restoredS1 = new ShipStock();
    restoredS1.id = 1;
    restoredS1.uniqueId = 101;
    const restoredS2 = new ShipStock();
    restoredS2.id = 2;
    restoredS2.uniqueId = 202;
    const restoredShips = applyManualBackupMetaToShips([restoredS1, restoredS2], payload);
    equal(restoredShips[0].isManualInput, false);
    equal(restoredShips[1].isManualInput, true);

    const restoredI1 = new ItemStock(10, 6);
    const restoredItems = applyManualBackupMetaToItems([restoredI1], payload);
    equal(restoredItems.length, 2);
    equal(restoredItems[0].isManualInput, false);
    equal(restoredItems[1].id, 20);
    equal(restoredItems[1].isManualInput, true);
  });

  it('手動更新フラグ未記録の旧バックアップでは isManualInput を強制付与しない', () => {
    const s = new ShipStock();
    s.id = 1;
    s.uniqueId = 101;
    const i = new ItemStock(10, 5);

    applyManualBackupMetaToShips([s], {});
    applyManualBackupMetaToItems([i], {});
    equal(s.isManualInput, false);
    equal(i.isManualInput, false);
  });

  it('createDefaultBackupFileName は指定日時から YYYYMMDD 形式のファイル名を生成する', () => {
    const name = createDefaultBackupFileName(new Date(2026, 0, 5));
    equal(name, 'seiku-simulator-backup_20260105');
  });

  it('resolveBackupFileName は禁止文字置換・前後空白ドット除去・空文字フォールバック・Windows予約名回避を行う', () => {
    const now = new Date(2026, 11, 24);
    equal(resolveBackupFileName('  my:backup*name?.dat  ', now), 'my_backup_name_.dat');
    equal(resolveBackupFileName('...  ...', now), 'seiku-simulator-backup_20261224');
    equal(resolveBackupFileName('CON', now), '_CON');
    equal(resolveBackupFileName('nul.txt', now), '_nul.txt');
    equal(resolveBackupFileName('COM1', now), '_COM1');
    equal(resolveBackupFileName('normal-backup', now), 'normal-backup');
  });

  it('compressBackupPayload と parseBackupText は v4 / v3 / v2 / v1 形式を復号できる', () => {
    const root = new SaveData();
    const minifiedSaveData = root.getMinifyData();

    // v4
    const v4Payload = buildBackupPayload({
      savedata: minifiedSaveData,
      shipStock: [],
      itemStock: [],
      outputHistories: [],
      quests: [],
    });
    const parsedV4 = parseBackupText(compressBackupPayload(v4Payload));
    equal(parsedV4.ver, 4);

    // v3
    const v3Compressed = LZString.compressToUTF16(JSON.stringify({
      ver: 3,
      savedata: minifiedSaveData,
      shipStock: '[]',
      itemStock: '[]',
      outputHistories: [],
    }));
    equal(parseBackupText(v3Compressed).ver, 3);

    // v2
    const v2Compressed = LZString.compressToUTF16(JSON.stringify({
      ver: 2,
      savedata: minifiedSaveData,
      shipStock: '[]',
      itemStock: '[]',
    }));
    equal(parseBackupText(v2Compressed).ver, 2);

    // v1 (SaveData 単体)
    const v1Compressed = LZString.compressToUTF16(JSON.stringify(minifiedSaveData));
    const parsedV1 = parseBackupText(v1Compressed);
    equal(parsedV1.ver, undefined);
    equal(SaveData.IsSaveData(parsedV1 as unknown as SaveData), true);
  });

  it('parseBackupText は破損データ・空文字・必須フィールド欠損・不正 savedata を拒否する', () => {
    throws(() => parseBackupText(''));
    throws(() => parseBackupText(LZString.compressToUTF16('not-json')));
    throws(() => parseBackupText(LZString.compressToUTF16(JSON.stringify({ ver: 4, savedata: {} }))));
    const root = new SaveData();
    // v4 なのに quests 欠損
    throws(() => parseBackupText(LZString.compressToUTF16(JSON.stringify({
      ver: 4,
      savedata: root.getMinifyData(),
      shipStock: '[]',
      itemStock: '[]',
      outputHistories: [],
    }))));
  });

  it('hasAnyBackupSaveData は空ディレクトリのみなら false、ネストしたファイルがあれば true を返す', () => {
    const emptyRoot = new SaveData();
    emptyRoot.isDirectory = true;
    const subDir = new SaveData();
    subDir.isDirectory = true;
    emptyRoot.childItems.push(subDir);
    equal(hasAnyBackupSaveData(emptyRoot), false);

    const file = new SaveData();
    file.isDirectory = false;
    subDir.childItems.push(file);
    equal(hasAnyBackupSaveData(emptyRoot), true);
  });

  it('shouldShowAutoBackupPrompt は表示条件を正しく判定する', () => {
    const base = 1_700_000_000_000;
    const oneMonth = BACKUP_PROMPT_INTERVAL;

    // 対象データなし
    equal(shouldShowAutoBackupPrompt({ hasTargetData: false, now: base }), false);
    // 初回訪問から 1 ヵ月未満
    equal(shouldShowAutoBackupPrompt({ hasTargetData: true, firstVisitedAt: base - oneMonth + 1, now: base }), false);
    // 初回訪問から 1 ヵ月経過
    equal(shouldShowAutoBackupPrompt({ hasTargetData: true, firstVisitedAt: base - oneMonth, now: base }), true);
    // 既存ユーザー (firstVisitedAt === 0) でバックアップ未実施
    equal(shouldShowAutoBackupPrompt({ hasTargetData: true, firstVisitedAt: 0, now: base }), true);
    // バックアップ作成から 1 ヵ月未満
    equal(shouldShowAutoBackupPrompt({
      hasTargetData: true,
      firstVisitedAt: 0,
      lastBackupCreatedAt: base - oneMonth + 1,
      now: base,
    }), false);
    // スキップから 1 ヵ月経過
    equal(shouldShowAutoBackupPrompt({
      hasTargetData: true,
      firstVisitedAt: 0,
      lastBackupPromptAt: base - oneMonth,
      now: base,
    }), true);
  });
});
