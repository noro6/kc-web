import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import ShipFilter from '../src/classes/fleet/shipFilter';
import SiteSetting, {
  mapLegacyTheme,
  restoreCardProudItems,
  restoreFavoriteShipId,
  toLegacyTheme,
} from '../src/classes/siteSetting';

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

describe('mapLegacyTheme / toLegacyTheme', () => {
  it('旧 6 テーマと空文字を新 10 テーマ (color, mode) へ正しく変換する', () => {
    equal(JSON.stringify(mapLegacyTheme('light')), JSON.stringify({ color: 'neutral', mode: 'light' }));
    equal(JSON.stringify(mapLegacyTheme('dark')), JSON.stringify({ color: 'neutral', mode: 'dark' }));
    equal(JSON.stringify(mapLegacyTheme('')), JSON.stringify({ color: 'neutral', mode: 'dark' }));
    equal(JSON.stringify(mapLegacyTheme('ice')), JSON.stringify({ color: 'blue', mode: 'light' }));
    equal(JSON.stringify(mapLegacyTheme('deep-sea')), JSON.stringify({ color: 'blue', mode: 'dark' }));
    equal(JSON.stringify(mapLegacyTheme('pink')), JSON.stringify({ color: 'red', mode: 'light' }));
    equal(JSON.stringify(mapLegacyTheme('green')), JSON.stringify({ color: 'green', mode: 'light' }));
  });

  it('新 10 テーマから旧互換 SiteTheme を返す', () => {
    equal(toLegacyTheme('neutral', 'light'), 'light');
    equal(toLegacyTheme('neutral', 'dark'), 'dark');
    equal(toLegacyTheme('blue', 'light'), 'ice');
    equal(toLegacyTheme('blue', 'dark'), 'deep-sea');
    equal(toLegacyTheme('red', 'light'), 'pink');
    equal(toLegacyTheme('red', 'dark'), 'dark');
    equal(toLegacyTheme('green', 'light'), 'green');
    equal(toLegacyTheme('green', 'dark'), 'dark');
    equal(toLegacyTheme('yellow', 'light'), 'light');
    equal(toLegacyTheme('yellow', 'dark'), 'dark');
  });
});

describe('SiteSetting v3 fields compatibility', () => {
  it('新フィールド欠損の旧設定から themeDetail を自動マッピングし、既定値を補完する', () => {
    const legacy = JSON.parse(JSON.stringify(new SiteSetting())) as Record<string, unknown>;
    legacy.themeDetail = 'deep-sea';
    delete legacy.id;
    delete legacy.themeColor;
    delete legacy.themeMode;
    delete legacy.densityMode;
    delete legacy.shipBannerStyle;
    delete legacy.airCalcLayout;

    const restored = new SiteSetting(legacy as unknown as SiteSetting);
    equal(restored.id, 'setting');
    equal(restored.themeColor, 'blue');
    equal(restored.themeMode, 'dark');
    equal(restored.densityMode, 'compact');
    equal(restored.shipBannerStyle, 'remodel');
    equal(restored.airCalcLayout, 'modern');
  });

  it('新フィールド明示保存時は復元し、不正値は安全にフォールバックする', () => {
    const valid = new SiteSetting({
      themeDetail: 'dark',
      themeColor: 'yellow',
      themeMode: 'light',
      densityMode: 'comfortable',
      shipBannerStyle: 'banner',
      airCalcLayout: 'legacy',
    } as SiteSetting);
    equal(valid.themeColor, 'yellow');
    equal(valid.themeMode, 'light');
    equal(valid.densityMode, 'comfortable');
    equal(valid.shipBannerStyle, 'banner');
    equal(valid.airCalcLayout, 'legacy');

    const invalid = new SiteSetting({
      themeDetail: 'pink',
      themeColor: 'purple' as unknown as SiteSetting['themeColor'],
      themeMode: 'sepia' as unknown as SiteSetting['themeMode'],
      densityMode: 'ultra' as unknown as SiteSetting['densityMode'],
      shipBannerStyle: 'full' as unknown as SiteSetting['shipBannerStyle'],
      airCalcLayout: 'grid' as unknown as SiteSetting['airCalcLayout'],
    } as SiteSetting);
    equal(invalid.themeColor, 'red');
    equal(invalid.themeMode, 'light');
    equal(invalid.densityMode, 'compact');
    equal(invalid.shipBannerStyle, 'remodel');
    equal(invalid.airCalcLayout, 'modern');
  });
});

describe('SiteSetting.simulationCount default and migration flag', () => {
  it('新規作成は 10,000 回かつ移行済みフラグ true、旧データ欠損時は 10,000 回・false になる', () => {
    const fresh = new SiteSetting();
    equal(fresh.simulationCount, 10000);
    equal(fresh.simulationCountMigratedTo10k, true);

    const legacy = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    delete legacy.simulationCount;
    delete legacy.simulationCountMigratedTo10k;

    const restored = new SiteSetting(legacy as unknown as SiteSetting);
    equal(restored.simulationCount, 10000);
    equal(restored.simulationCountMigratedTo10k, false);
  });
});

describe('SiteSetting favorite ship (secretary)', () => {
  it('restoreFavoriteShipId が不正値を 0 に正規化する', () => {
    equal(restoreFavoriteShipId(541), 541);
    equal(restoreFavoriteShipId(541.9), 541);
    equal(restoreFavoriteShipId(0), 0);
    equal(restoreFavoriteShipId(-10), 0);
    equal(restoreFavoriteShipId(Number.NaN), 0);
    equal(restoreFavoriteShipId(100001), 0);
    equal(restoreFavoriteShipId('invalid'), 0);
    equal(restoreFavoriteShipId(undefined), 0);
  });

  it('bookmarkedShipIds と独立して初期値・欠損補完・復元が動作する', () => {
    const fresh = new SiteSetting();
    equal(fresh.favoriteShipId, 0);
    equal(fresh.showFavoriteShipBackground, true);

    const legacy = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    legacy.bookmarkedShipIds = [1, 2, 3];
    delete legacy.favoriteShipId;
    delete legacy.showFavoriteShipBackground;

    const restoredLegacy = new SiteSetting(legacy as unknown as SiteSetting);
    equal(restoredLegacy.favoriteShipId, 0);
    equal(restoredLegacy.showFavoriteShipBackground, true);
    equal(JSON.stringify(restoredLegacy.bookmarkedShipIds), '[1,2,3]');

    const saved = new SiteSetting({
      favoriteShipId: 541,
      showFavoriteShipBackground: false,
      bookmarkedShipIds: [10],
    } as SiteSetting);
    equal(saved.favoriteShipId, 541);
    equal(saved.showFavoriteShipBackground, false);
    equal(JSON.stringify(saved.bookmarkedShipIds), '[10]');
  });
});
