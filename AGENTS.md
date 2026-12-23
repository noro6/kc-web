# AGENTS.md

## プロジェクト概要

艦隊これくしょん「制空権シミュレータ v2」のクライアント専用 SPA（Vue 2.6 / Vuetify 2.6 / Vuex 3 / Vue Router 3 / TypeScript 4.9 / Vue CLI 5）。
永続化は IndexedDB（Dexie v5）。マスタは `https://noro6.net/kc-web-data`、共有 URL・みんなの編成・艦隊データ分析は別リポジトリ `kc-web-server`（`VUE_APP_SHORTENER_BASE_URL`）と通信する。

## コンテキスト節約ガードレール（読まない・探さない領域）

以下のパスは巨大またはノイズ源のため、通常の検索・全文読み込みから除外する。

| パス | 理由と扱い |
| --- | --- |
| `dist/` | ビルド出力・ソースマップ（約 259 MB）。調査対象にしない |
| `public/img/` | 艦娘・装備・札画像（約 5,600 ファイル / 235 MB）。読まない |
| `public/master_bk/` | 古いバックアップ JSON（gitignore 対象）。精度が低いため信用・参照しない |
| `package-lock.json` | 約 1.1 MB。依存調査は `package.json` だけ見る |
| `src/classes/item/bonusData.ts` | 外部生成の装備ボーナス定義（約 4,100 行）。必要 ID の部分検索のみ可 |
| `public/START2.json` | 最新ゲーム版の正本マスタ（約 2.1 MB）。全文読込は避け、テスト作成時等に `master.json` から名称・ID を引けない場合だけ部分抽出して使う |
| `src/lib/lang/Translations{JP,EN,CN}.ts` | 各約 1,800 行の辞書。対象キー周辺のみ読み書きする |
| `docs/tasks/` | ローカル作業メモ（gitignore 対象）。仕様の正本にしない |

## 検証コマンドと推奨実行順

`.github/workflows/` と実効 pre-commit hook は未設定（`.git/hooks/*` は旧 `yorkie` の空テンプレートで動作しない）。変更の正しさはローカル実行で確認する。

1. **単一ファイルテスト**: `npx tsx --test tests/<file>.test.ts`（`node:test`、約 0.2 秒）
2. **全体テスト**: `npm test`（`tsx --test tests/*.test.ts`、約 1.5 秒。`tests/itemBonus.todo.ts` は `npm run test:item-bonus` で別実行）
3. **型チェック**: `npx tsc --noEmit`（`.vue` の `<template>` 内は検査されない）
4. **Lint 確認（自動修正なし）**: `npx vue-cli-service lint --no-fix <target>`
   - `npm run lint` はデフォルトで `--fix` によりファイルを書き換えるため、確認だけなら `--no-fix` を付ける。
   - 既存 `tests/` 配下に既知の lint error があるため、無関係なテストファイルを一括修正せず変更対象に絞る。
5. **依存インストール**: `npm install`（指示がない限り依存を変更しない）

ロジック検証は CLI のテスト・型チェック・lint で完結させる。ブラウザ確認はコンテキスト消費が大きいため、UI レイアウトや操作挙動が直接関わる最小範囲に限定する。
`npm run build` および `npm run deploy` は人間が手動実行するため、明示的な指示がない限り走らせない。

## グローバルな非自明規約と安全制約

- **自動編集禁止**: `public/START2.json`、`public/img/**`、`public/master_bk/**`、`src/classes/item/bonusData.ts`。外部ツールやゲーム内から更新するデータであり、AI による編集で不整合や差分爆発が起きるため。
- **人間専用操作**: `git commit`、`git push`、`git tag`、`npm run build`、`npm run deploy`、`src/store/index.ts` の `siteVersion` 変更は明示指示がない限り行わない。
- **推測での計算式改変禁止**: 艦これ計算式はほぼ検証済みであり、実測突合中の箇所（特に対空砲火）もあるため、根拠・実測・指示なしに式を書き換えない。
- **`kc-web-server` との足並み**: 艦隊データ分析の表示項目追加・変更や称号条件変更は別リポジトリ `kc-web-server` と連動するため、フロント単独で仕様を変えず変更要否を確認する。
- **後方互換・機密保護**: `SiteSetting` / `SaveData` / Dexie / バックアップ JSON の既存保存データ互換を壊さない。`.env.local`・`.env.production.local` の実値は出力・コミットしない。

## タスク別ルーティング（Progressive Disclosure）

タスクに着手する前に、該当する 1〜2 ファイルだけ先に読む。

| タスク条件 | 先に読むファイル | 内容（1 行要約） |
| --- | --- | --- |
| `src/classes/` の計算・モデル・定数・テストを触る | `src/classes/AGENTS.md` | UI 非依存原則、定数配置、レガシー残存ファイル、防御的復元ルール |
| `.vue`（`src/components/`・`src/views/`・`src/App.vue`）を触る | `src/components/AGENTS.md` | Vue 2 テンプレート露出罠、`props` 変更リスク、巨大 SFC と翻訳連動 |
| IndexedDB・保存データ・共有 URL・統計 API を触る | `docs/agent/persistence-and-api.md` | Dexie v5、後方互換、`kc-web-server` 契約、外部データソース一覧 |
| 制空・対空・装備ボーナス・自動搭載・統計計算を触る | `docs/agent/domain-calculations.md` | 主要計算クラスの責務地図、実測突合中の地雷、テスト追加・参照方針 |
| 多言語文言・ゲームアプデ・リリース周辺を触る | `docs/agent/i18n-and-release.md` | JP/EN/CN 同期、KC3Kai 動的翻訳、手動リリース・アプデ担当境界 |
| コミット前確認・ステージ済み差分のレビューをする | `docs/agent/review-guide.md` | `git diff --cached` 対象原則、優先チェック観点、出力フォーマット |
