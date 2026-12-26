<template>
  <v-dialog :value="value" @input="$emit('input', $event)" width="560" :fullscreen="isMobile" scrollable>
    <v-card v-if="hasTarget" class="detail-dialog-card">
      <div class="pt-2 pb-2 px-3 d-flex align-center">
        <div class="d-flex align-center flex-grow-1 min-width-0">
          <template v-if="mode !== 'item' && shipMaster">
            <div>
              <v-img :src="`./img/ship/banner/${shipMaster.id}.png`" height="32" width="128" />
            </div>
            <div class="ml-2 min-width-0">
              <div class="text-subtitle-2 font-weight-medium text-truncate">{{ getShipName(shipMaster, mode === 'ship') }}</div>
              <div class="caption text--secondary">
                {{ mode === 'orig' ? $t('Database.艦娘単位統合') : $t('Database.改装形態別') }}
              </div>
            </div>
          </template>
          <template v-else-if="mode === 'item' && itemMaster">
            <div>
              <v-img :src="`./img/type/icon${itemMaster.iconTypeId}.png`" height="30" width="30" />
            </div>
            <div class="ml-2 text-subtitle-2 font-weight-medium text-truncate">
              {{ needTrans ? $t(`${itemMaster.name}`) : itemMaster.name }}
            </div>
          </template>
        </div>
        <v-btn v-if="mode === 'ship' && shipMaster" small text color="primary" class="mr-1" @click="switchToOrig">
          {{ $t('Database.系統統計へ') }}
        </v-btn>
        <v-btn icon @click="$emit('input', false)">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </div>
      <v-divider />
      <v-card-text class="pa-3">
        <!-- 自分の所持状況サマリ -->
        <v-alert v-if="mySummaryText" dense text :type="myOwnedFlag ? 'info' : 'warning'" class="mb-3 text-caption">
          {{ mySummaryText }}
        </v-alert>

        <!-- ===== 艦娘 orig モード ===== -->
        <template v-if="mode === 'orig' && origStat">
          <!-- メイン艦Lv分布ヒストグラム -->
          <div class="mb-3">
            <div class="d-flex align-center mb-1">
              <span class="caption font-weight-medium">{{ $t('Database.メイン艦Lv分布') }}</span>
              <span v-if="myOrigHighlightBin >= 0" class="ml-auto caption orange--text text--darken-1">
                ■ {{ $t('Database.あなたの最高Lv帯') }} (Lv.{{ myOrigMaxLevel }})
              </span>
            </div>
            <statics-bar-chart
              :labels="analyzeResult.meta.levelBins"
              :values="origStat.lh"
              :highlight-index="myOrigHighlightBin"
              :height="170"
            />
          </div>

          <!-- 保有隻数分布バー -->
          <div class="mb-3">
            <div class="caption font-weight-medium mb-1">{{ $t('Database.保有隻数分布') }}</div>
            <div class="dist-stack-bar">
              <div
                v-for="(seg, idx) in origCountDistSegments"
                :key="`cd_${idx}`"
                class="dist-stack-seg"
                :style="{ width: `${seg.rate}%`, backgroundColor: seg.color }"
                :title="`${seg.label}: ${seg.rate}% (${seg.count.toLocaleString()})`"
              >
                <span v-if="seg.rate >= 11">{{ seg.label }} {{ seg.rate }}%</span>
              </div>
            </div>
            <div class="d-flex flex-wrap mt-1 caption text--secondary dist-legend">
              <div v-for="(seg, idx) in origCountDistSegments" :key="`cdl_${idx}`" class="mr-3 d-flex align-center">
                <span class="legend-dot mr-1" :style="{ backgroundColor: seg.color }" />
                <span>{{ seg.label }}: {{ seg.rate }}% ({{ seg.count.toLocaleString() }})</span>
              </div>
            </div>
          </div>

          <!-- 全体 vs 上位20%提督 比較 -->
          <div v-if="origCohortComparison.length" class="mb-3">
            <div class="caption font-weight-medium mb-1">
              {{ $t('Database.全体と上位20%提督の比較') }}
              <span class="text--secondary ml-1">({{ $t('Database.上位20%提督説明') }})</span>
            </div>
            <v-simple-table dense class="compact-table">
              <thead>
                <tr>
                  <th></th>
                  <th class="text-right">{{ $t('Database.全体') }}</th>
                  <th class="text-right">{{ $t('Database.上位20%提督') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in origCohortComparison" :key="`co_${idx}`">
                  <td class="caption">{{ $t(`Database.${row.label}`) }}</td>
                  <td class="text-right caption">{{ row.allVal }}</td>
                  <td class="text-right caption font-weight-medium primary--text">{{ row.topVal }}</td>
                </tr>
              </tbody>
            </v-simple-table>
          </div>

          <!-- 基本指標 -->
          <v-simple-table dense class="compact-table mb-3">
            <tbody>
              <tr v-for="(row, idx) in origDetailRows" :key="`or_${idx}`">
                <td class="caption">{{ $t(`Database.${row.header}`) }}</td>
                <td class="text-right caption">{{ row.value }}</td>
              </tr>
            </tbody>
          </v-simple-table>

          <!-- 改装形態別内訳 -->
          <div v-if="origFormRows.length > 1" class="mb-3">
            <div class="caption font-weight-medium mb-1">{{ $t('Database.改装形態別の内訳') }}</div>
            <v-simple-table dense class="compact-table">
              <thead>
                <tr>
                  <th>{{ $t('Common.艦娘名') }}</th>
                  <th class="text-right">{{ $t('Database.在籍率') }}</th>
                  <th class="text-right">{{ $t('Database.総在籍数') }}</th>
                  <th class="text-right">{{ $t('Database.Lv平均') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in origFormRows"
                  :key="`fm_${row.master.id}`"
                  class="clickable-row"
                  @click="$emit('select-target', { mode: 'ship', id: row.master.id })"
                >
                  <td class="py-1">
                    <div class="d-flex align-center">
                      <v-img :src="`./img/ship/banner/${row.master.id}.png`" height="22" width="88" class="flex-grow-0 mr-1" />
                      <span class="caption text-truncate">{{ getShipName(row.master, true) }}</span>
                    </div>
                  </td>
                  <td class="text-right caption">{{ row.rate }}%</td>
                  <td class="text-right caption">{{ row.totalCount.toLocaleString() }}</td>
                  <td class="text-right caption">{{ row.avgLevel.toFixed(1) }}</td>
                </tr>
              </tbody>
            </v-simple-table>
          </div>

          <!-- Lv偏差値計算機 -->
          <v-divider class="my-2" />
          <div class="d-flex align-center">
            <span class="caption mr-3">{{ $t('Database.Lv偏差値計算') }}</span>
            <v-text-field v-model.number="manualLevel" type="number" dense hide-details label="Lv" :max="maxLevel" min="1" class="manual-lv-input" />
            <div class="ml-auto font-weight-medium">{{ deviationValue }}</div>
          </div>
        </template>

        <!-- ===== 艦娘 改装形態別モード ===== -->
        <template v-else-if="mode === 'ship' && (shipStat || slotExpansionShipStat)">
          <v-simple-table v-if="shipStat" dense class="compact-table mb-3">
            <tbody>
              <tr v-for="(row, idx) in shipDetailRows" :key="`sr_${idx}`">
                <td class="caption">{{ $t(`Database.${row.header}`) }}</td>
                <td class="text-right caption">{{ row.value }}</td>
              </tr>
            </tbody>
          </v-simple-table>

          <!-- 格納庫増設詳細 -->
          <div v-if="slotExpansionShipStat && shipMaster && analyzeResult.slotExpansion" class="mb-3">
            <v-divider v-if="shipStat" class="my-2" />
            <div class="d-flex flex-wrap align-center mb-2">
              <v-icon small color="primary" class="mr-1">mdi-airplane</v-icon>
              <span class="caption font-weight-bold">{{ $t('Database.格納庫増設') }}</span>
              <span class="ml-auto caption text--secondary">
                {{ slotExpansionBaseNote }}
              </span>
            </div>

            <v-simple-table dense class="compact-table mb-3">
              <tbody>
                <tr v-for="(row, idx) in slotExpansionSummaryRows" :key="`ser_${idx}`">
                  <td class="caption">{{ $t(`Database.${row.header}`) }}</td>
                  <td class="text-right caption">{{ row.value }}</td>
                </tr>
              </tbody>
            </v-simple-table>

            <!-- スロット別内訳 -->
            <div v-if="slotExpansionSlotRows.length" class="mb-3">
              <div class="caption font-weight-medium mb-1">{{ $t('Database.スロット別内訳') }}</div>
              <div v-for="slot in slotExpansionSlotRows" :key="`ses_${slot.slotIndex}`" class="mb-2">
                <div class="d-flex flex-wrap align-center caption slot-detail-header">
                  <div class="text-no-wrap">
                    #{{ slot.slotIndex + 1 }} ({{ $t('Database.初期搭載数') }} {{ slot.baseSlot }})
                  </div>
                  <div class="ml-auto text-no-wrap">
                    <span class="font-weight-medium">{{ slot.adoptedRate.toFixed(1) }}%</span>
                    <span class="text--secondary ml-2">
                      +{{ slot.avgAddedAll.toFixed(2) }} (→{{ slot.avgResultSlot.toFixed(1) }})
                    </span>
                  </div>
                </div>
                <v-progress-linear height="6" rounded color="primary" :value="slot.adoptedRate" class="mt-1" />
              </div>
              <div class="caption text--secondary text-right">
                {{ slotAdoptedAvgNote }}
              </div>
            </div>

            <!-- 配分パターン TOP 5 -->
            <div v-if="slotExpansionPatternRows.length" class="mb-3">
              <div class="caption font-weight-medium mb-1">{{ $t('Database.配分パターン上位') }}</div>
              <div v-for="(pat, idx) in slotExpansionPatternRows" :key="`sep_${idx}`" class="mb-2">
                <div class="d-flex flex-wrap align-center caption pattern-detail-header">
                  <div class="pattern-detail-label">
                    <span class="font-weight-medium mr-1">{{ pat.diffText }}</span>
                    <span class="text--secondary">[{{ pat.resultText }}]</span>
                  </div>
                  <div class="ml-auto text--secondary text-no-wrap">
                    {{ pat.count.toLocaleString() }} ({{ pat.rate.toFixed(1) }}%)
                  </div>
                </div>
                <v-progress-linear height="6" rounded color="teal" :value="pat.rate" class="mt-1" />
              </div>
            </div>

            <!-- 1隻あたり増設機数分布 -->
            <div v-if="slotExpansionDepthSegments.length" class="mb-1">
              <div class="caption font-weight-medium mb-1">{{ $t('Database.増設機数分布') }}</div>
              <div class="dist-stack-bar">
                <div
                  v-for="(seg, idx) in slotExpansionDepthSegments"
                  :key="`sed_${idx}`"
                  class="dist-stack-seg"
                  :style="{ width: `${seg.rate}%`, backgroundColor: seg.color }"
                  :title="`${seg.label}: ${seg.rate}% (${seg.count.toLocaleString()})`"
                >
                  <span v-if="seg.rate >= 11">{{ seg.label }} {{ seg.rate }}%</span>
                </div>
              </div>
              <div class="d-flex flex-wrap mt-1 caption text--secondary dist-legend">
                <div v-for="(seg, idx) in slotExpansionDepthSegments" :key="`sedl_${idx}`" class="mr-3 d-flex align-center">
                  <span class="legend-dot mr-1" :style="{ backgroundColor: seg.color }" />
                  <span>{{ seg.label }}: {{ seg.rate }}% ({{ seg.count.toLocaleString() }})</span>
                </div>
              </div>
            </div>
          </div>

          <template v-if="shipStat">
            <v-divider class="my-2" />
            <div class="d-flex align-center">
              <span class="caption mr-3">{{ $t('Database.Lv偏差値計算') }}</span>
              <v-text-field v-model.number="manualLevel" type="number" dense hide-details label="Lv" :max="maxLevel" min="1" class="manual-lv-input" />
              <div class="ml-auto font-weight-medium">{{ deviationValue }}</div>
            </div>
          </template>
        </template>

        <!-- ===== 装備モード ===== -->
        <template v-else-if="mode === 'item' && itemStat">
          <!-- 全体 vs 上位20%比較 -->
          <div v-if="itemCohortComparison.length" class="mb-3">
            <div class="caption font-weight-medium mb-1">
              {{ $t('Database.全体と上位20%提督の比較') }}
              <span class="text--secondary ml-1">({{ $t('Database.上位20%提督説明') }})</span>
            </div>
            <v-simple-table dense class="compact-table">
              <thead>
                <tr>
                  <th></th>
                  <th class="text-right">{{ $t('Database.全体') }}</th>
                  <th class="text-right">{{ $t('Database.上位20%提督') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in itemCohortComparison" :key="`ico_${idx}`">
                  <td class="caption">{{ $t(`Database.${row.label}`) }}</td>
                  <td class="text-right caption">{{ row.allVal }}</td>
                  <td class="text-right caption font-weight-medium primary--text">{{ row.topVal }}</td>
                </tr>
              </tbody>
            </v-simple-table>
          </div>

          <!-- 所持数分布バー -->
          <div class="mb-3">
            <div class="caption font-weight-medium mb-1">{{ $t('Database.所持数分布') }}</div>
            <div class="dist-stack-bar">
              <div
                v-for="(seg, idx) in itemCountDistSegments"
                :key="`icd_${idx}`"
                class="dist-stack-seg"
                :style="{ width: `${seg.rate}%`, backgroundColor: seg.color }"
                :title="`${seg.label}: ${seg.rate}% (${seg.count.toLocaleString()})`"
              >
                <span v-if="seg.rate >= 11">{{ seg.label }} {{ seg.rate }}%</span>
              </div>
            </div>
            <div class="d-flex flex-wrap mt-1 caption text--secondary dist-legend">
              <div v-for="(seg, idx) in itemCountDistSegments" :key="`icdl_${idx}`" class="mr-3 d-flex align-center">
                <span class="legend-dot mr-1" :style="{ backgroundColor: seg.color }" />
                <span>{{ seg.label }}: {{ seg.rate }}% ({{ seg.count.toLocaleString() }})</span>
              </div>
            </div>
          </div>

          <!-- 基本指標 -->
          <v-simple-table dense class="compact-table mb-3">
            <tbody>
              <tr v-for="(row, idx) in itemDetailRows" :key="`ir_${idx}`">
                <td class="caption">{{ $t(`Database.${row.header}`) }}</td>
                <td class="text-right caption">{{ row.value }}</td>
              </tr>
            </tbody>
          </v-simple-table>

          <!-- 改修値別分布＋自分の所持個数 -->
          <div v-if="itemRemodelRows.length" class="mt-2">
            <div class="d-flex align-center mb-1">
              <span class="caption font-weight-medium">{{ $t('Database.改修値別の分布') }}</span>
              <span v-if="myItemStock" class="ml-auto caption teal--text text--accent-4">
                {{ $t('Database.あなたの所持') }}
              </span>
            </div>
            <div v-for="row in itemRemodelRows" :key="`rm_${row.remodel}`" class="mb-1">
              <div class="d-flex align-center caption">
                <div class="remodel-label">
                  <v-icon x-small color="teal accent-4">mdi-star</v-icon>
                  <span class="teal--text text--accent-4">+{{ row.remodel }}</span>
                </div>
                <div class="flex-grow-1 mx-2">
                  <v-progress-linear height="6" rounded color="teal" :value="row.barPct" />
                </div>
                <div class="remodel-count text-right text--secondary">{{ row.serverCount.toLocaleString() }} ({{ row.rate }}%)</div>
                <div v-if="myItemStock" class="remodel-mine text-right ml-2 font-weight-medium" :class="{ 'teal--text text--accent-4': row.myCount > 0, 'text--disabled': row.myCount === 0 }">
                  {{ row.myCount }}
                </div>
              </div>
            </div>
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.min-width-0 {
  min-width: 0;
}
.detail-dialog-card {
  max-height: 90vh;
}
.compact-table >>> td,
.compact-table >>> th {
  height: 30px !important;
  padding: 0 8px !important;
}
.clickable-row {
  cursor: pointer;
}
.dist-stack-bar {
  display: flex;
  width: 100%;
  height: 20px;
  border-radius: 4px;
  overflow: hidden;
  background-color: rgba(128, 128, 128, 0.2);
}
.dist-stack-seg {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  transition: width 0.2s;
}
.legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.manual-lv-input {
  max-width: 90px;
}
.remodel-label {
  width: 44px;
}
.remodel-count {
  width: 96px;
}
.remodel-mine {
  width: 32px;
}
.slot-detail-header,
.pattern-detail-header {
  column-gap: 8px;
  row-gap: 2px;
}
.pattern-detail-label {
  min-width: 0;
  word-break: break-word;
}
</style>

<script lang="ts">
import Vue, { PropType } from 'vue';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipStock from '@/classes/fleet/shipStock';
import ItemMaster from '@/classes/item/itemMaster';
import ItemStock from '@/classes/item/itemStock';
import {
  AnalyzeItemV2,
  AnalyzeOrigShipV2,
  AnalyzeResultV2,
  AnalyzeShipV2,
  AnalyzeSlotExpansionShipV2,
} from '@/classes/saveData/userStockShare';
import { appendDistinctFormSuffix, calcDeviation } from '@/classes/fleet/fleetStaticsHelper';
import {
  buildSlotExpansionPatternBreakdowns,
  buildSlotExpansionSlotBreakdowns,
  SlotExpansionPatternBreakdown,
  SlotExpansionSlotBreakdown,
} from '@/classes/fleet/slotExpansionStaticsHelper';
import StaticsBarChart from './StaticsBarChart.vue';

const COUNT_DIST_COLORS = ['#1976D2', '#26A69A', '#FFA726', '#EC407A'];
const LEVEL_BIN_RANGES: readonly [number, number][] = [
  [1, 49], [50, 69], [70, 79], [80, 89], [90, 98], [99, 99],
  [100, 119], [120, 139], [140, 159], [160, 174], [175, 184], [185, 999],
];

export default Vue.extend({
  name: 'StaticsDetailDialog',
  components: { StaticsBarChart },
  props: {
    value: { type: Boolean, required: true },
    mode: { type: String as PropType<'orig' | 'ship' | 'item'>, required: true },
    targetId: { type: Number, required: true },
    initialLevel: { type: Number, default: 0 },
    analyzeResult: { type: Object as PropType<AnalyzeResultV2>, required: true },
    shipMasterMap: { type: Map as PropType<Map<number, ShipMaster>>, required: true },
    itemMasterMap: { type: Map as PropType<Map<number, ItemMaster>>, required: true },
    origGroups: { type: Map as PropType<Map<number, ShipMaster[]>>, required: true },
    shipStock: { type: Array as PropType<ShipStock[]>, required: true },
    itemStock: { type: Array as PropType<ItemStock[]>, required: true },
    needTrans: { type: Boolean, default: false },
    isMobile: { type: Boolean, default: false },
  },
  data: () => ({
    manualLevel: 99,
    maxLevel: Const.MAX_LEVEL,
  }),
  watch: {
    targetId() {
      this.syncDefaultManualLevel();
    },
    mode() {
      this.syncDefaultManualLevel();
    },
    initialLevel() {
      this.syncDefaultManualLevel();
    },
    value(open: boolean) {
      if (open) {
        this.syncDefaultManualLevel();
      }
    },
  },
  computed: {
    origStat(): AnalyzeOrigShipV2 | null {
      if (this.mode !== 'orig') return null;
      return this.analyzeResult.origShips.find((v) => v.o === this.targetId) || null;
    },
    shipStat(): AnalyzeShipV2 | null {
      if (this.mode !== 'ship') return null;
      return this.analyzeResult.ships.find((v) => v.i === this.targetId) || null;
    },
    slotExpansionShipStat(): AnalyzeSlotExpansionShipV2 | null {
      if (this.mode !== 'ship' || !this.analyzeResult.slotExpansion) return null;
      return this.analyzeResult.slotExpansion.ships.find((v) => v.i === this.targetId) || null;
    },
    itemStat(): AnalyzeItemV2 | null {
      if (this.mode !== 'item') return null;
      return this.analyzeResult.items.find((v) => v.i === this.targetId) || null;
    },
    shipMaster(): ShipMaster | null {
      if (this.mode === 'item') return null;
      return this.shipMasterMap.get(this.targetId) || null;
    },
    itemMaster(): ItemMaster | null {
      if (this.mode !== 'item') return null;
      return this.itemMasterMap.get(this.targetId) || null;
    },
    hasTarget(): boolean {
      return !!(this.origStat || this.shipStat || this.slotExpansionShipStat || this.itemStat);
    },
    myOrigStocks(): ShipStock[] {
      if (this.mode !== 'orig' || !this.shipStock.length) return [];
      return this.shipStock.filter((s) => {
        const m = this.shipMasterMap.get(s.id);
        return m && (m.originalId || m.id) === this.targetId;
      });
    },
    myOrigMaxLevel(): number {
      let maxLv = 0;
      for (let i = 0; i < this.myOrigStocks.length; i += 1) {
        if (this.myOrigStocks[i].level > maxLv) maxLv = this.myOrigStocks[i].level;
      }
      return maxLv;
    },
    myOrigHighlightBin(): number {
      if (this.myOrigMaxLevel <= 0) return -1;
      for (let i = 0; i < LEVEL_BIN_RANGES.length; i += 1) {
        const [min, max] = LEVEL_BIN_RANGES[i];
        if (this.myOrigMaxLevel >= min && this.myOrigMaxLevel <= max) return i;
      }
      return -1;
    },
    myShipStocks(): ShipStock[] {
      if (this.mode !== 'ship' || !this.shipStock.length) return [];
      return this.shipStock.filter((s) => s.id === this.targetId);
    },
    myItemStock(): ItemStock | null {
      if (this.mode !== 'item' || !this.itemStock.length) return null;
      return this.itemStock.find((it) => it.id === this.targetId) || null;
    },
    myOwnedFlag(): boolean {
      if (this.mode === 'orig') return this.myOrigStocks.length > 0;
      if (this.mode === 'ship') return this.myShipStocks.length > 0;
      if (this.myItemStock) {
        return this.myItemStock.num.some((n) => n > 0);
      }
      return false;
    },
    mySummaryText(): string {
      if (this.mode === 'orig' && this.shipStock.length) {
        if (!this.myOrigStocks.length) return `${this.$t('Database.あなたのデータ')}: ${this.$t('Database.未着任')}`;
        const exCnt = this.myOrigStocks.filter((s) => s.releaseExpand).length;
        const expSum = this.myOrigStocks.reduce((acc, s) => acc + s.exp, 0);
        return `${this.$t('Database.あなたのデータ')}: ${this.myOrigStocks.length} / Max Lv.${this.myOrigMaxLevel} / ${this.$t('Database.補強増設')} ${exCnt} / EXP ${expSum.toLocaleString()}`;
      }
      if (this.mode === 'ship' && this.shipStock.length) {
        if (!this.myShipStocks.length) return `${this.$t('Database.あなたのデータ')}: ${this.$t('Database.未着任')}`;
        const maxLv = Math.max(...this.myShipStocks.map((s) => s.level));
        const baseText = `${this.$t('Database.あなたのデータ')}: ${this.myShipStocks.length} / Max Lv.${maxLv}`;
        if (this.myShipExpandedTotal > 0) {
          return `${baseText} / ${this.$t('Database.格納庫増設')} +${this.myShipExpandedTotal}`;
        }
        return baseText;
      }
      if (this.mode === 'item' && this.itemStock.length) {
        if (!this.myItemStock) return `${this.$t('Database.あなたのデータ')}: 0`;
        let total = 0;
        let maxStar = 0;
        for (let r = 0; r <= 10; r += 1) {
          const cnt = this.myItemStock.num[r] || 0;
          if (cnt > 0) {
            total += cnt;
            maxStar = r;
          }
        }
        if (total === 0) return `${this.$t('Database.あなたのデータ')}: 0`;
        return `${this.$t('Database.あなたのデータ')}: ${total} (Max ★+${maxStar})`;
      }
      return '';
    },
    origCountDistSegments(): { label: string; count: number; rate: number; color: string }[] {
      const stat = this.origStat;
      if (!stat || !stat.oc) return [];
      const labels = ['1', '2', '3', '4+'];
      return stat.cd.map((cnt, idx) => ({
        label: labels[idx],
        count: cnt,
        rate: Math.round((1000 * cnt) / stat.oc) / 10,
        color: COUNT_DIST_COLORS[idx],
      })).filter((s) => s.count > 0);
    },
    itemCountDistSegments(): { label: string; count: number; rate: number; color: string }[] {
      const stat = this.itemStat;
      if (!stat || !stat.oc) return [];
      const labels = ['1', '2', '3', '4+'];
      return stat.cd.map((cnt, idx) => ({
        label: labels[idx],
        count: cnt,
        rate: Math.round((1000 * cnt) / stat.oc) / 10,
        color: COUNT_DIST_COLORS[idx],
      })).filter((s) => s.count > 0);
    },
    origCohortComparison(): { label: string; allVal: string; topVal: string }[] {
      if (!this.origStat) return [];
      const cohort = this.analyzeResult.topCohort?.origShips?.[String(this.origStat.o)];
      if (!cohort) return [];
      const base = Math.max(1, this.analyzeResult.meta.shipCount);
      const owners = Math.max(1, this.origStat.oc);
      const luckOwners = this.origStat.luoc !== undefined ? this.origStat.luoc : Math.min(owners, this.origStat.luc);
      const multiOwners = this.origStat.cd[1] + this.origStat.cd[2] + this.origStat.cd[3];
      return [
        { label: '在籍率', allVal: `${((100 * this.origStat.oc) / base).toFixed(1)}%`, topVal: `${cohort[0].toFixed(1)}%` },
        { label: '複数持ち率', allVal: `${((100 * multiOwners) / base).toFixed(1)}%`, topVal: `${cohort[1].toFixed(1)}%` },
        { label: '増設開放率_所持者', allVal: `${((100 * this.origStat.roc) / owners).toFixed(1)}%`, topVal: `${cohort[2].toFixed(1)}%` },
        { label: '実質運改修率_所持者', allVal: `${((100 * luckOwners) / owners).toFixed(1)}%`, topVal: `${cohort[3].toFixed(1)}%` },
        { label: 'メイン艦Lv中央値', allVal: `Lv.${this.origStat.md}`, topVal: `Lv.${cohort[4]}` },
      ];
    },
    origDetailRows(): { header: string; value: string }[] {
      if (!this.origStat) return [];
      const s = this.origStat;
      const base = Math.max(1, this.analyzeResult.meta.shipCount);
      const owners = Math.max(1, s.oc);
      const rows = [
        { header: '在籍率', value: `${((100 * s.oc) / base).toFixed(1)} % (${s.oc.toLocaleString()})` },
        { header: 'ケッコン率', value: `${((100 * s.mc) / base).toFixed(1)} % (${s.mc.toLocaleString()})` },
        { header: '総在籍数', value: s.tc.toLocaleString() },
        { header: '最多在籍数', value: s.mx.toLocaleString() },
        { header: '増設開放率_所持者', value: `${((100 * s.roc) / owners).toFixed(1)} % (${s.roc.toLocaleString()})` },
        { header: '海色リボン付与数', value: s.sc.toLocaleString() },
        { header: '白たすき付与数', value: s.wt.toLocaleString() },
        { header: '総運改修値', value: `${s.lu.toLocaleString()} (${s.luc.toLocaleString()})` },
        { header: '総耐久改修値', value: `${s.hp.toLocaleString()} (${s.hpc.toLocaleString()})` },
        { header: '総対潜改修値', value: `${s.as.toLocaleString()} (${s.asc.toLocaleString()})` },
        { header: '単体最多EXP', value: s.me1.toLocaleString() },
        { header: '合算最多EXP', value: s.met.toLocaleString() },
        { header: 'Lv平均', value: s.av.toFixed(1) },
        { header: 'Lv標準偏差', value: s.dv.toFixed(1) },
      ];
      if (s.hpoc !== undefined) {
        rows.splice(9, 0, { header: '耐久改修率_所持者', value: `${((100 * s.hpoc) / owners).toFixed(1)} % (${s.hpoc.toLocaleString()})` });
      }
      if (s.asoc !== undefined) {
        const idx = s.hpoc !== undefined ? 11 : 10;
        rows.splice(idx, 0, { header: '対潜改修率_所持者', value: `${((100 * s.asoc) / owners).toFixed(1)} % (${s.asoc.toLocaleString()})` });
      }
      if (s.eav !== undefined && s.edv !== undefined) {
        rows.push({ header: '合算EXP平均', value: Math.round(s.eav).toLocaleString() });
        rows.push({ header: '合算EXP標準偏差', value: Math.round(s.edv).toLocaleString() });
      }
      return rows;
    },
    origFormRows(): { master: ShipMaster; rate: string; totalCount: number; avgLevel: number }[] {
      if (this.mode !== 'orig') return [];
      const group = this.origGroups.get(this.targetId) || [];
      const base = Math.max(1, this.analyzeResult.meta.shipCount);
      const shipMap = new Map<number, AnalyzeShipV2>();
      for (let i = 0; i < this.analyzeResult.ships.length; i += 1) {
        shipMap.set(this.analyzeResult.ships[i].i, this.analyzeResult.ships[i]);
      }
      const rows: { master: ShipMaster; rate: string; totalCount: number; avgLevel: number }[] = [];
      for (let i = 0; i < group.length; i += 1) {
        const m = group[i];
        const st = shipMap.get(m.id);
        if (!st) continue;
        rows.push({
          master: m,
          rate: ((100 * st.oc) / base).toFixed(1),
          totalCount: st.tc,
          avgLevel: st.av,
        });
      }
      return rows;
    },
    shipDetailRows(): { header: string; value: string }[] {
      if (!this.shipStat) return [];
      const s = this.shipStat;
      const base = Math.max(1, this.analyzeResult.meta.shipCount);
      const rows = [
        { header: '在籍率', value: `${((100 * s.oc) / base).toFixed(1)} % (${s.oc.toLocaleString()})` },
        { header: 'ケッコン率', value: `${((100 * s.mc) / base).toFixed(1)} % (${s.mc.toLocaleString()})` },
        { header: '総在籍数', value: s.tc.toLocaleString() },
        { header: '最多在籍数', value: s.mx.toLocaleString() },
        { header: '補強増設開放率', value: `${((100 * s.rc) / Math.max(1, s.tc)).toFixed(1)} % (${s.rc.toLocaleString()})` },
        { header: '海色リボン付与数', value: s.sc.toLocaleString() },
        { header: '白たすき付与数', value: s.wt.toLocaleString() },
        { header: '総運改修値', value: s.lu.toLocaleString() },
        { header: '総耐久改修値', value: s.hp.toLocaleString() },
        { header: '総対潜改修値', value: s.as.toLocaleString() },
        { header: '最多EXP', value: s.me.toLocaleString() },
        { header: 'Lv平均', value: s.av.toFixed(1) },
        { header: 'Lv中央値', value: String(s.md) },
        { header: 'Lv標準偏差', value: s.dv.toFixed(1) },
      ];
      if (s.eav !== undefined && s.edv !== undefined) {
        rows.push({ header: '合算EXP平均', value: Math.round(s.eav).toLocaleString() });
        rows.push({ header: '合算EXP標準偏差', value: Math.round(s.edv).toLocaleString() });
      }
      return rows;
    },
    myShipExpandedTotal(): number {
      if (this.mode !== 'ship' || !this.shipMaster || !this.myShipStocks.length) return 0;
      let total = 0;
      for (let i = 0; i < this.myShipStocks.length; i += 1) {
        const diffs = Ship.getExpandedSlotDiffs(this.myShipStocks[i].slots, this.shipMaster);
        total += diffs.reduce((acc, d) => acc + d, 0);
      }
      return total;
    },
    slotExpansionBaseNote(): string {
      const se = this.analyzeResult.slotExpansion;
      if (!se) return '';
      return `${this.$t('Database.格納庫増設母数短', { count: se.admirals.toLocaleString() })}`;
    },
    slotExpansionSummaryRows(): { header: string; value: string }[] {
      const s = this.slotExpansionShipStat;
      const se = this.analyzeResult.slotExpansion;
      if (!s || !se) return [];
      const admirals = Math.max(1, se.admirals);
      const owners = Math.max(1, s.own);
      const expOwners = Math.max(1, s.oc);
      const totalShips = Math.max(1, s.tc);
      const totalSlots = Math.max(1, se.totalSlots);
      const unit = `${this.$t('Database.機')}`;
      const rows: { header: string; value: string }[] = [
        { header: '増設実施率_全体', value: `${((100 * s.oc) / admirals).toFixed(1)} % (${s.oc.toLocaleString()})` },
        { header: '増設実施率_所持者', value: `${((100 * s.oc) / owners).toFixed(1)} % (${s.oc.toLocaleString()} / ${s.own.toLocaleString()})` },
      ];
      if (s.toc !== undefined && s.town !== undefined && s.town > 0) {
        rows.push({
          header: '上位20%増設実施率',
          value: `${((100 * s.toc) / s.town).toFixed(1)} % (${s.toc.toLocaleString()} / ${s.town.toLocaleString()})`,
        });
      }
      rows.push(
        { header: '平均増設機数', value: `+${(s.tot / totalShips).toFixed(2)}${unit}` },
        { header: '単体最多増設機数', value: `+${s.mx}${unit}` },
        { header: 'サブ艦増設率', value: `${((100 * s.mc) / expOwners).toFixed(1)} % (${s.mc.toLocaleString()})` },
        { header: '総増設機数シェア', value: `${((100 * s.tot) / totalSlots).toFixed(1)} % (${s.tot.toLocaleString()}${unit})` },
      );
      return rows;
    },
    slotExpansionSlotRows(): SlotExpansionSlotBreakdown[] {
      if (!this.slotExpansionShipStat || !this.shipMaster) return [];
      return buildSlotExpansionSlotBreakdowns(this.slotExpansionShipStat, this.shipMaster);
    },
    slotAdoptedAvgNote(): string {
      if (!this.slotExpansionSlotRows.length) return '';
      const parts = this.slotExpansionSlotRows
        .filter((s) => s.adoptedCount > 0)
        .map((s) => `#${s.slotIndex + 1}: +${s.avgAddedAdopted.toFixed(2)}`);
      if (!parts.length) return '';
      return `${this.$t('Database.採用者平均')}: ${parts.join(' / ')}`;
    },
    slotExpansionPatternRows(): SlotExpansionPatternBreakdown[] {
      if (!this.slotExpansionShipStat || !this.shipMaster) return [];
      return buildSlotExpansionPatternBreakdowns(this.slotExpansionShipStat, this.shipMaster);
    },
    slotExpansionDepthSegments(): { label: string; count: number; rate: number; color: string }[] {
      const s = this.slotExpansionShipStat;
      if (!s || s.tc <= 0) return [];
      const labels = ['+1', '+2', '+3', '+4+'];
      return s.dd.map((cnt, idx) => ({
        label: labels[idx],
        count: cnt,
        rate: Math.round((1000 * cnt) / s.tc) / 10,
        color: COUNT_DIST_COLORS[idx],
      })).filter((seg) => seg.count > 0);
    },
    itemCohortComparison(): { label: string; allVal: string; topVal: string }[] {
      if (!this.itemStat) return [];
      const cohort = this.analyzeResult.topCohort?.items?.[String(this.itemStat.i)];
      if (!cohort) return [];
      const base = Math.max(1, this.analyzeResult.meta.itemCount);
      const hasRemodelStat = !!(this.itemStat.rm || this.itemStat.ro || this.itemStat.ar !== undefined);
      const maxRate = this.itemStat.ro !== undefined ? `${((100 * this.itemStat.ro[2]) / base).toFixed(1)}%` : '-';
      const avgRemodel = this.itemStat.ar !== undefined ? `★${this.itemStat.ar.toFixed(2)}` : '-';
      return [
        { label: '所持率', allVal: `${((100 * this.itemStat.oc) / base).toFixed(1)}%`, topVal: `${cohort[0].toFixed(1)}%` },
        { label: '★10所持率', allVal: maxRate, topVal: hasRemodelStat ? `${cohort[1].toFixed(1)}%` : '-' },
        { label: '平均改修値', allVal: avgRemodel, topVal: hasRemodelStat ? `★${cohort[2].toFixed(2)}` : '-' },
      ];
    },
    itemDetailRows(): { header: string; value: string }[] {
      if (!this.itemStat) return [];
      const it = this.itemStat;
      const base = Math.max(1, this.analyzeResult.meta.itemCount);
      const owners = Math.max(1, it.oc);
      const rows: { header: string; value: string }[] = [
        { header: '所持率', value: `${((100 * it.oc) / base).toFixed(1)} % (${it.oc.toLocaleString()})` },
        { header: '総在庫数', value: it.tc.toLocaleString() },
        { header: '平均所持数', value: (it.tc / base).toFixed(2) },
        { header: '実所持者平均', value: (it.tc / owners).toFixed(2) },
        { header: '最多所持数', value: it.mx.toLocaleString() },
      ];
      if (it.ro) {
        rows.push({ header: '平均改修値', value: `★${(it.ar ?? 0).toFixed(2)}` });
        rows.push({ header: '★1以上所持率', value: `${((100 * it.ro[0]) / base).toFixed(1)} %` });
        rows.push({ header: '★6以上所持率', value: `${((100 * it.ro[1]) / base).toFixed(1)} %` });
        rows.push({ header: '★10所持率', value: `${((100 * it.ro[2]) / base).toFixed(1)} %` });
      }
      return rows;
    },
    itemRemodelRows(): { remodel: number; serverCount: number; rate: string; barPct: number; myCount: number }[] {
      if (!this.itemStat || !this.itemStat.rm) return [];
      const total = Math.max(1, this.itemStat.tc);
      const maxVal = Math.max(1, ...this.itemStat.rm);
      const rows = [];
      for (let r = 0; r <= 10; r += 1) {
        const cnt = this.itemStat.rm[r] || 0;
        rows.push({
          remodel: r,
          serverCount: cnt,
          rate: ((100 * cnt) / total).toFixed(1),
          barPct: Math.round((100 * cnt) / maxVal),
          myCount: this.myItemStock ? (this.myItemStock.num[r] || 0) : 0,
        });
      }
      return rows;
    },
    deviationValue(): string {
      const avg = this.origStat ? this.origStat.av : (this.shipStat?.av ?? 0);
      const div = this.origStat ? this.origStat.dv : (this.shipStat?.dv ?? 0);
      if (!this.manualLevel || this.manualLevel <= 0 || this.manualLevel > this.maxLevel || div <= 0) {
        return '-';
      }
      return calcDeviation(this.manualLevel, avg, div).toFixed(1);
    },
  },
  methods: {
    syncDefaultManualLevel() {
      if (this.initialLevel > 0 && this.initialLevel <= this.maxLevel) {
        this.manualLevel = this.initialLevel;
      } else if (this.mode === 'orig' && this.myOrigMaxLevel > 0) {
        this.manualLevel = this.myOrigMaxLevel;
      } else if (this.mode === 'ship' && this.myShipStocks.length > 0) {
        this.manualLevel = Math.max(...this.myShipStocks.map((s) => s.level));
      } else {
        this.manualLevel = 99;
      }
    },
    switchToOrig() {
      if (this.shipMaster) {
        this.$emit('select-target', { mode: 'orig', id: this.shipMaster.originalId || this.shipMaster.id });
      }
    },
    translate(v: string): string {
      return v ? `${this.$t(v)}` : '';
    },
    getShipName(ship: ShipMaster, withFormSuffix = false): string {
      let name = ship.name || '';
      if (this.needTrans) {
        const array = ShipMaster.getSuffix(ship);
        name = `${array.map((v) => this.translate(v)).join('')}`;
      }
      return withFormSuffix ? appendDistinctFormSuffix(ship.id, name, this.$i18n.locale === 'ja') : name;
    },
  },
});
</script>
