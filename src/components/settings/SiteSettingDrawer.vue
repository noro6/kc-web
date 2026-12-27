<script setup lang="ts">
import { ref, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCalculatorVariantOutline from '~icons/mdi/calculator-variant-outline';
import IconDatabaseOutline from '~icons/mdi/database-outline';
import IconOpenInNew from '~icons/mdi/open-in-new';
import IconPaletteOutline from '~icons/mdi/palette-outline';
import IconTune from '~icons/mdi/tune';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiDrawer } from '@/components/ui';
import AppearanceSettingSection from './AppearanceSettingSection.vue';
import BackupSettingSection from './BackupSettingSection.vue';
import BehaviorSettingSection from './BehaviorSettingSection.vue';
import CalculationSettingSection from './CalculationSettingSection.vue';
import { SETTING_TABS, type SettingTabId } from './settingTabs';

const { t } = useI18n();
const ui = useUiStore();
const settingStore = useSettingStore();

const activeTab = ref<SettingTabId>('appearance');

const TAB_ICONS: Record<SettingTabId, Component> = {
  appearance: IconPaletteOutline,
  behavior: IconTune,
  calculation: IconCalculatorVariantOutline,
  data: IconDatabaseOutline,
};
</script>

<template>
  <UiDrawer
    v-model:open="ui.settingsDrawerOpen"
    :title="t('Common.サイト設定')"
    :description="t('UI.変更内容はブラウザに自動保存されます')"
    class="w-[min(96vw,38rem)]"
  >
    <template #subHeader>
      <div
        role="tablist"
        :aria-label="t('Common.サイト設定')"
        class="grid grid-cols-4 gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5"
      >
        <button
          v-for="tab in SETTING_TABS"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          class="inline-flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1 rounded px-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
          :class="activeTab === tab.id ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
          @click="activeTab = tab.id"
        >
          <component
            :is="TAB_ICONS[tab.id]"
            class="h-3.5 w-3.5 shrink-0"
            :class="activeTab === tab.id ? 'text-accent' : 'text-text-muted'"
          />
          <span class="truncate">{{ t(tab.labelKey) }}</span>
        </button>
      </div>
    </template>

    <div role="tabpanel">
      <AppearanceSettingSection v-if="activeTab === 'appearance'" />
      <BehaviorSettingSection v-else-if="activeTab === 'behavior'" />
      <CalculationSettingSection v-else-if="activeTab === 'calculation'" />
      <BackupSettingSection v-else />
    </div>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <UiBadge v-if="settingStore.disabledDatabase" variant="warning" size="xs">
          {{ t('UI.ブラウザ保存が利用できません') }}
        </UiBadge>
        <span v-else></span>
        <RouterLink
          :to="{ path: '/settings', query: { tab: activeTab } }"
          class="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle bg-elevated px-2.5 text-xs font-medium text-text-primary transition-colors hover:bg-subtle"
          @click="ui.settingsDrawerOpen = false"
        >
          <IconOpenInNew class="h-3.5 w-3.5" />
          <span>{{ t('UI.全画面設定を開く') }}</span>
        </RouterLink>
      </div>
    </template>
  </UiDrawer>
</template>
