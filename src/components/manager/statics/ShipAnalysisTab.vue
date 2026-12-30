<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SortingState } from '@tanstack/vue-table';
import IconAirplane from '~icons/mdi/airplane';
import IconChartScatterPlot from '~icons/mdi/chart-scatter-plot';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import IconSwapHorizontal from '~icons/mdi/swap-horizontal';
import IconTable from '~icons/mdi/table';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type {
  AnalyzeOrigShipV2,
  AnalyzeResultV2,
  AnalyzeShipV2,
} from '@/classes/saveData/userStockShare';
import {
  appendDistinctFormSuffix,
  buildConvertDisplayRows,
  type ConvertDisplayRow,
} from '@/classes/fleet/fleetStaticsHelper';
import { StaticsScatterChart, type ScatterShipPoint } from '@/components/charts';
import {
  UiButton,
  UiCard,
  UiDataTable,
  UiInput,
  UiSelect,
  type SelectOption,
  type UiDataTableColumn,
} from '@/components/ui';
import { buildHeatCellStyle, createNameComparator, sortRowsByHiddenKey, type HeatColorKey } from '@/lib/staticsUiHelper';
import { assetUrl } from '@/lib/utils';
import SlotExpansionView, { type MyExpansionFilter } from './SlotExpansionView.vue';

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

interface MyShipSummary {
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
  mySummary: MyShipSummary | null;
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
  myIdSummary: MyShipSummary | null;
}

type ShipAnalysisRow = OrigTableRow | IdTableRow;

interface Props {
  analyzeResult: AnalyzeResultV2;
  shipMasterMap: Map<number, ShipMaster>;
  origGroups: Map<number, ShipMaster[]>;
  shipStock: readonly ShipStock[];
  needTrans?: boolean;
  isNotJapanese?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  needTrans: false,
  isNotJapanese: false,
});

const emit = defineEmits<{
  'open-detail': [payload: { mode: 'orig' | 'ship' | 'item'; id: number; level?: number }];
}>();

const { t, locale } = useI18n();

const subView = ref<SubView>('table');
const unitMode = ref<UnitMode>('orig');
const tablePreset = ref<TablePreset>('summary');
const keyword = ref('');
const selectedTypeIndices = ref<number[]>([]);
const myFilter = ref<MyFilter>('all');
const myExpansionFilter = ref<MyExpansionFilter>('all');
const includeInitial = ref(true);
const includeIntermediate = ref(true);
const includeFinal = ref(true);
const sorting = ref<SortingState>([{ id: 'ownRate', desc: true }]);
const scatterXKey = ref<ScatterAxisKey>('ownRate');
const scatterYKey = ref<ScatterAxisKey>('exRateOwner');
const scatterHighlight = ref<ScatterHighlight>('none');

const shipTypes = computed(() => Const.SHIP_TYPES_ALT2.map((d) => ({ text: d.text, types: d.types })));
const hasMyShips = computed(() => props.shipStock.length > 0);
const hasHpAswOwnerRate = computed(() => props.analyzeResult.origShips.some((s) => s.hpoc !== undefined));

const hasActiveFilters = computed(() => {
  if (subView.value === 'slotExpansion') {
    return Boolean(
      keyword.value || selectedTypeIndices.value.length || (hasMyShips.value && myExpansionFilter.value !== 'all'),
    );
  }
  return Boolean(keyword.value || selectedTypeIndices.value.length || myFilter.value !== 'all');
});

const selectedTypeSet = computed<Set<number> | null>(() => {
  if (!selectedTypeIndices.value.length) return null;
  const set = new Set<number>();
  for (let i = 0; i < selectedTypeIndices.value.length; i += 1) {
    const typeDef = shipTypes.value[selectedTypeIndices.value[i]];
    if (typeDef) {
      for (let j = 0; j < typeDef.types.length; j += 1) set.add(typeDef.types[j]);
    }
  }
  return set;
});

const shipTypeGroupIdxMap = computed(() => {
  const map = new Map<number, number>();
  for (let i = 0; i < Const.SHIP_TYPES_ALT2.length; i += 1) {
    const { types } = Const.SHIP_TYPES_ALT2[i];
    for (let j = 0; j < types.length; j += 1) map.set(types[j], i);
  }
  return map;
});

const myOwnedIdSet = computed(() => new Set(props.shipStock.map((s) => s.id)));

function addToSummaryMap(map: Map<number, MyShipSummary>, key: number, stock: ShipStock): void {
  const isMarried = stock.level > 99;
  const hasLuck = (!isMarried && stock.improvement.luck > 0) || (isMarried && stock.improvement.luck >= 7);
  const cur = map.get(key);
  if (!cur) {
    map.set(key, {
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

const myOrigSummaryMap = computed(() => {
  const map = new Map<number, MyShipSummary>();
  for (let i = 0; i < props.shipStock.length; i += 1) {
    const stock = props.shipStock[i];
    const master = props.shipMasterMap.get(stock.id);
    if (!master) continue;
    addToSummaryMap(map, master.originalId || master.id, stock);
  }
  return map;
});

const myIdSummaryMap = computed(() => {
  const map = new Map<number, MyShipSummary>();
  for (let i = 0; i < props.shipStock.length; i += 1) {
    addToSummaryMap(map, props.shipStock[i].id, props.shipStock[i]);
  }
  return map;
});

const myFilterOptions = computed<SelectOption[]>(() => [
  { value: 'all', label: String(t('Database.絞込_すべて')) },
  { value: 'owned', label: String(t('Database.絞込_着任済み')) },
  { value: 'unowned', label: String(t('Database.絞込_未着任のみ')) },
  { value: 'ownedNoEx', label: String(t('Database.絞込_着任済未増設')) },
  { value: 'ownedNoLuck', label: String(t('Database.絞込_着任済未運改修')) },
  { value: 'ownedSingle', label: String(t('Database.絞込_単艦所持のみ')) },
]);

function getShipName(ship: ShipMaster, withFormSuffix = false): string {
  let name = ship.name || '';
  if (props.needTrans) {
    const array = ShipMaster.getSuffix(ship);
    name = array.map((v) => (v ? String(t(v)) : '')).join('');
  }
  return withFormSuffix ? appendDistinctFormSuffix(ship.id, name, !props.isNotJapanese) : name;
}

function getOrigDisplayMaster(origId: number): ShipMaster | undefined {
  return props.shipMasterMap.get(origId) || props.origGroups.get(origId)?.[0];
}

function matchesMyFilter(summary: MyShipSummary | null): boolean {
  if (!hasMyShips.value || myFilter.value === 'all') return true;
  if (myFilter.value === 'owned') return Boolean(summary);
  if (myFilter.value === 'unowned') return !summary;
  if (myFilter.value === 'ownedNoEx') return Boolean(summary && !summary.hasEx);
  if (myFilter.value === 'ownedNoLuck') return Boolean(summary && !summary.hasLuck);
  if (myFilter.value === 'ownedSingle') return Boolean(summary && summary.count === 1);
  return true;
}

function matchesOrigCommonFilter(origId: number, name: string, master: ShipMaster): boolean {
  if (selectedTypeSet.value) {
    const group = props.origGroups.get(origId);
    if (!group || !group.some((m) => selectedTypeSet.value!.has(m.type))) return false;
  }
  const kw = keyword.value.trim().toLowerCase();
  if (kw) {
    const group = props.origGroups.get(origId) || [master];
    const hit = name.toLowerCase().includes(kw) || group.some((m) => m.name.toLowerCase().includes(kw) || m.yomi.includes(kw));
    if (!hit) return false;
  }
  return matchesMyFilter(myOrigSummaryMap.value.get(origId) || null);
}

const origTableRows = computed<OrigTableRow[]>(() => {
  const base = Math.max(1, props.analyzeResult.meta.shipCount);
  const rows: OrigTableRow[] = [];
  for (let i = 0; i < props.analyzeResult.origShips.length; i += 1) {
    const stat = props.analyzeResult.origShips[i];
    const master = getOrigDisplayMaster(stat.o);
    if (!master) continue;
    const name = getShipName(master);
    if (!matchesOrigCommonFilter(stat.o, name, master)) continue;
    const owners = Math.max(1, stat.oc);
    const multiOwners = stat.cd[1] + stat.cd[2] + stat.cd[3];
    const luckOwners = stat.luoc !== undefined ? stat.luoc : Math.min(owners, stat.luc);
    const cohort = props.analyzeResult.topCohort?.origShips?.[String(stat.o)];
    const mySummary = myOrigSummaryMap.value.get(stat.o) || null;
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
});

const idTableRows = computed<IdTableRow[]>(() => {
  const base = Math.max(1, props.analyzeResult.meta.shipCount);
  const kw = keyword.value.trim().toLowerCase();
  const rows: IdTableRow[] = [];
  for (let i = 0; i < props.analyzeResult.ships.length; i += 1) {
    const stat = props.analyzeResult.ships[i];
    const master = props.shipMasterMap.get(stat.i);
    if (!master) continue;
    if (selectedTypeSet.value && !selectedTypeSet.value.has(master.type)) continue;
    const isInitial = master.version === 0 && !master.isFinal;
    const isIntermediate = master.version > 0 && !master.isFinal;
    if (
      (!includeInitial.value && isInitial)
      || (!includeIntermediate.value && isIntermediate)
      || (!includeFinal.value && master.isFinal)
    ) {
      continue;
    }
    const name = getShipName(master, true);
    if (kw && !name.toLowerCase().includes(kw) && !master.yomi.includes(kw)) continue;
    const myIdSummary = myIdSummaryMap.value.get(stat.i) || null;
    if (!matchesMyFilter(myIdSummary)) continue;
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
});

const currentTableRows = computed<ShipAnalysisRow[]>(() =>
  unitMode.value === 'orig' ? origTableRows.value : idTableRows.value,
);

const resetPageKey = computed(
  () => `${unitMode.value}|${tablePreset.value}|${keyword.value}|${myFilter.value}|${selectedTypeIndices.value.join(',')}|${includeInitial.value}|${includeIntermediate.value}|${includeFinal.value}`,
);

function heatCol<T extends ShipAnalysisRow>(
  id: string,
  headerKey: string,
  getter: (r: T) => number,
  colorKey: HeatColorKey,
): UiDataTableColumn<ShipAnalysisRow> {
  return {
    id,
    accessorFn: (row) => getter(row as T),
    header: () => String(t(`Database.${headerKey}`)),
    cell: ({ row }) => h('span', { class: 'text-[11px] tabular-nums' }, `${getter(row.original as T).toFixed(1)}%`),
    meta: {
      align: 'right',
      numeric: true,
      cellClass: 'min-w-[76px] whitespace-nowrap',
      getCellStyle: (row) => buildHeatCellStyle(getter(row as T), colorKey),
    },
  };
}

function numCol<T extends ShipAnalysisRow>(
  id: string,
  headerKey: string,
  getter: (r: T) => number,
  format: (v: number) => string = (v) => v.toLocaleString(),
  cellClass = 'whitespace-nowrap text-[11px]',
): UiDataTableColumn<ShipAnalysisRow> {
  return {
    id,
    accessorFn: (row) => getter(row as T),
    header: () => String(t(`Database.${headerKey}`)),
    cell: ({ row }) => h('span', { class: 'text-[11px] tabular-nums' }, format(getter(row.original as T))),
    meta: { align: 'right', numeric: true, cellClass },
  };
}

function getRowSummary(row: ShipAnalysisRow): MyShipSummary | null {
  return 'mySummary' in row ? row.mySummary : row.myIdSummary;
}

function renderYouSummary(summary: MyShipSummary | null, emptyText: string) {
  return h(
    'div',
    { class: 'inline-flex w-[92px] items-center justify-end gap-1 overflow-hidden whitespace-nowrap align-middle text-[11px] tabular-nums' },
    summary
      ? [
          h('span', { class: 'font-medium text-text-primary' }, `Lv.${summary.maxLevel}`),
          h('span', { class: 'text-text-secondary' }, `x${summary.count}`),
          summary.hasEx
            ? h('img', {
                src: assetUrl('img/util/slot_ex.png'),
                alt: '',
                title: String(t('Database.補強増設')),
                class: 'h-4 w-4 shrink-0 object-contain',
              })
            : h('span', { class: 'h-4 w-4 shrink-0' }),
        ]
      : [h('span', { class: 'text-text-muted/55' }, emptyText)],
  );
}

function renderYouInvest(summary: MyShipSummary | null) {
  if (!summary) {
    return h('div', { class: 'inline-flex w-[176px] items-center justify-end text-[11px] text-text-muted/55' }, String(t('Database.未着任')));
  }
  const nodes = [
    summary.hasEx
      ? h('img', {
          src: assetUrl('img/util/slot_ex.png'),
          alt: '',
          title: String(t('Database.補強増設')),
          class: 'h-4 w-4 shrink-0 object-contain',
        })
      : h('span', { class: 'h-4 w-4 shrink-0' }),
  ];
  if (summary.luckSum > 0) nodes.push(h('span', { class: 'text-amber-400' }, `${t('Common.運')}+${summary.luckSum}`));
  if (summary.hpSum > 0) nodes.push(h('span', { class: 'text-emerald-400' }, `${t('Common.耐久')}+${summary.hpSum}`));
  if (summary.aswSum > 0) nodes.push(h('span', { class: 'text-cyan-400' }, `${t('Common.対潜')}+${summary.aswSum}`));
  return h('div', { class: 'inline-flex w-[176px] items-center justify-end gap-1 overflow-hidden whitespace-nowrap align-middle text-[11px] tabular-nums' }, nodes);
}

function renderYouExp(summary: MyShipSummary | null, expSum: number) {
  return h(
    'div',
    { class: 'inline-flex w-[88px] items-center justify-end whitespace-nowrap text-[11px] tabular-nums' },
    summary
      ? [h('span', { class: 'font-medium text-text-primary' }, expSum.toLocaleString())]
      : [h('span', { class: 'text-text-muted/55' }, '-')],
  );
}

const compareNames = computed(() => createNameComparator(locale.value));

const columns = computed<UiDataTableColumn<ShipAnalysisRow>[]>(() => {
  const nameCol: UiDataTableColumn<ShipAnalysisRow> = {
    id: 'name',
    accessorKey: 'name',
    sortFn: (a, b) => compareNames.value(a.original.name, b.original.name),
    header: () => String(t('Common.艦娘名')),
    cell: ({ row }) => {
      const item = row.original;
      return h('div', { class: 'flex min-w-[190px] items-center' }, [
        h('img', {
          src: assetUrl(`img/ship/banner/${item.master.id}.png`),
          alt: '',
          draggable: false,
          loading: 'lazy',
          class: 'mr-2 h-7 w-28 shrink-0 object-cover',
        }),
        h('span', { class: 'max-w-[150px] truncate text-[11px] font-medium text-text-primary' }, item.name),
      ]);
    },
    meta: { align: 'left', cellClass: 'py-1 pr-1' },
  };

  if (unitMode.value === 'id') {
    if (tablePreset.value === 'invest') {
      const cols: UiDataTableColumn<ShipAnalysisRow>[] = [
        nameCol,
        heatCol<IdTableRow>('exRateTotal', '補強増設開放率', (r) => r.exRateTotal, 'indigo'),
        numCol<IdTableRow>('stat.lu', '総運改修値', (r) => r.stat.lu),
        numCol<IdTableRow>('stat.hp', '総耐久改修値', (r) => r.stat.hp),
        numCol<IdTableRow>('stat.as', '総対潜改修値', (r) => r.stat.as),
        numCol<IdTableRow>('stat.sc', 'リボン短', (r) => r.stat.sc),
        numCol<IdTableRow>('stat.wt', 'たすき短', (r) => r.stat.wt),
      ];
      if (hasMyShips.value) {
        cols.push({
          id: 'myIdInvest',
          enableSorting: false,
          header: () => String(t('Database.あなたの状況')),
          cell: ({ row }) => renderYouInvest(getRowSummary(row.original)),
          meta: { align: 'right' },
        });
      }
      return cols;
    }
    if (tablePreset.value === 'exp') {
      const cols: UiDataTableColumn<ShipAnalysisRow>[] = [
        nameCol,
        heatCol<IdTableRow>('marryRate', 'ケッコン率', (r) => r.marryRate, 'pink'),
        numCol<IdTableRow>('avgLevel', 'Lv平均', (r) => r.avgLevel, (v) => v.toFixed(1)),
        numCol<IdTableRow>('medLevel', 'Lv中央値', (r) => r.medLevel, (v) => `Lv.${v}`, 'whitespace-nowrap text-[11px] font-medium'),
        numCol<IdTableRow>('maxExp1', '最多EXP', (r) => r.maxExp1),
        numCol<IdTableRow>('stat.mx', '最多在籍数', (r) => r.stat.mx),
      ];
      if (hasMyShips.value) {
        cols.push({
          id: 'myExpSum',
          accessorKey: 'myExpSum',
          header: () => String(t('Database.あなたの合算EXP')),
          cell: ({ row }) => renderYouExp(getRowSummary(row.original), row.original.myExpSum),
          meta: { align: 'right', numeric: true },
        });
      }
      return cols;
    }
    const cols: UiDataTableColumn<ShipAnalysisRow>[] = [
      nameCol,
      heatCol<IdTableRow>('ownRate', '在籍率', (r) => r.ownRate, 'blue'),
      numCol<IdTableRow>('totalCount', '総在籍数', (r) => r.totalCount),
      heatCol<IdTableRow>('marryRate', 'ケッコン率', (r) => r.marryRate, 'pink'),
      numCol<IdTableRow>('avgLevel', 'Lv平均', (r) => r.avgLevel, (v) => v.toFixed(1)),
      numCol<IdTableRow>('medLevel', 'Lv中央値', (r) => r.medLevel, (v) => `Lv.${v}`, 'whitespace-nowrap text-[11px] font-medium'),
      heatCol<IdTableRow>('exRateTotal', '補強増設開放率', (r) => r.exRateTotal, 'indigo'),
      numCol<IdTableRow>('maxExp1', '最多EXP', (r) => r.maxExp1),
    ];
    if (hasMyShips.value) {
      cols.push({
        id: 'myIdCount',
        enableSorting: false,
        header: () => String(t('Database.あなたの状況')),
        cell: ({ row }) => renderYouSummary(getRowSummary(row.original), '-'),
        meta: { align: 'right' },
      });
    }
    return cols;
  }

  if (tablePreset.value === 'invest') {
    const cols: UiDataTableColumn<ShipAnalysisRow>[] = [
      nameCol,
      heatCol<OrigTableRow>('exRateOwner', '増設開放率_所持者', (r) => r.exRateOwner, 'indigo'),
      heatCol<OrigTableRow>('luckRateOwner', '実質運改修率_所持者', (r) => r.luckRateOwner, 'amber'),
      hasHpAswOwnerRate.value
        ? heatCol<OrigTableRow>('hpRateOwner', '耐久改修率_所持者', (r) => r.hpRateOwner, 'green')
        : numCol<OrigTableRow>('stat.hp', '総耐久改修値', (r) => r.stat.hp),
      hasHpAswOwnerRate.value
        ? heatCol<OrigTableRow>('aswRateOwner', '対潜改修率_所持者', (r) => r.aswRateOwner, 'cyan')
        : numCol<OrigTableRow>('stat.as', '総対潜改修値', (r) => r.stat.as),
      numCol<OrigTableRow>('stat.sc', 'リボン短', (r) => r.stat.sc),
      numCol<OrigTableRow>('stat.wt', 'たすき短', (r) => r.stat.wt),
    ];
    if (hasMyShips.value) {
      cols.push({
        id: 'myExFlag',
        enableSorting: false,
        header: () => String(t('Database.あなたの状況')),
        cell: ({ row }) => renderYouInvest(getRowSummary(row.original)),
        meta: { align: 'right' },
      });
    }
    return cols;
  }

  if (tablePreset.value === 'exp') {
    const cols: UiDataTableColumn<ShipAnalysisRow>[] = [
      nameCol,
      heatCol<OrigTableRow>('marryRate', 'ケッコン率', (r) => r.marryRate, 'pink'),
      numCol<OrigTableRow>('avgLevel', 'メイン艦Lv平均', (r) => r.avgLevel, (v) => v.toFixed(1)),
      numCol<OrigTableRow>('medLevel', 'メイン艦Lv中央値', (r) => r.medLevel, (v) => `Lv.${v}`, 'whitespace-nowrap text-[11px] font-medium'),
      heatCol<OrigTableRow>('topExRate', '上位20%増設率', (r) => r.topExRate, 'deep-purple'),
      numCol<OrigTableRow>('maxExp1', '単体最多EXP', (r) => r.maxExp1),
      numCol<OrigTableRow>('maxExpTotal', '合算最多EXP', (r) => r.maxExpTotal),
      numCol<OrigTableRow>('maxCount', '最多在籍数', (r) => r.maxCount),
    ];
    if (hasMyShips.value) {
      cols.push({
        id: 'myExpSum',
        accessorKey: 'myExpSum',
        header: () => String(t('Database.あなたの合算EXP')),
        cell: ({ row }) => renderYouExp(getRowSummary(row.original), row.original.myExpSum),
        meta: { align: 'right', numeric: true },
      });
    }
    return cols;
  }

  const cols: UiDataTableColumn<ShipAnalysisRow>[] = [
    nameCol,
    heatCol<OrigTableRow>('ownRate', '在籍率', (r) => r.ownRate, 'blue'),
    heatCol<OrigTableRow>('multiRate', '複数持ち率', (r) => r.multiRate, 'teal'),
    numCol<OrigTableRow>('medLevel', 'メイン艦Lv中央値', (r) => r.medLevel, (v) => `Lv.${v}`, 'whitespace-nowrap text-[11px] font-medium'),
    heatCol<OrigTableRow>('exRateOwner', '増設開放率_所持者', (r) => r.exRateOwner, 'indigo'),
    heatCol<OrigTableRow>('luckRateOwner', '実質運改修率_所持者', (r) => r.luckRateOwner, 'amber'),
  ];
  if (hasMyShips.value) {
    cols.push({
      id: 'myLevel',
      enableSorting: false,
      header: () => String(t('Database.あなたの状況')),
      cell: ({ row }) => renderYouSummary(getRowSummary(row.original), String(t('Database.未着任'))),
      meta: { align: 'right' },
    });
  }
  return cols;
});

function ensureSortColumn(): void {
  const validIds = new Set(columns.value.map((c) => c.id).filter(Boolean));
  if (sorting.value.length && sorting.value.every((s) => validIds.has(s.id))) return;
  if (tablePreset.value === 'invest') sorting.value = [{ id: 'stat.sc', desc: true }];
  else if (tablePreset.value === 'exp') sorting.value = [{ id: 'maxExp1', desc: true }];
  else sorting.value = [{ id: 'ownRate', desc: true }];
}

// 絞り込み時の自動ソートは非表示の列を指すことがあるため、その場合は事前に並べ替える
const hiddenSort = computed(() => {
  const sort = sorting.value[0];
  return sort && !columns.value.some((c) => c.id === sort.id) ? sort : null;
});
const sortedTableRows = computed<ShipAnalysisRow[]>(() => {
  const sort = hiddenSort.value;
  return sort ? sortRowsByHiddenKey(currentTableRows.value, sort.id, sort.desc) : currentTableRows.value;
});
const tableSorting = computed<SortingState>({
  get: () => (hiddenSort.value ? [] : sorting.value),
  set: (next) => {
    sorting.value = next;
  },
});

watch(myFilter, (val) => {
  if (unitMode.value === 'orig') {
    if (val === 'ownedNoEx') sorting.value = [{ id: 'exRateOwner', desc: true }];
    else if (val === 'ownedNoLuck') sorting.value = [{ id: 'luckRateOwner', desc: true }];
  } else if (val === 'ownedNoEx') {
    sorting.value = [{ id: 'exRateTotal', desc: true }];
  }
});

watch([unitMode, tablePreset], () => {
  ensureSortColumn();
});

const allConvertRows = computed<ConvertDisplayRow[]>(() =>
  buildConvertDisplayRows(props.analyzeResult, props.shipMasterMap),
);

const filteredConvertRows = computed(() =>
  allConvertRows.value.filter((row) => {
    const m = props.shipMasterMap.get(row.origId) || row.base;
    return matchesOrigCommonFilter(row.origId, getShipName(m), m);
  }),
);

const scatterAxisMetaList = computed<{ value: ScatterAxisKey; label: string; unit: string }[]>(() => {
  const opts: { value: ScatterAxisKey; label: string; unit: string }[] = [
    { value: 'ownRate', label: String(t('Database.在籍率')), unit: '%' },
    { value: 'marryRate', label: String(t('Database.ケッコン率')), unit: '%' },
    { value: 'medLevel', label: String(t('Database.メイン艦Lv中央値')), unit: '' },
    { value: 'exRateOwner', label: String(t('Database.増設開放率_所持者')), unit: '%' },
    { value: 'luckRateOwner', label: String(t('Database.実質運改修率_所持者')), unit: '%' },
    { value: 'multiRate', label: String(t('Database.複数持ち率')), unit: '%' },
  ];
  if (hasHpAswOwnerRate.value) {
    opts.push({ value: 'hpRateOwner', label: String(t('Database.耐久改修率_所持者')), unit: '%' });
    opts.push({ value: 'aswRateOwner', label: String(t('Database.対潜改修率_所持者')), unit: '%' });
  }
  return opts;
});

const scatterAxisOptions = computed<SelectOption[]>(() =>
  scatterAxisMetaList.value.map((o) => ({ value: o.value, label: o.label })),
);

const scatterHighlightOptions = computed<SelectOption[]>(() => [
  { value: 'none', label: String(t('Database.強調_なし')) },
  { value: 'noEx', label: String(t('Database.強調_未増設')) },
  { value: 'noLuck', label: String(t('Database.強調_未運改修')) },
  { value: 'unowned', label: String(t('Database.強調_未着任')) },
]);

const scatterXMeta = computed(
  () => scatterAxisMetaList.value.find((o) => o.value === scatterXKey.value) || scatterAxisMetaList.value[0],
);
const scatterYMeta = computed(
  () => scatterAxisMetaList.value.find((o) => o.value === scatterYKey.value) || scatterAxisMetaList.value[3],
);

function getScatterMetric(s: AnalyzeOrigShipV2, key: ScatterAxisKey, base: number): number {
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
}

const scatterPoints = computed<ScatterShipPoint[]>(() => {
  const base = Math.max(1, props.analyzeResult.meta.shipCount);
  const points: ScatterShipPoint[] = [];
  for (let i = 0; i < props.analyzeResult.origShips.length; i += 1) {
    const s = props.analyzeResult.origShips[i];
    if (s.oc < 10) continue;
    const m = getOrigDisplayMaster(s.o);
    if (!m) continue;
    const name = getShipName(m);
    if (!matchesOrigCommonFilter(s.o, name, m)) continue;
    let highlight = false;
    let muted = false;
    if (hasMyShips.value && scatterHighlight.value !== 'none') {
      const mine = myOrigSummaryMap.value.get(s.o);
      if (scatterHighlight.value === 'noEx') highlight = Boolean(mine && !mine.hasEx);
      else if (scatterHighlight.value === 'noLuck') highlight = Boolean(mine && !mine.hasLuck);
      else if (scatterHighlight.value === 'unowned') highlight = !mine;
      muted = !highlight;
    }
    points.push({
      x: getScatterMetric(s, scatterXKey.value, base),
      y: getScatterMetric(s, scatterYKey.value, base),
      origId: s.o,
      name,
      typeGroupIdx: shipTypeGroupIdxMap.value.get(m.type) ?? 8,
      highlight,
      muted,
    });
  }
  return points;
});

const filteredCount = computed(() => {
  if (subView.value === 'convert') return filteredConvertRows.value.length;
  if (subView.value === 'scatter') return scatterPoints.value.length;
  return currentTableRows.value.length;
});

const totalCount = computed(() => {
  if (subView.value === 'convert') return allConvertRows.value.length;
  if (subView.value === 'table' && unitMode.value === 'id') return props.analyzeResult.ships.length;
  return props.analyzeResult.origShips.length;
});

function toggleShipType(idx: number): void {
  const pos = selectedTypeIndices.value.indexOf(idx);
  if (pos >= 0) selectedTypeIndices.value.splice(pos, 1);
  else selectedTypeIndices.value.push(idx);
}

function resetFilters(): void {
  keyword.value = '';
  selectedTypeIndices.value = [];
  if (subView.value === 'slotExpansion') {
    myExpansionFilter.value = 'all';
    return;
  }
  myFilter.value = 'all';
  includeInitial.value = true;
  includeIntermediate.value = true;
  includeFinal.value = true;
}

function handleRowClick(item: ShipAnalysisRow): void {
  const summary = getRowSummary(item);
  emit('open-detail', {
    mode: unitMode.value === 'orig' ? 'orig' : 'ship',
    id: item.targetId,
    level: summary?.maxLevel ?? 0,
  });
}

const subViewOptions = [
  { value: 'table' as SubView, labelKey: '一覧テーブル', icon: IconTable },
  { value: 'convert' as SubView, labelKey: 'コンバート比較', icon: IconSwapHorizontal },
  { value: 'scatter' as SubView, labelKey: '散布図分析', icon: IconChartScatterPlot },
  { value: 'slotExpansion' as SubView, labelKey: '格納庫増設', icon: IconAirplane },
];
</script>

<template>
  <div>
    <!-- Subview switch + filter card -->
    <UiCard class="mb-3 p-3">
      <div class="mb-2 flex flex-wrap items-center gap-2">
        <div class="inline-flex flex-wrap rounded-md border border-border-subtle bg-elevated p-0.5">
          <button
            v-for="opt in subViewOptions"
            :key="opt.value"
            type="button"
            :class="[
              'inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors',
              subView === opt.value
                ? 'bg-accent text-accent-foreground'
                : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
            ]"
            @click="subView = opt.value"
          >
            <component :is="opt.icon" class="h-3.5 w-3.5" />
            <span>{{ t(`Database.${opt.labelKey}`) }}</span>
          </button>
        </div>

        <div v-if="subView === 'table'" class="inline-flex rounded-md border border-border-subtle bg-elevated p-0.5">
          <button
            v-for="u in ([{ v: 'orig', k: '艦娘単位統合' }, { v: 'id', k: '改装形態別' }] as const)"
            :key="u.v"
            type="button"
            :class="[
              'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
              unitMode === u.v ? 'bg-accent-soft text-accent' : 'text-text-secondary hover:bg-subtle',
            ]"
            @click="unitMode = u.v"
          >
            {{ t(`Database.${u.k}`) }}
          </button>
        </div>

        <div v-if="subView === 'table'" class="inline-flex rounded-md border border-border-subtle bg-elevated p-0.5">
          <button
            v-for="p in ([{ v: 'summary', k: '列_総合' }, { v: 'invest', k: '列_改修投資' }, { v: 'exp', k: '列_練度やり込み' }] as const)"
            :key="p.v"
            type="button"
            :class="[
              'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
              tablePreset === p.v ? 'bg-accent-soft text-accent' : 'text-text-secondary hover:bg-subtle',
            ]"
            @click="tablePreset = p.v"
          >
            {{ t(`Database.${p.k}`) }}
          </button>
        </div>

        <div class="ml-auto flex items-center gap-1.5 text-[11px] text-text-secondary tabular-nums">
          <span v-if="subView !== 'slotExpansion'">{{ filteredCount }} / {{ totalCount }}</span>
          <UiButton v-if="hasActiveFilters" variant="ghost" size="xs" class="text-accent" @click="resetFilters">
            {{ t('Database.フィルタ解除') }}
          </UiButton>
        </div>
      </div>

      <!-- Search / My filter / Remodel stage -->
      <div class="mb-2 flex flex-wrap items-end gap-2">
        <div class="relative min-w-[210px] max-w-[320px] flex-1">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            v-model="keyword"
            :placeholder="t('Database.艦娘検索プレースホルダ')"
            class="pr-7 pl-7"
          />
          <button
            v-if="keyword"
            type="button"
            class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
            aria-label="クリア"
            @click="keyword = ''"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>

        <div v-if="hasMyShips && subView !== 'slotExpansion'" class="w-[210px] max-w-full">
          <div class="mb-0.5 text-[10px] text-text-muted">{{ t('Database.自分の状況で絞込') }}</div>
          <UiSelect
            :model-value="myFilter"
            :options="myFilterOptions"
            :aria-label="t('Database.自分の状況で絞込')"
            @update:model-value="myFilter = $event as MyFilter"
          />
        </div>

        <div v-if="subView === 'table' && unitMode === 'id'" class="flex flex-wrap items-center gap-1 sm:ml-2">
          <button
            v-for="stage in [
              { label: t('Fleet.未改造'), active: includeInitial, toggle: () => (includeInitial = !includeInitial) },
              { label: t('Fleet.中間改造'), active: includeIntermediate, toggle: () => (includeIntermediate = !includeIntermediate) },
              { label: t('Fleet.最終改造'), active: includeFinal, toggle: () => (includeFinal = !includeFinal) },
            ]"
            :key="stage.label"
            type="button"
            :class="[
              'cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
              stage.active
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-border-subtle bg-transparent text-text-secondary hover:bg-subtle',
            ]"
            @click="stage.toggle()"
          >
            {{ stage.label }}
          </button>
        </div>
      </div>

      <!-- Ship type chips -->
      <div class="flex flex-wrap items-center gap-1">
        <button
          type="button"
          :class="[
            'cursor-pointer rounded border px-2.5 py-1 text-xs transition-colors',
            selectedTypeIndices.length === 0
              ? 'border-blue-500 bg-blue-500/20 font-medium text-text-primary'
              : 'border-border-subtle text-text-secondary hover:bg-subtle',
          ]"
          @click="selectedTypeIndices = []"
        >
          ALL
        </button>
        <button
          v-for="(st, idx) in shipTypes"
          :key="st.text"
          type="button"
          :class="[
            'cursor-pointer rounded border px-2.5 py-1 text-xs transition-colors',
            selectedTypeIndices.includes(idx)
              ? 'border-blue-500 bg-blue-500/20 font-medium text-text-primary'
              : 'border-border-subtle text-text-secondary hover:bg-subtle',
          ]"
          @click="toggleShipType(idx)"
        >
          {{ isNotJapanese ? t(`SType.${st.text}`) : st.text }}
        </button>
      </div>
    </UiCard>

    <!-- Subview 1: Table -->
    <!-- 他のサブビューから戻ってもページ位置と表示件数を保つ -->
    <UiDataTable
      v-show="subView === 'table'"
      v-model:sorting="tableSorting"
      :data="sortedTableRows"
      :columns="columns"
      :page-size="25"
      :page-size-options="[25, 50, 100, -1]"
      show-first-last-page
      :reset-page-key="resetPageKey"
      :row-class="() => 'cursor-pointer'"
      :get-row-id="(r) => `${unitMode}_${r.targetId}`"
      @row-click="handleRowClick"
    />

    <!-- Subview 2: Convert comparison -->
    <div v-if="subView === 'convert'">
      <div class="mb-2 text-[11px] text-text-secondary">{{ t('Database.コンバート提督ベース説明') }}</div>
      <div class="grid grid-cols-1 gap-2 min-[800px]:grid-cols-2 min-[1360px]:grid-cols-3">
        <UiCard
          v-for="row in filteredConvertRows"
          :key="`cv_${row.origId}`"
          class="cursor-pointer p-2 transition-colors hover:bg-subtle/60"
          @click="emit('open-detail', { mode: 'orig', id: row.origId })"
        >
          <div class="mb-1 flex items-center">
            <img
              :src="assetUrl(`img/ship/banner/${row.base.id}.png`)"
              alt=""
              draggable="false"
              loading="lazy"
              class="mr-2 h-[26px] w-[104px] shrink-0 object-cover"
            />
            <div class="truncate text-xs font-medium text-text-primary">
              {{ getShipName(shipMasterMap.get(row.origId) || row.base) }}
            </div>
          </div>
          <div class="mb-1 flex h-[18px] w-full overflow-hidden rounded bg-border-subtle/40">
            <div
              v-for="(seg, idx) in row.segments"
              :key="`cs_${idx}`"
              class="flex items-center justify-center overflow-hidden whitespace-nowrap text-[10px] text-white tabular-nums"
              :style="{ width: `${seg.rate}%`, backgroundColor: seg.color }"
              :title="`${seg.isMulti ? t('Database.複数形態所持') : (seg.ship ? getShipName(seg.ship, true) : seg.label)}: ${seg.rate}%`"
            >
              <span v-if="seg.rate >= 14">{{ seg.rate }}%</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
            <div v-for="(seg, idx) in row.segments" :key="`cl_${idx}`" class="flex items-center">
              <span class="mr-1 inline-block h-2 w-2 shrink-0 rounded-full" :style="{ backgroundColor: seg.color }"></span>
              <span class="max-w-[160px] truncate text-text-primary">
                {{ seg.isMulti ? t('Database.複数形態所持') : (seg.ship ? getShipName(seg.ship, true) : seg.label) }}
              </span>
              <span class="ml-1 font-medium text-text-primary">{{ seg.rate }}%</span>
              <span
                v-if="seg.ship && myOwnedIdSet.has(seg.ship.id)"
                class="ml-1 rounded-full bg-sky-600 px-1.5 py-px text-[10px] leading-tight text-white"
              >
                {{ t('Database.所持') }}
              </span>
            </div>
          </div>
        </UiCard>
      </div>
    </div>

    <!-- Subview 3: Scatter chart -->
    <UiCard v-else-if="subView === 'scatter'" class="p-3">
      <div class="mb-2 flex flex-wrap items-center gap-2">
        <div class="w-[210px] max-w-full">
          <div class="mb-0.5 text-[10px] text-text-muted">{{ t('Database.横軸') }}</div>
          <UiSelect
            :model-value="scatterXKey"
            :options="scatterAxisOptions"
            @update:model-value="scatterXKey = $event as ScatterAxisKey"
          />
        </div>
        <div class="w-[210px] max-w-full">
          <div class="mb-0.5 text-[10px] text-text-muted">{{ t('Database.縦軸') }}</div>
          <UiSelect
            :model-value="scatterYKey"
            :options="scatterAxisOptions"
            @update:model-value="scatterYKey = $event as ScatterAxisKey"
          />
        </div>
        <div v-if="hasMyShips" class="w-[210px] max-w-full">
          <div class="mb-0.5 text-[10px] text-text-muted">{{ t('Database.強調表示') }}</div>
          <UiSelect
            :model-value="scatterHighlight"
            :options="scatterHighlightOptions"
            @update:model-value="scatterHighlight = $event as ScatterHighlight"
          />
        </div>
        <span class="text-[11px] text-text-secondary sm:mt-3.5">{{ t('Database.散布図クリック案内') }}</span>
      </div>
      <StaticsScatterChart
        :points="scatterPoints"
        :x-label="scatterXMeta.label"
        :y-label="scatterYMeta.label"
        :x-unit="scatterXMeta.unit"
        :y-unit="scatterYMeta.unit"
        :height="420"
        @select-orig="emit('open-detail', { mode: 'orig', id: $event })"
      />
    </UiCard>

    <!-- Subview 4: Slot expansion -->
    <SlotExpansionView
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
      @open-detail="emit('open-detail', $event)"
    />
  </div>
</template>
