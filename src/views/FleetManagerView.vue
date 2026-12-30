<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconDatabaseCog from '~icons/mdi/database-cog';
import IconEyeOutline from '~icons/mdi/eye-outline';
import { FEATURE_NOTICE_ID } from '@/classes/siteSetting';
import ScrollToTopButton from '@/components/layout/ScrollToTopButton.vue';
import AreaManagerTab from '@/components/manager/AreaManagerTab.vue';
import AreaOverwriteConfirmDialog from '@/components/manager/AreaOverwriteConfirmDialog.vue';
import ItemManagerTab from '@/components/manager/ItemManagerTab.vue';
import ManagerImportTab from '@/components/manager/ManagerImportTab.vue';
import ManagerShareTab from '@/components/manager/ManagerShareTab.vue';
import ShareWarningConfirmDialog from '@/components/manager/ShareWarningConfirmDialog.vue';
import ShipManagerTab from '@/components/manager/ShipManagerTab.vue';
import FleetStaticsTab from '@/components/manager/statics/FleetStaticsTab.vue';
import { useManagerShare } from '@/composables/useManagerShare';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import {
  UiButton,
  UiCard,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
} from '@/components/ui';

const { t } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();
const manager = useManagerShare();

const activeTab = ref<'ships' | 'items' | 'areas' | 'import' | 'share' | 'statics'>('ships');
const staticsActivated = ref(false);
const initializedEmptyCheck = ref(false);
const showGuideByDefault = ref(false);

const loading = computed(() => !masterStore.completed || !stockStore.stockLoadCompleted);
const showFeatureNotice = computed(
  () => settingStore.setting.seenFeatureNoticeId !== FEATURE_NOTICE_ID,
);

function markFeatureNoticeSeen(): void {
  if (settingStore.setting.seenFeatureNoticeId === FEATURE_NOTICE_ID) return;
  void settingStore.patchSetting({ seenFeatureNoticeId: FEATURE_NOTICE_ID });
}

function handleGoToGuideStep(step: number): void {
  manager.shareWarningConfirmOpen.value = false;
  activeTab.value = 'import';
  manager.requestGuideStep(step);
}

watch(activeTab, (tab) => {
  if (tab === 'statics') {
    staticsActivated.value = true;
    markFeatureNoticeSeen();
  }
});

watch(
  () => loading.value,
  (isLoading) => {
    if (isLoading || initializedEmptyCheck.value) return;
    initializedEmptyCheck.value = true;
    if (
      !manager.readOnlyMode.value
      && !stockStore.shipStock.length
      && !stockStore.itemStock.length
    ) {
      activeTab.value = 'import';
      showGuideByDefault.value = true;
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.scroll({ top: 0, behavior: 'smooth' });
  }
});
</script>

<template>
  <div class="mx-auto flex w-full max-w-[1600px] flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4">
    <!-- Page header -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <IconDatabaseCog class="h-6 w-6 text-accent" />
        <h1 class="text-base font-semibold tracking-tight text-text-primary sm:text-lg">
          {{ t('Home.艦娘 / 装備管理') }}
        </h1>
      </div>
    </div>

    <!-- Read-only mode banner -->
    <div
      v-if="manager.readOnlyMode.value"
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-info/40 bg-status-info-soft/50 px-3 py-2 text-xs text-text-primary"
    >
      <div class="flex items-center gap-2">
        <IconEyeOutline class="h-4 w-4 shrink-0 text-status-info" />
        <span>
          {{ t('UI.閲覧専用モード案内') }}
          <span v-if="stockStore.tempDate" class="ml-1 text-text-secondary tabular-nums">
            ({{ stockStore.tempDate }})
          </span>
        </span>
      </div>
      <UiButton variant="outline" size="xs" @click="manager.exitReadOnlyMode()">
        {{ t('UI.自分のデータに戻る') }}
      </UiButton>
    </div>

    <!-- Loading state -->
    <UiCard v-if="loading" class="p-8 text-center">
      <p class="text-sm font-medium text-text-primary">
        {{ t('Database.在籍艦娘 / 所持装備データ読込中') }}...
      </p>
      <div class="mx-auto mt-3 h-1.5 w-48 overflow-hidden rounded-full bg-subtle">
        <div class="h-full w-1/2 animate-pulse rounded-full bg-accent"></div>
      </div>
    </UiCard>

    <!-- Tabs -->
    <UiTabs v-else v-model="activeTab" class="gap-3">
      <UiTabsList class="w-fit max-w-full overflow-x-auto">
        <UiTabsTrigger value="ships">{{ t('Fleet.艦娘') }}</UiTabsTrigger>
        <UiTabsTrigger value="items">{{ t('Fleet.装備') }}</UiTabsTrigger>
        <UiTabsTrigger value="areas">{{ t('Database.札管理') }}</UiTabsTrigger>
        <UiTabsTrigger value="import" :disabled="manager.readOnlyMode.value">
          {{ t('Database.反映') }}
        </UiTabsTrigger>
        <UiTabsTrigger value="share">{{ t('Common.共有') }}</UiTabsTrigger>
        <UiTabsTrigger value="statics" class="relative">
          <span>{{ t('Database.統計') }}</span>
          <span
            v-if="showFeatureNotice"
            class="absolute top-1 right-1 h-2 w-2 rounded-full bg-status-danger"
          ></span>
        </UiTabsTrigger>
      </UiTabsList>

      <UiTabsContent value="ships">
        <ShipManagerTab />
      </UiTabsContent>

      <UiTabsContent value="items">
        <ItemManagerTab />
      </UiTabsContent>

      <UiTabsContent value="areas">
        <AreaManagerTab @open-tab="activeTab = $event" />
      </UiTabsContent>

      <UiTabsContent value="import">
        <ManagerImportTab
          :manager="manager"
          :initial-show-guide="showGuideByDefault"
          @open-tab="activeTab = $event"
        />
      </UiTabsContent>

      <UiTabsContent value="share">
        <ManagerShareTab :manager="manager" />
      </UiTabsContent>

      <!-- 取得済みの集計結果を保持するため、一度開いたら破棄しない -->
      <UiTabsContent value="statics" force-mount>
        <FleetStaticsTab v-if="staticsActivated" />
      </UiTabsContent>
    </UiTabs>

    <!-- Footer disclaimer -->
    <footer class="mt-4 space-y-1 border-t border-border-subtle pt-3 text-[11px] leading-relaxed text-text-muted">
      <p>{{ t('Home.著作権法第32条に基づき画像を引用し、著作権は権利者様へ帰属します。権利者様側からの画像等の削除の依頼や警告には速やかに対処いたします。') }}</p>
      <p>{{ t('Home.また、本サイトの情報、計算結果によって受けた利益・損害その他あらゆる事象については一切の責任を負いません。') }}</p>
    </footer>

    <!-- Area overwrite confirmation dialog -->
    <AreaOverwriteConfirmDialog
      v-model:open="manager.areaOverwriteConfirmOpen.value"
      @overwrite="manager.confirmOverwriteArea()"
      @keep-area="manager.confirmImportWithoutArea()"
    />

    <!-- Share URL warning dialog -->
    <ShareWarningConfirmDialog
      v-model:open="manager.shareWarningConfirmOpen.value"
      :warnings="manager.shareWarnings.value"
      @confirm="manager.confirmRequestURLKeyWithWarnings()"
      @go-to-step="handleGoToGuideStep"
    />

    <ScrollToTopButton />
  </div>
</template>
