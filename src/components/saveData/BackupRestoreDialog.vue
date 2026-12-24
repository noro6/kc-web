<template>
  <v-dialog v-model="dialog" width="600" persistent>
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
</template>

<script lang="ts">
import Vue, { PropType } from 'vue';
import SaveData from '@/classes/saveData/saveData';
import { BackupManualMeta, ParsedBackupData, parseBackupText } from '@/classes/saveData/backupHelper';

export default Vue.extend({
  name: 'BackupRestoreDialog',
  props: {
    importShipStock: {
      type: Function as PropType<(data: string, manualMeta?: BackupManualMeta) => boolean>,
      required: true,
    },
    importItemStock: {
      type: Function as PropType<(data: string, manualMeta?: BackupManualMeta) => boolean>,
      required: true,
    },
  },
  data: () => ({
    dialog: false,
    backupData: undefined as ParsedBackupData | undefined,
    isImportSaveData: true,
    isImportShipData: true,
    isImportItemData: true,
    isImportURLData: true,
  }),
  methods: {
    async openFile(file: File | undefined): Promise<void> {
      this.backupData = undefined;
      if (!file) {
        return;
      }
      try {
        const minify = await file.text();
        this.backupData = parseBackupText(minify);
        this.dialog = true;
      } catch (error) {
        console.error(error);
        this.$emit('inform', '読み込み失敗 -バックアップデータが壊れてるか、なんか違うファイルです。', true);
      }
    },
    cancelBackup() {
      this.backupData = undefined;
      this.dialog = false;
      this.$emit('clear-file');
    },
    importBackupData() {
      const backUpData = this.backupData;
      this.backupData = undefined;
      this.dialog = false;
      this.$emit('clear-file');

      if (!backUpData) {
        return;
      }

      if (this.$route.path.endsWith('/aircalc')) {
        // ページ遷移
        this.$router.push('/');
      }

      let saveData: SaveData | undefined;

      if ((backUpData.ver ?? 0) >= 2) {
        if (this.isImportSaveData && backUpData.savedata) {
          saveData = SaveData.getInstance(backUpData.savedata);
        }
        if (backUpData.shipStock && this.isImportShipData) {
          this.importShipStock(backUpData.shipStock, {
            shipStockHasManual: backUpData.shipStockHasManual,
            manualShipUniqueIds: backUpData.manualShipUniqueIds,
          });
        }
        if (backUpData.itemStock && this.isImportItemData) {
          this.importItemStock(backUpData.itemStock, {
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
        saveData = SaveData.getInstance(backUpData as unknown as SaveData);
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

      this.$emit('inform', 'バックアップデータを復元しました。');
    },
  },
});
</script>
