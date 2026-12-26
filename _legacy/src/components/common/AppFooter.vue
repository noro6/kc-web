<template>
  <v-footer app class="d-flex justify-center">
    <v-fab-transition>
      <v-btn color="grey darken-3" class="side-btn" v-show="isAirCalcPage && !isMobile" fab small dark @click="$emit('toggle-menu')">
        <v-icon small>{{ showSideBtn ? "mdi-close" : "mdi-menu" }}</v-icon>
      </v-btn>
    </v-fab-transition>
    <v-fab-transition v-if="isAirCalcPage && isMobile">
      <v-btn color="success" class="side-btn no-sp" dark fab @click="$emit('save')">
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
          <v-btn color="grey darken-2" class="side-btn no-2" v-show="showSideBtn" fab small dark v-bind="attrs" v-on="on" @click="$emit('push-page', '/')">
            <v-icon small color="white">mdi-home</v-icon>
          </v-btn>
        </v-fab-transition>
      </template>
      <span>{{ $t("Home.トップ画面へ戻る") }}</span>
    </v-tooltip>
    <v-tooltip left color="black">
      <template v-slot:activator="{ on, attrs }">
        <v-fab-transition>
          <v-btn color="blue-grey" class="side-btn no-3" v-show="showSideBtn" fab small dark v-bind="attrs" v-on="on" @click="$emit('push-page', '/manager')">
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
            @click="$emit('redo')"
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
            @click="$emit('undo')"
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
          <v-btn color="green" class="side-btn no-6" v-show="showSideBtn" dark fab small v-bind="attrs" v-on="on" @click="$emit('share')">
            <v-icon small>mdi-share-variant</v-icon>
          </v-btn>
        </v-fab-transition>
      </template>
      <span>{{ $t("Common.共有") }}</span>
    </v-tooltip>
    <v-tooltip left color="black">
      <template v-slot:activator="{ on, attrs }">
        <v-fab-transition>
          <v-btn color="blue" class="side-btn no-7" v-show="showSideBtn" dark fab small v-bind="attrs" v-on="on" @click="$emit('comment')">
            <v-icon small>mdi-comment-processing</v-icon>
          </v-btn>
        </v-fab-transition>
      </template>
      <span>{{ $t("Home.編成名 / 補足情報") }}</span>
    </v-tooltip>
    <v-tooltip left color="black">
      <template v-slot:activator="{ on, attrs }">
        <v-fab-transition>
          <v-btn color="indigo lighten-1" class="side-btn no-8" v-show="showSideBtn" dark fab small v-bind="attrs" v-on="on" @click="$emit('save')">
            <v-icon small>mdi-content-save</v-icon>
          </v-btn>
        </v-fab-transition>
      </template>
      <span>{{ $t("Common.保存") }}</span>
    </v-tooltip>
    <div v-if="isMobile && !isManagerPage && !isExtraPage" class="operation-buttons">
      <v-btn icon :disabled="!enabledUndo" @click="$emit('undo')" dark>
        <v-icon>mdi-undo-variant</v-icon>
      </v-btn>
      <v-btn icon :disabled="!enabledRedo" @click="$emit('redo')" dark>
        <v-icon>mdi-redo-variant</v-icon>
      </v-btn>
      <v-btn @click="$emit('open-mobile-tabs')" text small fab plain dark>
        <div class="tab-button-view">{{ tabCount }}</div>
      </v-btn>
      <v-btn icon :disabled="!isAirCalcPage || isUnsaved" @click.stop="$emit('save-as')" dark>
        <v-icon>mdi-content-save-plus</v-icon>
      </v-btn>
      <v-btn icon @click.stop="$emit('share')" dark><v-icon>mdi-share-variant</v-icon></v-btn>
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
</template>

<script lang="ts">
import Vue from 'vue';

export default Vue.extend({
  name: 'AppFooter',
  props: {
    isMobile: {
      type: Boolean,
      required: true,
    },
    isAirCalcPage: {
      type: Boolean,
      required: true,
    },
    isManagerPage: {
      type: Boolean,
      required: true,
    },
    isExtraPage: {
      type: Boolean,
      required: true,
    },
    showSideBtn: {
      type: Boolean,
      required: true,
    },
    enabledUndo: {
      type: Boolean,
      required: true,
    },
    enabledRedo: {
      type: Boolean,
      required: true,
    },
    isUnsaved: {
      type: Boolean,
      required: true,
    },
    tabCount: {
      type: Number,
      required: true,
    },
    isJapanese: {
      type: Boolean,
      required: true,
    },
  },
  methods: {
    scrollTop() {
      window.scroll({ top: 0, behavior: 'smooth' });
    },
  },
});
</script>

<style scoped>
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
</style>
