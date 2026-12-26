<template>
  <div>
    <!-- サブビュー切替 + 共通フィルタバー -->
    <v-card outlined class="pa-3 mb-3">
      <div class="d-flex flex-wrap align-center gap-2 mb-2">
        <v-btn-toggle v-model="subView" mandatory color="primary">
          <v-btn value="table" small>
            <v-icon left x-small>mdi-table</v-icon>
            {{ $t('Database.一覧テーブル') }}
          </v-btn>
          <v-btn value="convert" small>
            <v-icon left x-small>mdi-swap-horizontal</v-icon>
            {{ $t('Database.コンバート比較') }}
          </v-btn>
          <v-btn value="scatter" small>
            <v-icon left x-small>mdi-chart-scatter-plot</v-icon>
            {{ $t('Database.散布図分析') }}
          </v-btn>
          <v-btn value="slotExpansion" small>
            <v-icon left x-small>mdi-airplane</v-icon>
            {{ $t('Database.格納庫増設') }}
          </v-btn>
        </v-btn-toggle>

        <v-btn-toggle v-if="subView === 'table'" v-model="unitMode" mandatory class="ml-sm-2">
          <v-btn value="orig" small>{{ $t('Database.艦娘単位統合') }}</v-btn>
          <v-btn value="id" small>{{ $t('Database.改装形態別') }}</v-btn>
        </v-btn-toggle>

        <v-btn-toggle
          v-if="subView === 'table'"
          v-model="tablePreset"
          mandatory
          class="ml-sm-2"
        >
          <v-btn value="summary" small>{{ $t('Database.列_総合') }}</v-btn>
          <v-btn value="invest" small>{{ $t('Database.列_改修投資') }}</v-btn>
          <v-btn value="exp" small>{{ $t('Database.列_練度やり込み') }}</v-btn>
        </v-btn-toggle>

        <div v-if="subView !== 'slotExpansion'" class="ml-auto d-flex align-center caption text--secondary">
          <span>{{ filteredCount }} / {{ totalCount }}</span>
          <v-btn
            v-if="hasActiveFilters"
            small
            text
            color="primary"
            class="ml-1"
            @click="resetFilters"
          >
            {{ $t('Database.フィルタ解除') }}
          </v-btn>
        </div>
        <div v-else-if="hasActiveFilters" class="ml-auto d-flex align-center caption text--secondary">
          <v-btn
            small
            text
            color="primary"
            @click="resetFilters"
          >
            {{ $t('Database.フィルタ解除') }}
          </v-btn>
        </div>
      </div>

      <!-- 検索・自分データフィルタ・改装段階 -->
      <div class="d-flex flex-wrap align-center filter-row mb-2">
        <div class="search-field">
          <v-text-field
            v-model="keyword"
            dense
            outlined
            hide-details
            clearable
            prepend-inner-icon="mdi-magnify"
            :placeholder="$t('Database.艦娘検索プレースホルダ')"
          />
        </div>
        <div v-if="hasMyShips && subView !== 'slotExpansion'" class="my-filter-field">
          <v-select
            v-model="myFilter"
            :items="myFilterOptions"
            item-text="label"
            item-value="value"
            dense
            outlined
            hide-details
            :label="$t('Database.自分の状況で絞込')"
          />
        </div>
        <div v-if="subView === 'table' && unitMode === 'id'" class="d-flex flex-wrap align-center ml-sm-2">
          <v-chip
            small
            class="mr-1"
            :color="includeInitial ? 'primary' : undefined"
            :outlined="!includeInitial"
            @click="includeInitial = !includeInitial"
          >
            {{ $t('Fleet.未改造') }}
          </v-chip>
          <v-chip
            small
            class="mr-1"
            :color="includeIntermediate ? 'primary' : undefined"
            :outlined="!includeIntermediate"
            @click="includeIntermediate = !includeIntermediate"
          >
            {{ $t('Fleet.中間改造') }}
          </v-chip>
          <v-chip
            small
            :color="includeFinal ? 'primary' : undefined"
            :outlined="!includeFinal"
            @click="includeFinal = !includeFinal"
          >
            {{ $t('Fleet.最終改造') }}
          </v-chip>
        </div>
      </div>

      <!-- 艦種複数選択チップ -->
      <div class="d-flex flex-wrap align-center">
        <button
          type="button"
          v-ripple="{ class: 'info--text' }"
          class="type-chip"
          :class="{ active: selectedTypeIndices.length === 0 }"
          @click="selectedTypeIndices = []"
        >
          ALL
        </button>
        <button
          v-for="(t, idx) in shipTypes"
          :key="t.text"
          type="button"
          v-ripple="{ class: 'info--text' }"
          class="type-chip"
          :class="{ active: selectedTypeIndices.includes(idx) }"
          @click="toggleShipType(idx)"
        >
          {{ isNotJapanese ? $t(`SType.${t.text}`) : t.text }}
        </button>
      </div>
    </v-card>

    <!-- ===== サブビュー1: 横断一覧テーブル ===== -->
    <v-card v-if="subView === 'table'" outlined>
      <v-data-table
        dense
        :headers="tableHeaders"
        :items="currentTableRows"
        :sort-by.sync="sortBy"
        :sort-desc.sync="sortDesc"
        :page.sync="page"
        :items-per-page.sync="itemsPerPage"
        :footer-props="{
          'items-per-page-options': [25, 50, 100, -1],
          showFirstLastPage: true,
        }"
        mobile-breakpoint="0"
        class="analysis-table"
      >
        <template v-slot:item="{ item }">
          <tr
            class="clickable-row"
            @click="openRowDetail(item)"
            @keypress.enter="openRowDetail(item)"
          >
            <td class="py-1 pr-1 name-col">
              <div class="d-flex align-center">
                <v-img
                  :src="`./img/ship/banner/${item.master.id}.png`"
                  height="28"
                  width="112"
                  class="flex-grow-0 mr-2"
                />
                <span class="caption font-weight-medium text-truncate ship-name-cell">{{ item.name }}</span>
              </div>
            </td>

            <!-- 艦娘ごと (orig) 列 -->
            <template v-if="unitMode === 'orig'">
              <template v-if="tablePreset === 'summary'">
                <td class="text-right caption heat-cell" :style="heatStyle(item.ownRate, 'blue')">{{ item.ownRate.toFixed(1) }}%</td>
                <td class="text-right caption heat-cell" :style="heatStyle(item.multiRate, 'teal')">{{ item.multiRate.toFixed(1) }}%</td>
                <td class="text-right caption font-weight-medium">Lv.{{ item.medLevel }}</td>
                <td class="text-right caption heat-cell" :style="heatStyle(item.exRateOwner, 'indigo')">{{ item.exRateOwner.toFixed(1) }}%</td>
                <td class="text-right caption heat-cell" :style="heatStyle(item.luckRateOwner, 'amber')">{{ item.luckRateOwner.toFixed(1) }}%</td>
                <td v-if="hasMyShips" class="text-right caption">
                  <div class="you-cell you-cell-summary">
                    <template v-if="item.mySummary">
                      <span class="font-weight-medium">Lv.{{ item.mySummary.maxLevel }}</span>
                      <span class="text--secondary">x{{ item.mySummary.count }}</span>
                      <img
                        v-if="item.mySummary.hasEx"
                        :src="`./img/util/slot_ex.png`"
                        class="slot-ex-icon"
                        alt=""
                        :title="`${$t('Database.補強増設')}`"
                      >
                      <span v-else class="slot-ex-spacer" />
                    </template>
                    <span v-else class="text--disabled">{{ $t('Database.未着任') }}</span>
                  </div>
                </td>
              </template>

              <template v-else-if="tablePreset === 'invest'">
                <td class="text-right caption heat-cell" :style="heatStyle(item.exRateOwner, 'indigo')">{{ item.exRateOwner.toFixed(1) }}%</td>
                <td class="text-right caption heat-cell" :style="heatStyle(item.luckRateOwner, 'amber')">{{ item.luckRateOwner.toFixed(1) }}%</td>
                <td v-if="hasHpAswOwnerRate" class="text-right caption heat-cell" :style="heatStyle(item.hpRateOwner, 'green')">
                  {{ item.hpRateOwner.toFixed(1) }}%
                </td>
                <td v-else class="text-right caption">{{ item.stat.hp.toLocaleString() }}</td>
                <td v-if="hasHpAswOwnerRate" class="text-right caption heat-cell" :style="heatStyle(item.aswRateOwner, 'cyan')">
                  {{ item.aswRateOwner.toFixed(1) }}%
                </td>
                <td v-else class="text-right caption">{{ item.stat.as.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.stat.sc.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.stat.wt.toLocaleString() }}</td>
                <td v-if="hasMyShips" class="text-right caption">
                  <div class="you-cell you-cell-invest">
                    <template v-if="item.mySummary">
                      <img
                        v-if="item.mySummary.hasEx"
                        :src="`./img/util/slot_ex.png`"
                        class="slot-ex-icon"
                        alt=""
                        :title="`${$t('Database.補強増設')}`"
                      >
                      <span v-else class="slot-ex-spacer" />
                      <span v-if="item.mySummary.luckSum > 0" class="amber--text text--accent-3">{{ $t('Common.運') }}+{{ item.mySummary.luckSum }}</span>
                      <span v-if="item.mySummary.hpSum > 0" class="green--text text--lighten-1">{{ $t('Common.耐久') }}+{{ item.mySummary.hpSum }}</span>
                      <span v-if="item.mySummary.aswSum > 0" class="cyan--text text--lighten-1">{{ $t('Common.対潜') }}+{{ item.mySummary.aswSum }}</span>
                    </template>
                    <span v-else class="text--disabled">{{ $t('Database.未着任') }}</span>
                  </div>
                </td>
              </template>

              <template v-else>
                <td class="text-right caption heat-cell" :style="heatStyle(item.marryRate, 'pink')">{{ item.marryRate.toFixed(1) }}%</td>
                <td class="text-right caption">{{ item.avgLevel.toFixed(1) }}</td>
                <td class="text-right caption font-weight-medium">Lv.{{ item.medLevel }}</td>
                <td class="text-right caption heat-cell" :style="heatStyle(item.topExRate, 'deep-purple')">{{ item.topExRate.toFixed(1) }}%</td>
                <td class="text-right caption">{{ item.maxExp1.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.maxExpTotal.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.maxCount }}</td>
                <td v-if="hasMyShips" class="text-right caption">
                  <div class="you-cell you-cell-exp">
                    <span v-if="item.mySummary" class="font-weight-medium">{{ item.mySummary.expSum.toLocaleString() }}</span>
                    <span v-else class="text--disabled">-</span>
                  </div>
                </td>
              </template>
            </template>

            <!-- 改装形態別 (id) 列 -->
            <template v-else>
              <template v-if="tablePreset === 'summary'">
                <td class="text-right caption heat-cell" :style="heatStyle(item.ownRate, 'blue')">{{ item.ownRate.toFixed(1) }}%</td>
                <td class="text-right caption">{{ item.totalCount.toLocaleString() }}</td>
                <td class="text-right caption heat-cell" :style="heatStyle(item.marryRate, 'pink')">{{ item.marryRate.toFixed(1) }}%</td>
                <td class="text-right caption">{{ item.avgLevel.toFixed(1) }}</td>
                <td class="text-right caption font-weight-medium">Lv.{{ item.medLevel }}</td>
                <td class="text-right caption heat-cell" :style="heatStyle(item.exRateTotal, 'indigo')">{{ item.exRateTotal.toFixed(1) }}%</td>
                <td class="text-right caption">{{ item.maxExp1.toLocaleString() }}</td>
                <td v-if="hasMyShips" class="text-right caption">
                  <div class="you-cell you-cell-summary">
                    <template v-if="item.myIdSummary">
                      <span class="font-weight-medium">Lv.{{ item.myIdSummary.maxLevel }}</span>
                      <span class="text--secondary">x{{ item.myIdSummary.count }}</span>
                      <img
                        v-if="item.myIdSummary.hasEx"
                        :src="`./img/util/slot_ex.png`"
                        class="slot-ex-icon"
                        alt=""
                        :title="`${$t('Database.補強増設')}`"
                      >
                      <span v-else class="slot-ex-spacer" />
                    </template>
                    <span v-else class="text--disabled">-</span>
                  </div>
                </td>
              </template>

              <template v-else-if="tablePreset === 'invest'">
                <td class="text-right caption heat-cell" :style="heatStyle(item.exRateTotal, 'indigo')">{{ item.exRateTotal.toFixed(1) }}%</td>
                <td class="text-right caption">{{ item.stat.lu.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.stat.hp.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.stat.as.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.stat.sc.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.stat.wt.toLocaleString() }}</td>
                <td v-if="hasMyShips" class="text-right caption">
                  <div class="you-cell you-cell-invest">
                    <template v-if="item.myIdSummary">
                      <img
                        v-if="item.myIdSummary.hasEx"
                        :src="`./img/util/slot_ex.png`"
                        class="slot-ex-icon"
                        alt=""
                        :title="`${$t('Database.補強増設')}`"
                      >
                      <span v-else class="slot-ex-spacer" />
                      <span v-if="item.myIdSummary.luckSum > 0" class="amber--text text--accent-3">{{ $t('Common.運') }}+{{ item.myIdSummary.luckSum }}</span>
                      <span v-if="item.myIdSummary.hpSum > 0" class="green--text text--lighten-1">{{ $t('Common.耐久') }}+{{ item.myIdSummary.hpSum }}</span>
                      <span v-if="item.myIdSummary.aswSum > 0" class="cyan--text text--lighten-1">{{ $t('Common.対潜') }}+{{ item.myIdSummary.aswSum }}</span>
                    </template>
                    <span v-else class="text--disabled">{{ $t('Database.未着任') }}</span>
                  </div>
                </td>
              </template>

              <template v-else>
                <td class="text-right caption heat-cell" :style="heatStyle(item.marryRate, 'pink')">{{ item.marryRate.toFixed(1) }}%</td>
                <td class="text-right caption">{{ item.avgLevel.toFixed(1) }}</td>
                <td class="text-right caption font-weight-medium">Lv.{{ item.medLevel }}</td>
                <td class="text-right caption">{{ item.maxExp1.toLocaleString() }}</td>
                <td class="text-right caption">{{ item.stat.mx.toLocaleString() }}</td>
                <td v-if="hasMyShips" class="text-right caption">
                  <div class="you-cell you-cell-exp">
                    <span v-if="item.myIdSummary" class="font-weight-medium">{{ item.myExpSum.toLocaleString() }}</span>
                    <span v-else class="text--disabled">-</span>
                  </div>
                </td>
              </template>
            </template>
          </tr>
        </template>
      </v-data-table>
    </v-card>

    <!-- ===== サブビュー2: コンバート比較 ===== -->
    <div v-else-if="subView === 'convert'">
      <div class="caption text--secondary mb-2">{{ $t('Database.コンバート提督ベース説明') }}</div>
      <div class="convert-grid">
        <v-card
          v-for="row in filteredConvertRows"
          :key="`cv_${row.origId}`"
          class="pa-2 clickable-card"
          outlined
          @click="$emit('open-detail', { mode: 'orig', id: row.origId })"
        >
          <div class="d-flex align-center mb-1">
            <v-img :src="`./img/ship/banner/${row.base.id}.png`" height="26" width="104" class="flex-grow-0 mr-2" />
            <div class="caption font-weight-medium text-truncate">
              {{ getShipName(shipMasterMap.get(row.origId) || row.base) }}
            </div>
          </div>
          <div class="convert-stack-bar mb-1">
            <div
              v-for="(seg, idx) in row.segments"
              :key="`cs_${idx}`"
              class="convert-stack-seg"
              :style="{ width: `${seg.rate}%`, backgroundColor: seg.color }"
              :title="`${seg.isMulti ? $t('Database.複数形態所持') : (seg.ship ? getShipName(seg.ship, true) : seg.label)}: ${seg.rate}%`"
            >
              <span v-if="seg.rate >= 14">{{ seg.rate }}%</span>
            </div>
          </div>
          <div class="d-flex flex-wrap">
            <div v-for="(seg, idx) in row.segments" :key="`cl_${idx}`" class="mr-2 d-flex align-center caption">
              <span class="legend-dot mr-1" :style="{ backgroundColor: seg.color }" />
              <span class="text-truncate convert-leg-name">
                {{ seg.isMulti ? $t('Database.複数形態所持') : (seg.ship ? getShipName(seg.ship, true) : seg.label) }}
              </span>
              <span class="ml-1 font-weight-medium">{{ seg.rate }}%</span>
              <v-chip
                v-if="seg.ship && myOwnedIdSet.has(seg.ship.id)"
                x-small
                color="light-blue darken-2"
                dark
                class="ml-1 owned-mini-chip"
              >
                {{ $t('Database.所持') }}
              </v-chip>
            </div>
          </div>
        </v-card>
      </div>
    </div>

    <!-- ===== サブビュー3: 投資傾向マトリクス散布図 ===== -->
    <v-card v-else-if="subView === 'scatter'" outlined class="pa-3">
      <div class="d-flex flex-wrap align-center gap-2 mb-2">
        <div class="scatter-select">
          <v-select
            v-model="scatterXKey"
            :items="scatterAxisOptions"
            item-text="label"
            item-value="value"
            dense
            outlined
            hide-details
            :label="$t('Database.横軸')"
          />
        </div>
        <div class="scatter-select">
          <v-select
            v-model="scatterYKey"
            :items="scatterAxisOptions"
            item-text="label"
            item-value="value"
            dense
            outlined
            hide-details
            :label="$t('Database.縦軸')"
          />
        </div>
        <div v-if="hasMyShips" class="scatter-select">
          <v-select
            v-model="scatterHighlight"
            :items="scatterHighlightOptions"
            item-text="label"
            item-value="value"
            dense
            outlined
            hide-details
            :label="$t('Database.強調表示')"
          />
        </div>
        <span class="caption text--secondary">{{ $t('Database.散布図クリック案内') }}</span>
      </div>
      <statics-scatter-chart
        :points="scatterPoints"
        :x-label="scatterXMeta.label"
        :y-label="scatterYMeta.label"
        :x-unit="scatterXMeta.unit"
        :y-unit="scatterYMeta.unit"
        :height="420"
        @select-orig="$emit('open-detail', { mode: 'orig', id: $event })"
      />
    </v-card>

    <!-- ===== サブビュー4: 格納庫増設 ===== -->
    <slot-expansion-view
      v-else-if="subView === 'slotExpansion'"
      :analyze-result="analyzeResult"
      :ship-master-map="shipMasterMap"
      :ship-stock="shipStock"
      :keyword="keyword"
      :selected-type-set="selectedTypeSet"
      :my-expansion-filter="myExpansionFilter"
      :need-trans="needTrans"
      :is-not-japanese="isNotJapanese"
      @update:my-expansion-filter="myExpansionFilter = $event"
      @open-detail="$emit('open-detail', $event)"
    />
  </div>
</template>

<style scoped>
.gap-2 {
  gap: 8px;
}
.filter-row {
  gap: 8px;
}
.search-field {
  min-width: 210px;
  flex: 1 1 220px;
  max-width: 320px;
}
.my-filter-field {
  min-width: 190px;
  max-width: 240px;
}
.type-chip {
  border: 1px solid rgba(128, 128, 128, 0.35);
  border-radius: 4px;
  padding: 4px 10px;
  margin: 2px 4px 2px 0;
  font-size: 12px;
  cursor: pointer;
  user-select: none;
  background: transparent;
  color: inherit;
}
.type-chip:hover {
  background-color: rgba(128, 128, 128, 0.16);
}
.type-chip.active {
  border-color: #2196f3;
  background-color: rgba(33, 150, 243, 0.22);
  font-weight: 500;
}
.analysis-table >>> th {
  white-space: nowrap;
}
.clickable-row {
  cursor: pointer;
}
.name-col {
  min-width: 195px;
}
.you-cell {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  white-space: nowrap;
  overflow: hidden;
  vertical-align: middle;
}
.you-cell-summary {
  width: 92px;
}
.you-cell-invest {
  width: 176px;
}
.you-cell-exp {
  width: 88px;
}
.slot-ex-icon,
.slot-ex-spacer {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
}
.slot-ex-icon {
  object-fit: contain;
  display: block;
}
.ship-name-cell {
  max-width: 150px;
}
.heat-cell {
  white-space: nowrap;
  min-width: 76px;
}
.clickable-card {
  cursor: pointer;
}
.convert-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}
@media (min-width: 800px) {
  .convert-grid {
    grid-template-columns: 1fr 1fr;
  }
}
@media (min-width: 1360px) {
  .convert-grid {
    grid-template-columns: 1fr 1fr 1fr;
  }
}
.convert-stack-bar {
  display: flex;
  width: 100%;
  height: 18px;
  border-radius: 4px;
  overflow: hidden;
  background-color: rgba(128, 128, 128, 0.2);
}
.convert-stack-seg {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
}
.legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.convert-leg-name {
  max-width: 160px;
}
.owned-mini-chip {
  height: 16px !important;
  padding: 0 5px !important;
  font-size: 10px !important;
}
.scatter-select {
  width: 210px;
}
</style>

<script lang="ts">
import Vue, { PropType } from 'vue';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipStock from '@/classes/fleet/shipStock';
import {
  AnalyzeOrigShipV2,
  AnalyzeResultV2,
  AnalyzeShipV2,
} from '@/classes/saveData/userStockShare';
import {
  appendDistinctFormSuffix,
  buildConvertDisplayRows,
  ConvertDisplayRow,
} from '@/classes/fleet/fleetStaticsHelper';
import StaticsScatterChart, { ScatterShipPoint } from './StaticsScatterChart.vue';
import SlotExpansionView, { MyExpansionFilter } from './SlotExpansionView.vue';

type SubView = 'table' | 'convert' | 'scatter' | 'slotExpansion';
type UnitMode = 'orig' | 'id';
type TablePreset = 'summary' | 'invest' | 'exp';
type MyFilter = 'all' | 'owned' | 'unowned' | 'ownedNoEx' | 'ownedNoLuck' | 'ownedSingle';
type ScatterHighlight = 'none' | 'noEx' | 'noLuck' | 'unowned';
type ScatterAxisKey =
  | 'ownRate'
  | 'marryRate'
  | 'medLevel'
  | 'exRateOwner'
  | 'luckRateOwner'
  | 'hpRateOwner'
  | 'aswRateOwner'
  | 'multiRate';

interface MyOrigSummary {
  count: number;
  maxLevel: number;
  expSum: number;
  hasEx: boolean;
  hasLuck: boolean;
  luckSum: number;
  hpSum: number;
  aswSum: number;
}

interface MyIdSummary {
  count: number;
  maxLevel: number;
  expSum: number;
  hasEx: boolean;
  hasLuck: boolean;
  luckSum: number;
  hpSum: number;
  aswSum: number;
}

interface OrigTableRow {
  targetId: number;
  master: ShipMaster;
  name: string;
  stat: AnalyzeOrigShipV2;
  ownRate: number;
  multiRate: number;
  marryRate: number;
  avgLevel: number;
  medLevel: number;
  exRateOwner: number;
  luckRateOwner: number;
  hpRateOwner: number;
  aswRateOwner: number;
  topExRate: number;
  maxExp1: number;
  maxExpTotal: number;
  maxCount: number;
  myExpSum: number;
  mySummary: MyOrigSummary | null;
}

interface IdTableRow {
  targetId: number;
  master: ShipMaster;
  name: string;
  stat: AnalyzeShipV2;
  ownRate: number;
  totalCount: number;
  marryRate: number;
  avgLevel: number;
  medLevel: number;
  exRateTotal: number;
  maxExp1: number;
  myExpSum: number;
  myIdSummary: MyIdSummary | null;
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
  indigo: 'rgba(63, 81, 181, 0.24)',
  amber: 'rgba(255, 160, 0, 0.22)',
  green: 'rgba(76, 175, 80, 0.22)',
  cyan: 'rgba(0, 188, 212, 0.22)',
  pink: 'rgba(233, 30, 99, 0.22)',
  'deep-purple': 'rgba(103, 58, 183, 0.24)',
};

export default Vue.extend({
  name: 'ShipAnalysisTab',
  components: { StaticsScatterChart, SlotExpansionView },
  props: {
    analyzeResult: { type: Object as PropType<AnalyzeResultV2>, required: true },
    shipMasterMap: { type: Map as PropType<Map<number, ShipMaster>>, required: true },
    origGroups: { type: Map as PropType<Map<number, ShipMaster[]>>, required: true },
    shipStock: { type: Array as PropType<ShipStock[]>, required: true },
    needTrans: { type: Boolean, default: false },
    isNotJapanese: { type: Boolean, default: false },
  },
  data: () => ({
    subView: 'table' as SubView,
    unitMode: 'orig' as UnitMode,
    tablePreset: 'summary' as TablePreset,
    keyword: '',
    selectedTypeIndices: [] as number[],
    myFilter: 'all' as MyFilter,
    myExpansionFilter: 'all' as MyExpansionFilter,
    includeInitial: true,
    includeIntermediate: true,
    includeFinal: true,
    sortBy: ['ownRate'] as string[],
    sortDesc: [true] as boolean[],
    page: 1,
    itemsPerPage: 25,
    scatterXKey: 'ownRate' as ScatterAxisKey,
    scatterYKey: 'exRateOwner' as ScatterAxisKey,
    scatterHighlight: 'none' as ScatterHighlight,
  }),
  watch: {
    myFilter(val: MyFilter) {
      this.page = 1;
      if (this.unitMode === 'orig') {
        if (val === 'ownedNoEx') {
          this.sortBy = ['exRateOwner'];
          this.sortDesc = [true];
        } else if (val === 'ownedNoLuck') {
          this.sortBy = ['luckRateOwner'];
          this.sortDesc = [true];
        }
      } else if (val === 'ownedNoEx') {
        this.sortBy = ['exRateTotal'];
        this.sortDesc = [true];
      }
    },
    unitMode() {
      this.page = 1;
      this.ensureSortColumn();
    },
    tablePreset() {
      this.page = 1;
      this.ensureSortColumn();
    },
    keyword() {
      this.page = 1;
    },
    selectedTypeIndices() {
      this.page = 1;
    },
  },
  computed: {
    shipTypes(): { text: string; types: number[] }[] {
      return Const.SHIP_TYPES_ALT2.map((d) => ({ text: d.text, types: d.types }));
    },
    hasMyShips(): boolean {
      return this.shipStock.length > 0;
    },
    hasHpAswOwnerRate(): boolean {
      return this.analyzeResult.origShips.some((s) => s.hpoc !== undefined);
    },
    hasActiveFilters(): boolean {
      if (this.subView === 'slotExpansion') {
        return !!(this.keyword || this.selectedTypeIndices.length || (this.hasMyShips && this.myExpansionFilter !== 'all'));
      }
      return !!(this.keyword || this.selectedTypeIndices.length || this.myFilter !== 'all');
    },
    selectedTypeSet(): Set<number> | null {
      if (!this.selectedTypeIndices.length) return null;
      const set = new Set<number>();
      for (let i = 0; i < this.selectedTypeIndices.length; i += 1) {
        const t = this.shipTypes[this.selectedTypeIndices[i]];
        if (t) {
          for (let j = 0; j < t.types.length; j += 1) {
            set.add(t.types[j]);
          }
        }
      }
      return set;
    },
    shipTypeGroupIdxMap(): Map<number, number> {
      const map = new Map<number, number>();
      for (let i = 0; i < Const.SHIP_TYPES_ALT2.length; i += 1) {
        const { types } = Const.SHIP_TYPES_ALT2[i];
        for (let j = 0; j < types.length; j += 1) {
          map.set(types[j], i);
        }
      }
      return map;
    },
    myOwnedIdSet(): Set<number> {
      const set = new Set<number>();
      for (let i = 0; i < this.shipStock.length; i += 1) {
        set.add(this.shipStock[i].id);
      }
      return set;
    },
    myOrigSummaryMap(): Map<number, MyOrigSummary> {
      const map = new Map<number, MyOrigSummary>();
      for (let i = 0; i < this.shipStock.length; i += 1) {
        const stock = this.shipStock[i];
        const master = this.shipMasterMap.get(stock.id);
        if (!master) continue;
        const origId = master.originalId || master.id;
        const isMarried = stock.level > 99;
        const hasLuck = (!isMarried && stock.improvement.luck > 0) || (isMarried && stock.improvement.luck >= 7);

        const cur = map.get(origId);
        if (!cur) {
          map.set(origId, {
            count: 1,
            maxLevel: stock.level,
            expSum: stock.exp,
            hasEx: stock.releaseExpand,
            hasLuck,
            luckSum: stock.improvement.luck,
            hpSum: stock.improvement.hp,
            aswSum: stock.improvement.asw,
          });
        } else {
          cur.count += 1;
          cur.expSum += stock.exp;
          if (stock.level > cur.maxLevel) cur.maxLevel = stock.level;
          if (stock.releaseExpand) cur.hasEx = true;
          if (hasLuck) cur.hasLuck = true;
          cur.luckSum += stock.improvement.luck;
          cur.hpSum += stock.improvement.hp;
          cur.aswSum += stock.improvement.asw;
        }
      }
      return map;
    },
    myIdSummaryMap(): Map<number, MyIdSummary> {
      const map = new Map<number, MyIdSummary>();
      for (let i = 0; i < this.shipStock.length; i += 1) {
        const stock = this.shipStock[i];
        const isMarried = stock.level > 99;
        const hasLuck = (!isMarried && stock.improvement.luck > 0) || (isMarried && stock.improvement.luck >= 7);
        const cur = map.get(stock.id);
        if (!cur) {
          map.set(stock.id, {
            count: 1,
            maxLevel: stock.level,
            expSum: stock.exp,
            hasEx: stock.releaseExpand,
            hasLuck,
            luckSum: stock.improvement.luck,
            hpSum: stock.improvement.hp,
            aswSum: stock.improvement.asw,
          });
        } else {
          cur.count += 1;
          cur.expSum += stock.exp;
          if (stock.level > cur.maxLevel) cur.maxLevel = stock.level;
          if (stock.releaseExpand) cur.hasEx = true;
          if (hasLuck) cur.hasLuck = true;
          cur.luckSum += stock.improvement.luck;
          cur.hpSum += stock.improvement.hp;
          cur.aswSum += stock.improvement.asw;
        }
      }
      return map;
    },
    myFilterOptions(): { value: MyFilter; label: string }[] {
      return [
        { value: 'all', label: `${this.$t('Database.絞込_すべて')}` },
        { value: 'owned', label: `${this.$t('Database.絞込_着任済み')}` },
        { value: 'unowned', label: `${this.$t('Database.絞込_未着任のみ')}` },
        { value: 'ownedNoEx', label: `${this.$t('Database.絞込_着任済未増設')}` },
        { value: 'ownedNoLuck', label: `${this.$t('Database.絞込_着任済未運改修')}` },
        { value: 'ownedSingle', label: `${this.$t('Database.絞込_単艦所持のみ')}` },
      ];
    },
    tableHeaders(): DataTableHeader[] {
      const base: DataTableHeader[] = [{ text: `${this.$t('Common.艦娘名')}`, value: 'name', align: 'start' }];
      if (this.unitMode === 'id') {
        if (this.tablePreset === 'invest') {
          const cols: DataTableHeader[] = [
            ...base,
            { text: `${this.$t('Database.補強増設開放率')}`, value: 'exRateTotal', align: 'end' },
            { text: `${this.$t('Database.総運改修値')}`, value: 'stat.lu', align: 'end' },
            { text: `${this.$t('Database.総耐久改修値')}`, value: 'stat.hp', align: 'end' },
            { text: `${this.$t('Database.総対潜改修値')}`, value: 'stat.as', align: 'end' },
            { text: `${this.$t('Database.リボン短')}`, value: 'stat.sc', align: 'end' },
            { text: `${this.$t('Database.たすき短')}`, value: 'stat.wt', align: 'end' },
          ];
          if (this.hasMyShips) cols.push({ text: `${this.$t('Database.あなたの状況')}`, value: 'myIdInvest', align: 'end', sortable: false });
          return cols;
        }
        if (this.tablePreset === 'exp') {
          const cols: DataTableHeader[] = [
            ...base,
            { text: `${this.$t('Database.ケッコン率')}`, value: 'marryRate', align: 'end' },
            { text: `${this.$t('Database.Lv平均')}`, value: 'avgLevel', align: 'end' },
            { text: `${this.$t('Database.Lv中央値')}`, value: 'medLevel', align: 'end' },
            { text: `${this.$t('Database.最多EXP')}`, value: 'maxExp1', align: 'end' },
            { text: `${this.$t('Database.最多在籍数')}`, value: 'stat.mx', align: 'end' },
          ];
          if (this.hasMyShips) cols.push({ text: `${this.$t('Database.あなたの合算EXP')}`, value: 'myExpSum', align: 'end' });
          return cols;
        }
        const cols: DataTableHeader[] = [
          ...base,
          { text: `${this.$t('Database.在籍率')}`, value: 'ownRate', align: 'end' },
          { text: `${this.$t('Database.総在籍数')}`, value: 'totalCount', align: 'end' },
          { text: `${this.$t('Database.ケッコン率')}`, value: 'marryRate', align: 'end' },
          { text: `${this.$t('Database.Lv平均')}`, value: 'avgLevel', align: 'end' },
          { text: `${this.$t('Database.Lv中央値')}`, value: 'medLevel', align: 'end' },
          { text: `${this.$t('Database.補強増設開放率')}`, value: 'exRateTotal', align: 'end' },
          { text: `${this.$t('Database.最多EXP')}`, value: 'maxExp1', align: 'end' },
        ];
        if (this.hasMyShips) cols.push({ text: `${this.$t('Database.あなたの状況')}`, value: 'myIdCount', align: 'end', sortable: false });
        return cols;
      }

      if (this.tablePreset === 'invest') {
        const cols: DataTableHeader[] = [
          ...base,
          { text: `${this.$t('Database.増設開放率_所持者')}`, value: 'exRateOwner', align: 'end' },
          { text: `${this.$t('Database.実質運改修率_所持者')}`, value: 'luckRateOwner', align: 'end' },
          { text: this.hasHpAswOwnerRate ? `${this.$t('Database.耐久改修率_所持者')}` : `${this.$t('Database.総耐久改修値')}`, value: this.hasHpAswOwnerRate ? 'hpRateOwner' : 'stat.hp', align: 'end' },
          { text: this.hasHpAswOwnerRate ? `${this.$t('Database.対潜改修率_所持者')}` : `${this.$t('Database.総対潜改修値')}`, value: this.hasHpAswOwnerRate ? 'aswRateOwner' : 'stat.as', align: 'end' },
          { text: `${this.$t('Database.リボン短')}`, value: 'stat.sc', align: 'end' },
          { text: `${this.$t('Database.たすき短')}`, value: 'stat.wt', align: 'end' },
        ];
        if (this.hasMyShips) cols.push({ text: `${this.$t('Database.あなたの状況')}`, value: 'myExFlag', align: 'end', sortable: false });
        return cols;
      }

      if (this.tablePreset === 'exp') {
        const cols: DataTableHeader[] = [
          ...base,
          { text: `${this.$t('Database.ケッコン率')}`, value: 'marryRate', align: 'end' },
          { text: `${this.$t('Database.メイン艦Lv平均')}`, value: 'avgLevel', align: 'end' },
          { text: `${this.$t('Database.メイン艦Lv中央値')}`, value: 'medLevel', align: 'end' },
          { text: `${this.$t('Database.上位20%増設率')}`, value: 'topExRate', align: 'end' },
          { text: `${this.$t('Database.単体最多EXP')}`, value: 'maxExp1', align: 'end' },
          { text: `${this.$t('Database.合算最多EXP')}`, value: 'maxExpTotal', align: 'end' },
          { text: `${this.$t('Database.最多在籍数')}`, value: 'maxCount', align: 'end' },
        ];
        if (this.hasMyShips) cols.push({ text: `${this.$t('Database.あなたの合算EXP')}`, value: 'myExpSum', align: 'end' });
        return cols;
      }

      const cols: DataTableHeader[] = [
        ...base,
        { text: `${this.$t('Database.在籍率')}`, value: 'ownRate', align: 'end' },
        { text: `${this.$t('Database.複数持ち率')}`, value: 'multiRate', align: 'end' },
        { text: `${this.$t('Database.メイン艦Lv中央値')}`, value: 'medLevel', align: 'end' },
        { text: `${this.$t('Database.増設開放率_所持者')}`, value: 'exRateOwner', align: 'end' },
        { text: `${this.$t('Database.実質運改修率_所持者')}`, value: 'luckRateOwner', align: 'end' },
      ];
      if (this.hasMyShips) cols.push({ text: `${this.$t('Database.あなたの状況')}`, value: 'myLevel', align: 'end', sortable: false });
      return cols;
    },
    origTableRows(): OrigTableRow[] {
      const base = Math.max(1, this.analyzeResult.meta.shipCount);
      const rows: OrigTableRow[] = [];

      for (let i = 0; i < this.analyzeResult.origShips.length; i += 1) {
        const stat = this.analyzeResult.origShips[i];
        const master = this.getOrigDisplayMaster(stat.o);
        if (!master) continue;
        const name = this.getShipName(master);
        if (!this.matchesOrigCommonFilter(stat.o, name, master)) continue;

        const owners = Math.max(1, stat.oc);
        const multiOwners = stat.cd[1] + stat.cd[2] + stat.cd[3];
        const luckOwners = stat.luoc !== undefined ? stat.luoc : Math.min(owners, stat.luc);
        const cohort = this.analyzeResult.topCohort?.origShips?.[String(stat.o)];

        const mySummary = this.myOrigSummaryMap.get(stat.o) || null;
        rows.push({
          targetId: stat.o,
          master,
          name,
          stat,
          ownRate: (100 * stat.oc) / base,
          multiRate: (100 * multiOwners) / base,
          marryRate: (100 * stat.mc) / base,
          avgLevel: stat.av,
          medLevel: stat.md,
          exRateOwner: (100 * stat.roc) / owners,
          luckRateOwner: (100 * luckOwners) / owners,
          hpRateOwner: (100 * (stat.hpoc ?? 0)) / owners,
          aswRateOwner: (100 * (stat.asoc ?? 0)) / owners,
          topExRate: cohort ? cohort[2] : 0,
          maxExp1: stat.me1,
          maxExpTotal: stat.met,
          maxCount: stat.mx,
          myExpSum: mySummary ? mySummary.expSum : 0,
          mySummary,
        });
      }
      return rows;
    },
    idTableRows(): IdTableRow[] {
      const base = Math.max(1, this.analyzeResult.meta.shipCount);
      const kw = (this.keyword || '').trim().toLowerCase();
      const rows: IdTableRow[] = [];

      for (let i = 0; i < this.analyzeResult.ships.length; i += 1) {
        const stat = this.analyzeResult.ships[i];
        const master = this.shipMasterMap.get(stat.i);
        if (!master) continue;
        if (this.selectedTypeSet && !this.selectedTypeSet.has(master.type)) continue;

        const isInitial = master.version === 0 && !master.isFinal;
        const isIntermediate = master.version > 0 && !master.isFinal;
        const { isFinal } = master;
        if (
          (!this.includeInitial && isInitial)
          || (!this.includeIntermediate && isIntermediate)
          || (!this.includeFinal && isFinal)
        ) {
          continue;
        }

        const name = this.getShipName(master, true);
        if (kw && !name.toLowerCase().includes(kw) && !master.yomi.includes(kw)) continue;
        const myIdSummary = this.myIdSummaryMap.get(stat.i) || null;
        if (!this.matchesIdMyFilter(myIdSummary)) continue;

        rows.push({
          targetId: stat.i,
          master,
          name,
          stat,
          ownRate: (100 * stat.oc) / base,
          totalCount: stat.tc,
          marryRate: (100 * stat.mc) / base,
          avgLevel: stat.av,
          medLevel: stat.md,
          exRateTotal: (100 * stat.rc) / Math.max(1, stat.tc),
          maxExp1: stat.me,
          myExpSum: myIdSummary ? myIdSummary.expSum : 0,
          myIdSummary,
        });
      }
      return rows;
    },
    currentTableRows(): (OrigTableRow | IdTableRow)[] {
      return this.unitMode === 'orig' ? this.origTableRows : this.idTableRows;
    },
    allConvertRows(): ConvertDisplayRow[] {
      return buildConvertDisplayRows(this.analyzeResult, this.shipMasterMap);
    },
    filteredConvertRows(): ConvertDisplayRow[] {
      return this.allConvertRows.filter((row) => {
        const m = this.shipMasterMap.get(row.origId) || row.base;
        return this.matchesOrigCommonFilter(row.origId, this.getShipName(m), m);
      });
    },
    scatterAxisOptions(): { value: ScatterAxisKey; label: string; unit: string }[] {
      const opts: { value: ScatterAxisKey; label: string; unit: string }[] = [
        { value: 'ownRate', label: `${this.$t('Database.在籍率')}`, unit: '%' },
        { value: 'marryRate', label: `${this.$t('Database.ケッコン率')}`, unit: '%' },
        { value: 'medLevel', label: `${this.$t('Database.メイン艦Lv中央値')}`, unit: '' },
        { value: 'exRateOwner', label: `${this.$t('Database.増設開放率_所持者')}`, unit: '%' },
        { value: 'luckRateOwner', label: `${this.$t('Database.実質運改修率_所持者')}`, unit: '%' },
        { value: 'multiRate', label: `${this.$t('Database.複数持ち率')}`, unit: '%' },
      ];
      if (this.hasHpAswOwnerRate) {
        opts.push({ value: 'hpRateOwner', label: `${this.$t('Database.耐久改修率_所持者')}`, unit: '%' });
        opts.push({ value: 'aswRateOwner', label: `${this.$t('Database.対潜改修率_所持者')}`, unit: '%' });
      }
      return opts;
    },
    scatterXMeta(): { value: ScatterAxisKey; label: string; unit: string } {
      return this.scatterAxisOptions.find((o) => o.value === this.scatterXKey) || this.scatterAxisOptions[0];
    },
    scatterYMeta(): { value: ScatterAxisKey; label: string; unit: string } {
      return this.scatterAxisOptions.find((o) => o.value === this.scatterYKey) || this.scatterAxisOptions[3];
    },
    scatterHighlightOptions(): { value: ScatterHighlight; label: string }[] {
      return [
        { value: 'none', label: `${this.$t('Database.強調_なし')}` },
        { value: 'noEx', label: `${this.$t('Database.強調_未増設')}` },
        { value: 'noLuck', label: `${this.$t('Database.強調_未運改修')}` },
        { value: 'unowned', label: `${this.$t('Database.強調_未着任')}` },
      ];
    },
    scatterPoints(): ScatterShipPoint[] {
      const base = Math.max(1, this.analyzeResult.meta.shipCount);
      const points: ScatterShipPoint[] = [];

      for (let i = 0; i < this.analyzeResult.origShips.length; i += 1) {
        const s = this.analyzeResult.origShips[i];
        if (s.oc < 10) continue;
        const m = this.getOrigDisplayMaster(s.o);
        if (!m) continue;
        const name = this.getShipName(m);
        if (!this.matchesOrigCommonFilter(s.o, name, m)) continue;

        let highlight = false;
        let muted = false;
        if (this.hasMyShips && this.scatterHighlight !== 'none') {
          const mine = this.myOrigSummaryMap.get(s.o);
          if (this.scatterHighlight === 'noEx') highlight = !!(mine && !mine.hasEx);
          else if (this.scatterHighlight === 'noLuck') highlight = !!(mine && !mine.hasLuck);
          else if (this.scatterHighlight === 'unowned') highlight = !mine;
          muted = !highlight;
        }

        points.push({
          x: this.getScatterMetric(s, this.scatterXKey, base),
          y: this.getScatterMetric(s, this.scatterYKey, base),
          origId: s.o,
          name,
          typeGroupIdx: this.shipTypeGroupIdxMap.get(m.type) ?? 8,
          highlight,
          muted,
        });
      }
      return points;
    },
    filteredCount(): number {
      if (this.subView === 'convert') return this.filteredConvertRows.length;
      if (this.subView === 'scatter') return this.scatterPoints.length;
      return this.currentTableRows.length;
    },
    totalCount(): number {
      if (this.subView === 'convert') return this.allConvertRows.length;
      if (this.subView === 'table' && this.unitMode === 'id') return this.analyzeResult.ships.length;
      return this.analyzeResult.origShips.length;
    },
  },
  methods: {
    ensureSortColumn() {
      const values = new Set(this.tableHeaders.map((header) => header.value));
      if (this.sortBy.length && this.sortBy.every((key) => values.has(key))) return;
      if (this.tablePreset === 'invest') {
        this.sortBy = ['stat.sc'];
        this.sortDesc = [true];
      } else if (this.tablePreset === 'exp') {
        this.sortBy = ['maxExp1'];
        this.sortDesc = [true];
      } else {
        this.sortBy = ['ownRate'];
        this.sortDesc = [true];
      }
    },
    heatStyle(rate: number, colorKey: string): Record<string, string> {
      const pct = Math.max(0, Math.min(100, Math.round(rate)));
      const rgba = HEAT_RGBA[colorKey] || HEAT_RGBA.blue;
      return {
        background: `linear-gradient(to left, ${rgba} 0%, ${rgba} ${pct}%, transparent ${pct}%)`,
      };
    },
    toggleShipType(idx: number) {
      const pos = this.selectedTypeIndices.indexOf(idx);
      if (pos >= 0) {
        this.selectedTypeIndices.splice(pos, 1);
      } else {
        this.selectedTypeIndices.push(idx);
      }
    },
    resetFilters() {
      this.keyword = '';
      this.selectedTypeIndices = [];
      if (this.subView === 'slotExpansion') {
        this.myExpansionFilter = 'all';
        return;
      }
      this.myFilter = 'all';
      this.includeInitial = true;
      this.includeIntermediate = true;
      this.includeFinal = true;
    },
    getOrigDisplayMaster(origId: number): ShipMaster | undefined {
      return this.shipMasterMap.get(origId) || this.origGroups.get(origId)?.[0];
    },
    origMatchesTypeSet(origId: number, typeSet: Set<number>): boolean {
      const group = this.origGroups.get(origId);
      if (!group || !group.length) return false;
      return group.some((m) => typeSet.has(m.type));
    },
    matchesOrigMyFilter(origId: number): boolean {
      if (!this.hasMyShips || this.myFilter === 'all') return true;
      const mine = this.myOrigSummaryMap.get(origId);
      if (this.myFilter === 'owned') return !!mine;
      if (this.myFilter === 'unowned') return !mine;
      if (this.myFilter === 'ownedNoEx') return !!(mine && !mine.hasEx);
      if (this.myFilter === 'ownedNoLuck') return !!(mine && !mine.hasLuck);
      if (this.myFilter === 'ownedSingle') return !!(mine && mine.count === 1);
      return true;
    },
    matchesIdMyFilter(summary: MyIdSummary | null): boolean {
      if (!this.hasMyShips || this.myFilter === 'all') return true;
      if (this.myFilter === 'owned') return !!summary;
      if (this.myFilter === 'unowned') return !summary;
      if (this.myFilter === 'ownedNoEx') return !!(summary && !summary.hasEx);
      if (this.myFilter === 'ownedNoLuck') return !!(summary && !summary.hasLuck);
      if (this.myFilter === 'ownedSingle') return !!(summary && summary.count === 1);
      return true;
    },
    matchesOrigCommonFilter(origId: number, name: string, master: ShipMaster): boolean {
      if (this.selectedTypeSet && !this.origMatchesTypeSet(origId, this.selectedTypeSet)) {
        return false;
      }
      const kw = (this.keyword || '').trim().toLowerCase();
      if (kw) {
        const group = this.origGroups.get(origId) || [master];
        const hitName = name.toLowerCase().includes(kw) || group.some((m) => m.name.toLowerCase().includes(kw) || m.yomi.includes(kw));
        if (!hitName) return false;
      }
      return this.matchesOrigMyFilter(origId);
    },
    getScatterMetric(s: AnalyzeOrigShipV2, key: ScatterAxisKey, base: number): number {
      const owners = Math.max(1, s.oc);
      if (key === 'ownRate') return Math.round((1000 * s.oc) / base) / 10;
      if (key === 'marryRate') return Math.round((1000 * s.mc) / base) / 10;
      if (key === 'medLevel') return s.md;
      if (key === 'exRateOwner') return Math.round((1000 * s.roc) / owners) / 10;
      if (key === 'luckRateOwner') {
        const luckOwners = s.luoc !== undefined ? s.luoc : Math.min(owners, s.luc);
        return Math.round((1000 * luckOwners) / owners) / 10;
      }
      if (key === 'hpRateOwner') return Math.round((1000 * (s.hpoc ?? 0)) / owners) / 10;
      if (key === 'aswRateOwner') return Math.round((1000 * (s.asoc ?? 0)) / owners) / 10;
      const multiOwners = s.cd[1] + s.cd[2] + s.cd[3];
      return Math.round((1000 * multiOwners) / base) / 10;
    },
    openRowDetail(item: OrigTableRow | IdTableRow) {
      const level = 'mySummary' in item ? (item.mySummary?.maxLevel ?? 0) : (item.myIdSummary?.maxLevel ?? 0);
      this.$emit('open-detail', {
        mode: this.unitMode === 'orig' ? 'orig' : 'ship',
        id: item.targetId,
        level,
      });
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
      return withFormSuffix ? appendDistinctFormSuffix(ship.id, name, !this.isNotJapanese) : name;
    },
  },
});
</script>
