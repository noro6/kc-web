<template>
  <div class="mt-3 result-all-container">
    <!-- 未取得時は、実画面を数値なし・少しぼかして見せ、中央に閲覧ボタンを置く -->
    <div v-if="!hasResult" class="statics-preview">
      <div class="statics-preview-layout">
        <admiral-carte-tab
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
        <v-btn
          class="statics-preview-btn"
          color="primary"
          @click="onClickFetchAnalytics"
          :loading="loading"
          depressed
        >
          <v-icon left>mdi-chart-box-outline</v-icon>
          {{ $t("Database.集計の結果を閲覧する") }}
        </v-btn>
      </div>
    </div>

    <!-- 送信ボタン・期間切替＆メタ情報 -->
    <div v-else class="d-flex flex-wrap align-center mb-3 header-actions">
      <v-btn
        v-if="hasResult && !isTempStockMode && hasBothStocks && !isSubmitted"
        @click="confirmDialog = true"
        color="success"
        class="mr-2 mb-1"
        :small="hasResult"
      >
        <v-icon left small>mdi-cloud-upload-outline</v-icon>
        {{ $t("Database.自分のデータを送信する") }}
      </v-btn>

      <template v-if="hasResult && analyzeResult">
        <v-btn-toggle
          :value="selectedPeriod"
          mandatory
          class="mr-3 mb-1"
          @change="changePeriod"
        >
          <v-btn value="all" small :disabled="loading">{{ $t("Database.全期間") }}</v-btn>
          <v-btn value="365d" small :disabled="loading">{{ $t("Database.直近1年") }}</v-btn>
          <v-btn value="180d" small :disabled="loading">{{ $t("Database.直近半年") }}</v-btn>
        </v-btn-toggle>
        <v-progress-circular v-if="loading" indeterminate size="20" width="2" color="primary" class="mr-2 mb-1" />
        <div class="d-flex flex-wrap align-center caption text--secondary ml-auto mb-1">
          <v-chip x-small outlined class="mb-1">
            <v-icon left x-small>mdi-clock-outline</v-icon>
            {{ analyzeResult.updatedAt }}
          </v-chip>
        </div>
      </template>
    </div>

    <v-alert v-if="isSubmitted" type="success" outlined dense class="mb-3">
      {{ $t("Database.送信しました") }}
    </v-alert>

    <!-- エラーダイアログ -->
    <v-dialog v-model="errorDialog" width="400">
      <v-card class="pa-3">
        <div class="mx-2 my-4 text-body-2">
          <div>{{ $t("Database.集計データが取得できませんでした。") }}</div>
          <div class="mt-2">{{ $t("Database.一度、サイトの再読み込みをしてみてください。それでも取得できない場合は集計中かも。") }}</div>
        </div>
        <v-divider class="my-2" />
        <div class="d-flex">
          <v-btn class="ml-auto" color="secondary" @click.stop="errorDialog = false">{{ $t("Common.閉じる") }}</v-btn>
        </div>
      </v-card>
    </v-dialog>

    <!-- 統計データ送信協力ダイアログ -->
    <v-dialog v-model="contributeDialog" width="560" persistent>
      <v-card class="pa-3">
        <div class="d-flex align-center mx-2 mt-2 mb-3 text-subtitle-1 font-weight-bold">
          <v-icon color="primary" class="mr-2">mdi-chart-box-outline</v-icon>
          <span>{{ $t("Database.統計データにご協力ください") }}</span>
          <v-btn class="ml-auto" icon @click.stop="contributeDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <div class="mx-2 mb-3">
          <v-sheet outlined rounded class="pa-3 mb-3 d-flex align-center">
            <template v-if="loading">
              <v-progress-circular indeterminate size="20" width="2" color="primary" class="mr-3" />
              <span class="text-body-2">{{ $t("Database.統計データを取得中です") }}</span>
            </template>
            <template v-else-if="hasResult">
              <v-icon color="success" class="mr-2">mdi-check-circle-outline</v-icon>
              <span class="text-body-2">{{ $t("Database.統計データの取得が完了しました") }}</span>
            </template>
          </v-sheet>
          <div class="text-body-2 mb-2">{{ $t("Database.統計データ協力お願い文") }}</div>
          <div class="text-body-2 mb-2">{{ $t("Database.定期送信お願い文") }}</div>
          <div class="caption text--secondary">
            {{ $t("Database.集計は一日一回実行されます。データを送信した後すぐに反映はされませんのでご注意ください。") }}
          </div>
          <v-alert v-if="submitErrorMessage" type="error" outlined dense class="text-body-2 mt-3 mb-0">
            {{ submitErrorMessage }}
          </v-alert>
        </div>
        <v-divider class="my-2" />
        <div class="d-flex flex-wrap align-center">
          <v-btn
            class="ml-auto"
            color="success"
            :loading="submitting"
            :disabled="submitting"
            @click="sendStockData"
          >
            <v-icon left small>mdi-cloud-upload-outline</v-icon>
            {{ $t("Database.自分のデータを送信する") }}
          </v-btn>
        </div>
      </v-card>
    </v-dialog>

    <!-- データ送信確認ダイアログ -->
    <v-dialog v-model="confirmDialog" width="660">
      <v-card class="pa-3">
        <div class="ma-4 text-body-2">
          <div class="my-2">{{ $t("Database.あなたの艦隊、装備データを統計データの集計対象として送信します。") }}</div>
          <div class="my-2">{{ $t("Database.集計は一日一回実行されます。データを送信した後すぐに反映はされませんのでご注意ください。") }}</div>
        </div>
        <v-alert v-if="hasManualData" type="error" outlined dense class="text-body-2">
          <div>手動でのデータ更新を行った艦隊データは集計対象外となりました。</div>
          <div>データ送信を行う場合は、この画面を閉じ、「反映」タブの手順で艦隊、装備データを更新してください。</div>
        </v-alert>
        <v-alert v-if="submitErrorMessage" type="error" outlined dense class="text-body-2 mt-2">
          {{ submitErrorMessage }}
        </v-alert>
        <v-divider class="my-2" />
        <div class="d-flex">
          <v-btn class="ml-auto" color="success" :loading="submitting" dark :disabled="hasManualData" @click="sendStockData">
            {{ $t("Database.データ送信") }}
          </v-btn>
          <v-btn class="ml-4" color="secondary" @click.stop="confirmDialog = false">{{ $t("Database.やっぱやめとく") }}</v-btn>
        </div>
      </v-card>
    </v-dialog>

    <!-- ===== メイン3タブエリア（自分の鎮守府 → 艦娘分析 → 装備分析） ===== -->
    <template v-if="hasResult && analyzeResult">
      <v-btn-toggle class="mb-3 mode-toggle" dense v-model="activeTab" borderless mandatory>
        <v-btn value="carte" :class="{ 'indigo darken-1 white--text': activeTab === 'carte' }">
          <v-icon left small>mdi-account-details</v-icon>
          <span>{{ $t("Database.自分の鎮守府") }}</span>
        </v-btn>
        <v-btn value="ship" :class="{ 'blue darken-2 white--text': activeTab === 'ship' }">
          <v-icon left small>mdi-ferry</v-icon>
          <span>{{ $t("Database.艦娘分析") }}</span>
        </v-btn>
        <v-btn value="item" :class="{ 'green darken-2 white--text': activeTab === 'item' }">
          <v-icon left small>mdi-wrench</v-icon>
          <span>{{ $t("Database.装備分析") }}</span>
        </v-btn>
      </v-btn-toggle>

      <admiral-carte-tab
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
        @open-detail="onOpenDetailFromChild"
      />

      <ship-analysis-tab
        v-else-if="activeTab === 'ship'"
        :analyze-result="analyzeResult"
        :ship-master-map="shipMasterMap"
        :orig-groups="origGroups"
        :ship-stock="shipStock"
        :need-trans="needTrans"
        :is-not-japanese="isNotJapanese"
        @open-detail="onOpenDetailFromChild"
      />

      <item-analysis-tab
        v-else
        :analyze-result="analyzeResult"
        :item-master-map="itemMasterMap"
        :item-stock="itemStock"
        :need-trans="needTrans"
        :is-not-japanese="isNotJapanese"
        @open-detail="onOpenDetailFromChild"
      />
    </template>

    <!-- 艦娘 / 装備 詳細ダイアログ -->
    <statics-detail-dialog
      v-if="hasResult && analyzeResult"
      v-model="detailDialog"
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
      :is-mobile="isMobile"
      @select-target="onOpenDetailFromChild"
    />
  </div>
</template>

<style scoped>
.mode-toggle {
  width: 100%;
  display: grid !important;
  grid-template-columns: 1fr 1fr 1fr;
}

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

.statics-preview-action .statics-preview-btn.v-btn {
  pointer-events: auto;
  text-transform: none;
  letter-spacing: 0.04em;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
}

@media (max-width: 600px) {
  .statics-preview-action {
    top: max(96px, calc(50vh - 200px));
  }
}
</style>

<script lang="ts">
import Vue from 'vue';
import { v4 as uuidv4 } from 'uuid';
import SiteSetting from '@/classes/siteSetting';
import ItemStock from '@/classes/item/itemStock';
import ItemMaster from '@/classes/item/itemMaster';
import ShipStock from '@/classes/fleet/shipStock';
import ShipMaster from '@/classes/fleet/shipMaster';
import FirebaseManager from '@/classes/firebaseManager';
import UserStockShare, { AnalyzePeriod, AnalyzeResultV2, DistStatV2 } from '@/classes/saveData/userStockShare';
import {
  buildItemMasterMap,
  buildOrigShipGroups,
  buildShipMasterMap,
} from '@/classes/fleet/fleetStaticsHelper';
import StaticsDetailDialog from './statics/StaticsDetailDialog.vue';
import AdmiralCarteTab from './statics/AdmiralCarteTab.vue';
import ShipAnalysisTab from './statics/ShipAnalysisTab.vue';
import ItemAnalysisTab from './statics/ItemAnalysisTab.vue';

const CONTRIBUTE_DIALOG_SUPPRESS_INTERVAL = 1000 * 60 * 60 * 24 * 30 * 5;

export default Vue.extend({
  name: 'FleetStatics',
  components: {
    StaticsDetailDialog,
    AdmiralCarteTab,
    ShipAnalysisTab,
    ItemAnalysisTab,
  },
  data: () => ({
    activeTab: 'carte' as 'carte' | 'ship' | 'item',
    initializedTab: false,
    selectedPeriod: '180d' as AnalyzePeriod,
    periodCache: {} as Partial<Record<AnalyzePeriod, AnalyzeResultV2>>,
    allShipMaster: [] as ShipMaster[],
    allItemMaster: [] as ItemMaster[],
    itemStock: [] as ItemStock[],
    shipStock: [] as ShipStock[],
    unsubscribe: undefined as unknown,
    readOnly: false,
    isMobile: true,
    detailDialog: false,
    detailMode: 'orig' as 'orig' | 'ship' | 'item',
    detailTargetId: 0,
    detailLevel: 0,
    loading: false,
    submitting: false,
    confirmDialog: false,
    contributeDialog: false,
    isSubmitted: false,
    errorDialog: false,
    submitErrorMessage: '',
    stockVersion: 0,
  }),
  mounted() {
    if (this.$store.getters.getExistsTempStock) {
      this.readOnly = true;
    }
    this.isMobile = window.innerWidth < 600;
    this.initialize();

    this.unsubscribe = this.$store.subscribe((mutation, state) => {
      if (mutation.type === 'setItemStock') {
        this.itemStock = state.itemStock as ItemStock[];
        this.isSubmitted = false;
        this.stockVersion += 1;
      } else if (mutation.type === 'setShipStock') {
        this.shipStock = state.shipStock as ShipStock[];
        this.isSubmitted = false;
        this.stockVersion += 1;
      }
    });
  },
  watch: {
    completed(value) {
      if (value && !this.allItemMaster.length && !this.allShipMaster.length) {
        this.initialize();
      }
    },
    isTempStockMode(value) {
      this.readOnly = !!value;
      this.initialize();
    },
    confirmDialog() {
      this.submitErrorMessage = '';
    },
    contributeDialog() {
      this.submitErrorMessage = '';
    },
  },
  computed: {
    completed(): boolean {
      return this.$store.getters.getCompletedAll;
    },
    isTempStockMode(): boolean {
      return this.$store.getters.getExistsTempStock;
    },
    isNotJapanese(): boolean {
      return this.$i18n.locale !== 'ja';
    },
    needTrans(): boolean {
      const setting = this.$store.state.siteSetting as SiteSetting;
      return this.$i18n.locale !== 'ja' && !setting.nameIsNotTranslate;
    },
    hasManualData(): boolean {
      if (this.shipStock && this.shipStock.length && this.shipStock.some((v) => v.isManualInput)) {
        return true;
      }
      if (this.itemStock && this.itemStock.length && this.itemStock.some((v) => v.isManualInput)) {
        return true;
      }
      return false;
    },
    hasBothStocks(): boolean {
      return !!(this.shipStock && this.shipStock.length && this.itemStock && this.itemStock.length);
    },
    canOpenContributeDialog(): boolean {
      const setting = this.$store.state.siteSetting as SiteSetting;
      const lastSubmittedAt = setting.lastStaticsSubmittedAt ?? 0;
      if (lastSubmittedAt && Date.now() - lastSubmittedAt < CONTRIBUTE_DIALOG_SUPPRESS_INTERVAL) {
        return false;
      }
      return !this.isTempStockMode && this.hasBothStocks && !this.hasManualData && !this.isSubmitted;
    },
    analyzeResult(): AnalyzeResultV2 | null {
      return this.periodCache[this.selectedPeriod] || null;
    },
    hasResult(): boolean {
      return !!(this.analyzeResult && this.analyzeResult.meta.shipCount > 0);
    },
    selectedPeriodLabel(): string {
      if (this.selectedPeriod === '180d') return `${this.$t('Database.直近半年')}`;
      if (this.selectedPeriod === '365d') return `${this.$t('Database.直近1年')}`;
      return `${this.$t('Database.全期間')}`;
    },
    shipMasterMap(): Map<number, ShipMaster> {
      return buildShipMasterMap(this.allShipMaster);
    },
    itemMasterMap(): Map<number, ItemMaster> {
      return buildItemMasterMap(this.allItemMaster);
    },
    origGroups(): Map<number, ShipMaster[]> {
      return buildOrigShipGroups(this.allShipMaster);
    },
    emptyAnalyzeResult(): AnalyzeResultV2 {
      const dist = (): DistStatV2 => ({ avg: 0, med: 0, div: 0, max: 0, p: [] });
      return {
        v: 2,
        updatedAt: '',
        period: '180d',
        meta: {
          allKeys: 0,
          dedupedKeys: 0,
          ignoredDuplicates: 0,
          shipCount: 0,
          itemCount: 0,
          activeDays: null,
          percentiles: [],
          levelBins: [],
        },
        overall: {
          totalExp: dist(),
          improveLuck: dist(),
          improveHp: dist(),
          improveAsw: dist(),
          maruyu: dist(),
          shipTotal: dist(),
          lv99PlusCount: dist(),
          lv99Rate: dist(),
          avgLevel: dist(),
          uniqueOrigCount: dist(),
          multiOrigCount: dist(),
          marriageTotal: dist(),
          exSlotTotal: dist(),
          blueprints: dist(),
          actionReports: dist(),
          catapults: dist(),
          itemRemodelStars: dist(),
          itemMaxRemodels: dist(),
          itemUniqueCount: dist(),
          itemRemodeledUniqueCount: dist(),
          itemTotalCount: dist(),
          byShipType: [],
          byShipClass: {},
        },
        origShips: [],
        converts: [],
        ships: [],
        items: [],
        topCohort: {
          ratio: 0.2,
          thresholdExp: 0,
          shipCount: 0,
          itemCount: 0,
          origShips: {},
          items: {},
        },
      };
    },
  },
  beforeDestroy() {
    if (this.unsubscribe) {
      (this.unsubscribe as () => void)();
    }
  },
  methods: {
    initialize() {
      this.allItemMaster = (this.$store.state.items as ItemMaster[]).filter((v) => !v.isEnemyItem);
      this.itemStock = this.$store.state.itemStock as ItemStock[];
      this.allShipMaster = this.$store.state.ships as ShipMaster[];
      this.shipStock = this.$store.state.shipStock as ShipStock[];

      if (this.readOnly) {
        this.itemStock = this.$store.state.tempItemStock as ItemStock[];
        this.shipStock = this.$store.state.tempShipStock as ShipStock[];
      }
    },
    onClickFetchAnalytics() {
      if (this.canOpenContributeDialog) {
        this.contributeDialog = true;
      }
      this.fetchAnalyticsResult('180d');
    },
    async fetchAnalyticsResult(period: AnalyzePeriod) {
      this.isMobile = window.innerWidth < 600;
      if (this.periodCache[period]) {
        this.selectedPeriod = period;
        return;
      }

      this.loading = true;
      try {
        const res = await UserStockShare.fetchAnalyzeResultV2(period);
        if (res.ok && res.data.meta.shipCount > 0) {
          this.$set(this.periodCache, period, res.data);
          this.selectedPeriod = period;
          if (!this.initializedTab) {
            this.activeTab = this.shipStock.length > 0 ? 'carte' : 'ship';
            this.initializedTab = true;
          }
        } else {
          this.contributeDialog = false;
          this.errorDialog = true;
        }
      } catch (error) {
        console.error(error);
        this.contributeDialog = false;
        this.errorDialog = true;
      } finally {
        this.loading = false;
      }
    },
    changePeriod(period: AnalyzePeriod) {
      if (!period || period === this.selectedPeriod) return;
      this.fetchAnalyticsResult(period);
    },
    resolveSubmitErrorMessage(status: number, isTimeout?: boolean): string {
      if (status === 429) {
        return `${this.$t('Database.データ送信失敗_レート制限')}`;
      }
      if (status === 413) {
        return `${this.$t('Database.データ送信失敗_サイズ超過')}`;
      }
      if (status === 400) {
        return `${this.$t('Database.データ送信失敗_データ不正')}`;
      }
      if (status >= 500) {
        return `${this.$t('Database.データ送信失敗_サーバーエラー', { status })}`;
      }
      if (status === 0) {
        if (isTimeout) {
          return `${this.$t('Database.データ送信失敗_タイムアウト')}`;
        }
        return `${this.$t('Database.データ送信失敗_通信エラー')}`;
      }
      return `${this.$t('Database.データ送信失敗_汎用', { status })}`;
    },
    async sendStockData() {
      if (this.submitting) {
        return;
      }
      this.submitting = true;
      this.submitErrorMessage = '';

      // 最初の await の前に所持データ・手動状態・世代番号・userId をスナップショット確定する
      const startVersion = this.stockVersion;
      const isTempMode = this.$store.getters.getExistsTempStock;
      const shipStockSnapshot = (this.$store.state.shipStock as ShipStock[]).slice();
      const itemStockSnapshot = (this.$store.state.itemStock as ItemStock[]).slice();
      const hasManual = shipStockSnapshot.some((v) => v.isManualInput) || itemStockSnapshot.some((v) => v.isManualInput);

      if (hasManual) {
        this.submitting = false;
        return;
      }

      const stockData = FirebaseManager.createFirebaseStockObject(shipStockSnapshot, itemStockSnapshot);

      if (isTempMode || !stockData.ships || !stockData.items) {
        this.submitErrorMessage = `${this.$t('Database.データ送信失敗_データ不正')}`;
        this.submitting = false;
        return;
      }

      try {
        const setting = this.$store.state.siteSetting as SiteSetting;
        if (!setting.userId) {
          setting.userId = uuidv4();
          this.$store.dispatch('updateSetting', setting);
        }
        const userIdSnapshot = setting.userId;

        const res = await UserStockShare.submit({
          userId: userIdSnapshot,
          ships: stockData.ships,
          items: stockData.items,
        });
        if (res.ok) {
          if (this.stockVersion === startVersion) {
            this.isSubmitted = true;
          }
          const latestSetting = this.$store.state.siteSetting as SiteSetting;
          latestSetting.lastStaticsSubmittedAt = Date.now();
          this.$store.dispatch('updateSetting', latestSetting);
          this.confirmDialog = false;
          this.contributeDialog = false;
        } else {
          this.submitErrorMessage = this.resolveSubmitErrorMessage(res.status, res.isTimeout);
        }
      } catch (error) {
        console.error(error);
        this.submitErrorMessage = this.resolveSubmitErrorMessage(0, false);
      } finally {
        this.submitting = false;
      }
    },
    openDetail(mode: 'orig' | 'ship' | 'item', id: number, level = 0) {
      this.isMobile = window.innerWidth < 600;
      this.detailMode = mode;
      this.detailTargetId = id;
      this.detailLevel = level;
      this.detailDialog = true;
    },
    onOpenDetailFromChild(payload: { mode: 'orig' | 'ship' | 'item'; id: number; level?: number }) {
      this.openDetail(payload.mode, payload.id, payload.level ?? 0);
    },
  },
});
</script>
