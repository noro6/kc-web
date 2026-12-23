import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import ShipFilter from '../src/classes/fleet/shipFilter';
import SiteSetting, { restoreCardProudItems } from '../src/classes/siteSetting';

describe('restoreCardProudItems', () => {
  it('不正値を除き、装備IDの重複と4件目以降を落とす', () => {
    const picks = restoreCardProudItems([
      { id: 10, remodel: 4 },
      { id: 10, remodel: 10 },
      { id: 0, remodel: 1 },
      { id: 20, remodel: 11 },
      { id: 30, remodel: -1 },
      { id: 40, remodel: 0 },
      { id: 50, remodel: 10 },
      { id: 60, remodel: 2 },
    ]);
    equal(picks.map((v) => `${v.id}:${v.remodel}`).join(','), '10:4,40:0,50:10');
  });

  it('配列以外は空配列にする', () => {
    equal(restoreCardProudItems(undefined).length, 0);
    equal(restoreCardProudItems({ id: 1, remodel: 0 }).length, 0);
  });
});

describe('SiteSetting.cardProudItems', () => {
  it('保存データが無いときは空、あるときは復元する', () => {
    const fresh = new SiteSetting();
    equal(fresh.cardProudItems.length, 0);

    const restored = new SiteSetting({
      cardProudItems: [{ id: 128, remodel: 10 }, { id: 128, remodel: 9 }],
    } as SiteSetting);
    equal(restored.cardProudItems.length, 1);
    equal(restored.cardProudItems[0].id, 128);
    equal(restored.cardProudItems[0].remodel, 10);
  });
});

describe('SiteSetting.importFleetName', () => {
  it('初期値とキー欠損時は true、false 保存時は false を復元する', () => {
    const fresh = new SiteSetting();
    equal(fresh.importFleetName, true);

    const legacy = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    delete legacy.importFleetName;
    equal(new SiteSetting(legacy as unknown as SiteSetting).importFleetName, true);

    const disabled = new SiteSetting({ importFleetName: false } as SiteSetting);
    equal(disabled.importFleetName, false);
  });
});

describe('ShipFilter.restore', () => {
  it('格納庫増設キーを持たない旧データでも既存設定を保持し、新規キーを false で補完する', () => {
    const legacy = JSON.parse(JSON.stringify(new ShipFilter())) as Record<string, unknown>;
    delete legacy.isSlotExpandedOnly;
    delete legacy.isNotSlotExpandedOnly;
    legacy.onlyMarriage = true;

    const restored = ShipFilter.restore(legacy as unknown as ShipFilter);
    equal(restored.onlyMarriage, true);
    equal(restored.isSlotExpandedOnly, false);
    equal(restored.isNotSlotExpandedOnly, false);
  });

  it('旧既定データから復元しても new ShipFilter() と JSON 表現が一致する', () => {
    const legacy = JSON.parse(JSON.stringify(new ShipFilter())) as Record<string, unknown>;
    delete legacy.isSlotExpandedOnly;
    delete legacy.isNotSlotExpandedOnly;

    const restored = ShipFilter.restore(legacy as unknown as ShipFilter);
    equal(JSON.stringify(restored), JSON.stringify(new ShipFilter()));
  });
});
