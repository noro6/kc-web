<template>
  <div>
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
  </div>
</template>

<script lang="ts">
import Vue from 'vue';
import TabSync from '@/classes/tabSync';

export default Vue.extend({
  name: 'TabSyncNotice',
  data: () => ({
    tabSyncNotice: false,
    tabSyncDismissed: false,
    tabSyncHelpDialog: false,
    unsubscribeTabSync: undefined as undefined | (() => void),
  }),
  mounted() {
    this.unsubscribeTabSync = TabSync.subscribe((scope) => {
      // 編成データの保存だけを通知する。所持データや設定の更新では出さない
      // 他タブの自動保存のたびに出し直すと邪魔なので、一度閉じたら再読み込みまで出さない
      if (scope === 'savedata' && !this.tabSyncDismissed) {
        this.tabSyncNotice = true;
      }
    });
  },
  beforeDestroy() {
    if (this.unsubscribeTabSync) {
      this.unsubscribeTabSync();
    }
  },
  methods: {
    reloadForTabSync() {
      window.location.reload();
    },
    dismissTabSyncNotice() {
      this.tabSyncNotice = false;
      this.tabSyncHelpDialog = false;
      this.tabSyncDismissed = true;
    },
  },
});
</script>
