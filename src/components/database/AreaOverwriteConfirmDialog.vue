<template>
  <v-dialog :value="value" @input="(v) => $emit('input', v)" transition="scroll-x-transition" width="700">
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
        <v-btn class="ml-auto" color="secondary" @click.stop="close()">{{ $t("Common.戻る") }}</v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import Vue from 'vue';
import ShipStock from '@/classes/fleet/shipStock';
import { mergeShipStockWithoutArea } from '@/classes/saveData/externalImportHelper';

export default Vue.extend({
  name: 'AreaOverwriteConfirmDialog',
  props: {
    value: {
      type: Boolean,
      required: true,
    },
  },
  data: () => ({
    readyImportShipStock: [] as ShipStock[],
  }),
  methods: {
    open(shipStock: ShipStock[]) {
      this.readyImportShipStock = shipStock;
      this.$emit('input', true);
    },
    close() {
      this.$emit('input', false);
    },
    overwriteAreaImport() {
      // 上書きして取り込み
      if (this.readyImportShipStock) {
        this.$store.dispatch('updateShipStock', this.readyImportShipStock);
        this.close();
        this.$emit('inform', '在籍艦娘データの更新が完了しました。');
      }
    },
    importWithoutArea() {
      // 札情報を無視して取り込み
      if (this.readyImportShipStock) {
        const shipStock = this.$store.state.shipStock as ShipStock[];
        mergeShipStockWithoutArea(shipStock, this.readyImportShipStock);
        this.$store.dispatch('updateShipStock', this.readyImportShipStock);
        this.close();
        this.$emit('inform', '在籍艦娘データの更新が完了しました。');
      }
    },
  },
});
</script>
