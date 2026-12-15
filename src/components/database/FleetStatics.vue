<template>
  <div class="mt-3 result-all-container">
    <!-- 初期ボタン・送信ボタン・期間切替＆メタ情報 -->
    <div class="d-flex flex-wrap align-center mb-3 header-actions">
      <v-btn
        v-if="!hasResult"
        @click="fetchAnalyticsResult('all')"
        :loading="loading"
        color="primary"
        class="mr-2 mb-1"
      >
        <v-icon left small>mdi-chart-box-outline</v-icon>
        {{ $t("Database.集計の結果を閲覧する") }}
      </v-btn>
      <v-btn
        v-if="!isTempStockMode && shipStock && shipStock.length && !isSubmitted"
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
import UserStockShare, { AnalyzePeriod, AnalyzeResultV2 } from '@/classes/saveData/userStockShare';
import {
  buildItemMasterMap,
  buildOrigShipGroups,
  buildShipMasterMap,
} from '@/classes/fleet/fleetStaticsHelper';
import StaticsDetailDialog from './statics/StaticsDetailDialog.vue';
import AdmiralCarteTab from './statics/AdmiralCarteTab.vue';
import ShipAnalysisTab from './statics/ShipAnalysisTab.vue';
import ItemAnalysisTab from './statics/ItemAnalysisTab.vue';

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
    selectedPeriod: 'all' as AnalyzePeriod,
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
    loading: false,
    submitting: false,
    confirmDialog: false,
    isSubmitted: false,
    errorDialog: false,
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
      } else if (mutation.type === 'setShipStock') {
        this.shipStock = state.shipStock as ShipStock[];
        this.isSubmitted = false;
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
          this.errorDialog = true;
        }
      } catch (error) {
        console.error(error);
        this.errorDialog = true;
      } finally {
        this.loading = false;
      }
    },
    changePeriod(period: AnalyzePeriod) {
      if (!period || period === this.selectedPeriod) return;
      this.fetchAnalyticsResult(period);
    },
    async sendStockData() {
      this.submitting = true;

      if (this.hasManualData) {
        this.submitting = false;
        this.confirmDialog = false;
        return;
      }

      const shipStock = this.$store.state.shipStock as ShipStock[];
      const itemStock = this.$store.state.itemStock as ItemStock[];
      const stockData = FirebaseManager.createFirebaseStockObject(shipStock, itemStock);

      if (this.isTempStockMode || (!stockData.ships && !stockData.items)) {
        this.submitting = false;
        return;
      }

      try {
        const setting = this.$store.state.siteSetting as SiteSetting;
        if (!setting.userId) {
          setting.userId = uuidv4();
        }
        const res = await UserStockShare.submit({
          userId: setting.userId,
          ships: stockData.ships,
          items: stockData.items,
        });
        if (res.ok) {
          this.$store.dispatch('updateSetting', setting);
          this.isSubmitted = true;
          this.confirmDialog = false;
        }
      } catch (error) {
        console.error(error);
      } finally {
        this.submitting = false;
      }
    },
    openDetail(mode: 'orig' | 'ship' | 'item', id: number) {
      this.isMobile = window.innerWidth < 600;
      this.detailMode = mode;
      this.detailTargetId = id;
      this.detailDialog = true;
    },
    onOpenDetailFromChild(payload: { mode: 'orig' | 'ship' | 'item'; id: number }) {
      this.openDetail(payload.mode, payload.id);
    },
  },
});
</script>
