# 主要計算モジュール・テスト指針

制空・対空・装備ボーナス・自動搭載・鎮守府カルテ統計の調査・修正・テスト追加時に参照する。

## 主要モジュールの責務地図

- **`src/store/index.ts`**: 全マスタ・所持データ・計算状態・`siteVersion` の集約点（過去最多の変更・修正ホットスポット）。変更影響が全画面に及ぶため最小差分を心がける。
- **艦隊・艦娘・装備制限**: `src/classes/fleet/ship.ts`、`fleet.ts`、`shipValidation.ts`、`shipSlotEquipRestriction.ts`（スロット搭載可否・艦種制限）。
- **装備・装備ボーナス**: `src/classes/item/item.ts`、`itemMaster.ts`、`ItemBonus.ts`（ボーナス合算ロジック）、`bonusData.ts`（外部生成データ・自動編集禁止）。
- **航空戦・制空・対空**: `src/classes/aerialCombat/powerCalculator.ts`、`shootDownInfo.ts`、`antiAirCutInRules.ts`、`src/classes/calculator.ts`、`calcManager.ts`。
  - 実測と合っていない式が一部残っており、特に **対空砲火** は今後の実測検証対象。推測や一般論で計算式を書き換えない。
- **自動装備搭載**: `src/classes/fleet/autoEquip.ts`、`autoEquipReport.ts`、`dayAttackEquip.ts`、`nightAttackEquip.ts`、`openingAswEquip.ts`、`openingTorpedoEquip.ts`、`aaGunEquip.ts`、`speedEquip.ts`、`optimizer.ts`。
- **鎮守府カルテ・統計・称号**: `src/classes/fleet/fleetStaticsHelper.ts`（約 3,100 行）。`src/classes/saveData/userStockShare.ts` および `kc-web-server` の集計契約と連動する。
- **外部フォーマット変換**: `src/classes/convert.ts`（デッキビルダー形式等の入出力）。

## ユニットテスト方針

- **実行基盤**: Node.js 標準の `node:test` + `node:assert/strict` を `tsx` で実行する。
  - 単一実行: `npx tsx --test tests/<file>.test.ts`
  - 全体実行: `npm test`（`tests/*.test.ts`）
  - ボーナス未実装テスト: `tests/itemBonus.todo.ts` は全体実行対象外（`npm run test:item-bonus` で個別実行）。
- **テスト追加の優先度**: 現状テストカバレッジは発展途上のため、計算ロジック修正・追加時は対応テストを優先的に追加・更新する（既存例: `tests/fleetStaticsHelper.test.ts`、`tests/autoEquip.test.ts`、`tests/antiAirCutIn.test.ts`、`tests/siteSetting.test.ts`）。
- **既存 lint との切り分け**: `tests/autoEquip.test.ts` や `tests/fleetStaticsHelper.test.ts` 等には既存の ESLint error が残っているため、変更対象外の行まで整形しない。

## テスト時のマスタデータ参照ルール

- テスト構築で艦娘 ID・装備 ID・名称を引く際、サーバー上の `master.json` を引けない場合は `public/START2.json` を **正本として部分抽出**（検索や一時スクリプトで必要 ID だけ取得）してよい。全文をコンテキストに読み込まない。
- `public/master_bk/`（`master.json`, `cells.json`）は古いバックアップであり信頼しない。
