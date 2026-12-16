import { deepEqual, equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import ShipStock from '../src/classes/fleet/shipStock';
import ItemStock from '../src/classes/item/itemStock';
import {
  applyManualBackupMetaToItems,
  applyManualBackupMetaToShips,
  buildBackupPayload,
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
});
