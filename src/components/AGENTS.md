# src/components/AGENTS.md

ルート `AGENTS.md` に加え、`src/components/`・`src/views/`・`src/App.vue` など Vue 2 UI 層を触るときの差分規約。

## Vue 2 固有の落とし穴

- **テンプレート未露出シンボル**: `npx tsc --noEmit` は `<template>` 式を検査しない。Vue 2 では `<script>` で `import` したクラス・定数・enum をテンプレートから直接参照できないため、追加・変更した識別子が `data` / `props` / `computed` / `methods` に露出しているか必ず目視で確認する。
- **Options API で統一**: 既存は Options API（一部 `Vue.extend`）で、`@vue/composition-api` は実質未使用。新規コンポーネントだけ別スタイルにしない。
- **`vue/no-mutating-props: off` の注意**: `.eslintrc.js` で無効化されているため、lint が通っても親から受け取った `props` や Vuex `state` を直接書き換えると追跡不能な副作用やリアクティビティ崩れが起きる。意図的な共有オブジェクト操作以外は変更を避ける。

## 巨大 SFC と責務分離

- `src/components/database/statics/AdmiralCarteTab.vue`・`src/components/item/ItemList.vue`・`src/components/fleet/FleetAll.vue`・`src/components/fleet/ShipList.vue`・`src/App.vue` は 2,000〜3,900 行規模。全文を読まず、シンボル検索＋必要範囲の読み取りで差分を最小化する。
- 純粋計算や整形ロジックを新しく足す場合は SFC を肥大化させず `src/classes/` に切り出し、`tests/` で単体テストする。

## UI・状態・翻訳の連動

- **PC / モバイル両対応**: Vuetify 2 のブレイクポイントやスクロール挙動でモバイル表示が崩れやすいため、レイアウト変更時は狭い画面幅・画面遷移・`store` 状態変化の影響を確認する。
- **3 言語キーの同時更新**: 画面文言を追加・変更したら `src/lib/lang/TranslationsJP.ts`・`TranslationsEN.ts`・`TranslationsCN.ts` を同時に更新し、`$t()` 参照切れを防ぐ（詳細: `docs/agent/i18n-and-release.md`）。
- **統計 UI のサーバー契約**: `src/components/database/` 配下の統計表示項目・称号 UI の変更は `kc-web-server` と整合させる（詳細: `docs/agent/persistence-and-api.md`）。
