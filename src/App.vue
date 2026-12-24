<template>
  <v-app v-resize="onResize">
    <v-navigation-drawer v-model="drawer" app dark :width="isMobile ? '100%' : '410px'" :permanent="drawerFixed" :temporary="!drawerFixed">
      <save-data-view
        :root-data="saveData"
        :handle-inform="inform"
        :enabled-fix-drawer="enabledFixDrawer"
        :fixed-drawer="setting.fixedDrawer"
        :is-mobile="isMobile"
        :handle-close="() => (drawer = false)"
      />
    </v-navigation-drawer>
    <v-app-bar app dense dark>
      <v-app-bar-nav-icon v-if="!drawerFixed" @click="drawer = !drawer" />
      <v-btn icon @click="pushPage('/')" :disabled="$route.path === '/'">
        <v-icon>mdi-home</v-icon>
      </v-btn>
      <v-btn class="header-btn" :disabled="!isAirCalcPage" text @click.stop="saveCurrentData" v-if="!isMobile">
        <v-icon small>mdi-content-save</v-icon>{{ $t("Common.保存") }}
      </v-btn>
      <v-btn class="header-btn" :disabled="!isAirCalcPage || isMainSaveDataUnsaved" text @click.stop="handleSaveAndRenameCurrentData" v-if="!isMobile">
        <v-icon small>mdi-content-duplicate</v-icon>{{ $t("Common.別名保存") }}
      </v-btn>
      <v-btn class="header-btn" :disabled="!isAirCalcPage" text @click.stop="clickedShare" v-if="!isMobile">
        <v-icon small>mdi-share-variant</v-icon>{{ $t("Common.共有") }}
      </v-btn>
      <v-tooltip bottom v-if="!isMobile">
        <template v-slot:activator="{ on, attrs }">
          <v-btn class="arrow-btn" text :disabled="!isAirCalcPage || !enabledUndo" v-bind="attrs" v-on="on" @click="undoClicked">
            <v-icon small>mdi-undo-variant</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Common.元に戻す") }}</span>
      </v-tooltip>
      <v-tooltip bottom v-if="!isMobile">
        <template v-slot:activator="{ on, attrs }">
          <v-btn class="arrow-btn" text :disabled="!isAirCalcPage || !enabledRedo" v-bind="attrs" v-on="on" @click="redoClicked">
            <v-icon small>mdi-redo-variant</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Common.やり直す") }}</span>
      </v-tooltip>
      <div id="multipurpose-textarea" class="no-scroll">
        <v-textarea
          v-model.trim="somethingText"
          outlined
          dense
          hide-details
          no-resize
          :placeholder="`${$t('Home.デッキビルダー形式データ')}:{version:4,hqlv:120,f1:{s1:...`"
          rows="1"
          :color="getTextareaColor"
          :append-icon="somethingText ? 'mdi-send' : ''"
          clear-icon="mdi-close-circle"
          clearable
          :loading="readState"
          @click:append="readSomethingText"
          @keypress.enter="readSomethingText"
        />
      </div>
      <v-tooltip left>
        <template v-slot:activator="{ on, attrs }">
          <v-btn class="d-none d-sm-block" :disabled="isManagerPage" icon @click="$router.push({ path: '/manager' })" v-bind="attrs" v-on="on">
            <v-icon color="blue lighten-2">mdi-database-cog</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Home.艦娘 / 装備管理") }}</span>
      </v-tooltip>
      <v-tooltip left>
        <template v-slot:activator="{ on, attrs }">
          <v-btn class="d-none d-sm-block" :disabled="isExtraPage" icon @click="$router.push({ path: '/extra' })" v-bind="attrs" v-on="on">
            <v-icon color="pink lighten-2">mdi-gift-open</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Home.おまけ") }}</span>
      </v-tooltip>
      <v-tooltip left>
        <template v-slot:activator="{ on, attrs }">
          <v-btn icon @click="configDialog = true" v-bind="attrs" v-on="on">
            <v-icon color="grey lighten-2">mdi-cog</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Common.サイト設定") }}</span>
      </v-tooltip>
      <template v-slot:extension v-if="!isMobile">
        <save-data-tab :save-data="saveData" ref="saveDataTab" />
      </template>
    </v-app-bar>
    <v-main>
      <div class="event-banner mb-3" v-if="false">
        <v-img class="banner-normal" :src="`./img/util/bn_251029.png`" />
        <v-img class="banner-on" :src="`./img/util/bn_251029_on.png`" />
      </div>
      <div v-if="readOnlyMode" :class="{ 'px-2 px-md-4': !isManagerPage, 'px-6 px-md-8': isManagerPage }">
        <v-alert border="left" class="mb-2" outlined type="info" :class="{ 'info-container': !isManagerPage }" dense>
          <div class="body-2">{{ $t("Home.URL情報より復元された艦娘在籍情報、装備所持情報が適用されています。") }}</div>
          <div class="d-flex body-2 align-center">
            <div>{{ $t("Home.自分の登録情報に戻す場合は次のボタンを押下してください。") }}</div>
            <v-btn class="mx-1" color="primary" small dark @click="resetTempData()">{{ $t("Home.終了") }}</v-btn>
          </div>
        </v-alert>
        <v-alert border="left" class="mb-2" outlined type="success" :class="{ 'info-container': !isManagerPage }" dense v-if="$store.state.tempDate">
          <div class="body-2">{{ $t("Home.作成した日", { date: `${$store.state.tempDate}`.slice(0, 10) }) }}</div>
        </v-alert>
      </div>
      <div :class="routerViewClass">
        <transition name="router" mode="out-in">
          <router-view
            @inform="inform"
            @showSiteSetting="showSiteSetting"
            @downloadBackupFile="downloadBackupFile"
            @openBackupPrompt="openBackupPrompt"
            @openSidebar="drawer = true"
            @saveCurrentData="saveCurrentData"
          />
        </transition>
      </div>
      <v-snackbar v-model="readInform" :color="readResultColor" bottom>
        {{ readInformText ? $t(`Home.${readInformText}`) : readInformText }}
        <template v-slot:action="{ attrs }">
          <v-btn icon v-bind="attrs" @click="readInform = false"><v-icon>mdi-close</v-icon></v-btn>
        </template>
      </v-snackbar>
    </v-main>
    <app-footer
      :is-mobile="isMobile"
      :is-air-calc-page="isAirCalcPage"
      :is-manager-page="isManagerPage"
      :is-extra-page="isExtraPage"
      :show-side-btn="showSideBtn"
      :enabled-undo="enabledUndo"
      :enabled-redo="enabledRedo"
      :is-unsaved="isMainSaveDataUnsaved"
      :tab-count="tabCount"
      :is-japanese="isJapanese"
      @toggle-menu="toggleMenuButton"
      @save="saveCurrentData"
      @save-as="handleSaveAndRenameCurrentData"
      @share="clickedShare"
      @undo="undoClicked"
      @redo="redoClicked"
      @comment="clickCommentButton"
      @open-mobile-tabs="mobileTabDialog = true"
      @push-page="pushPage"
    />
    <site-setting-dialog
      ref="siteSettingDialog"
      v-model="configDialog"
      :setting="setting"
      :is-mobile="isMobile"
      @change-locale="changeLocale"
      @change-theme="changeSiteTheme"
      @update-item-ui="updateItemUI"
      @download-backup="downloadBackupFile"
      @select-backup-file="handleBackupFileSelect"
    />
    <v-dialog v-model="loading" persistent width="300">
      <v-card dark>
        <v-card-text>
          <div class="pt-2">{{ $t("Common.マスターデータ読込中") }}...</div>
          <v-progress-linear indeterminate color="white" class="mb-0" />
        </v-card-text>
      </v-card>
    </v-dialog>
    <v-dialog v-model="disabledIndexedDB" persistent width="520">
      <v-card class="pt-5 pb-3 px-5">
        <v-alert border="left" dense outlined type="error">{{ $t("Home.本ブラウザではデータ保存機能が利用できません。") }}</v-alert>
        <div class="mt-2 body-2">{{ $t("Home.お使いのブラウザはIndexedDB非対応のようです。") }}</div>
        <div class="body-2">{{ $t("Home.編成、設定、艦娘/装備を含む全データは本サイトを閉じた時点で削除されます。") }}</div>
        <div class="body-2">{{ $t("Home.別のブラウザのご利用をお勧めします。") }}</div>
        <v-divider class="my-3" />
        <div class="d-flex">
          <v-btn class="ml-auto" color="secondary" @click.stop="disabledIndexedDB = false">OK</v-btn>
        </div>
      </v-card>
    </v-dialog>
    <save-data-rename-dialog ref="saveDataRenameDialog" :save-data="saveData" @inform="inform" />
    <v-dialog v-model="shareDialog" width="500">
      <share-dialog :handle-close="() => (shareDialog = false)" ref="shareDialog" @inform="inform" />
    </v-dialog>
    <fleet-select-dialog
      ref="fleetSelectDialog"
      :setting="setting"
      :is-mobile="isMobile"
      @select="handleSelectedFleet"
    />
    <backup-restore-dialog
      ref="backupRestoreDialog"
      :import-ship-stock="setShipStock"
      :import-item-stock="setItemStock"
      @inform="inform"
      @clear-file="clearBackupFileInput"
    />
    <tab-sync-notice />
    <v-snackbar :value="deckShareNotice" timeout="-1" bottom min-width="0">
      <div class="d-flex flex-column align-center">
        <div class="caption">{{ $t("Home.共有データの読み込みに失敗しました。") }}</div>
        <div class="d-flex mt-1">
          <v-btn color="primary" small class="mx-2" :loading="deckShareLoading" @click="loadDeckShare">{{ $t("Home.再試行") }}</v-btn>
          <v-btn color="secondary" small class="mx-2" :disabled="deckShareLoading" @click="dismissDeckShareNotice">{{ $t("Home.無視") }}</v-btn>
        </div>
      </div>
    </v-snackbar>
    <backup-prompt-dialog
      v-model="backupPromptDialog"
      :is-mobile="isMobile"
      :setting="setting"
      @download-backup="downloadBackupFile"
    />
    <release-note-dialog ref="releaseNoteDialog" :is-japanese="isJapanese" />
    <area-overwrite-confirm-dialog
      ref="areaOverwriteConfirmDialog"
      v-model="areaOverwriteConfirmDialog"
      @inform="inform"
    />
    <v-dialog v-model="shipStockDiffDialog" transition="scroll-x-transition" width="800" :fullscreen="isMobile">
      <ship-import-diff v-if="shipStockDiffDialog" :handle-close="() => (shipStockDiffDialog = false)" />
    </v-dialog>
    <v-dialog v-model="mobileTabDialog" fullscreen>
      <v-card>
        <div class="d-flex align-center pt-2 px-2">
          <v-btn icon @click="pushPage('/')" :disabled="$route.path === '/'">
            <v-icon>mdi-home</v-icon>
          </v-btn>
          <v-btn :disabled="!isAirCalcPage" icon @click.stop="saveCurrentData">
            <v-icon>mdi-content-save</v-icon>
          </v-btn>
          <v-btn class="ml-auto" icon @click="mobileTabDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <div v-if="mobileTabDialog" class="pa-2">
          <save-data-mobile-tab :save-data="saveData" :handle-close="() => (mobileTabDialog = false)" ref="saveDataTab" />
        </div>
      </v-card>
    </v-dialog>
  </v-app>
</template>

<script lang="ts">
import Vue from 'vue';
import { saveAs } from 'file-saver';
import colors from 'vuetify/lib/util/colors';
import Convert from '@/classes/convert';
import SaveDataView from '@/components/saveData/SaveDataView.vue';
import SaveDataTab from '@/components/saveData/SaveDataTab.vue';
import SaveDataMobileTab from '@/components/saveData/SaveDataMobileTab.vue';
import SaveDataRenameDialog from '@/components/saveData/SaveDataRenameDialog.vue';
import FleetSelectDialog from '@/components/saveData/FleetSelectDialog.vue';
import ShareDialog from '@/components/saveData/ShareDialog.vue';
import BackupRestoreDialog from '@/components/saveData/BackupRestoreDialog.vue';
import BackupPromptDialog from '@/components/saveData/BackupPromptDialog.vue';
import SiteSettingDialog from '@/components/common/SiteSettingDialog.vue';
import ReleaseNoteDialog from '@/components/common/ReleaseNoteDialog.vue';
import TabSyncNotice from '@/components/common/TabSyncNotice.vue';
import AppFooter from '@/components/common/AppFooter.vue';
import AreaOverwriteConfirmDialog from '@/components/database/AreaOverwriteConfirmDialog.vue';
import ShipImportDiff from '@/components/database/ShipImportDiff.vue';
import SaveData from '@/classes/saveData/saveData';
import DeckShare from '@/classes/saveData/deckShare';
import SiteSetting, { SiteTheme } from '@/classes/siteSetting';
import FirebaseManager from '@/classes/firebaseManager';
import ShipStock from './classes/fleet/shipStock';
import ItemStock from './classes/item/itemStock';
import CalcManager from './classes/calcManager';
import ShipStockDiff from './classes/fleet/shipStockDiff';
import {
  applyManualBackupMetaToItems,
  applyManualBackupMetaToShips,
  BackupManualMeta,
  buildBackupPayload,
  compressBackupPayload,
  createDefaultBackupFileName,
  hasAnyBackupSaveData,
  resolveBackupFileName,
  shouldShowAutoBackupPrompt,
} from './classes/saveData/backupHelper';
import {
  mergeImportedCalcManager,
  ParsedUrlFragments,
  ParsedUrlParams,
  parseUrlFragments,
  parseUrlParams,
  shouldConfirmAreaOverwrite,
} from './classes/saveData/externalImportHelper';

export default Vue.extend({
  name: 'App',
  components: {
    SaveDataView,
    SaveDataTab,
    SaveDataRenameDialog,
    FleetSelectDialog,
    ShareDialog,
    ShipImportDiff,
    SiteSettingDialog,
    BackupRestoreDialog,
    BackupPromptDialog,
    SaveDataMobileTab,
    ReleaseNoteDialog,
    TabSyncNotice,
    AppFooter,
    AreaOverwriteConfirmDialog,
  },
  data: () => ({
    saveData: new SaveData(),
    mainSaveData: new SaveData() as SaveData | undefined,
    drawer: false,
    configDialog: false,
    loading: true,
    somethingText: '',
    textareaHasError: false,
    readState: false as boolean | string,
    readInform: false,
    readInformText: '',
    readResultColor: 'success',
    setting: new SiteSetting(),
    shareDialog: false,
    urlParameters: {} as ParsedUrlParams,
    deckShareCode: '',
    deckShareNotice: false,
    deckShareLoading: false,
    urlFragments: {} as ParsedUrlFragments,
    unsubscribe: undefined as unknown,
    readOnlyMode: false,
    enabledFixDrawer: false,
    backupPromptDialog: false,
    backupPromptChecked: false,
    disabledIndexedDB: false,
    areaOverwriteConfirmDialog: false,
    shipStockDiffDialog: false,
    isMobile: true,
    mobileTabDialog: false,
  }),
  computed: {
    getCompletedAll() {
      return this.$store.getters.getCompletedAll;
    },
    isTempStockMode(): boolean {
      // 一時所持情報データがあるなら
      return this.$store.getters.getExistsTempStock;
    },
    getTextareaColor() {
      return this.somethingText && this.textareaHasError ? 'red darken-4' : 'primary';
    },
    enabledUndo(): boolean {
      const data = this.mainSaveData;
      return data ? data.tempIndex > 0 : false;
    },
    enabledRedo(): boolean {
      const data = this.mainSaveData;
      return data ? data.tempIndex < data.tempData.length - 1 : false;
    },
    isMainSaveDataUnsaved(): boolean {
      return this.mainSaveData ? this.mainSaveData.isUnsaved : false;
    },
    isManagerPage(): boolean {
      return this.$route.path.endsWith('/manager');
    },
    isAirCalcPage(): boolean {
      return this.$route.path.endsWith('/aircalc');
    },
    isExtraPage(): boolean {
      return this.$route.path.endsWith('/extra');
    },
    showSideBtn(): boolean {
      return this.isAirCalcPage && this.setting.visibleAirCalcMenuButton && !this.isMobile;
    },
    drawerFixed(): boolean {
      return this.enabledFixDrawer && this.setting.fixedDrawer;
    },
    routerViewClass(): string {
      if (this.isMobile) {
        return 'px-2 pt-6';
      }

      if (this.setting.visibleAirCalcMenuButton && this.isAirCalcPage) return 'pl-4 pr-12';
      return 'px-4';
    },
    isJapanese(): boolean {
      return this.setting.locale === 'ja';
    },
    getShipStockDiff(): ShipStockDiff {
      return this.$store.getters.getShipStockDiff;
    },
    tabCount(): number {
      if (!this.isMobile) {
        return 0;
      }
      return this.saveData.fetchActiveData().length;
    },
  },
  watch: {
    getCompletedAll(value) {
      if (value) {
        this.loadURLInformation();
        if (!this.backupPromptChecked) {
          this.backupPromptChecked = true;
          this.$nextTick(() => {
            this.checkAutoBackupPrompt();
            this.checkReleaseNotes();
          });
        }
      }

      if (!this.urlParameters || (!this.urlParameters.stockid && !this.urlParameters.d)) {
        this.loading = !value;
      }
      this.disabledIndexedDB = this.$store.state.disabledDatabase;
    },
    isTempStockMode(value) {
      this.readOnlyMode = !!value;
    },
    getShipStockDiff(value: ShipStockDiff) {
      if (value.diffs.length || value.newcomers.length || value.expulsionShips.length) {
        this.updateIsMobile();
        this.shipStockDiffDialog = true;
      }
    },
  },
  created() {
    this.setting = this.$store.state.siteSetting as SiteSetting;
    this.saveData = this.$store.state.saveData as SaveData;
    // セーブデータの更新を購読
    this.unsubscribe = this.$store.subscribe((mutation, state) => {
      if (mutation.type === 'updateSaveData') {
        // 計算処理更新の購読 常に最新の状態を保つ
        this.saveData = state.saveData as SaveData;
      } else if (mutation.type === 'setMainSaveData') {
        // メインデータの更新を購読 常に最新の状態を保つ
        this.mainSaveData = state.mainSaveData as SaveData | undefined;
      } else if (mutation.type === 'updateSetting') {
        // 設定情報の更新を購読 常に最新の状態を保つ
        this.setting = state.siteSetting as SiteSetting;
        if (this.setting.themeDetail) {
          this.changeSiteTheme(this.setting.themeDetail);
        } else {
          // 基本のテーマ2種
          this.changeSiteTheme('dark');
        }

        if (this.setting.locale) {
          this.changeLocale(this.setting.locale);
        }

        if (!this.setting.fixedDrawer) {
          this.drawer = false;
        }
        this.onResize();
      }
    });

    // URLパラメータ or fragments取得 & 一時退避 => マスタ読み込み完了後に処理
    const { search, hash } = document.location;
    if (search || hash) {
      this.getUrlParams(search);
      this.setUrlFragments(hash);
      if (!this.loading) {
        this.loadURLInformation();
      }
    }
  },
  mounted() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    w.loadShipData = this.setShipStock;
    w.loadItemData = this.setItemStock;
    w.loadDeckBuilder = this.loadAndOpenFromDeckBuilder;
    // const stock = Convert.restoreTest('');
    // console.log(ShipStock.createFleetAnalyticsCode(stock));
    // const itemStock = Convert.restoreItemTest('');
    // console.log(ItemStock.createFleetAnalyticsCode(itemStock));

    document.addEventListener('keyup', this.keyupHandler);
    document.addEventListener('keydown', this.keydownHandler);
    this.$nextTick(() => {
      this.updateIsMobile();
    });
  },
  methods: {
    updateIsMobile() {
      this.isMobile = window.innerWidth < 600;
    },
    pushPage(path: string) {
      if (this.mobileTabDialog) {
        this.mobileTabDialog = false;
      }
      if (this.$route.path !== path) this.$router.push({ path });
    },
    showSiteSetting() {
      this.updateIsMobile();
      this.configDialog = true;
    },
    openBackupPrompt() {
      this.backupPromptDialog = true;
    },
    hasBackupPromptTargetData(): boolean {
      const hasSaveData = hasAnyBackupSaveData(this.saveData);
      const hasShipStock = (this.$store.state.shipStock as ShipStock[]).length > 0;
      const hasItemStock = (this.$store.state.itemStock as ItemStock[]).length > 0;
      const hasOutputHistories = this.$store.state.outputHistories.length > 0;
      return hasSaveData || hasShipStock || hasItemStock || hasOutputHistories;
    },
    checkAutoBackupPrompt() {
      if (this.backupPromptDialog) {
        return;
      }
      const shouldShow = shouldShowAutoBackupPrompt({
        hasTargetData: this.hasBackupPromptTargetData(),
        firstVisitedAt: this.setting.firstVisitedAt,
        lastBackupCreatedAt: this.setting.lastBackupCreatedAt,
        lastBackupPromptAt: this.setting.lastBackupPromptAt,
      });
      if (shouldShow) {
        this.openBackupPrompt();
      }
    },
    async checkReleaseNotes() {
      const dialog = this.$refs.releaseNoteDialog as InstanceType<typeof ReleaseNoteDialog> | undefined;
      if (dialog) {
        await dialog.checkAndOpen(this.setting.firstVisitedAt ?? 0, () => this.backupPromptDialog);
      }
    },
    async loadURLInformation() {
      // 展開待ち中のデータがあれば読み込んで消す
      if (Object.keys(this.urlParameters).length) {
        if (this.urlParameters.data) {
          // 編成データ解析
          this.openURLSaveData(SaveData.decodeURLSaveData(this.urlParameters.data));
        } else if (this.urlParameters.d) {
          // 共有URL 取得に失敗したら再試行できるよう、コードは残しておく
          this.deckShareCode = this.urlParameters.d;
          await this.loadDeckShare();
        } else if (this.urlParameters.predeck && this.loadAndOpenFromDeckBuilder(this.urlParameters.predeck)) {
          // デッキビルダー解析
          this.inform('編成の読み込みが完了しました。');
        } else if (this.urlParameters.stockid) {
          this.$store.dispatch('updateReadStockId', this.urlParameters.stockid);

          // 所持情報データ解析
          const stockData = await FirebaseManager.getAndRestoreStockData(this.urlParameters.stockid);

          // 一時所持情報にセットして管理ページを展開
          let available = false;
          if (stockData.shipStocks.length) {
            this.$store.dispatch('updateTempShipStock', stockData.shipStocks);
            available = true;
          }
          if (stockData.itemStocks.length) {
            this.$store.dispatch('updateTempItemStock', stockData.itemStocks);
            available = true;
          }
          if (available && stockData.date) {
            this.$store.dispatch('updateTempDate', stockData.date);
          }

          if (available) {
            if (!this.$route.path.endsWith('/manager')) {
              // ページ遷移
              this.$router.push('manager');
            }
          } else {
            this.inform('所持情報の読み取りに失敗しました。', true);
          }

          this.loading = false;
        }
        // 処理完了後除去
        this.urlParameters = {};
      } else if (Object.keys(this.urlFragments).length) {
        const informText: string[] = [];
        if (this.urlFragments.ships && this.urlFragments.ships.length) {
          const data = this.urlFragments.ships;
          // 艦隊反映
          this.setting.isStockOnlyForShipList = true;
          this.$store.dispatch('updateSetting', this.setting);

          const shipStock = this.$store.state.shipStock as ShipStock[];
          if (shouldConfirmAreaOverwrite(shipStock, data)) {
            // 札が置き換わりそうじゃ。
            this.openAreaOverwriteDialog(data);
          } else {
            informText.push('在籍艦娘の更新');
            this.$store.dispatch('updateShipStock', data);
          }
        }
        if (this.urlFragments.items && this.urlFragments.items.length) {
          // 装備反映
          informText.push('所持装備の更新');
          this.setting.isStockOnlyForItemList = true;
          this.$store.dispatch('updateSetting', this.setting);
          this.$store.dispatch('updateItemStock', this.urlFragments.items);
        }
        if (this.urlFragments.predeck && this.loadAndOpenFromDeckBuilder(this.urlFragments.predeck)) {
          informText.push('編成の読み込み');
        } else if (this.urlFragments.saveData) {
          const urlData = SaveData.decodeURLSaveData(this.urlFragments.saveData);
          urlData.isMain = true;
          urlData.isActive = true;
          this.saveData.childItems.push(urlData);
          this.$store.dispatch('setMainSaveData', urlData);
          if (!this.isAirCalcPage) {
            // ページ遷移
            this.$router.push('aircalc');
          }
          informText.push('編成の読み込み');
        }
        if (informText.length) {
          this.inform('URL fragmentsよりデータを読み込みました。');
        }
        // 処理完了後除去
        this.urlFragments = {};
      }
    },
    readSomethingText() {
      if (!this.somethingText) {
        return;
      }
      this.readState = 'primary';
      // デッキビルダー形式データ読み込み試行
      if (this.loadAndConfirmDeckBuilder(this.somethingText)) {
        this.inform('デッキビルダー形式編成データを読み込みました。');
      } else if (this.setShipStock(this.somethingText)) {
        if (this.areaOverwriteConfirmDialog) {
          this.somethingText = '';
          this.readState = false;
          return;
        }
        // 在籍艦娘データ読み込み試行
        this.inform('在籍艦娘データの更新が完了しました。');
      } else if (this.setItemStock(this.somethingText)) {
        // 所持装備データ読み込み試行
        this.inform('所持装備データの更新が完了しました。');
      } else {
        // 全部失敗
        this.inform('データの読み込みに失敗しました。正しいデータではない可能性があります。', true);
      }

      // 後始末と通知
      this.somethingText = '';
      this.readState = false;
    },
    loadAndConfirmDeckBuilder(builder: string): boolean {
      const text = builder.indexOf('predeck=') >= 0 ? builder.split('predeck=')[1] : builder;
      if (this.setting.importAllDeck) {
        return this.loadAndOpenFromDeckBuilder(text);
      }
      try {
        const { items, ships, cellInfos } = this.$store.state;
        const converter = new Convert(items, ships, this.$store.getters.getEnemies, cellInfos);
        const manager = converter.loadDeckBuilder(text);
        if (!manager) {
          // 何もない編成データは無意味なので返す
          return false;
        }

        const dialog = this.$refs.fleetSelectDialog as InstanceType<typeof FleetSelectDialog> | undefined;
        if (dialog && dialog.open(manager)) {
          this.updateIsMobile();
          return true;
        }

        return this.loadAndOpenFromDeckBuilder(text);
      } catch (error) {
        return false;
      }
    },
    loadAndOpenFromDeckBuilder(builder: string): boolean {
      // デッキビルダー形式データを計算データに設定して計算ページに移譲
      try {
        const { items, ships, cellInfos } = this.$store.state;
        const converter = new Convert(items, ships, this.$store.getters.getEnemies, cellInfos);
        const manager = converter.loadDeckBuilder(builder);
        if (!manager) {
          // 何もない編成データは無意味なので返す
          return false;
        }
        this.expandCalcManager(manager);
        return true;
      } catch (error) {
        return false;
      }
    },
    handleSelectedFleet(manager: CalcManager): void {
      this.expandCalcManager(manager);
      this.inform('デッキビルダー形式編成データを読み込みました。');
    },
    expandCalcManager(manager: CalcManager): void {
      let mainData = this.saveData.getMainData();
      if (mainData) {
        const currentManager = mainData.tempData[mainData.tempIndex];
        mergeImportedCalcManager(manager, currentManager, this.setting.importFleetName);
        // 現在位置+1の位置にブッ込む
        if (mainData.tempData[mainData.tempIndex + 1]) {
          mainData.tempData[mainData.tempIndex + 1] = manager;
        } else {
          mainData.tempData.push(manager);
        }
        mainData.tempIndex += 1;
      } else {
        mergeImportedCalcManager(manager, undefined, this.setting.importFleetName);
        mainData = new SaveData();
        mainData.name = '外部データ';
        mainData.isExternal = true;
        mainData.isActive = true;
        mainData.isMain = true;
        mainData.tempData = [manager];
        mainData.tempIndex = 0;
        mainData.tempSavedIndex = 0;
        this.saveData.childItems.push(mainData);
      }
      this.$store.dispatch('setMainSaveData', mainData);
      if (!this.isAirCalcPage) {
        // ページ遷移
        this.$router.push('aircalc');
      }
    },
    setShipStock(data: string, manualMeta?: BackupManualMeta): boolean {
      // 在籍艦娘情報を更新
      try {
        const shipList = Convert.readShipStockJson(data);
        if (shipList.length === 0) {
          // 何もない在籍データは無意味なので返す
          return false;
        }
        applyManualBackupMetaToShips(shipList, manualMeta);
        // 設定書き換え
        if (!this.loading) {
          this.setting.isStockOnlyForShipList = true;
          this.$store.dispatch('updateSetting', this.setting);
        }

        const shipStock = this.$store.state.shipStock as ShipStock[];

        if (shouldConfirmAreaOverwrite(shipStock, shipList)) {
          // 札が置き換わりそうじゃ。
          this.openAreaOverwriteDialog(shipList);
          return true;
        }

        this.$store.dispatch('updateShipStock', shipList);
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    },
    openAreaOverwriteDialog(shipList: ShipStock[]) {
      const dialog = this.$refs.areaOverwriteConfirmDialog as InstanceType<typeof AreaOverwriteConfirmDialog> | undefined;
      if (dialog) {
        dialog.open(shipList);
      }
    },
    setItemStock(data: string, manualMeta?: BackupManualMeta): boolean {
      // 所持装備情報を更新
      try {
        const itemList = Convert.readItemStockJson(data);
        applyManualBackupMetaToItems(itemList, manualMeta);
        if (itemList.length === 0) {
          // 何もない所持装備データは無意味なので返す
          return false;
        }
        // 設定書き換え
        if (!this.loading) {
          this.setting.isStockOnlyForItemList = true;
          this.$store.dispatch('updateSetting', this.setting);
        }
        this.$store.dispatch('updateItemStock', itemList);
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    },
    saveCurrentData() {
      // 現在計算画面で開かれているデータを取得
      const data = this.saveData.getMainData();
      if (data) {
        try {
          if (data.isUnsaved) {
            // リネームダイアログを表示
            this.handleSaveAndRenameCurrentData();
            return;
          }
          data.saveManagerData();

          // DB更新を促す
          this.$store.dispatch('updateSaveData', this.saveData);

          this.inform('保存しました。');
        } catch (error) {
          this.inform('保存に失敗しました。', true);
        }
      }
    },
    handleSaveAndRenameCurrentData() {
      // 名前変更ダイアログを展開する
      const data = this.saveData.getMainData();
      const dialog = this.$refs.saveDataRenameDialog as InstanceType<typeof SaveDataRenameDialog> | undefined;
      if (data && dialog) {
        dialog.open(data);
      }
    },
    undoClicked() {
      // 元に戻す
      const data = this.mainSaveData;
      if (data) {
        data.tempIndex -= 1;
        this.$store.dispatch('setMainSaveData', data);
      }
    },
    redoClicked() {
      // やり直す
      const data = this.mainSaveData;
      if (data) {
        data.tempIndex += 1;
        this.$store.dispatch('setMainSaveData', data);
      }
    },
    changeSiteTheme(theme: SiteTheme) {
      const isDarkTheme = theme === 'dark' || theme === 'deep-sea';
      this.$vuetify.theme.dark = isDarkTheme;
      this.$vuetify.theme.themes.light.secondary = colors.grey.darken2;

      document.body.classList.remove('deep-sea', 'ice', 'pink', 'green');
      if (theme === 'deep-sea') {
        document.body.classList.add(theme);
      }
      if (theme === 'ice' || theme === 'pink' || theme === 'green') {
        document.body.classList.add(theme);
      }

      this.setting.themeDetail = theme;
      this.updateItemUI();
    },
    changeLocale(local: 'ja' | 'en' | 'cn') {
      this.setting.locale = local;
      this.$i18n.locale = local;
      document.getElementsByTagName('html')[0].lang = local === 'cn' ? 'zh-CN' : local;
      this.$vuetify.lang.current = local;
    },
    updateItemUI() {
      if (!this.setting.itemUI) {
        return;
      }
      // 装備UI設定値を反映
      document.body.classList.remove('item-ui-border', 'item-ui-bold', 'item-ui-radius');
      if (this.setting.itemUI.border) {
        document.body.classList.add('item-ui-border');
      }
      if (this.setting.itemUI.bold) {
        document.body.classList.add('item-ui-bold');
      }
      if (this.setting.itemUI.radius) {
        document.body.classList.add('item-ui-radius');
      }
    },
    openURLSaveData(urlData: SaveData) {
      urlData.isMain = true;
      urlData.isActive = true;
      this.saveData.childItems.push(urlData);
      this.$store.dispatch('setMainSaveData', urlData);
      if (!this.isAirCalcPage) {
        // ページ遷移
        this.$router.push('aircalc');
      }
    },
    async loadDeckShare() {
      this.deckShareLoading = true;
      const result = await DeckShare.fetch(this.deckShareCode);
      if (result.ok) {
        const urlData = SaveData.decodeURLSaveData(result.data.manager);
        if (result.data.name) {
          urlData.name = result.data.name;
        }
        urlData.remarks = result.data.remarks;
        this.openURLSaveData(urlData);
        this.deckShareCode = '';
        this.deckShareNotice = false;
      } else if (result.status === 404) {
        this.deckShareCode = '';
        this.deckShareNotice = false;
        this.inform('共有データが見つかりません。', true);
      } else {
        this.deckShareNotice = true;
      }
      this.deckShareLoading = false;
      this.loading = false;
    },
    dismissDeckShareNotice() {
      this.deckShareNotice = false;
      this.deckShareCode = '';
    },
    async clickedShare() {
      await (this.shareDialog = true);
      const shareDialog = this.$refs.shareDialog as InstanceType<typeof ShareDialog>;
      shareDialog.createdURL = '';
      shareDialog.includeRemarks = true;
    },
    getUrlParams(value: string) {
      this.urlParameters = {};
      if (!value) return;
      this.urlParameters = Object.freeze(parseUrlParams(value));
      window.history.replaceState(null, '', `${document.location.pathname}#/`);
    },
    setUrlFragments(value: string) {
      // URLフラグメントより編成、装備、艦隊状況を読み込む
      const { hasImport, fragments } = parseUrlFragments(value);
      this.urlFragments = fragments;
      if (hasImport) {
        this.$router.push({ path: '/' });
      }
    },
    inform(text: string, isError = false) {
      this.readInformText = text;
      this.readInform = true;
      this.readResultColor = isError ? 'error' : 'success';
    },
    async resetTempData() {
      this.$store.dispatch('updateReadStockId', '');
      this.$store.dispatch('updateTempShipStock', []);
      this.$store.dispatch('updateTempItemStock', []);
      this.$store.dispatch('updateTempDate', '');
      this.inform('閲覧モードを終了しました。');
    },
    toggleMenuButton() {
      this.setting.visibleAirCalcMenuButton = !this.setting.visibleAirCalcMenuButton;
      this.$store.dispatch('updateSetting', this.setting);
    },
    clickCommentButton() {
      const form = this.$refs.saveDataTab as InstanceType<typeof SaveDataTab>;
      const mainData = this.saveData.getMainData();
      if (form && mainData) {
        form.showNameEditDialog(mainData);
      }
    },
    onResize() {
      this.updateIsMobile();
      if (this.enabledFixDrawer && window.innerWidth < 1480) {
        this.enabledFixDrawer = false;
      } else if (!this.enabledFixDrawer && window.innerWidth >= 1480) {
        this.enabledFixDrawer = true;
      }
    },
    downloadBackupFile(fileName?: string) {
      const now = Date.now();
      const backUpData = buildBackupPayload({
        savedata: this.saveData.getMinifyData(),
        shipStock: this.$store.state.shipStock as ShipStock[],
        itemStock: this.$store.state.itemStock as ItemStock[],
        outputHistories: this.$store.state.outputHistories,
        quests: this.$store.state.quests,
      });
      const minify = compressBackupPayload(backUpData);
      const blob = new Blob([minify], { type: 'application/octet-stream' });
      const resolvedName = typeof fileName === 'string' ? resolveBackupFileName(fileName) : createDefaultBackupFileName();
      saveAs(blob, resolvedName);
      this.setting.lastBackupCreatedAt = now;
      this.setting.lastBackupPromptAt = now;
      this.$store.dispatch('updateSetting', this.setting);
    },
    handleBackupFileSelect(file: File | undefined) {
      const dialog = this.$refs.backupRestoreDialog as InstanceType<typeof BackupRestoreDialog> | undefined;
      if (dialog) {
        dialog.openFile(file);
      }
    },
    clearBackupFileInput() {
      const dialog = this.$refs.siteSettingDialog as InstanceType<typeof SiteSettingDialog> | undefined;
      if (dialog) {
        dialog.clearBackupFile();
      }
    },
    keyupHandler(event: KeyboardEvent) {
      if (this.isAirCalcPage) {
        if (event.ctrlKey && event.code === 'KeyZ' && this.enabledUndo) {
          this.undoClicked();
        } else if (event.ctrlKey && event.code === 'KeyY' && this.enabledRedo) {
          this.redoClicked();
        }
      }
    },
    keydownHandler(event: KeyboardEvent) {
      if (this.isAirCalcPage && event.ctrlKey && event.code === 'KeyS') {
        this.saveCurrentData();
        event.preventDefault();
      }
    },
  },
  beforeDestroy() {
    if (this.unsubscribe) {
      (this.unsubscribe as () => void)();
    }
  },
  destroyed() {
    document.removeEventListener('keyup', this.keyupHandler);
    document.removeEventListener('keydown', this.keydownHandler);
  },
  errorCaptured(error) {
    const message = error.toString();
    console.error(message);
    // window.location.reload();
    return false;
  },
});
</script>

<style scoped>
.router-enter {
  /** 表示されようとした最初の状態 */
  transform: translate(-5px, 0);
  opacity: 0;
}
.router-enter-active {
  transition: all 0.1s;
}
.router-enter-to {
  /* 完全に表示された状態 */
  opacity: 1;
}
.router-leave {
  /* 消え始め状態 */
  opacity: 1;
}
.router-leave-active {
  transition: all 0.1s;
}
.router-leave-to {
  /* 消え終わる直前状態  */
  transform: translate(5px, 0);
  opacity: 0;
}

.header-btn {
  font-size: 0.8em;
  padding-right: 0.2rem !important;
  padding-left: 0.2rem !important;
}
.arrow-btn {
  padding: 0 0 !important;
  min-width: 36px !important;
}

.info-container {
  max-width: 1200px;
  margin: 0 auto;
}

.event-banner {
  position: relative;
  max-width: 760px;
  aspect-ratio: 760/100;
  margin: 0 auto;
}
.event-banner .banner-on,
.event-banner .banner-normal {
  position: absolute;
}
.event-banner .banner-on {
  transition: 0.2s;
  opacity: 0;
}
.event-banner .banner-on:hover {
  opacity: 1;
}
</style>

<style src="./css/common.css" />
