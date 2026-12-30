<script setup lang="ts">
import { computed, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconAccountSwitch from '~icons/mdi/account-switch';
import IconArrowTopRight from '~icons/mdi/arrow-top-right';
import IconCompareHorizontal from '~icons/mdi/compare-horizontal';
import IconFinance from '~icons/mdi/finance';
import IconFireAlert from '~icons/mdi/fire-alert';
import IconGiftOutline from '~icons/mdi/gift-outline';
import IconMapSearch from '~icons/mdi/map-search';
import IconProgressCheck from '~icons/mdi/progress-check';
import type { ExtraTabId } from '@/lib/extraCalculatorLogic';
import { UiTooltip } from '@/components/ui';

type ToolColorClass =
  | 'tile-green'
  | 'tile-teal'
  | 'tile-sky'
  | 'tile-amber'
  | 'tile-red'
  | 'tile-pink';

interface ExtraToolItem {
  id: ExtraTabId;
  titleKey: string;
  descKey: string;
  icon: Component;
  colorClass: ToolColorClass;
}

const { t } = useI18n();
const router = useRouter();

const tools = computed<ExtraToolItem[]>(() => [
  {
    id: 'ships',
    titleKey: 'Extra.艦娘性能一覧',
    descKey: 'Extra.艦娘の基本ステータスの確認と比較を行えます。',
    icon: IconAccountSwitch,
    colorClass: 'tile-green',
  },
  {
    id: 'items',
    titleKey: 'Extra.装備性能一覧',
    descKey: 'Extra.装備の基本ステータスの確認と比較を行えます。',
    icon: IconCompareHorizontal,
    colorClass: 'tile-teal',
  },
  {
    id: 'asw-calculator',
    titleKey: 'Extra.対潜値計算機',
    descKey: 'Extra.艦娘と装備から、指定した対潜値と必要なLvを計算します。',
    icon: IconFinance,
    colorClass: 'tile-sky',
  },
  {
    id: 'quest',
    titleKey: 'Extra.戦果砲管理',
    descKey: 'Extra.戦果に関係する任務の進捗を管理する機能です。',
    icon: IconProgressCheck,
    colorClass: 'tile-amber',
  },
  {
    id: 'habitat',
    titleKey: 'Extra.敵艦生息地検索',
    descKey: 'Extra.指定した敵艦が登場する海域を検索します。データが更新されていない場合もあるので、あくまで参考程度に。',
    icon: IconMapSearch,
    colorClass: 'tile-red',
  },
  {
    id: 'aa-ranking',
    titleKey: 'Extra.敵対空おばけ',
    descKey: 'Extra.敵艦の対空砲火ランキングです。見かけたら気を付けるか覚悟しましょう。',
    icon: IconFireAlert,
    colorClass: 'tile-pink',
  },
]);

function openTool(id: ExtraTabId): void {
  void router.push({ path: '/extra', query: { tab: id } });
}
</script>

<template>
  <section class="rounded-2xl border border-border-subtle bg-surface p-3.5 sm:p-4">
    <header class="mb-2.5 flex items-center gap-2">
      <IconGiftOutline class="h-4 w-4 shrink-0 text-text-secondary" />
      <h2 class="text-sm font-semibold tracking-tight text-text-primary">
        {{ t('Home.おまけ') }}
      </h2>
    </header>

    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      <UiTooltip v-for="tool in tools" :key="tool.id" :text="t(tool.descKey)" side="bottom" class="max-w-xs">
        <button
          type="button"
          :class="[
            'tool-item group flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border-subtle bg-elevated/60 px-3 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app',
            tool.colorClass,
          ]"
          @click="openTool(tool.id)"
        >
          <span class="tool-icon inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border">
            <component :is="tool.icon" class="h-4 w-4" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold text-text-primary">
              {{ t(tool.titleKey) }}
            </p>
            <p class="truncate text-[11px] text-text-secondary">
              {{ t(tool.descKey) }}
            </p>
          </div>
          <IconArrowTopRight class="tool-arrow h-3.5 w-3.5 shrink-0 text-text-muted transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
      </UiTooltip>
    </div>
  </section>
</template>

<style scoped>
.tile-green {
  --tile-color: oklch(0.54 0.16 150);
}
html[data-theme-mode='dark'] .tile-green {
  --tile-color: oklch(0.72 0.16 150);
}

.tile-teal {
  --tile-color: oklch(0.54 0.13 186);
}
html[data-theme-mode='dark'] .tile-teal {
  --tile-color: oklch(0.73 0.13 186);
}

.tile-sky {
  --tile-color: oklch(0.55 0.15 230);
}
html[data-theme-mode='dark'] .tile-sky {
  --tile-color: oklch(0.74 0.14 228);
}

.tile-amber {
  --tile-color: oklch(0.6 0.15 68);
}
html[data-theme-mode='dark'] .tile-amber {
  --tile-color: oklch(0.77 0.15 72);
}

.tile-red {
  --tile-color: oklch(0.55 0.19 25);
}
html[data-theme-mode='dark'] .tile-red {
  --tile-color: oklch(0.71 0.18 25);
}

.tile-pink {
  --tile-color: oklch(0.56 0.19 352);
}
html[data-theme-mode='dark'] .tile-pink {
  --tile-color: oklch(0.73 0.17 352);
}

.tool-item {
  background-image: linear-gradient(
    120deg,
    color-mix(in oklch, var(--tile-color) 8%, transparent),
    transparent 56%
  );
}

.tool-item:hover {
  border-color: color-mix(in oklch, var(--tile-color) 50%, var(--border-subtle));
  background-image: linear-gradient(
    120deg,
    color-mix(in oklch, var(--tile-color) 15%, transparent),
    transparent 60%
  );
}

.tool-item:hover .tool-arrow {
  color: var(--tile-color);
}

.tool-icon {
  background-color: color-mix(in oklch, var(--tile-color) 15%, transparent);
  border-color: color-mix(in oklch, var(--tile-color) 30%, transparent);
  color: var(--tile-color);
}
</style>