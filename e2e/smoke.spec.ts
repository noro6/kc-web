import { expect, test } from '@playwright/test';
import { attachPageErrorCollector, mockExternalApis } from './helpers/mockExternalApis';

test.beforeEach(async ({ page }) => {
  await mockExternalApis(page);
});

test('主要ルート遷移でエラーが出ず主要コンテンツが描画される', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);

  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1, name: '制空権シミュレータ' })).toBeVisible();

  await page.goto('/#/aircalc');
  await expect(page.getByText('マスターデータ読込中')).toBeHidden();
  await expect(page.getByText('編成データが開かれていません。')).toBeVisible();

  await page.goto('/#/settings');
  await expect(page.getByRole('heading', { name: 'サイト設定' })).toBeVisible();

  await page.goto('/#/list');
  await expect(page.getByRole('main')).toBeVisible();

  await page.goto('/#/manager');
  await expect(page.getByRole('heading', { name: '艦娘 / 装備管理' })).toBeVisible();

  await page.goto('/#/extra');
  await expect(page.getByRole('tab', { name: '艦娘性能一覧' })).toBeVisible();
  await expect(page.getByRole('tab', { name: '装備性能一覧' })).toBeVisible();
  await expect(page.getByRole('tab', { name: '対潜値計算機' })).toBeVisible();
  await expect(page.getByRole('tab', { name: '戦果砲管理' })).toBeVisible();
  await expect(page.getByRole('tab', { name: '敵艦生息地検索' })).toBeVisible();
  await expect(page.getByRole('tab', { name: '敵対空おばけ' })).toBeVisible();

  await page.getByRole('tab', { name: '装備性能一覧' }).click();
  await expect(page.getByText('対空射撃回避機体一覧')).toBeVisible();

  await page.getByRole('tab', { name: '戦果砲管理' }).click();
  await expect(page.getByText('戦果砲残弾合計')).toBeVisible();

  await page.getByRole('tab', { name: '敵対空おばけ' }).click();
  await expect(page.getByText('敵艦の対空砲火ランキングです。')).toBeVisible();

  errorCollector.expectNoErrors();
});

test('シミュレータで艦娘と装備を設定すると Web Worker の計算結果が反映される', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);

  await page.goto('/#/');
  await page.getByRole('button', { name: /制空権シミュレータ/ }).click();
  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.getByText('マスターデータ読込中')).toBeHidden();

  // 空の艦娘枠をクリックして艦娘ピッカーから「赤城」を選択
  await page.getByText('艦娘選択').first().click();
  const shipDialog = page.getByRole('dialog');
  await expect(shipDialog).toBeVisible();
  await shipDialog.getByText('赤城', { exact: true }).first().click();
  await expect(shipDialog).toBeHidden();

  // 赤城の 1 番目の装備スロット（「未装備」）をクリックして「零式艦戦52型」を装備
  const akagiCard = page.locator('article').filter({ hasText: '赤城' }).first();
  await expect(akagiCard).toBeVisible();
  await akagiCard.getByText('未装備').first().click();
  const itemDialog = page.getByRole('dialog');
  await expect(itemDialog).toBeVisible();
  await itemDialog.getByText('零式艦戦52型', { exact: true }).first().click();
  await expect(itemDialog).toBeHidden();

  // Web Worker 計算の反映を確認（シミュレーション回数と制空値 > 0）
  await expect(page.getByText(/10,000回/).first()).toBeVisible();
  await expect(page.getByText(/確保\s+100%/).first()).toBeVisible();

  const airPowerText = await page.locator('span.text-lg.font-bold').first().innerText();
  expect(Number(airPowerText.trim())).toBeGreaterThan(0);

  errorCollector.expectNoErrors();
});

test('編成を保存してリロードすると IndexedDB から復元される', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);

  await page.goto('/#/');
  await page.getByRole('button', { name: /制空権シミュレータ/ }).click();
  await expect(page).toHaveURL(/#\/aircalc$/);
  await expect(page.getByText('マスターデータ読込中')).toBeHidden();

  const remarksInput = page.locator('textarea[placeholder="編成のメモ・補足情報を入力..."]');
  await remarksInput.fill('E2E確認メモ');
  await remarksInput.blur();

  // デスクトップヘッダーの可視「保存」ボタンをクリック
  await page.locator('header').getByRole('button', { name: '保存', exact: true }).click();
  const saveDialog = page.getByRole('dialog');
  await expect(saveDialog).toBeVisible();

  const nameInput = saveDialog.locator('input[placeholder="編成データ名"]');
  await nameInput.fill('E2Eテスト編成');
  await saveDialog.getByRole('button', { name: '保存', exact: true }).click();
  await expect(saveDialog).toBeHidden();

  await expect(page.getByText('E2Eテスト編成').first()).toBeVisible();

  await page.reload();
  await expect(page.getByText('マスターデータ読込中')).toBeHidden();
  await expect(page.getByText('E2Eテスト編成').first()).toBeVisible();
  await expect(page.locator('textarea[placeholder="編成のメモ・補足情報を入力..."]')).toHaveValue('E2E確認メモ');

  errorCollector.expectNoErrors();
});

test('設定画面のテーマ・言語切替が反映されリロード後も保持される', async ({ page }) => {
  const errorCollector = attachPageErrorCollector(page);

  await page.goto('/#/settings');
  await expect(page.getByRole('heading', { name: 'サイト設定' })).toBeVisible();

  const html = page.locator('html');
  const initialMode = await html.getAttribute('data-theme-mode');
  const targetMode = initialMode === 'dark' ? 'light' : 'dark';
  const targetModeLabel = targetMode === 'dark' ? 'Dark' : 'Light';

  await page.getByRole('button', { name: targetModeLabel, exact: true }).click();
  await expect(html).toHaveAttribute('data-theme-mode', targetMode);

  await page.getByRole('button', { name: 'Blue', exact: true }).click();
  await expect(html).toHaveAttribute('data-theme-color', 'blue');

  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Site settings' })).toBeVisible();

  await page.reload();
  await expect(html).toHaveAttribute('data-theme-mode', targetMode);
  await expect(html).toHaveAttribute('data-theme-color', 'blue');
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Site settings' })).toBeVisible();

  errorCollector.expectNoErrors();
});
