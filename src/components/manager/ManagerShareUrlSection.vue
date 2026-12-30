<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconContentCopy from '~icons/mdi/content-copy';
import type { ManagerShareContext, ShareWarningCode } from '@/composables/useManagerShare';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiInput, UiSwitch } from '@/components/ui';

interface Props {
  manager: ManagerShareContext;
  hideHeading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  hideHeading: false,
});

const { t } = useI18n();
const settingStore = useSettingStore();

const warningMessageMap = computed<Record<ShareWarningCode, string>>(() => ({
  ship_empty: t('Database.艦隊未登録共有警告'),
  ship_stale: t('Database.艦隊未更新共有警告'),
  item_empty: t('Database.装備未登録共有警告'),
  item_stale: t('Database.装備未更新共有警告'),
  no_expand: t('Database.補強増設0隻共有警告'),
}));

function setAllowDataUse(value: boolean): void {
  void settingStore.patchSetting({ allowDataUse: value });
}
</script>

<template>
  <div class="space-y-3">
    <h3 v-if="!props.hideHeading" class="text-sm font-semibold text-text-primary">
      {{ t('Database.共有URL発行機能') }}
    </h3>
    <div class="space-y-1 text-xs leading-relaxed text-text-secondary">
      <p>{{ t('Database.自分の艦隊、装備情報を他の人に見てもらうためのURLを発行します。') }}</p>
      <p>{{ t('Database.発行された情報は閲覧専用です。発行されたURLを他人に公開しても、自分の艦娘や装備情報が書き換えられてしまうことはありません。') }}</p>
      <p>{{ t('Database.閲覧する側は、共有された艦娘や装備情報を元に編成を作成することができます。') }}</p>
    </div>

    <div class="max-w-md space-y-2.5 pt-1">
      <template v-if="!props.manager.createdURL.value">
        <div
          v-if="props.manager.shareWarnings.value.length > 0"
          class="flex items-start gap-2 rounded-lg border border-status-warning/40 bg-status-warning-soft/60 px-3 py-2.5 text-xs leading-relaxed text-text-primary"
        >
          <IconAlertOutline class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
          <div class="space-y-2">
            <p v-if="props.manager.shareWarnings.value.length === 1">
              {{ warningMessageMap[props.manager.shareWarnings.value[0]] }}
            </p>
            <ul v-else class="list-disc space-y-1.5 pl-4">
              <li v-for="code in props.manager.shareWarnings.value" :key="code">
                {{ warningMessageMap[code] }}
              </li>
            </ul>
            <slot name="warning-action" />
          </div>
        </div>
        <UiButton
          variant="primary"
          size="sm"
          :disabled="props.manager.loadingURL.value || !props.manager.reflectedInSession.value"
          @click="props.manager.requestURLKey()"
        >
          {{ t('Database.共有URL作成') }}
        </UiButton>
        <div
          v-if="props.manager.canShareToStatics.value"
          class="flex items-center gap-2 text-xs text-text-secondary"
        >
          <UiSwitch
            :model-value="settingStore.setting.allowDataUse"
            :disabled="props.manager.loadingURL.value || !props.manager.reflectedInSession.value"
            @update:model-value="setAllowDataUse"
          />
          <span>{{ t('Database.艦隊統計データとして利用する（匿名）') }}</span>
        </div>
        <p v-if="!props.manager.reflectedInSession.value" class="text-[11px] text-text-muted">
          {{ t('Database.反映後に利用できます') }}
        </p>
      </template>
      <div v-else class="flex items-center gap-1.5">
        <UiInput :model-value="props.manager.createdURL.value" readonly class="h-8 text-xs" />
        <UiButton
          variant="outline"
          size="icon"
          class="h-8 w-8 shrink-0"
          :aria-label="t('UI.コピー')"
          @click="props.manager.copyText(props.manager.createdURL.value)"
        >
          <IconContentCopy class="h-4 w-4" />
        </UiButton>
      </div>
    </div>
  </div>
</template>
