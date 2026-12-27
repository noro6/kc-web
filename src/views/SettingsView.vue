<script setup lang="ts">
import { ref, watch, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import IconCalculatorVariantOutline from '~icons/mdi/calculator-variant-outline';
import IconCogOutline from '~icons/mdi/cog-outline';
import IconDatabaseOutline from '~icons/mdi/database-outline';
import IconPaletteOutline from '~icons/mdi/palette-outline';
import IconTune from '~icons/mdi/tune';
import AppearanceSettingSection from '@/components/settings/AppearanceSettingSection.vue';
import BackupSettingSection from '@/components/settings/BackupSettingSection.vue';
import BehaviorSettingSection from '@/components/settings/BehaviorSettingSection.vue';
import CalculationSettingSection from '@/components/settings/CalculationSettingSection.vue';
import { isSettingTabId, SETTING_TABS, type SettingTabId } from '@/components/settings/settingTabs';
import { useSettingStore } from '@/stores/setting';
import { UiBadge } from '@/components/ui';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const settingStore = useSettingStore();

const resolveTab = (raw: unknown): SettingTabId => (isSettingTabId(raw) ? raw : 'appearance');
const activeTab = ref<SettingTabId>(resolveTab(route.query.tab));

watch(
  () => route.query.tab,
  (next) => {
    const resolved = resolveTab(next);
    if (activeTab.value !== resolved) {
      activeTab.value = resolved;
    }
  },
);

function selectTab(nextTab: SettingTabId): void {
  if (activeTab.value === nextTab && route.query.tab === nextTab) return;
  activeTab.value = nextTab;
  void router.replace({ query: { ...route.query, tab: nextTab } });
}

const TAB_ICONS: Record<SettingTabId, Component> = {
  appearance: IconPaletteOutline,
  behavior: IconTune,
  calculation: IconCalculatorVariantOutline,
  data: IconDatabaseOutline,
};
</script>

<template>
  <div class="mx-auto flex max-w-5xl flex-col density-gap density-pad">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <IconCogOutline class="h-5 w-5 text-accent" />
        <div>
          <h1 class="text-base font-semibold text-text-primary">{{ t('Common.サイト設定') }}</h1>
          <p class="text-xs text-text-secondary">
            {{ t('UI.設定画面の説明') }}
          </p>
        </div>
      </div>
      <UiBadge v-if="settingStore.disabledDatabase" variant="warning" size="xs">
        {{ t('UI.ブラウザ保存が利用できません') }}
      </UiBadge>
    </div>

    <!-- Mobile horizontal tab bar -->
    <div
      role="tablist"
      :aria-label="t('Common.サイト設定')"
      class="grid grid-cols-4 gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5 md:hidden"
    >
      <button
        v-for="tab in SETTING_TABS"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        class="inline-flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1 rounded px-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
        :class="activeTab === tab.id ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
        @click="selectTab(tab.id)"
      >
        <component
          :is="TAB_ICONS[tab.id]"
          class="h-3.5 w-3.5 shrink-0"
          :class="activeTab === tab.id ? 'text-accent' : 'text-text-muted'"
        />
        <span class="truncate">{{ t(tab.labelKey) }}</span>
      </button>
    </div>

    <!-- PC 2-pane layout -->
    <div class="flex flex-col density-gap md:flex-row md:items-start">
      <nav
        role="tablist"
        aria-orientation="vertical"
        :aria-label="t('Common.サイト設定')"
        class="hidden w-56 shrink-0 flex-col gap-1 rounded-lg border border-border-subtle bg-surface p-2 md:flex"
      >
        <button
          v-for="tab in SETTING_TABS"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          class="flex w-full cursor-pointer items-start gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
          :class="activeTab === tab.id
            ? 'border-accent/40 bg-accent-soft text-text-primary'
            : 'border-transparent text-text-secondary hover:bg-subtle hover:text-text-primary'"
          @click="selectTab(tab.id)"
        >
          <component
            :is="TAB_ICONS[tab.id]"
            class="mt-0.5 h-4 w-4 shrink-0"
            :class="activeTab === tab.id ? 'text-accent' : 'text-text-muted'"
          />
          <div class="min-w-0 flex-1">
            <div class="truncate text-xs font-semibold">{{ t(tab.labelKey) }}</div>
            <div class="mt-0.5 text-[10px] leading-snug text-text-muted">{{ t(tab.descKey) }}</div>
          </div>
        </button>
      </nav>

      <div role="tabpanel" class="min-w-0 flex-1">
        <AppearanceSettingSection v-if="activeTab === 'appearance'" />
        <BehaviorSettingSection v-else-if="activeTab === 'behavior'" />
        <CalculationSettingSection v-else-if="activeTab === 'calculation'" />
        <BackupSettingSection v-else />
      </div>
    </div>
  </div>
</template>
