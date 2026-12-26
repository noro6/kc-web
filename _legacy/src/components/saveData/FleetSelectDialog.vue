<template>
  <v-dialog v-model="dialog" width="760" @input="onDialogInput" :fullscreen="isMobile">
    <v-card class="px-5 py-3" v-if="selectableFleets.length > 1">
      <div class="d-flex mx-1 pl-2 py-1 align-center">
        <div>{{ $t("Home.艦隊選択") }}</div>
        <v-btn class="ml-auto" icon @click="closeDialog()">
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
          <v-btn class="ml-4 align-self-end" color="secondary" @click.stop="closeDialog()">{{ $t("Common.戻る") }}</v-btn>
        </template>
        <v-container v-else>
          <v-row>
            <v-col cols="6">
              <v-btn block color="primary" @click.stop="importSelectedFleet()" :disabled="!selectedAnyFleet">
                {{ $t("Common.取込") }}
              </v-btn>
            </v-col>
            <v-col cols="6">
              <v-btn block color="secondary" @click.stop="closeDialog()">{{ $t("Common.戻る") }}</v-btn>
            </v-col>
          </v-row>
        </v-container>
      </div>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import Vue, { PropType } from 'vue';
import CalcManager from '@/classes/calcManager';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import SiteSetting from '@/classes/siteSetting';

export default Vue.extend({
  name: 'FleetSelectDialog',
  props: {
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
    dialog: false,
    selectableFleets: [] as { selected: boolean; fleet: Fleet; name: string; supportTypeName: string }[],
    tempManager: undefined as undefined | CalcManager,
  }),
  computed: {
    selectedAnyFleet(): boolean {
      return this.selectableFleets.some((v) => v.selected);
    },
  },
  methods: {
    open(manager: CalcManager): boolean {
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
        this.tempManager = manager;
        this.dialog = true;
        return true;
      }
      this.selectableFleets = [];
      return false;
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
      this.$emit('select', manager);
      this.closeDialog();
    },
    closeDialog(): void {
      this.dialog = false;
      this.onDialogInput(false);
    },
    onDialogInput(val: boolean): void {
      if (!val) {
        this.tempManager = undefined;
        // 設定ダイアログを閉じると同時に保存
        this.$store.dispatch('updateSetting', this.setting);
      }
    },
  },
});
</script>

<style scoped>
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
</style>
