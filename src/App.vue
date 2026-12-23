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
      <v-btn class="header-btn" :disabled="!isAirCalcPage || mainSaveData.isUnsaved" text @click.stop="handleSaveAndRenameCurrentData" v-if="!isMobile">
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
    <v-footer app class="d-flex justify-center">
      <v-fab-transition>
        <v-btn color="grey darken-3" class="side-btn" v-show="isAirCalcPage && !isMobile" fab small dark @click="toggleMenuButton()">
          <v-icon small>{{ showSideBtn ? "mdi-close" : "mdi-menu" }}</v-icon>
        </v-btn>
      </v-fab-transition>
      <v-fab-transition v-if="isAirCalcPage && isMobile">
        <v-btn color="success" class="side-btn no-sp" dark fab @click="saveCurrentData()">
          <v-icon>mdi-content-save</v-icon>
        </v-btn>
      </v-fab-transition>
      <v-fab-transition>
        <v-btn color="grey darken-2" class="side-btn" v-show="isManagerPage" fab small dark @click="scrollTop()">
          <v-icon small>mdi-chevron-up</v-icon>
        </v-btn>
      </v-fab-transition>
      <v-tooltip left color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-fab-transition>
            <v-btn color="grey darken-2" class="side-btn no-2" v-show="showSideBtn" fab small dark v-bind="attrs" v-on="on" @click="pushPage('/')">
              <v-icon small color="white">mdi-home</v-icon>
            </v-btn>
          </v-fab-transition>
        </template>
        <span>{{ $t("Home.トップ画面へ戻る") }}</span>
      </v-tooltip>
      <v-tooltip left color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-fab-transition>
            <v-btn color="blue-grey" class="side-btn no-3" v-show="showSideBtn" fab small dark v-bind="attrs" v-on="on" @click="$router.push('manager')">
              <v-icon small color="white">mdi-database-cog</v-icon>
            </v-btn>
          </v-fab-transition>
        </template>
        <span>{{ $t("Home.艦娘 / 装備管理") }}</span>
      </v-tooltip>
      <v-tooltip left color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-fab-transition>
            <v-btn
              color="teal darken-1"
              class="side-btn no-4"
              v-show="showSideBtn"
              fab
              small
              v-bind="attrs"
              v-on="on"
              :disabled="!isAirCalcPage || !enabledRedo"
              @click="redoClicked()"
            >
              <v-icon small color="white">mdi-redo-variant</v-icon>
            </v-btn>
          </v-fab-transition>
        </template>
        <span>{{ $t("Common.やり直す") }}</span>
      </v-tooltip>
      <v-tooltip left color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-fab-transition>
            <v-btn
              color="teal"
              class="side-btn no-5"
              v-show="showSideBtn"
              fab
              small
              v-bind="attrs"
              v-on="on"
              :disabled="!isAirCalcPage || !enabledUndo"
              @click="undoClicked()"
            >
              <v-icon small color="white">mdi-undo-variant</v-icon>
            </v-btn>
          </v-fab-transition>
        </template>
        <span>{{ $t("Common.元に戻す") }}</span>
      </v-tooltip>
      <v-tooltip left color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-fab-transition>
            <v-btn color="green" class="side-btn no-6" v-show="showSideBtn" dark fab small v-bind="attrs" v-on="on" @click="clickedShare()">
              <v-icon small>mdi-share-variant</v-icon>
            </v-btn>
          </v-fab-transition>
        </template>
        <span>{{ $t("Common.共有") }}</span>
      </v-tooltip>
      <v-tooltip left color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-fab-transition>
            <v-btn color="blue" class="side-btn no-7" v-show="showSideBtn" dark fab small v-bind="attrs" v-on="on" @click="clickCommentButton()">
              <v-icon small>mdi-comment-processing</v-icon>
            </v-btn>
          </v-fab-transition>
        </template>
        <span>{{ $t("Home.編成名 / 補足情報") }}</span>
      </v-tooltip>
      <v-tooltip left color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-fab-transition>
            <v-btn color="indigo lighten-1" class="side-btn no-8" v-show="showSideBtn" dark fab small v-bind="attrs" v-on="on" @click="saveCurrentData()">
              <v-icon small>mdi-content-save</v-icon>
            </v-btn>
          </v-fab-transition>
        </template>
        <span>{{ $t("Common.保存") }}</span>
      </v-tooltip>
      <div v-if="isMobile && !isManagerPage && !isExtraPage" class="operation-buttons">
        <v-btn icon :disabled="!enabledUndo" @click="undoClicked" dark>
          <v-icon>mdi-undo-variant</v-icon>
        </v-btn>
        <v-btn icon :disabled="!enabledRedo" @click="redoClicked" dark>
          <v-icon>mdi-redo-variant</v-icon>
        </v-btn>
        <v-btn @click="mobileTabDialog = true" text small fab plain dark>
          <div class="tab-button-view">{{ tabCount }}</div>
        </v-btn>
        <v-btn icon :disabled="!isAirCalcPage || mainSaveData.isUnsaved" @click.stop="handleSaveAndRenameCurrentData" dark>
          <v-icon>mdi-content-save-plus</v-icon>
        </v-btn>
        <v-btn icon @click.stop="clickedShare" dark><v-icon>mdi-share-variant</v-icon></v-btn>
      </div>
      <span class="d-md-none text-caption">
        <span class="mr-2">{{ $t("Home.要望・バグ報告:") }}</span>
        <a href="https://odaibako.net/u/noro_006" class="blue--text text--accent-1" target="_blank">{{ $t("Home.お題箱") }}</a>
        <span class="ml-2 mr-2">{{ $t("Home.連絡先:") }}</span>
        <a href="https://twitter.com/noro_006" class="blue--text text--accent-1" target="_blank">Twitter</a>
        <span class="ml-2 mr-2">{{ $t("Home.カンパ:") }}</span>
        <a href="https://www.amazon.jp/hz/wishlist/ls/1OX9QVZF828GD?ref_=wl_share" class="blue--text text--accent-1" target="_blank">{{ $t("Home.こちら") }}</a>
      </span>
      <span class="d-none d-md-inline text-caption">
        <template v-if="isJapanese">
          本サイトに関する質問・要望・バグ報告・感想などは<a href="https://odaibako.net/u/noro_006" class="blue--text text--accent-1 mx-1" target="_blank"
            >お題箱</a
           >へ。その他、作者へのご連絡は<a href="https://twitter.com/noro_006" class="blue--text text--accent-1 mx-1" target="_blank">Twitter</a
           >までお願いします。
        </template>
        <template v-else>
          <span class="mr-2">{{ $t("Home.要望・バグ報告:") }}</span>
          <a href="https://odaibako.net/u/noro_006" class="blue--text text--accent-1 mx-1" target="_blank">{{ $t("Home.お題箱") }}</a>
          <span class="ml-2 mr-2">{{ $t("Home.連絡先:") }}</span>
          <a href="https://twitter.com/noro_006" class="blue--text text--accent-1 mx-1" target="_blank">Twitter</a>
          <span class="ml-2 mr-2">{{ $t("Home.カンパ:") }}</span>
          <a href="https://www.amazon.jp/hz/wishlist/ls/1OX9QVZF828GD?ref_=wl_share" class="blue--text text--accent-1 mx-1" target="_blank">{{ $t("Home.こちら") }}</a>
        </template>
      </span>
    </v-footer>
    <v-dialog v-model="configDialog" width="1040" @input="toggleConfigDialog" :fullscreen="isMobile">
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
                        @keypress.enter="downloadBackupFile(backupFileName)"
                      />
                      <v-btn color="primary" @click="downloadBackupFile(backupFileName)">{{ $t("Common.作成") }}</v-btn>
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
    <v-dialog v-model="editDialog" width="800">
      <v-card class="pa-3">
        <v-tabs v-model="saveDialogTab" @change="changeUploadTabs">
          <v-tab href="#save">{{ $t("Common.保存") }}</v-tab>
          <v-tab href="#upload" :disabled="disabledUpload">{{ $t("Common.編成アップロード") }}</v-tab>
        </v-tabs>
        <v-divider />
        <v-tabs-items v-model="saveDialogTab" :touchless="true">
          <v-tab-item value="save">
            <div class="mx-2 mx-sm-4 mt-4">
              <v-text-field
                v-model="editedName"
                dense
                outlined
                maxlength="100"
                counter
                :label="$t('Home.編成データ名')"
                @keypress.enter="saveAndRenameCurrentData"
                @focus="textFieldFocused"
                :disabled="!editDialog"
                ref="saveDataNameInput"
              />
              <v-textarea v-model.trim="editedRemarks" rows="10" dense outlined hide-details :label="$t('Home.補足情報')" class="remarks-input" />
              <div class="mt-4 d-flex">
                <div class="align-self-center">
                  <v-icon x-large :color="selectedColor">{{ isDirectory ? "mdi-folder" : "mdi-file" }}</v-icon>
                </div>
                <div class="ml-1 color-select-items">
                  <div v-for="color in fileColors" :key="`color${color}`" class="my-1">
                    <v-btn fab light x-small :color="color" @click="selectedColor = color">
                      <v-icon v-if="color === selectedColor">mdi-check-bold</v-icon>
                    </v-btn>
                  </div>
                </div>
              </div>
              <div class="d-flex mt-3">
                <v-btn class="ml-auto" color="success" @click.stop="saveAndRenameCurrentData" :disabled="isNameEmpty || !editDialog">
                  {{ $t("Common.保存") }}
                </v-btn>
                <v-btn class="ml-4" color="secondary" @click.stop="editDialog = false">{{ $t("Common.戻る") }}</v-btn>
              </div>
            </div>
          </v-tab-item>
          <v-tab-item value="upload">
            <upload-save-data
              ref="uploadSaveDataComp"
              @inform="inform"
              :dataName="editedName"
              :dataRemarks="editedRemarks"
              :saveData="saveData"
              :cancelDialog="() => (editDialog = false)"
            />
          </v-tab-item>
        </v-tabs-items>
      </v-card>
    </v-dialog>
    <v-dialog v-model="shareDialog" width="500">
      <share-dialog :handle-close="() => (shareDialog = false)" ref="shareDialog" @inform="inform" />
    </v-dialog>
    <v-dialog v-model="fleetSelectDialog" width="760" @input="toggleFleetSelectDialog" :fullscreen="isMobile">
      <v-card class="px-5 py-3" v-if="selectableFleets.length > 1">
        <div class="d-flex mx-1 pl-2 py-1 align-center">
          <div>{{ $t("Home.艦隊選択") }}</div>
          <v-btn class="ml-auto" icon @click="closeFleetSelectDialog()">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider class="mb-3" />
        <div class="text-caption text-sm-body-2 px-2 px-sm-0">{{ $t("Home.取り込む艦隊を選択し、取り込みボタンを押してください。") }}</div>
        <div
          v-for="(row, i) in selectableFleets"
          :key="`fleet_${i}`"
          v-ripple="{ class: 'info--text' }"
          class="selectable-fleet-container mx-2 mx-sm-0"
          :class="{ selected: row.selected }"
          @click.stop="row.selected = !row.selected"
          @keypress="row.selected = !row.selected"
        >
          <div class="d-flex mb-1">
            <div>
              <v-icon v-if="row.selected" color="primary">mdi-checkbox-outline</v-icon>
              <v-icon v-else color="secondary">mdi-checkbox-blank-outline</v-icon>
            </div>
            <div class="align-self-end body-2 ml-3">{{ row.name || $t("Fleet.第x艦隊", { number: i + 1 }) }}</div>
            <div class="align-self-end caption ml-auto">{{ $t("Common.支援") }} {{ row.supportTypeName }}</div>
          </div>
          <div class="d-flex flex-wrap">
            <div v-for="(ship, i) in row.fleet.ships" :key="`ship_${i}`">
              <v-img v-if="ship.data.id" :src="`./img/ship/banner/${ship.data.id}.png`" height="25" width="100" />
            </div>
          </div>
        </div>
        <div class="d-flex flex-wrap mt-2">
          <div class="px-2 px-sm-0">
            <v-checkbox v-model="setting.importFleetName" :label="$t('Home.艦隊名も取り込む')" hide-details dense />
            <v-checkbox v-model="setting.importAllDeck" class="mt-2" :label="$t('Home.常に全艦隊取り込む')" hide-details dense />
            <div class="caption ml-1 mt-1">{{ $t("Home.チェックすると、次回以降、常に全ての艦隊を取り込むようになります。") }}</div>
            <div class="caption ml-1">{{ $t("Home.この設定は、設定からいつでも変更できます。") }}</div>
          </div>
          <template v-if="!isMobile">
            <v-btn class="ml-sm-auto align-self-end" color="primary" @click.stop="importSelectedFleet()" :disabled="!selectedAnyFleet">
              {{ $t("Common.取込") }}
            </v-btn>
            <v-btn class="ml-4 align-self-end" color="secondary" @click.stop="closeFleetSelectDialog()">{{ $t("Common.戻る") }}</v-btn>
          </template>
          <v-container v-else>
            <v-row>
              <v-col cols="6">
                <v-btn block color="primary" @click.stop="importSelectedFleet()" :disabled="!selectedAnyFleet">
                  {{ $t("Common.取込") }}
                </v-btn>
              </v-col>
              <v-col cols="6">
                <v-btn block color="secondary" @click.stop="closeFleetSelectDialog()">{{ $t("Common.戻る") }}</v-btn>
              </v-col>
            </v-row>
          </v-container>
        </div>
      </v-card>
    </v-dialog>
    <v-dialog v-model="backupSelectDialog" width="600" persistent>
      <v-card class="px-5 py-3">
        <div>{{ $t("Setting.復元するデータ選択") }}</div>
        <v-divider class="my-3" />
        <div class="body-2">バックアップデータから取り込むデータを選択してください。</div>
        <div class="body-2">現在のデータは、選択したバックアップのデータで上書きされます。</div>
        <v-checkbox v-model="isImportSaveData" hide-details :label="$t('Setting.編成データ')" />
        <v-checkbox v-model="isImportShipData" hide-details :label="$t('Setting.在籍艦娘データ')" />
        <v-checkbox v-model="isImportItemData" hide-details :label="$t('Setting.所持装備データ')" />
        <v-checkbox v-model="isImportURLData" hide-details :label="$t('Setting.艦隊URL出力履歴')" />
        <v-divider class="my-3" />
        <div class="d-flex">
          <v-btn class="ml-auto mr-2" color="success" @click="importBackupData()">{{ $t("Setting.復元") }}</v-btn>
          <v-btn class="mr-2" color="secondary" @click="cancelBackup()">{{ $t("Common.キャンセル") }}</v-btn>
        </div>
      </v-card>
    </v-dialog>
    <v-snackbar :value="tabSyncNotice" timeout="-1" bottom right min-width="0">
      <div class="d-flex flex-column align-center">
        <div class="d-flex align-center caption">
          <span>{{ $t("Home.他のタブでデータが更新されました") }}</span>
          <v-btn icon x-small class="ml-1" @click="tabSyncHelpDialog = true">
            <v-icon small>mdi-help-circle-outline</v-icon>
          </v-btn>
        </div>
        <div class="d-flex mt-1">
          <v-btn color="primary" tonal small class="mx-2" @click="reloadForTabSync">{{ $t("Home.再読み込み") }}</v-btn>
          <v-btn color="secondary" small class="mx-2" @click="dismissTabSyncNotice">{{ $t("Home.無視") }}</v-btn>
        </div>
      </div>
    </v-snackbar>
    <v-snackbar :value="deckShareNotice" timeout="-1" bottom min-width="0">
      <div class="d-flex flex-column align-center">
        <div class="caption">{{ $t("Home.共有データの読み込みに失敗しました。") }}</div>
        <div class="d-flex mt-1">
          <v-btn color="primary" small class="mx-2" :loading="deckShareLoading" @click="loadDeckShare">{{ $t("Home.再試行") }}</v-btn>
          <v-btn color="secondary" small class="mx-2" :disabled="deckShareLoading" @click="dismissDeckShareNotice">{{ $t("Home.無視") }}</v-btn>
        </div>
      </div>
    </v-snackbar>
    <v-dialog v-model="tabSyncHelpDialog" width="480">
      <v-card class="px-5 py-4">
        <div>{{ $t("Home.他のタブでデータが更新されました") }}</div>
        <v-divider class="my-3" />
        <div class="body-2">{{ $t("Home.別のタブで編成データが保存されたため、このタブの情報が古い可能性があります。") }}</div>
        <div class="body-2 mt-2">{{ $t("Home.最新の状態に合わせるため、ページ再読み込みをしてください。") }}</div>
        <div class="body-2 mt-2">{{ $t("Home.無視すると、別タブで保存した内容と食い違ってデータがおかしくなることがあります。") }}</div>
        <v-divider class="my-4" />
        <div class="d-flex justify-end">
          <v-btn color="secondary" @click="tabSyncHelpDialog = false">{{ $t("Common.閉じる") }}</v-btn>
        </div>
      </v-card>
    </v-dialog>
    <v-dialog v-model="backupPromptDialog" width="560" persistent>
      <v-card class="px-5 py-4">
        <div class="text-h6">{{ $t("Home.そろそろバックアップしませんか？") }}</div>
        <v-divider class="my-3" />
        <div class="body-2">{{ $t("Home.前回の編成データのバックアップからわりと時間が経っています。") }}</div>
        <div class="body-2 mt-1">{{ $t("Home.なんらかの影響で編成データが消えた時のために、バックアップファイルを作成することをオススメします。") }}</div>
        <div class="caption mt-1">※ {{ $t("Home.この通知は、最後のバックアップからだいたい1ヵ月くらいに1度表示されます。今回はスキップした場合も、再度1か月後くらいに通知されます。") }}</div>
        <v-text-field
          ref="promptBackupFileNameInput"
          v-model="promptBackupFileName"
          class="mt-4"
          dense
          outlined
          hide-details
          maxlength="120"
          :label="$t('Home.バックアップファイル名')"
          @focus="textFieldFocused"
          @keypress.enter="backupNowFromPrompt()"
        />
        <v-divider class="my-4" />
        <div class="d-flex justify-end">
          <v-btn class="mr-2" color="primary" @click="backupNowFromPrompt()">{{ $t("Home.今すぐバックアップ") }}</v-btn>
          <v-btn color="error" @click="skipBackupPrompt()">{{ $t("Home.今回はスキップ") }}</v-btn>
        </div>
      </v-card>
    </v-dialog>
    <v-dialog v-model="releaseNoteDialog" width="600" scrollable>
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon class="mr-2" color="primary">mdi-new-box</v-icon>
          <span>{{ $t("Home.サイトが更新されました") }}</span>
        </v-card-title>
        <v-divider />
        <v-card-text class="pt-2">
          <div v-if="!isJapanese" class="caption mt-2">{{ $t("Home.更新内容は日本語のみの提供です。") }}</div>
          <release-note-list :releases="unreadReleases" />
        </v-card-text>
        <v-divider />
        <v-card-actions>
          <v-btn text small href="https://github.com/noro6/kc-web/releases" target="_blank" rel="noopener noreferrer">
            <v-icon small>mdi-github</v-icon>
            <span class="mx-1">GitHub Releases</span>
          </v-btn>
          <v-spacer />
          <v-btn color="secondary" @click="releaseNoteDialog = false">{{ $t("Common.閉じる") }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="areaOverwriteConfirmDialog" transition="scroll-x-transition" width="700">
      <v-card class="pa-3">
        <div class="ma-4">
          <div class="body-2">{{ $t("Database.札上書き注意") }}</div>
          <div class="body-2 mt-1">{{ $t("Database.このまま取り込むと") }}</div>
          <div class="d-flex flex-wrap justify-space-around">
            <v-btn color="primary" class="mt-3" @click="overwriteAreaImport()">{{ $t("Database.札データを上書きして取り込む") }}</v-btn>
            <v-btn color="success" class="mt-3" @click="importWithoutArea()">{{ $t("Database.札データを上書きせず取り込む") }}</v-btn>
          </div>
        </div>
        <v-divider class="my-2" />
        <div class="d-flex">
          <v-btn class="ml-auto" color="secondary" @click.stop="areaOverwriteConfirmDialog = false">{{ $t("Common.戻る") }}</v-btn>
        </div>
      </v-card>
    </v-dialog>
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
import cloneDeep from 'lodash/cloneDeep';
import colors from 'vuetify/lib/util/colors';
import Convert from '@/classes/convert';
import SaveDataView from '@/components/saveData/SaveDataView.vue';
import SaveDataTab from '@/components/saveData/SaveDataTab.vue';
import SaveDataMobileTab from '@/components/saveData/SaveDataMobileTab.vue';
import ShareDialog from '@/components/saveData/ShareDialog.vue';
import UploadSaveData from '@/components/saveData/UploadSaveData.vue';
import SettingInitialLevel from '@/components/item/SettingInitialLevel.vue';
import ShipImportDiff from '@/components/database/ShipImportDiff.vue';
import ReleaseNoteList from '@/components/common/ReleaseNoteList.vue';
import ReleaseNoteManager, { ReleaseNote } from '@/classes/releaseNote';
import SaveData from '@/classes/saveData/saveData';
import DeckShare from '@/classes/saveData/deckShare';
import SiteSetting, { SiteTheme } from '@/classes/siteSetting';
import FirebaseManager from '@/classes/firebaseManager';
import LZString from 'lz-string';
import ShipStock from './classes/fleet/shipStock';
import ItemStock from './classes/item/itemStock';
import Fleet from './classes/fleet/fleet';
import CalcManager from './classes/calcManager';
import FleetInfo from './classes/fleet/fleetInfo';
import Const, { AB_MODE } from './classes/const';
import ShipStockDiff from './classes/fleet/shipStockDiff';
import Airbase from './classes/airbase/airbase';
import AirbaseInfo from './classes/airbase/airbaseInfo';
import TabSync from './classes/tabSync';
import {
  applyManualBackupMetaToItems,
  applyManualBackupMetaToShips,
  BackupManualMeta,
  buildBackupPayload,
} from './classes/saveData/backupHelper';

/** バックアップ通知の間隔 (1ヵ月) */
const BACKUP_PROMPT_INTERVAL = 1000 * 60 * 60 * 24 * 30;

export default Vue.extend({
  name: 'App',
  components: {
    SaveDataView,
    SaveDataTab,
    ShareDialog,
    ShipImportDiff,
    SettingInitialLevel,
    UploadSaveData,
    SaveDataMobileTab,
    ReleaseNoteList,
  },
  data: () => ({
    saveData: new SaveData(),
    mainSaveData: new SaveData(),
    drawer: false,
    configDialog: false,
    loading: true,
    somethingText: '',
    textareaHasError: false,
    readState: false as boolean | string,
    readInform: false,
    readInformText: '',
    readResultColor: 'success',
    tabSyncNotice: false,
    tabSyncDismissed: false,
    tabSyncHelpDialog: false,
    unsubscribeTabSync: undefined as undefined | (() => void),
    setting: new SiteSetting(),
    editDialog: false,
    editedName: '',
    editedRemarks: '',
    isDirectory: false,
    selectedColor: '',
    saveDataOrder: 0,
    shareDialog: false,
    urlParameters: {} as { data?: string; d?: string; predeck?: string; stockid?: string },
    deckShareCode: '',
    deckShareNotice: false,
    deckShareLoading: false,
    urlFragments: {} as { predeck?: string; ships?: ShipStock[]; items?: ItemStock[]; saveData?: string },
    unsubscribe: undefined as unknown,
    rules: {
      simulationCountRange: (value: number) => !(value < 100 || value > 100000) || '100 ～ 100000で指定してください。',
      popUpRange: (value: number) => !(value < 10 || value > 10000) || '10 ～ 10000で指定してください。',
    },
    readOnlyMode: false,
    disabledUpload: true,
    saveDialogTab: 'save',
    enabledFixDrawer: false,
    backupString: undefined as undefined | string,
    fileValue: undefined as File | undefined,
    backupSelectDialog: false,
    backupPromptDialog: false,
    backupPromptChecked: false,
    backupFileName: '',
    promptBackupFileName: '',
    releaseNoteDialog: false,
    unreadReleases: [] as ReleaseNote[],
    isImportSaveData: true,
    isImportShipData: true,
    isImportItemData: true,
    isImportURLData: true,
    disabledIndexedDB: false,
    fleetSelectDialog: false,
    selectableFleets: [] as { selected: boolean; fleet: Fleet; name: string; supportTypeName: string }[],
    tempManager: undefined as undefined | CalcManager,
    fileColors: Const.FILE_COLORS,
    areaOverwriteConfirmDialog: false,
    readyImportShipStock: [] as ShipStock[],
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
    isNameEmpty(): boolean {
      return this.editedName.length <= 0;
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
    selectedAnyFleet(): boolean {
      return this.selectableFleets.some((v) => v.selected);
    },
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
    editDialog(value) {
      if (value) {
        setTimeout(() => {
          (this.$refs.saveDataNameInput as HTMLInputElement).focus();
        }, 150);
      }
    },
    getShipStockDiff(value: ShipStockDiff) {
      if (value.diffs.length || value.newcomers.length || value.expulsionShips.length) {
        this.updateIsMobile();
        this.shipStockDiffDialog = true;
      }
    },
    configDialog(value: boolean) {
      if (value) {
        this.backupFileName = this.createDefaultBackupFileName();
      }
    },
    backupPromptDialog(value: boolean) {
      if (value) {
        this.promptBackupFileName = this.createDefaultBackupFileName();
        if (this.isMobile) {
          return;
        }
        setTimeout(() => {
          const input = this.$refs.promptBackupFileNameInput as { focus?: () => void };
          if (input && input.focus) {
            input.focus();
          }
        }, 150);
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
        this.mainSaveData = state.mainSaveData as SaveData;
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
    this.unsubscribeTabSync = TabSync.subscribe((scope) => {
      // 編成データの保存だけを通知する。所持データや設定の更新では出さない
      // 他タブの自動保存のたびに出し直すと邪魔なので、一度閉じたら再読み込みまで出さない
      if (scope === 'savedata' && !this.tabSyncDismissed) {
        this.tabSyncNotice = true;
      }
    });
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
    textFieldFocused(focusEvent: FocusEvent) {
      if (focusEvent) (focusEvent.target as HTMLInputElement).select();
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
    hasAnyBackupSaveData(saveData: SaveData): boolean {
      if (!saveData.isDirectory) {
        return true;
      }
      return saveData.childItems.some((v) => this.hasAnyBackupSaveData(v));
    },
    hasBackupPromptTargetData(): boolean {
      const hasSaveData = this.hasAnyBackupSaveData(this.saveData);
      const hasShipStock = (this.$store.state.shipStock as ShipStock[]).length > 0;
      const hasItemStock = (this.$store.state.itemStock as ItemStock[]).length > 0;
      const hasOutputHistories = this.$store.state.outputHistories.length > 0;
      return hasSaveData || hasShipStock || hasItemStock || hasOutputHistories;
    },
    checkAutoBackupPrompt() {
      if (this.backupPromptDialog || !this.hasBackupPromptTargetData()) {
        return;
      }

      // 初回訪問から1か月未満は出さない。0 は機能追加前からの利用者なので対象外。
      const firstVisitedAt = this.setting.firstVisitedAt ?? 0;
      if (firstVisitedAt && Date.now() - firstVisitedAt < BACKUP_PROMPT_INTERVAL) {
        return;
      }

      const lastActionAt = Math.max(this.setting.lastBackupCreatedAt ?? 0, this.setting.lastBackupPromptAt ?? 0);
      if (!lastActionAt || Date.now() - lastActionAt >= BACKUP_PROMPT_INTERVAL) {
        this.openBackupPrompt();
      }
    },
    skipBackupPrompt() {
      this.setting.lastBackupPromptAt = Date.now();
      this.$store.dispatch('updateSetting', this.setting);
      this.backupPromptDialog = false;
    },
    backupNowFromPrompt() {
      this.downloadBackupFile(this.promptBackupFileName);
      this.backupPromptDialog = false;
    },
    createDefaultBackupFileName() {
      return `seiku-simulator-backup_${Convert.formatDate(new Date(), 'yyyyMMdd')}`;
    },
    resolveBackupFileName(name: string) {
      const sanitized = Array.from(name.trim())
        .map((char) => {
          const code = char.charCodeAt(0);
          if (code < 32 || '\\/:*?"<>|'.includes(char)) {
            return '_';
          }
          return char;
        })
        .join('')
        .replace(/^[. ]+|[. ]+$/g, '');
      if (!sanitized) {
        return this.createDefaultBackupFileName();
      }
      // Windows の予約デバイス名は拡張子付きでも保存できない
      if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(sanitized)) {
        return `_${sanitized}`;
      }
      return sanitized;
    },
    async checkReleaseNotes() {
      // 他の通知と重ならないよう、出ている場合は既読にせず次回へ回す
      if (this.backupPromptDialog) {
        return;
      }

      const releases = await ReleaseNoteManager.fetchReleases(this.$store.state.siteVersion);
      if (!releases.length || this.backupPromptDialog) {
        return;
      }

      const unread = ReleaseNoteManager.getUnreadReleases(releases, this.setting.firstVisitedAt ?? 0);
      ReleaseNoteManager.markAsRead(releases[0].tag);
      if (unread.length) {
        this.unreadReleases = unread;
        this.releaseNoteDialog = true;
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
          // 旧版かどうかチェック => uniqueIdが仕事しているなら札置き換え判定が出せる (今までは連番を振ってきたので、ユニークidの最大と登録隻数が一致しているかで判定できる)
          if (shipStock.length && shipStock[shipStock.length - 1].uniqueId !== shipStock.length && data[data.length - 1].uniqueId !== data.length) {
            // 札の置き換えが発生しそうか？
            if (data.some((w) => shipStock.find((v) => v.uniqueId === w.uniqueId && v.area !== w.area))) {
              // 札が置き換わりそうじゃ。
              this.areaOverwriteConfirmDialog = true;
              this.readyImportShipStock = data;
            } else {
              informText.push('在籍艦娘の更新');
              this.$store.dispatch('updateShipStock', data);
            }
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

        this.selectableFleets = [];
        for (let i = 0; i < manager.fleetInfo.fleets.length; i += 1) {
          const fleet = manager.fleetInfo.fleets[i];
          if (fleet.ships.some((v) => v.data.id > 0)) {
            this.selectableFleets.push({
              selected: i === 0,
              fleet,
              name: manager.fleetInfo.fleetNames[i] ?? '',
              supportTypeName: fleet
                .getSupportTypeNames()
                .map((v) => this.$t(`Result.${v}`))
                .join(' / '),
            });
          }
        }
        if (this.selectableFleets.length > 1) {
          // 有効な艦隊が2つ以上
          this.updateIsMobile();
          this.fleetSelectDialog = true;
          // 一時退避
          this.tempManager = manager;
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
    importSelectedFleet(): void {
      if (!this.selectedAnyFleet) {
        return;
      }
      const manager = this.tempManager;
      if (!manager) {
        return;
      }
      const selectedFleets = this.selectableFleets.filter((v) => v.selected);
      const fleets = selectedFleets.map((v) => v.fleet);
      const fleetNames = selectedFleets.map((v) => v.name);
      // 選択された艦隊で置き換え。名前は選んだ艦隊に揃える
      manager.fleetInfo = new FleetInfo({ info: manager.fleetInfo, fleets, fleetNames });
      this.expandCalcManager(manager);
      this.closeFleetSelectDialog();
      this.inform('デッキビルダー形式編成データを読み込みました。');
    },
    expandCalcManager(manager: CalcManager): void {
      let mainData = this.saveData.getMainData();
      if (mainData) {
        const currentManager = mainData.tempData[mainData.tempIndex];
        if (!manager.battleInfo.fleets.some((v) => v.enemies.some((i) => i.data.id > 0))) {
          // 敵情報が空のデータなら元の情報を使う
          manager.battleInfo = currentManager.battleInfo;
        }
        if (!manager.airbaseInfo.airbases.some((v) => v.items.some((i) => i.data.id > 0))) {
          // 基地が空のデータなら元の情報を使う
          manager.airbaseInfo = currentManager.airbaseInfo;
        } else if (currentManager.airbaseInfo.airbases.some((v) => v.mode === AB_MODE.BATTLE)) {
          // 元の基地データのうち出撃情報がある場合、派遣先を流用
          /** 今現在開いているデータの艦隊 */
          const base = currentManager.airbaseInfo.airbases;
          /** デッキビルダーから復元された基地データ */
          const newBase = manager.airbaseInfo.airbases;
          const airbases: Airbase[] = [];
          for (let i = 0; i < base.length; i += 1) {
            const oldBase = base[i];
            if (oldBase.mode === AB_MODE.BATTLE && newBase[i] && newBase[i].mode === AB_MODE.BATTLE) {
              // 派遣先だけ置き換え
              airbases.push(new Airbase({ airbase: newBase[i], battleTarget: oldBase.battleTarget }));
            } else {
              airbases.push(newBase[i]);
            }
          }
          manager.airbaseInfo = new AirbaseInfo({ info: manager.airbaseInfo, airbases });
        }
        if (!manager.fleetInfo.fleets.some((v) => v.ships.some((s) => s.data.id > 0))) {
          // 編成が空のデータなら元の情報を使う
          manager.fleetInfo = currentManager.fleetInfo;
        } else {
          // 元の艦隊をなるべく消したくないのでいろいろやる
          /** 今現在開いているデータの艦隊 */
          const baseFleets = currentManager.fleetInfo.fleets;
          /** デッキビルダーから復元された艦隊データ */
          const newFleets = manager.fleetInfo.fleets;
          for (let i = 0; i < baseFleets.length; i += 1) {
            if (newFleets.length < i + 1) {
              // デッキビルダーは第5艦隊以降はないためおおむねそれを復元するための処理
              newFleets.push(baseFleets[i]);
            }
          }

          // デッキビルダーに名前があればそれを使い、なければ今のタブ名を残す（設定OFFなら今のタブ名を残す）
          const fleetNames = FleetInfo.resolveImportedFleetNames(
            newFleets.length,
            manager.fleetInfo.fleetNames,
            currentManager.fleetInfo.fleetNames,
            this.setting.importFleetName,
          );
          manager.fleetInfo.fleetNames.splice(0, manager.fleetInfo.fleetNames.length, ...fleetNames);

          // 今開いているデータが連合かどうか
          if (currentManager.fleetInfo.isUnion) {
            manager.fleetInfo = new FleetInfo({ info: manager.fleetInfo, isUnion: true, fleetType: currentManager.fleetInfo.fleetType });
          }
        }

        // 現在位置+1の位置にブッ込む
        if (mainData.tempData[mainData.tempIndex + 1]) {
          mainData.tempData[mainData.tempIndex + 1] = manager;
        } else {
          mainData.tempData.push(manager);
        }
        mainData.tempIndex += 1;
      } else {
        if (!this.setting.importFleetName) {
          const fleetNames = FleetInfo.resolveImportedFleetNames(
            manager.fleetInfo.fleets.length,
            manager.fleetInfo.fleetNames,
            undefined,
            false,
          );
          manager.fleetInfo = new FleetInfo({ info: manager.fleetInfo, fleetNames });
        }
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

        // 旧版かどうかチェック => uniqueIdが仕事しているなら札置き換え判定が出せる (今までは連番を振ってきたので、ユニークidの最大と登録隻数が一致しているかで判定できる)
        if (shipStock.length && shipStock[shipStock.length - 1].uniqueId !== shipStock.length && shipList[shipList.length - 1].uniqueId !== shipList.length) {
          // 札の置き換えが発生しそうか？
          if (shipList.some((w) => shipStock.find((v) => v.uniqueId === w.uniqueId && v.area !== w.area))) {
            // 札が置き換わりそうじゃ。
            this.areaOverwriteConfirmDialog = true;
            this.readyImportShipStock = shipList;
            return true;
          }
        }

        this.$store.dispatch('updateShipStock', shipList);
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    },
    overwriteAreaImport() {
      // 上書きして取り込み
      if (this.readyImportShipStock) {
        this.$store.dispatch('updateShipStock', this.readyImportShipStock);
        this.areaOverwriteConfirmDialog = false;
        this.inform('在籍艦娘データの更新が完了しました。');
      }
    },
    importWithoutArea() {
      // 札情報を無視して取り込み
      if (this.readyImportShipStock) {
        const shipStock = this.$store.state.shipStock as ShipStock[];
        for (let i = 0; i < this.readyImportShipStock.length; i += 1) {
          const stock = this.readyImportShipStock[i];
          // 過去の(現在登録されている)札を取得
          const old = shipStock.find((v) => v.uniqueId === stock.uniqueId);
          if (old) {
            stock.area = old.area;
          }
        }
        this.$store.dispatch('updateShipStock', this.readyImportShipStock);
        this.areaOverwriteConfirmDialog = false;
        this.inform('在籍艦娘データの更新が完了しました。');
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
      if (data) {
        this.editedName = data.name;
        if (data.isUnsaved && data.name === '外部データ') {
          this.editedName = '';
        }
        this.editedRemarks = data.remarks;
        this.isDirectory = data.isDirectory;
        this.selectedColor = data.color;
        if (data.isUnsaved) {
          this.saveDataOrder = 999999;
        } else {
          this.saveDataOrder = data.order + 1;
        }
        this.saveDialogTab = 'save';
        this.disabledUpload = data.isDirectory;
        this.editDialog = true;
      }
    },
    saveAndRenameCurrentData() {
      if (this.isNameEmpty) {
        return;
      }
      this.editDialog = false;

      // 現在計算画面で開かれているデータを取得
      const data = this.saveData.getMainData();
      if (data) {
        try {
          let newData: SaveData;
          if (data.isUnsaved) {
            // 保存されていないファイル群から除去
            this.saveData.childItems = this.saveData.childItems.filter((v) => v !== data);
            newData = data;
          } else {
            newData = new SaveData();
            newData.tempData = [cloneDeep(data.tempData[data.tempIndex])];
            newData.tempIndex = 0;
          }

          newData.name = this.editedName;
          newData.remarks = this.editedRemarks;
          newData.color = this.selectedColor;
          if (this.saveDataOrder) {
            newData.order = this.saveDataOrder;
          }
          this.saveDataOrder = 0;
          newData.editedDate = Date.now();
          newData.isUnsaved = false;
          newData.isExternal = false;
          newData.saveManagerData();

          let folder = this.saveData.childItems.find((v) => v.isDirectory);
          if (folder) {
            // 保存先フォルダを解決 => 複製時 保存元と同じフォルダーにしたい
            const mainData = this.saveData.getMainData();
            if (mainData) {
              const targetFolder = SaveData.getParentFolder(folder, mainData);
              if (targetFolder) {
                folder = targetFolder;
              }
            }

            folder.childItems.push(newData);
            folder.sortChild();

            newData.isActive = true;
            this.saveData.disabledMain();
            newData.isMain = true;

            // DB更新を促す
            this.$store.dispatch('updateSaveData', this.saveData);
            this.$store.dispatch('setMainSaveData', newData);

            this.inform('保存しました。');
          } else {
            throw new Error('「保存されたデータ」フォルダーが見つかりませんでした。');
          }
        } catch (error) {
          this.inform('保存に失敗しました。', true);
        }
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
    toggleItemUIHasBorder() {
      this.setting.itemUI.border = !this.setting.itemUI.border;
      this.updateItemUI();
    },
    toggleItemUIIsBold() {
      this.setting.itemUI.bold = !this.setting.itemUI.bold;
      this.updateItemUI();
    },
    toggleItemUIIsRadius() {
      this.setting.itemUI.radius = !this.setting.itemUI.radius;
      this.updateItemUI();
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
    closeConfig() {
      this.configDialog = false;
      this.toggleConfigDialog();
    },
    toggleConfigDialog() {
      if (!this.configDialog) {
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
    closeFleetSelectDialog() {
      this.fleetSelectDialog = false;
      this.toggleFleetSelectDialog();
    },
    toggleFleetSelectDialog() {
      if (!this.fleetSelectDialog) {
        this.tempManager = undefined;
        // 設定ダイアログを閉じると同時に保存
        this.$store.dispatch('updateSetting', this.setting);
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
      const retVal: { [key: string]: string } = {};
      const array = value.slice(1).split('&');
      for (let i = 0; i < array.length; i += 1) {
        const str = array[i];
        const set = str.split('=');
        retVal[set[0]] = decodeURIComponent(set[1]);
      }
      this.urlParameters = Object.freeze(retVal);
      window.history.replaceState(null, '', `${document.location.pathname}#/`);
    },
    setUrlFragments(value: string) {
      // URLフラグメントより編成、装備、艦隊状況を読み込む
      this.urlFragments = {};
      if (!value) return;
      const sp = value.split('import:');
      if (!sp || sp.length < 2) return;
      this.$router.push({ path: '/' });

      const dataString = decodeURIComponent(sp[1]);
      let json;
      try {
        json = JSON.parse(dataString) as { ships?: unknown; items?: unknown; predeck?: unknown; saveData: unknown };
      } catch (error) {
        // 読み込んだデータが何かおかしい
        console.error(error);
        return;
      }
      try {
        this.urlFragments.saveData = json.saveData ? `${json.saveData}` : '';
      } catch (e) {
        console.error(e);
      }
      try {
        this.urlFragments.predeck = JSON.stringify(json.predeck);
      } catch (e) {
        console.error(e);
      }
      try {
        this.urlFragments.ships = Convert.readShipStockJson(json.ships ? JSON.stringify(json.ships) : '');
      } catch (e) {
        console.error(e);
      }
      try {
        this.urlFragments.items = Convert.readItemStockJson(json.items ? JSON.stringify(json.items) : '');
      } catch (e) {
        console.error(e);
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
    changeUploadTabs(value: string) {
      if (value !== 'upload') return;

      const form = this.$refs.uploadSaveDataComp as InstanceType<typeof UploadSaveData>;
      if (form) {
        form.initControl();
      }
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
      const minify = LZString.compressToUTF16(JSON.stringify(backUpData));
      const blob = new Blob([minify], { type: 'application/octet-stream' });
      const resolvedName = typeof fileName === 'string' ? this.resolveBackupFileName(fileName) : this.createDefaultBackupFileName();
      saveAs(blob, resolvedName);
      this.setting.lastBackupCreatedAt = now;
      this.setting.lastBackupPromptAt = now;
      this.$store.dispatch('updateSetting', this.setting);
    },
    async handleFileSelect(file: File) {
      this.backupString = undefined;
      if (!file) {
        return;
      }
      try {
        const minify = await file.text();
        const dataString = LZString.decompressFromUTF16(minify) ?? '{}';
        const data = JSON.parse(dataString);
        if (data.ver === 4 && SaveData.IsSaveData(data.savedata as SaveData) && data.shipStock && data.itemStock && data.outputHistories && data.quests) {
          // 艦隊 装備分析 戦果任務データチェック
          this.backupString = dataString;
        } else if (data.ver === 3 && SaveData.IsSaveData(data.savedata as SaveData) && data.shipStock && data.itemStock && data.outputHistories) {
          // 艦隊 装備分析データチェック
          this.backupString = dataString;
        } else if (data.ver === 2 && SaveData.IsSaveData(data.savedata as SaveData) && data.shipStock && data.itemStock) {
          // 艦隊 装備分析データチェック
          this.backupString = dataString;
        } else if (SaveData.IsSaveData(data as SaveData)) {
          // セーブデータとして復元できるかチェック
          this.backupString = dataString;
        } else {
          throw new Error('復号に失敗');
        }

        this.backupSelectDialog = true;
      } catch (error) {
        console.error(error);
        this.inform('読み込み失敗 -バックアップデータが壊れてるか、なんか違うファイルです。', true);
      }
    },
    cancelBackup() {
      this.backupString = undefined;
      this.backupSelectDialog = false;
      this.fileValue = undefined;
    },
    importBackupData() {
      const str = this.backupString;
      this.backupString = undefined;
      this.backupSelectDialog = false;
      this.fileValue = undefined;

      if (str) {
        if (this.isAirCalcPage) {
          // ページ遷移
          this.$router.push('/');
        }

        const backUpData = JSON.parse(str);
        let saveData: SaveData | undefined;

        if (backUpData.ver >= 2) {
          if (this.isImportSaveData) {
            saveData = SaveData.getInstance(backUpData.savedata as SaveData);
          }
          if (backUpData.shipStock && this.isImportShipData) {
            this.setShipStock(backUpData.shipStock, {
              shipStockHasManual: backUpData.shipStockHasManual,
              manualShipUniqueIds: backUpData.manualShipUniqueIds,
            });
          }
          if (backUpData.itemStock && this.isImportItemData) {
            this.setItemStock(backUpData.itemStock, {
              itemStockHasManual: backUpData.itemStockHasManual,
              manualItemIds: backUpData.manualItemIds,
            });
          }
          if (backUpData.outputHistories && this.isImportURLData) {
            this.$store.dispatch('updateOutputHistories', backUpData.outputHistories);
          }
          if (backUpData.quests) {
            this.$store.dispatch('updateQuests', backUpData.quests);
          }
        } else if (this.isImportSaveData) {
          saveData = SaveData.getInstance(backUpData as SaveData);
        }

        if (saveData) {
          saveData.isReadonly = true;

          for (let i = 0; i < saveData.childItems.length; i += 1) {
            const unsavedData = saveData.childItems[i];
            // ディレクトリ以外は非保存データなので書き換え
            if (!unsavedData.isDirectory) {
              unsavedData.isUnsaved = true;
              unsavedData.isActive = true;
            } else {
              unsavedData.isOpen = true;
              unsavedData.isReadonly = true;
            }
          }

          saveData.sortChild();
          this.$store.dispatch('updateSaveData', saveData);
        }

        if (this.$route.path !== '/') {
          this.$router.push({ path: '/' });
        }

        this.inform('バックアップデータを復元しました。');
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
    scrollTop() {
      window.scroll({ top: 0, behavior: 'smooth' });
    },
    reloadForTabSync() {
      window.location.reload();
    },
    dismissTabSyncNotice() {
      this.tabSyncNotice = false;
      this.tabSyncHelpDialog = false;
      this.tabSyncDismissed = true;
    },
  },
  beforeDestroy() {
    if (this.unsubscribe) {
      (this.unsubscribe as () => void)();
    }
    if (this.unsubscribeTabSync) {
      this.unsubscribeTabSync();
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

.initial-level-items {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 2px 6px;
}
.initial-level-items > :last-child {
  grid-column: 1 / -1;
  margin-top: 4px;
}

.info-container {
  max-width: 1200px;
  margin: 0 auto;
}

.v-footer {
  background-color: rgb(39, 39, 39) !important;
  color: #fff !important;
}
.side-btn {
  position: absolute;
  top: -48px;
  right: 2px;
}
.side-btn.no-sp {
  top: -58px;
}
.side-btn.no-2 {
  top: -92px;
}
.side-btn.no-3 {
  top: -136px;
}
.side-btn.no-4 {
  top: -180px;
}
.side-btn.no-5 {
  top: -224px;
}
.side-btn.no-6 {
  top: -268px;
}
.side-btn.no-7 {
  top: -312px;
}
.side-btn.no-8 {
  top: -356px;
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

.selectable-fleet-container {
  margin-top: 0.25rem;
  padding: 3px 6px 6px 6px;
  border: 2px solid rgba(128, 128, 128, 0.4);
  border-radius: 0.25rem;
  cursor: pointer;
  transition: 0.3s;
  opacity: 0.6;
}
.selectable-fleet-container:hover {
  opacity: 1;
  border-color: rgba(33, 150, 243, 0.4);
  background-color: rgba(33, 150, 243, 0.05);
}
.selectable-fleet-container.selected {
  opacity: 1;
  border-color: rgb(33, 150, 243);
  box-shadow: inset 0 0 20px rgba(33, 150, 243, 0.5);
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

/** スマホ用 タブ表示ボタン */
.tab-button-view {
  height: 22px;
  width: 22px;
  border: 2px solid #fff;
  border-radius: 4px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 12px;
}
/** スマホ用 下部ボタン群 */
.operation-buttons {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid #888;
  padding-bottom: 3px;
  margin-bottom: 3px;
}
@media (min-width: 600px) {
  .operation-buttons {
    display: none;
  }
}

.color-select-items {
  flex-grow: 1;
  display: grid;
  grid-template-columns: 1fr 1fr 1fr 1fr 1fr 1fr;
}
@media (min-width: 600px) {
  .color-select-items {
    display: grid;
    flex-wrap: wrap;
  }
}
</style>

<style src="./css/common.css" />
