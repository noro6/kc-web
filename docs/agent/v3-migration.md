# Vue 3 / Vite / ヘッドレス UI 移行設計書（v3-modernize）

別チャットの AI が本ファイルを読むだけで、決定事項・技術スタック・制約・現在進捗を引き継いで作業できるマスター設計書です。  
**Phase 進行時や重要な方針変更時は、必ず本ファイルの「現在ステータス」「チェックリスト」「決定履歴」を更新してください。**

---

## 1. 概要・目的と確定方針

- **目的**: Vue 2.6 + Vuetify 2.6 + Vuex 3 + Vue CLI 5 という旧技術スタックから、**Vue 3 + Vite + Pinia + ヘッドレス UI + Tailwind CSS v4** へ全面刷新し、UI/UX と AI 主導での長期保守性を引き上げる。
- **脱 Vuetify**: Vuetify は廃止する（Vuetify 2 は Vue 3 / `@vue/compat` で動作せず、Vuetify 3 でも高密度 UI との思想ミスマッチや `!important` 上書きが再発しやすいため）。ヘッドレス UI（Reka UI / `shadcn-vue` 方式）＋ Tailwind CSS v4 / CSS 変数で統一する。
- **UI/UX モダン刷新**: 現行の見た目を無理に維持せずモダンに刷新する。ただし大枠（**基地航空隊・艦娘/艦隊・敵を設定し、計算結果を出す**）と既存機能・データ互換は維持する。
- **オーナー承認ゲート方式**: **最終的なデザイン・機能の OK 判定はオーナー（ユーザー）が行う。** 各 Phase 完了時にローカル起動した画面をオーナーに確認してもらい、フィードバック反映・OK 承認後に次 Phase へ進む。
- **責務分離の徹底**: 移行と同時に巨大 SFC（例: 旧 `AdmiralCarteTab.vue` 3,898 行、`ItemList.vue` 3,599 行、`FleetAll.vue` 3,385 行、`ShipList.vue` 2,593 行、`Ships.vue` 2,271 行）を解体し、保守性の高い小モジュール構成へ刷新する。

### 移行対象の現状規模（分岐時点の実測）

| 項目 | 規模 |
| --- | --- |
| `.vue` ファイル | 91 本（約 58,210 行） |
| `src/**/*.ts`（巨大データ・辞書除く） | 85 本（約 26,072 行） |
| `src/store/index.ts` | 596 行 |
| `src/router/index.ts` | 5 ルート |
| `v-*` タグ | 63 種類（`v-dialog`: 105、`v-tooltip`: 112、`v-data-table`: 9、`v-range-slider`: 21、`v-expansion-panel`: 21、`v-menu`: 13、`v-pagination`: 4、`v-autocomplete`: 1） |
| `mdi-*` アイコン | 221 種類 |
| `$vuetify` JS API 参照 | 24 箇所（`theme.dark` 15、`lang.current` 5 等） |

---

## 2. 確定技術スタック

| 領域 | 移行前（現行） | 移行後（確定） | 採用理由・補足 |
| --- | --- | --- | --- |
| フレームワーク | Vue 2.6（Options API） | **Vue 3.5+**（`<script setup lang="ts">`） | 細粒度リアクティビティが高密度・多箇所連動 UI に最適。既存挙動・i18n の移植ロスが最小 |
| ビルドツール | Vue CLI 5（Webpack 5） | **Vite** | 起動・HMR・ビルドの高速化。脆弱性パッチ用 `overrides` の負担を解消 |
| 型検査 | TypeScript 4.9（`tsc`） | **TypeScript 5 + `vue-tsc`** | **テンプレート内まで完全型検査**し、AI がコードを書いても実行時エラーを機械検出 |
| 状態管理 | Vuex 3 | **Pinia** | 責務別に 4〜5 ストアへ分割。TS 型推論と保守性が大幅向上 |
| ルーティング | Vue Router 3 | **Vue Router 4** | 既存 5 ルート（`/`, `/aircalc`, `/manager`, `/list`, `/extra`）を継承 |
| 多言語（i18n） | Vue I18n 8 | **Vue I18n 9+** | 既存 `src/lib/lang/Translations{JP,EN,CN}.ts` と KC3Kai 動的マージを継続 |
| スタイリング | SCSS + Vuetify 2 + `common.css` | **Tailwind CSS v4**（OKLCH CSS 変数トークン） | AI 主導での生成・保守相性が最も高い。10 テーマを CSS 変数でクリーンに管理 |
| ヘッドレス UI | Vuetify 2 | **Reka UI**（`shadcn-vue` 方式） | Dialog / Drawer / Popover / Tooltip / Select / Tabs / Slider（範囲対応）/ Accordion 等のアクセシビリティと挙動を委譲し、`src/components/ui/` に集約 |
| データテーブル | `v-data-table`（9 箇所） | **`@tanstack/vue-table`** | ソート・検索・ページネーションを共通ラッパー 1 つで吸収 |
| 仮想スクロール | なし | **`@tanstack/vue-virtual`** | 艦娘・装備の大量リスト描画を高速化 |
| アイコン | `@mdi/font` + `v-icon` | **`unplugin-icons` + `@iconify-json/mdi`** | 既存 `mdi-*` 221 種の名前を活かしつつ使用分のみ軽量 SVG 化 |
| グラフ | `vue-chart-3` + Chart.js 3 | **`chart.js` v4 + `vue-chartjs` v5** | Vue 3 正式対応版へ刷新 |
| ドラッグ＆ドロップ | `vuedraggable` 2 | **`vue-draggable-plus`** | Vue 3 対応版へ刷新 |
| Lint / 検証 | ESLint 7 (airbnb) / `node:test` | **ESLint 9 (Flat Config)** / `vue-tsc --noEmit` / **既存 `npm test`（`node:test`）** / **Playwright**（導入予定） | ロジックテストは維持し、主要画面の自動確認・回帰検知に Playwright を導入予定 |

### 旧 `vue-gtag`（`UA-152888142-2`）の扱い（決定済み）

- 旧 Universal Analytics（`UA-152888142-2`）はサービス終了済みのため**撤去**（新 `package.json` には未導入）。アクセス解析が必要になれば、移行完了後に GA4 等を `index.html` へ再導入する。

---

## 3. ブランチ運用とディレクトリ構成（3 層分離戦略）

- **移行ブランチ**: `v3-modernize`（`main` コミット `b3cd08f8` から分岐。分岐時点で `develop` も同一コミット）
- **運用方針**: 移行完了まで `main` の本番運用（艦これのイベント・装備更新対応等）は止めず、3 層分離で最小コンフリクト取り込みを実現する。

| 層 | パス | 方針 |
| --- | --- | --- |
| **① 共有資産（現パス維持）** | `src/classes/`、`src/lib/lang/`、`tests/`、`public/` | **場所とファイル名を変えない**。`main` に入るゲームアプデ・装備ボーナス（`bonusData.ts`）・計算式修正・翻訳更新を `git merge` / `cherry-pick` で最小コンフリクトで取り込む |
| **② 新 Vue 3 UI 層（ルート直下を Vite + Vue 3 化）** | `src/components/ui/`、`src/components/<feature>/`、`src/composables/`、`src/stores/`、`src/views/`、`src/styles/` | 最初から 100% Vue 3 + `<script setup lang="ts">` + Tailwind v4 のみで構成し、**常に `vue-tsc`・ESLint・Vite ビルドがグリーンな状態**を保つ |
| **③ 旧 Vue 2 UI（一時退避・Phase 0 作成）** | `_legacy/`（旧 `src/components/`, `src/views/`, `src/App.vue`, `src/store/index.ts`, `src/css/`, `src/plugins/vuetify.ts` 等） | `tsconfig` / `vite` / `eslint` の対象外とし、**移植時の仕様参照専用（編集禁止）**として保持。全画面の移植・検証完了後にフォルダごと削除する |

### `src/classes/` のストア依存解消方針

- 既存例外である `src/classes/fleet/shipValidation.ts` の `@/store/index` 直接 import は、Phase 0〜1 で Pinia ストアまたは DI 可能な形へ安全に切り替える（`src/classes/` が Node 上の `npm test` で引き続き直接動作する互換性を維持すること）。

---

## 4. AI 主導開発のための保守・設計規約

今後オーナーがコードを隅々まで目視しなくても品質と保守性を保てるよう、以下をルール化する。

1. **SFC 粒度の制限**: 1 コンポーネントの目安は **300〜500 行以内**。巨大 SFC は絶対に再発させず、画面単位・セクション単位・部品単位へ分割する。
2. **責務の 3 分離**:
   - **純粋計算・ドメインモデル・永続化・API**: `src/classes/`（Vue / Pinia / window 非依存を原則維持）
   - **UI 状態・操作ロジック・副作用**: `src/composables/`（および `src/stores/`）
   - **表示・イベント配線**: `src/components/`・`src/views/`
3. **UI プリミティブ統一**: 各画面は原則 `src/components/ui/`（Reka UI ベース 15〜20 種）を組み合わせる。画面ごとの場当たり的な CSS や `!important` 上書きを禁止する。
4. **機械検証の徹底**: 変更ごとに以下を実行し、エラーを残さない。
   - `npx vue-tsc --noEmit`（テンプレート含む完全型検査）
   - ESLint チェック（対象ファイル or 全体）
   - `npm test`（`src/classes/` 計算・互換ロジックの回帰検証）
   - （Phase 0 以降適宜）Playwright による主要画面レンダリング・テーマ切替・コンソールエラー確認
5. **多言語の同時更新**: 画面文言を追加・変更したら `src/lib/lang/TranslationsJP.ts`・`TranslationsEN.ts`・`TranslationsCN.ts` の 3 言語を同時更新する。
6. **数値フォント規約**: 数値表示には `font-mono`（`JetBrains Mono` は `0` にドットが入り小サイズで `8` に見えやすいため）を使わず、サンセリフ（`Inter`）＋ `tabular-nums` を使用する。`font-mono` はコード・識別子表記のみに限定する。
7. **HTML5 ドラッグ＆ドロップ規約（Vite HMR・Reka UI 干渉防止）**:
   - **共有ドラッグ状態は Pinia ストアで保持する**: 複数コンポーネント間を跨ぐ D&D 状態（例: `useShipDragStore`）にモジュールローカル `ref` / `shallowRef` を使わない。Vite HMR で片側だけ再読込されるとモジュール実体が分断され、ドロップ先がドラッグを検知できず禁止カーソルになる。必要に応じて `dataTransfer` カスタム MIME 判定をフォールバック併用する。
   - **`effectAllowed` と `dropEffect` を必ず整合させる**: ドラッグ元の `effectAllowed`（コピー／移動混在時は `'copyMove'`）と、ドロップ先の `dragenter`・`dragover` **双方**で設定する `dropEffect` が不一致だとブラウザがドロップを拒否する。
   - **`draggable` 要素を `<UiTooltip>`（Reka UI `Slot`）で包まない**: `<UiTooltip :disabled="... || isDragging">` の直下に `draggable` 要素を置くと、`dragstart` 直後の `disabled` 反転による `Slot` 再パッチでドラッグが破綻する。`draggable` 要素を外側ルートに置き、`<UiTooltip>` は内側要素のみを包む。
   - **内部 `<img>` と `onDragStart` 順序**: ドラッグ対象カード内の `<img>` には `draggable="false"` を付与し、`onDragStart` では `dataTransfer.effectAllowed` / `setData` を reactive 状態更新より先に実行する。

---

## 5. デザインシステムと 10 テーマ設計

### デザイン思想

- **高密度・高視認性・低クリック数のモダンツール UI**: 艦これシミュレータは情報密度と一覧性が命の専門ツールであるため、過剰な余白で一覧性を落とさず、Linear / Raycast / モダン分析ダッシュボードのような洗練された密度を目指す。
- **PC・モバイル両対応**: PC では多ペインで一覧性を確保し、モバイルではボトムシート・タブ切替で快適に操作できるレスポンシブ設計を最初から組み込む。
- **モーダル依存の解消**: 旧 `v-dialog` 105 箇所をすべてモーダルで再現せず、文脈を保てる **Drawer（Slide-over）**・**Popover**・**クイック検索** へ適宜整理する。
- **艦娘バナー表示スタイル（切替候補）**: 高解像度・透過の `public/img/ship/remodel/{id}.png` を活かすヘッダーデザインと、従来の `banner/{id}.png`（`240×60` 比率・`120×30` 表示等）を設定で切り替え可能にする方針（詳細なレイアウト・永続化項目は Phase 1〜2 で設計）。

### 10 テーマ（直交 2 軸：`color` 5 種 × `mode` 2 種）

- **`color`（5 系統）**:
  - `neutral`（黒白系）: 無彩色・最もニュートラルで情報が見やすい基準テーマ
  - `blue`（青系）: 空・海・深海をイメージしたトーン
  - `red`（赤系）: 桜・紅系（彩度を抑えた上品なローズ〜クリムゾン）
  - `green`（緑系）: 翠・深緑系
  - `yellow`（黄系）: ライトでも眩しくなく可読性を保つアンバー〜シャンパンゴールド調
- **`mode`（2 種）**: `light` / `dark`（計 10 種類）
- **実装方式**:
  - `html[data-theme-color="..."][data-theme-mode="..."]` 属性で切替。
  - Tailwind CSS v4 + **OKLCH 色空間の CSS 変数トークン**（`--bg-app`, `--bg-surface`, `--bg-elevated`, `--border-subtle`, `--border-strong`, `--text-primary`, `--text-secondary`, `--text-muted`, `--accent`, `--accent-foreground` 等）で定義し、10 テーマすべてで明度・コントラスト比を揃える。

### 旧 `SiteSetting.themeDetail`（6 種）からの後方互換マッピング

既存ユーザーの保存設定を初回読み込み時に新テーマへ自動マッピングする（`src/classes/siteSetting.ts` の既存互換を壊さない）。

| 旧 `SiteTheme` | 新 `color` | 新 `mode` |
| --- | --- | --- |
| `'light'` | `neutral` | `light` |
| `'dark'` / `''` | `neutral` | `dark` |
| `'ice'` | `blue` | `light` |
| `'deep-sea'` | `blue` | `dark` |
| `'pink'` | `red` | `light` |
| `'green'` | `green` | `light` |

---

## 6. 後方互換・外部契約・安全制約（厳守）

詳細は `docs/agent/persistence-and-api.md` および `AGENTS.md` も必ず参照すること。

1. **IndexedDB / 他タブ同期**:
   - `KcWebDatabase`（DB 名 `kc-web-database`、Dexie `version(5)`、8 テーブル）を維持。**既存の `version(1)`〜`version(5)` は書き換えない**。
   - `store.state.disabledDatabase` 相当の IndexedDB 利用不可環境分岐を維持。
   - `TabSync`（`src/classes/tabSync.ts`、`BroadcastChannel` + `localStorage` フォールバック）の 8 テーブル同期を維持。
2. **保存データ互換**:
   - `SiteSetting` / `SaveData` / バックアップ JSON（`backupHelper.ts`）/ URL 共有圧縮文字列の互換を維持する。
3. **`kc-web-server` 契約**:
   - `deckShare`（`POST /api/deck-shares`, `GET /api/deck-shares/:code`）
   - `stockShare`（`POST /api/stocks`, `GET /api/stocks/:code`、旧 Firebase 20 文字キー互換維持）
   - `presetShare`（`POST /api/presets`, `GET /api/presets/search`）
   - `userStockShare`（`POST /api/user-stocks`, `GET /api/analyze-result?v=2&period=...`、`validateAnalyzeResultV2` 維持）
   - `firebaseManager.ts`（`POST /api/shorten` および LZString 圧縮配列の要素順序維持。ファイル名だけで死蔵扱いして削除しない）
4. **環境変数・配信パス**:
   - 既存 `.env*.local` の `VUE_APP_SHORTENER_BASE_URL` と互換を保つため、Vite の `envPrefix` 設定等で読み込めるようにする（`.env*.local` の実値は出力・コミットしない）。
   - GitHub Pages 用の `base: '/kc-web/'` を維持する。
5. **自動編集禁止・計算式保護・人間専用操作**:
   - 自動編集禁止: `public/START2.json`, `public/img/**`, `public/master_bk/**`, `src/classes/item/bonusData.ts`
   - 根拠・実測・指示なしに艦これ計算式や丸め順序を変更しない（特に対空砲火）。
   - 人間専用操作: 明示指示がない限り `git commit`, `git push`, `git tag`, `npm run build`, `npm run deploy`, `siteVersion` 変更は行わない。

---

## 7. 段階ロードマップと現在進捗

- **現在ステータス**: `Phase 2 進行中（Step 2-5 完了・次は v-dialog 整理＆オーナー OK ゲート 2）`

### Phase 0：基盤構築 ＋ デザイン＆10 テーマ PoC（完了・承認済み）
- [x] 旧 Vue 2 UI を `_legacy/` へ退避し、`tsconfig` / `vite` / `eslint` 対象外に設定
- [x] Vite + Vue 3.5+ + TypeScript 5 + `vue-tsc` + Pinia + Vue Router 4 + Vue I18n 9+ + Tailwind CSS v4 + Reka UI + `unplugin-icons` (`@iconify-json/mdi`) セットアップ
- [x] `src/classes/` の疎通確認と `npm test` 全通過確認（`envPrefix` / `base: '/kc-web/'` 含む、`shipValidation.ts` DI 化＋ユニットテスト追加済み）
- [x] 10 テーマ（5 色系統 × light/dark）OKLCH CSS 変数トークン実装
- [x] 基本 UI プリミティブ（`src/components/ui/`）作成
- [x] シミュレータ主要画面（ヘッダー・サイドバー・基地・艦隊カード・敵・計算結果サマリー）の動くデザイン PoC 作成
- [x] **【オーナー OK ゲート 0】** ローカル起動した画面で 10 テーマ・レイアウト・情報密度・操作感を確認し承認を得る

### Phase 1：アプリ骨格・Pinia ストア・永続化・設定（完了・承認済み）
- [x] 旧 `src/store/index.ts` を責務別 Pinia ストア（`master` / `stock` / `saveData` / `setting` / `ui`）へ分割
- [x] `shipValidation.ts` の `@/store/index` 直接依存を Node テスト互換を保ちつつ解消（`masterStore.connectShipValidation()` で接続）
- [x] Dexie v5・`TabSync`（8 テーブル）・i18n（KC3Kai 動的マージ）・10 テーマ切替（旧 6 テーマ互換マッピング `mapLegacyTheme` / `toLegacyTheme`、表示密度、艦娘バナー表示スタイル含む）接続
- [x] セーブデータ構造刷新（**Dexie `version(6)`**: `folders` / `decks` 分離・旧 `savedata('root')` 自動移行・UI 状態分離・1 編成単位の自動保存 & Undo/Redo・D&D / フォルダー移動・バックアップ ver 4 互換作成/復元 UI）
- [x] グローバルナビ・設定画面（Drawer ＆ `/settings`）・セーブデータ管理の基本導線（ツリー・検索・CRUD・`/list` 診断ビュー）を実装
- [x] トップ画面（`/`：`HomeView`・メイン/おまけカード（未移行はモック表示）・データ引き継ぎ/サイト連携/更新履歴/ご支援アコーディオン）を実装、ヘッダーの仮 Vuetify ロゴを撤去
- [x] `vue-gtag`（旧 `UA-152888142-2`）の GA4 対応または撤去をオーナー確認・反映（撤去確定・新構成に未導入）
- [x] **【オーナー OK ゲート 1】**

### Phase 2：メインシミュレータ移植＆責務分割（進行中）
- [x] Step 2-1: 計算エンジン最適化（最小 DTO・ホットループ事前インデックス化・常時 O(1) ヒストグラム集計）・Web Worker 化（最新優先制御・同期フォールバック）・`airCalc` ストア・モダン 2 ペイン / クラシック縦並び（順序入替＆最小化）骨格
- [x] Step 2-1: 実装備スロット行（`ItemSlotRow`）・`ItemTooltip` / `ShipTooltip` / `EnemyTooltip`・`itemUI` CSS 反映・設定画面ライブプレビュー
- [x] Step 2-2: 基地航空隊（旧 `AirbaseAll` / `Airbase` / `AirbaseTarget`）・実装備スロット編集（搭載数・改修値・熟練度・D&D）・共通装備ピッカー基盤（`@tanstack/vue-virtual`・比較・ブラックリスト・プリセット）の分割移植
- [x] Step 2-3: 自艦隊・艦娘/装備リスト（`@tanstack/vue-virtual`・`vue-draggable-plus`・高速フィルタ）の分割移植
- [x] Step 2-4: 出撃先/敵編成（旧 `WorldList` / `EnemyFleetAll` / `EditableEnemyList`）の分割移植
- [x] Step 2-5: 計算結果詳細（旧 `MainResult`・機体別詳細・触接・対空砲火・航空戦・支援・夜襲）の分割移植
- [ ] `v-dialog` 多用箇所を Drawer / Popover / クイック検索へ適宜整理
- [ ] **【オーナー OK ゲート 2】**

### Phase 3：艦隊管理・データ分析・鎮守府カルテ（未着手）
- [ ] `@tanstack/vue-table` ベースの共通データテーブル実装
- [ ] `chart.js` v4 + `vue-chartjs` v5 へのグラフ基盤刷新
- [ ] 旧 `Ships.vue`・`AdmiralCarteTab.vue`・各種統計タブ（`ShipAnalysisTab`, `ItemAnalysisTab`, `SlotExpansionView` 等）の分割移植
- [ ] **【オーナー OK ゲート 3】**

### Phase 4：共有機能・その他ツール・互換性最終検証・クリーンアップ（未着手）
- [ ] みんなの編成（`/list`）・URL 共有（`/d/:code`, `/f/:code`）・`ExtraCalculator`・画像出力（`gkcoi` / `html2canvas`）移植
- [ ] ヘッダー多目的入力欄の読込処理移植（現状は欄のみ仮置き。Enter / 送信で旧版同様に ①デッキビルダー形式編成 ②在籍艦娘 JSON ③所持装備 JSON の順で判定する。`?predeck=` 除去、設定 `importAllDeck` / `importFleetName`、艦隊選択ダイアログ、札上書き確認、`/aircalc` 遷移、成功・失敗通知、読込中表示、失敗時の欄クリアを含む。同じ判定経路で URL `?predeck=` / `#import:` 取り込みも接続する。既存資産: `Convert.loadDeckBuilder`、クリップボード側デッキビルダー読込、設定スイッチ、`externalImportHelper.ts`）
- [ ] `/savedata` 編成整理専用画面（Box / エクスプローラー風：複数選択・一括移動・一括色変更・更新日時ソート・プレビュー等）の設計・実装（本来の `/list`＝みんなの編成と役割分離）
- [ ] 好きな艦娘（推し艦・秘書艦）設定の追加（攻略・編成用の既存 `bookmarkedShipIds` とは分離）と、背景表示（ON/OFF・不透明度・10 テーマ視認性調整）および設定画面プレビュー等への艦娘連動
- [ ] トップ画面（`/`）の未移行メニューカード有効化および v1→v2 データ引き継ぎの本実装・互換検証
- [ ] 既存ブラウザデータ（IndexedDB / 設定 / バックアップ JSON / URL 共有）引き継ぎ検証
- [ ] モバイル表示検証・Playwright 回帰テスト整備
- [ ] `_legacy/` 削除・`AGENTS.md` および `docs/agent/*.md` の Vue 3 向け最終更新
- [ ] **【オーナー OK ゲート 4（リリース判定）】**

---

## 8. 別チャットでの AI 引き継ぎプロトコル

新しいチャットセッションで移行作業を再開する場合、AI は最初に以下を行うこと。

1. `git branch --show-current` で現在のブランチが **`v3-modernize`** であることを確認する。
2. 本ドキュメント（`docs/agent/v3-migration.md`）の「現在ステータス」「確定方針」「決定履歴」を確認する。
3. `git status -sb` と直近コミット（`git log -n 5 --oneline`）で作業状態を確認する。
4. 現在の Phase と未完了タスクに沿って次の作業を提案・実行する（Phase 移行前には必ずオーナー OK ゲートを確認する）。
5. 重要な決定・方針変更・Phase 完了があった場合は、本ドキュメントの進捗と下記の決定履歴を更新する。

---

## 9. 決定履歴

| 日付 | 内容 |
| --- | --- |
| 2026-12-26 | Vue 3.5+ / Vite / Pinia / Vue Router 4 / Vue I18n 9+ / Tailwind CSS v4 / Reka UI（`shadcn-vue` 方式）への刷新方針を確定 |
| 2026-12-26 | React / Svelte ではなく Vue 3 を採用（高密度連動 UI との相性・既存挙動/i18n の移植ロス最小化） |
| 2026-12-26 | 3 層分離戦略（共有資産維持 / 新 Vue 3 UI 層 / `_legacy/` 一時退避）および 10 テーマ設計（`neutral`/`blue`/`red`/`green`/`yellow` × `light`/`dark`）を確定 |
| 2026-12-26 | `main`（`b3cd08f8`）から移行ブランチ `v3-modernize` を作成し、本設計書を整備 |
| 2026-12-26 | Phase 0 基盤構築完了：旧 Vue 2 UI/設定を `_legacy/` へ退避、Vite 6 / Vue 3.5 / TS 5 / `vue-tsc` / Pinia 3 / Vue Router 4 / Vue I18n 11 / Tailwind CSS v4 / Reka UI 2 / `unplugin-icons` (`@iconify-json/mdi`) / ESLint 9 Flat Config へ刷新 |
| 2026-12-26 | `src/classes/fleet/shipValidation.ts` の `@/store/index` 直参照を `configureMasterProvider` DI 方式へ切替（Node テスト互換維持、単体テスト追加）。`vite.config.ts` で `envPrefix: ['VITE_', 'VUE_APP_']` および `process.env.VUE_APP_SHORTENER_BASE_URL` の `define` 互換、本番 `base: '/kc-web/'` を設定 |
| 2026-12-26 | 10 テーマ OKLCH CSS 変数トークン（`src/styles/themes.css`）、Reka UI ベース 14 プリミティブ（`src/components/ui/`）、高密度シミュレータ PoC（`AirCalcPocView.vue` 等）および UI Kit 比較画面（`/extra`）を実装。`npm test` 263/263・`vue-tsc --noEmit`・`eslint .` すべて 0 エラー確認済み |
| 2026-12-26 | オーナー OK ゲート 0 承認（艦娘/敵バナー `240×60` 比率修正・艦種表示削除・ダーク `red`/`green`/`yellow` 彩度調整反映後） |
| 2026-12-26 | 旧 `vue-gtag`（`UA-152888142-2`）は UA 終了済みのため撤去確定（必要なら移行完了後に GA4 等を `index.html` へ再導入） |
| 2026-12-26 | 艦娘カードのバナー表示は高解像度透過 `remodel/{id}.png` と従来 `banner/{id}.png` を設定で切り替え可能にする方針を記録（詳細設計は Phase 1〜2） |
| 2026-12-26 | Phase 1 実装・検証完了：`_legacy/src/store/index.ts` を責務別 5 Pinia ストア（`master` / `stock` / `saveData` / `setting` / `ui`）へ分割し、実マスタ（`master.json` / `cells.json`）・`ShipValidation.configureMasterProvider`・Dexie v5（`version(1)`〜`(5)` 無変更・`toPlainRecord` で Proxy 除去）・`disabledDatabase` 分岐・`TabSync` 8 テーブル同期・`SiteSetting` v3 拡張（`themeColor` / `themeMode` / `densityMode` / `shipBannerStyle`・`mapLegacyTheme` / `toLegacyTheme`）・Vue I18n 11（KC3Kai 動的マージ）・設定 Drawer & `/settings`・`SaveData` ツリー & `/list` を接続。ブラウザ検証で発見したリロード時の `保存されたデータ` 重複不具合（`!v.isDirectory && v.isUnsaved`）および英語 1015px 幅のヘッダー重なりを修正。`npm test` 271/271・`vue-tsc --noEmit`・`npm run lint` 0 エラー確認済み（ゲート 1 確認待ち） |
| 2026-12-26 | セーブデータ構造を Dexie `version(6)`（`folders` / `decks` 2 テーブル分離、`version(1)`〜`(5)` 無変更）へ刷新。UI 状態（開閉・選択・タブ・メイン ID）をタブ独立 `localStorage` へ分離し、`commitCalcManagerUpdate` による 1 編成単位の自動保存（`enabledAutoSave` / `isUnsaved`）・Undo/Redo（最大 20 件）・`TabSync` ピンポイント同期・競合検知・D&D / フォルダー移動ダイアログ・バックアップ ver 4 互換作成/復元 UI を実装。実バックアップ（43 フォルダー / 416 編成 / 外部データ 4 件）の往復検証含む `npm test` 274/274・`vue-tsc`・`eslint` 全 0 エラー |
| 2026-12-26 | ゲート 1 フィードバック反映：①旧 `Const.FILE_COLORS` 全 18 色の塗りアイコン反映（`src/lib/fileColors.ts`・ライト/ダーク対応）と 18 色カラーピッカー（`FileColorPicker.vue`）を編集ダイアログ＆`/list` に復活 ②サイドバーヘッダーの見切れ（`編成… 417`）を解消（件数バッジ廃止・タイトル全文表示） ③紛らわしい「サイドバー固定」ピン＆設定スイッチを廃止し、トグル開閉状態の `localStorage` 記憶方式へ統一 ④サイドバー下部に折りたたみ式「外部データ (N)」セクション（一括削除・移動で保存格上げ）を追加 |
| 2026-12-26 | サイドバー UX 追加改善：①新規フォルダー作成ダイアログにカラーピッカー追加 ②色パレットを旧 18 色維持＋6 色追加の 24 色へ拡張（8 列グリッド） ③「フォルダーを全て開く」を「現在の編成をツリーで表示」（`revealDeckInTree`）へ差し替え ④サイドバー下部のデバッグ風ステータス欄（`v2.57.2`・`Dexie v6`・マスタ件数）を撤去（件数はヘッダーのバージョンバッジ `title` に集約） |
| 2026-12-26 | Phase 1 仕上げ・ゲート 1 承認：①カラーピッカーを 12 列 × 2 段化し余白解消、「現在の編成をツリーで表示」は不要のため撤去、補足情報欄を拡大 ②「情報を変更」ダイアログに最終更新日時・文字数カウンター復活、フォルダー移動ダイアログを検索欄＋色付きアイコン対応（`MoveFolderDialog.vue`） ③設定・バックアップ・同期ヘルプの開発者向け用語（`KC3Kai 同期済み` / `legacy` / `IndexedDB` / `Dexie v6` / `TabSync` / `ver 4` 等）を撤去しブラウザ毎保存の案内へ統一 ④バックアップダウンロード MIME を旧版同様 `application/octet-stream`（`.txt` 付与防止）へ修正 ⑤表示密度トークンを設定画面・サイドバーツリー行へも連動。`npm test` 275/275・`vue-tsc`・`eslint` 全 0 エラー確認済み。本来の `/list`（みんなの編成）とは別に、編成整理専用の `/savedata`（Box 風）画面を今後追加する方針を記録 |
| 2026-12-26 | Phase 1 ステージレビュー指摘対応・旧機能パリティ確保：①デバッグ用バックアップ実ファイルをアンステージ・削除（`tests/saveDataMigration.test.ts` 参照先を `docs/tasks/` 配下へ変更） ②`saveData.ts` を `saveDataUiStorage.ts` / `saveDataHistory.ts` / `saveDataRecord.ts` ヘルパーへ責務分割し、再帰ソート・`deleteFolder`/`syncFromTabSync` の履歴整合と競合保護・`saveCurrentDeck` 誤新規作成防止・`reorderActiveTabs`/`createUnsavedDeck`/`saveDeckAs` 追加 ③`BackupRestoreDialog` の空配列 `"[]"` 上書きバグ修正（`inspectBackupStocks` で実件数判定）＋`BackupPromptDialog`・`ReleaseNoteDialog`/`ReleaseNoteList` 移植 ④デフォルト熟練度 16 種＋一括変更 UI（`PlaneInitialLevelSection.vue`）復元、設定スイッチ親見出し復元、数値入力（シミュレーション回数・司令部 Lv・ディレイ）の確定時保存化 ⑤`SaveDataTabBar.vue`（PC 横タブ D&D・外部データ海域表示・モバイル一覧・閉じる確認）、`SaveDataRenameDialog.vue`、ヘッダー保存/別名保存/Undo/Redo/GitHub リンク、`useGlobalShortcuts.ts`（`Ctrl+S`/`Z`/`Y`）追加 ⑥サイドバーの右クリックメニュー・タッチ端末用 `⋮` メニュー・ソート確認ダイアログ・D&D 表示整合・ダイアログ `Enter`/`Ctrl+S` 確定・編成クリック時の `/aircalc` 遷移対応 ⑦Phase 1 主要 UI の 3 言語（JP/EN/CN）`UI.*` i18n 化と開発者向け文言撤去（装備 UI プレビューは Phase 2 送りとして明記） |
| 2026-12-26 | 数値表示フォントを `font-mono`（`JetBrains Mono`）からサンセリフ（`Inter`）＋ `tabular-nums` に統一（小サイズで `0` のドットが `8` に誤認されるため）。`SaveDataTabBar` の全タブ閉じで外部データ一括削除（`includeExternal`、デフォルト ON）にも対応 |
| 2026-12-26 | トップ画面（`/`：`HomeView.vue`）をミニマル・ランチャー型（優先順位：制空権シミュレータ＞艦娘/装備管理＞おまけ＞サイト設定＞みんなの編成、`neutral` でも視認性を保つ定型機能カラー適用＋更新履歴ダイジェスト＋引き継ぎ/サイト連携タブ切替）として実装（未移行メニューはモック表示）。`AppHeader` の仮 Vuetify ロゴ（`src/assets/logo.svg`）を削除しテキスト表記へ整理（正式ロゴ差し替え用 TODO 記載）、`/` と `/aircalc` のナビアクティブ状態を分離 |
| 2026-12-26 | 好きな艦娘（推し艦・秘書艦）を設定して背景表示や設定画面サンプル表示等に活用する機能は、共通の艦娘選択 UI と全画面・10 テーマが揃う Phase 4 の仕上げとして実装する方針を記録（既存の攻略用 `bookmarkedShipIds` とは役割を分離する想定） |
| 2026-12-26 | Phase 2 Step 2-1 完了：計算エンジンを `src/classes/aerialCombat/simulationRunner.ts` へ純粋化・高速化（`JSON.stringify` 廃止・最小 DTO・ホットループ事前インデックス化・常時 O(1) `slotHistogram` 集計）し、Web Worker（`airCalc.worker.ts` / `airCalcWorkerClient.ts`・最新優先キャンセル・同期フォールバック）へ切り出し。`@tanstack/vue-virtual` と `vue-draggable-plus` を導入。`SiteSetting.airCalcLayout`（`'modern'` / `'legacy'`）と `itemUI` CSS（`src/styles/item-ui.css`・`!important` なし）を追加。`useAirCalcStore`（`shallowRef` + `markRaw`・明示コマンド API・Undo/Redo 連動）・`ItemSlotRow`・各 Tooltip・設定画面ライブプレビュー・`/aircalc` 実データ接続骨格（モダン 2 ペイン / クラシック縦並び＋`VueDraggable` 順序入替＋最小化）を実装。固定乱数一致テストで旧アルゴリズムと 100% 一致・100,000 回 573.8ms を確認 |
| 2026-12-26 | デフォルト計算回数を 5,000 → **10,000 回**へ引き上げ（`DEFAULT_SIMULATION_COUNT = 10000`）。`SiteSetting.simulationCountMigratedTo10k` フラグを導入し、v6 移行時（初回読込時）に 10,000 以下だった既存設定を 1 回限り 10,000 回へ自動補正（10,000 超や移行後の手動変更値は保護）。次セッションは Step 2-2（実装備スロット編集 UI・共通装備ピッカー基盤・基地航空隊完全移植）から再開 |
| 2026-12-26 | Step 2-1 レビュー指摘対応：①編集の履歴・自動保存を計算完了から切り離し、計算が破棄されても編集を失わない構造へ変更（`runCalculation` が入力抽出直後に `commitEdit`） ②計算画面の再読込判定を `editedDate` 比較から `saveData.externalDeckRevisions`（他タブ同期・競合反映・復元時のみ加算）＋ `airCalcStore.syncMainDeck()` へ変更。**外部の内容で編成を差し替える処理を追加するときは `markDecksReplacedExternally` を必ず呼ぶ** ③Undo/Redo の対象を常にメイン編成へ統一 ④Worker の生成・読込失敗時も同期実行へフォールバック ⑤基地の装備行は防空札のときだけ防空制空値を表示、陣形選択は旧版同様に全陣形を表示 ⑥旧アルゴリズム一致テストのマスタキー誤り（対空・雷装等が 0 になっていた）を修正し、確保〜喪失の全状態を通す 3 ケースへ拡張、`tests/airCalcStore.test.ts` を追加。`npm test` 291/291・`vue-tsc`・`eslint` エラー 0 |
| 2026-12-26 | Phase 2 Step 2-2 完了：①`UiDialog` に `hideHeader` / `bodyClass` 追加、`airCalc` ストアに基地クリップボード状態追加 ②装備スロット D&D ロジック（`itemSlotDragLogic.ts`・`useItemSlotDrag.ts`）と `ItemSlotRow.vue` 完全編集化（搭載数・改修値・熟練度 Popover、特効タグ、D&D 交換/移動/Ctrl コピー、Popover/D&D 中 Tooltip 抑止） ③共通装備ピッカー基盤（`itemPickerFilter.ts`・`useItemPicker.ts`・`@tanstack/vue-virtual` 対応の `ItemPickerList` ほか 8 分割コンポーネント：比較/ブラックリスト/在庫確認/プリセット含む） ④Airbase 系 7 コンポーネント分割移植（`AirStatusResultBar` / `AirbaseTargetDialog` / `AirbaseBulkUpdateDialog` / `AirbaseClipboardDialog` / `AirbaseDetailDialog`（軽量 SVG 残機数ヒストグラム＆触接ドーナツ）/ `AirbaseUnitCard` / `AirbaseSection`）を `AirCalculatorView.vue` に接続し、旧 `CalcAirbasePreviewSection.vue` を削除 ⑤3 言語 `UI.*` キー同期・`tests/itemSlotDrag.test.ts` & `tests/itemPickerFilter.test.ts` 追加。`npm test` 304/304・`vue-tsc`・`eslint` 全 0 エラー確認済み（次は Step 2-3 自艦隊・艦娘リスト移植） |
| 2026-12-26 | Step 2-2 レビュー指摘対応・旧機能パリティ確保：①基地詳細に旧版の火力計算（陸偵補正・触接・特効・クリティカル・残機数分布、内訳ツールチップ）を復元。計算は `src/classes/aerialCombat/airstrikeDamage.ts` へ純粋化（計算式は無変更） ②詳細画面の編集は `useAirbaseDetail.ts` の作業コピーで再計算し、閉じたときにだけ編成へ反映 ③画像保存を `src/lib/captureElement.ts` へ集約（`html2canvas` が読めない OKLCH を撮影時だけ rgba へ置換）。**画面の画像保存は必ずこれを使う** ④装備ピッカーの並べ替えパネル・絞り込みチップ・スマホ用シート・検索語保持・補強増設の比較元を復元し、一覧を行 / グリッドの部品へ分割 ⑤計算完了後も画面が古い結果のままになる不具合を修正。Vue 3.4 以降の `computed` は同じ参照を返すと下流へ通知しないため、**計算結果が書き戻されるインスタンスを `calcRevision` 経由で読むときは `computed` ではなく `toRef(() => …)` を使う**（基地だけはストア側で参照を更新） |
| 2026-12-27 | Phase 2 Step 2-3 完了：①`airCalc` ストアに `renewFleetReferences`（艦隊・艦娘・装備・連合艦隊の参照更新）および艦娘・艦隊クリップボード状態を追加、`itemPickerFilter` の艦娘一括配備時に補強増設装備も母集団へ含めるよう対応 ②純粋ロジック＆composable 層整備（`shipDragLogic` / `useShipDrag` / `fleetMutations` / `fleetWarnings` / `shipPickerFilter` / `useShipPicker` / `useAutoEquip`） ③共通艦娘ピッカー 5 部品（`@tanstack/vue-virtual`・`ResizeObserver` 自動列数・`UiDrawer` 詳細絞り込み・お気に入り編集）、`ShipTooltip` 旧版パリティ完全化、`ShipCard`（`remodel` / `banner` 切替・ステータス編集・装備スロット D&D・艦娘スワップ D&D・装備置き場）、`FleetInfoBar` / `FleetDetailDialog` / `FleetStatusPanel`（遠征チェッカー）、`AutoEquipDialog`、補助ダイアログ 6 種（一括設定・艦娘/艦隊クリップボード・お札一括更新・艦隊名・`gkcoi` 画像出力）、`FleetUnitPanel` / `FleetSection` を分割移植し、`AirCalculatorView.vue` に接続（旧 `CalcFleetPreviewSection.vue` 削除） ④3 言語 `UI.*` キー同期、単体テスト追加（`shipPickerFilter` / `fleetMutations` / `fleetWarnings` / `shipDragLogic` ほか）。`npm test` 338/338・`vue-tsc --noEmit`・`npm run lint` 全 0 エラー確認済み（次は Step 2-4 出撃先/敵編成移植） |
| 2026-12-27 | Step 2-3 レビュー指摘対応・旧機能パリティ確保：①数値入力を `UiNumberInput`（`src/lib/numberInput.ts`）へ共通化。打鍵ごとの補正で値を打ち込めない不具合を解消し、**補正が必要な数値入力欄は `UiInput type="number"` ではなく必ずこれを使う** ②`ShipCard` のステータス編集を `ShipStatusEditor` へ分離（未変更なら履歴・再計算を発生させない。開閉だけで Lv99 以下の耐久改修が失われる旧版由来の不具合も解消） ③`@tanstack/vue-virtual` は行数が同じだと行高を再計算しないため、**行高が混在する一覧では `getItemKey` を options の `computed` 内で毎回生成して渡す** ④スマホ幅の艦隊撮影で艦隊情報が写らない問題、画像出力タブの選択内容・生成画像の消失、艦娘 ID 975 の配置演出、回転翼機フィルタの無効化、空の艦娘クリップボード、艦隊名の無変更確定・IME 確定、12 隻表示時の随伴艦隊タブを修正。`npm test` 350/350・`vue-tsc --noEmit`・`eslint` エラー 0 |
| 2026-12-27 | Phase 2 Step 2-4 完了：①UI プリミティブ拡張（`UiSelect` グループ選択 `groups` / `contentClass` 追加、`UiDialog` 上端固定 `alignTop` 追加） ②純粋ロジック整備（`enemyMutations.ts` / `enemyPickerFilter.ts` / `worldPickerLogic.ts`）とストア接続（`airCalc` に `renewBattleReferences`・`updateBattle` 時の基地ターゲットクランプ＆`setDefense`・`applyEnemyMasterUpdate`、`saveData` に `updateEnemyMasterInHistories`） ③敵・海域関連 10 コンポーネント分割移植（`EnemyTooltip` / `EnemyDetailCard` / `EnemyDetailDialog` / `EnemyPickerDialog`（`@tanstack/vue-virtual` + `ResizeObserver`）/ `WorldMapStage` / `WorldPatternPreview` / `WorldPickerDialog`（一括入力・難易度・拡大マップ・防空遷移）/ `EnemyFleetCard`（D&D・主戦切替・撃沈フラグ）/ `EnemySection`（`captureElement`・航路・単戦ボス警告・基地派遣先連携）/ `EditableEnemySection`）を `AirCalculatorView.vue` に接続し、旧 `CalcEnemyPreviewSection.vue` を削除 ④3 言語 `UI.*` キー同期、単体テスト追加（`enemyMutations` / `enemyPickerFilter` / `worldPickerLogic` / `airCalcStore` 拡張）。`npm test` 363/363・`vue-tsc --noEmit`・`npm run lint` 全 0 エラー確認済み（次は Step 2-5 計算結果詳細移植） |
| 2026-12-27 | Step 2-4 レビュー指摘対応・旧機能パリティ確保：①敵艦の行を押してもメニュー（変更・はずす・撃沈フラグ）が開かない不具合を修正。`UiTooltip` は受け取った属性を中の要素へ渡さないため、**`UiPopover` の `#trigger` 直下に `UiTooltip` を置かず、`button` を直接置いてその内側に `UiTooltip` を入れる** ②通常艦隊で 7 隻以上いるマスの敵を全件表示、敵艦ツールチップを艦娘用の無効設定から切り離し、海域選択は同じ編成の間だけ直前の海域を保持（`resolveInitialWorldArea`） ③敵編成の変更で防空の難易度が「甲」へ戻る旧版由来の不具合を修正 ④`updateBattle` で主戦の味方陣形を計算側の艦隊へ反映（旧版は主戦を選び直すまで表示と計算がずれていた） ⑤`renewBattleReferences` で `mainEnemies` / `escortEnemies` も新しい参照へ差し替え ⑥一括入力フッターのボタン位置を固定し連打による誤展開を防止、撮影時に戦闘形式・陣形が薄く写る問題を修正。`npm test` 370/370・`vue-tsc --noEmit`・`eslint` エラー 0 |
| 2026-12-27 | 艦娘ピッカー絞り込み UX 刷新・ロジック最適化：①PC を右端オーバーレイドロワー（旧 `ShipPickerFilterDrawer.vue` 削除）からダイアログ内・左インラインペイン（Split-Pane、開閉状態を `localStorage` 保持、一列モード時は幅拡張）、モバイルをボトムシート（`UiDrawer side="bottom"`）へ刷新 ②再利用部品として `ShipFilterPanel.vue`（3 タブ：基本・装備／属性／ステータス範囲、ピル型トグル・セグメント化・艦種対象外整理・**格納庫増設セクション独立**・**装備搭載可否/増設装備の全アイコン表示**）・`ShipFilterStatusSection.vue`・`ShipFilterActiveChips.vue`（**常時 1 行固定高＋横スクロール＋常設リセットでレイアウトシフト解消**）を追加 ③ツールバー常時クイックトグルを `最終改造のみ` → `高速` → `補強増設開放済` → `お気に入り` 順に拡充（お気に入り未登録時は編集ダイアログへ誘導し登録後に自動 ON） ④`shipPickerFilter.ts` の在庫早期絞込・`itemById` lazy Map・`usedByMasterId`/同条件 `Map`/ソート後バケット 1 パス化・非在庫モードの `luckRange` 判定漏れ修正・`cloneShipFilter`・`useShipPicker.ts` の永続化デバウンス（250ms＋`flushPersistFilter`）を実施。3 言語 `UI.*` キー同期、`tests/shipPickerFilter.test.ts` 拡充 |
| 2026-12-27 | Phase 2 Step 2-5 完了：①`UiInput`/`UiNumberInput`/`numberInput.ts` を小数入力（`step` / `integer`）対応へ拡張、`airstrikeDamage.ts` に `summarizeDamageDistribution` 共通化と `getCriticalBonus` export、`AirstrikeTermsTooltip.vue` に基地航空隊補正・敵連合補正条件・熟練度クリティカル補正・弾薬補正値の旧版パリティを反映 ②純粋ロジック＆作業コピー管理層を整備（`mainResultLogic.ts` / `antiAirLogic.ts` / `nightAttackLogic.ts` / `usePlaneDetail.ts`） ③`ContactRatePanel.vue` の 2 系統（対敵通常/連合）表示拡張、共通 `AirstrikeCalculatorPanel.vue`（旧 `AirbaseFirepowerPanel.vue` を統合削除）、`PlaneDetailDialog.vue`、`AntiAirCalculatorPanel.vue`、`AirstrikeFleetPanel.vue`、`AirstrikeSupportPanel.vue`、`AntiSubmarineSupportPanel.vue`、`AircraftNightAttackPanel.vue` を分割移植 ④メイン計算結果セクション 5 部品（`MainResultPlaneTable` / `MainResultBattleTabs` / `MainResultEnemyTable` / `MainResultSupportTable` / `MainResultSection`）を実装し、`AirCalculatorView.vue`（モダン/クラシック）・`FleetDetailDialog.vue`・`EnemyDetailDialog.vue`・`AirbaseDetailDialog.vue` へ接続 ⑤3 言語辞書からプレースホルダー文言を削除・`UI.種` 追加 |
| 2026-12-27 | Step 2-5 レビュー指摘対応：①再計算ボタンや基地変更など艦隊を作り直さない再計算で、艦娘側の装備に古い計算結果が残る不具合を修正。**`renewFleetReferences` で装備を複製するときは、同じインスタンスを指す `allPlanes`（`unionFleet` を含む）も複製後の参照へ差し替える**（Step 2-3 由来） ②夜襲 CI の選択を候補の位置ではなく名称で保持し、装備・搭載数の変更で別の CI に変わる不具合を修正 ③艦隊詳細の航空戦火力は旧版同様、残機数分布（全戦闘終了後の値）を使わず搭載数を直接指定（`disableDistribution`） ④詳細計算で日進に大型飛行艇を載せたときの搭載数を 1 に修正、本計算中に開いた場合は再計算、装備変更直後も制空状態の表示を維持 ⑤触接率の制空状態を矢印キーで切替可能に、敵の詳細計算で自艦隊が空のときの文言を修正 |
| 2026-12-27 | 計算結果セクション（`MainResultSection`）モダン化：情報を落とさず視認性を向上。①ヘッダーへ計算回数バッジと「10万回計算」ボタンを集約し青バナーを撤去 ②`MainResultPlaneTable` にミニバナー・残存率ミニバー・行高固定の全滅/棒立ちヒートカラー・2 段戦闘ヘッダー・同一列サマリー行（平均制空値/敵制空値/制空状態バッジ/陣形/縦 2 段残燃弾）・右下埋め込み消費予測 KPI パネルを統合し、再計算時の点滅＆レイアウトシフトを抑止（`displayedResults` 保持） ③戦闘切替タブを `MainResultAirPhasePanel` へ一本化し、制空バーと確率テーブルの二重表示を 1 表統合（旧 `MainResultBattleTabs` / 一時導入した `MainResultOverviewBar` を削除） ④`MainResultEnemyTable` / `MainResultSupportTable` に空データ時の 1 行コンパクト表示（支援艦隊は全艦隊展開トグル付）と強弱表現を追加。`mainResultLogic.ts` に表示ヘルパーと `SupportFleetRow` 拡張を追加し 3 言語 `UI.*` キーを同期 |
| 2026-12-27 | モダン表示最上部サマリ（`CalcResultSummary`）刷新・処理時間表示移植：①`calcSummaryLogic.ts` に基地半径不足判定（`AirbaseSection` と共有）と損耗リスク集計（最大全滅率/最大棒立ち率）を切り出し `tests/calcSummaryLogic.test.ts` を追加 ②`AirStatusResultBar` に `hideLeftLabel` を追加し、旧制空分布バーを統一バーへ置換 ③ヘッダー戦闘切替チップへ全戦の制空状態ミニバッジを付与し、「詳細へ」ジャンプボタン・損耗リスク KPI（上位ツールチップ付）・注意バッジ（敵搭載数未確定/基地半径不足/索敵不足/航空偵察不足）を実装、`displayedResults` 保持で再計算点滅を抑止 ④旧仮 KPI（対空CI/ボーキ/鋼材/索敵補正）を撤去 ⑤`MainResultSection` へ `id="main-result-section"` と計算回数・所要時間表示を移植。3 言語 `UI.*` キー同期 |
| 2026-12-27 | 艦娘クリップボード機能刷新（Dexie スキーマ無変更）：①`src/lib/shipClipboardStorage.ts`（`localStorage` 永続化・重複移動/ピン維持・未ピン上限 30 件 FIFO・メモ最大 40 文字・`cloneShipForSlot`）と `useShipClipboardStore`（`shallowRef` + `markRaw`・`storage` イベント他タブ同期・`targetSlot` 管理）を新設 ②`useUiStore` / `ToastContainer` にトーストアクションボタン対応を追加 ③`shipDragLogic` / `useShipDrag` を艦隊⇄クリップボード双方向 D&D 対応に拡張（`effectAllowed='copyMove'`・`dropEffect` 切替） ④配置済み `ShipCard` の 📋 ボタン 1 個で対象艦娘付きトレイを開き、トレイ上部の `[クリップボードへ追加]` および各カードの `[この枠へ置き換え]` / `[空き枠へ配備]` へ一本化。空スロットは `ShipClipboardPopover`（0 件時は muted＋案内 Popover、1 件以上はクイック貼付）へ置換 ⑤PC 非モーダル右スライドトレイ／モバイルボトムシートの `ShipClipboardDrawer` & `ShipClipboardItemCard`（`<article>` を `<UiTooltip>` 外へ出し全 `<img>` に `draggable="false"`）を実装し旧 `ShipClipboardDialog.vue` を削除（艦隊一括登録は既存の艦隊クリップボードに任せ 1 隻単位に専念）。`tests/shipClipboardStorage.test.ts` 追加・`tests/shipDragLogic.test.ts` 拡充・3 言語 `UI.*` キー同期 |
| 2026-12-27 | 計算結果 UI 刷新後のレビュー指摘対応：①ダークテーマで随伴艦隊バーの縞模様が画面全体の背景に当たる不具合を修正。**scoped スタイルで `:global(A) .b` と書くと `.b` が捨てられ `A` 自体へ当たるため、`:global` を使わず `A .b` と書く**（トップ画面のダーク用タイル色 11 か所も同じ原因で効いていなかったため修正） ②設定タブを Tab キーで選択できるように修正 ③航空偵察スコア不足の注意バッジを「航空偵察不足」へ変更し、索敵不足と区別 |
| 2026-12-27 | 艦隊クリップボード刷新 ＆ 統合クリップボードトレイ化（Dexie スキーマ無変更）：①`shipClipboardStorage.ts` から `normalizeSerializedClipboardShip` を切り出し、`fleetClipboardStorage.ts`（`localStorage` 永続化・1 艦隊単位・配列長/空スロット保持/`isTray`→`null`・未ピン上限 20 件 FIFO・メモ最大 40 文字・`cloneShipsForFleet` で `items`/`exItem` 独立複製）を新設 ②`useClipboardTrayStore`（`[艦娘]` / `[艦隊]` タブ状態集約）と `useFleetClipboardStore`（`shallowRef` + `markRaw`・`storage` イベント他タブ同期・デッキビルダー逆順一括追加）を新設し、`useShipClipboardStore` のドロワー開閉状態を統合トレイへ移管 ③`airCalcStore.tempFleetList` 系および `saveData.ts` の未使用 `tempShipList` / `tempFleetList` を撤去 ④統合トレイ UI 4 部品（`ClipboardTrayDrawer` / `ShipClipboardTabContent` / `FleetClipboardTabContent` / `FleetClipboardItemCard`）を実装し旧 `ShipClipboardDrawer.vue` / `FleetClipboardDialog.vue` を削除（艦隊 2 列ミニカード・インラインメモ・検索・対象艦隊展開/新規艦隊追加・デッキビルダー読込対応） ⑤`tests/fleetClipboardStorage.test.ts` 追加・3 言語 `UI.*` キー同期 |
| 2026-12-27 | 艦娘クリップボード D&D の Vite HMR 再発防止対応：`useShipDrag` の進行中状態をモジュールローカル `shallowRef` から Pinia ストア（`useShipDragStore`）へ移行し、`dataTransfer` カスタム MIME（`CLIPBOARD_SHIP_DRAG_MIME`）フォールバックと `onDragStart` 順序（`dataTransfer` 先行設定）を適用。再発防止のため Section 4 に HTML5 D&D 規約を明文化 |
| 2026-12-27 | 基地クリップボード刷新 ＆ 3 タブ統合トレイ化（Dexie スキーマ無変更）：①`shipClipboardStorage.ts` から `serializeClipboardItem` / `normalizeSerializedClipboardItem` / `canonicalClipboardItem` を export し、`airbaseClipboardStorage.ts`（`localStorage` 永続化・4 スロット固定/空枠保持/`mode`・`battleTarget` 非保持・未ピン上限 30 件 FIFO・メモ最大 40 文字・`cloneAirbaseItems` で独立複製）を新設 ②`useAirbaseClipboardStore`（`shallowRef` + `markRaw`・`storage` イベント他タブ同期）と `useAirbaseClipboardDrag`（Pinia 状態保持＋MIME フォールバック）を新設し、`useClipboardTrayStore` を `ship` / `fleet` / `airbase` 3 タブ化 ③`airCalc.ts` の `tempAirbaseList` 系および `saveData.ts` の未使用 `tempAirbaseList` / `tempAirbaseAllList` を撤去 ④`useClipboardTrayActions` へ 3 種アクションを集約し、`ClipboardTrayDrawer` を `AirCalculatorView.vue` へ引き上げ（防空モード・艦隊最小化時も動作）⑤`AirbaseClipboardItemCard` / `AirbaseClipboardTabContent` を実装・`AirbaseSection` / `AirbaseUnitCard` へ接続（D&D 展開対応）・旧 `AirbaseClipboardDialog.vue` 削除。`tests/airbaseClipboardStorage.test.ts` 追加・3 言語 `UI.*` キー同期 |
| 2026-12-28 | クリップボード刷新のレビュー指摘対応：①3 種のクリップボードストアで、表示用 `entries` とは別に保存データ全件を保持し、マスタ未収録の項目や起動時の復元前の操作で保存済みの内容が消える不具合を修正（**保存内容を `entries` から組み立てない**） ②編成の切替・計算画面からの離脱時に展開先の対象枠を解除し、別編成の同じ位置を上書きする不具合を修正（`clearTargets`） ③対象枠が装備置き場のときは上書きせず空き枠を探すよう修正 ④メモ入力で日本語変換の確定 Enter により編集が終わる不具合を修正。`tests/clipboardStores.test.ts` 追加 |
| 2026-12-28 | ヘッダー多目的入力欄は見た目のみ先行配置し、Enter / 送信後の読込処理は未移行のまま残している。編成・在籍・装備・URL 取り込みをまたぐ互換機能のため、**Phase 4** のチェックリストへ記載した。同じ判定経路で `?predeck=` / `#import:` も接続する |
