<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import IconConstruction from '~icons/mdi/wrench-outline';
import { UiBadge, UiCard } from '@/components/ui';

const route = useRoute();

const meta = computed(() => {
  if (route.path === '/manager') {
    return {
      title: '艦隊管理・データ分析・鎮守府カルテ',
      phase: 'Phase 3 移植予定',
      desc: '@tanstack/vue-table と chart.js v4 / vue-chartjs v5 を導入して責務分割移植を行います。',
    };
  }
  return {
    title: '保存済み編成一覧・共有管理',
    phase: 'Phase 4 移植予定',
    desc: 'Dexie v5・TabSync・kc-web-server 共有 API 互換を保って移植を行います。',
  };
});
</script>

<template>
  <div class="mx-auto max-w-2xl p-6">
    <UiCard>
      <div class="flex flex-col items-start gap-3">
        <div class="flex items-center gap-2">
          <IconConstruction class="h-5 w-5 text-accent" />
          <h1 class="text-base font-semibold text-text-primary">{{ meta.title }}</h1>
          <UiBadge variant="info" size="xs">{{ meta.phase }}</UiBadge>
        </div>
        <p class="text-xs leading-relaxed text-text-secondary">{{ meta.desc }}</p>
        <div class="flex gap-2">
          <RouterLink
            to="/aircalc"
            class="inline-flex h-7 items-center rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:bg-accent-hover"
          >
            シミュレータ PoC を見る
          </RouterLink>
          <RouterLink
            to="/extra"
            class="inline-flex h-7 items-center rounded-md border border-border-subtle bg-elevated px-3 text-xs font-medium text-text-primary hover:bg-subtle"
          >
            10 テーマ / UI Kit
          </RouterLink>
        </div>
      </div>
    </UiCard>
  </div>
</template>
