<template>
  <v-dialog :value="value" width="1040" @input="onDialogInput" :fullscreen="isMobile">
    <v-card class="site-setting-card">
      <div class="site-setting-dialog-header">
        <v-icon small class="mr-2">mdi-cog</v-icon>
        <div class="body-1">{{ $t("Common.サイト設定") }}</div>
        <v-btn class="ml-auto" icon small @click="closeConfig">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </div>
      <v-divider />
      <div class="site-setting-scroll">
        <div class="site-setting-columns">
          <div class="site-setting-col">
            <section class="setting-section">
              <div class="setting-section-title">
                <v-icon small color="primary" class="mr-2">mdi-palette-outline</v-icon>
                <span>{{ $t("Setting.表示・外観") }}</span>
              </div>
              <div class="setting-section-body">
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.言語") }}</div>
                  <div class="setting-segmented" role="group">
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isJapanese }"
                      :aria-pressed="isJapanese"
                      @click="changeLocale('ja')"
                    >
                      日本語
                    </button>
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isEnglish }"
                      :aria-pressed="isEnglish"
                      @click="changeLocale('en')"
                    >
                      English
                    </button>
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isChinese }"
                      :aria-pressed="isChinese"
                      @click="changeLocale('cn')"
                    >
                      中文
                    </button>
                  </div>
                  <v-checkbox
                    v-model="setting.nameIsNotTranslate"
                    hide-details
                    dense
                    :disabled="isJapanese"
                    :label="$t('Setting.艦娘や装備名は翻訳しない')"
                  />
                </div>
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.サイトカラーテーマ") }}</div>
                  <div class="setting-segmented" role="group">
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isLight }"
                      :aria-pressed="isLight"
                      @click="changeSiteTheme('light')"
                    >
                      <span class="theme-swatch swatch-light" />{{ $t("Setting.通常") }}
                    </button>
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isIce }"
                      :aria-pressed="isIce"
                      @click="changeSiteTheme('ice')"
                    >
                      <span class="theme-swatch swatch-ice" />{{ $t("Setting.空色") }}
                    </button>
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isPink }"
                      :aria-pressed="isPink"
                      @click="changeSiteTheme('pink')"
                    >
                      <span class="theme-swatch swatch-pink" />{{ $t("Setting.桜色") }}
                    </button>
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isGreen }"
                      :aria-pressed="isGreen"
                      @click="changeSiteTheme('green')"
                    >
                      <span class="theme-swatch swatch-green" />{{ $t("Setting.翠色") }}
                    </button>
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isDark }"
                      :aria-pressed="isDark"
                      @click="changeSiteTheme('dark')"
                    >
                      <span class="theme-swatch swatch-dark" />{{ $t("Setting.暗色") }}
                    </button>
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: isDeepSea }"
                      :aria-pressed="isDeepSea"
                      @click="changeSiteTheme('deep-sea')"
                    >
                      <span class="theme-swatch swatch-deep-sea" />{{ $t("Setting.深海") }}
                    </button>
                  </div>
                </div>
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.装備表示UI調整") }}</div>
                  <div class="d-flex flex-wrap align-center" style="gap: 8px">
                    <div class="setting-segmented" role="group">
                      <button
                        type="button"
                        v-ripple
                        class="setting-segment-btn"
                        :class="{ active: hasItemUIBorder }"
                        :aria-pressed="hasItemUIBorder"
                        @click="toggleItemUIHasBorder()"
                      >
                        {{ $t("Setting.枠線") }}
                      </button>
                      <button
                        type="button"
                        v-ripple
                        class="setting-segment-btn"
                        :class="{ active: hasItemUIBorder && isItemUIBold }"
                        :aria-pressed="hasItemUIBorder && isItemUIBold"
                        :disabled="!hasItemUIBorder"
                        @click="toggleItemUIIsBold()"
                      >
                        {{ $t("Setting.太枠") }}
                      </button>
                      <button
                        type="button"
                        v-ripple
                        class="setting-segment-btn"
                        :class="{ active: hasItemUIBorder && isItemUIRadius }"
                        :aria-pressed="hasItemUIBorder && isItemUIRadius"
                        :disabled="!hasItemUIBorder"
                        @click="toggleItemUIIsRadius()"
                      >
                        {{ $t("Setting.角丸") }}
                      </button>
                    </div>
                    <div class="setting-item-preview">
                      <v-divider v-if="!hasItemUIBorder" />
                      <div class="item-input my-0 type-6 d-flex align-center">
                        <div class="body-2 ml-2">24</div>
                        <div class="mx-1">
                          <v-img :src="`./img/type/icon6.png`" height="30" width="30" />
                        </div>
                        <div class="body-2 flex-grow-1 text-truncate">{{ needTrans ? $t("Setting.sample") : "さんぷる" }}</div>
                        <div class="item-remodel">
                          <v-icon small color="teal accent-4">mdi-star</v-icon>
                          <span class="teal--text text--accent-4">10</span>
                        </div>
                        <div class="ml-1">
                          <v-tooltip top color="black" :disabled="!setting.showDeathRateIndicator">
                            <template v-slot:activator="{ on, attrs }">
                              <v-hover v-slot="{ hover }">
                                <v-btn icon x-small v-bind="attrs" v-on="on">
                                  <v-icon small v-if="hover">mdi-close</v-icon>
                                  <template v-else-if="setting.showDeathRateIndicator">
                                    <v-icon x-small v-if="setting.isGraphicModeDeathRateIndicator" color="orange">mdi-triangle</v-icon>
                                    <v-icon small v-else color="orange">mdi-record</v-icon>
                                  </template>
                                </v-btn>
                              </v-hover>
                            </template>
                            <span>{{ $t("Result.全滅率") }} xx %</span>
                          </v-tooltip>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="setting-checkbox-row">
                    <v-checkbox v-model="setting.showDeathRateIndicator" dense hide-details :label="$t('Setting.全滅率インジケーター表示')" />
                    <v-checkbox
                      v-if="setting.showDeathRateIndicator"
                      v-model="setting.isGraphicModeDeathRateIndicator"
                      dense
                      hide-details
                      :label="$t('Setting.図形で区別')"
                    />
                  </div>
                </div>
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.マウスホバー時の詳細情報表示") }}</div>
                  <div class="setting-hover-row">
                    <div class="setting-checkbox-row">
                      <v-checkbox v-model="setting.disabledItemTooltip" dense hide-details :label="$t('Setting.無効(装備)')" />
                      <v-checkbox v-model="setting.disabledShipTooltip" dense hide-details :label="$t('Setting.無効(艦娘)')" />
                    </div>
                    <v-text-field
                      class="setting-delay-field"
                      type="number"
                      outlined
                      dense
                      hide-details="auto"
                      :label="$t('Setting.表示までのディレイ')"
                      max="10000"
                      min="100"
                      suffix="ms"
                      v-model.number="setting.popUpCount"
                      :rules="[rules.popUpRange]"
                      :disabled="setting.disabledItemTooltip && setting.disabledShipTooltip"
                    />
                  </div>
                </div>
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.画像保存形式") }}</div>
                  <div class="setting-segmented" role="group">
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: setting.imageType === 'png' }"
                      :aria-pressed="setting.imageType === 'png'"
                      @click="setting.imageType = 'png'"
                    >
                      PNG
                    </button>
                    <button
                      type="button"
                      v-ripple
                      class="setting-segment-btn"
                      :class="{ active: setting.imageType === 'jpg' }"
                      :aria-pressed="setting.imageType === 'jpg'"
                      @click="setting.imageType = 'jpg'"
                    >
                      JPG
                    </button>
                  </div>
                </div>
              </div>
            </section>
            <section class="setting-section">
              <div class="setting-section-title">
                <v-icon small color="primary" class="mr-2">mdi-tune</v-icon>
                <span>{{ $t("Setting.操作・読込") }}</span>
              </div>
              <div class="setting-section-body">
                <div class="setting-toggle-list">
                  <div class="setting-group">
                    <div class="setting-label">{{ $t("Setting.未保存の編成タブを閉じる際の挙動") }}</div>
                    <v-checkbox v-model="setting.confirmCloseTab" hide-details dense :label="$t('Setting.確認ダイアログを表示する')" />
                  </div>
                  <div class="setting-group">
                    <div class="setting-label">{{ $t("Setting.編成データのオートセーブ") }}</div>
                    <v-checkbox v-model="setting.enabledAutoSave" hide-details dense :label="$t('Setting.オートセーブを有効にする')" />
                  </div>
                  <div class="setting-group">
                    <div class="setting-label">{{ $t("Setting.装備変更時の比較画面の表示") }}</div>
                    <v-checkbox v-model="setting.showItemCompareDialog" hide-details dense :label="$t('ItemList.装備選択時は常に表示する')" />
                  </div>
                  <div class="setting-group">
                    <div class="setting-label">{{ $t("Setting.艦娘配置時の自動搭載") }}</div>
                    <v-checkbox v-model="setting.autoEquipOnPlace" hide-details dense :label="$t('Fleet.配置時に自動で開く')" />
                  </div>
                </div>
                <v-divider />
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.デッキビルダー形式データ読込設定") }}</div>
                  <div class="setting-checkbox-stack">
                    <v-checkbox v-model="setting.importAllDeck" dense hide-details :label="$t('Setting.常に全艦隊データを読み込む')" />
                    <v-checkbox v-model="setting.importFleetName" dense hide-details :label="$t('Setting.艦隊名も取り込む')" />
                  </div>
                </div>
              </div>
            </section>
          </div>
          <div class="site-setting-col">
            <section class="setting-section">
              <div class="setting-section-title">
                <v-icon small color="primary" class="mr-2">mdi-calculator-variant-outline</v-icon>
                <span>{{ $t("Setting.計算・熟練度") }}</span>
              </div>
              <div class="setting-section-body">
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.装備選択時のデフォルト熟練度") }}</div>
                  <div class="initial-level-items">
                    <setting-initial-level v-for="(item, i) in setting.planeInitialLevels" :key="i" :index="i" :setting="setting" />
                    <setting-initial-level :index="-1" :setting="setting" />
                  </div>
                </div>
                <v-divider />
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.制空計算時のシミュレーション回数") }}</div>
                  <v-alert class="mb-2 caption" border="left" outlined type="warning" dense>
                    <div>{{ $t("Setting.数値が大きいほど計算の精度が上がりますが、") }}</div>
                    <div>{{ $t("Setting.計算時のパフォーマンスが低下します。") }}</div>
                  </v-alert>
                  <v-text-field
                    class="setting-number-field text-right"
                    type="number"
                    outlined
                    dense
                    hide-details="auto"
                    max="100000"
                    min="100"
                    :suffix="$t('Setting.回')"
                    v-model.number="setting.simulationCount"
                    :rules="[rules.simulationCountRange]"
                  />
                </div>
              </div>
            </section>
            <section class="setting-section">
              <div class="setting-section-title">
                <v-icon small color="primary" class="mr-2">mdi-database-outline</v-icon>
                <span>{{ $t("Setting.データ管理") }}</span>
              </div>
              <div class="setting-section-body">
                <div class="setting-group">
                  <div class="setting-label">{{ $t("Setting.編成データのバックアップ") }}</div>
                  <div class="setting-backup-row">
                    <v-text-field
                      v-model="backupFileName"
                      class="setting-backup-name"
                      dense
                      outlined
                      hide-details
                      maxlength="120"
                      :label="$t('Setting.バックアップファイル名')"
                      @focus="textFieldFocused"
                      @keypress.enter="downloadBackup"
                    />
                    <v-btn color="primary" @click="downloadBackup">{{ $t("Common.作成") }}</v-btn>
                  </div>
                  <div class="caption text--secondary">{{ $t("Setting.保存した編成データのバックアップファイルを作成します") }}</div>
                </div>
                <v-divider />
                <div class="setting-group">
                  <v-file-input
                    v-model="fileValue"
                    dense
                    outlined
                    hide-details
                    prepend-icon=""
                    prepend-inner-icon="mdi-folder-open-outline"
                    :label="$t('Setting.復元するバックアップファイルを選択')"
                    @change="handleFileSelect"
                  />
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import Vue, { PropType } from 'vue';
import SettingInitialLevel from '@/components/item/SettingInitialLevel.vue';
import SiteSetting, { SiteTheme } from '@/classes/siteSetting';
import { createDefaultBackupFileName } from '@/classes/saveData/backupHelper';

export default Vue.extend({
  name: 'SiteSettingDialog',
  components: {
    SettingInitialLevel,
  },
  props: {
    value: {
      type: Boolean,
      required: true,
    },
    setting: {
      type: Object as PropType<SiteSetting>,
      required: true,
    },
    isMobile: {
      type: Boolean,
      required: true,
    },
  },
  data: () => ({
    backupFileName: '',
    fileValue: undefined as File | undefined,
    rules: {
      simulationCountRange: (value: number) => !(value < 100 || value > 100000) || '100 ～ 100000で指定してください。',
      popUpRange: (value: number) => !(value < 10 || value > 10000) || '10 ～ 10000で指定してください。',
    },
  }),
  computed: {
    isJapanese(): boolean {
      return this.setting.locale === 'ja';
    },
    isEnglish(): boolean {
      return this.setting.locale === 'en';
    },
    isChinese(): boolean {
      return this.setting.locale === 'cn';
    },
    needTrans(): boolean {
      return !this.isJapanese && !this.setting.nameIsNotTranslate;
    },
    isLight(): boolean {
      return this.setting.themeDetail === 'light';
    },
    isIce(): boolean {
      return this.setting.themeDetail === 'ice';
    },
    isPink(): boolean {
      return this.setting.themeDetail === 'pink';
    },
    isGreen(): boolean {
      return this.setting.themeDetail === 'green';
    },
    isDark(): boolean {
      return this.setting.themeDetail === 'dark';
    },
    isDeepSea(): boolean {
      return this.setting.themeDetail === 'deep-sea';
    },
    hasItemUIBorder(): boolean {
      return this.setting.itemUI.border;
    },
    isItemUIBold(): boolean {
      return this.setting.itemUI.bold;
    },
    isItemUIRadius(): boolean {
      return this.setting.itemUI.radius;
    },
  },
  watch: {
    value(val: boolean) {
      if (val) {
        this.backupFileName = createDefaultBackupFileName();
      }
    },
  },
  methods: {
    changeLocale(locale: 'ja' | 'en' | 'cn') {
      this.$emit('change-locale', locale);
    },
    changeSiteTheme(theme: SiteTheme) {
      this.$emit('change-theme', theme);
    },
    toggleItemUIHasBorder() {
      this.setting.itemUI.border = !this.setting.itemUI.border;
      this.$emit('update-item-ui');
    },
    toggleItemUIIsBold() {
      this.setting.itemUI.bold = !this.setting.itemUI.bold;
      this.$emit('update-item-ui');
    },
    toggleItemUIIsRadius() {
      this.setting.itemUI.radius = !this.setting.itemUI.radius;
      this.$emit('update-item-ui');
    },
    closeConfig() {
      this.onDialogInput(false);
    },
    onDialogInput(val: boolean) {
      this.$emit('input', val);
      if (!val) {
        // 設定ダイアログを閉じると同時に保存
        // へんなのチェック
        if (this.setting.simulationCount > 100000) {
          this.setting.simulationCount = 100000;
        } else if (this.setting.simulationCount < 100) {
          this.setting.simulationCount = 100;
        }

        if (this.setting.popUpCount > 10000) {
          this.setting.popUpCount = 10000;
        } else if (this.setting.popUpCount < 10) {
          this.setting.popUpCount = 10;
        }

        this.$store.dispatch('updateSetting', this.setting);
      }
    },
    textFieldFocused(focusEvent: FocusEvent) {
      if (focusEvent) (focusEvent.target as HTMLInputElement).select();
    },
    downloadBackup() {
      this.$emit('download-backup', this.backupFileName);
    },
    handleFileSelect(file: File | undefined) {
      this.$emit('select-backup-file', file);
    },
    clearBackupFile() {
      this.fileValue = undefined;
    },
  },
});
</script>

<style scoped>
.initial-level-items {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 2px 6px;
}
.initial-level-items > :last-child {
  grid-column: 1 / -1;
  margin-top: 4px;
}

.site-setting-card {
  display: flex;
  flex-direction: column;
  height: 100vh;
}
.site-setting-dialog-header {
  display: flex;
  align-items: center;
  padding: 10px 12px 10px 16px;
  flex-shrink: 0;
}
.site-setting-scroll {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 12px;
}
.site-setting-columns {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.site-setting-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.setting-section {
  border: 1px solid rgba(128, 128, 128, 0.28);
  border-radius: 8px;
  background-color: rgba(128, 128, 128, 0.04);
  overflow: hidden;
}
.site-setting-card.theme--dark .setting-section {
  background-color: rgba(255, 255, 255, 0.03);
  border-color: rgba(255, 255, 255, 0.14);
}
.setting-section-title {
  display: flex;
  align-items: center;
  padding: 8px 14px;
  font-size: 0.875rem;
  background-color: rgba(128, 128, 128, 0.08);
  border-bottom: 1px solid rgba(128, 128, 128, 0.2);
}
.site-setting-card.theme--dark .setting-section-title {
  background-color: rgba(255, 255, 255, 0.05);
  border-bottom-color: rgba(255, 255, 255, 0.12);
}
.setting-section-body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.setting-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.setting-label {
  font-size: 0.8rem;
  opacity: 0.78;
  line-height: 1.3;
}
.setting-toggle-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.setting-segmented {
  display: inline-flex;
  flex-wrap: wrap;
  align-self: flex-start;
  gap: 2px;
  padding: 3px;
  border-radius: 8px;
  background-color: rgba(128, 128, 128, 0.12);
  border: 1px solid rgba(128, 128, 128, 0.22);
}
.site-setting-card.theme--dark .setting-segmented {
  background-color: rgba(0, 0, 0, 0.28);
  border-color: rgba(255, 255, 255, 0.12);
}
.setting-segment-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 4px 12px;
  min-height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-size: 0.8125rem;
  font-weight: 400;
  line-height: 1.3;
  opacity: 0.72;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}
.setting-segment-btn:hover:not(:disabled):not(.active) {
  opacity: 1;
  background-color: rgba(128, 128, 128, 0.14);
}
.setting-segment-btn.active {
  background-color: #ffffff;
  color: #1976d2;
  opacity: 1;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
}
.site-setting-card.theme--dark .setting-segment-btn.active {
  background-color: rgba(33, 150, 243, 0.24);
  color: #90caf9;
  box-shadow: inset 0 0 0 1px rgba(66, 165, 245, 0.55);
}
.setting-segment-btn:focus-visible {
  outline: 2px solid rgba(33, 150, 243, 0.65);
  outline-offset: -1px;
}
.setting-segment-btn:disabled {
  opacity: 0.32;
  cursor: not-allowed;
}
.theme-swatch {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1px solid rgba(128, 128, 128, 0.45);
  flex-shrink: 0;
}
.swatch-light {
  background-color: #f0ebe6;
}
.swatch-ice {
  background-color: #90d4ff;
}
.swatch-pink {
  background-color: #ffadad;
}
.swatch-green {
  background-color: #9be8a8;
}
.swatch-dark {
  background-color: #2c2c34;
}
.swatch-deep-sea {
  background-color: #1e3c72;
}
.setting-checkbox-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
}
.setting-checkbox-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.setting-hover-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}
.setting-delay-field {
  flex: 1 1 150px;
  max-width: 200px;
}
.setting-item-preview {
  flex: 1 1 210px;
  min-width: 210px;
}
.setting-number-field {
  max-width: 220px;
}
.setting-backup-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.setting-backup-name {
  flex: 1 1 200px;
}
.setting-section ::v-deep .v-input--checkbox {
  margin-top: 0;
  padding-top: 0;
}
@media (min-width: 600px) {
  .site-setting-card {
    height: auto;
    max-height: 90vh;
  }
  .site-setting-scroll {
    padding: 16px;
  }
}
@media (min-width: 900px) {
  .site-setting-columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .site-setting-col {
    gap: 16px;
  }
}

.item-remodel {
  width: 38px;
  transition: 0.3s ease-out;
}
.item-remodel:hover {
  filter: drop-shadow(0 0 2px #21ffda);
}
.theme--dark .item-remodel:hover {
  filter: drop-shadow(0 0 2px #68ffde);
}
.item-remodel i {
  vertical-align: middle;
}
.item-remodel span {
  font-size: 0.9em;
}
</style>
