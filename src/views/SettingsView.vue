<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconCogOutline from '~icons/mdi/cog-outline';
import ThemeSettingSection from '@/components/settings/ThemeSettingSection.vue';
import AppearanceSettingSection from '@/components/settings/AppearanceSettingSection.vue';
import BehaviorSettingSection from '@/components/settings/BehaviorSettingSection.vue';
import BackupSettingSection from '@/components/settings/BackupSettingSection.vue';
import { useSettingStore } from '@/stores/setting';
import { UiBadge } from '@/components/ui';

const { t } = useI18n();
const settingStore = useSettingStore();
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

    <div class="grid grid-cols-1 density-gap lg:grid-cols-2">
      <div class="flex flex-col density-gap">
        <ThemeSettingSection />
        <BackupSettingSection />
      </div>
      <div class="flex flex-col density-gap">
        <AppearanceSettingSection />
        <BehaviorSettingSection />
      </div>
    </div>
  </div>
</template>
