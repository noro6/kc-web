<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconContentCopy from '~icons/mdi/content-copy';
import IconOpenInNew from '~icons/mdi/open-in-new';
import type { ManagerShareContext, ShareWarningCode } from '@/composables/useManagerShare';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiCard, UiDialog, UiInput, UiSwitch, UiTabs, UiTabsList, UiTabsTrigger } from '@/components/ui';

interface Props {
  manager: ManagerShareContext;
}

const props = defineProps<Props>();

const { t } = useI18n();
const settingStore = useSettingStore();

const selectedYear = ref('all');
const memoDrafts = ref<Record<number, string>>({});
const deleteTargetId = ref<number | null>(null);
const isComposing = ref(false);

watch(
  () => props.manager.outputHistories.value,
  (histories) => {
    const next: Record<number, string> = {};
    for (let i = 0; i < histories.length; i += 1) {
      const h = histories[i];
      next[h.id] = memoDrafts.value[h.id] ?? h.remarks ?? '';
    }
    memoDrafts.value = next;
  },
  { immediate: true },
);

const filteredHistories = computed(() => {
  const list = props.manager.outputHistories.value.slice().reverse();
  if (selectedYear.value === 'all') return list;
  return list.filter((h) => h.createdAt && h.createdAt.startsWith(selectedYear.value));
});

const deleteDialogOpen = computed({
  get: () => deleteTargetId.value !== null,
  set: (val: boolean) => {
    if (!val) deleteTargetId.value = null;
  },
});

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

function setMemoDraft(id: number, value: string): void {
  memoDrafts.value = { ...memoDrafts.value, [id]: value };
}

function handleMemoKeydown(id: number, event: KeyboardEvent): void {
  if (event.key !== 'Enter') return;
  if (isComposing.value || event.isComposing) return;
  const draft = memoDrafts.value[id] ?? '';
  if (draft.trim().length > 0) {
    event.preventDefault();
    void props.manager.updateHistoryMemo(id, draft);
  }
}

async function confirmDeleteHistory(): Promise<void> {
  if (deleteTargetId.value === null) return;
  const targetId = deleteTargetId.value;
  deleteTargetId.value = null;
  await props.manager.deleteHistory(targetId);
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-4 py-2">
    <!-- Share URL card -->
    <UiCard class="overflow-hidden">
      <div class="border-b border-border-subtle px-4 py-3">
        <h3 class="text-sm font-semibold text-text-primary">{{ t('Database.共有URL発行機能') }}</h3>
      </div>

      <div class="space-y-3 p-4">
        <div class="space-y-1 text-xs leading-relaxed text-text-secondary">
          <p>{{ t('Database.自分の艦隊、装備情報を他の人に見てもらうためのURLを発行します。') }}</p>
          <p>{{ t('Database.発行された情報は閲覧専用です。発行されたURLを他人に公開しても、自分の艦娘や装備情報が書き換えられてしまうことはありません。') }}</p>
          <p>{{ t('Database.閲覧する側は、共有された艦娘や装備情報を元に編成を作成することができます。') }}</p>
        </div>

        <div
          v-if="props.manager.readOnlyMode.value && props.manager.tempURL.value"
          class="rounded-lg border border-status-info/40 bg-status-info-soft/50 px-3 py-2 text-xs text-text-secondary"
        >
          {{ t('UI.URL移行再生成案内') }}
        </div>

        <div
          v-if="!props.manager.createdURL.value && !props.manager.readOnlyMode.value && props.manager.shareWarnings.value.length > 0"
          class="flex items-start gap-2 rounded-lg border border-status-warning/40 bg-status-warning-soft/60 px-3 py-2.5 text-xs leading-relaxed text-text-primary"
        >
          <IconAlertOutline class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
          <p v-if="props.manager.shareWarnings.value.length === 1">
            {{ warningMessageMap[props.manager.shareWarnings.value[0]] }}
          </p>
          <ul v-else class="list-disc space-y-1.5 pl-4">
            <li v-for="code in props.manager.shareWarnings.value" :key="code">
              {{ warningMessageMap[code] }}
            </li>
          </ul>
        </div>

        <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <UiButton
            v-if="!props.manager.createdURL.value"
            variant="primary"
            size="sm"
            class="w-fit shrink-0"
            :disabled="props.manager.loadingURL.value || props.manager.readOnlyMode.value"
            @click="props.manager.requestURLKey()"
          >
            {{ t('Database.共有URL作成') }}
          </UiButton>

          <div
            v-if="props.manager.readOnlyMode.value && props.manager.tempURL.value"
            class="flex min-w-0 flex-1 items-center gap-1.5"
          >
            <UiInput :model-value="props.manager.tempURL.value" readonly class="h-8 text-xs" />
            <UiButton
              variant="outline"
              size="icon"
              class="h-8 w-8 shrink-0"
              :aria-label="t('UI.コピー')"
              @click="props.manager.copyText(props.manager.tempURL.value)"
            >
              <IconContentCopy class="h-4 w-4" />
            </UiButton>
          </div>
          <div
            v-else-if="props.manager.createdURL.value"
            class="flex min-w-0 max-w-md flex-1 items-center gap-1.5"
          >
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

        <div
          v-if="props.manager.canShareToStatics.value && !props.manager.createdURL.value"
          class="flex items-center gap-2 text-xs text-text-secondary"
        >
          <UiSwitch
            :model-value="settingStore.setting.allowDataUse"
            :disabled="props.manager.loadingURL.value || props.manager.readOnlyMode.value"
            @update:model-value="setAllowDataUse"
          />
          <span>{{ t('Database.艦隊統計データとして利用する（匿名）') }}</span>
        </div>
      </div>

      <!-- URL history section -->
      <div class="border-t border-border-subtle p-4">
        <h4 class="mb-2.5 text-sm font-semibold text-text-primary">{{ t('Database.URL発行履歴') }}</h4>

        <UiTabs v-model="selectedYear">
          <UiTabsList class="w-fit flex-wrap">
            <UiTabsTrigger value="all">ALL</UiTabsTrigger>
            <UiTabsTrigger
              v-for="year in props.manager.historyYears.value"
              :key="`year-${year}`"
              :value="String(year)"
              class="tabular-nums"
            >
              {{ year }}
            </UiTabsTrigger>
          </UiTabsList>
        </UiTabs>

        <div v-if="!filteredHistories.length" class="py-6 text-center text-xs text-text-muted">
          {{ t('UI.データがありません') }}
        </div>
        <div v-else class="mt-3 space-y-2">
          <div
            v-for="history in filteredHistories"
            :key="`history-${history.id}`"
            class="flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-elevated px-3 py-2"
          >
            <div class="min-w-28 shrink-0 text-[11px] text-text-secondary">
              <div>{{ t('Database.発行日') }}:</div>
              <div class="font-medium text-text-primary tabular-nums">{{ history.createdAt }}</div>
            </div>

            <div class="flex shrink-0 items-center gap-1.5">
              <UiButton
                variant="primary"
                size="xs"
                :disabled="props.manager.expandingHistoryId.value !== null || props.manager.readOnlyMode.value"
                @click="props.manager.expandHistory(history.id)"
              >
                {{ t('Database.展開') }}
              </UiButton>
              <UiButton
                variant="danger"
                size="xs"
                @click="deleteTargetId = history.id"
              >
                {{ t('Common.削除') }}
              </UiButton>
              <UiButton
                variant="secondary"
                size="xs"
                :disabled="!(memoDrafts[history.id] ?? '').length"
                @click="props.manager.updateHistoryMemo(history.id, memoDrafts[history.id] ?? '')"
              >
                {{ t('Common.更新') }}
              </UiButton>
            </div>

            <UiInput
              :model-value="memoDrafts[history.id] ?? ''"
              placeholder="memo"
              class="h-7 min-w-44 flex-1 text-xs"
              @update:model-value="(val) => setMemoDraft(history.id, val)"
              @compositionstart="isComposing = true"
              @compositionend="isComposing = false"
              @keydown="(e: KeyboardEvent) => handleMemoKeydown(history.id, e)"
            />
          </div>
        </div>
      </div>
    </UiCard>

    <!-- External site integration -->
    <UiCard class="overflow-hidden">
      <div class="border-b border-border-subtle px-4 py-3">
        <h3 class="text-sm font-semibold text-text-primary">{{ t('Database.他サイト連携') }}</h3>
      </div>

      <div class="space-y-3 p-4">
        <div>
          <h4 class="text-xs font-semibold text-text-primary">{{ t('Database.艦隊分析コード') }}</h4>
          <p class="mt-1 text-xs text-text-secondary">
            {{ t('Database.艦隊分析コードが出力されています。この文字列を別の端末で反映することで、艦隊情報を復元することができます。') }}
          </p>
        </div>

        <label class="block space-y-1">
          <span class="text-[11px] text-text-secondary">{{ t('Database.艦隊コード') }}</span>
          <div class="flex items-center gap-1.5">
            <UiInput :model-value="props.manager.analyticsShipsCode.value" readonly class="h-8 text-xs" />
            <UiButton
              variant="outline"
              size="icon"
              class="h-8 w-8 shrink-0"
              :disabled="!props.manager.analyticsShipsCode.value"
              :aria-label="t('Database.艦隊コード')"
              @click="props.manager.copyText(props.manager.analyticsShipsCode.value)"
            >
              <IconContentCopy class="h-4 w-4" />
            </UiButton>
          </div>
        </label>

        <label class="block space-y-1">
          <span class="text-[11px] text-text-secondary">{{ t('Database.装備コード') }}</span>
          <div class="flex items-center gap-1.5">
            <UiInput :model-value="props.manager.analyticsItemsCode.value" readonly class="h-8 text-xs" />
            <UiButton
              variant="outline"
              size="icon"
              class="h-8 w-8 shrink-0"
              :disabled="!props.manager.analyticsItemsCode.value"
              :aria-label="t('Database.装備コード')"
              @click="props.manager.copyText(props.manager.analyticsItemsCode.value)"
            >
              <IconContentCopy class="h-4 w-4" />
            </UiButton>
          </div>
        </label>
      </div>

      <div class="border-t border-border-subtle p-4">
        <h4 class="text-xs font-semibold text-text-primary">艦隊晒しページ(仮)</h4>
        <a
          :href="props.manager.kantaiSarashiURL.value"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-1 inline-flex items-center gap-1 text-xs text-accent underline underline-offset-2 hover:text-accent-hover"
        >
          <span>{{ t('Database.艦隊晒しページ(仮)で展開する場合はこちらから') }}</span>
          <IconOpenInNew class="h-3.5 w-3.5" />
        </a>
      </div>
    </UiCard>

    <!-- Delete confirmation dialog -->
    <UiDialog
      v-model:open="deleteDialogOpen"
      :title="t('Common.削除')"
      class="w-[min(92vw,24rem)]"
    >
      <p class="text-xs text-text-secondary">{{ t('Common.本当に削除しますか？') }}</p>
      <div class="mt-4 flex justify-end gap-2">
        <UiButton variant="outline" size="sm" @click="deleteDialogOpen = false">
          {{ t('Common.戻る') }}
        </UiButton>
        <UiButton variant="danger" size="sm" @click="confirmDeleteHistory">
          {{ t('Common.削除') }}
        </UiButton>
      </div>
    </UiDialog>
  </div>
</template>
