import { expect, test } from '@playwright/test';
import LZString from 'lz-string';
import { attachPageErrorCollector, mockExternalApis } from './helpers/mockExternalApis';

function buildMockDeckManagerJson(shipId = 83): string {
  return JSON.stringify({
    airbaseInfo: {
      airbases: [
        { items: [], battleTarget: [0], mode: 0 },
        { items: [], battleTarget: [0], mode: 0 },
        { items: [], battleTarget: [0], mode: 0 },
      ],
      difficultyLevel: 0,
      isDefense: false,
    },
    battleInfo: {
      fleets: [
        {
          enemies: [{ i: 1512 }],
          cellType: 1,
          formation: 1,
          radius: [1],
          area: 11,
          nodeName: 'C',
          mainFleetFormation: 1,
        },
      ],
      battleCount: 1,
      airRaidFleet: { enemies: [], cellType: 0, formation: 1, radius: [0], area: 0, nodeName: '', mainFleetFormation: 1 },
    },
    fleetInfo: {
      fleets: [
        {
          ships: [
            {
              i: shipId,
              is: [{ i: 21, s: 20, l: 120, r: 10 }],
              ex: { i: 0 },
              ac: true,
              es: false,
              re: false,
              lv: 99,
            },
          ],
          isUnion: false,
        },
      ],
      admiralLevel: 120,
      isUnion: false,
      fleetType: 0,
      fleetNames: ['第1艦隊'],
    },
  });
}

test.beforeEach(async ({ page }) => {
  await mockExternalApis(page);
});

test('ヘッダー多目的入力欄へデッキビルダー形式を入力すると /aircalc に展開される', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);

  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1, name: '制空権シミュレータ' })).toBeVisible();

  const textarea = page.locator('#multipurpose-textarea');
  await textarea.fill('{"version":4,"hqlv":120,"f1":{"s1":{"id":"83","lv":99,"items":{"i1":{"id":21,"rf":10,"mas":7}}}}}');
  await textarea.press('Enter');

  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.locator('article').filter({ hasText: '赤城' }).first()).toBeVisible();

  errorCollector.expectNoErrors();
});

test('計算画面の共有ボタンから ShareDialog が開き共有URLを生成できる', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);

  await page.route('**/api/deck-shares', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'abc123' }),
    }),
  );

  await page.goto('/#/');
  await page.getByRole('button', { name: /制空権シミュレータ/ }).click();
  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.getByText('マスターデータ読込中')).toBeHidden();

  await page.locator('header').getByRole('button', { name: '共有', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: '共有URLを生成' }).click();
  await expect(dialog.locator('input[readonly]')).toHaveValue(/\/d\/abc123$/);

  errorCollector.expectNoErrors();
});

test('みんなの編成 (/list) で検索・カード表示・計算画面への展開ができる', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);
  const compressed = LZString.compressToBase64(buildMockDeckManagerJson(83));

  await page.route('**/api/presets/search**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          {
            id: 'preset-1',
            map: 11,
            level: 0,
            name: 'E2Eみんな編成',
            data: compressed,
            memo: 'テスト投稿メモ',
            user: 'E2E提督',
            ver: 2,
            createdAt: Date.UTC(2026, 0, 10, 12, 0, 0),
          },
        ],
        nextCursor: null,
      }),
    }),
  );

  await page.goto('/#/list');
  await expect(page.getByRole('heading', { name: 'みんなの編成' })).toBeVisible();
  await page.getByRole('button', { name: '検索' }).click();

  await expect(page.getByText('E2Eみんな編成')).toBeVisible();
  await expect(page.getByText('テスト投稿メモ')).toBeVisible();
  await expect(page.getByText('E2E提督')).toBeVisible();

  await page.getByRole('button', { name: '計算画面で開く' }).first().click();
  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.locator('article').filter({ hasText: '赤城' }).first()).toBeVisible();

  errorCollector.expectNoErrors();
});

test('?d=mockcode 起動時に共有編成を /aircalc へ復元する', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);
  const encodedManager = LZString.compressToEncodedURIComponent(buildMockDeckManagerJson(83));

  await page.route('**/api/deck-shares/mockcode', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        name: 'URL共有テスト編成',
        remarks: 'URL復元メモ',
        manager: encodedManager,
      }),
    }),
  );

  await page.goto('/?d=mockcode');
  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.locator('textarea[placeholder="編成のメモ・補足情報を入力..."]')).toHaveValue('URL復元メモ');
  await page.getByRole('tablist').getByRole('button', { name: /外部データ \(1\)/ }).click();
  await expect(page.getByText('URL共有テスト編成').last()).toBeVisible();
  await expect(page.locator('article').filter({ hasText: '赤城' }).first()).toBeVisible();

  errorCollector.expectNoErrors();
});

test('幅 390px の計算画面でモバイルバーの共有ボタンから ShareDialog を開ける', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto('/#/');
  await page.getByRole('button', { name: /制空権シミュレータ/ }).click();
  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.getByText('マスターデータ読込中')).toBeHidden();

  await page.getByRole('button', { name: '共有', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: '共有URLを生成' })).toBeVisible();

  errorCollector.expectNoErrors();
});

test('翻訳データ取得が遅れても ?d=mockcode で即座に /aircalc へ復元遷移する', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);
  const encodedManager = LZString.compressToEncodedURIComponent(buildMockDeckManagerJson(83));

  let releaseTranslation!: () => void;
  const translationGate = new Promise<void>((resolve) => {
    releaseTranslation = resolve;
  });

  await page.route('https://cdn.jsdelivr.net/gh/KC3Kai/kc3-translations**', async (route) => {
    await translationGate;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    });
  });

  await page.route('**/api/deck-shares/mockcode', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        name: '遅延耐性テスト編成',
        remarks: '翻訳待機なし',
        manager: encodedManager,
      }),
    }),
  );

  await page.goto('/?d=mockcode');
  await expect(page).toHaveURL(/#\/aircalc$/, { timeout: 5000 });
  await expect(page.locator('article').filter({ hasText: '赤城' }).first()).toBeVisible();

  releaseTranslation();
  errorCollector.expectNoErrors();
});

test('みんなの編成 (/list) でサイドバーの編成をクリックすると /aircalc へ遷移する', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto('/#/');
  await page.getByRole('button', { name: /制空権シミュレータ/ }).click();
  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.getByText('マスターデータ読込中')).toBeHidden();

  await page.locator('header').getByRole('button', { name: '保存', exact: true }).click();
  const saveDialog = page.getByRole('dialog');
  await expect(saveDialog).toBeVisible();
  await saveDialog.locator('input[placeholder="編成データ名"]').fill('サイドバー遷移テスト');
  await saveDialog.getByRole('button', { name: '保存', exact: true }).click();
  await expect(saveDialog).toBeHidden();

  await page.goto('/#/list');
  await expect(page.getByRole('heading', { name: 'みんなの編成' })).toBeVisible();

  await page.locator('aside [role="tree"]').getByText('サイドバー遷移テスト').click();
  await expect(page).toHaveURL(/#\/aircalc$/);

  errorCollector.expectNoErrors();
});

test('UploadSaveDataDialog のバリデーションエラー文言が本文色と異なる赤色で表示される', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);

  await page.goto('/#/');
  await page.getByRole('button', { name: /制空権シミュレータ/ }).click();
  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.getByText('マスターデータ読込中')).toBeHidden();

  // ShareDialog の「みんなの編成」アップロード欄は保存済み編成でのみ表示される
  await page.locator('header').getByRole('button', { name: '保存', exact: true }).click();
  const saveDialog = page.getByRole('dialog');
  await expect(saveDialog).toBeVisible();
  await saveDialog.getByRole('button', { name: /保存|OK/ }).last().click();
  await expect(saveDialog).toBeHidden();

  await page.locator('header').getByRole('button', { name: '共有', exact: true }).click();
  await page.getByRole('button', { name: /編成アップロード/ }).click();

  const uploadDialog = page.locator('[role="dialog"]').filter({ hasText: '編成データ名' });
  await expect(uploadDialog).toBeVisible();
  await uploadDialog.locator('#upload-preset-name').fill('');
  await uploadDialog.locator('footer button', { hasText: '編成アップロード' }).click();

  const errorText = uploadDialog.getByText('編成名は必須です。');
  await expect(errorText).toBeVisible();

  const { errorColor, bodyColor } = await errorText.evaluate((el) => ({
    errorColor: getComputedStyle(el).color,
    bodyColor: getComputedStyle(document.body).color,
  }));
  expect(errorColor).not.toBe(bodyColor);

  errorCollector.expectNoErrors();
});

test('イベント海域の乙で検索して編成展開後、戻る操作で難易度・海域バッジ・続きの読み込みが復元される', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);
  const compressed = LZString.compressToBase64(buildMockDeckManagerJson(601));

  await page.route('**/api/presets/search**', (route) => {
    const cursor = new URL(route.request().url()).searchParams.get('cursor');
    const isPage2 = cursor === 'cursor-page-2';
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        isPage2
          ? {
            items: [
              {
                id: 'preset-ev-2',
                map: 601,
                level: 3,
                name: 'イベント乙2ページ目',
                data: compressed,
                memo: '2ページ目メモ',
                user: '提督乙2',
                ver: 2,
                createdAt: Date.UTC(2026, 0, 10, 12, 5, 0),
              },
            ],
            nextCursor: null,
          }
          : {
            items: [
              {
                id: 'preset-ev-1',
                map: 601,
                level: 3,
                name: 'イベント乙テスト',
                data: compressed,
                memo: '乙メモ',
                user: '提督乙',
                ver: 2,
                createdAt: Date.UTC(2026, 0, 10, 12, 0, 0),
              },
            ],
            nextCursor: 'cursor-page-2',
          },
      ),
    });
  });

  await page.goto('/#/list');
  await page.getByRole('combobox', { name: '海域' }).click();
  await page.getByRole('option', { name: /E-1/ }).click();
  await page.getByRole('group', { name: '難易度' }).getByRole('button', { name: '乙' }).click();
  await page.getByRole('button', { name: '検索' }).click();

  await expect(page.getByText('イベント乙テスト')).toBeVisible();
  await page.getByRole('button', { name: '計算画面で開く' }).first().click();
  await expect(page).toHaveURL(/#\/aircalc$/);

  await page.goBack();
  await expect(page).toHaveURL(/#\/list$/);
  await expect(page.getByRole('heading', { name: 'イベント乙テスト' })).toBeVisible();
  await expect(page.getByText('E-1 第一作戦')).toBeVisible();
  await expect(
    page.getByRole('group', { name: '難易度' }).getByRole('button', { name: '乙' }),
  ).toHaveClass(/bg-accent/);

  const loadMoreButton = page.getByRole('button', { name: 'さらに読み込む' });
  await expect(loadMoreButton).toBeVisible();
  await loadMoreButton.click();
  await expect(page.getByRole('heading', { name: 'イベント乙2ページ目' })).toBeVisible();
  await expect(loadMoreButton).toBeHidden();

  errorCollector.expectNoErrors();
});

test('PresetFleetCard の艦名が幅 360px と 1280px で十分な表示幅を確保している', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);
  const compressed = LZString.compressToBase64(buildMockDeckManagerJson(601));

  await page.route('**/api/presets/search**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          {
            id: 'preset-width-1',
            map: 11,
            level: 0,
            name: '艦名幅テスト',
            data: compressed,
            memo: '幅確認',
            user: '提督幅',
            ver: 2,
            createdAt: Date.UTC(2026, 0, 10, 12, 0, 0),
          },
        ],
        nextCursor: null,
      }),
    }),
  );

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/#/list');
  await page.getByRole('button', { name: '検索' }).click();

  const shipName = page.locator('article').getByText('最上改二特').first();
  await expect(shipName).toBeVisible();
  const box360 = await shipName.boundingBox();
  expect(box360?.width ?? 0).toBeGreaterThanOrEqual(100);

  await page.setViewportSize({ width: 1280, height: 800 });
  const box1280 = await shipName.boundingBox();
  expect(box1280?.width ?? 0).toBeGreaterThanOrEqual(100);

  errorCollector.expectNoErrors();
});
