# 多言語翻訳・リリース・ゲームアプデ運用

画面文言の追加・変更、ゲームアップデート対応、リリース周辺の確認時に参照する。

## 多言語翻訳（VueI18n）

- **静的辞書**: `src/lib/lang/TranslationsJP.ts`（フォールバック正本）、`TranslationsEN.ts`、`TranslationsCN.ts`（各約 1,800 行）。
  - UI 文言キーを追加・変更・削除するときは 3 ファイルすべてを同時更新し、キー構造のずれやテンプレート側の `$t('Section.Key')` 参照切れを防ぐ。
  - ファイル全体を読まず、対象セクションのキー周辺だけ検索・編集する。
- **動的翻訳との棲み分け**: 英語・簡体字の艦娘名と装備名は、`src/lib/lang.ts` が実行時に jsDelivr 経由で `KC3Kai/kc3-translations` から取得して上書きする。UI 文言の翻訳辞書とマスタ名翻訳を混同しない。

## リリース・デプロイの境界

- **ブランチとタグ**: 開発ブランチは `develop`。リリース時は `main`・タグ（`v2.x.y`）・`gh-pages`（`npm run deploy`）で運用される。
- **人間専用操作**: `git commit`、`git push`、`git tag`、`npm run build`、`npm run deploy`、`src/store/index.ts` の `siteVersion` 更新はすべて人間が手動で行う。AI は明示指示がない限りこれらを実行しない。
- **リリースノート連動**: `src/classes/releaseNote.ts` は GitHub Releases を取得し、`siteVersion` より新しい未デプロイのリリースを `compareVersion` で除外して未読表示する。

## ゲームアップデート対応の担当境界

- **手動・外部ツール更新（AI 編集禁止）**: `public/START2.json`、`public/img/**`、`src/classes/item/bonusData.ts`。
- **AI が担当できる範囲**: 定数追加（`src/classes/constants/*` および `src/classes/const.ts` からの再公開）、装備搭載制限（`src/classes/fleet/shipSlotEquipRestriction.ts` 等）、UI、3 言語翻訳、ユニットテスト。
