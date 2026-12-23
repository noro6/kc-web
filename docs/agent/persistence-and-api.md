# 永続化・共有・外部 API 契約

IndexedDB、他タブ同期、保存データ互換、`kc-web-server` および外部データソースに関わる変更時に参照する。

## ローカル永続化（IndexedDB / Dexie v5）と他タブ同期

- 正本: `src/classes/db.ts`（`KcWebDatabase`、DB 名 `kc-web-database`、現在 `version(5)`）。
- テーブル（8 種）: `savedata`, `items`, `ships`, `setting`, `itemPresets`, `manualEnemies`, `outputHistories`, `quests`。
- 既存の `version(1)`〜`version(5)` の定義は書き換えない。スキーマ変更時は必ず新しい `version(6)` を追加する（既存利用者のブラウザ DB アップグレードが壊れるため）。
- IndexedDB 利用不可環境を示す `store.state.disabledDatabase` の分岐を壊さない。
- **他タブ同期（`src/classes/tabSync.ts`）**: `TabSyncScope` は `KcWebDatabase` の 8 テーブルと 1 対 1 対応し、`BroadcastChannel`（未対応環境は `localStorage` の `storage` イベント）で他タブへ更新通知する。新テーブル追加や DB 書き込み経路追加時は `TabSyncScope` および `src/store/index.ts` の同期通知・購読もあわせて更新する。

## 設定・セーブデータ・バックアップ互換

- **`src/classes/siteSetting.ts`**: コンストラクタで既存保存オブジェクトを受け取り、欠損・不正値を安全な初期値へ正規化する（例: `restoreCardProudItems`, `restoreItemStatusFilters`）。新フィールド追加時は既存データにキーが存在しない前提で初期値を補う。
- **`src/classes/saveData/saveData.ts`**: 編成ツリー構造と URL 共有圧縮文字列（`createURLSaveDataString` 等）の後方互換を維持する。既存短縮キー（`i`, `s`, `r`, `l`, `sl` 等）の意味を変更しない。
- **`src/classes/saveData/backupHelper.ts`**: 在籍艦娘・所持装備の手動更新フラグ（`isManualInput`）のメタデータ抽出・再適用（`extractManualBackupMeta`, `applyManualBackupMetaToShips`）など、既存バックアップ JSON 復元を壊さない。

## 外部バックエンド `kc-web-server`

`src/classes/saveData/*` の各クライアントは `process.env.VUE_APP_SHORTENER_BASE_URL` をベース URL とし、失敗時は `{ ok: false, status }`（通信・CORS エラーは `status: 0`）を返す。

| ファイル | 主なエンドポイント | 契約上の注意点 |
| --- | --- | --- |
| `src/classes/saveData/deckShare.ts` | `POST /api/deck-shares`, `GET /api/deck-shares/:code` | 共有 URL `/d/:code`。`MAX_NAME_LENGTH = 100`、`MAX_REMARKS_LENGTH = 10000`（サーバーの文字数カウントと整合） |
| `src/classes/saveData/stockShare.ts` | `POST /api/stocks`, `GET /api/stocks/:code` | 共有 URL `/f/:code`。旧 Firebase 20 文字キー（`isLegacyFirebaseKey`）の取得互換を維持 |
| `src/classes/saveData/presetShare.ts` | `POST /api/presets`, `GET /api/presets/search` | みんなの編成。`MAX_NAME_LENGTH = 100`、`MAX_MEMO_LENGTH = 10000`、`MAX_USER_LENGTH = 20` |
| `src/classes/saveData/userStockShare.ts` | `POST /api/user-stocks`, `GET /api/analyze-result?v=2&period=...` | 艦隊データ分析 v2。レスポンスは `validateAnalyzeResultV2` で厳格検証される |
| `src/classes/firebaseManager.ts` | `POST /api/shorten` | 短縮 URL 発行（`getShortURL`、失敗時は元 URL にフォールバック）。また `StockShare` が送受信する LZString 圧縮配列の要素順序（`createFirebaseStockObject` / `restoreStocksFirebaseStockObject`）を変更しない |

### `kc-web-server` との足並み制約

- `AnalyzeOrigShipV2.luoc?: number` のように未再集計データ互換でオプショナルになっている項目は、サーバー全データ再集計の確認なく必須化しない（`validateAnalyzeResultV2` が本番レスポンスを拒否するため）。
- 統計表示項目・称号条件の変更は別リポジトリ `kc-web-server` の集計出力・スキーマと整合を取る。

## その他の外部データソース

- **マスタデータ**: `src/store/index.ts` が `https://noro6.net/kc-web-data/master.json` および `cells.json` を取得する。
- **外部翻訳マージ**: `src/lib/lang.ts` が実行時に jsDelivr 経由で `KC3Kai/kc3-translations`（英語・簡体字の艦娘名・装備名）を非同期マージする。
- **リリースノート**: `src/classes/releaseNote.ts` が `https://api.github.com/repos/noro6/kc-web/releases` を取得し、`localStorage` に 10 分キャッシュする（未認証 API 制限対策）。
