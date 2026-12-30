<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { v4 as uuidv4 } from 'uuid';
import { useI18n } from 'vue-i18n';
import IconAccountDetails from '~icons/mdi/account-details';
import IconChartBoxOutline from '~icons/mdi/chart-box-outline';
import IconCheckCircleOutline from '~icons/mdi/check-circle-outline';
import IconClockOutline from '~icons/mdi/clock-outline';
import IconCloudUploadOutline from '~icons/mdi/cloud-upload-outline';
import IconFerry from '~icons/mdi/ferry';
import IconWrench from '~icons/mdi/wrench';
import FirebaseManager from '@/classes/firebaseManager';
import {
  buildItemMasterMap,
  buildOrigShipGroups,
  buildShipMasterMap,
} from '@/classes/fleet/fleetStaticsHelper';
import UserStockShare, {
  type AnalyzePeriod,
  type AnalyzeResultV2,
} from '@/classes/saveData/userStockShare';
import { UiButton, UiDialog } from '@/components/ui';
import {
  createEmptyAnalyzeResult,
  resolveSubmitErrorKey,
} from '@/lib/staticsUiHelper';
import { useSettingStore } from '@/stores/setting';
import { useMasterStore } from '@/stores/master';
import { useStockStore } from '@/stores/stock';
import AdmiralCarteTab from './AdmiralCarteTab.vue';
import ItemAnalysisTab from './ItemAnalysisTab.vue';
import ShipAnalysisTab from './ShipAnalysisTab.vue';
import StaticsDetailDialog from './StaticsDetailDialog.vue';

const CONTRIBUTE_DIALOG_SUPPRESS_INTERVAL = 1000 * 60 * 60 * 24 * 30 * 5;

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();
const settingStore = useSettingStore();

const activeTab = ref<'carte' | 'ship' | 'item'>('carte');
const initializedTab = ref(false);
const selectedPeriod = ref<AnalyzePeriod>('180d');
const periodCache = ref<Partial<Record<AnalyzePeriod, AnalyzeResultV2>>>({});

const isMobile = ref(false);
const detailDialog = ref(false);
const detailMode = ref<'orig' | 'ship' | 'item'>('orig');
const detailTargetId = ref(0);
const detailLevel = ref(0);

const loading = ref(false);
const submitting = ref(false);
const confirmDialog = ref(false);
const contributeDialog = ref(false);
const isSubmitted = ref(false);
const errorDialog = ref(false);
const submitErrorMessage = ref('');
const stockVersion = ref(0);

const emptyAnalyzeResult = createEmptyAnalyzeResult();

const isTempStockMode = computed(() => stockStore.existsTempStock);
const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const allShipMaster = computed(() => masterStore.ships);
const allItemMaster = computed(() => masterStore.items.filter((v) => !v.isEnemyItem));
const shipStock = computed(() => (isTempStockMode.value ? stockStore.tempShipStock : stockStore.shipStock));
const itemStock = computed(() => (isTempStockMode.value ? stockStore.tempItemStock : stockStore.itemStock));

const shipMasterMap = computed(() => buildShipMasterMap(allShipMaster.value));
const itemMasterMap = computed(() => buildItemMasterMap(allItemMaster.value));
const origGroups = computed(() => buildOrigShipGroups(allShipMaster.value));

const hasManualData = computed(() => {
  if (shipStock.value.some((v) => v.isManualInput)) return true;
  if (itemStock.value.some((v) => v.isManualInput)) return true;
  return false;
});

const hasBothStocks = computed(() => shipStock.value.length > 0 && itemStock.value.length > 0);

const canOpenContributeDialog = computed(() => {
  const lastSubmittedAt = settingStore.setting.lastStaticsSubmittedAt ?? 0;
  if (lastSubmittedAt && Date.now() - lastSubmittedAt < CONTRIBUTE_DIALOG_SUPPRESS_INTERVAL) {
    return false;
  }
  return !isTempStockMode.value && hasBothStocks.value && !hasManualData.value && !isSubmitted.value;
});

const analyzeResult = computed<AnalyzeResultV2 | null>(() => periodCache.value[selectedPeriod.value] || null);
const hasResult = computed(() => Boolean(analyzeResult.value && analyzeResult.value.meta.shipCount > 0));

const selectedPeriodLabel = computed(() => {
  if (selectedPeriod.value === '180d') return String(t('Database.直近半年'));
  if (selectedPeriod.value === '365d') return String(t('Database.直近1年'));
  return String(t('Database.全期間'));
});

function updateViewport(): void {
  if (typeof window !== 'undefined') {
    isMobile.value = window.innerWidth < 600;
  }
}

watch([() => stockStore.shipStock, () => stockStore.itemStock], () => {
  isSubmitted.value = false;
  stockVersion.value += 1;
});

watch([confirmDialog, contributeDialog], () => {
  submitErrorMessage.value = '';
});

onMounted(() => {
  updateViewport();
  window.addEventListener('resize', updateViewport);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport);
});

async function fetchAnalyticsResult(period: AnalyzePeriod): Promise<void> {
  updateViewport();
  if (periodCache.value[period]) {
    selectedPeriod.value = period;
    return;
  }

  loading.value = true;
  try {
    const res = await UserStockShare.fetchAnalyzeResultV2(period);
    if (res.ok && res.data.meta.shipCount > 0) {
      periodCache.value = {
        ...periodCache.value,
        [period]: res.data,
      };
      selectedPeriod.value = period;
      if (!initializedTab.value) {
        activeTab.value = shipStock.value.length > 0 ? 'carte' : 'ship';
        initializedTab.value = true;
      }
    } else {
      contributeDialog.value = false;
      errorDialog.value = true;
    }
  } catch (error) {
    console.error(error);
    contributeDialog.value = false;
    errorDialog.value = true;
  } finally {
    loading.value = false;
  }
}

function onClickFetchAnalytics(): void {
  if (canOpenContributeDialog.value) {
    contributeDialog.value = true;
  }
  void fetchAnalyticsResult('180d');
}

function changePeriod(period: AnalyzePeriod): void {
  if (!period || period === selectedPeriod.value || loading.value) return;
  void fetchAnalyticsResult(period);
}

function resolveSubmitErrorMessage(status: number, isTimeout?: boolean): string {
  const { key, params } = resolveSubmitErrorKey(status, isTimeout);
  return params ? String(t(key, params)) : String(t(key));
}

async function sendStockData(): Promise<void> {
  if (submitting.value) return;
  submitting.value = true;
  submitErrorMessage.value = '';

  // 最初の await の前に所持データ・手動状態・世代番号をスナップショット確定する
  const startVersion = stockVersion.value;
  const isTempMode = stockStore.existsTempStock;
  const shipStockSnapshot = stockStore.shipStock.slice();
  const itemStockSnapshot = stockStore.itemStock.slice();
  const hasManual = shipStockSnapshot.some((v) => v.isManualInput) || itemStockSnapshot.some((v) => v.isManualInput);

  if (hasManual) {
    submitting.value = false;
    return;
  }

  const stockData = FirebaseManager.createFirebaseStockObject(shipStockSnapshot, itemStockSnapshot);
  if (isTempMode || !stockData.ships || !stockData.items) {
    submitErrorMessage.value = String(t('Database.データ送信失敗_データ不正'));
    submitting.value = false;
    return;
  }

  try {
    let userIdSnapshot = settingStore.setting.userId;
    if (!userIdSnapshot) {
      userIdSnapshot = uuidv4();
      await settingStore.patchSetting({ userId: userIdSnapshot });
    }

    const res = await UserStockShare.submit({
      userId: userIdSnapshot,
      ships: stockData.ships,
      items: stockData.items,
    });
    if (res.ok) {
      if (stockVersion.value === startVersion) {
        isSubmitted.value = true;
      }
      await settingStore.patchSetting({ lastStaticsSubmittedAt: Date.now() });
      confirmDialog.value = false;
      contributeDialog.value = false;
    } else {
      submitErrorMessage.value = resolveSubmitErrorMessage(res.status, res.isTimeout);
    }
  } catch (error) {
    console.error(error);
    submitErrorMessage.value = resolveSubmitErrorMessage(0, false);
  } finally {
    submitting.value = false;
  }
}

function openDetail(payload: { mode: 'orig' | 'ship' | 'item'; id: number; level?: number }): void {
  updateViewport();
  detailMode.value = payload.mode;
  detailTargetId.value = payload.id;
  detailLevel.value = payload.level ?? 0;
  detailDialog.value = true;
}

const periodOptions: { value: AnalyzePeriod; labelKey: string }[] = [
  { value: 'all', labelKey: '全期間' },
  { value: '365d', labelKey: '直近1年' },
  { value: '180d', labelKey: '直近半年' },
];
</script>

<template>
  <div class="mt-1">
    <!-- Unfetched preview -->
    <div v-if="!hasResult" class="statics-preview">
      <div class="statics-preview-layout" inert>
        <AdmiralCarteTab
          preview
          :analyze-result="emptyAnalyzeResult"
          :ship-stock="shipStock"
          :item-stock="itemStock"
          :ship-master-map="shipMasterMap"
          :item-master-map="itemMasterMap"
          :orig-groups="origGroups"
          :need-trans="needTrans"
          :is-not-japanese="isNotJapanese"
          :is-mobile="isMobile"
          :period-label="selectedPeriodLabel"
        />
      </div>
      <div class="statics-preview-action">
        <UiButton
          size="md"
          class="pointer-events-auto shadow-[0_4px_14px_rgba(0,0,0,0.35)]"
          :disabled="loading"
          @click="onClickFetchAnalytics"
        >
          <span v-if="loading" class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></span>
          <IconChartBoxOutline v-else class="h-4 w-4" />
          <span>{{ t('Database.集計の結果を閲覧する') }}</span>
        </UiButton>
      </div>
    </div>

    <!-- Header actions & period switcher -->
    <div v-else class="mb-3 flex flex-wrap items-center gap-2">
      <UiButton
        v-if="!isTempStockMode && hasBothStocks && !isSubmitted"
        size="sm"
        class="bg-emerald-600 text-white hover:bg-emerald-500"
        @click="confirmDialog = true"
      >
        <IconCloudUploadOutline class="h-4 w-4" />
        <span>{{ t('Database.自分のデータを送信する') }}</span>
      </UiButton>

      <template v-if="analyzeResult">
        <div class="inline-flex rounded-md border border-border-subtle bg-elevated p-0.5">
          <button
            v-for="p in periodOptions"
            :key="p.value"
            type="button"
            :disabled="loading"
            :class="[
              'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
              selectedPeriod === p.value
                ? 'bg-accent text-accent-foreground'
                : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
            ]"
            @click="changePeriod(p.value)"
          >
            {{ t(`Database.${p.labelKey}`) }}
          </button>
        </div>

        <span
          v-if="loading"
          class="inline-block h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent"
        ></span>

        <div class="ml-auto flex items-center">
          <span class="inline-flex items-center gap-1 rounded-full border border-border-subtle px-2 py-0.5 text-[11px] text-text-secondary tabular-nums">
            <IconClockOutline class="h-3.5 w-3.5" />
            <span>{{ analyzeResult.updatedAt }}</span>
          </span>
        </div>
      </template>
    </div>

    <div
      v-if="isSubmitted"
      class="mb-3 rounded-lg border border-status-success/40 bg-status-success-soft/50 px-3 py-2 text-xs text-status-success"
    >
      {{ t('Database.送信しました') }}
    </div>

    <!-- Main 3-tab area -->
    <template v-if="hasResult && analyzeResult">
      <div class="mb-3 grid w-full grid-cols-3 overflow-hidden rounded-lg border border-border-subtle bg-elevated">
        <button
          type="button"
          :class="[
            'inline-flex cursor-pointer items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium transition-colors',
            activeTab === 'carte' ? 'bg-indigo-600 text-white' : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
          ]"
          @click="activeTab = 'carte'"
        >
          <IconAccountDetails class="h-4 w-4 shrink-0" />
          <span class="truncate">{{ t('Database.自分の鎮守府') }}</span>
        </button>
        <button
          type="button"
          :class="[
            'inline-flex cursor-pointer items-center justify-center gap-1.5 border-x border-border-subtle px-2 py-2 text-xs font-medium transition-colors',
            activeTab === 'ship' ? 'bg-blue-700 text-white' : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
          ]"
          @click="activeTab = 'ship'"
        >
          <IconFerry class="h-4 w-4 shrink-0" />
          <span class="truncate">{{ t('Database.艦娘分析') }}</span>
        </button>
        <button
          type="button"
          :class="[
            'inline-flex cursor-pointer items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium transition-colors',
            activeTab === 'item' ? 'bg-emerald-700 text-white' : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
          ]"
          @click="activeTab = 'item'"
        >
          <IconWrench class="h-4 w-4 shrink-0" />
          <span class="truncate">{{ t('Database.装備分析') }}</span>
        </button>
      </div>

      <AdmiralCarteTab
        v-if="activeTab === 'carte'"
        :analyze-result="analyzeResult"
        :ship-stock="shipStock"
        :item-stock="itemStock"
        :ship-master-map="shipMasterMap"
        :item-master-map="itemMasterMap"
        :orig-groups="origGroups"
        :need-trans="needTrans"
        :is-not-japanese="isNotJapanese"
        :is-mobile="isMobile"
        :period-label="selectedPeriodLabel"
        @open-detail="openDetail"
      />

      <ShipAnalysisTab
        v-else-if="activeTab === 'ship'"
        :analyze-result="analyzeResult"
        :ship-master-map="shipMasterMap"
        :orig-groups="origGroups"
        :ship-stock="shipStock"
        :need-trans="needTrans"
        :is-not-japanese="isNotJapanese"
        @open-detail="openDetail"
      />

      <ItemAnalysisTab
        v-else
        :analyze-result="analyzeResult"
        :item-master-map="itemMasterMap"
        :item-stock="itemStock"
        :need-trans="needTrans"
        :is-not-japanese="isNotJapanese"
        @open-detail="openDetail"
      />
    </template>

    <!-- Error dialog -->
    <UiDialog
      v-model:open="errorDialog"
      :title="t('Database.集計データが取得できませんでした。')"
      class="w-[min(92vw,400px)]"
    >
      <div class="space-y-2 text-xs leading-relaxed text-text-primary">
        <p>{{ t('Database.集計データが取得できませんでした。') }}</p>
        <p>{{ t('Database.一度、サイトの再読み込みをしてみてください。それでも取得できない場合は集計中かも。') }}</p>
      </div>
      <template #footer>
        <UiButton variant="secondary" size="sm" @click="errorDialog = false">
          {{ t('Common.閉じる') }}
        </UiButton>
      </template>
    </UiDialog>

    <!-- Contribute dialog -->
    <UiDialog
      v-model:open="contributeDialog"
      persistent
      :title="t('Database.統計データにご協力ください')"
      class="w-[min(94vw,560px)]"
    >
      <div class="space-y-3 text-xs leading-relaxed text-text-primary">
        <div class="flex items-center rounded-lg border border-border-subtle bg-elevated px-3 py-2.5">
          <template v-if="loading">
            <span class="mr-3 inline-block h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent"></span>
            <span>{{ t('Database.統計データを取得中です') }}</span>
          </template>
          <template v-else-if="hasResult">
            <IconCheckCircleOutline class="mr-2 h-5 w-5 text-status-success" />
            <span>{{ t('Database.統計データの取得が完了しました') }}</span>
          </template>
        </div>
        <p>{{ t('Database.統計データ協力お願い文') }}</p>
        <p>{{ t('Database.定期送信お願い文') }}</p>
        <p class="text-[11px] text-text-secondary">
          {{ t('Database.集計は一日一回実行されます。データを送信した後すぐに反映はされませんのでご注意ください。') }}
        </p>
        <div
          v-if="submitErrorMessage"
          class="rounded-md border border-status-danger/40 bg-status-danger-soft/50 px-3 py-2 text-status-danger"
        >
          {{ submitErrorMessage }}
        </div>
      </div>
      <template #footer>
        <UiButton
          size="sm"
          class="bg-emerald-600 text-white hover:bg-emerald-500"
          :disabled="submitting"
          @click="sendStockData"
        >
          <span v-if="submitting" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"></span>
          <IconCloudUploadOutline v-else class="h-4 w-4" />
          <span>{{ t('Database.自分のデータを送信する') }}</span>
        </UiButton>
      </template>
    </UiDialog>

    <!-- Confirm submit dialog -->
    <UiDialog
      v-model:open="confirmDialog"
      :title="t('Database.自分のデータを送信する')"
      class="w-[min(94vw,660px)]"
    >
      <div class="space-y-2.5 text-xs leading-relaxed text-text-primary">
        <p>{{ t('Database.あなたの艦隊、装備データを統計データの集計対象として送信します。') }}</p>
        <p>{{ t('Database.集計は一日一回実行されます。データを送信した後すぐに反映はされませんのでご注意ください。') }}</p>
        <div
          v-if="hasManualData"
          class="rounded-md border border-status-danger/40 bg-status-danger-soft/50 px-3 py-2 text-status-danger"
        >
          <div>手動でのデータ更新を行った艦隊データは集計対象外となりました。</div>
          <div>データ送信を行う場合は、この画面を閉じ、「反映」タブの手順で艦隊、装備データを更新してください。</div>
        </div>
        <div
          v-if="submitErrorMessage"
          class="rounded-md border border-status-danger/40 bg-status-danger-soft/50 px-3 py-2 text-status-danger"
        >
          {{ submitErrorMessage }}
        </div>
      </div>
      <template #footer>
        <UiButton
          size="sm"
          class="bg-emerald-600 text-white hover:bg-emerald-500"
          :disabled="hasManualData || submitting"
          @click="sendStockData"
        >
          <span v-if="submitting" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"></span>
          <span>{{ t('Database.データ送信') }}</span>
        </UiButton>
        <UiButton variant="secondary" size="sm" @click="confirmDialog = false">
          {{ t('Database.やっぱやめとく') }}
        </UiButton>
      </template>
    </UiDialog>

    <!-- Detail dialog -->
    <StaticsDetailDialog
      v-if="hasResult && analyzeResult"
      v-model:open="detailDialog"
      :mode="detailMode"
      :target-id="detailTargetId"
      :initial-level="detailLevel"
      :analyze-result="analyzeResult"
      :ship-master-map="shipMasterMap"
      :item-master-map="itemMasterMap"
      :orig-groups="origGroups"
      :ship-stock="shipStock"
      :item-stock="itemStock"
      :need-trans="needTrans"
      @select-target="openDetail"
    />
  </div>
</template>

<style scoped>
.statics-preview {
  position: relative;
  height: calc(100vh - 290px);
  min-height: 420px;
  overflow: hidden;
}
.statics-preview-layout {
  height: 100%;
  overflow: hidden;
  filter: blur(2px) grayscale(0.72);
  pointer-events: none;
  user-select: none;
}
.statics-preview-action {
  position: absolute;
  left: 0;
  right: 0;
  top: max(72px, calc(50vh - 250px));
  z-index: 2;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
@media (max-width: 600px) {
  .statics-preview-action {
    top: max(96px, calc(50vh - 200px));
  }
}
</style>
