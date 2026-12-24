<template>
  <v-dialog v-model="dialog" width="600" scrollable>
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
        <v-btn color="secondary" @click="dialog = false">{{ $t("Common.閉じる") }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import Vue from 'vue';
import ReleaseNoteList from '@/components/common/ReleaseNoteList.vue';
import ReleaseNoteManager, { ReleaseNote } from '@/classes/releaseNote';

export default Vue.extend({
  name: 'ReleaseNoteDialog',
  components: {
    ReleaseNoteList,
  },
  props: {
    isJapanese: {
      type: Boolean,
      required: true,
    },
  },
  data: () => ({
    dialog: false,
    unreadReleases: [] as ReleaseNote[],
  }),
  methods: {
    async checkAndOpen(firstVisitedAt: number, isBlocked: () => boolean): Promise<void> {
      // 他の通知と重ならないよう、出ている場合は既読にせず次回へ回す
      if (isBlocked()) {
        return;
      }

      const releases = await ReleaseNoteManager.fetchReleases(this.$store.state.siteVersion);
      if (!releases.length || isBlocked()) {
        return;
      }

      const unread = ReleaseNoteManager.getUnreadReleases(releases, firstVisitedAt);
      ReleaseNoteManager.markAsRead(releases[0].tag);
      if (unread.length) {
        this.unreadReleases = unread;
        this.dialog = true;
      }
    },
  },
});
</script>
