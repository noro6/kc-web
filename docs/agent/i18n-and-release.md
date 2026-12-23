# 多言語翻訳・リリース・ゲームアプデ運用

画面文言の追加・変更、ゲームアップデート対応、リリース周辺・GitHub Releases 本文作成時に参照する。

## 多言語翻訳（VueI18n）

- **静的辞書**: `src/lib/lang/TranslationsJP.ts`（フォールバック正本）、`TranslationsEN.ts`、`TranslationsCN.ts`（各数千行規模）。
  - UI 文言キーを追加・変更・削除するときは 3 ファイルすべてを同時更新し、キー構造のずれやテンプレート側の `$t('Section.Key')` 参照切れを防ぐ。
  - ファイル全体を読まず、対象セクションのキー周辺だけ検索・編集する。
- **動的翻訳との棲み分け**: 英語・簡体字の艦娘名と装備名は、`src/lib/lang.ts` が実行時に jsDelivr 経由で `KC3Kai/kc3-translations` から取得して上書きする。UI 文言の翻訳辞書とマスタ名翻訳を混同しない。

## リリース・デプロイ運用

- **ブランチとタグ**: 開発ブランチは `develop`。リリース時は `main`・タグ（`v2.x.y`）・`gh-pages`（`npm run deploy`）で運用される。
- **リリースノート連動**: `src/classes/releaseNote.ts` は GitHub Releases を取得し、`siteVersion` より新しい未デプロイのリリースを `compareVersion` で除外して未読表示する。

## GitHub Releases 本文作成規約

- **比較対象**: 直近リリースタグを確認し、未タグ状態なら「前回タグ〜`HEAD`」、今回タグ作成済みなら「前回タグ〜今回タグ」を比較する。コミットメッセージだけで断定せず、必要なら差分ファイルや変更概要も確認する。
- **見出し規約（コード連動）**: 見出しは `### 新規`・`### 更新`・`### 修正` に統一し、項目がない見出しは出さない。`src/classes/releaseNote.ts` の `decorateHtml()` が見出し文字列の `新規` / `更新` / `修正` を判定して CSS クラス（`release-heading-new` / `release-heading-update` / `release-heading-fix`）を付与するため、この見出し語を変えない。
- **文体・粒度**:
  - まったく新しい機能追加は `新規`、既存機能の改善は `更新`、不具合対応や誤判定修正は `修正` に分類する。
  - ユーザー向け表現を優先して似た内容をまとめ、重要度の低い内部調整は省く。
  - そのまま GitHub Releases に貼れる Markdown（箇条書き `* ...`）で出力する。

## ゲームアップデート対応の担当境界

- **AI が担当できる範囲**: 定数追加（`src/classes/constants/*` および `src/classes/const.ts` からの再公開）、装備搭載制限（`src/classes/fleet/shipSlotEquipRestriction.ts` 等）、UI、3 言語翻訳、ユニットテスト。
- 外部ツール・ゲーム内更新ファイル（自動編集禁止）およびリリース系操作（人間専用）はルート `AGENTS.md` の制約に従う。
