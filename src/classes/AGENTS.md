# src/classes/AGENTS.md

ルート `AGENTS.md` に加え、ドメイン・計算ロジック層を触るときの差分規約。

## 基本構造

- **UI / Vuex 非依存を保つ**: `src/classes/` は `npx tsx --test` で Node 上から直接テストできる構成を維持する。新規ロジックに `Vue`・`window`・`store` への直接依存を持ち込まない。
- **計算式の変更は根拠必須**: 特に `src/classes/aerialCombat/shootDownInfo.ts`・`antiAirCutInRules.ts`・`powerCalculator.ts` は実測との突合対象を含むため、根拠・指示なしに数式や丸め順序を変えない。

## 定数とデータ配置

- **定数の追加先**: 新しい定数は `src/classes/constants/` 配下の責務別ファイル（`ships.ts`, `items.ts`, `battle.ts`, `events.ts`, `expeditions.ts`, `progression.ts`, `quests.ts`, `ui.ts`, `enums.ts`, `types.ts`）に定義し、ファサードの `src/classes/const.ts` から再公開する。
- **ボーナスデータと計算ロジックの分離**: 装備ボーナス定義の `src/classes/item/bonusData.ts` は自動編集禁止。計算ロジック変更のみ `src/classes/item/ItemBonus.ts` を触る。

## 誤解しやすい既存ファイル

- **`src/classes/firebaseManager.ts` は削除しない**: Firebase SDK は撤収済みだが、クラス名を残したまま `StockShare` 経由の所持データ LZString 圧縮・復元ヘルパーとして稼働している。名前だけで死蔵コードと判断しない。
- **真似してはいけないレガシー互換**: `src/classes/fleet/oldShip.ts`・`src/classes/item/oldItem.ts`・`src/classes/lz-string-mod.ts` は旧データ移行互換用の長期未更新コードのため、新規実装で参照・模倣しない。

## 堅牢性とテスト

- **防御的な復元**: 永続化・外部入力を扱うクラス（`src/classes/siteSetting.ts`, `src/classes/saveData/*`, `src/classes/convert.ts`）では、`null`・`undefined`・未知キー・型崩れで例外を出さず初期値へフォールバックさせる。
- **テストの併設**: ロジックを追加・修正したら `tests/*.test.ts`（`node:test` + `node:assert/strict`）を追加・更新する。

詳細が必要なタスクは以下を参照する。

- 計算モジュールの責務地図・テスト指針: `docs/agent/domain-calculations.md`
- 永続化・共有 API・外部データ契約: `docs/agent/persistence-and-api.md`
