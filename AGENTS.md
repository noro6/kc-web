# AGENTS.md

> [!IMPORTANT]
> **現在 `v3-modernize` ブランチで Vue 3 / Vite / Pinia / Tailwind CSS v4 / Reka UI へ段階移行中です。**
>
> - 本ドキュメント（および `docs/agent/vue-ui.md` などの既存ガイド）には **Vue 2 / Vuetify 2 / Vuex 3 / Vue CLI 5 時代の記述** が残っています（Phase 4 で最終更新予定）。現在の実装や `package.json` との差異は正常なため、**ズレを異常とみなして不要に精査しないでください。**
> - 移行中の技術スタック・ディレクトリ構成・UI 規約・進捗の正本は [`docs/agent/v3-migration.md`](docs/agent/v3-migration.md) です。
> - 現行の検証コマンドは `npm test` / `npm run typecheck`（`vue-tsc --noEmit`） / `npm run lint`（`eslint .`、自動修正なし）です（実スクリプトは `package.json` 参照）。
> - コンテキスト節約ガードレールおよび安全制約（自動編集禁止・人間専用操作・計算式保護・後方互換・`kc-web-server` 契約）は引き続き有効です。

## プロジェクト概要

艦隊これくしょん「制空権シミュレータ v2」のクライアント専用 SPA（Vue 2.6 / Vuetify 2.6 / Vuex 3 / Vue Router 3 / TypeScript 4.9 / Vue CLI 5）。
永続化は IndexedDB（Dexie v5）。マスタは `https://noro6.net/kc-web-data`、共有 URL・みんなの編成・艦隊データ分析は別リポジトリ `kc-web-server`（`VUE_APP_SHORTENER_BASE_URL`）と通信する。

### 主要ディレクトリ構成

- `src/store/index.ts`: 全マスタ・所持データ・計算状態・`siteVersion` の集約ハブ（変更影響が全画面に及ぶため最小差分）
- `src/classes/`: ドメイン・計算ロジック・永続化・外部 API クライアント
- `src/components/`・`src/views/`・`src/App.vue`: Vue 2 / Vuetify 2 UI 層
- `src/lib/lang/`: 3 言語静的辞書（`src/lib/lang.ts` が KC3Kai 翻訳を動的マージ）
- `tests/`: `node:test` ベースのユニットテスト

## コンテキスト節約ガードレール（読まない・探さない領域）

以下のパスは巨大またはノイズ源のため、通常の検索・全文読み込みから除外する。

| パス | 理由と扱い |
| --- | --- |
| `dist/` | ビルド出力・大容量ソースマップ。調査対象にしない |
| `public/img/` | 大量の画像アセット（艦娘・装備・札）。読まない |
| `public/master_bk/` | 古いバックアップ JSON（gitignore 対象）。精度が低いため信用・参照しない |
| `package-lock.json` | 大容量ロックファイル。依存調査は `package.json` だけ見る |
| `src/classes/item/bonusData.ts` | 数千行規模の外部生成装備ボーナス定義。必要 ID の部分検索のみ可 |
| `public/START2.json` | 大容量の最新正本マスタ。オンラインの `master.json` を参照できない場合は必要 ID・名称のみ部分抽出して使う（全文読込・編集禁止） |
| `src/lib/lang/Translations{JP,EN,CN}.ts` | 数千行規模の辞書。対象キー周辺のみ読み書きする |
| `docs/tasks/` | ローカル作業メモ（gitignore 対象）。仕様の正本にしない |
| `_legacy/` | 移行期間中の一時退避 Vue 2 UI コード。仕様参照時の部分読込のみ可・編集禁止 |

## 検証コマンドと推奨実行順

`.github/workflows/` と実効 pre-commit hook は未設定（`.git/hooks/*` は旧 `yorkie` の空テンプレートで動作しない）。変更の正しさはローカル実行で確認する。

1. **単一ファイルテスト**: `npx tsx --test tests/<file>.test.ts`（`node:test`）
2. **全体テスト**: `npm test`（`tsx --test tests/*.test.ts`。`tests/itemBonus.todo.ts` は `npm run test:item-bonus` で別実行）
3. **型チェック**: `npx tsc --noEmit`（`.vue` の `<template>` 内は検査されない）
4. **Lint 確認（自動修正なし）**: `npx vue-cli-service lint --no-fix <target>`
   - `npm run lint` はデフォルトで `--fix` によりファイルを書き換えるため、確認だけなら `--no-fix` を付ける。
   - 既存 `tests/` 配下に既知の lint error があるため、無関係なテストファイルを一括修正せず変更対象に絞る。

ロジック検証は CLI のテスト・型チェック・lint で完結させる。ブラウザ確認はコンテキスト消費が大きいため、UI レイアウトや操作挙動が直接関わる最小範囲に限定する。

## グローバルな非自明規約と安全制約

- **依存変更の抑制**: 指示がない限り `npm install` や `package.json` 変更を行わない。
- **自動編集禁止**: `public/START2.json`、`public/img/**`、`public/master_bk/**`、`src/classes/item/bonusData.ts`。外部ツールやゲーム内から更新するデータであり、AI による編集で不整合や差分爆発が起きるため。
- **人間専用操作**: `git commit`、`git push`、`git tag`、`npm run build`、`npm run deploy`、`src/store/index.ts` の `siteVersion` 変更は明示指示がない限り行わない。
- **推測での計算式改変禁止**: 艦これ計算式はほぼ検証済みであり、実測突合中の箇所（特に対空砲火）もあるため、根拠・実測・指示なしに式を書き換えない。
- **`kc-web-server` との足並み**: 艦隊データ分析の表示項目追加・変更や称号条件変更は別リポジトリ `kc-web-server` と連動するため、フロント単独で仕様を変えず変更要否を確認する。
- **後方互換・機密保護**: `SiteSetting` / `SaveData` / Dexie / バックアップ JSON の既存保存データ互換を壊さない。`.env.local`・`.env.production.local` の実値は出力・コミットしない。

## タスク別ルーティング（Progressive Disclosure）

タスクに着手する前に、該当する 1〜2 ファイルだけ先に読む。

| タスク条件 | 先に読むファイル | 内容（1 行要約） |
| --- | --- | --- |
| Vue 3 / Vite / ヘッドレス UI 移行作業（`v3-modernize` ブランチ全般・現行 UI 変更） | `docs/agent/v3-migration.md` | 移行の正本：確定スタック・3 層構成・保守規約・既知の落とし穴・進捗・残タスク |
| `src/classes/` の計算・モデル・定数・テストを触る | `docs/agent/classes-and-tests.md` | UI 非依存原則と例外、定数配置、計算モジュール地図、テスト方針 |
| Vue 2 時代の UI（`_legacy/` 配下の `.vue`）を仕様参照する | `docs/agent/vue-ui.md` | 【Vue 2 時代用】テンプレート露出罠・巨大 SFC 注意（新 Vue 3 UI は `v3-migration.md` を参照） |
| IndexedDB・他タブ同期・保存データ・共有 URL・統計 API・`store` 永続化を触る | `docs/agent/persistence-and-api.md` | Dexie v5、`TabSync`、後方互換、`kc-web-server` 契約、外部データ |
| 多言語文言・ゲームアプデ・リリース周辺（GitHub Releases 本文作成含む）を触る | `docs/agent/i18n-and-release.md` | JP/EN/CN 同期、KC3Kai 動的翻訳、アプデ境界、リリース文規約 |
| コミット前確認・ステージ済み差分のレビューをする | `docs/agent/review-guide.md` | `git diff --cached` 対象原則、優先チェック観点、出力フォーマット |
