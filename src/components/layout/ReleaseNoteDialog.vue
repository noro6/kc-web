<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconGithub from '~icons/mdi/github';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog } from '@/components/ui';
import ReleaseNoteList from './ReleaseNoteList.vue';

const { t } = useI18n();
const ui = useUiStore();
const settingStore = useSettingStore();

const isJapanese = computed(() => settingStore.setting.locale === 'ja');
</script>

<template>
  <UiDialog
    v-model:open="ui.releaseNoteOpen"
    :title="ui.releaseNoteMode === 'history' ? t('Home.更新履歴') : t('Home.サイトが更新されました')"
    class="w-[min(94vw,38rem)]"
  >
    <p v-if="!isJapanese" class="mb-2 text-[11px] text-text-muted">
      {{ t('Home.更新内容は日本語のみの提供です。') }}
    </p>
    <p v-if="ui.releaseNoteLoading" class="py-6 text-center text-xs text-text-muted">
      {{ t('UI.更新履歴読込中') }}
    </p>
    <ReleaseNoteList v-else-if="ui.unreadReleases.length > 0" :releases="ui.unreadReleases" />
    <p v-else class="py-6 text-center text-xs text-text-muted">
      {{ t('UI.更新履歴なし') }}
    </p>
    <template #footer>
      <a
        href="https://github.com/noro6/kc-web/releases"
        target="_blank"
        rel="noopener noreferrer"
        class="mr-auto inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
      >
        <IconGithub class="h-4 w-4" />
        <span>GitHub Releases</span>
      </a>
      <UiButton variant="secondary" size="sm" @click="ui.releaseNoteOpen = false">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
