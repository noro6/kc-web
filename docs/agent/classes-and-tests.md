# ドメインロジック・計算モジュール・テスト指針

`src/classes/` 配下のドメイン・計算ロジックおよび `tests/` 配下のユニットテストを扱うときの差分規約。

## 基本構造と既存例外

- **UI / Vuex 非依存を保つ**: `src/classes/` は `npx tsx --test` で Node 上から直接テストできる構成を維持する。新規ロジックに `Vue`・`window`・`store` への直接依存を持ち込まない。
- **既存の例外**:
  - `src/classes/fleet/shipValidation.ts` は `@/store/index` を直接 import している。周辺に単体テストを追加する際は `src/classes/fleet/shipSlotEquipRestriction.ts` のように純粋関数モジュールへ切り出してテストする。
  - `src/classes/releaseNote.ts` と `src/classes/tabSync.ts` はブラウザ API（`window` / `localStorage` / `DOMParser` / `BroadcastChannel`）を参照する（Node 実行時は未呼出またはガード済み）。
- **計算式の変更制約**: 特に `src/classes/aerialCombat/shootDownInfo.ts`・`src/classes/aerialCombat/antiAirCutInRules.ts`・`src/classes/aerialCombat/powerCalculator.ts` は実測との突合対象（特に対空砲火）を含むため、根拠・指示なしに数式や丸め順序を変えない。

## 定数とデータ配置

- **定数の追加先**: 新しい定数は `src/classes/constants/` 配下の責務別ファイル（`ships.ts`, `items.ts`, `battle.ts`, `events.ts`, `expeditions.ts`, `progression.ts`, `quests.ts`, `ui.ts`, `enums.ts`, `types.ts`）に定義し、ファサードの `src/classes/const.ts` から再公開する（`src/classes/constants/index.ts` は現在コード未参照のため、既存慣習に合わせ `const.ts` 経由で公開する）。
- **装備ボーナス**: 計算ロジック変更のみ `src/classes/item/ItemBonus.ts` を触る（`src/classes/item/bonusData.ts` は自動編集禁止）。

## 主要モジュールの責務地図

- **艦隊・艦娘・装備制限**: `src/classes/fleet/ship.ts`、`fleet.ts`、`shipValidation.ts`、`shipSlotEquipRestriction.ts`
- **装備・装備ボーナス**: `src/classes/item/item.ts`、`itemMaster.ts`、`ItemBonus.ts`（`bonusData.ts` は自動編集禁止）
- **航空戦・制空・対空**: `src/classes/aerialCombat/powerCalculator.ts`、`shootDownInfo.ts`、`antiAirCutInRules.ts`、`src/classes/calculator.ts`、`calcManager.ts`
- **自動装備搭載**: `src/classes/fleet/autoEquip.ts`、`autoEquipReport.ts`、`dayAttackEquip.ts`、`nightAttackEquip.ts`、`openingAswEquip.ts`、`openingTorpedoEquip.ts`、`aaGunEquip.ts`、`speedEquip.ts`、`optimizer.ts`
- **鎮守府カルテ・統計・称号**: `src/classes/fleet/fleetStaticsHelper.ts`（数千行規模。`src/classes/saveData/userStockShare.ts` および `kc-web-server` 集計契約と連動）
- **外部フォーマット変換**: `src/classes/convert.ts`（デッキビルダー形式等の入出力）

## 誤解しやすい既存ファイル

- **`src/classes/firebaseManager.ts` は削除しない**: Firebase SDK 撤収後も `StockShare` の LZString 圧縮・復元および短縮 URL API（`getShortURL` → `POST /api/shorten`）として稼働している。名前だけで死蔵コードと判断しない。
- **真似してはいけないレガシー互換**: `src/classes/fleet/oldShip.ts`・`src/classes/item/oldItem.ts`・`src/classes/lz-string-mod.ts` は旧データ移行互換用の長期未更新コードのため、新規実装で参照・模倣しない。

## 防御的復元とユニットテスト指針

- **防御的な復元**: 永続化・外部入力を扱うクラス（`src/classes/siteSetting.ts`, `src/classes/saveData/*`, `src/classes/convert.ts`）では、`null`・`undefined`・未知キー・型崩れで例外を出さず初期値へフォールバックさせる。
- **テストの併設**: テストは `tests/*.test.ts` に `node:test` + `node:assert/strict` で追加・更新する（参考: `tests/fleetStaticsHelper.test.ts`、`tests/autoEquip.test.ts`、`tests/antiAirCutIn.test.ts`、`tests/siteSetting.test.ts`）。カバレッジは発展途上のため、計算ロジック修正・追加時は対応テストを優先して追加する。`tests/itemBonus.todo.ts` は未実装テストのため全体実行対象外（`npm run test:item-bonus` で個別実行）。
- **テスト用マスタ参照**: オンラインの `master.json` を参照できない場合は `public/START2.json` から必要 ID・名称のみ部分抽出して使う（全文読込禁止）。`public/master_bk/` は古いバックアップのため信頼しない。

永続化・他タブ同期・共有 API の詳細は `docs/agent/persistence-and-api.md` を参照する。
