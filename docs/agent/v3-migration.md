# Vue 3 / Vite / ヘッドレス UI 移行設計書（v3-modernize）

`v3-modernize` ブランチにおける移行の正本ドキュメント。別セッションの AI が本ファイルを読むだけで方針・制約・既知の落とし穴・現在進捗を把握できる状態に保つ。

> **更新ルール（肥大化防止）**: 日々の作業ログ・変更ファイル一覧・テスト件数はここへ追記しない（`git log` に委ねる）。更新対象は「現在ステータス」「未完了タスク」「今後も効く方針・既知の落とし穴」のみ。

---

## 1. 確定方針と技術スタック

- **目的**: Vue 2 + Vuetify 2 + Vuex 3 + Vue CLI 5 から、Vue 3 + Vite + Pinia + ヘッドレス UI + Tailwind CSS v4 へ刷新し、高密度・低クリック数・PC/モバイル両対応の UI と AI 主導の長期保守性を実現する。
- **脱 Vuetify**: Vuetify は廃止し、Reka UI（`shadcn-vue` 方式）＋ Tailwind CSS v4 / CSS 変数に統一する。モーダル多用を避け、文脈を保てる Drawer / Popover / クイック検索を優先する。
- **オーナー承認ゲート方式**: 各 Phase 完了時にローカル起動画面をオーナーが確認・承認してから次 Phase へ進む。
- **旧** `vue-gtag`**（UA-152888142-2）**: サービス終了済みのため撤去済み（必要なら移行完了後に GA4 等を `index.html` へ再導入）。

### 技術スタック

| 領域 | 採用技術 | 備考 |
| --- | --- | --- |
| フレームワーク | Vue 3.5+（`<script setup lang="ts">`） | |
| ビルド / 型検査 | Vite 8 / TypeScript 6 + `vue-tsc` 3 | テンプレート内まで型検査（TS 7 は `vue-tsc` / `typescript-eslint` 未対応のため TS 6.0 系止め） |
| 状態 / ルーター | Pinia 4 / Vue Router 5 | 既存 5 ルート継承（`/`, `/aircalc`, `/manager`, `/list`, `/extra`） |
| 多言語 | Vue I18n 11 | `src/lib/lang/Translations{JP,EN,CN}.ts` と KC3Kai 動的マージを継続 |
| スタイル / UI | Tailwind CSS v4（OKLCH 変数）/ Reka UI | プリミティブは `src/components/ui/` に集約 |
| 一覧 / D&D / アイコン | `@tanstack/vue-virtual` / `@tanstack/vue-table` v9 / `vue-draggable-plus` / `unplugin-icons` (`@iconify-json/mdi`) | |
| グラフ | `chart.js` v4 + `vue-chartjs` v5 + `chartjs-plugin-datalabels` v2 | 共通ラッパーは `src/components/charts/` |
| Lint / テスト | ESLint 10 (Flat Config) / `node:test` (`tsx`) | |
| E2E テスト | Playwright（Chromium / `e2e/`） | 最小スモーク基盤導入済み（Phase 4 で全画面拡充） |

### 検証コマンド

- `npm test`: `src/classes/` 計算・互換・純粋ロジックの回帰テスト（`tsx --test tests/*.test.ts`）
- `npm run typecheck`: テンプレート含む完全型検査（`vue-tsc --noEmit`）
- `npm run lint`: ESLint 確認（`eslint .`・自動修正なし。修正時は `npm run lint:fix`）
- `npm run test:e2e`: Playwright コアスモーク E2E（`e2e/`、外部 API モック済み。Windows での子プロセス残留ハング防止のため `scripts/run-e2e.mjs` 経由で Vite を起動・停止するので、直接 `npx playwright test` ではなく本コマンドを使う）

---

## 2. ブランチ運用と 3 層構成

移行ブランチ `v3-modernize` では、`main` の本番運用（イベント・装備更新等）を止めずに最小コンフリクトで取り込めるよう 3 層を分離する。

| 層 | パス | 方針 |
| --- | --- | --- |
| ① 共有資産 | `src/classes/`、`src/lib/lang/`、`tests/`、`public/` | パス・ファイル名を維持。`shipValidation.ts` のストア依存は `configureMasterProvider` DI 接続済み（Node テスト互換維持） |
| ② 新 Vue 3 UI 層 | `src/components/ui/`、`src/components/<feature>/`、`src/composables/`、`src/stores/`、`src/views/`、`src/styles/`、`src/workers/` | 100% Vue 3 + `<script setup lang="ts">` + Tailwind v4。常に型検査・Lint グリーンを維持 |
| ③ 旧 Vue 2 UI 退避 | `_legacy/` | `tsconfig` / `vite` / `eslint` 対象外。移植時の仕様参照専用（編集禁止）。Phase 4 完了時に削除 |

---

## 3. AI 保守規約・既知の落とし穴

### 設計・UI 共通

- **SFC 粒度と責務 3 分離**: 1 コンポーネント目安 **300〜500 行以内**。純粋計算・モデル・永続化は `src/classes/`、UI 状態・副作用は `src/composables/`・`src/stores/`、表示配線は `src/components/`・`src/views/` に分離する。
- **UI プリミティブ統一**: `src/components/ui/` を組み合わせ、画面固有の `!important` 上書きを禁止する。
- **多言語と文言方針**: 文言変更時は `Translations{JP,EN,CN}.ts` の 3 言語を同時更新する。ユーザー向け文言に開発者用語（`IndexedDB` / `Dexie` / `TabSync` / `legacy` / `ver 4` 等）を出さない。
- **数値フォント・数値入力**: 数値表示に `font-mono`（`0` と `8` の誤認防止）を使わず、サンセリフ（`Inter`）＋ `tabular-nums` を使う（`font-mono` はコード・識別子のみ）。値補正が必要な数値入力欄は `UiInput type="number"` ではなく必ず `UiNumberInput` を使用する。
- **画像保存**: 画面のキャプチャ保存は `src/lib/captureElement.ts` を使う（`html2canvas` 非対応の OKLCH を撮影時だけ rgba へ置換）。
- **IME 確定ガード**: フォームやインライン編集では、日本語変換確定の Enter で誤確定させない。

### Vue 3 / Reka UI / 仮想リスト / CSS / D&D の落とし穴

- **Vue 3.4+** `computed` **の参照同値**: 計算結果が書き戻される同一インスタンスを `calcRevision` 経由で読むときは `computed` ではなく `toRef(() => ...)` を使う（`computed` は参照が同じだと下流へ通知しない）。また `renewFleetReferences` 等で装備を複製するときは、同じインスタンスを指す `allPlanes`（`unionFleet` 含む）も複製後の参照へ差し替える。
- `@tanstack/vue-virtual` **の可変行高**: 行数が同じだと行高を再計算しないため、行高が混在する一覧では `getItemKey` を options の `computed` 内で毎回生成して渡す。
- `UiPopover` **+** `UiTooltip`: `UiTooltip` は受け取った属性を子要素へ透過しないため、`UiPopover` の `#trigger` 直下に `UiTooltip` を置かず、`<button>` 等を直接置いて内側に `UiTooltip` を入れる。
- **scoped CSS の** `:global`: `<style scoped>` 内で `:global(A) .b` と書くと `.b` が捨てられ `A` 自体へ当たるため、`:global` を使わず `A .b` と書く。
- **HTML5 D&D（Vite HMR・Reka UI 干渉防止）**:
  1. 複数コンポーネントを跨ぐ共有ドラッグ状態はモジュールローカル `ref` / `shallowRef` ではなく Pinia ストアで保持する（HMR 分断防止）。必要に応じて `dataTransfer` カスタム MIME をフォールバック併用する。
  2. `effectAllowed`（混在時は `'copyMove'`）と `dragenter`・`dragover` 双方の `dropEffect` を必ず一致させる。
  3. `draggable` 要素を外側ルートに置き、`<UiTooltip>`（Reka UI `Slot`）は内側要素のみを包む。
  4. カード内 `<img>` に `draggable="false"` を付け、`onDragStart` では `dataTransfer` 設定を reactive 更新より先に実行する。

### データ・ストア固有規約

- **Dexie への Proxy 除去**: IndexedDB 書き込み時は `toPlainRecord` 等で Vue Proxy を除去する。
- **外部編成差替の通知**: 外部内容で編成を差し替える処理を追加するときは必ず `saveData.markDecksReplacedExternally` を呼ぶ。
- **クリップボード 3 種ストア（ship / fleet / airbase）**: `localStorage` で永続化し、表示用 `entries` とは別に保存データ全件を保持する（**保存内容を** `entries` **から組み立てない**）。編成切替・計算画面離脱時は対象枠を解除する（`clearTargets`）。`itemPresetTray` と `clipboardTray` の Drawer トレイは相互排他で動作する。
- **バックアップ MIME**: ダウンロード時は旧版同様 `application/octet-stream` を使う（`.txt` 付与防止）。
- **デフォルト計算回数**: `DEFAULT_SIMULATION_COUNT = 10000`。

---

## 4. 10 テーマ・外観設計

- **直交 2 軸（計 10 テーマ）**: `color` 5 種（`neutral` / `blue` / `red` / `green` / `yellow`）× `mode` 2 種（`light` / `dark`）。
- **実装**: `html[data-theme-color="..."][data-theme-mode="..."]` と `src/styles/themes.css` の OKLCH CSS 変数トークンで切替。
- **設定互換**: 旧 6 テーマからの自動マッピング（`mapLegacyTheme` / `toLegacyTheme`）、表示密度、艦娘バナー表示スタイル（`remodel` / `banner`）、計算画面レイアウト（`modern` / `legacy`）は `SiteSetting` で管理。

---

## 5. 後方互換・移行固有の制約

安全制約（自動編集禁止・計算式保護・人間専用操作・機密保護）と `kc-web-server` API 契約の詳細は `AGENTS.md` および `docs/agent/persistence-and-api.md` を参照。移行固有の厳守事項は以下のとおり。

- **IndexedDB / 他タブ同期**: `KcWebDatabase`（`kc-web-database`）の `version(1)`〜`(5)` は書き換えない。現在は `version(6)`（`folders` / `decks` 分離、UI 状態はタブ独立 `localStorage` へ分離）。`disabledDatabase` 分岐・`TabSync` 同期・バックアップ ver 4 互換を維持する。
- **環境変数・配信パス**: `vite.config.ts` の `envPrefix: ['VITE_', 'VUE_APP_']`、`process.env.VUE_APP_SHORTENER_BASE_URL` 互換、GitHub Pages 用 `base: '/kc-web/'` を維持する。

---

## 6. ロードマップと現在進捗

- **現在ステータス**: `Phase 4 進行中（Step 4-3 完了・Step 4-4 最終検証・クリーンアップ待ち）`

### Phase 0：基盤構築 ＋ 10 テーマ PoC（完了・承認済み）

- [x] `_legacy/` 退避、Vite 6 / Vue 3 / TS 5 / Pinia / Router / i18n / Tailwind v4 / Reka UI / ESLint 9 構築、`shipValidation.ts` DI 化、10 テーマトークン・基本 UI プリミティブ・PoC 画面とゲート 0 承認

### Phase 1：アプリ骨格・Pinia ストア・永続化・設定（完了・承認済み）

- [x] 旧 Vuex ストアの 5 Pinia ストア分割、Dexie `version(6)`（`folders`/`decks` 分離）・`TabSync`・バックアップ互換・設定画面・サイドバー/タブバー・トップ画面（`/`）・`vue-gtag` 撤去とゲート 1 承認

### Phase 2：メインシミュレータ移植＆責務分割（完了・承認済み）

- [x] Step 2-1〜2-5 完了（計算エンジン Web Worker 化、基地航空隊・装備スロット/ピッカー、自艦隊・艦娘ピッカー、出撃先/敵編成、計算結果詳細・モダンサマリー刷新、ship/fleet/airbase 3 タブ統合クリップボードトレイ、画像出力 `gkcoi` / `html2canvas`）
- [x] 装備プリセット Drawer トレイ化、対空砲火詳細刷新、艦隊詳細の火力試算・戦闘別残機数対応、Phase 0 PoC 残骸クリーンアップ
- [x] `v-dialog` 多用箇所の整理（クリップボード・装備プリセットを Drawer トレイ化済み。残るピッカー・詳細計算系ダイアログは現状維持でゲート 2 判定）
- [x] **【オーナー OK ゲート 2】**

### Phase 3：艦隊管理・データ分析・鎮守府カルテ（完了・承認済み）

- [x] `@tanstack/vue-table` v9 ベースの共通データテーブル（`UiDataTable`）実装
- [x] `chart.js` v4 + `vue-chartjs` v5 へのグラフ基盤刷新（`src/components/charts/`）
- [x] `/manager` シェル・反映/共有タブ・装備管理タブ（`ItemManagerTab`）移植、ホーム画面導線有効化
- [x] 旧 `Ships.vue` 一式（一覧・艦隊分析・分析・ステータス上昇・比較・札管理・艦娘編集）および `ShipImportDiff.vue`（成長の記録）を責務 3 分離で移植（札管理の画像出力は `captureElement` 対応）
- [x] 旧 `FleetStatics.vue`・`AdmiralCarteTab.vue`・各種統計タブ（`ShipAnalysisTab`, `ItemAnalysisTab`, `SlotExpansionView` 等）の分割移植（カルテ画像出力は `captureElement` 対応）
- [x] **【オーナー OK ゲート 3】**

### Phase 4：共有機能・その他ツール・最終検証・クリーンアップ（進行中）

- [x] みんなの編成（`/list`）・URL 共有（`/d/:code`, `/f/:code`, `?data=`/`?d=`/`?stockid=`）・編成共有/アップロード UI 移植
- [x] `ExtraCalculator`（`/extra`）移植
- [x] ヘッダー多目的入力欄の読込処理移植（①デッキビルダー形式編成 ②在籍艦娘 JSON ③所持装備 JSON、`?predeck=` / `#import:` / `window.load*` 接続、艦隊選択・札上書き確認ダイアログ対応）
- [x] `/savedata` 編成整理専用画面（Box / エクスプローラー風）の設計・実装（本来の `/list`＝みんなの編成と役割分離）
- [x] 好きな艦娘（推し艦・秘書艦）設定の追加（既存 `bookmarkedShipIds` とは分離）と背景表示・設定プレビュー連動
- [x] トップ画面（`/`）の未移行メニュー有効化および v1→v2 データ引き継ぎ本実装・互換検証
- [ ] 既存ブラウザデータ（IndexedDB / 設定 / バックアップ JSON / URL 共有）引き継ぎ検証
- [ ] モバイル表示検証（幅 640px 未満の保存・別名保存・共有・元に戻す・やり直す導線の配置・操作性確認を含む）・Playwright 回帰テスト拡充（最小スモーク基盤は Phase 2 で導入済み）
- [ ] `_legacy/` 削除・`AGENTS.md` および `docs/agent/*.md` の Vue 3 向け最終更新
- [ ] **【オーナー OK ゲート 4（リリース判定）】**

---

## 7. 別チャット引き継ぎプロトコル

1. `git branch --show-current` が `v3-modernize` であることを確認する。
2. 本ドキュメントの「現在ステータス」「未完了タスク」「既知の落とし穴」を確認する。
3. `git status -sb` と `git log -n 5 --oneline` で直近作業状態を確認する。
4. 現在 Phase の未完了タスクに沿って作業を進め、Phase 移行前にはオーナー OK ゲートを確認する。
