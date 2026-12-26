<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconOpenInNew from '~icons/mdi/open-in-new';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiDrawer } from '@/components/ui';
import ThemeSettingSection from './ThemeSettingSection.vue';
import AppearanceSettingSection from './AppearanceSettingSection.vue';
import BehaviorSettingSection from './BehaviorSettingSection.vue';
import BackupSettingSection from './BackupSettingSection.vue';

const { t } = useI18n();
const ui = useUiStore();
const settingStore = useSettingStore();
</script>

<template>
  <UiDrawer
    v-model:open="ui.settingsDrawerOpen"
    :title="t('Common.サイト設定')"
    :description="t('UI.変更内容はブラウザに自動保存されます')"
    class="w-[min(96vw,36rem)]"
  >
    <div class="flex flex-col density-gap">
      <ThemeSettingSection />
      <AppearanceSettingSection />
      <BehaviorSettingSection />
      <BackupSettingSection />
    </div>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <UiBadge v-if="settingStore.disabledDatabase" variant="warning" size="xs">
          {{ t('UI.ブラウザ保存が利用できません') }}
        </UiBadge>
        <span v-else></span>
        <RouterLink
          to="/settings"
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
