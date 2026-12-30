<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import IconOpenInNew from '~icons/mdi/open-in-new';
import EnemyAARankingPanel from '@/components/extra/EnemyAARankingPanel.vue';
import EnemySearcherPanel from '@/components/extra/EnemySearcherPanel.vue';
import ItemMasterListPanel from '@/components/extra/ItemMasterListPanel.vue';
import QuestManagerPanel from '@/components/extra/QuestManagerPanel.vue';
import RequiredAswCalculatorPanel from '@/components/extra/RequiredAswCalculatorPanel.vue';
import ShipItemSynergyPanel from '@/components/extra/ShipItemSynergyPanel.vue';
import ShipMasterListPanel from '@/components/extra/ShipMasterListPanel.vue';
import ShipStatusComparePanel from '@/components/extra/ShipStatusComparePanel.vue';
import ScrollToTopButton from '@/components/layout/ScrollToTopButton.vue';
import { resolveExtraTab, type ExtraTabId } from '@/lib/extraCalculatorLogic';
import {
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
} from '@/components/ui';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const activeTab = ref<ExtraTabId>(resolveExtraTab(route.query.tab, window.location.hash));
const visitedTabs = ref<Set<ExtraTabId>>(new Set([activeTab.value]));

function markVisited(tab: ExtraTabId): void {
  if (!visitedTabs.value.has(tab)) {
    visitedTabs.value = new Set([...visitedTabs.value, tab]);
  }
}

watch(
  () => route.query.tab,
  (tabQuery) => {
    if (tabQuery) {
      activeTab.value = resolveExtraTab(tabQuery, '');
    }
  },
);

watch(activeTab, (nextTab) => {
  markVisited(nextTab);
  if (route.query.tab !== nextTab) {
    void router.replace({ path: '/extra', query: { tab: nextTab } });
  }
});

onMounted(() => {
  if (!route.query.tab) {
    const resolved = resolveExtraTab(undefined, window.location.hash);
    activeTab.value = resolved;
    markVisited(resolved);
    if (resolved !== 'ships') {
      void router.replace({ path: '/extra', query: { tab: resolved } });
    }
  }
  if (typeof window !== 'undefined') {
    window.scroll({ top: 0, behavior: 'smooth' });
  }
});
</script>

<template>
  <div class="mx-auto flex w-full max-w-[1280px] flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4">
    <UiTabs v-model="activeTab" class="gap-3">
      <UiTabsList class="w-fit max-w-full overflow-x-auto">
        <UiTabsTrigger value="ships">{{ t('Extra.艦娘性能一覧') }}</UiTabsTrigger>
        <UiTabsTrigger value="items">{{ t('Extra.装備性能一覧') }}</UiTabsTrigger>
        <UiTabsTrigger value="asw-calculator">{{ t('Extra.対潜値計算機') }}</UiTabsTrigger>
        <UiTabsTrigger value="quest">{{ t('Extra.戦果砲管理') }}</UiTabsTrigger>
        <UiTabsTrigger value="habitat">{{ t('Extra.敵艦生息地検索') }}</UiTabsTrigger>
        <UiTabsTrigger value="aa-ranking">{{ t('Extra.敵対空おばけ') }}</UiTabsTrigger>
      </UiTabsList>

      <!-- Tab 1: Ship Master List + Compare + Synergy -->
      <UiTabsContent value="ships" force-mount class="flex flex-col gap-5">
        <template v-if="visitedTabs.has('ships')">
          <section class="flex flex-col gap-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-text-secondary">
              <span>{{ t('Extra.艦娘性能一覧') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <p class="text-xs text-text-secondary">
              {{ t('Extra.艦娘の基本ステータスの確認と比較を行えます。') }}
            </p>
            <ShipMasterListPanel />
          </section>

          <section class="flex flex-col gap-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-text-secondary">
              <span>{{ t('Common.比較') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <ShipStatusComparePanel />
          </section>

          <ShipItemSynergyPanel />
        </template>
      </UiTabsContent>

      <!-- Tab 2: Item Master List + AA Resist -->
      <UiTabsContent value="items" force-mount class="flex flex-col gap-2">
        <template v-if="visitedTabs.has('items')">
          <div class="flex items-center gap-2 text-xs font-semibold text-text-secondary">
            <span>{{ t('Extra.装備性能一覧') }}</span>
            <span class="h-px flex-1 bg-border-subtle"></span>
          </div>
          <p class="text-xs text-text-secondary">
            {{ t('Extra.装備の基本ステータスの確認と比較を行えます。') }}
          </p>
          <ItemMasterListPanel />
        </template>
      </UiTabsContent>

      <!-- Tab 3: Required ASW Calculator -->
      <UiTabsContent value="asw-calculator" force-mount class="flex flex-col gap-2.5">
        <template v-if="visitedTabs.has('asw-calculator')">
          <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs text-text-secondary">
            <span>{{ t('Extra.艦娘と装備から、指定した対潜値と必要なLvを計算します。') }}</span>
            <span class="inline-flex items-center gap-1.5 text-[11.5px]">
              <span class="text-text-muted">{{ t('Extra.参考') }}</span>
              <a
                href="https://wikiwiki.jp/kancolle/%E5%AF%BE%E6%BD%9C%E6%94%BB%E6%92%83#oasw"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-0.5 text-accent hover:underline"
              >
                <span>{{ t('Extra.先制対潜発動条件について') }}</span>
                <IconOpenInNew class="h-3 w-3" />
              </a>
            </span>
          </div>
          <RequiredAswCalculatorPanel />
        </template>
      </UiTabsContent>

      <!-- Tab 4: Ranking Point Quest Manager -->
      <UiTabsContent value="quest" force-mount class="flex flex-col gap-2.5">
        <template v-if="visitedTabs.has('quest')">
          <p class="text-xs text-text-secondary">
            {{ t('Extra.戦果に関係する任務の進捗を管理する機能です。') }}
          </p>
          <QuestManagerPanel :active="activeTab === 'quest'" />
        </template>
      </UiTabsContent>

      <!-- Tab 5: Enemy Habitat Searcher -->
      <UiTabsContent value="habitat" force-mount class="flex flex-col gap-2.5">
        <template v-if="visitedTabs.has('habitat')">
          <p class="text-xs text-text-secondary">
            {{ t('Extra.指定した敵艦が登場する海域を検索します。データが更新されていない場合もあるので、あくまで参考程度に。') }}
          </p>
          <EnemySearcherPanel />
        </template>
      </UiTabsContent>

      <!-- Tab 6: Enemy AA Ranking -->
      <UiTabsContent value="aa-ranking" force-mount class="flex flex-col gap-2.5">
        <template v-if="visitedTabs.has('aa-ranking')">
          <p class="text-xs text-text-secondary">
            {{ t('Extra.敵艦の対空砲火ランキングです。見かけたら気を付けるか覚悟しましょう。') }}
          </p>
          <EnemyAARankingPanel />
        </template>
      </UiTabsContent>
    </UiTabs>

    <footer class="mt-4 space-y-1 border-t border-border-subtle pt-3 text-[11px] leading-relaxed text-text-muted">
      <p>{{ t('Home.著作権法第32条に基づき画像を引用し、著作権は権利者様へ帰属します。権利者様側からの画像等の削除の依頼や警告には速やかに対処いたします。') }}</p>
      <p>{{ t('Home.また、本サイトの情報、計算結果によって受けた利益・損害その他あらゆる事象については一切の責任を負いません。') }}</p>
    </footer>

    <ScrollToTopButton />
  </div>
</template>
