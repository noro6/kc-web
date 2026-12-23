# ステージ済み変更レビューガイド

ユーザーがステージ済み変更のレビュー、コミット前確認、git index の確認を依頼したときに参照する。

## 対象とノイズ除外

- 明示的に求められない限り **ステージ済み変更のみ**（`git diff --cached --stat` と `git diff --cached`）を対象とし、未ステージ変更は含めない。
- ファイルは変更せず、指摘と確認結果の報告にとどめる。
- `public/**`（画像・`START2.json`）および `src/classes/item/bonusData.ts` の大容量差分は、明示的な指示がない限り精査対象から外す。

## プロジェクト固有の優先チェック観点

1. **Vue 2 テンプレート露出漏れ**: `.vue` の `<template>` に追加・変更した識別子・メソッド・定数が `<script>` 側（`data` / `props` / `computed` / `methods`）から参照可能か確認する（`tsc --noEmit` では検出できない）。
2. **UI 影響と副作用**: `.vue` の変更で PC / モバイル双方の崩れ、画面遷移、Vuex `store` 依存、`vue/no-mutating-props: off` による意図しない `props` 書き換えがないか確認する。
3. **永続化・後方互換性**: `src/classes/siteSetting.ts`、`src/classes/saveData/saveData.ts`、`backupHelper.ts`、`src/classes/db.ts` の変更で初期値補完・シリアライズ/デシリアライズ・既存保存データ復元が壊れていないか確認する。
4. **`kc-web-server` 契約整合**: 統計・称号・共有 API（`userStockShare.ts`, `fleetStaticsHelper.ts`, `deckShare.ts`, `stockShare.ts`, `presetShare.ts`）の変更でサーバー側仕様との不整合がないか確認する。
5. **計算式の安全性・テスト**: 対空砲火など既存計算式への無根拠な改変、`null` / `undefined` / 境界値の扱い、挙動変更に対するテスト不足がないか確認する。
6. **3 言語翻訳整合**: `TranslationsJP.ts`・`TranslationsEN.ts`・`TranslationsCN.ts` 間のキー欠落や `$t()` 参照切れがないか確認する。

## 出力フォーマット

- 先頭に `Findings` を重大度順で並べる（各指摘: 重大度、ファイル/シンボル名、ユーザー影響、リスク理由、推奨検証）。
- 差分の羅列ではなく、挙動後退・ユーザー影響を中心に書く。
- 短い変更概要と残る未検証リスクを `Findings` の後に置く。
- 明確な問題が見つからなかった場合も、その旨を明言し、残る未検証リスクとコミットメッセージ欄にそのまま貼れる簡潔な日本語コミットメッセージを別枠で添える。
