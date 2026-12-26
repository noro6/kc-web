<template>
  <div>
    <v-alert
      v-if="!slotExpansion || slotExpansion.admirals <= 0"
      type="info"
      outlined
      dense
      class="text-body-2"
    >
      {{ $t('Database.格納庫増設未集計案内') }}
    </v-alert>

    <template v-else>
      <!-- 上部サマリエリア: 母数注記 + 全体分布 + 艦種別シェア -->
      <v-card outlined class="pa-3 mb-3">
        <div class="d-flex flex-wrap align-center mb-3 summary-header">
          <div class="d-flex align-center caption text--secondary mr-3">
            <v-icon small color="primary" class="mr-1">mdi-information-outline</v-icon>
            <span>{{ populationText }}</span>
          </div>
          <div v-if="hasMyShips" class="ml-auto d-flex flex-wrap align-center gap-1">
            <template v-if="myOverall.totalAddedSlots > 0">
              <v-chip x-small color="primary" outlined>
                {{ $t('Database.あなた') }}: +{{ myOverall.totalAddedSlots }}{{ planeUnit }}
                / {{ myOverall.expandedShipCount }}{{ $t('Database.隻') }}
              </v-chip>
              <v-chip
                v-if="myOverall.totalSlotsPercentile"
                x-small
                dark
                :color="getTopPctColor(myOverall.totalSlotsPercentile.topPercent)"
              >
                {{ topPercentText(myOverall.totalSlotsPercentile.topPercent) }}
              </v-chip>
            </template>
            <v-chip v-else x-small outlined>
              {{ $t('Database.あなた') }}: {{ $t('Database.未実施') }}
            </v-chip>
          </div>
        </div>

        <!-- 全体分布2カラム -->
        <div class="dist-card-grid mb-3">
          <v-sheet outlined rounded class="pa-2">
            <div class="d-flex align-center mb-1">
              <span class="caption font-weight-medium">{{ $t('Database.総増設機数分布') }}</span>
              <span v-if="hasMyShips" class="ml-auto caption font-weight-medium primary--text">
                {{ myOverall.totalAddedSlots > 0 ? `+${myOverall.totalAddedSlots}${planeUnit}` : $t('Database.未実施') }}
              </span>
            </div>
            <div class="d-flex flex-wrap stat-kv-row caption">
              <div class="stat-kv">
                <span class="text--secondary">{{ $t('Database.平均_短') }}</span>
                <span class="font-weight-medium ml-1">{{ slotExpansion.totalSlotsDist.avg.toFixed(1) }}</span>
              </div>
              <div class="stat-kv">
                <span class="text--secondary">{{ $t('Database.中央値_短') }}</span>
                <span class="font-weight-medium ml-1">{{ slotExpansion.totalSlotsDist.med.toFixed(1) }}</span>
              </div>
              <div v-if="totalSlotsP80 !== null" class="stat-kv">
                <span class="text--secondary">{{ $t('Database.上位20%ライン') }}</span>
                <span class="font-weight-medium ml-1">{{ totalSlotsP80.toFixed(1) }}</span>
              </div>
              <div class="stat-kv">
                <span class="text--secondary">{{ $t('Database.最大_短') }}</span>
                <span class="font-weight-medium ml-1">{{ slotExpansion.totalSlotsDist.max.toLocaleString() }}</span>
              </div>
              <div v-if="myOverall.totalSlotsPercentile" class="ml-auto">
                <v-chip x-small dark :color="getTopPctColor(myOverall.totalSlotsPercentile.topPercent)">
                  {{ topPercentText(myOverall.totalSlotsPercentile.topPercent) }}
                </v-chip>
              </div>
            </div>
          </v-sheet>

          <v-sheet outlined rounded class="pa-2">
            <div class="d-flex align-center mb-1">
              <span class="caption font-weight-medium">{{ $t('Database.増設済み隻数分布') }}</span>
              <span v-if="hasMyShips" class="ml-auto caption font-weight-medium primary--text">
                {{ myOverall.expandedShipCount > 0 ? `${myOverall.expandedShipCount}${$t('Database.隻')}` : $t('Database.未実施') }}
              </span>
            </div>
            <div class="d-flex flex-wrap stat-kv-row caption">
              <div class="stat-kv">
                <span class="text--secondary">{{ $t('Database.平均_短') }}</span>
                <span class="font-weight-medium ml-1">{{ slotExpansion.expandedShipsDist.avg.toFixed(1) }}</span>
              </div>
              <div class="stat-kv">
                <span class="text--secondary">{{ $t('Database.中央値_短') }}</span>
                <span class="font-weight-medium ml-1">{{ slotExpansion.expandedShipsDist.med.toFixed(1) }}</span>
              </div>
              <div v-if="expandedShipsP80 !== null" class="stat-kv">
                <span class="text--secondary">{{ $t('Database.上位20%ライン') }}</span>
                <span class="font-weight-medium ml-1">{{ expandedShipsP80.toFixed(1) }}</span>
              </div>
              <div class="stat-kv">
                <span class="text--secondary">{{ $t('Database.最大_短') }}</span>
                <span class="font-weight-medium ml-1">{{ slotExpansion.expandedShipsDist.max.toLocaleString() }}</span>
              </div>
              <div v-if="myOverall.expandedShipsPercentile" class="ml-auto">
                <v-chip x-small dark :color="getTopPctColor(myOverall.expandedShipsPercentile.topPercent)">
                  {{ topPercentText(myOverall.expandedShipsPercentile.topPercent) }}
                </v-chip>
              </div>
            </div>
          </v-sheet>
        </div>

        <!-- 艦種別シェアバー -->
        <div v-if="shipTypeShareSegments.length">
          <div class="d-flex align-center mb-1 caption">
            <span class="font-weight-medium">{{ $t('Database.艦種別増設シェア') }}</span>
            <span class="ml-auto text--secondary">
              {{ $t('Database.総投入機数') }}: {{ slotExpansion.totalSlots.toLocaleString() }}{{ planeUnit }}
            </span>
          </div>
          <div class="share-stack-bar mb-1">
            <div
              v-for="seg in shipTypeShareSegments"
              :key="`st_${seg.idx}`"
              class="share-stack-seg"
              :style="{ width: `${seg.share}%`, backgroundColor: seg.color }"
              :title="`${seg.label}: ${seg.share.toFixed(1)}% (${seg.tot.toLocaleString()}${planeUnit})`"
            >
              <span v-if="seg.share >= 9">{{ seg.label }} {{ seg.share.toFixed(0) }}%</span>
            </div>
          </div>
          <div class="d-flex flex-wrap share-legend">
            <div
              v-for="seg in shipTypeShareSegments"
              :key="`stl_${seg.idx}`"
              class="mr-3 mb-1 d-flex align-center caption"
            >
              <span class="legend-dot mr-1" :style="{ backgroundColor: seg.color }" />
              <span>{{ seg.label }}</span>
              <span class="ml-1 font-weight-medium">{{ seg.share.toFixed(1) }}%</span>
              <span class="ml-1 text--secondary">({{ seg.tot.toLocaleString() }})</span>
            </div>
          </div>
        </div>
      </v-card>

      <!-- 専用フィルタバー -->
      <div class="d-flex flex-wrap align-center mb-2 filter-bar">
        <div v-if="hasMyShips" class="expansion-filter-field">
          <v-select
            :value="myExpansionFilter"
            :items="myExpansionFilterOptions"
            item-text="label"
            item-value="value"
            dense
            outlined
            hide-details
            :label="$t('Database.自分の状況で絞込')"
            @change="$emit('update:my-expansion-filter', $event)"
          />
        </div>
        <div class="ml-auto caption text--secondary">
          {{ filteredRows.length }} / {{ allRows.length }}
        </div>
      </div>

      <!-- 改装形態別ランキングテーブル -->
      <v-card outlined>
        <v-data-table
          dense
          :headers="tableHeaders"
          :items="filteredRows"
          :sort-by.sync="sortBy"
          :sort-desc.sync="sortDesc"
          :page.sync="page"
          :items-per-page.sync="itemsPerPage"
          :footer-props="{
            'items-per-page-options': [25, 50, 100, -1],
            showFirstLastPage: true,
          }"
          mobile-breakpoint="0"
          class="expansion-table"
        >
          <template v-slot:item="{ item }">
            <tr
              class="clickable-row"
              @click="openRowDetail(item)"
              @keypress.enter="openRowDetail(item)"
            >
              <!-- 艦娘名 + 初期搭載数 -->
              <td class="py-1 pr-2 name-col">
                <div class="d-flex align-center">
                  <v-img
                    :src="`./img/ship/banner/${item.shipId}.png`"
                    height="28"
                    width="112"
                    class="flex-grow-0 mr-2"
                  />
                  <div class="min-width-0">
                    <div class="caption font-weight-medium text-truncate ship-name-cell">
                      {{ item.name }}
                    </div>
                    <div class="tiny-text text--secondary text-no-wrap">
                      [{{ baseSlotText(item.master) }}]
                    </div>
                  </div>
                </div>
              </td>

              <!-- 全体実施率 -->
              <td class="text-right caption heat-cell" :style="heatStyle(item.overallRate, 'blue')">
                <div class="font-weight-medium">{{ item.overallRate.toFixed(1) }}%</div>
                <div class="tiny-text text--secondary">({{ item.stat.oc.toLocaleString() }})</div>
              </td>

              <!-- 所持者実施率 -->
              <td class="text-right caption heat-cell" :style="heatStyle(item.ownerRate, 'teal')">
                <div class="font-weight-medium">{{ item.ownerRate.toFixed(1) }}%</div>
                <div class="tiny-text text--secondary">({{ item.stat.own.toLocaleString() }})</div>
              </td>

              <!-- 上位20%所持者実施率 -->
              <td
                v-if="hasTopCohort"
                class="text-right caption heat-cell"
                :style="item.topOwnerRate !== null ? heatStyle(item.topOwnerRate, 'deep-purple') : undefined"
              >
                <template v-if="item.topOwnerRate !== null">
                  <div class="font-weight-medium">{{ item.topOwnerRate.toFixed(1) }}%</div>
                </template>
                <span v-else class="text--disabled">-</span>
              </td>

              <!-- 平均増設 & 総機数シェア -->
              <td class="text-right caption avg-cell">
                <div class="font-weight-medium">+{{ item.avgAddedPerShip.toFixed(2) }}</div>
                <div class="tiny-text text--secondary">{{ item.slotShare.toFixed(1) }}%</div>
              </td>

              <!-- スロット別内訳 -->
              <td class="py-1 slots-col">
                <div class="d-flex align-center slot-pills-row">
                  <div
                    v-for="slot in item.slotBreakdowns"
                    :key="`s_${item.shipId}_${slot.slotIndex}`"
                    class="slot-pill"
                    :class="{ 'slot-pill-empty': slot.adoptedCount === 0 }"
                    :style="slotPillStyle(slot.adoptedRate)"
                    :title="slotTooltip(slot)"
                  >
                    <div class="tiny-text slot-pill-top">
                      #{{ slot.slotIndex + 1 }}({{ slot.baseSlot }})
                    </div>
                    <div class="slot-pill-mid font-weight-medium">
                      {{ slot.adoptedCount > 0 ? `+${slot.avgAddedAll.toFixed(1)}` : '-' }}
                    </div>
                    <div class="tiny-text text--secondary">
                      {{ slot.adoptedRate.toFixed(0) }}%
                    </div>
                  </div>
                </div>
              </td>

              <!-- 定番配分パターン -->
              <td class="py-1 pattern-col">
                <template v-if="item.patterns.length">
                  <div
                    class="caption text-no-wrap"
                    :title="patternTooltip(item.patterns)"
                  >
                    <span class="font-weight-medium">{{ item.patterns[0].diffText }}</span>
                    <span class="ml-1 text--secondary">({{ item.patterns[0].rate.toFixed(0) }}%)</span>
                  </div>
                  <div
                    v-if="item.patterns.length > 1"
                    class="tiny-text text--secondary text-no-wrap"
                    :title="patternTooltip(item.patterns)"
                  >
                    {{ item.patterns[1].diffText }} ({{ item.patterns[1].rate.toFixed(0) }}%)
                  </div>
                </template>
                <span v-else class="caption text--disabled">-</span>
              </td>

              <!-- あなたの状況 -->
              <td v-if="hasMyShips" class="text-right caption you-col">
                <template v-if="item.mySummary">
                  <template v-if="item.mySummary.expandedCount > 0">
                    <div class="font-weight-medium green--text text--darken-2">
                      +{{ item.mySummary.maxAdded }}
                      <span v-if="item.mySummary.expandedCount > 1" class="tiny-text text--secondary">
                        ({{ item.mySummary.expandedCount }}/{{ item.mySummary.ownedCount }})
                      </span>
                    </div>
                    <div class="tiny-text text--secondary text-no-wrap">
                      [{{ item.mySummary.bestSlots.join('/') }}]
                    </div>
                  </template>
                  <span v-else class="text--secondary">{{ $t('Database.未増設') }}</span>
                </template>
                <span v-else class="text--disabled">{{ $t('Database.未着任') }}</span>
              </td>
            </tr>
          </template>
        </v-data-table>
      </v-card>
    </template>
  </div>
</template>

<style scoped>
.min-width-0 {
  min-width: 0;
}
.gap-1 {
  gap: 6px;
}
.summary-header {
  gap: 6px;
}
.dist-card-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}
@media (min-width: 840px) {
  .dist-card-grid {
    grid-template-columns: 1fr 1fr;
  }
}
.stat-kv-row {
  gap: 10px;
  align-items: center;
}
.stat-kv {
  white-space: nowrap;
}
.share-stack-bar {
  display: flex;
  width: 100%;
  height: 20px;
  border-radius: 4px;
  overflow: hidden;
  background-color: rgba(128, 128, 128, 0.2);
}
.share-stack-seg {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  padding: 0 2px;
}
.legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.filter-bar {
  gap: 8px;
}
.expansion-filter-field {
  min-width: 220px;
  max-width: 290px;
}
.expansion-table >>> th {
  white-space: nowrap;
}
.clickable-row {
  cursor: pointer;
}
.name-col {
  min-width: 215px;
}
.ship-name-cell {
  max-width: 140px;
}
.heat-cell {
  white-space: nowrap;
  min-width: 80px;
}
.avg-cell {
  white-space: nowrap;
  min-width: 72px;
}
.slots-col {
  min-width: 240px;
}
.slot-pills-row {
  gap: 4px;
}
.slot-pill {
  min-width: 48px;
  padding: 2px 4px;
  border-radius: 4px;
  border: 1px solid rgba(25, 118, 210, 0.28);
  text-align: center;
  line-height: 1.15;
  white-space: nowrap;
}
.slot-pill-empty {
  border-color: rgba(128, 128, 128, 0.22);
  background-color: rgba(128, 128, 128, 0.08);
  opacity: 0.55;
}
.slot-pill-top {
  opacity: 0.85;
}
.slot-pill-mid {
  font-size: 11px;
}
.pattern-col {
  min-width: 120px;
}
.you-col {
  min-width: 96px;
  white-space: nowrap;
}
.tiny-text {
  font-size: 10px;
  line-height: 1.2;
}
</style>

<script lang="ts">
import Vue, { PropType } from 'vue';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipStock from '@/classes/fleet/shipStock';
import {
  appendDistinctFormSuffix,
  getTopPercentColor,
} from '@/classes/fleet/fleetStaticsHelper';
import {
  buildSlotExpansionShipRows,
  computeMySlotExpansionSummary,
  getDistPercentileValue,
  MySlotExpansionOverallSummary,
  SlotExpansionPatternBreakdown,
  SlotExpansionShipRow,
  SlotExpansionSlotBreakdown,
} from '@/classes/fleet/slotExpansionStaticsHelper';
import {
  AnalyzeResultV2,
  AnalyzeSlotExpansionV2,
} from '@/classes/saveData/userStockShare';

export type MyExpansionFilter = 'all' | 'ownedUnexpanded' | 'myExpanded' | 'owned' | 'unowned';

interface DisplaySlotExpansionShipRow extends SlotExpansionShipRow {
  name: string;
}

interface DataTableHeader {
  text: string;
  value: string;
  align?: 'start' | 'end' | 'center';
  sortable?: boolean;
}

const HEAT_RGBA: Record<string, string> = {
  blue: 'rgba(33, 150, 243, 0.22)',
  teal: 'rgba(0, 150, 136, 0.22)',
  'deep-purple': 'rgba(103, 58, 183, 0.24)',
};

const SHIP_TYPE_COLORS = [
  '#1976D2',
  '#00897B',
  '#FB8C00',
  '#E53935',
  '#5E35B1',
  '#00ACC1',
  '#D81B60',
  '#43A047',
  '#757575',
  '#8D6E63',
];

export default Vue.extend({
  name: 'SlotExpansionView',
  props: {
    analyzeResult: { type: Object as PropType<AnalyzeResultV2>, required: true },
    shipMasterMap: { type: Map as PropType<Map<number, ShipMaster>>, required: true },
    shipStock: { type: Array as PropType<ShipStock[]>, required: true },
    keyword: { type: String, default: '' },
    selectedTypeSet: { type: Set as PropType<Set<number> | null>, default: null },
    myExpansionFilter: { type: String as PropType<MyExpansionFilter>, default: 'all' },
    needTrans: { type: Boolean, default: false },
    isNotJapanese: { type: Boolean, default: false },
  },
  data: () => ({
    sortBy: ['overallRate'] as string[],
    sortDesc: [true] as boolean[],
    page: 1,
    itemsPerPage: 25,
  }),
  watch: {
    myExpansionFilter(val: MyExpansionFilter) {
      this.page = 1;
      if (val === 'ownedUnexpanded') {
        this.sortBy = ['ownerRate'];
        this.sortDesc = [true];
      }
    },
    hasTopCohort() {
      this.ensureSortColumn();
    },
    analyzeResult() {
      this.ensureSortColumn();
    },
    keyword() {
      this.page = 1;
    },
    selectedTypeSet() {
      this.page = 1;
    },
  },
  computed: {
    slotExpansion(): AnalyzeSlotExpansionV2 | null {
      return this.analyzeResult.slotExpansion || null;
    },
    hasMyShips(): boolean {
      return this.shipStock.length > 0;
    },
    planeUnit(): string {
      return `${this.$t('Database.機')}`;
    },
    populationText(): string {
      const se = this.slotExpansion;
      if (!se) return '';
      const total = Math.max(1, this.analyzeResult.meta.shipCount);
      const rate = ((100 * se.admirals) / total).toFixed(1);
      return `${this.$t('Database.格納庫増設母数説明', {
        count: se.admirals.toLocaleString(),
        total: this.analyzeResult.meta.shipCount.toLocaleString(),
        rate,
      })}`;
    },
    totalSlotsP80(): number | null {
      if (!this.slotExpansion) return null;
      return getDistPercentileValue(this.slotExpansion.totalSlotsDist, this.analyzeResult.meta.percentiles, 80);
    },
    expandedShipsP80(): number | null {
      if (!this.slotExpansion) return null;
      return getDistPercentileValue(this.slotExpansion.expandedShipsDist, this.analyzeResult.meta.percentiles, 80);
    },
    myOverall(): MySlotExpansionOverallSummary {
      return computeMySlotExpansionSummary(
        this.shipStock,
        this.shipMasterMap,
        this.slotExpansion || undefined,
        this.analyzeResult.meta.percentiles,
      );
    },
    shipTypeShareSegments(): { idx: number; label: string; tot: number; share: number; color: string }[] {
      const se = this.slotExpansion;
      if (!se || !se.byShipType.length) return [];
      return se.byShipType
        .filter((st) => st.share > 0 && st.tot > 0)
        .slice()
        .sort((a, b) => b.share - a.share)
        .map((st, order) => {
          const typeDef = Const.SHIP_TYPES_ALT2[st.idx];
          const rawLabel = typeDef ? typeDef.text : String(st.idx);
          const label = this.isNotJapanese && typeDef ? `${this.$t(`SType.${rawLabel}`)}` : rawLabel;
          return {
            idx: st.idx,
            label,
            tot: st.tot,
            share: st.share,
            color: SHIP_TYPE_COLORS[order % SHIP_TYPE_COLORS.length],
          };
        });
    },
    hasTopCohort(): boolean {
      const se = this.slotExpansion;
      if (!se || se.topAdmirals <= 0) return false;
      return se.ships.some((s) => s.toc !== undefined && s.town !== undefined);
    },
    allRows(): DisplaySlotExpansionShipRow[] {
      if (!this.slotExpansion) return [];
      return buildSlotExpansionShipRows(this.slotExpansion, this.shipMasterMap, this.myOverall.byShipId)
        .map((row) => ({
          ...row,
          name: this.getShipName(row.master),
        }));
    },
    filteredRows(): DisplaySlotExpansionShipRow[] {
      const kw = (this.keyword || '').trim().toLowerCase();
      return this.allRows.filter((row) => {
        if (this.selectedTypeSet && !this.selectedTypeSet.has(row.master.type)) {
          return false;
        }
        if (kw) {
          const name = row.name.toLowerCase();
          if (!name.includes(kw) && !row.master.yomi.includes(kw)) {
            return false;
          }
        }
        if (this.hasMyShips && this.myExpansionFilter !== 'all') {
          const mine = row.mySummary;
          if (this.myExpansionFilter === 'ownedUnexpanded' && !(mine && mine.expandedCount === 0)) return false;
          if (this.myExpansionFilter === 'myExpanded' && !(mine && mine.expandedCount > 0)) return false;
          if (this.myExpansionFilter === 'owned' && !mine) return false;
          if (this.myExpansionFilter === 'unowned' && mine) return false;
        }
        return true;
      });
    },
    myExpansionFilterOptions(): { value: MyExpansionFilter; label: string }[] {
      return [
        { value: 'all', label: `${this.$t('Database.絞込_すべて')}` },
        { value: 'ownedUnexpanded', label: `${this.$t('Database.絞込_所持未格納庫増設')}` },
        { value: 'myExpanded', label: `${this.$t('Database.絞込_格納庫増設済み')}` },
        { value: 'owned', label: `${this.$t('Database.絞込_所持済み')}` },
        { value: 'unowned', label: `${this.$t('Database.絞込_未所持のみ')}` },
      ];
    },
    tableHeaders(): DataTableHeader[] {
      const cols: DataTableHeader[] = [
        { text: `${this.$t('Common.艦娘名')}`, value: 'name', align: 'start' },
        { text: `${this.$t('Database.増設実施率_全体')}`, value: 'overallRate', align: 'end' },
        { text: `${this.$t('Database.増設実施率_所持者')}`, value: 'ownerRate', align: 'end' },
      ];
      if (this.hasTopCohort) {
        cols.push({ text: `${this.$t('Database.上位20%増設実施率')}`, value: 'topOwnerRate', align: 'end' });
      }
      cols.push(
        { text: `${this.$t('Database.平均増設機数')}`, value: 'avgAddedPerShip', align: 'end' },
        {
          text: `${this.$t('Database.スロット別内訳')}`,
          value: 'slotBreakdowns',
          align: 'start',
          sortable: false,
        },
        {
          text: `${this.$t('Database.定番配分パターン')}`,
          value: 'patterns',
          align: 'start',
          sortable: false,
        },
      );
      if (this.hasMyShips) {
        cols.push({
          text: `${this.$t('Database.あなたの状況')}`,
          value: 'mySummary',
          align: 'end',
          sortable: false,
        });
      }
      return cols;
    },
  },
  methods: {
    ensureSortColumn() {
      const values = new Set(this.tableHeaders.map((header) => header.value));
      if (this.sortBy.length && this.sortBy.every((key) => values.has(key))) return;
      this.sortBy = ['overallRate'];
      this.sortDesc = [true];
    },
    getTopPctColor(topPercent: number): string {
      return getTopPercentColor(topPercent);
    },
    topPercentText(topPercent: number): string {
      return this.isNotJapanese ? `Top ${topPercent.toFixed(1)}%` : `上位 ${topPercent.toFixed(1)}%`;
    },
    heatStyle(rate: number, colorKey: string): Record<string, string> {
      const pct = Math.max(0, Math.min(100, Math.round(rate)));
      const rgba = HEAT_RGBA[colorKey] || HEAT_RGBA.blue;
      return {
        background: `linear-gradient(to left, ${rgba} 0%, ${rgba} ${pct}%, transparent ${pct}%)`,
      };
    },
    slotPillStyle(adoptedRate: number): Record<string, string> | undefined {
      if (adoptedRate <= 0) return undefined;
      const alpha = Math.max(0.08, Math.min(0.42, (adoptedRate / 100) * 0.42));
      return {
        backgroundColor: `rgba(25, 118, 210, ${alpha.toFixed(2)})`,
        borderColor: `rgba(25, 118, 210, ${Math.min(0.75, alpha + 0.2).toFixed(2)})`,
      };
    },
    slotTooltip(slot: SlotExpansionSlotBreakdown): string {
      const unit = this.planeUnit;
      return `#${slot.slotIndex + 1} (${this.$t('Database.初期搭載数')} ${slot.baseSlot}${unit})`
        + ` | ${this.$t('Database.スロット採用率')} ${slot.adoptedRate.toFixed(1)}%`
        + ` | ${this.$t('Database.平均増設機数')} +${slot.avgAddedAll.toFixed(2)}`
        + ` (${this.$t('Database.増設後平均')} ${slot.avgResultSlot.toFixed(1)})`
        + ` | ${this.$t('Database.採用者平均')} +${slot.avgAddedAdopted.toFixed(2)}`;
    },
    patternTooltip(patterns: SlotExpansionPatternBreakdown[]): string {
      return patterns
        .map((p, idx) => `${idx + 1}. ${p.diffText} [${p.resultText}] ${p.rate.toFixed(1)}% (${p.count})`)
        .join('\n');
    },
    baseSlotText(master: ShipMaster): string {
      return master.slots.slice(0, master.slotCount).join('/');
    },
    openRowDetail(item: SlotExpansionShipRow) {
      this.$emit('open-detail', {
        mode: 'ship',
        id: item.shipId,
        level: item.mySummary?.maxLevel ?? 0,
      });
    },
    translate(v: string): string {
      return v ? `${this.$t(v)}` : '';
    },
    getShipName(ship: ShipMaster): string {
      let name = ship.name || '';
      if (this.needTrans) {
        const array = ShipMaster.getSuffix(ship);
        name = `${array.map((v) => this.translate(v)).join('')}`;
      }
      return appendDistinctFormSuffix(ship.id, name, !this.isNotJapanese);
    },
  },
});
</script>
