<template>
  <v-dialog v-model="dialog" width="800">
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
              :disabled="!dialog"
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
              <v-btn class="ml-auto" color="success" @click.stop="saveAndRenameCurrentData" :disabled="isNameEmpty || !dialog">
                {{ $t("Common.保存") }}
              </v-btn>
              <v-btn class="ml-4" color="secondary" @click.stop="dialog = false">{{ $t("Common.戻る") }}</v-btn>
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
            :cancelDialog="() => (dialog = false)"
          />
        </v-tab-item>
      </v-tabs-items>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import Vue, { PropType } from 'vue';
import cloneDeep from 'lodash/cloneDeep';
import UploadSaveData from '@/components/saveData/UploadSaveData.vue';
import SaveData from '@/classes/saveData/saveData';
import Const from '@/classes/const';

export default Vue.extend({
  name: 'SaveDataRenameDialog',
  components: {
    UploadSaveData,
  },
  props: {
    saveData: {
      type: Object as PropType<SaveData>,
      required: true,
    },
  },
  data: () => ({
    dialog: false,
    editedName: '',
    editedRemarks: '',
    isDirectory: false,
    selectedColor: '',
    saveDataOrder: 0,
    disabledUpload: true,
    saveDialogTab: 'save',
    fileColors: Const.FILE_COLORS,
  }),
  computed: {
    isNameEmpty(): boolean {
      return this.editedName.length <= 0;
    },
  },
  watch: {
    dialog(value: boolean) {
      if (value) {
        setTimeout(() => {
          const input = this.$refs.saveDataNameInput as { focus?: () => void };
          if (input && input.focus) {
            input.focus();
          }
        }, 150);
      }
    },
  },
  methods: {
    open(data: SaveData) {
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
      this.dialog = true;
    },
    saveAndRenameCurrentData() {
      if (this.isNameEmpty) {
        return;
      }
      this.dialog = false;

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
    changeUploadTabs(value: string) {
      if (value !== 'upload') return;

      const form = this.$refs.uploadSaveDataComp as InstanceType<typeof UploadSaveData>;
      if (form) {
        form.initControl();
      }
    },
    textFieldFocused(focusEvent: FocusEvent) {
      if (focusEvent) (focusEvent.target as HTMLInputElement).select();
    },
    inform(text: string, isError = false) {
      this.$emit('inform', text, isError);
    },
  },
});
</script>

<style scoped>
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
