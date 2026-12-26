<template>
  <v-card class="my-2 px-1 py-2">
    <div class="d-flex pb-1">
      <div class="pl-2 align-self-center">{{ $t("Fleet.自艦隊") }}</div>
      <v-spacer />
      <v-tooltip bottom color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-btn icon @click="handleSyncCurrentData" v-bind="attrs" v-on="on">
            <v-icon>mdi-database-sync</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Fleet.現在の登録情報に置き換え") }}</span>
      </v-tooltip>
      <v-tooltip bottom color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-btn icon @click="optimizeFighterSlot()" v-bind="attrs" v-on="on">
            <v-icon>mdi-refresh-auto</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Fleet.戦闘機スロットを最適化") }}</span>
      </v-tooltip>
      <v-tooltip bottom color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-btn icon @click="showBulkUpdateDialog()" v-bind="attrs" v-on="on">
            <v-icon>mdi-wrench</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Common.一括設定") }}</span>
      </v-tooltip>
      <v-tooltip bottom color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-btn icon @click="resetFleetAll" v-bind="attrs" v-on="on">
            <v-icon>mdi-trash-can-outline</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Fleet.全艦隊リセット") }}</span>
      </v-tooltip>
      <v-tooltip bottom color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-btn icon @click="captureFleet" v-bind="attrs" v-on="on">
            <v-icon>mdi-camera</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Common.スクリーンショットを保存") }}</span>
      </v-tooltip>
      <v-tooltip bottom color="black">
        <template v-slot:activator="{ on, attrs }">
          <v-btn icon @click="handleMinimize(true)" v-bind="attrs" v-on="on">
            <v-icon>mdi-minus</v-icon>
          </v-btn>
        </template>
        <span>{{ $t("Common.最小化") }}</span>
      </v-tooltip>
    </div>
    <v-divider />
    <div class="d-flex align-center flex-wrap mx-2">
      <v-menu v-model="levelMenu" :close-on-content-click="false" @input="onLevelMenuToggle">
        <template v-slot:activator="{ on, attrs }">
          <div class="admin-level mt-5 mr-2" v-bind="attrs" v-on="on" v-ripple="{ class: 'info--text' }">
            <v-text-field type="number" dense hide-details :label="$t('Fleet.司令部Lv')" v-model.number="fleetInfo.admiralLevel" readonly />
          </div>
        </template>
        <v-card class="pa-5">
          <v-text-field class="form-input" v-model.number="level" max="120" min="1" hide-details type="number" :label="$t('Fleet.司令部Lv')" />
        </v-card>
      </v-menu>
      <div class="mr-2 mt-5 d-none d-sm-block">
        <v-select
          class="form-input"
          :label="$t('Common.陣形')"
          v-model="fleetInfo.mainFleet.formation"
          :items="formations"
          hide-details
          dense
          @change="changedFormation(fleetInfo.mainFleet.formation)"
        />
      </div>
      <div class="mr-1 mt-5">
        <v-select
          class="fleet-type-input"
          :label="$t('Fleet.艦隊形式')"
          v-model="fleetInfo.fleetType"
          :items="fleetTypes"
          hide-details
          dense
          @change="changedInfo"
        />
      </div>
      <div class="mt-5 d-none d-sm-block" v-if="fleetInfo.isUnion">
        <v-checkbox :label="$t('Fleet.12隻表示')" dense hide-details v-model="show12" @change="changedShow12" />
      </div>
    </div>
    <v-tabs class="px-2 mt-1 fleet-tabs-container" v-model="tab" center-active show-arrows @change="changedTab">
      <v-tab
        v-for="i in fleetCount"
        :key="i"
        :href="`#fleet${i - 1}`"
        class="fleet-tab"
        :draggable="tab === `fleet${i - 1}`"
        @dragover.prevent
        @drop.stop="dropItem($event)"
        @dragleave.stop="dragLeave($event)"
        @dragenter.stop="dragEnter($event)"
        @dragstart.stop="dragStart($event)"
        @dragend.stop="dragEnd($event)"
        v-show="!isShow12 || i !== 2"
      >
        <span class="d-flex align-center">
          <span>{{ fleetTabLabel(i) }}</span>
          <v-tooltip v-if="canEditFleetName(i)" bottom color="black">
            <template v-slot:activator="{ on, attrs }">
              <v-icon
                small
                class="fleet-name-edit"
                v-bind="attrs"
                v-on="on"
                @click.stop.prevent="openFleetNameDialog(i - 1)"
                @mousedown.stop
              >mdi-pencil</v-icon>
            </template>
            <span>{{ $t("Fleet.艦隊名を編集") }}</span>
          </v-tooltip>
        </span>
      </v-tab>
      <v-btn v-if="fleetCount < 28" large text tile @click="createNewFleet" class="btn-create-feet">{{ $t("Fleet.艦隊追加") }}</v-btn>
      <v-tab href="#gkcoi" @click="initializeOutput()">{{ $t("Fleet.画像出力") }}</v-tab>
    </v-tabs>
    <v-divider class="mx-2" />
    <div v-if="scoutError[0]" class="mx-2 mt-1">
      <v-alert class="ma-0 body-2 py-1" dense outlined type="warning">{{ scoutError[0] }}</v-alert>
    </div>
    <div v-if="scoutError[1]" class="mx-2 mt-1">
      <v-alert class="ma-0 body-2 py-1" dense outlined type="info">{{ scoutError[1] }}</v-alert>
    </div>
    <v-tabs-items v-model="tab" :touchless="true">
      <v-tab-item
        v-for="(fleet, i) in fleetInfo.fleets"
        :key="i"
        :value="`fleet${i}`"
        class="fleet-container"
        :class="{ captured: capturing, 'is-2line': is2Line }"
      >
        <div class="d-flex align-center mx-2 mt-1">
          <template v-if="isShow12 && i === 0">
            <div class="primary--text font-weight-bold mr-3">{{ $t("Fleet.主力艦隊") }}</div>
            <div v-if="(unionErrors[0] && unionErrors[0].length) || (specialAttackWarnings[0] && specialAttackWarnings[0].length)" class="flex-grow-1">
              <v-alert v-if="unionErrors[0] && unionErrors[0].length" class="ma-0 py-1 pl-3 body-2 mb-1" dense outlined type="error">{{ unionErrors[0] }}</v-alert>
              <v-alert
                v-if="specialAttackWarnings[0] && specialAttackWarnings[0].length"
                class="ma-0 py-1 pl-3 body-2 mb-1"
                :class="{ 'mt-1': unionErrors[0] && unionErrors[0].length }"
                dense
                outlined
                type="warning"
              >{{ specialAttackWarnings[0] }}</v-alert>
            </div>
          </template>
          <div v-else-if="(unionErrors[i] && unionErrors[i].length) || (specialAttackWarnings[i] && specialAttackWarnings[i].length)" class="flex-grow-1">
            <v-alert v-if="unionErrors[i] && unionErrors[i].length" class="ma-0 py-1 pl-3 body-2 mb-1" dense outlined type="error">{{ unionErrors[i] }}</v-alert>
            <v-alert
              v-if="specialAttackWarnings[i] && specialAttackWarnings[i].length"
              class="ma-0 py-1 pl-3 body-2 mb-1"
              :class="{ 'mt-1': unionErrors[i] && unionErrors[i].length }"
              dense
              outlined
              type="warning"
            >{{ specialAttackWarnings[i] }}</v-alert>
          </div>
        </div>
        <!-- 連合艦隊かつ12隻表示じゃないか、もしくは第2艦隊以外 -->
        <fleet-component
          v-if="i !== 1 || !isShow12"
          v-model="fleetInfo.fleets[i]"
          :index="i"
          :handle-show-ship-list="showShipList"
          :handle-show-batch-ship-list="showBatchShipList"
          :handle-show-item-list="showItemList"
          :handle-show-batch-item-list="showBatchItemList"
          :handle-auto-equip="autoEquipShip"
          :handle-show-temp-ship-list="showTempShipList"
          :handle-show-temp-fleet-list="showTempFleetList"
          :handle-show-item-preset="showItemPreset"
          :handle-create-tray="createTray"
          :union-fleet="fleetInfo.unionFleet"
          :is-union="fleetInfo.isUnion"
          :admiral-lv="fleetInfo.admiralLevel"
          :handle-remove-fleet="removeFleet"
          :handle-area-tag-updated="updateFleetAreaTag"
          @input="changedInfo"
        ></fleet-component>
        <template v-if="isShow12 && i === 0">
          <!-- タブが第1艦隊かつ12隻表示かつ連合艦隊 -->
          <v-divider class="mt-2" />
          <div class="d-flex align-center mx-2 mt-1">
            <div class="success--text font-weight-bold mr-3">{{ $t("Fleet.随伴艦隊") }}</div>
            <div v-if="(unionErrors[1] && unionErrors[1].length) || (specialAttackWarnings[1] && specialAttackWarnings[1].length)" class="flex-grow-1 mb-1">
              <v-alert v-if="unionErrors[1] && unionErrors[1].length" class="ma-0 py-1 pl-3 body-2" dense outlined type="error">{{ unionErrors[1] }}</v-alert>
              <v-alert
                v-if="specialAttackWarnings[1] && specialAttackWarnings[1].length"
                class="ma-0 py-1 pl-3 body-2"
                :class="{ 'mt-1': unionErrors[1] && unionErrors[1].length }"
                dense
                outlined
                type="warning"
              >{{ specialAttackWarnings[1] }}</v-alert>
            </div>
          </div>
          <fleet-component
            v-model="fleetInfo.fleets[1]"
            :index="1"
            :handle-show-ship-list="showShipList"
            :handle-show-batch-ship-list="showBatchShipList"
            :handle-show-item-list="showItemList"
            :handle-show-batch-item-list="showBatchItemList"
            :handle-auto-equip="autoEquipShip"
            :handle-show-temp-ship-list="showTempShipList"
            :handle-show-temp-fleet-list="showTempFleetList"
            :handle-show-item-preset="showItemPreset"
            :handle-create-tray="createTray"
            :union-fleet="fleetInfo.unionFleet"
            :is-union="fleetInfo.isUnion"
            :admiral-lv="fleetInfo.admiralLevel"
            :handle-remove-fleet="removeFleet"
            :handle-area-tag-updated="updateFleetAreaTag"
            @input="changedInfo"
          ></fleet-component>
        </template>
      </v-tab-item>
      <v-tab-item value="gkcoi" class="pa-2">
        <div class="d-flex flex-wrap">
          <div class="gkcoi-select mr-3 my-1">
            <v-select :items="gkcoiThemes" dense hide-details v-model="gkcoiTheme" outlined label="Theme" />
          </div>
          <div class="gkcoi-select mr-3 my-1">
            <v-select :items="gkcoiLangs" dense hide-details v-model="gkcoiLang" outlined label="Languages" />
          </div>
          <div class="d-flex mr-3 my-1 flex-wrap">
            <v-checkbox
              v-for="(check, i) in gkcoiOutputTarget"
              :key="i"
              :label="$t('Fleet.第x艦隊', { number: i + 1 })"
              dense
              hide-details
              v-model="gkcoiOutputTarget[i]"
              class="mr-3"
              :error="invalidExportTargets"
            />
          </div>
        </div>
        <div class="d-flex">
          <div class="my-1 mr-3">
            <v-btn @click="generateImage()" color="teal" :dark="enabledOutput && !invalidExportTargets" :disabled="!enabledOutput || invalidExportTargets">
              {{ $t("Common.出力") }}
            </v-btn>
          </div>
          <div class="my-1" v-if="generatedCanvas">
            <v-btn @click="saveImage()" color="success"><v-icon small>mdi-content-save</v-icon>{{ $t("Common.保存") }}</v-btn>
            <a class="d-none" id="gkcoi-download">download</a>
          </div>
        </div>
        <div v-if="generatingImage">
          <div class="d-flex justify-center">
            <v-progress-circular size="100" width="4" color="secondary" indeterminate></v-progress-circular>
          </div>
        </div>
        <div v-if="generateError">
          <v-alert border="left" outlined type="error">
            <div>Error</div>
            <div class="caption">{{ generateError }}</div>
          </v-alert>
        </div>
        <div id="image-area" class="mt-3"></div>
        <div class="d-flex">
          <v-btn class="ml-auto" href="https://github.com/Nishisonic/gkcoi/" target="_blank"> <v-icon>mdi-github</v-icon>Nishisonic/gkcoi </v-btn>
        </div>
      </v-tab-item>
    </v-tabs-items>
    <v-dialog v-model="shipListDialog" transition="scroll-x-transition" :width="shipDialogWidth" @input="toggleShipListDialog" :fullscreen="isMobile">
      <ship-list ref="shipList" :handle-decide-ship="putShip" :handle-close="closeDialog" :handle-change-width="changeShipWidth" />
    </v-dialog>
    <v-dialog v-model="itemListDialog" transition="scroll-x-transition" :width="itemDialogWidth" @input="toggleItemListDialog" :fullscreen="isMobile">
      <item-list ref="itemList" :handle-equip-item="equipItem" :handle-close="closeDialog" :handle-change-width="changeWidth" />
    </v-dialog>
    <v-dialog v-model="tempShipListDialog" transition="scroll-x-transition" width="900" :fullscreen="isMobile">
      <v-card v-if="tempShipListDialog">
        <div class="d-flex pb-1 px-2 pt-2">
          <div class="align-self-center ml-3">{{ $t("Fleet.艦娘クリップボード") }}</div>
          <v-spacer />
          <v-btn icon @click="tempShipListDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider />
        <div class="pa-3">
          <div class="temp-ship-view" v-if="!tempShip.isEmpty">
            <v-card class="temp-ship">
              <div class="d-flex ml-1">
                <div class="align-self-center">
                  <v-img :src="`./img/ship/banner/${tempShip.data.id}.png`" height="30" width="120" />
                </div>
                <div class="align-self-center ml-1 flex-grow-1">
                  <div class="d-flex">
                    <div class="caption blue--text">Lv {{ tempShip.level }}</div>
                    <div class="caption ml-2">{{ $t("Common.制空") }} {{ tempShip.fullAirPower }}</div>
                  </div>
                  <div class="d-flex flex-grow-1">
                    <div class="temp-ship-name">{{ getShipName(tempShip.data) }}</div>
                  </div>
                </div>
              </div>
              <v-divider class="mb-1" />
              <div v-for="(item, i) in tempShip.items.concat(tempShip.exItem)" :key="`tempItem${i}`" class="temp-item">
                <div class="caption temp-slot">
                  <span :class="{ 'text--secondary': item.fullSlot < 1 }">{{ item.fullSlot }}</span>
                </div>
                <div class="item-img">
                  <v-img v-if="item.data.iconTypeId > 0" :src="`./img/type/icon${item.data.iconTypeId}.png`" height="30" width="30" />
                </div>
                <div class="temp-ship-item-name">{{ getItemName(item.data.name) }}</div>
                <div class="item-remodel" v-if="item.remodel">
                  <v-icon x-small color="teal accent-4">mdi-star</v-icon>
                  <span class="teal--text text--accent-4">{{ item.remodel }}</span>
                </div>
              </div>
            </v-card>
            <div>
              <v-btn color="primary" :disabled="!enabledPushTempShip" @click="pushTempShip()">
                <v-icon>mdi-clipboard-arrow-down</v-icon>{{ $t("Fleet.クリップボードへ追加") }}
              </v-btn>
            </div>
          </div>
          <v-divider class="mt-3 mb-2" v-if="!tempShip.isEmpty" />
          <div class="d-flex ml-2 mb-2">
            <div class="align-self-center d-flex">
              <div class="body-2 align-self-end">{{ $t("Fleet.クリップボード") }}</div>
              <div class="ml-3 align-self-end caption" v-if="tempShipList.length">※ {{ $t("Fleet.クリックで展開") }}</div>
            </div>
            <div class="ml-auto">
              <v-btn color="error" :disabled="!tempShipList.length" @click="resetTempShipList()">
                <v-icon>mdi-trash-can-outline</v-icon>{{ $t("Common.リセット") }}
              </v-btn>
            </div>
          </div>
          <div class="temp-ship-list">
            <v-card class="temp-ship" v-ripple="{ class: 'info--text' }" v-for="(temp, i) in tempShipList" :key="`tempShip${i}`" @click="popTempShip(temp)">
              <div class="d-flex ml-1 preset-header">
                <div class="align-self-center">
                  <v-img :src="`./img/ship/banner/${temp.data.id}.png`" height="30" width="120" />
                </div>
                <div class="align-self-center ml-1 flex-grow-1">
                  <div class="d-flex">
                    <div class="caption blue--text">Lv {{ temp.level }}</div>
                    <div class="caption ml-2">{{ $t("Common.制空") }} {{ temp.fullAirPower }}</div>
                  </div>
                  <div class="d-flex flex-grow-1">
                    <div class="temp-ship-name">{{ getShipName(temp.data) }}</div>
                  </div>
                </div>
              </div>
              <div class="delete-button">
                <v-btn icon @click.stop="deleteTempShip(i)">
                  <v-icon>mdi-trash-can-outline</v-icon>
                </v-btn>
              </div>
              <v-divider class="mb-1" />
              <div v-for="(item, j) in temp.items.concat(temp.exItem)" :key="`tempShip${i}item${j}`" class="temp-item">
                <div class="caption temp-slot">
                  <span :class="{ 'text--secondary': item.fullSlot < 1 }">{{ item.fullSlot }}</span>
                </div>
                <div class="item-img">
                  <v-img v-if="item.data.iconTypeId > 0" :src="`./img/type/icon${item.data.iconTypeId}.png`" height="30" width="30" />
                </div>
                <div class="temp-ship-item-name">{{ getItemName(item.data.name) }}</div>
                <div class="item-remodel" v-if="item.remodel">
                  <v-icon x-small color="teal accent-4">mdi-star</v-icon>
                  <span class="teal--text text--accent-4">{{ item.remodel }}</span>
                </div>
              </div>
            </v-card>
          </div>
        </div>
      </v-card>
    </v-dialog>
    <v-dialog v-model="tempFleetListDialog" transition="scroll-x-transition" width="900" :fullscreen="isMobile">
      <v-card v-if="tempFleetListDialog">
        <div class="d-flex pb-1 px-2 pt-2">
          <div class="align-self-center ml-3">{{ $t("Fleet.艦隊クリップボード") }}</div>
          <v-spacer />
          <v-btn icon @click="tempFleetListDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider />
        <div class="pa-3">
          <div v-if="tempFleet.ships.some((v) => !v.isEmpty)" class="px-2">
            <v-card class="px-2 pt-2 pb-1 my-2">
              <div class="caption">{{ $t("Fleet.現在の艦隊") }}</div>
              <div class="d-flex flex-wrap">
                <div v-for="(ship, i) in tempFleet.ships" :key="`ship_${i}`">
                  <div v-if="ship.data.id" class="mr-1">
                    <div>
                      <v-img :src="`./img/ship/banner/${ship.data.id}.png`" height="30" width="120" />
                    </div>
                    <div class="d-flex">
                      <div v-for="(item, j) in ship.items.concat(ship.exItem)" :key="`ship${i}_item${j}`">
                        <v-img v-if="item.data.iconTypeId > 0 && j <= 4" :src="`./img/type/icon${item.data.iconTypeId}.png`" height="24" width="24" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </v-card>
            <v-btn color="primary" :disabled="!enabledPushTempFleet" @click="pushTempFleet">
              <v-icon>mdi-clipboard-arrow-down</v-icon>{{ $t("Fleet.クリップボードへ追加") }}
            </v-btn>
          </div>
          <v-divider class="mt-3 mb-2" v-if="tempFleet.ships.some((v) => !v.isEmpty)" />
          <div class="d-flex flex-wrap ml-2 mb-2">
            <div class="align-self-center d-flex">
              <div class="body-2 align-self-end">{{ $t("Fleet.クリップボード") }}</div>
              <div class="ml-3 align-self-end caption" v-if="tempFleetList.length">※ {{ $t("Fleet.クリックで展開") }}</div>
            </div>
            <div class="ml-auto">
              <v-btn color="success" class="mr-2" @click="loadDeckBuilderDialog = true">
                <v-icon>mdi-code-json</v-icon>{{ $t("Fleet.デッキビルダー読込") }}
              </v-btn>
              <v-btn color="error" :disabled="!tempFleetList.length" @click="resetTempFleetList">
                <v-icon>mdi-trash-can-outline</v-icon>{{ $t("Common.リセット") }}
              </v-btn>
            </div>
          </div>
          <div class="temp-fleet-list px-2">
            <v-card
              class="my-2 pl-2 pb-1"
              v-ripple="{ class: 'info--text' }"
              v-for="(temp, i) in tempFleetList"
              :key="`tempFleet_${i}`"
              @click="popTempFleet(temp)"
            >
              <div class="d-flex">
                <div class="caption align-self-center">#{{ i + 1 }}</div>
                <div class="ml-auto">
                  <v-btn small icon @click.stop="deleteTempFleet(i)">
                    <v-icon small>mdi-trash-can-outline</v-icon>
                  </v-btn>
                </div>
              </div>
              <div class="d-flex flex-wrap">
                <div v-for="(ship, j) in temp.ships" :key="`fleet${i}_ship_${j}`" class="mr-1">
                  <div v-if="ship.data.id">
                    <div>
                      <v-img :src="`./img/ship/banner/${ship.data.id}.png`" height="30" width="120" />
                    </div>
                    <div class="d-flex">
                      <div v-for="(item, k) in ship.items.concat(ship.exItem)" :key="`fleet${i}_ship${j}_item${k}`">
                        <v-img v-if="item.data.iconTypeId > 0 && k <= 4" :src="`./img/type/icon${item.data.iconTypeId}.png`" height="24" width="24" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </v-card>
          </div>
        </div>
      </v-card>
    </v-dialog>
    <v-dialog v-model="loadDeckBuilderDialog" transition="scroll-x-transition" width="620">
      <v-card class="pa-6">
        <div class="body-2 mb-3">
          {{ $t("Fleet.艦隊クリップボードにデッキビルダー形式の艦隊データを直接追加することができます。") }}
        </div>
        <v-textarea
          v-model.trim="tempDeckBuilder"
          :label="`${$t('Home.デッキビルダー形式データ')}`"
          placeholder="{'f1':{'s1':{'id':323,'lv':175... }"
          dense
          outlined
          hide-details
          @input="tempDeckBuilderError = false"
          :error="tempDeckBuilderError"
        />
        <div class="d-flex mt-3">
          <v-btn class="ml-auto" color="success" :disabled="!tempDeckBuilder" @click.stop="readTempDeckBuilder">{{ $t("Common.実行") }}</v-btn>
        </div>
      </v-card>
    </v-dialog>
    <v-dialog v-model="bulkUpdateDialog" transition="scroll-x-transition" width="640" @input="onBulkUpdateDialogToggle" :fullscreen="isMobile">
      <v-card>
        <div class="d-flex pt-2 pb-1 pr-2">
          <div class="align-self-center ml-3">{{ $t("Common.一括設定") }}</div>
          <v-spacer />
          <v-btn icon @click="closeBulkUpdateDialog()">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider />
        <div class="px-2 px-sm-4 pt-2 pb-5">
          <div>
            <div class="d-flex">
              <div class="caption">{{ $t("Common.適用対象") }}</div>
              <div class="header-divider" />
            </div>
            <div class="caption">{{ $t("Common.選択されている艦隊の全艦娘に対し、下記の設定を適用します。") }}</div>
            <div class="d-flex flex-wrap">
              <v-checkbox :label="$t('Fleet.全艦隊')" class="mx-2" dense hide-details @click="toggleBulkTarget" v-model="isBulkUpdateTargetAll" readonly />
              <v-checkbox
                v-for="(check, i) in bulkUpdateTarget"
                :key="i"
                :label="$t(`Fleet.第x艦隊`, { number: i + 1 })"
                dense
                hide-details
                v-model="bulkUpdateTarget[i]"
                class="mx-2"
              />
            </div>
          </div>
          <div class="d-flex mt-6">
            <div class="caption">Lv</div>
            <div class="header-divider" />
          </div>
          <div class="d-flex flex-wrap align-end justify-space-between">
            <v-btn outlined @click.stop="setShipLevel(1)" color="grey">Lv1</v-btn>
            <v-btn outlined @click.stop="setShipLevel(50)" color="primary">Lv50</v-btn>
            <v-btn outlined @click.stop="setShipLevel(80)" color="teal">Lv80</v-btn>
            <v-btn outlined @click.stop="setShipLevel(99)" color="teal">Lv99</v-btn>
            <v-btn outlined @click.stop="setShipLevel(maxLevel)" color="red lighten-2">Lv{{ maxLevel }}</v-btn>
            <div class="d-flex align-end ml-6">
              <div class="ship-level-input">
                <v-text-field v-model.number="allShipLevel" :max="maxLevel" min="1" hide-details type="number" />
              </div>
              <v-btn @click.stop="setShipLevel(allShipLevel)" color="success">{{ $t("Common.適用") }} </v-btn>
            </div>
          </div>
          <div class="d-flex mt-6">
            <div class="caption">{{ $t("Common.リセット") }}</div>
            <div class="header-divider" />
          </div>
          <v-container>
            <v-row>
              <v-col cols="4">
                <v-btn block outlined @click="resetFleetLuck()">{{ $t("Common.運改修") }}</v-btn>
              </v-col>
              <v-col cols="4">
                <v-btn block outlined @click="resetFleetHP()">{{ $t("Database.耐久改修") }}</v-btn>
              </v-col>
              <v-col cols="4">
                <v-btn block outlined @click="resetFleetAsw()">{{ $t("Database.対潜改修") }}</v-btn>
              </v-col>
            </v-row>
          </v-container>
          <div class="d-flex mt-6">
            <div class="caption">{{ $t("Common.熟練度") }}</div>
            <div class="header-divider" />
          </div>
          <div class="d-flex flex-wrap justify-space-between">
            <div v-for="i in 9" :key="i - 1" v-ripple class="level-list-item" @click="setLevel(i - 1)" @keypress.enter="setLevel(i - 1)">
              <v-img :src="`./img/util/prof${i - 1}.png`" width="18" height="24" />
              <span class="level-list-value">{{ getLevelValue(i - 1) }}</span>
            </div>
            <v-btn color="success" outlined @click="setMaxLevelOnlyFighter">{{ $t("Common.戦闘機のみ最大") }}</v-btn>
          </div>
          <div class="d-flex mt-8">
            <div class="caption">{{ $t("Common.改修値") }}</div>
            <div class="header-divider" />
          </div>
          <div class="d-flex flex-wrap justify-space-between">
            <div v-for="i in 11" :key="i" class="remodel-list-item" v-ripple @click="setRemodel(i - 1)" @keypress.enter="setRemodel(i - 1)">
              <v-icon small color="teal accent-4">mdi-star</v-icon>
              <span class="teal--text text--accent-4">{{ i - 1 }}</span>
            </div>
          </div>
          <div class="d-flex mt-8">
            <div class="caption">{{ $t("Common.艦載機搭載数") }}</div>
            <div class="header-divider" />
          </div>
          <div class="d-flex flex-wrap">
            <div class="flex-grow-1 mx-2 mt-3">
              <v-tooltip bottom color="black" :disabled="isNotJapanese">
                <template v-slot:activator="{ on, attrs }">
                  <v-btn v-bind="attrs" v-on="on" outlined @click="setSlot(1)" block color="red">{{ $t("ItemList.x機", { number: 1 }) }}</v-btn>
                </template>
                <div class="body-2">
                  <div><span class="red--text">制空権喪失</span>において、stage1被撃墜数が0となる最大機数</div>
                </div>
              </v-tooltip>
            </div>
            <div class="flex-grow-1 mx-2 mt-3">
              <v-tooltip bottom color="black" :disabled="isNotJapanese">
                <template v-slot:activator="{ on, attrs }">
                  <v-btn v-bind="attrs" v-on="on" outlined @click="setSlot(2)" block color="orange darken-4">{{ $t("ItemList.x機", { number: 2 }) }}</v-btn>
                </template>
                <div class="body-2">
                  <div><span class="orange--text">航空劣勢</span>において、stage1被撃墜数が0となる最大機数</div>
                </div>
              </v-tooltip>
            </div>
            <div class="flex-grow-1 mx-2 mt-3">
              <v-tooltip bottom color="black" :disabled="isNotJapanese">
                <template v-slot:activator="{ on, attrs }">
                  <v-btn v-bind="attrs" v-on="on" outlined @click="setSlot(3)" block color="yellow darken-4">{{ $t("ItemList.x機", { number: 3 }) }}</v-btn>
                </template>
                <div class="body-2">
                  <div><span class="yellow--text">航空拮抗</span>において、stage1被撃墜数が0となる最大機数</div>
                </div>
              </v-tooltip>
            </div>
            <div class="flex-grow-1 mx-2 mt-3">
              <v-tooltip bottom color="black" :disabled="isNotJapanese">
                <template v-slot:activator="{ on, attrs }">
                  <v-btn v-bind="attrs" v-on="on" outlined @click="setSlot(5)" block color="light-green">{{ $t("ItemList.x機", { number: 5 }) }}</v-btn>
                </template>
                <div class="body-2">
                  <div><span class="light-green--text">航空優勢</span>において、stage1被撃墜数が0となる最大機数</div>
                </div>
              </v-tooltip>
            </div>
            <div class="flex-grow-1 mx-2 mt-3">
              <v-tooltip bottom color="black" :disabled="isNotJapanese">
                <template v-slot:activator="{ on, attrs }">
                  <v-btn v-bind="attrs" v-on="on" outlined @click="setSlot(17)" block color="success">{{ $t("ItemList.x機", { number: 17 }) }}</v-btn>
                </template>
                <div class="body-2">
                  <div><span class="success--text">制空権確保</span>において、stage1被撃墜数が0となる最大機数</div>
                </div>
              </v-tooltip>
            </div>
            <div class="flex-grow-1 mx-2 mt-3">
              <v-btn outlined @click="resetSlot" block>{{ $t("Common.初期値") }}</v-btn>
            </div>
          </div>
        </div>
      </v-card>
    </v-dialog>
    <v-dialog v-model="itemPresetDialog" transition="scroll-x-transition" width="600" :fullscreen="isMobile">
      <item-preset-component
        v-if="itemPresetDialog"
        v-model="tempShip"
        :handle-expand-item-preset="expandItemPreset"
        :handle-close="closeDialog"
        :is-mobile="isMobile"
      ></item-preset-component>
    </v-dialog>
    <v-dialog v-model="fleetNameDialog" width="400">
      <v-card class="pa-4">
        <v-text-field
          v-model.trim="fleetNameDraft"
          dense
          outlined
          :counter="12"
          maxlength="12"
          :label="$t('Fleet.艦隊名')"
          @keydown.enter.prevent="commitFleetName"
          ref="fleetNameInput"
        />
        <div class="caption text--secondary">{{ $t("Fleet.空欄にすると「第n艦隊」に戻ります。") }}</div>
        <div class="d-flex mt-4">
          <v-btn class="ml-auto" color="primary" @click="commitFleetName">{{ $t("Common.OK") }}</v-btn>
          <v-btn class="ml-3" color="secondary" @click="fleetNameDialog = false">{{ $t("Common.戻る") }}</v-btn>
        </div>
      </v-card>
    </v-dialog>
    <v-dialog v-model="autoEquipDialog" content-class="auto-equip-dialog" width="600" scrollable :fullscreen="isMobile">
      <v-card class="auto-equip-card">
        <div class="auto-equip-head">
          <v-icon class="auto-equip-head-icon" color="blue lighten-1">mdi-robot</v-icon>
          <div class="auto-equip-title">{{ $t("Fleet.自動搭載") }}<span class="auto-equip-provisional">{{ $t("Fleet.自動搭載仮") }}</span></div>
          <v-btn class="auto-equip-close" icon @click="autoEquipDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider class="auto-equip-divider" />
        <div class="auto-equip-body">
        <div class="auto-equip-lead">{{ $t("Fleet.自動搭載説明") }}</div>
        <div class="auto-equip-section">
          <div class="auto-equip-section-label">{{ $t("Fleet.自動搭載の目標") }}</div>
          <v-radio-group
            v-model="autoEquipGoalId"
            class="auto-equip-goal-radios"
            row
            dense
            hide-details
            @change="autoEquipGoalPicked = true"
          >
            <v-radio
              v-for="goal in autoEquipGoalItems"
              :key="goal.id"
              :label="goal.text"
              :value="goal.id"
            />
          </v-radio-group>
        </div>
        <div class="auto-equip-section">
          <div class="auto-equip-section-label">{{ $t("Fleet.特殊攻撃") }}</div>
          <div class="auto-equip-attack-fields">
            <div class="auto-equip-attack-field" :class="{ 'is-disabled': !autoEquipDayOptions.length }">
              <div class="auto-equip-attack-caption">
                <v-icon small color="orange lighten-1">mdi-white-balance-sunny</v-icon>
                <span>{{ $t("Fleet.昼戦特殊攻撃") }}</span>
              </div>
              <v-select
                :value="activeDayAttack"
                class="auto-equip-select"
                :items="autoEquipDayItems"
                item-value="id"
                item-text="text"
                dense
                outlined
                hide-details
                :error="autoEquipUnmet.day"
                :disabled="!autoEquipDayOptions.length"
                :menu-props="{ offsetY: true, maxHeight: 320 }"
                @change="setAutoEquipDayAttack"
              />
            </div>
            <div class="auto-equip-attack-field" :class="{ 'is-disabled': !autoEquipNightOptions.length }">
              <div class="auto-equip-attack-caption">
                <v-icon small color="blue lighten-1">mdi-weather-night</v-icon>
                <span>{{ $t("Fleet.夜間特殊攻撃") }}</span>
              </div>
              <v-select
                :value="activeNightAttack"
                class="auto-equip-select"
                :items="autoEquipNightItems"
                item-value="id"
                item-text="text"
                dense
                outlined
                hide-details
                :error="autoEquipUnmet.night"
                :disabled="!autoEquipNightOptions.length"
                :menu-props="{ offsetY: true, maxHeight: 320 }"
                @change="setAutoEquipNightAttack"
              />
            </div>
          </div>
        </div>
        <div class="auto-equip-section">
          <div class="auto-equip-speed" :class="{ 'is-disabled': !autoEquipSpeedOptions.length }">
            <div class="auto-equip-attack-caption">
              <v-img class="auto-equip-inline-icon" :src="autoEquipIcon(19)" height="20" width="20" />
              <span>{{ $t("Common.速力") }}</span>
            </div>
            <v-radio-group
              :value="activeSpeed"
              class="auto-equip-speed-radios"
              row
              dense
              hide-details
              :error="autoEquipUnmet.speed"
              @change="setAutoEquipSpeed"
            >
              <v-radio :label="$t('Fleet.指定なし')" value="" />
              <v-radio
                v-for="choice in autoEquipSpeedChoices"
                :key="choice.id"
                :label="$t(choice.labelKey)"
                :value="choice.id"
                :disabled="!speedChoiceEnabled(choice.id)"
              />
            </v-radio-group>
          </div>
          <div class="auto-equip-section-label auto-equip-other-label">{{ $t("Fleet.その他") }}</div>
          <div class="auto-equip-checks">
            <v-checkbox
              v-model="autoEquipOpeningAsw"
              class="auto-equip-opening"
              :disabled="!autoEquipOpeningAswAvailable"
              :error="autoEquipUnmet.openingAsw"
              dense
              hide-details
              @change="clearAutoEquipUnmetField('openingAsw')"
            >
              <template v-slot:label>
                <v-img class="auto-equip-inline-icon" :src="autoEquipIcon(18)" height="20" width="20" />
                <span>{{ $t("Fleet.先制対潜") }}</span>
              </template>
            </v-checkbox>
            <v-checkbox
              v-model="autoEquipOpeningTorpedo"
              class="auto-equip-opening"
              :disabled="!autoEquipOpeningTorpedoAvailable"
              :error="autoEquipUnmet.openingTorpedo"
              dense
              hide-details
              @change="clearAutoEquipUnmetField('openingTorpedo')"
            >
              <template v-slot:label>
                <v-img class="auto-equip-inline-icon" :src="autoEquipIcon(5)" height="20" width="20" />
                <span>{{ $t("Fleet.先制雷撃") }}</span>
              </template>
            </v-checkbox>
            <v-checkbox
              v-model="autoEquipRocketBarrage"
              class="auto-equip-opening"
              :disabled="!autoEquipRocketBarrageAvailable"
              :error="autoEquipUnmet.rocketBarrage"
              dense
              hide-details
              @change="clearAutoEquipUnmetField('rocketBarrage')"
            >
              <template v-slot:label>
                <v-img class="auto-equip-inline-icon" :src="autoEquipIcon(15)" height="20" width="20" />
                <span>{{ $t("Fleet.噴進") }}</span>
              </template>
            </v-checkbox>
          </div>
          <v-checkbox
            v-if="!autoEquipExpandReleased"
            v-model="autoEquipUseExpand"
            class="auto-equip-opening auto-equip-expand"
            :label="$t('Fleet.補強増設も使う')"
            dense
            hide-details
            @change="refreshAutoEquipScope"
          />
        </div>
        <div v-if="autoEquipOptions.length" class="auto-equip-section">
          <div class="auto-equip-section-label">{{ $t("Fleet.必ず1つ載せる") }}</div>
          <div class="auto-equip-section-note">{{ $t("Fleet.必ず1つ載せる説明") }}</div>
          <div class="auto-equip-options">
            <v-tooltip v-for="option in autoEquipOptions" :key="option.id" bottom open-delay="250">
              <template v-slot:activator="{ on, attrs }">
                <div class="auto-equip-option-wrap" v-bind="attrs" v-on="on">
                  <v-checkbox
                    v-model="autoEquipRequiredSelection"
                    :value="option.id"
                    class="auto-equip-option"
                    dense
                    hide-details
                    :error="autoEquipRequiredHasError(option.id)"
                  >
                    <template v-slot:label>
                      <v-img class="auto-equip-type-icon" :src="`./img/type/${option.iconFile || 'type' + option.iconId}.png`" height="28" width="28" />
                    </template>
                  </v-checkbox>
                </div>
              </template>
              <span>{{ $t(option.labelKey) }}</span>
            </v-tooltip>
          </div>
          <div v-if="autoEquipLockWarningId" class="auto-equip-lock-message error--text">{{ autoEquipLockWarningText }}</div>
        </div>
        <v-alert v-if="autoEquipUnmetText" class="auto-equip-report body-2" dense outlined type="error">
          {{ autoEquipUnmetText }}
        </v-alert>
        <div class="auto-equip-actions">
          <v-checkbox
            v-model="autoEquipOnPlace"
            class="auto-equip-on-place"
            :label="$t('Fleet.配置時に自動で開く')"
            dense
            hide-details
          />
          <div class="auto-equip-action-buttons">
            <v-btn text @click="resetAutoEquipConditions">{{ $t("Fleet.条件リセット") }}</v-btn>
            <v-btn color="primary" @click="confirmAutoEquip">{{ $t("Common.実行") }}</v-btn>
          </div>
        </div>
        </div>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<style scoped>
.admin-level {
  width: 80px;
}
.form-input {
  width: 120px;
}
.fleet-type-input {
  width: 200px;
}

.remodel-list-item i,
.remodel-list-item span {
  vertical-align: middle;
}

.remodel-list-item,
.level-list-item {
  padding: 0.5rem 0.75rem;
  transition: 0.2s;
  cursor: pointer;
  position: relative;
  border-radius: 0.2rem;
}
.remodel-list-item {
  min-width: 46px;
  text-align: center;
  padding: 0.5rem 0;
}

.remodel-list-item:hover,
.level-list-item:hover {
  background-color: rgba(128, 128, 128, 0.1);
}
.level-list-value {
  display: inline-block;
  position: absolute;
  font-size: 0.75em;
  text-align: center;
  font-weight: 900;
  bottom: 0;
  width: 30px;
  right: 1px;
  z-index: 1;
  text-shadow: 1px 1px 1px #fff, -1px -1px 1px #fff, -1px 1px 1px #fff, 1px -1px 1px #fff, 1px 0px 1px #fff, -1px -0px 1px #fff, 0px 1px 1px #fff,
    0px -1px 1px #fff;
}
.theme--dark .level-list-value {
  text-shadow: 1px 1px 1px #222, -1px -1px 1px #222, -1px 1px 1px #222, 1px -1px 1px #222, 1px 0px 1px #222, -1px -0px 1px #222, 0px 1px 1px #222,
    0px -1px 1px #222;
}

/** 以下、一時保存リスト用 */
.preset-header {
  position: relative;
}
.delete-button {
  position: absolute;
  right: 0;
  top: 0;
}

.temp-ship-list,
.temp-fleet-list {
  min-height: 240px;
  max-height: 60vh;
  overflow-y: auto;
}
.temp-ship-view,
.temp-ship-list {
  display: grid;
  grid-template-columns: 1fr;
  row-gap: 0.5rem;
  column-gap: 0.5rem;
}
@media (min-width: 600px) {
  .temp-ship-view,
  .temp-ship-list {
    grid-template-columns: 1fr 1fr;
  }
}
@media (min-width: 840px) {
  .temp-ship-view,
  .temp-ship-list {
    grid-template-columns: 1fr 1fr 1fr;
  }
}
.temp-ship {
  padding: 0.25rem 0.2rem;
}
.temp-ship-list .temp-ship {
  cursor: pointer;
}
.temp-ship-list .temp-ship:hover,
.temp-fleet-list .v-card:hover {
  background-color: rgba(128, 200, 255, 0.1) !important;
}
.temp-ship-item-name,
.temp-ship-name {
  flex-grow: 1;
  font-size: 0.85em;
  width: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.temp-item {
  display: flex;
  height: 30px;
  border-bottom: 1px solid rgba(128, 128, 128, 0.1);
}
.temp-item > div {
  align-self: center;
}
.temp-slot {
  text-align: right;
  width: 22px;
  margin-right: 0.25rem;
}
.item-img {
  width: 30px;
}
.temp-ship-item-name {
  font-size: 0.8em;
}
.item-remodel {
  margin-left: auto;
  font-size: 0.8em;
  width: 30px;
}

.header-divider {
  margin-left: 1rem;
  align-self: center;
  flex-grow: 1;
  border-top: 1px solid rgba(128, 128, 128, 0.4);
}

.gkcoi-select {
  width: 140px;
}

.fleet-tabs-container.v-tabs:not(.v-tabs--vertical) >>> .v-tab {
  font-size: 0.8125rem;
  letter-spacing: 0;
  min-width: 64px;
  padding: 0 10px;
  text-transform: none;
  white-space: nowrap;
}

.fleet-name-edit {
  cursor: pointer;
  margin-left: 2px;
  opacity: 0.7;
}

.fleet-name-edit:hover {
  opacity: 1;
}

.btn-create-feet {
  min-width: unset;
  padding-left: 16px !important;
  padding-right: 16px !important;
  align-self: center;
  font-weight: 500;
  color: rgba(0, 0, 0, 0.54);
}
.theme--dark .btn-create-feet {
  color: rgba(255, 255, 255, 0.6);
}

.ship-level-input {
  width: 72px;
}

.auto-equip-card {
  padding: 0;
}

.auto-equip-head {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  padding: 12px 8px 10px 22px;
}

.auto-equip-divider {
  flex: 0 0 auto;
}

.auto-equip-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 22px 16px;
}

.auto-equip-close {
  flex: 0 0 auto;
  margin-left: auto;
}

.auto-equip-head-icon {
  margin-right: 8px;
}

.auto-equip-title {
  font-size: 18px;
  font-weight: 500;
  line-height: 1.2;
}

.auto-equip-provisional {
  margin-left: 8px;
  font-size: 13px;
  font-weight: 500;
  opacity: 0.72;
}

.auto-equip-lead {
  font-size: 13px;
  line-height: 1.55;
  opacity: 0.78;
}

.auto-equip-section {
  margin-top: 14px;
  padding: 10px 12px 8px;
  border: 1px solid rgba(128, 128, 128, 0.28);
  border-radius: 8px;
}

.auto-equip-attack-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px 16px;
  margin-top: 8px;
}

.auto-equip-attack-caption {
  display: flex;
  align-items: center;
  font-size: 13px;
  line-height: 1;
}

.auto-equip-attack-caption .v-icon {
  margin-right: 4px;
}

.auto-equip-attack-field.is-disabled .auto-equip-attack-caption {
  opacity: 0.38;
}

.auto-equip-section-label {
  font-size: 12px;
  letter-spacing: 0.04em;
  opacity: 0.72;
}

.auto-equip-section-note {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.4;
  opacity: 0.55;
}

.auto-equip-goal-radios {
  margin-top: 2px;
}

.auto-equip-goal-radios >>> .v-label {
  font-size: 13px;
}

.auto-equip-goal-radios >>> .v-radio {
  margin-right: 10px;
}

.auto-equip-select {
  margin-top: 8px;
}

.auto-equip-select >>> .v-select__selection {
  font-size: 13px;
}

.auto-equip-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 16px;
  row-gap: 6px;
  margin-top: 10px;
}

.auto-equip-option-wrap {
  flex: 0 0 auto;
}

.auto-equip-option {
  margin-top: 0;
  margin-right: 0;
  padding-top: 0;
}

.auto-equip-option >>> .v-input__slot {
  margin-bottom: 0;
}

.auto-equip-option >>> .v-label {
  display: inline-flex;
  align-items: center;
}

.auto-equip-option >>> .v-input--selection-controls__input {
  margin-right: 6px;
}

.auto-equip-type-icon {
  flex: 0 0 auto;
}

.auto-equip-lock-message {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.35;
}

.auto-equip-inline-icon {
  flex: 0 0 auto;
  margin-right: 4px;
}

.auto-equip-opening {
  width: auto;
  margin-top: 2px;
}

.auto-equip-opening >>> .v-label {
  display: inline-flex;
  align-items: center;
}

.auto-equip-checks {
  display: flex;
  flex-wrap: wrap;
  column-gap: 18px;
}

.auto-equip-speed {
  margin-top: 0;
}

.auto-equip-speed.is-disabled .auto-equip-attack-caption {
  opacity: 0.38;
}

.auto-equip-speed-radios {
  margin-top: 2px;
}

.auto-equip-speed-radios >>> .v-label {
  font-size: 13px;
}

.auto-equip-speed-radios >>> .v-radio {
  margin-right: 10px;
}

.auto-equip-opening >>> .v-input__slot {
  margin-bottom: 0;
}

.auto-equip-on-place {
  flex: 1 1 220px;
  width: auto;
  min-width: 220px;
  margin-top: 0;
  padding-top: 0;
}

.auto-equip-on-place >>> .v-input__slot {
  margin-bottom: 0;
}

.auto-equip-on-place >>> .v-label {
  white-space: nowrap;
  height: auto;
}

.auto-equip-action-buttons {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 12px;
  margin-left: auto;
}

.auto-equip-expand {
  display: flex;
  width: 100%;
  margin-top: 4px;
}

.auto-equip-other-label {
  margin-top: 12px;
}

.auto-equip-report {
  margin-top: 12px;
}

.auto-equip-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 16px;
}

.fleet-tabs-container >>> div.v-slide-group__next,
.fleet-tabs-container >>> div.v-slide-group__prev {
  min-width: unset !important;
}
</style>

<style>
/** スクショ用調整  */
.fleet-container.captured {
  width: 1200px !important;
  background: #fff;
  border: 1px solid #bbb;
  border-radius: 0.25rem;
  padding: 0.75rem;
}
.fleet-container.captured.is-2line {
  width: 860px !important;
}
.v-dialog.auto-equip-dialog {
  overflow: hidden;
}

.v-dialog.auto-equip-dialog.v-dialog--fullscreen {
  overflow: hidden;
}

.theme--dark .fleet-container.captured {
  background: rgb(40, 40, 45);
  border: 1px solid #444;
}
.deep-sea .theme--dark .fleet-container.captured {
  background: rgb(8, 18, 42);
}
</style>

<script lang="ts">
import Vue from 'vue';
import cloneDeep from 'lodash/cloneDeep';
import html2canvas from 'html2canvas';
import party from 'party-js';
import { Lang } from 'gkcoi/dist/lang';
import { DeckBuilder, Theme } from 'gkcoi/dist/type';
import { generate } from 'gkcoi';
import FleetComponent from '@/components/fleet/Fleet.vue';
import ItemList from '@/components/item/ItemList.vue';
import ShipList, { ViewShip } from '@/components/fleet/ShipList.vue';
import ItemPresetComponent from '@/components/item/ItemPreset.vue';
import FleetInfo from '@/classes/fleet/fleetInfo';
import { getSpecialAttackWarningCompanionCounts, hasSatisfiedBattleshipSpecialAttack } from '@/classes/fleet/fleetSpecialAttackPartnerHint';
import Fleet, { FleetBuilder } from '@/classes/fleet/fleet';
import Ship, { ShipBuilder } from '@/classes/fleet/ship';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item, { ItemBuilder } from '@/classes/item/item';
import Const, { FLEET_TYPE, Formation, SHIP_TYPE } from '@/classes/const';
import SiteSetting from '@/classes/siteSetting';
import ItemPreset from '@/classes/item/itemPreset';
import ItemMaster from '@/classes/item/itemMaster';
import Convert from '@/classes/convert';
import SaveData from '@/classes/saveData/saveData';
import ShipMaster from '@/classes/fleet/shipMaster';
import CalcManager from '@/classes/calcManager';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import BattleInfo from '@/classes/enemy/battleInfo';
import Optimizer from '@/classes/fleet/optimizer';
import {
  AUTO_EQUIP_GOALS,
  AUTO_EQUIP_REQUIREMENTS,
  goalsForShip,
  AutoEquipRequirement,
  assignKeptProficiency,
  buildAutoEquipSupplies,
  constrainGoal,
  createAutoEquipGoal,
  optimizeLoadout,
} from '@/classes/fleet/autoEquip';
import { constrainDayAttack, DayAttackChoice, dayAttackRequiredIds, listDayAttacks } from '@/classes/fleet/dayAttackEquip';
import { constrainNightAttack, listNightAttacks, NightAttackChoice, nightAttackRequiredIds } from '@/classes/fleet/nightAttackEquip';
import { canOpeningAsw, constrainOpeningAsw } from '@/classes/fleet/openingAswEquip';
import { canEquipRocketBarrage, constrainRocketBarrage } from '@/classes/fleet/aaGunEquip';
import { canOpeningTorpedo, constrainOpeningTorpedo, defaultOpeningTorpedo } from '@/classes/fleet/openingTorpedoEquip';
import { listAutoEquipChecks } from '@/classes/fleet/autoEquipReport';
import { constrainSpeed, listSpeedChoices, SPEED_CHOICES, SpeedChoice } from '@/classes/fleet/speedEquip';
import ItemStock from '@/classes/item/itemStock';
import ShipStock from '@/classes/fleet/shipStock';
import { syncFleetsAreaTag } from '@/classes/fleet/areaTagUpdater';

type AutoEquipUnmet = {
  day: boolean;
  night: boolean;
  openingAsw: boolean;
  openingTorpedo: boolean;
  rocketBarrage: boolean;
  speed: boolean;
  required: string[];
};

function emptyAutoEquipUnmet(): AutoEquipUnmet {
  return {
    day: false,
    night: false,
    openingAsw: false,
    openingTorpedo: false,
    rocketBarrage: false,
    speed: false,
    required: [],
  };
}

export default Vue.extend({
  name: 'FleetAll',
  components: {
    FleetComponent,
    ItemList,
    ShipList,
    ItemPresetComponent,
  },
  props: {
    value: {
      type: FleetInfo,
      required: true,
    },
    handleChangeFormation: {
      type: Function,
      required: true,
    },
    handleMinimize: {
      type: Function,
      required: true,
    },
    battleInfo: {
      type: BattleInfo,
      required: true,
    },
    handleSyncCurrentData: {
      type: Function,
      required: true,
    },
  },
  data: () => ({
    shipListDialog: false,
    itemListDialog: false,
    itemDialogTarget: [-1, -1, -1],
    shipDialogTarget: [-1, -1],
    tab: 'fleet0',
    itemDialogWidth: 1200,
    isMobile: true,
    shipDialogWidth: 1200,
    level: 120,
    levelMenu: false,
    capturing: false,
    tempShip: undefined as undefined | Ship,
    tempShipListDialog: false,
    tempShipList: [] as Ship[],
    enabledPushTempShip: true,
    tempFleet: undefined as undefined | Fleet,
    tempFleetListDialog: false,
    tempFleetList: [] as Fleet[],
    enabledPushTempFleet: true,
    loadDeckBuilderDialog: false,
    tempDeckBuilder: '',
    tempDeckBuilderError: false,
    bulkUpdateDialog: false,
    bulkUpdateTarget: [1, 1, 1, 1],
    itemPresetDialog: false,
    autoEquipDialog: false,
    autoEquipTarget: [-1, -1],
    autoEquipGoalId: 'dayBattleFirePower',
    autoEquipGoalPicked: false,
    autoEquipRequired: [] as string[],
    autoEquipLockWarningId: '',
    autoEquipExpandReleased: true,
    autoEquipUseExpand: false,
    autoEquipDayAttack: '',
    autoEquipDayOptions: [] as DayAttackChoice[],
    autoEquipNightAttack: '',
    autoEquipNightOptions: [] as NightAttackChoice[],
    autoEquipOpeningAsw: false,
    autoEquipOpeningAswAvailable: false,
    autoEquipOpeningTorpedo: false,
    autoEquipOpeningTorpedoAvailable: false,
    autoEquipRocketBarrage: false,
    autoEquipRocketBarrageAvailable: false,
    autoEquipSpeed: '',
    autoEquipSpeedOptions: [] as SpeedChoice[],
    autoEquipUnmetText: '',
    autoEquipUnmet: emptyAutoEquipUnmet(),
    autoEquipOptions: [] as { id: string; labelKey: string; iconId: number; iconFile?: string }[],
    autoEquipGoals: AUTO_EQUIP_GOALS,
    show12: false,
    gkcoiThemes: [
      { value: 'dark', text: 'Dark' },
      { value: 'dark-ex', text: 'Dark(遠征)' },
      { value: 'light', text: 'Light' },
      { value: 'light-ex', text: 'Light(遠征)' },
      { value: 'white', text: 'White' },
      { value: '74lc', text: '74式(大型)' },
      { value: '74mc', text: '74式(中型)' },
      { value: '74sb', text: '74式(小型)' },
      { value: 'official', text: '公式' },
    ],
    gkcoiTheme: 'dark' as Theme,
    gkcoiLangs: ['jp', 'en', 'kr', 'scn', 'tcn'],
    gkcoiLang: 'jp' as Lang,
    gkcoiOutputTarget: [0, 0, 0, 0],
    generatedCanvas: undefined as undefined | HTMLCanvasElement,
    enabledOutput: true,
    generatingImage: false,
    generateError: '',
    allShipLevel: 99,
    maxLevel: Const.MAX_LEVEL,
    sparkleMouseEvent: null as MouseEvent | null,
    backScrollY: 0,
    backScrollX: 0,
    fleetNameDialog: false,
    fleetNameDraft: '',
    editingFleetIndex: -1,
    swappedFleetTabIndex: -1,
    suppressFleetTabChange: false,
  }),
  mounted() {
    if (this.$i18n.locale === 'en') {
      this.gkcoiLang = 'en';
    }

    const setting = this.$store.state.siteSetting as SiteSetting;
    this.show12 = setting.isShow12Ships;

    this.tempShipList = this.$store.state.tempShipList ?? [];
    this.tempFleetList = this.$store.state.tempFleetList ?? [];

    party.resolvableShapes.flower = "<img src='./img/util/flower.png' />";
  },
  watch: {
    bulkUpdateDialog(value: boolean) {
      if (value) {
        // 一括更新対象艦隊を拡張
        const needCount = this.fleetCount - this.bulkUpdateTarget.length;
        if (needCount > 0) {
          for (let i = 0; i < needCount; i += 1) {
            this.bulkUpdateTarget.push(1);
          }
        } else {
          this.bulkUpdateTarget = this.bulkUpdateTarget.filter((v, i) => i < this.fleetCount);
        }
      }
    },
    'value.mainFleetIndex': {
      handler(current: number) {
        if (current >= 0 && current < 10 && `fleet${current}` !== this.tab) {
          this.tab = `fleet${current}`;
        }
      },
    },
    itemListDialog(value: boolean) {
      if (value) {
        this.saveMainScroll();
      } else {
        this.restoreMainScroll();
      }
    },
    shipListDialog(value: boolean) {
      if (value) {
        this.saveMainScroll();
      } else {
        this.restoreMainScroll();
      }
    },
  },
  computed: {
    fleetInfo(): FleetInfo {
      return this.value;
    },
    autoEquipOnPlace: {
      get(): boolean {
        return !!(this.$store.state.siteSetting as SiteSetting).autoEquipOnPlace;
      },
      set(value: boolean) {
        const setting = this.$store.state.siteSetting as SiteSetting;
        setting.autoEquipOnPlace = !!value;
        this.$store.dispatch('updateSetting', setting);
      },
    },
    activeDayAttack(): string {
      const selected = this.autoEquipDayAttack;
      if (this.autoEquipDayOptions.some((option) => option.id === selected)) {
        return selected;
      }
      return '';
    },
    autoEquipDayItems(): { id: string; text: string }[] {
      return this.autoEquipAttackItems(this.autoEquipDayOptions, ['連撃']);
    },
    activeNightAttack(): string {
      const selected = this.autoEquipNightAttack;
      if (this.autoEquipNightOptions.some((option) => option.id === selected)) {
        return selected;
      }
      return '';
    },
    autoEquipGoalItems(): { id: string; text: string }[] {
      return this.autoEquipGoals.map((goal) => ({
        id: goal.id,
        text: `${this.$t(goal.labelKey)}`,
      }));
    },
    activeSpeed(): string {
      const selected = this.autoEquipSpeed;
      if (this.autoEquipSpeedOptions.some((option) => option.id === selected)) {
        return selected;
      }
      return '';
    },
    autoEquipSpeedChoices(): SpeedChoice[] {
      return SPEED_CHOICES;
    },
    autoEquipNightItems(): { id: string; text: string }[] {
      return this.autoEquipAttackItems(this.autoEquipNightOptions, ['連撃', '魚雷CI', '魚水魚CI', '主魚電CI']);
    },
    autoEquipLockedRequired(): string[] {
      const wanted = dayAttackRequiredIds(this.activeDayAttack).concat(nightAttackRequiredIds(this.activeNightAttack));
      const visible = new Set(this.autoEquipOptions.map((option) => option.id));
      const locked: string[] = [];
      for (let i = 0; i < wanted.length; i += 1) {
        const id = wanted[i];
        if (visible.has(id) && !locked.includes(id)) {
          locked.push(id);
        }
      }
      return locked;
    },
    autoEquipLockWarningText(): string {
      if (!this.autoEquipLockWarningId) {
        return '';
      }
      return `${this.$t('Fleet.搭載必須固定')}`;
    },
    autoEquipRequiredSelection: {
      get(): string[] {
        const seen: string[] = [];
        const merged = this.autoEquipRequired.concat(this.autoEquipLockedRequired);
        for (let i = 0; i < merged.length; i += 1) {
          if (!seen.includes(merged[i])) {
            seen.push(merged[i]);
          }
        }
        return seen;
      },
      set(next: string[]) {
        const locked = this.autoEquipLockedRequired;
        let blockedId = '';
        for (let i = 0; i < locked.length; i += 1) {
          if (!next.includes(locked[i])) {
            blockedId = locked[i];
            break;
          }
        }
        if (blockedId) {
          this.autoEquipLockWarningId = blockedId;
          this.autoEquipRequired = this.autoEquipRequired.concat();
          return;
        }
        this.autoEquipLockWarningId = '';
        const before = this.autoEquipRequiredSelection.concat();
        const manual: string[] = [];
        for (let i = 0; i < next.length; i += 1) {
          if (!locked.includes(next[i])) {
            manual.push(next[i]);
          }
        }
        for (let i = 0; i < this.autoEquipRequired.length; i += 1) {
          const id = this.autoEquipRequired[i];
          if (locked.includes(id) && !manual.includes(id)) {
            manual.push(id);
          }
        }
        this.autoEquipRequired = manual;
        this.clearAutoEquipUnmetRequired(this.changedAutoEquipRequired(before));
      },
    },
    is2Line(): boolean {
      const setting = this.$store.state.siteSetting as SiteSetting;
      return setting.isShipView2Line;
    },
    isShow12(): boolean {
      return this.show12 && this.fleetInfo.isUnion;
    },
    needTrans(): boolean {
      const setting = this.$store.state.siteSetting as SiteSetting;
      return this.$i18n.locale !== 'ja' && !setting.nameIsNotTranslate;
    },
    isNotJapanese(): boolean {
      return this.$i18n.locale !== 'ja';
    },
    fleetCount(): number {
      return this.fleetInfo.fleets.length;
    },
    fleetTypes(): { text: string; value: number }[] {
      const items = [
        { value: FLEET_TYPE.SINGLE, text: '通常艦隊' },
        { value: FLEET_TYPE.CTF, text: '空母機動部隊' },
        { value: FLEET_TYPE.STF, text: '水上打撃部隊' },
        { value: FLEET_TYPE.TCF, text: '輸送護衛部隊' },
      ];

      if (this.isNotJapanese) {
        const data = [];
        for (let i = 0; i < items.length; i += 1) {
          const { text, value } = items[i];
          data.push({ text: `${this.$t(`Fleet.${text}`)}`, value });
        }
        return data;
      }
      return items;
    },
    formations(): Formation[] {
      if (this.isNotJapanese) {
        const items = [];
        for (let i = 0; i < Const.FORMATIONS.length; i += 1) {
          const { text, value, correction } = Const.FORMATIONS[i];
          items.push({ text: `${this.$t(`Common.${text}`)}`, value, correction });
        }
        return items;
      }
      return Const.FORMATIONS;
    },
    isBulkUpdateTargetAll(): boolean {
      return !this.bulkUpdateTarget.some((v) => !v);
    },
    invalidExportTargets(): boolean {
      // 画像出力対象が一つもないか、4艦隊を超える場合true
      return this.gkcoiOutputTarget.every((v) => !v) || this.gkcoiOutputTarget.filter((v) => !!v).length > 4;
    },
    unionErrors(): string[] {
      // 連合艦隊構成エラーオブジェクトを返却
      const fleet = this.value.mainFleet;
      if (!fleet.isUnion) return [];

      const errors = FleetInfo.getUnionError(this.value.fleetType, fleet.ships);

      const errorText = [];
      for (let i = 0; i < errors.length; i += 1) {
        const data = errors[i];
        errorText.push(data.map((v) => `${this.$t(`Fleet.${v.text}`, { name: `${this.$t(`SType.${v.type}`)}`, x: v.value })}`).join(' '));
      }

      return errorText;
    },
    specialAttackWarnings(): string[] {
      return this.value.fleets.map((fleet) => {
        const flagship = fleet.ships[0];
        if (!flagship) {
          return '';
        }

        const fleetMasterIds = fleet.ships.map((ship) => ship.data.id);
        const shipTypeByMasterId = new Map<number, number>();
        fleet.ships.forEach((ship) => {
          if (ship.data.id > 0) {
            shipTypeByMasterId.set(ship.data.id, ship.data.type);
          }
        });

        if (flagship.data.type === SHIP_TYPE.AS) {
          const counts = getSpecialAttackWarningCompanionCounts(fleetMasterIds, shipTypeByMasterId);
          if (!counts.length) {
            return '';
          }

          if (counts.includes(3)) {
            return `${this.$t('Fleet.潜水艦隊攻撃4隻配置警告')}`;
          }

          return `${this.$t('Fleet.潜水艦隊攻撃配置警告')}`;
        }

        const surfaceShipCount = fleet.ships.filter((ship) => ship.data.id > 0 && ship.data.type !== SHIP_TYPE.SS && ship.data.type !== SHIP_TYPE.SSV).length;
        if (hasSatisfiedBattleshipSpecialAttack(fleetMasterIds, shipTypeByMasterId) && surfaceShipCount < 6) {
          return `${this.$t('Fleet.戦艦特殊砲撃水上艦不足警告')}`;
        }

        return '';
      });
    },
    scoutError(): string[] {
      const fleet = this.value.mainFleet;
      const lastBattle = this.battleInfo.fleets[this.battleInfo.fleets.length - 1];

      // 航空偵察スコア
      const ARScore = Fleet.getAerialScoutScore(fleet.ships);
      let ARScoreBorder = 0;

      let LoS = 0;
      let coefficient = 0;
      if (lastBattle) {
        const nodeList = this.battleInfo.fleets.map((v) => v.nodeName);
        // 通常索敵値
        const scores = Fleet.getScoutScore(fleet.ships, this.value.admiralLevel).map((v) => Math.floor(100 * v) / 100);
        let score = 0;
        switch (lastBattle.area) {
          case 25:
            coefficient = 1;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'O') {
              if (nodeList.includes('J') && score < 49) LoS = 49;
              // Gマス経由
              else if (nodeList.includes('E') && nodeList.includes('L') && score < 41) LoS = 41;
              else if (nodeList.includes('E') && score < 34) LoS = 34;
            }
            break;
          case 35:
            coefficient = 4;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'K') {
              if (nodeList.includes('G') && score < 28) LoS = 28;
              else if (nodeList.includes('H') && score < 40) LoS = 40;
            }
            break;
          case 45:
            coefficient = 2;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'T') {
              if (nodeList.includes('S') && score < 59) LoS = 59;
              else if (nodeList.includes('K') && !nodeList.includes('N') && !nodeList.includes('O') && score < 70) LoS = 70;
            }
            break;
          case 52:
            coefficient = 2;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'O') {
              if (nodeList.includes('F') && score < 70) LoS = 70;
              else if (nodeList.includes('L') && score < 62) LoS = 62;
            }
            break;
          case 54:
            coefficient = 2;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'P') {
              if (nodeList.includes('L') && fleet.fleetSpeed !== '最速' && fleet.fleetSpeed !== '高速+' && score < 60) LoS = 60;
              else if (nodeList.includes('J') && fleet.fleetSpeed !== '最速' && fleet.fleetSpeed !== '高速+' && score < 45) LoS = 45;
            }
            break;
          case 55:
            coefficient = 2;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'S') {
              if ((nodeList.includes('N') || nodeList.includes('M')) && fleet.fleetSpeed !== '最速' && fleet.fleetSpeed !== '高速+' && score < 66) LoS = 66;
              else if (nodeList.includes('P') && fleet.fleetSpeed !== '最速' && score < 80) LoS = 80;
            }
            break;
          case 61:
            coefficient = 4;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'K') {
              if (nodeList.includes('H') && fleet.ships.some((v) => v.data.type === SHIP_TYPE.AS) && score < 25) LoS = 25;
              else if (nodeList.includes('H') && score < 36) LoS = 36;
            }
            break;
          case 62:
            coefficient = 3;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'K') {
              if (nodeList.includes('H') && score < 32) LoS = 32;
              else if (nodeList.includes('I') && score < 40) LoS = 40;
            }
            break;
          case 63:
            coefficient = 3;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'J') {
              if (score < 38) LoS = 38;
            }
            // 航空偵察 Hマスを基準に
            ARScoreBorder = 16;
            break;
          case 65:
            coefficient = 3;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'M') {
              if (nodeList.includes('G') && score < 50) LoS = 50;
              else if (nodeList.includes('J') && score < 35) LoS = 35;
            }
            break;
          case 72:
            coefficient = 4;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'M') {
              if (nodeList.includes('I') && score < 69) LoS = 69;
            }
            break;
          case 74:
            coefficient = 4;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'M' || lastBattle.nodeName === 'P') {
              if (nodeList.includes('M') && score < 47) LoS = 47;
              else if (nodeList.includes('J') && score < 37) LoS = 37;
            }
            break;
          case 75:
            coefficient = 4;
            score = scores[coefficient - 1];
            if (lastBattle.nodeName === 'T') {
              if (score < 63) LoS = 63;
            }
            break;
          default:
            break;
        }
      }

      const errors: string[] = [];

      if (LoS && coefficient) {
        errors.push(`${this.$t('Fleet.索敵値が不足している可能性があります。', { LoS, num: coefficient })}`);
      } else {
        errors.push('');
      }
      if (ARScoreBorder) {
        errors.push(`${this.$t('Fleet.航空偵察', { score: Math.floor(10 * ARScore) / 10, required: ARScoreBorder, success: ARScoreBorder * 2.2 })}`);
      }
      return errors;
    },
  },
  methods: {
    setInfo(value: FleetInfo) {
      this.$emit('input', value);
    },
    async showItemList(fleetIndex: number, shipIndex: number, slotIndex: number) {
      const ship = this.fleetInfo.fleets[fleetIndex].ships[shipIndex];
      this.itemDialogTarget = [fleetIndex, shipIndex, slotIndex];
      this.isMobile = window.innerWidth < 600;
      await (this.itemListDialog = true);
      (this.$refs.itemList as InstanceType<typeof ItemList>).initialFilter(ship, slotIndex);
    },
    async showBatchItemList(fleetIndex: number, shipIndex: number) {
      const ship = this.fleetInfo.fleets[fleetIndex].ships[shipIndex];
      this.itemDialogTarget = [fleetIndex, shipIndex];
      this.isMobile = window.innerWidth < 600;
      await (this.itemListDialog = true);
      // 一括モードで起動(第四引数 補強増設の分+1)
      (this.$refs.itemList as InstanceType<typeof ItemList>).initialFilter(ship, 0, [], ship.data.slotCount + 1);
    },
    async showShipList(fleetIndex: number, shipIndex: number, event: MouseEvent) {
      this.shipDialogTarget = [fleetIndex, shipIndex];
      this.isMobile = window.innerWidth < 600;
      this.sparkleMouseEvent = event;
      await (this.shipListDialog = true);
      const fleet = this.fleetInfo.fleets[fleetIndex];
      const flagship = fleet.ships[0];
      const flagshipMasterId = flagship && !flagship.isEmpty && flagship.data.id > 0 ? flagship.data.id : 0;
      const fleetMasterIds = fleet.ships.map((s) => (!s.isEmpty && s.data.id > 0 ? s.data.id : 0));
      (this.$refs.shipList as InstanceType<typeof ShipList>).initialize(true, 0, {
        flagshipMasterId,
        targetSlotIndex: shipIndex,
        fleetMasterIds,
      });
    },
    async showBatchShipList(fleetIndex: number) {
      this.shipDialogTarget = [fleetIndex, 0];
      this.isMobile = window.innerWidth < 600;
      await (this.shipListDialog = true);
      // 一括モードtrueで起動
      (this.$refs.shipList as InstanceType<typeof ShipList>).initialize(true, this.fleetInfo.fleets[fleetIndex].ships.length);
    },
    showItemPreset(fleetIndex: number, shipIndex: number) {
      const ship = this.fleetInfo.fleets[fleetIndex].ships[shipIndex];
      this.shipDialogTarget = [fleetIndex, shipIndex];
      this.tempShip = cloneDeep(ship);
      this.isMobile = window.innerWidth < 600;
      this.itemPresetDialog = true;
    },
    createTray(fleetIndex: number, shipIndex: number) {
      const fleet = this.fleetInfo.fleets[fleetIndex];
      const tray = new ShipMaster();
      tray.slots = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      tray.slotCount = tray.slots.length;
      fleet.ships[shipIndex] = new Ship({
        master: tray,
        isActive: false,
        isTray: true,
      });

      // 編成が更新されたため、艦隊を再インスタンス化し更新
      this.fleetInfo.fleets[fleetIndex] = new Fleet({ fleet });
      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
    },
    showTempShipList(fleetIndex: number, shipIndex: number) {
      const ship = this.fleetInfo.fleets[fleetIndex].ships[shipIndex];
      this.shipDialogTarget = [fleetIndex, shipIndex];
      this.tempShip = cloneDeep(ship);
      this.isMobile = window.innerWidth < 600;
      this.tempShipListDialog = true;
      this.enabledPushTempShip = true;
    },
    pushTempShip() {
      if (this.tempShip && !this.tempShip.isEmpty) {
        // 一時保存リストに追加
        this.enabledPushTempShip = false;
        this.tempShipList.push(this.tempShip);
        this.$store.dispatch('updateTempShipList', this.tempShipList);
      }
    },
    popTempShip(ship: Ship) {
      const fleetIndex = this.shipDialogTarget[0];
      const index = this.shipDialogTarget[1];
      const fleet = this.fleetInfo.fleets[fleetIndex];
      // 元々いた艦娘を置き換える
      const original = fleet.ships[index];
      const items = [];
      for (let i = 0; i < ship.items.length; i += 1) {
        items.push(new Item({ item: ship.items[i] }));
      }
      fleet.ships[index] = new Ship({ ship, isEscort: original.isEscort, items });

      // 編成が更新されたため、艦隊を再インスタンス化し更新
      this.fleetInfo.fleets[fleetIndex] = new Fleet({ fleet });
      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
      this.tempShipListDialog = false;
    },
    deleteTempShip(index: number) {
      this.tempShipList = this.tempShipList.filter((v, i) => i !== index);
      this.$store.dispatch('updateTempShipList', this.tempShipList);
    },
    resetTempShipList() {
      // 一時保存リストリセット
      this.enabledPushTempShip = true;
      this.tempShipList = [];
      this.$store.dispatch('updateTempShipList', []);
    },
    showTempFleetList(fleetIndex: number) {
      const fleet = this.fleetInfo.fleets[fleetIndex];
      this.shipDialogTarget = [fleetIndex, 0];
      this.tempFleet = cloneDeep(fleet);
      this.isMobile = window.innerWidth < 600;
      this.tempFleetListDialog = true;
      this.enabledPushTempFleet = true;
    },
    pushTempFleet() {
      if (this.tempFleet && this.tempFleet.ships.some((v) => !v.isEmpty)) {
        // 一時保存リストに追加
        this.enabledPushTempFleet = false;
        this.tempFleetList.push(this.tempFleet);
        this.$store.dispatch('updateTempFleetList', this.tempFleetList);
      }
    },
    popTempFleet(newFleet: Fleet) {
      const fleetIndex = this.shipDialogTarget[0];
      // 展開先の艦隊
      const originalFleet = this.fleetInfo.fleets[fleetIndex];
      const ships = [];
      // 随伴フラグは元の艦娘状態から引き継ぐようにする
      const { isEscort } = originalFleet.ships[0] ?? new Ship();

      for (let i = 0; i < newFleet.ships.length; i += 1) {
        const newShip = newFleet.ships[i];
        const items = [];
        for (let j = 0; j < newShip.items.length; j += 1) {
          items.push(new Item({ item: newShip.items[j] }));
        }
        ships.push(new Ship({ ship: newShip, isEscort, items }));
      }
      // 艦娘構成のみ置き換える形 それ以外は元々の艦隊データを引き継ぐ
      this.fleetInfo.fleets[fleetIndex] = new Fleet({ fleet: originalFleet, ships });

      // 編成が更新されたため、艦隊を再インスタンス化し更新
      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
      this.tempFleetListDialog = false;
    },
    deleteTempFleet(index: number) {
      this.tempFleetList = this.tempFleetList.filter((v, i) => i !== index);
      this.$store.dispatch('updateTempFleetList', this.tempFleetList);
    },
    resetTempFleetList() {
      // 一時保存リストリセット
      this.enabledPushTempShip = true;
      this.tempFleetList = [];
      this.$store.dispatch('updateTempFleetList', []);
    },
    readTempDeckBuilder() {
      const text = this.tempDeckBuilder;
      const { items, ships, cellInfos } = this.$store.state;
      const converter = new Convert(items, ships, this.$store.getters.getEnemies, cellInfos);

      try {
        const manager = converter.loadDeckBuilder(text);
        if (manager) {
          for (let i = 0; i < manager.fleetInfo.fleets.length; i += 1) {
            const fleet = manager.fleetInfo.fleets[i];
            if (fleet.ships.some((v) => !v.isEmpty)) {
              this.tempFleetList.push(fleet);
            }
          }
          this.loadDeckBuilderDialog = false;
          this.$store.dispatch('updateTempFleetList', this.tempFleetList);
        }
      } catch (error) {
        this.tempDeckBuilderError = true;
      } finally {
        this.tempDeckBuilder = '';
      }
    },
    putShip(viewShip: ViewShip) {
      /** 艦娘選択画面からの艦娘選択 */
      this.shipListDialog = false;
      this.toggleShipListDialog();
      const fleetIndex = this.shipDialogTarget[0];
      const index = this.shipDialogTarget[1];
      const fleet = this.fleetInfo.fleets[fleetIndex];

      if (viewShip.ship.id === 975 && this.sparkleMouseEvent) {
        party.sparkles(this.sparkleMouseEvent, {
          lifetime: 1.2,
          size: party.variation.range(0.5, 1),
          count: 14,
          shapes: 'flower',
        });
      }

      // 置き換え処理
      this.replaceShip(viewShip, fleetIndex, index);

      // 編成が更新されたため、艦隊を再インスタンス化し更新
      this.fleetInfo.fleets[fleetIndex] = new Fleet({ fleet });
      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
      if ((this.$store.state.siteSetting as SiteSetting).autoEquipOnPlace) {
        this.$nextTick(() => {
          this.autoEquipShip(fleetIndex, index);
        });
      }
    },
    replaceShip(viewShip: ViewShip, fleetIndex: number, index: number) {
      const { ship } = viewShip;
      const slots = viewShip.slots.length ? viewShip.slots : ship.slots;
      const fleet = this.fleetInfo.fleets[fleetIndex];
      // もともとここに配備されていた艦娘の装備情報を抜き取る
      const oldShip = fleet.ships[index];
      const oldItems: Item[] = oldShip.items.concat();
      const newItems: Item[] = [];

      // 元々が空の艦で、艦娘数と配置番号が一致している場合、自動で空の艦娘を追加するが6隻まで
      if (oldShip.isEmpty && index === fleet.ships.length - 1 && fleet.ships.length < 6) {
        fleet.ships.push(new Ship());
      }

      for (let slotIndex = 0; slotIndex < ship.slotCount; slotIndex += 1) {
        const slot = slots[slotIndex] > 0 ? slots[slotIndex] : 0;
        if (slotIndex < oldItems.length) {
          const oldItem = oldItems[slotIndex];
          const itemMaster = oldItem.data;
          if (ShipValidation.isValidItem(ship, itemMaster, slotIndex)) {
            // マスタ情報があり、装備条件を満たしている場合は装備引継ぎOK！
            newItems.push(new Item({ item: oldItem, slot }));
          } else {
            // マスタ情報なし or 装備条件を満たさなかった装備は搭載数だけセット
            newItems.push(new Item({ slot }));
          }
        } else {
          // スロット数があっていない場合も空の装備で搭載数だけセット
          newItems.push(new Item({ slot }));
        }
      }

      // 補強増設チェック
      const oldExItem = oldShip.exItem.data;
      let exItem;
      if (oldExItem.id && ShipValidation.isValidItem(ship, oldExItem, Const.EXPAND_SLOT_INDEX, oldShip.exItem.remodel)) {
        exItem = new Item({ master: oldExItem, remodel: oldShip.exItem.remodel });
      } else {
        exItem = new Item();
      }

      // 元々いた艦娘を置き換える
      fleet.ships[index] = new Ship({
        master: ship,
        slots,
        items: newItems,
        exItem,
        isActive: oldShip.isActive,
        hp: viewShip.hp,
        level: viewShip.level,
        luck: viewShip.luck,
        asw: viewShip.asw + Ship.getStatusFromLevel(viewShip.level, ship.maxAsw, ship.minAsw),
        area: viewShip.area,
        uniqueId: viewShip.uniqueId,
        releaseExpand: viewShip.expanded,
        spEffectItemId: viewShip.spEffectItemId,
        isTray: false,
      });
    },
    equipItem(item: Item) {
      this.itemListDialog = false;
      const fleetIndex = this.itemDialogTarget[0];
      const shipIndex = this.itemDialogTarget[1];
      const slotIndex = this.itemDialogTarget[2];
      const fleet = this.fleetInfo.fleets[fleetIndex];
      const ship = fleet.ships[shipIndex];
      const initialLevels = (this.$store.state.siteSetting as SiteSetting).planeInitialLevels;
      const newShip = ship.putItem(item, slotIndex, initialLevels);

      if (shipIndex < fleet.ships.length) {
        fleet.ships[shipIndex] = newShip;
      } else {
        return;
      }

      // 再生成した艦娘インスタンスで該当艦娘を置き換えた艦隊インスタンスを設定
      const builder: FleetBuilder = { fleet, ships: fleet.ships.concat() };
      this.fleetInfo.fleets[fleetIndex] = new Fleet(builder);
      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
    },
    toggleItemListDialog() {
      // 装備一覧が閉じられたとき
      if (!this.itemListDialog) {
        // 一括モードかチェック
        const dialog = this.$refs.itemList as InstanceType<typeof ItemList>;
        if (dialog && dialog.isBatchMode && dialog.batchList.length) {
          // 一括編成モードで何らかの選択があったと判定されたため、上書き展開
          const fleetIndex = this.itemDialogTarget[0];
          const shipIndex = this.itemDialogTarget[1];
          const fleet = this.fleetInfo.fleets[fleetIndex];
          let ship = fleet.ships[shipIndex];
          const initialLevels = (this.$store.state.siteSetting as SiteSetting).planeInitialLevels;

          for (let slot = 0; slot < ship.items.length; slot += 1) {
            const item = dialog.batchList[slot];
            if (item && item.item.data.id && ShipValidation.isValidItem(ship.data, item.item.data, slot)) {
              ship = ship.putItem(item.item, slot, initialLevels);
            } else {
              ship = ship.putItem(new Item(), slot, initialLevels);
            }
          }

          // 補強増設ある？
          const exItem = dialog.batchList[ship.data.slotCount];
          if (exItem && ShipValidation.isValidItem(ship.data, exItem.item.data, Const.EXPAND_SLOT_INDEX, exItem.item.remodel)) {
            ship = ship.putItem(dialog.batchList[ship.data.slotCount].item, Const.EXPAND_SLOT_INDEX, initialLevels);
          } else {
            ship = ship.putItem(new Item(), Const.EXPAND_SLOT_INDEX, initialLevels);
          }

          dialog.isBatchMode = false;
          dialog.batchList = [];

          fleet.ships[shipIndex] = ship;
          // 再生成した艦娘インスタンスで該当艦娘を置き換えた艦隊インスタンスを設定
          const builder: FleetBuilder = { fleet, ships: fleet.ships.concat() };
          this.fleetInfo.fleets[fleetIndex] = new Fleet(builder);
          this.setInfo(new FleetInfo({ info: this.fleetInfo }));
        }
      }
    },
    expandItemPreset(preset: ItemPreset, isForce: boolean) {
      const itemMasters = this.$store.state.items as ItemMaster[];
      const items: Item[] = [];
      for (let i = 0; i < preset.items.length; i += 1) {
        const item = itemMasters.find((v) => v.id === preset.items[i].id);
        if (item) {
          items.push(new Item({ master: item, remodel: preset.items[i].remodel }));
        } else if (isForce && preset.items[i].assumedId) {
          const assumedItem = itemMasters.find((v) => v.id === preset.items[i].assumedId) ?? new ItemMaster();
          // 理想装備idが存在するなら無理やり搭載
          items.push(new Item({ master: assumedItem }));
        }
      }

      const fleetIndex = this.shipDialogTarget[0];
      const index = this.shipDialogTarget[1];
      const fleet = this.fleetInfo.fleets[fleetIndex];

      // もともとここに配備されていた艦娘の装備情報を抜き取る
      const oldShip = fleet.ships[index];
      const ship = oldShip.data;
      const newItems = oldShip.items.concat();

      for (let slotIndex = 0; slotIndex < newItems.length; slotIndex += 1) {
        if (slotIndex < items.length) {
          const newItem = items[slotIndex];
          if (newItem && ShipValidation.isValidItem(ship, newItem.data, slotIndex)) {
            // マスタ情報があり、装備条件を満たしている場合は装備引継ぎOK！
            // 初期熟練度設定
            const initialLevels = (this.$store.state.siteSetting as SiteSetting).planeInitialLevels;
            let level = 0;
            if (initialLevels) {
              // 設定情報より初期熟練度を解決
              const initData = initialLevels.find((v) => v.id === newItem.data.apiTypeId);
              if (initData) {
                level = initData.level;
              }
            }

            if (newItem.data.id === 138 && ship.type2 === 90) {
              // 日進 & 二式大艇
              newItems[slotIndex] = new Item({
                master: newItem.data,
                item: newItems[slotIndex],
                level,
                remodel: newItem.remodel,
                slot: 1,
              });
            } else {
              newItems[slotIndex] = new Item({
                master: newItem.data,
                item: newItems[slotIndex],
                level,
                remodel: newItem.remodel,
              });
            }
          } else {
            // 不適合、外す
            newItems[slotIndex] = new Item();
          }
        }
      }

      // 補強増設チェック
      const presetExItem = itemMasters.find((v) => v.id === preset.exItem.id);
      let exItem;
      if (presetExItem && ShipValidation.isValidItem(ship, presetExItem, Const.EXPAND_SLOT_INDEX, preset.exItem.remodel)) {
        // 搭載可能なら入れ替え
        exItem = new Item({ master: presetExItem, remodel: preset.exItem.remodel });
      } else if (isForce && preset.exItem.assumedId) {
        const assumedExItem = itemMasters.find((v) => v.id === preset.exItem.assumedId);
        // 理想装備idが存在するなら無理やり搭載
        if (assumedExItem && ShipValidation.isValidItem(ship, assumedExItem, Const.EXPAND_SLOT_INDEX, preset.exItem.remodel)) {
          exItem = new Item({ master: assumedExItem });
        }
      }

      // 元々いた艦娘を置き換える
      fleet.ships[index] = new Ship({
        ship: oldShip,
        items: newItems,
        exItem,
      });

      // 編成が更新されたため、艦隊を再インスタンス化し更新
      this.fleetInfo.fleets[fleetIndex] = new Fleet({ fleet });
      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
    },
    onLevelMenuToggle() {
      if (!this.levelMenu) {
        // 司令部レベル変更 => サイト設定値も変更してやる
        this.setInfo(new FleetInfo({ info: this.fleetInfo, admiralLevel: this.level }));
        const setting = this.$store.state.siteSetting as SiteSetting;
        if (setting) {
          setting.admiralLevel = this.level;
          this.$store.dispatch('updateSetting', setting);
        }
      } else {
        this.level = this.fleetInfo.admiralLevel;
      }
    },
    changedFormation(formation: number) {
      this.handleChangeFormation(formation);
    },
    changedInfo() {
      const isUnion = this.fleetInfo.fleetType !== FLEET_TYPE.SINGLE;

      if (this.show12 && isUnion && this.tab === 'fleet1') {
        this.tab = 'fleet0';
      }

      this.setInfo(new FleetInfo({ info: this.fleetInfo, fleetType: this.fleetInfo.fleetType, isUnion }));
    },
    updateFleetAreaTag(fleetIndex: number, updatedFleet: Fleet, fleetChanged: boolean, updatedUniqueIds: number[]) {
      const shipStock = this.$store.state.shipStock as ShipStock[];
      const shipMasters = this.$store.state.ships as ShipMaster[];
      const baseFleets = this.fleetInfo.fleets.slice();
      if (fleetChanged) {
        baseFleets[fleetIndex] = updatedFleet;
      }
      const synced = syncFleetsAreaTag(baseFleets, shipStock, updatedUniqueIds, fleetIndex, shipMasters);
      if (!fleetChanged && !synced.changed) {
        return;
      }
      const isUnion = this.fleetInfo.fleetType !== FLEET_TYPE.SINGLE;
      this.setInfo(new FleetInfo({
        info: this.fleetInfo,
        fleets: synced.fleets,
        fleetType: this.fleetInfo.fleetType,
        isUnion,
      }));
    },
    fleetTabLabel(index: number): string {
      if (this.fleetInfo.isUnion && index === 1 && this.isShow12) {
        return `${this.$t('Fleet.連合艦隊')}`;
      }
      if (this.fleetInfo.isUnion && index === 1) {
        return `${this.$t('Fleet.主力艦隊')}`;
      }
      if (this.fleetInfo.isUnion && index === 2) {
        return `${this.$t('Fleet.随伴艦隊')}`;
      }
      const name = this.fleetInfo.fleetNames[index - 1];
      if (name) {
        return name;
      }
      return `${this.$t('Fleet.第x艦隊', { number: index })}`;
    },
    canEditFleetName(index: number): boolean {
      if (this.tab !== `fleet${index - 1}`) {
        return false;
      }
      return !(this.fleetInfo.isUnion && (index === 1 || index === 2));
    },
    openFleetNameDialog(index: number) {
      this.editingFleetIndex = index;
      this.fleetNameDraft = this.fleetInfo.fleetNames[index] ?? '';
      this.fleetNameDialog = true;
      this.$nextTick(() => {
        const input = this.$refs.fleetNameInput as Vue & { focus: () => void };
        if (input) {
          input.focus();
        }
      });
    },
    commitFleetName() {
      const index = this.editingFleetIndex;
      this.fleetNameDialog = false;
      if (index < 0 || index >= this.fleetInfo.fleets.length) {
        return;
      }
      const nextName = FleetInfo.normalizeFleetName(this.fleetNameDraft);
      if (nextName === (this.fleetInfo.fleetNames[index] ?? '')) {
        return;
      }
      const fleetNames = this.fleetInfo.fleetNames.concat();
      while (fleetNames.length < this.fleetInfo.fleets.length) {
        fleetNames.push('');
      }
      fleetNames[index] = nextName;
      this.setInfo(new FleetInfo({ info: this.fleetInfo, fleetNames }));
    },
    createNewFleet() {
      // 艦隊追加タブによる艦隊追加
      this.fleetInfo.fleets.push(new Fleet());
      const info = new FleetInfo({ info: this.fleetInfo });
      this.setInfo(info);
    },
    removeFleet(index: number) {
      // 艦隊追加タブによる艦隊追加
      this.tab = `fleet${index - 1}`;
      const newFleets = this.fleetInfo.fleets.filter((v, i) => i !== index);
      const fleetNames = this.fleetInfo.fleetNames.filter((v, i) => i !== index);
      const info = new FleetInfo({ info: this.fleetInfo, fleets: newFleets, fleetNames, mainFleetIndex: index - 1 });
      this.setInfo(info);
    },
    changedShow12() {
      const setting = this.$store.state.siteSetting as SiteSetting;
      setting.isShow12Ships = this.show12;
      this.$store.dispatch('updateSetting', setting);

      if (this.isShow12 && this.tab === 'fleet1') {
        this.tab = 'fleet0';
      }
    },
    changedTab() {
      if (this.suppressFleetTabChange) {
        this.suppressFleetTabChange = false;
        return;
      }
      if (this.tab && this.tab.includes('fleet')) {
        const index = +this.tab.replaceAll('fleet', '');
        if (index === this.fleetInfo.mainFleetIndex) {
          return;
        }
        const info = new FleetInfo({ info: this.fleetInfo, mainFleetIndex: index });
        // 編成が変更されたわけではないので履歴への追加を起こさない
        info.ignoreHistory = true;
        this.setInfo(info);
      } else if (!this.tab) {
        this.tab = 'fleet0';
        const info = new FleetInfo({ info: this.fleetInfo, mainFleetIndex: 0 });
        // 編成が変更されたわけではないので履歴への追加を起こさない
        info.ignoreHistory = true;
        this.setInfo(info);
      }
    },
    resetFleetAll() {
      this.tab = 'fleet0';
      this.setInfo(new FleetInfo());
    },
    closeDialog() {
      this.itemListDialog = false;
      this.shipListDialog = false;
      this.itemPresetDialog = false;

      this.toggleShipListDialog();
      this.toggleItemListDialog();
    },
    toggleShipListDialog() {
      // v-rippleが消えない問題の対処
      if (!this.shipListDialog) {
        const ripples = document.querySelectorAll('.ship-input .v-ripple__container');
        if (ripples) {
          for (let i = 0; i < ripples.length; i += 1) {
            ripples[i].remove();
          }
        }

        // 一括モードかチェック
        const dialog = this.$refs.shipList as InstanceType<typeof ShipList>;
        if (dialog && dialog.isBatchMode && dialog.batchList.length) {
          // 一括編成モードで何らかの選択があったと判定されたため、上書き展開
          const fleetIndex = this.shipDialogTarget[0];
          const fleet = this.fleetInfo.fleets[fleetIndex];

          for (let i = 0; i < fleet.ships.length; i += 1) {
            const ship = dialog.batchList[i];
            if (ship && ship.ship.id) {
              this.replaceShip(dialog.batchList[i], fleetIndex, i);
            } else {
              fleet.ships[i] = new Ship();
            }
          }

          dialog.isBatchMode = false;
          dialog.batchList = [];
          // 編成が更新されたため、艦隊を再インスタンス化し更新
          this.fleetInfo.fleets[fleetIndex] = new Fleet({ fleet });
          this.setInfo(new FleetInfo({ info: this.fleetInfo }));
        }
      }
    },
    changeWidth(width: number) {
      this.itemDialogWidth = width;
    },
    changeShipWidth(width: number) {
      this.shipDialogWidth = width;
    },
    captureFleet() {
      if (this.tab === 'gkcoi') {
        this.saveImage();
        return;
      }
      // 背景色とかを塗るフラグ立て
      this.capturing = true;
      const div = document.querySelector('.fleet-container.v-window-item--active') as HTMLDivElement;
      if (div) {
        setTimeout(() => {
          html2canvas(div, { scale: 1, width: this.is2Line ? 860 : 1200 }).then((canvas) => {
            const link = document.createElement('a');
            const setting = this.$store.state.siteSetting as SiteSetting;
            link.href = canvas.toDataURL(setting.imageType === 'png' ? 'image/png' : 'image/jpeg');
            link.download = `fleet_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${setting.imageType}`;
            link.click();
            this.capturing = false;
          });
        }, 10);
      } else {
        this.capturing = false;
      }
    },
    fleetTabElement(node: EventTarget | null): HTMLElement | null {
      if (!(node instanceof Element)) {
        return null;
      }
      return node.closest('.fleet-tab');
    },
    dragStart(e: DragEvent) {
      const target = this.fleetTabElement(e.target);
      if (!target) {
        return;
      }
      target.style.opacity = '0.4';
      target.style.backgroundColor = 'rgba(20, 120, 255, 0.2)';
      target.id = 'dragging-item';

      const transfer = e.dataTransfer as DataTransfer;
      const rect = target.getBoundingClientRect();
      if (transfer && rect) {
        transfer.setDragImage(target, rect.width / 2, rect.height);
      }
    },
    dragLeave(e: DragEvent) {
      const target = this.fleetTabElement(e.target);
      if (!target) {
        return;
      }
      const related = e.relatedTarget;
      if (related instanceof Node && target.contains(related)) {
        return;
      }
      target.style.backgroundColor = '';
    },
    dragEnter(e: DragEvent): void {
      const draggingDiv = document.getElementById('dragging-item');
      const target = this.fleetTabElement(e.target);
      if (!draggingDiv || !target) {
        return;
      }
      // 受け入れ可能 背景色を青っぽく
      target.style.backgroundColor = 'rgba(255, 200, 100, 0.4)';
    },
    dropItem(e: DragEvent) {
      // 受け渡されたデータ
      const draggingDiv = document.getElementById('dragging-item');
      // そもそもドラッグ開始が正常になされているか
      if (!draggingDiv) {
        return;
      }

      // ドロップされる要素。ラベルや編集アイコン上でもタブ自体を対象にする
      const target = this.fleetTabElement(e.target);
      if (!target) {
        return;
      }
      target.style.backgroundColor = '';
      if (target.id) {
        // 自身へのドロップ なにもなし
        return;
      }

      const fleetTabs = document.querySelectorAll('.fleet-tab.v-tab');
      let fromIndex = -1;
      let toIndex = -1;
      for (let i = 0; i < fleetTabs.length; i += 1) {
        if (fleetTabs[i] === target) {
          toIndex = i;
        }
        if (fleetTabs[i] === draggingDiv) {
          fromIndex = i;
        }
      }

      if (fromIndex >= 0 && toIndex >= 0 && fromIndex !== toIndex) {
        const fromFleet = this.fleetInfo.fleets[fromIndex];
        const toFleet = this.fleetInfo.fleets[toIndex];

        this.fleetInfo.fleets[toIndex] = new Fleet({ fleet: fromFleet });
        this.fleetInfo.fleets[fromIndex] = new Fleet({ fleet: toFleet });

        const names = this.fleetInfo.fleetNames.concat();
        while (names.length < this.fleetInfo.fleets.length) {
          names.push('');
        }
        const movedName = names[fromIndex];
        names[fromIndex] = names[toIndex];
        names[toIndex] = movedName;
        this.fleetInfo.fleetNames.splice(0, this.fleetInfo.fleetNames.length, ...names);
        // 12隻表示の第2艦隊タブは非表示なので、そこへ追従すると空の画面になる
        this.swappedFleetTabIndex = this.isShow12 && toIndex === 1 ? -1 : toIndex;
      }
    },
    dragEnd(e: DragEvent) {
      // 後片付け
      const target = this.fleetTabElement(e.target);
      if (target) {
        target.style.opacity = '1';
        target.style.backgroundColor = '';
        target.id = '';
      }

      const movedIndex = this.swappedFleetTabIndex;
      this.swappedFleetTabIndex = -1;
      if (movedIndex >= 0) {
        // タブ追従の change で履歴用の更新を上書きしない
        this.suppressFleetTabChange = true;
        this.tab = `fleet${movedIndex}`;
        this.setInfo(new FleetInfo({ info: this.fleetInfo, mainFleetIndex: movedIndex }));
        this.$nextTick(() => {
          this.suppressFleetTabChange = false;
        });
        return;
      }

      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
    },
    toggleBulkTarget() {
      const newArray = [];
      if (this.bulkUpdateTarget.some((v) => !v)) {
        for (let i = 0; i < this.bulkUpdateTarget.length; i += 1) {
          newArray.push(1);
        }
      } else {
        for (let i = 0; i < this.bulkUpdateTarget.length; i += 1) {
          newArray.push(0);
        }
      }

      this.bulkUpdateTarget = newArray;
    },
    setShipLevel(level: number) {
      this.allShipLevel = level;
      this.bulkUpdateAllShip({ level });
    },
    resetFleetAsw() {
      this.bulkUpdateAllShip({ asw: 0 });
    },
    resetFleetLuck() {
      this.bulkUpdateAllShip({ luck: 0 });
    },
    resetFleetHP() {
      this.bulkUpdateAllShip({ hp: 0 });
    },
    bulkUpdateAllShip(shipBuilder: ShipBuilder) {
      // 指定ビルダーで装備情報一括更新
      const { fleets } = this.fleetInfo;
      for (let i = 0; i < fleets.length; i += 1) {
        if (!this.bulkUpdateTarget[i]) {
          continue;
        }
        const { ships } = fleets[i];
        for (let j = 0; j < ships.length; j += 1) {
          ships[j] = new Ship({
            ship: ships[j],
            level: shipBuilder.level,
            hp: shipBuilder.hp,
            asw: shipBuilder.asw,
            luck: shipBuilder.luck,
          });
        }
        fleets[i] = new Fleet({ fleet: fleets[i] });
      }

      const newInfo = new FleetInfo({ info: this.fleetInfo });
      // 閉じるまで計算はさせない
      newInfo.calculated = true;
      this.setInfo(newInfo);
    },
    getLevelValue(value: number) {
      return Const.PROF_LEVEL_BORDER[value];
    },
    setLevel(index: number) {
      this.bulkUpdateAllItem({ level: Const.PROF_LEVEL_BORDER[index] });
    },
    setRemodel(remodel: number) {
      this.bulkUpdateAllItem({ remodel });
    },
    resetSlot() {
      this.bulkUpdateAllItem({}, true);
    },
    setSlot(value: number) {
      this.bulkUpdateAllItem({ slot: value }, true);
    },
    setMaxLevelOnlyFighter() {
      this.bulkUpdateAllItem({ level: 120 }, false, true);
    },
    bulkUpdateAllItem(itemBuilder: ItemBuilder, isResetSlot = false, onlyFighter = false) {
      // 指定ビルダーで装備情報一括更新
      const { fleets } = this.fleetInfo;
      for (let i = 0; i < fleets.length; i += 1) {
        if (!this.bulkUpdateTarget[i]) {
          continue;
        }
        const { ships } = fleets[i];
        for (let j = 0; j < ships.length; j += 1) {
          const shipSlots = ships[j].slots;
          const { items } = ships[j];
          for (let k = 0; k < items.length; k += 1) {
            if (!onlyFighter || (onlyFighter && items[k].data.isFighter)) {
              const isPlane = items[k] && items[k].data.isPlane;
              const slot = itemBuilder.slot ? Math.min(itemBuilder.slot, shipSlots[k]) : shipSlots[k];
              items[k] = new Item({
                item: items[k],
                slot: isResetSlot && isPlane ? slot : undefined,
                remodel: items[k].data.canRemodel ? itemBuilder.remodel : undefined,
                level: itemBuilder.level,
              });
            }
          }

          const newExItem = new Item({
            item: ships[j].exItem,
            remodel: ships[j].exItem.data.canRemodel ? itemBuilder.remodel : undefined,
            level: itemBuilder.level,
          });
          ships[j] = new Ship({ ship: ships[j], exItem: newExItem });
        }
        fleets[i] = new Fleet({ fleet: fleets[i] });
      }

      const newInfo = new FleetInfo({ info: this.fleetInfo });
      // 閉じるまで計算はさせない
      newInfo.calculated = true;
      this.setInfo(newInfo);
    },
    closeBulkUpdateDialog() {
      this.bulkUpdateDialog = false;
      this.onBulkUpdateDialogToggle();
    },
    onBulkUpdateDialogToggle() {
      if (!this.bulkUpdateDialog) {
        this.setInfo(new FleetInfo({ info: this.fleetInfo }));
      }
    },
    optimizeFighterSlot() {
      const { ships } = this.value.fleets[this.value.mainFleetIndex];
      const newShips = Optimizer.getOptimizedFighterFleet(ships);
      this.value.fleets[this.value.mainFleetIndex] = new Fleet({ ships: newShips });
      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
    },
    autoEquipShip(fleetIndex: number, shipIndex: number) {
      const fleet = this.fleetInfo.fleets[fleetIndex];
      const ship = fleet && fleet.ships[shipIndex];
      if (!ship || ship.isEmpty || ship.isTray || !ship.data.id) {
        return;
      }

      this.autoEquipTarget = [fleetIndex, shipIndex];
      this.autoEquipExpandReleased = ship.releaseExpand;
      this.autoEquipLockWarningId = '';
      this.autoEquipUnmetText = '';
      this.autoEquipUnmet = emptyAutoEquipUnmet();
      this.syncAutoEquipChoices(ship);
      // 空母を開いたとき、目標が砲戦火力・夜戦火力なら雷装を初期選択にする
      if (ship.data.isCV && (this.autoEquipGoalId === 'dayBattleFirePower' || this.autoEquipGoalId === 'nightBattleFirePower')) {
        this.autoEquipGoalId = 'torpedo';
      }
      this.autoEquipOpeningTorpedo = defaultOpeningTorpedo(ship, this.autoEquipOpeningTorpedoAvailable);
      this.isMobile = window.innerWidth < 600;
      this.autoEquipDialog = true;
    },
    autoEquipIcon(iconTypeId: number): string {
      return `./img/type/icon${iconTypeId}.png`;
    },
    autoEquipUsesExpand(ship: Ship): boolean {
      return ship.releaseExpand || this.autoEquipUseExpand;
    },
    autoEquipAttackItems(options: { id: string; labelKey: string }[], priority: string[]): { id: string; text: string }[] {
      const ranked: { id: string; text: string }[][] = [];
      for (let i = 0; i < priority.length; i += 1) {
        ranked.push([]);
      }
      const rest: { id: string; text: string }[] = [];
      for (let i = 0; i < options.length; i += 1) {
        const attack = options[i];
        const item = { id: attack.id, text: `${this.$t(attack.labelKey)}` };
        const index = priority.indexOf(attack.id);
        if (index >= 0) {
          ranked[index].push(item);
        } else {
          rest.push(item);
        }
      }
      const items = [{ id: '', text: `${this.$t('Fleet.指定なし')}` }];
      for (let i = 0; i < ranked.length; i += 1) {
        for (let j = 0; j < ranked[i].length; j += 1) {
          items.push(ranked[i][j]);
        }
      }
      return items.concat(rest);
    },
    setAutoEquipDayAttack(attackId: string) {
      this.replaceAutoEquipAttack('day', attackId);
    },
    setAutoEquipNightAttack(attackId: string) {
      this.replaceAutoEquipAttack('night', attackId);
    },
    resetAutoEquipConditions() {
      this.autoEquipDayAttack = '';
      this.autoEquipNightAttack = '';
      this.autoEquipOpeningAsw = false;
      this.autoEquipOpeningTorpedo = false;
      this.autoEquipRocketBarrage = false;
      this.autoEquipSpeed = '';
      this.autoEquipRequired = [];
      this.autoEquipLockWarningId = '';
      this.autoEquipUnmetText = '';
      this.autoEquipUnmet = emptyAutoEquipUnmet();
      const expandChanged = this.autoEquipUseExpand;
      this.autoEquipUseExpand = false;
      if (expandChanged) {
        this.refreshAutoEquipScope();
      }
    },
    setAutoEquipSpeed(speedId: string) {
      const next = speedId || '';
      const changed = next !== this.autoEquipSpeed;
      this.autoEquipSpeed = next;
      if (changed) {
        this.clearAutoEquipUnmetField('speed');
      }
    },
    replaceAutoEquipAttack(field: 'day' | 'night', attackId: string) {
      const next = attackId || '';
      const current = field === 'day' ? this.autoEquipDayAttack : this.autoEquipNightAttack;
      const before = this.autoEquipRequiredSelection.concat();
      if (field === 'day') {
        this.autoEquipDayAttack = next;
      } else {
        this.autoEquipNightAttack = next;
      }
      this.autoEquipLockWarningId = '';
      if (next === current) {
        return;
      }
      this.clearAutoEquipUnmetField(field);
      this.clearAutoEquipUnmetRequired(this.changedAutoEquipRequired(before));
    },
    changedAutoEquipRequired(before: string[]): string[] {
      const after = this.autoEquipRequiredSelection;
      const changed: string[] = [];
      for (let i = 0; i < before.length; i += 1) {
        if (!after.includes(before[i])) {
          changed.push(before[i]);
        }
      }
      for (let i = 0; i < after.length; i += 1) {
        if (!before.includes(after[i])) {
          changed.push(after[i]);
        }
      }
      return changed;
    },
    clearAutoEquipUnmetField(field: 'day' | 'night' | 'openingAsw' | 'openingTorpedo' | 'rocketBarrage' | 'speed') {
      if (!this.autoEquipUnmet[field]) {
        return;
      }
      this.autoEquipUnmet[field] = false;
      this.hideAutoEquipUnmetTextIfClear();
    },
    clearAutoEquipUnmetRequired(ids: string[]) {
      const { required } = this.autoEquipUnmet;
      const next: string[] = [];
      for (let i = 0; i < required.length; i += 1) {
        if (!ids.includes(required[i])) {
          next.push(required[i]);
        }
      }
      if (next.length === required.length) {
        return;
      }
      this.autoEquipUnmet.required = next;
      this.hideAutoEquipUnmetTextIfClear();
    },
    hideAutoEquipUnmetTextIfClear() {
      const unmet = this.autoEquipUnmet;
      const remains = unmet.day || unmet.night || unmet.openingAsw || unmet.openingTorpedo || unmet.rocketBarrage || unmet.speed || unmet.required.length > 0;
      if (!remains) {
        this.autoEquipUnmetText = '';
      }
    },
    speedChoiceEnabled(id: string): boolean {
      return this.autoEquipSpeedOptions.some((option) => option.id === id);
    },
    openingTorpedoAvailableFor(ship: Ship): boolean {
      const masters = (this.$store.state.items as ItemMaster[]) || [];
      return canOpeningTorpedo(
        ship,
        masters,
        (master, slot, remodel) => ShipValidation.isValidItem(ship.data, master, slot, remodel),
        this.autoEquipUsesExpand(ship),
      );
    },
    rocketBarrageAvailableFor(ship: Ship): boolean {
      const masters = (this.$store.state.items as ItemMaster[]) || [];
      return canEquipRocketBarrage(
        ship,
        masters,
        (master, slot, remodel) => ShipValidation.isValidItem(ship.data, master, slot, remodel),
        this.autoEquipUsesExpand(ship),
      );
    },
    refreshAutoEquipScope() {
      const fleetIndex = this.autoEquipTarget[0];
      const shipIndex = this.autoEquipTarget[1];
      const fleet = this.fleetInfo.fleets[fleetIndex];
      const ship = fleet && fleet.ships[shipIndex];
      if (!ship) {
        return;
      }
      this.syncAutoEquipChoices(ship);
    },
    syncAutoEquipChoices(ship: Ship) {
      this.autoEquipOptions = this.requirementOptionsFor(ship);
      this.autoEquipDayOptions = this.dayAttackOptionsFor(ship);
      this.autoEquipNightOptions = this.nightAttackOptionsFor(ship);
      this.autoEquipOpeningAswAvailable = canOpeningAsw(ship);
      this.autoEquipOpeningTorpedoAvailable = this.openingTorpedoAvailableFor(ship);
      this.autoEquipRocketBarrageAvailable = this.rocketBarrageAvailableFor(ship);
      if (!this.autoEquipRocketBarrageAvailable) {
        this.autoEquipRocketBarrage = false;
      }
      const speedShip = this.autoEquipUsesExpand(ship) && !ship.releaseExpand
        ? new Ship({ ship, releaseExpand: true })
        : ship;
      this.autoEquipSpeedOptions = listSpeedChoices(speedShip);
      const goals = goalsForShip(
        ship,
        (this.$store.state.items as ItemMaster[]) || [],
        (master, slot, remodel) => ShipValidation.isValidItem(ship.data, master, slot, remodel),
        this.autoEquipUsesExpand(ship),
      );
      this.autoEquipGoals = goals;
      if (ship.data.isCV && !this.autoEquipGoalPicked) {
        this.autoEquipGoalId = 'torpedo';
      } else if (!goals.some((goal) => goal.id === this.autoEquipGoalId)) {
        this.autoEquipGoalId = goals[0].id;
      }
    },
    dayAttackOptionsFor(ship: Ship): DayAttackChoice[] {
      const masters = (this.$store.state.items as ItemMaster[]) || [];
      return listDayAttacks(
        ship,
        masters,
        (master, slot, remodel) => ShipValidation.isValidItem(ship.data, master, slot, remodel),
        this.autoEquipUsesExpand(ship),
      );
    },
    nightAttackOptionsFor(ship: Ship): NightAttackChoice[] {
      const masters = (this.$store.state.items as ItemMaster[]) || [];
      return listNightAttacks(
        ship,
        masters,
        (master, slot, remodel) => ShipValidation.isValidItem(ship.data, master, slot, remodel),
        this.autoEquipUsesExpand(ship),
      );
    },
    requirementOptionsFor(ship: Ship): { id: string; labelKey: string; iconId: number; iconFile?: string }[] {
      const masters = (this.$store.state.items as ItemMaster[]) || [];
      const slots: number[] = [];
      for (let i = 0; i < ship.items.length; i += 1) {
        slots.push(i);
      }
      if (this.autoEquipUsesExpand(ship)) {
        slots.push(Const.EXPAND_SLOT_INDEX);
      }
      const equippable = new Set<number>();
      const equippableIcons = new Set<number>();
      for (let i = 0; i < masters.length; i += 1) {
        const master = masters[i];
        if (!master.id || master.isEnemyItem) {
          continue;
        }
        if (equippable.has(master.apiTypeId) && equippableIcons.has(master.iconTypeId)) {
          continue;
        }
        for (let s = 0; s < slots.length; s += 1) {
          if (ShipValidation.isValidItem(ship.data, master, slots[s], 0)) {
            equippable.add(master.apiTypeId);
            equippableIcons.add(master.iconTypeId);
            break;
          }
        }
      }
      const options: { id: string; labelKey: string; iconId: number; iconFile?: string }[] = [];
      for (let i = 0; i < AUTO_EQUIP_REQUIREMENTS.length; i += 1) {
        const option = AUTO_EQUIP_REQUIREMENTS[i];
        let allowed = false;
        for (let t = 0; t < option.types.length; t += 1) {
          if (equippable.has(option.types[t])) {
            allowed = true;
            break;
          }
        }
        const iconTypes = option.iconTypes || [];
        for (let t = 0; t < iconTypes.length && !allowed; t += 1) {
          if (equippableIcons.has(iconTypes[t])) {
            allowed = true;
          }
        }
        if (allowed) {
          options.push({
            id: option.id, labelKey: option.labelKey, iconId: option.iconId, iconFile: option.iconFile,
          });
        }
      }
      return options;
    },
    autoEquipRequiredHasError(id: string): boolean {
      return id === this.autoEquipLockWarningId || this.autoEquipUnmet.required.includes(id);
    },
    confirmAutoEquip() {
      const fleetIndex = this.autoEquipTarget[0];
      const shipIndex = this.autoEquipTarget[1];
      const evaluated = this.applyAutoEquip(fleetIndex, shipIndex);
      if (!evaluated) {
        return;
      }
      this.showAutoEquipReport(evaluated);
    },
    showAutoEquipReport(ship: Ship) {
      const day = this.autoEquipDayOptions.find((option) => option.id === this.activeDayAttack);
      const night = this.autoEquipNightOptions.find((option) => option.id === this.activeNightAttack);
      const speed = this.autoEquipSpeedOptions.find((option) => option.id === this.activeSpeed);
      const selected = new Set(this.autoEquipRequired.concat(this.autoEquipLockedRequired));
      const visible = new Set(this.autoEquipOptions.map((option) => option.id));
      const requirements: AutoEquipRequirement[] = [];
      for (let i = 0; i < AUTO_EQUIP_REQUIREMENTS.length; i += 1) {
        const option = AUTO_EQUIP_REQUIREMENTS[i];
        if (selected.has(option.id) && visible.has(option.id)) {
          requirements.push(option);
        }
      }
      const checks = listAutoEquipChecks(ship, {
        dayAttackId: day ? day.id : '',
        dayAttackLabelKey: day ? day.labelKey : '',
        nightAttackId: night ? night.id : '',
        nightAttackLabelKey: night ? night.labelKey : '',
        openingAsw: this.autoEquipOpeningAsw && this.autoEquipOpeningAswAvailable,
        openingTorpedo: this.autoEquipOpeningTorpedo && this.autoEquipOpeningTorpedoAvailable,
        rocketBarrage: this.autoEquipRocketBarrage && this.autoEquipRocketBarrageAvailable,
        speed: speed ? speed.speed : 0,
        speedLabelKey: speed ? speed.labelKey : '',
        requirements,
      });
      const unmet = emptyAutoEquipUnmet();
      for (let i = 0; i < checks.length; i += 1) {
        if (checks[i].met) {
          continue;
        }
        const { key } = checks[i];
        if (key === 'day') {
          unmet.day = true;
        } else if (key === 'night') {
          unmet.night = true;
        } else if (key === 'openingAsw') {
          unmet.openingAsw = true;
        } else if (key === 'openingTorpedo') {
          unmet.openingTorpedo = true;
        } else if (key === 'rocketBarrage') {
          unmet.rocketBarrage = true;
        } else if (key === 'speed') {
          unmet.speed = true;
        } else {
          unmet.required.push(key);
        }
      }
      const failed = unmet.day || unmet.night || unmet.openingAsw || unmet.openingTorpedo || unmet.rocketBarrage || unmet.speed || unmet.required.length > 0;
      if (!failed) {
        this.autoEquipUnmetText = '';
        this.autoEquipUnmet = unmet;
        this.autoEquipDialog = false;
        return;
      }
      this.autoEquipUnmet = unmet;
      this.autoEquipUnmetText = `${this.$t('Fleet.自動搭載未達')}`;
      if (ship.releaseExpand) {
        this.autoEquipExpandReleased = true;
      }
    },
    applyAutoEquip(fleetIndex: number, shipIndex: number): Ship | undefined {
      const fleet = this.fleetInfo.fleets[fleetIndex];
      const ship = fleet && fleet.ships[shipIndex];
      if (!fleet || !ship || ship.isEmpty || ship.isTray || !ship.data.id) {
        return undefined;
      }

      const setting = this.$store.state.siteSetting as SiteSetting;
      let stockMode = setting.isStockOnlyForItemList;
      let stocks = this.$store.state.itemStock as ItemStock[];
      if (this.$store.getters.getExistsTempStock) {
        stocks = this.$store.state.tempItemStock as ItemStock[];
        stockMode = true;
      }
      if (stockMode && (!stocks || !stocks.length)) {
        stockMode = false;
      }

      const masters = (this.$store.state.items as ItemMaster[]) || [];
      const used = this.usedItemsForAutoEquip(fleetIndex, shipIndex);
      const supplies = buildAutoEquipSupplies(masters, stockMode, stocks || [], used);
      const selected = new Set(this.autoEquipRequired.concat(this.autoEquipLockedRequired));
      const visible = new Set(this.autoEquipOptions.map((option) => option.id));
      const groups: { types: number[]; iconTypes: number[] }[] = [];
      for (let i = 0; i < AUTO_EQUIP_REQUIREMENTS.length; i += 1) {
        const option = AUTO_EQUIP_REQUIREMENTS[i];
        if (selected.has(option.id) && visible.has(option.id)) {
          groups.push({ types: option.types, iconTypes: option.iconTypes || [] });
        }
      }
      const useExpand = this.autoEquipUsesExpand(ship);
      const searchShip = useExpand && !ship.releaseExpand ? new Ship({ ship, releaseExpand: true }) : ship;
      let goal = constrainGoal(createAutoEquipGoal(this.autoEquipGoalId, searchShip), groups);
      const dayId = this.autoEquipDayOptions.some((option) => option.id === this.autoEquipDayAttack)
        ? this.autoEquipDayAttack
        : '';
      if (dayId) {
        goal = constrainDayAttack(goal, dayId);
      }
      const nightId = this.autoEquipNightOptions.some((option) => option.id === this.autoEquipNightAttack)
        ? this.autoEquipNightAttack
        : '';
      if (nightId) {
        goal = constrainNightAttack(goal, nightId);
      }
      if (this.autoEquipOpeningAsw && this.autoEquipOpeningAswAvailable) {
        goal = constrainOpeningAsw(goal);
      }
      if (this.autoEquipOpeningTorpedo && this.autoEquipOpeningTorpedoAvailable) {
        goal = constrainOpeningTorpedo(goal);
      }
      if (this.autoEquipRocketBarrage && this.autoEquipRocketBarrageAvailable) {
        goal = constrainRocketBarrage(goal);
      }
      const speed = this.autoEquipSpeedOptions.find((option) => option.id === this.autoEquipSpeed);
      if (speed) {
        goal = constrainSpeed(goal, speed.speed);
      }
      const result = optimizeLoadout(
        searchShip,
        supplies,
        goal,
        (master, slot, remodel) => ShipValidation.isValidItem(ship.data, master, slot, remodel),
      );
      if (!result.improved) {
        return ship;
      }

      const initialLevels = setting.planeInitialLevels || [];
      const before = ship.items.concat(ship.exItem);
      const after: Item[] = [];
      for (let slot = 0; slot < ship.items.length; slot += 1) {
        after.push(result.items[slot] || new Item());
      }
      after.push(result.exItem || new Item());
      const kept = assignKeptProficiency(before, after);
      const initialLevel = (target: Item) => {
        const initData = initialLevels.find((row) => row.id === target.data.apiTypeId);
        return initData ? initData.level : 0;
      };
      let next = ship;
      for (let slot = 0; slot < next.items.length; slot += 1) {
        next = next.putItem(after[slot], slot, initialLevels, kept[slot]);
      }
      if (ship.releaseExpand || useExpand) {
        const keptLevel = kept[ship.items.length];
        const exLevel = keptLevel !== undefined ? keptLevel : initialLevel(result.exItem);
        next = next.putItem(result.exItem, Const.EXPAND_SLOT_INDEX, initialLevels, exLevel);
      }
      fleet.ships[shipIndex] = next;
      this.fleetInfo.fleets[fleetIndex] = new Fleet({ fleet, ships: fleet.ships.concat() });
      this.setInfo(new FleetInfo({ info: this.fleetInfo }));
      return next;
    },
    usedItemsForAutoEquip(fleetIndex: number, shipIndex: number): { id: number; remodel: number }[] {
      const used: { id: number; remodel: number }[] = [];
      const pushItem = (item: Item) => {
        if (item.data.id > 0) {
          used.push({ id: item.data.id, remodel: item.remodel });
        }
      };
      const { fleetInfo } = this;
      for (let i = 0; i < fleetInfo.fleets.length; i += 1) {
        const { ships } = fleetInfo.fleets[i];
        for (let j = 0; j < ships.length; j += 1) {
          const target = ships[j];
          if (!target.isActive || (i === fleetIndex && j === shipIndex)) {
            continue;
          }
          for (let slot = 0; slot < target.items.length; slot += 1) {
            pushItem(target.items[slot]);
          }
          pushItem(target.exItem);
        }
      }
      const mainData = this.$store.state.mainSaveData as SaveData;
      const manager = mainData && mainData.tempData ? mainData.tempData[mainData.tempIndex] : undefined;
      if (manager) {
        const { airbases } = manager.airbaseInfo;
        for (let i = 0; i < airbases.length; i += 1) {
          const { items } = airbases[i];
          for (let j = 0; j < items.length; j += 1) {
            pushItem(items[j]);
          }
        }
      }
      return used;
    },
    showBulkUpdateDialog() {
      this.isMobile = window.innerWidth < 600;
      this.bulkUpdateDialog = true;
    },
    initializeOutput() {
      // 画像出力初期化
      const saveData = this.$store.state.mainSaveData as SaveData;
      if (!saveData) {
        return;
      }
      const manager = saveData.tempData[saveData.tempIndex];
      if (!manager) {
        return;
      }

      // 出力更新対象艦隊を拡張
      const needCount = this.fleetCount - this.gkcoiOutputTarget.length;
      if (needCount > 0) {
        for (let i = 0; i < needCount; i += 1) {
          this.gkcoiOutputTarget.push(0);
        }
      } else {
        this.gkcoiOutputTarget = this.gkcoiOutputTarget.filter((v, i) => i < this.fleetCount);
      }

      if (this.gkcoiOutputTarget.every((v) => !v)) {
        // 初期選択艦隊を自動解決
        const newArray = this.gkcoiOutputTarget.concat();
        newArray[0] = 1;
        if (manager.fleetInfo.isUnion) {
          newArray[1] = 1;
        }
        this.gkcoiOutputTarget = newArray;
      }
    },
    generateImage() {
      // 連打禁止
      this.enabledOutput = false;
      this.generatedCanvas = undefined;
      this.generatingImage = true;
      this.generateError = '';
      const imageArea = document.getElementById('image-area') as HTMLDivElement;
      imageArea.innerHTML = '';

      const saveData = this.$store.state.mainSaveData as SaveData;
      if (!saveData) {
        return;
      }
      const manager = saveData.tempData[saveData.tempIndex];
      if (!manager) {
        return;
      }

      // ターゲットの艦隊に絞る
      const targetFleets = manager.fleetInfo.fleets.filter((v, i) => !!this.gkcoiOutputTarget[i]);

      if (targetFleets.every((v) => v.ships.every((w) => w.isEmpty || !w.isActive))) {
        this.enabledOutput = true;
        this.generatingImage = false;
        this.generateError = `${this.$t('Fleet.艦隊に艦娘が設定されていません。')}`;
        return;
      }

      const newManager = new CalcManager();
      newManager.fleetInfo = new FleetInfo({ info: manager.fleetInfo, fleets: targetFleets });
      newManager.airbaseInfo = new AirbaseInfo({ info: manager.airbaseInfo });

      const deck = Convert.createDeckBuilder(newManager, this.$store.state.cellInfos, true);
      if (deck.f1 && !Object.keys(deck.f1).length) delete deck.f1;
      if (deck.f2 && !Object.keys(deck.f2).length) delete deck.f2;
      if (deck.f3 && !Object.keys(deck.f3).length) delete deck.f3;
      if (deck.f4 && !Object.keys(deck.f4).length) delete deck.f4;

      const gkcoiBuilder = Object.assign(deck, {
        lang: this.gkcoiLang,
        theme: this.gkcoiTheme,
        cmt: saveData.remarks,
      }) as DeckBuilder;
      generate(gkcoiBuilder, {
        start2URL: 'https://raw.githubusercontent.com/noro6/kc-web/master/public/START2.json',
        shipURL: 'https://raw.githubusercontent.com/noro6/kc-web/master/public/img/ship',
      })
        .then((canvas) => {
          canvas.style.maxWidth = '100%';
          imageArea.appendChild(canvas);
          this.generatedCanvas = canvas;
          this.generatingImage = false;
        })
        .catch((e) => {
          this.generatingImage = false;
          this.generateError = e;
        })
        .finally(() => {
          this.enabledOutput = true;
        });
    },
    saveImage() {
      const canvas = this.generatedCanvas;
      if (canvas) {
        const setting = this.$store.state.siteSetting as SiteSetting;
        const base64 = canvas.toDataURL(setting.imageType === 'png' ? 'image/png' : 'image/jpeg');
        const download = document.getElementById('gkcoi-download') as HTMLAnchorElement;
        download.href = base64;
        download.download = `fleet_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${setting.imageType}`;
        download.click();
      }
    },
    getShipName(ship: ShipMaster) {
      if (ship.name && this.needTrans) {
        const shipName = ShipMaster.getSuffix(ship);
        const trans = (v: string) => (v ? `${this.$t(v)}` : '');
        return shipName.map((v) => trans(v)).join('');
      }
      return ship.name ? ship.name : '';
    },
    getItemName(name: string) {
      if (this.needTrans && name) {
        return this.$t(`${name}`);
      }
      return name || `${this.$t('Fleet.未装備')}`;
    },
    saveMainScroll() {
      this.backScrollY = window.scrollY;
      this.backScrollX = window.scrollX;

      document.body.style.position = 'fixed';
      document.body.style.top = `-${this.backScrollY}px`;
      document.body.style.left = `${this.backScrollX}px`;
    },
    restoreMainScroll() {
      document.body.style.position = '';
      document.body.style.top = '0px';
      document.body.style.left = '0px';

      window.scrollTo({ top: this.backScrollY, left: this.backScrollX });
    },
  },
});
</script>
