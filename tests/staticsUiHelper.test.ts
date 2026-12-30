import assert from 'node:assert/strict';
import test from 'node:test';
import type { AdmiralTitleBadge } from '../src/classes/fleet/fleetStaticsHelper';
import {
  buildHeatCellStyle,
  buildHeroOverlayGradient,
  CARD_THEME_ORDER,
  CARD_THEMES,
  createEmptyAnalyzeResult,
  createNameComparator,
  formatMetricValue,
  getRankMedalColor,
  getTitleAccentHex,
  getTitleMedalStyle,
  getTopPercentHex,
  getTopPercentTextHex,
  groupAdmiralTitles,
  resolveDefaultCardTheme,
  resolveDeviationChipStyle,
  resolveSubmitErrorKey,
  resolveTitleIconHex,
  resolveTopPercentChipStyle,
  selectDefaultCardTitleIds,
  sortRowsByHiddenKey,
  splitShipFanTitleRows,
  statInt,
  statNum,
} from '../src/lib/staticsUiHelper';

test('CARD_THEME_ORDER covers all 10 themes with matching palette keys', () => {
  assert.equal(CARD_THEME_ORDER.length, 10);
  for (const key of CARD_THEME_ORDER) {
    assert.equal(CARD_THEMES[key].key, key);
    assert.ok(CARD_THEMES[key].bgColor.startsWith('#'));
    assert.ok(CARD_THEMES[key].accent.startsWith('#'));
  }
});

test('resolveDefaultCardTheme maps all 10 site themes 1-to-1 with matching light/dark mode', () => {
  const cases = [
    ['neutral', 'dark', 'slate'],
    ['neutral', 'light', 'silver'],
    ['blue', 'dark', 'naval'],
    ['blue', 'light', 'azure'],
    ['red', 'dark', 'sakura'],
    ['red', 'light', 'blossom'],
    ['green', 'dark', 'emerald'],
    ['green', 'light', 'mint'],
    ['yellow', 'dark', 'gold'],
    ['yellow', 'light', 'ivory'],
  ] as const;

  const mappedKeys = new Set<string>();
  for (const [color, mode, expected] of cases) {
    const actual = resolveDefaultCardTheme(color, mode);
    assert.equal(actual, expected);
    assert.equal(CARD_THEMES[actual].isLight, mode === 'light');
    mappedKeys.add(actual);
  }

  assert.equal(mappedKeys.size, CARD_THEME_ORDER.length);
  for (const key of CARD_THEME_ORDER) {
    assert.ok(mappedKeys.has(key));
  }
});

test('buildHeroOverlayGradient formats light, dark, and fallback gradients', () => {
  assert.equal(
    buildHeroOverlayGradient('#07101f', false),
    'linear-gradient(90deg, rgba(7, 16, 31, 0.94) 0%, rgba(7, 16, 31, 0.7) 58%, rgba(7, 16, 31, 0.35) 100%)',
  );
  assert.equal(
    buildHeroOverlayGradient('#f0f9ff', true),
    'linear-gradient(90deg, rgba(240, 249, 255, 0.92) 0%, rgba(240, 249, 255, 0.68) 58%, rgba(240, 249, 255, 0.24) 100%)',
  );
  assert.equal(
    buildHeroOverlayGradient('invalid', false),
    'linear-gradient(90deg, rgba(11, 22, 40, 0.94) 0%, rgba(11, 22, 40, 0.7) 58%, rgba(11, 22, 40, 0.35) 100%)',
  );
  assert.equal(
    buildHeroOverlayGradient('invalid', true),
    'linear-gradient(90deg, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0.68) 58%, rgba(255, 255, 255, 0.24) 100%)',
  );
});

test('buildHeatCellStyle clamps percentage between 0 and 100', () => {
  assert.equal(
    buildHeatCellStyle(-10, 'blue').background,
    'linear-gradient(to left, rgba(33, 150, 243, 0.22) 0%, rgba(33, 150, 243, 0.22) 0%, transparent 0%)',
  );
  assert.equal(
    buildHeatCellStyle(150, 'green').background,
    'linear-gradient(to left, rgba(76, 175, 80, 0.22) 0%, rgba(76, 175, 80, 0.22) 100%, transparent 100%)',
  );
});

test('color helpers resolve Vuetify color tokens to CSS styles', () => {
  assert.deepEqual(resolveDeviationChipStyle('indigo', false), {
    backgroundColor: '#3f51b5',
    color: '#ffffff',
  });
  assert.deepEqual(resolveDeviationChipStyle('yellow', true), {
    backgroundColor: '#ffeb3b',
    color: 'rgba(0, 0, 0, 0.87)',
  });
  assert.deepEqual(resolveTopPercentChipStyle('deep-purple'), {
    backgroundColor: '#673ab7',
    color: '#ffffff',
  });
  assert.equal(resolveTitleIconHex('primary'), '#38bdf8');
  assert.equal(resolveTitleIconHex('red darken-2'), '#d32f2f');
  assert.equal(getTopPercentHex(0.5, false), '#c084fc');
  assert.equal(getTopPercentHex(15, true), '#0d9488');
  assert.equal(getTopPercentTextHex(0.5, false), getTopPercentHex(0.5, false));
  assert.equal(getTopPercentTextHex(50, false), getTopPercentHex(50, false));
  assert.equal(getTopPercentTextHex(1, true), '#7e22ce');
  assert.equal(getTopPercentTextHex(5, true), '#4338ca');
  assert.equal(getTopPercentTextHex(10, true), '#0369a1');
  assert.equal(getTopPercentTextHex(20, true), '#0f766e');
  assert.equal(getTopPercentTextHex(35, true), '#15803d');
  assert.equal(getTopPercentTextHex(50, true), '#4d7c0f');
  assert.equal(getTopPercentTextHex(70, true), '#b45309');
  assert.equal(getTopPercentTextHex(80, true), '#475569');
  assert.equal(getTitleAccentHex('indigo darken-1', false), '#818cf8');
  assert.equal(getTitleMedalStyle('teal', true, '#111111').color, '#111111');
  assert.equal(getRankMedalColor(0, false, '#999'), '#fbbf24');
  assert.equal(getRankMedalColor(4, true, '#999'), '#999');
});

test('splitShipFanTitleRows and groupAdmiralTitles separate ship-fan titles', () => {
  const titles: AdmiralTitleBadge[] = [
    { id: '1', key: '称号_歴戦の大提督', reasonKey: 'r1', icon: 'mdi-crown', color: 'deep-purple' },
    { id: '2', key: '称号_単艦ガチ勢', reasonKey: 'r2', icon: 'mdi-heart', color: 'pink' },
    { id: '3', key: '称号_艦娘推し', reasonKey: 'r3', icon: 'mdi-star', color: 'amber' },
    { id: '4', key: '称号_艦型推し', reasonKey: 'r4', icon: 'mdi-ferry', color: 'blue' },
  ];
  const rows = splitShipFanTitleRows(titles);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].map((t) => t.id), ['1']);
  assert.deepEqual(rows[1].map((t) => t.id), ['2', '3', '4']);

  const groups = groupAdmiralTitles(titles);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].labelKey, '称号グループ一般');
  assert.equal(groups[1].labelKey, '称号グループ艦娘');
});

test('selectDefaultCardTitleIds respects gachi/oshi priority and custom retention', () => {
  const withGachi: AdmiralTitleBadge[] = [
    { id: 'g', key: '称号_単艦ガチ勢', reasonKey: 'r', icon: 'mdi-heart', color: 'pink' },
    { id: 'o1', key: '称号_艦娘推し', reasonKey: 'r', icon: 'mdi-star', color: 'amber' },
    { id: 'o2', key: '称号_艦娘推し', reasonKey: 'r', icon: 'mdi-star', color: 'amber' },
    { id: 'a1', key: '称号_歴戦の大提督', reasonKey: 'r', icon: 'mdi-crown', color: 'indigo' },
    { id: 'a2', key: '称号_装備職人', reasonKey: 'r', icon: 'mdi-wrench', color: 'teal' },
  ];
  const defaultPicked = selectDefaultCardTitleIds(withGachi, [], false);
  assert.deepEqual(defaultPicked, ['g', 'a1', 'a2', 'o1']);

  const customKept = selectDefaultCardTitleIds(withGachi, ['o2', 'missing', 'a2'], true);
  assert.deepEqual(customKept, ['o2', 'a2']);

  const withoutGachi: AdmiralTitleBadge[] = [
    { id: 'o1', key: '称号_艦娘推し', reasonKey: 'r', icon: 'mdi-star', color: 'amber' },
    { id: 'o2', key: '称号_艦娘推し', reasonKey: 'r', icon: 'mdi-star', color: 'amber' },
    { id: 'o3', key: '称号_艦娘推し', reasonKey: 'r', icon: 'mdi-star', color: 'amber' },
    { id: 'a1', key: '称号_装備職人', reasonKey: 'r', icon: 'mdi-wrench', color: 'teal' },
    { id: 'a2', key: '称号_歴戦の大提督', reasonKey: 'r', icon: 'mdi-crown', color: 'indigo' },
  ];
  assert.deepEqual(selectDefaultCardTitleIds(withoutGachi, [], false), ['o1', 'o2', 'a1', 'a2']);
});

test('createEmptyAnalyzeResult and resolveSubmitErrorKey and formatters', () => {
  const empty = createEmptyAnalyzeResult();
  assert.equal(empty.v, 2);
  assert.equal(empty.meta.shipCount, 0);
  assert.equal(empty.overall.totalExp.max, 0);

  assert.equal(resolveSubmitErrorKey(429).key, 'Database.データ送信失敗_レート制限');
  assert.equal(resolveSubmitErrorKey(413).key, 'Database.データ送信失敗_サイズ超過');
  assert.equal(resolveSubmitErrorKey(400).key, 'Database.データ送信失敗_データ不正');
  assert.deepEqual(resolveSubmitErrorKey(503), {
    key: 'Database.データ送信失敗_サーバーエラー',
    params: { status: 503 },
  });
  assert.equal(resolveSubmitErrorKey(0, true).key, 'Database.データ送信失敗_タイムアウト');
  assert.equal(resolveSubmitErrorKey(0, false).key, 'Database.データ送信失敗_通信エラー');
  assert.deepEqual(resolveSubmitErrorKey(418), {
    key: 'Database.データ送信失敗_汎用',
    params: { status: 418 },
  });

  assert.equal(formatMetricValue(1234.56, 0, '隻', false), '1,234隻');
  assert.equal(formatMetricValue(12.345, 1, '%', false), '12.3%');
  assert.equal(formatMetricValue(123, 0, '', true), '');
  assert.equal(statNum(5.67, 1, '%', false), '5.7%');
  assert.equal(statNum(Number.NaN, 1, '%', false), '');
  assert.equal(statInt(9876.9, false), '9,876');
  assert.equal(statInt(9876.9, true), '');
});

test('createNameComparator は数字始まりの装備名を先頭に並べ、cn も扱える', () => {
  const names = ['零式艦戦21型', '10cm連装高角砲', '天山'];
  assert.equal(names.slice().sort(createNameComparator('ja'))[0], '10cm連装高角砲');
  assert.ok(createNameComparator('cn')('阿', '中') < 0);
  assert.equal(createNameComparator('en')('abc', 'ABC'), 0);
});

test('sortRowsByHiddenKey は元配列を変えずに指定キーで並べ替える', () => {
  const rows = [{ exRateOwner: 10 }, { exRateOwner: 50 }, { exRateOwner: 30 }];
  assert.deepEqual(sortRowsByHiddenKey(rows, 'exRateOwner', true).map((r) => r.exRateOwner), [50, 30, 10]);
  assert.deepEqual(sortRowsByHiddenKey(rows, 'exRateOwner', false).map((r) => r.exRateOwner), [10, 30, 50]);
  assert.equal(rows[0].exRateOwner, 10);
});
