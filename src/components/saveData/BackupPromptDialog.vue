<template>
  <v-dialog :value="value" width="560" persistent>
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
</template>

<script lang="ts">
import Vue, { PropType } from 'vue';
import SiteSetting from '@/classes/siteSetting';
import { createDefaultBackupFileName } from '@/classes/saveData/backupHelper';

export default Vue.extend({
  name: 'BackupPromptDialog',
  props: {
    value: {
      type: Boolean,
      required: true,
    },
    isMobile: {
      type: Boolean,
      required: true,
    },
    setting: {
      type: Object as PropType<SiteSetting>,
      required: true,
    },
  },
  data: () => ({
    promptBackupFileName: '',
  }),
  watch: {
    value(val: boolean) {
      if (val) {
        this.promptBackupFileName = createDefaultBackupFileName();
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
  methods: {
    textFieldFocused(focusEvent: FocusEvent) {
      if (focusEvent) (focusEvent.target as HTMLInputElement).select();
    },
    skipBackupPrompt() {
      this.setting.lastBackupPromptAt = Date.now();
      this.$store.dispatch('updateSetting', this.setting);
      this.$emit('input', false);
    },
    backupNowFromPrompt() {
      this.$emit('download-backup', this.promptBackupFileName);
      this.$emit('input', false);
    },
  },
});
</script>
