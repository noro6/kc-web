<template>
  <div>
    <!-- 共通フィルタバー -->
    <v-card outlined class="pa-3 mb-3">
      <div class="d-flex flex-wrap align-center filter-row mb-2">
        <div class="search-field">
          <v-text-field
            v-model="keyword"
            dense
            outlined
            hide-details
            clearable
            prepend-inner-icon="mdi-magnify"
            :placeholder="$t('Database.装備検索プレースホルダ')"
          />
        </div>
        <div class="practical-field">
          <v-select
            v-model="practicalFilter"
            :items="practicalFilterOptions"
            item-text="label"
            item-value="value"
            dense
            outlined
            hide-details
            :label="$t('Database.絞り込み条件')"
          />
        </div>
        <div class="remodel-select">
          <v-select
            v-model="selectedRemodel"
            :items="remodelOptions"
            item-text="label"
            item-value="value"
            dense
            outlined
            hide-details
            :label="$t('Database.改修値表示')"
          />
        </div>
        <div class="ml-auto d-flex align-center caption text--secondary">
          <span>{{ filteredRows.length }} / {{ totalCount }}</span>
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
      </div>

      <!-- 装備種別複数選択ボタン -->
      <div class="d-flex flex-wrap align-center">
        <button
          type="button"
          v-ripple="{ class: 'info--text' }"
          class="type-selector"
          :class="{ active: selectedTypeIds.length === 0 }"
          @click="selectedTypeIds = []"
        >
          <span class="type-all-text">ALL</span>
        </button>
        <button
          v-for="t in itemTypes"
          :key="t.id"
          type="button"
          v-ripple="{ class: 'info--text' }"
          class="type-selector"
          :class="{ active: selectedTypeIds.includes(t.id) }"
          @click="toggleItemType(t.id)"
        >
          <v-img :src="`./img/type/type${t.id}.png`" height="24" width="24" />
        </button>
      </div>
      <div v-if="!isNotJapanese" class="mt-1 caption text--secondary d-none d-md-block">
        Ctrlキー + 装備をクリックでwikiを展開します。
      </div>
    </v-card>

    <!-- 横断分析テーブル -->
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
        class="analysis-table"
      >
        <template v-slot:item="{ item }">
          <tr
            class="clickable-row"
            @click="clickedItemRow(item.master, $event)"
            @keypress.enter="openDetail(item.master.id)"
          >
            <td class="py-1 pr-1 name-col">
              <div class="d-flex align-center">
                <v-img :src="`./img/type/icon${item.master.iconTypeId}.png`" height="26" width="26" class="flex-grow-0 mr-2" />
                <span class="caption font-weight-medium text-truncate item-name-cell">{{ item.name }}</span>
                <span v-if="selectedRemodel >= 0" class="ml-1 caption teal--text text--accent-4">★+{{ selectedRemodel }}</span>
              </div>
            </td>

            <!-- 全体分析モード -->
            <template v-if="selectedRemodel === -1">
              <td class="text-right caption heat-cell" :style="heatStyle(item.ownRate, 'green')">{{ item.ownRate.toFixed(1) }}%</td>
              <td class="text-right caption heat-cell" :style="heatStyle(item.multiRate, 'teal')">{{ item.multiRate.toFixed(1) }}%</td>
              <td class="text-right caption">{{ item.ownerAvg.toFixed(2) }}</td>
              <td class="text-right caption">
                <span v-if="item.avgRemodel !== null" class="teal--text text--accent-4">★{{ item.avgRemodel.toFixed(2) }}</span>
                <span v-else class="text--disabled">-</span>
              </td>
              <td class="text-right caption heat-cell" :style="item.lv6PlusRate !== null ? heatStyle(item.lv6PlusRate, 'cyan') : {}">
                {{ item.lv6PlusRate !== null ? `${item.lv6PlusRate.toFixed(1)}%` : '-' }}
              </td>
              <td class="text-right caption heat-cell" :style="item.maxStarRate !== null ? heatStyle(item.maxStarRate, 'indigo') : {}">
                {{ item.maxStarRate !== null ? `${item.maxStarRate.toFixed(1)}%` : '-' }}
              </td>
              <td class="text-right caption heat-cell" :style="item.topMaxStarRate !== null ? heatStyle(item.topMaxStarRate, 'deep-purple') : {}">
                {{ item.topMaxStarRate !== null ? `${item.topMaxStarRate.toFixed(1)}%` : '-' }}
              </td>
              <td v-if="hasMyItems" class="text-right caption text-no-wrap">
                <template v-if="item.mySummary && item.mySummary.total > 0">
                  <span class="font-weight-medium">x{{ item.mySummary.total }}</span>
                  <span v-if="item.mySummary.maxStar > 0" class="ml-1 teal--text text--accent-4">Max ★+{{ item.mySummary.maxStar }}</span>
                </template>
                <span v-else class="text--disabled">{{ $t('Database.未所持') }}</span>
              </td>
            </template>

            <!-- 特定改修値モード -->
            <template v-else>
              <td class="text-right caption font-weight-medium">{{ item.remodelTotalCount.toLocaleString() }}</td>
              <td class="text-right caption">{{ item.remodelAvgCount.toFixed(2) }}</td>
              <td class="text-right caption">{{ item.remodelMaxCount.toLocaleString() }}</td>
              <td v-if="hasMyItems" class="text-right caption text-no-wrap">
                <span :class="{ 'teal--text text--accent-4 font-weight-medium': item.myRemodelCount > 0, 'text--disabled': item.myRemodelCount === 0 }">
                  {{ item.myRemodelCount }}
                </span>
              </td>
            </template>
          </tr>
        </template>
      </v-data-table>
    </v-card>
  </div>
</template>

<style scoped>
.filter-row {
  gap: 8px;
}
.search-field {
  min-width: 210px;
  flex: 1 1 220px;
  max-width: 320px;
}
.practical-field {
  min-width: 195px;
  max-width: 250px;
}
.remodel-select {
  min-width: 140px;
  max-width: 180px;
}
.type-selector {
  border: 1px solid transparent;
  padding: 5px 8px;
  cursor: pointer;
  min-width: 38px;
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  background: transparent;
  color: inherit;
}
.type-selector:hover {
  background-color: rgba(128, 128, 128, 0.16);
}
.type-selector.active {
  border-color: rgba(76, 175, 80, 0.6);
  background-color: rgba(76, 175, 80, 0.16);
}
.type-all-text {
  font-weight: 500;
  font-size: 12px;
}
.analysis-table >>> th {
  white-space: nowrap;
}
.clickable-row {
  cursor: pointer;
}
.name-col {
  min-width: 210px;
}
.item-name-cell {
  max-width: 220px;
}
.heat-cell {
  white-space: nowrap;
  min-width: 76px;
}
</style>

<script lang="ts">
import Vue, { PropType } from 'vue';
import Const from '@/classes/const';
import ItemMaster from '@/classes/item/itemMaster';
import ItemStock from '@/classes/item/itemStock';
import { AnalyzeItemV2, AnalyzeResultV2 } from '@/classes/saveData/userStockShare';
import { hasAnyOwnedItem } from '@/classes/fleet/fleetStaticsHelper';

type PracticalFilter = 'all' | 'remodelable' | 'owned' | 'unowned' | 'ownedNotMax' | 'ownedHasMax';

interface MyItemSummary {
  total: number;
  maxStar: number;
  maxStarCount: number;
  num: number[];
}

interface ItemTableRow {
  master: ItemMaster;
  name: string;
  stat: AnalyzeItemV2;
  ownRate: number;
  multiRate: number;
  ownerAvg: number;
  hasRemodelData: boolean;
  avgRemodel: number | null;
  lv6PlusRate: number | null;
  maxStarRate: number | null;
  topMaxStarRate: number | null;
  remodelTotalCount: number;
  remodelAvgCount: number;
  remodelMaxCount: number;
  mySummary: MyItemSummary | null;
  myRemodelCount: number;
}

interface DataTableHeader {
  text: string;
  value: string;
  align?: 'start' | 'end' | 'center';
  sortable?: boolean;
  sort?: (a: number | null, b: number | null) => number;
}

const HEAT_RGBA: Record<string, string> = {
  green: 'rgba(76, 175, 80, 0.22)',
  teal: 'rgba(0, 150, 136, 0.22)',
  cyan: 'rgba(0, 188, 212, 0.22)',
  indigo: 'rgba(63, 81, 181, 0.24)',
  'deep-purple': 'rgba(103, 58, 183, 0.24)',
};

export default Vue.extend({
  name: 'ItemAnalysisTab',
  props: {
    analyzeResult: { type: Object as PropType<AnalyzeResultV2>, required: true },
    itemMasterMap: { type: Map as PropType<Map<number, ItemMaster>>, required: true },
    itemStock: { type: Array as PropType<ItemStock[]>, required: true },
    needTrans: { type: Boolean, default: false },
    isNotJapanese: { type: Boolean, default: false },
  },
  data: () => ({
    keyword: '',
    practicalFilter: 'all' as PracticalFilter,
    selectedTypeIds: [] as number[],
    selectedRemodel: -1,
    sortBy: ['ownRate'] as string[],
    sortDesc: [true] as boolean[],
    page: 1,
    itemsPerPage: 25,
  }),
  watch: {
    practicalFilter(val: PracticalFilter) {
      this.page = 1;
      if (this.selectedRemodel === -1 && val === 'ownedNotMax') {
        this.sortBy = ['topMaxStarRate'];
        this.sortDesc = [true];
      }
    },
    selectedRemodel(val: number) {
      this.page = 1;
      this.sortBy = [val === -1 ? 'ownRate' : 'remodelTotalCount'];
      this.sortDesc = [true];
    },
    keyword() {
      this.page = 1;
    },
    selectedTypeIds() {
      this.page = 1;
    },
  },
  computed: {
    itemTypes(): { id: number; types: number[] }[] {
      return Const.ITEM_TYPES_ALT.map((d) => ({ id: d.id, types: d.types }));
    },
    hasMyItems(): boolean {
      return hasAnyOwnedItem(this.itemStock);
    },
    hasActiveFilters(): boolean {
      return !!(this.keyword || this.selectedTypeIds.length || this.practicalFilter !== 'all' || this.selectedRemodel !== -1);
    },
    selectedApiTypeSet(): Set<number> | null {
      if (!this.selectedTypeIds.length) return null;
      const set = new Set<number>();
      for (let i = 0; i < this.selectedTypeIds.length; i += 1) {
        const found = this.itemTypes.find((t) => t.id === this.selectedTypeIds[i]);
        if (found) {
          for (let j = 0; j < found.types.length; j += 1) {
            set.add(found.types[j]);
          }
        }
      }
      return set;
    },
    myItemMap(): Map<number, MyItemSummary> {
      const map = new Map<number, MyItemSummary>();
      for (let i = 0; i < this.itemStock.length; i += 1) {
        const st = this.itemStock[i];
        let total = 0;
        let maxStar = 0;
        for (let r = 0; r <= 10; r += 1) {
          const cnt = st.num[r] || 0;
          if (cnt > 0) {
            total += cnt;
            maxStar = r;
          }
        }
        map.set(st.id, {
          total,
          maxStar,
          maxStarCount: st.num[10] || 0,
          num: st.num,
        });
      }
      return map;
    },
    practicalFilterOptions(): { value: PracticalFilter; label: string }[] {
      const opts: { value: PracticalFilter; label: string }[] = [
        { value: 'all', label: `${this.$t('Database.絞込_すべて')}` },
        { value: 'remodelable', label: `${this.$t('Database.絞込_改修実績あり')}` },
      ];
      if (this.hasMyItems) {
        opts.push(
          { value: 'owned', label: `${this.$t('Database.絞込_所持済み')}` },
          { value: 'unowned', label: `${this.$t('Database.絞込_未所持のみ')}` },
          { value: 'ownedNotMax', label: `${this.$t('Database.絞込_所持済未★10')}` },
          { value: 'ownedHasMax', label: `${this.$t('Database.絞込_★10所持済')}` },
        );
      }
      return opts;
    },
    remodelOptions(): { value: number; label: string }[] {
      const opts = [{ value: -1, label: `${this.$t('Database.全体分析')}` }];
      for (let r = 0; r <= 10; r += 1) {
        opts.push({ value: r, label: `★+${r}` });
      }
      return opts;
    },
    tableHeaders(): DataTableHeader[] {
      const base: DataTableHeader[] = [{ text: `${this.$t('Common.装備名')}`, value: 'name', align: 'start' }];
      if (this.selectedRemodel >= 0) {
        const cols: DataTableHeader[] = [
          ...base,
          { text: `${this.$t('Database.総在庫数')}`, value: 'remodelTotalCount', align: 'end' },
          { text: `${this.$t('Database.平均所持数')}`, value: 'remodelAvgCount', align: 'end' },
          { text: `${this.$t('Database.最多所持数')}`, value: 'remodelMaxCount', align: 'end' },
        ];
        if (this.hasMyItems) cols.push({ text: `${this.$t('Database.あなたの所持')}`, value: 'myRemodelCount', align: 'end' });
        return cols;
      }

      const nullableSort = (a: number | null, b: number | null): number => (a ?? -1) - (b ?? -1);
      const cols: DataTableHeader[] = [
        ...base,
        { text: `${this.$t('Database.所持率')}`, value: 'ownRate', align: 'end' },
        { text: `${this.$t('Database.複数持ち率')}`, value: 'multiRate', align: 'end' },
        { text: `${this.$t('Database.実所持者平均')}`, value: 'ownerAvg', align: 'end' },
        { text: `${this.$t('Database.平均改修値')}`, value: 'avgRemodel', align: 'end', sort: nullableSort },
        { text: `${this.$t('Database.★6以上所持率')}`, value: 'lv6PlusRate', align: 'end', sort: nullableSort },
        { text: `${this.$t('Database.★10所持率')}`, value: 'maxStarRate', align: 'end', sort: nullableSort },
        { text: `${this.$t('Database.上位20%★10所持率')}`, value: 'topMaxStarRate', align: 'end', sort: nullableSort },
      ];
      if (this.hasMyItems) cols.push({ text: `${this.$t('Database.あなたの所持')}`, value: 'myTotal', align: 'end', sortable: false });
      return cols;
    },
    totalCount(): number {
      return this.analyzeResult.items.length;
    },
    filteredRows(): ItemTableRow[] {
      const base = Math.max(1, this.analyzeResult.meta.itemCount);
      const kw = (this.keyword || '').trim().toLowerCase();
      const rows: ItemTableRow[] = [];

      for (let i = 0; i < this.analyzeResult.items.length; i += 1) {
        const stat = this.analyzeResult.items[i];
        const master = this.itemMasterMap.get(stat.i);
        if (!master || master.isEnemyItem) continue;
        if (this.selectedApiTypeSet && !this.selectedApiTypeSet.has(master.apiTypeId)) continue;

        const name = this.needTrans ? `${this.$t(`${master.name}`)}` : master.name;
        if (kw && !name.toLowerCase().includes(kw) && !master.name.toLowerCase().includes(kw)) continue;

        const hasRemodelData = !!(stat.rm || stat.ar !== undefined);
        const mySummary = this.myItemMap.get(master.id) || null;
        const ownedTotal = mySummary?.total ?? 0;

        if (this.practicalFilter === 'remodelable' && !hasRemodelData && !master.canRemodel) continue;
        if (this.practicalFilter === 'owned' && ownedTotal <= 0) continue;
        if (this.practicalFilter === 'unowned' && ownedTotal > 0) continue;
        if (this.practicalFilter === 'ownedNotMax') {
          if (ownedTotal <= 0 || (!hasRemodelData && !master.canRemodel) || (mySummary?.maxStarCount ?? 0) > 0) {
            continue;
          }
        }
        if (this.practicalFilter === 'ownedHasMax' && (mySummary?.maxStarCount ?? 0) <= 0) continue;

        const r = this.selectedRemodel;
        let remodelTotalCount = stat.tc;
        let remodelMaxCount = stat.mx;
        if (r >= 0) {
          if (stat.rm) {
            remodelTotalCount = stat.rm[r] || 0;
          } else {
            remodelTotalCount = r === 0 ? stat.tc : 0;
          }
          if (stat.ms) {
            remodelMaxCount = stat.ms[r] || 0;
          } else {
            remodelMaxCount = r === 0 ? stat.mx : 0;
          }
        }
        if (r >= 0 && remodelTotalCount <= 0) continue;
        const myRemodelCount = r >= 0 && mySummary ? (mySummary.num[r] || 0) : 0;

        const multiOwners = stat.cd[1] + stat.cd[2] + stat.cd[3];
        const cohort = this.analyzeResult.topCohort?.items?.[String(stat.i)];
        const hasTopCohort = (this.analyzeResult.topCohort?.itemCount ?? 0) > 0 && cohort !== undefined;

        rows.push({
          master,
          name,
          stat,
          ownRate: (100 * stat.oc) / base,
          multiRate: (100 * multiOwners) / base,
          ownerAvg: stat.tc / Math.max(1, stat.oc),
          hasRemodelData,
          avgRemodel: stat.ar !== undefined ? stat.ar : null,
          lv6PlusRate: stat.ro !== undefined ? (100 * stat.ro[1]) / base : null,
          maxStarRate: stat.ro !== undefined ? (100 * stat.ro[2]) / base : null,
          topMaxStarRate: hasTopCohort && hasRemodelData ? cohort[1] : null,
          remodelTotalCount,
          remodelAvgCount: remodelTotalCount / base,
          remodelMaxCount,
          mySummary,
          myRemodelCount,
        });
      }
      return rows;
    },
  },
  methods: {
    heatStyle(rate: number, colorKey: string): Record<string, string> {
      const pct = Math.max(0, Math.min(100, Math.round(rate)));
      const rgba = HEAT_RGBA[colorKey] || HEAT_RGBA.green;
      return {
        background: `linear-gradient(to left, ${rgba} 0%, ${rgba} ${pct}%, transparent ${pct}%)`,
      };
    },
    toggleItemType(id: number) {
      const pos = this.selectedTypeIds.indexOf(id);
      if (pos >= 0) {
        this.selectedTypeIds.splice(pos, 1);
      } else {
        this.selectedTypeIds.push(id);
      }
    },
    resetFilters() {
      this.keyword = '';
      this.practicalFilter = 'all';
      this.selectedTypeIds = [];
      this.selectedRemodel = -1;
    },
    openDetail(id: number) {
      this.$emit('open-detail', { mode: 'item', id });
    },
    clickedItemRow(data: ItemMaster, event: MouseEvent) {
      if (event && event.ctrlKey && data && !data.isEnemyItem) {
        window.open(ItemMaster.getWikiURL(data));
        return;
      }
      this.openDetail(data.id);
    },
  },
});
</script>
