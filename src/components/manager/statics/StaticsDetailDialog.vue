<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconClose from '~icons/mdi/close';
import IconStar from '~icons/mdi/star';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';
import {
  appendDistinctFormSuffix,
  calcDeviation,
} from '@/classes/fleet/fleetStaticsHelper';
import {
  buildSlotExpansionPatternBreakdowns,
  buildSlotExpansionSlotBreakdowns,
  type SlotExpansionPatternBreakdown,
  type SlotExpansionSlotBreakdown,
} from '@/classes/fleet/slotExpansionStaticsHelper';
import type {
  AnalyzeItemV2,
  AnalyzeOrigShipV2,
  AnalyzeResultV2,
  AnalyzeShipV2,
  AnalyzeSlotExpansionShipV2,
} from '@/classes/saveData/userStockShare';
import { StaticsBarChart } from '@/components/charts';
import { UiButton, UiDialog, UiNumberInput } from '@/components/ui';
import { assetUrl } from '@/lib/utils';

const COUNT_DIST_COLORS = ['#1976D2', '#26A69A', '#FFA726', '#EC407A'] as const;
const LEVEL_BIN_RANGES: readonly [number, number][] = [
  [1, 49], [50, 69], [70, 79], [80, 89], [90, 98], [99, 99],
  [100, 119], [120, 139], [140, 159], [160, 174], [175, 184], [185, 999],
];

interface Props {
  open: boolean;
  mode: 'orig' | 'ship' | 'item';
  targetId: number;
  initialLevel?: number;
  analyzeResult: AnalyzeResultV2;
  shipMasterMap: Map<number, ShipMaster>;
  itemMasterMap: Map<number, ItemMaster>;
  origGroups: Map<number, ShipMaster[]>;
  shipStock: readonly ShipStock[];
  itemStock: readonly ItemStock[];
  needTrans?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  initialLevel: 0,
  needTrans: false,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  'select-target': [payload: { mode: 'orig' | 'ship' | 'item'; id: number; level?: number }];
}>();

const { t, locale } = useI18n();

const manualLevel = ref(99);
const maxLevel = Const.MAX_LEVEL;

const origStat = computed<AnalyzeOrigShipV2 | null>(() =>
  props.mode === 'orig'
    ? props.analyzeResult.origShips.find((v) => v.o === props.targetId) || null
    : null,
);

const shipStat = computed<AnalyzeShipV2 | null>(() =>
  props.mode === 'ship'
    ? props.analyzeResult.ships.find((v) => v.i === props.targetId) || null
    : null,
);

const slotExpansionShipStat = computed<AnalyzeSlotExpansionShipV2 | null>(() =>
  props.mode === 'ship' && props.analyzeResult.slotExpansion
    ? props.analyzeResult.slotExpansion.ships.find((v) => v.i === props.targetId) || null
    : null,
);

const itemStat = computed<AnalyzeItemV2 | null>(() =>
  props.mode === 'item'
    ? props.analyzeResult.items.find((v) => v.i === props.targetId) || null
    : null,
);

const shipMaster = computed<ShipMaster | null>(() =>
  props.mode !== 'item' ? props.shipMasterMap.get(props.targetId) || null : null,
);

const itemMaster = computed<ItemMaster | null>(() =>
  props.mode === 'item' ? props.itemMasterMap.get(props.targetId) || null : null,
);

const hasTarget = computed(() => Boolean(
  origStat.value || shipStat.value || slotExpansionShipStat.value || itemStat.value,
));

const myOrigStocks = computed<ShipStock[]>(() => {
  if (props.mode !== 'orig' || !props.shipStock.length) return [];
  return props.shipStock.filter((s) => {
    const m = props.shipMasterMap.get(s.id);
    return m && (m.originalId || m.id) === props.targetId;
  });
});

const myOrigMaxLevel = computed(() => {
  let maxLv = 0;
  for (let i = 0; i < myOrigStocks.value.length; i += 1) {
    if (myOrigStocks.value[i].level > maxLv) maxLv = myOrigStocks.value[i].level;
  }
  return maxLv;
});

const myOrigHighlightBin = computed(() => {
  if (myOrigMaxLevel.value <= 0) return -1;
  for (let i = 0; i < LEVEL_BIN_RANGES.length; i += 1) {
    const [min, max] = LEVEL_BIN_RANGES[i];
    if (myOrigMaxLevel.value >= min && myOrigMaxLevel.value <= max) return i;
  }
  return -1;
});

const myShipStocks = computed<ShipStock[]>(() => {
  if (props.mode !== 'ship' || !props.shipStock.length) return [];
  return props.shipStock.filter((s) => s.id === props.targetId);
});

const myItemStock = computed<ItemStock | null>(() => {
  if (props.mode !== 'item' || !props.itemStock.length) return null;
  return props.itemStock.find((it) => it.id === props.targetId) || null;
});

const myOwnedFlag = computed(() => {
  if (props.mode === 'orig') return myOrigStocks.value.length > 0;
  if (props.mode === 'ship') return myShipStocks.value.length > 0;
  if (myItemStock.value) {
    return myItemStock.value.num.some((n) => n > 0);
  }
  return false;
});

const myShipExpandedTotal = computed(() => {
  if (props.mode !== 'ship' || !shipMaster.value || !myShipStocks.value.length) return 0;
  let total = 0;
  for (let i = 0; i < myShipStocks.value.length; i += 1) {
    const diffs = Ship.getExpandedSlotDiffs(myShipStocks.value[i].slots, shipMaster.value);
    total += diffs.reduce((acc, d) => acc + d, 0);
  }
  return total;
});

const mySummaryText = computed(() => {
  if (props.mode === 'orig' && props.shipStock.length) {
    if (!myOrigStocks.value.length) {
      return `${t('Database.あなたのデータ')}: ${t('Database.未着任')}`;
    }
    const exCnt = myOrigStocks.value.filter((s) => s.releaseExpand).length;
    const expSum = myOrigStocks.value.reduce((acc, s) => acc + s.exp, 0);
    return `${t('Database.あなたのデータ')}: ${myOrigStocks.value.length} / Max Lv.${myOrigMaxLevel.value} / ${t('Database.補強増設')} ${exCnt} / EXP ${expSum.toLocaleString()}`;
  }
  if (props.mode === 'ship' && props.shipStock.length) {
    if (!myShipStocks.value.length) {
      return `${t('Database.あなたのデータ')}: ${t('Database.未着任')}`;
    }
    const maxLv = Math.max(...myShipStocks.value.map((s) => s.level));
    const baseText = `${t('Database.あなたのデータ')}: ${myShipStocks.value.length} / Max Lv.${maxLv}`;
    if (myShipExpandedTotal.value > 0) {
      return `${baseText} / ${t('Database.格納庫増設')} +${myShipExpandedTotal.value}`;
    }
    return baseText;
  }
  if (props.mode === 'item' && props.itemStock.length) {
    if (!myItemStock.value) return `${t('Database.あなたのデータ')}: 0`;
    let total = 0;
    let maxStar = 0;
    for (let r = 0; r <= 10; r += 1) {
      const cnt = myItemStock.value.num[r] || 0;
      if (cnt > 0) {
        total += cnt;
        maxStar = r;
      }
    }
    if (total === 0) return `${t('Database.あなたのデータ')}: 0`;
    return `${t('Database.あなたのデータ')}: ${total} (Max ★+${maxStar})`;
  }
  return '';
});

function buildCountDistSegments(cd: readonly number[], oc: number, labels: readonly string[]) {
  if (oc <= 0) return [];
  return cd
    .map((cnt, idx) => ({
      label: labels[idx] ?? '',
      count: cnt,
      rate: Math.round((1000 * cnt) / oc) / 10,
      color: COUNT_DIST_COLORS[idx] ?? COUNT_DIST_COLORS[0],
    }))
    .filter((s) => s.count > 0);
}

const origCountDistSegments = computed(() =>
  origStat.value ? buildCountDistSegments(origStat.value.cd, origStat.value.oc, ['1', '2', '3', '4+']) : [],
);

const itemCountDistSegments = computed(() =>
  itemStat.value ? buildCountDistSegments(itemStat.value.cd, itemStat.value.oc, ['1', '2', '3', '4+']) : [],
);

const origCohortComparison = computed(() => {
  const s = origStat.value;
  if (!s) return [];
  const cohort = props.analyzeResult.topCohort?.origShips?.[String(s.o)];
  if (!cohort) return [];
  const base = Math.max(1, props.analyzeResult.meta.shipCount);
  const owners = Math.max(1, s.oc);
  const luckOwners = s.luoc !== undefined ? s.luoc : Math.min(owners, s.luc);
  const multiOwners = s.cd[1] + s.cd[2] + s.cd[3];
  return [
    { label: '在籍率', allVal: `${((100 * s.oc) / base).toFixed(1)}%`, topVal: `${cohort[0].toFixed(1)}%` },
    { label: '複数持ち率', allVal: `${((100 * multiOwners) / base).toFixed(1)}%`, topVal: `${cohort[1].toFixed(1)}%` },
    { label: '増設開放率_所持者', allVal: `${((100 * s.roc) / owners).toFixed(1)}%`, topVal: `${cohort[2].toFixed(1)}%` },
    { label: '実質運改修率_所持者', allVal: `${((100 * luckOwners) / owners).toFixed(1)}%`, topVal: `${cohort[3].toFixed(1)}%` },
    { label: 'メイン艦Lv中央値', allVal: `Lv.${s.md}`, topVal: `Lv.${cohort[4]}` },
  ];
});

const origDetailRows = computed(() => {
  const s = origStat.value;
  if (!s) return [];
  const base = Math.max(1, props.analyzeResult.meta.shipCount);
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
});

const origFormRows = computed(() => {
  if (props.mode !== 'orig') return [];
  const group = props.origGroups.get(props.targetId) || [];
  const base = Math.max(1, props.analyzeResult.meta.shipCount);
  const shipMap = new Map<number, AnalyzeShipV2>();
  for (let i = 0; i < props.analyzeResult.ships.length; i += 1) {
    shipMap.set(props.analyzeResult.ships[i].i, props.analyzeResult.ships[i]);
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
});

const shipDetailRows = computed(() => {
  const s = shipStat.value;
  if (!s) return [];
  const base = Math.max(1, props.analyzeResult.meta.shipCount);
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
});

const slotExpansionBaseNote = computed(() => {
  const se = props.analyzeResult.slotExpansion;
  if (!se) return '';
  return String(t('Database.格納庫増設母数短', { count: se.admirals.toLocaleString() }));
});

const slotExpansionSummaryRows = computed(() => {
  const s = slotExpansionShipStat.value;
  const se = props.analyzeResult.slotExpansion;
  if (!s || !se) return [];
  const admirals = Math.max(1, se.admirals);
  const owners = Math.max(1, s.own);
  const expOwners = Math.max(1, s.oc);
  const totalShips = Math.max(1, s.tc);
  const totalSlots = Math.max(1, se.totalSlots);
  const unit = String(t('Database.機'));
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
});

const slotExpansionSlotRows = computed<SlotExpansionSlotBreakdown[]>(() =>
  slotExpansionShipStat.value && shipMaster.value
    ? buildSlotExpansionSlotBreakdowns(slotExpansionShipStat.value, shipMaster.value)
    : [],
);

const slotAdoptedAvgNote = computed(() => {
  if (!slotExpansionSlotRows.value.length) return '';
  const parts = slotExpansionSlotRows.value
    .filter((s) => s.adoptedCount > 0)
    .map((s) => `#${s.slotIndex + 1}: +${s.avgAddedAdopted.toFixed(2)}`);
  if (!parts.length) return '';
  return `${t('Database.採用者平均')}: ${parts.join(' / ')}`;
});

const slotExpansionPatternRows = computed<SlotExpansionPatternBreakdown[]>(() =>
  slotExpansionShipStat.value && shipMaster.value
    ? buildSlotExpansionPatternBreakdowns(slotExpansionShipStat.value, shipMaster.value)
    : [],
);

const slotExpansionDepthSegments = computed(() => {
  const s = slotExpansionShipStat.value;
  if (!s || s.tc <= 0) return [];
  return buildCountDistSegments(s.dd, s.tc, ['+1', '+2', '+3', '+4+']);
});

const itemCohortComparison = computed(() => {
  const it = itemStat.value;
  if (!it) return [];
  const cohort = props.analyzeResult.topCohort?.items?.[String(it.i)];
  if (!cohort) return [];
  const base = Math.max(1, props.analyzeResult.meta.itemCount);
  const hasRemodelStat = Boolean(it.rm || it.ro || it.ar !== undefined);
  const maxRate = it.ro !== undefined ? `${((100 * it.ro[2]) / base).toFixed(1)}%` : '-';
  const avgRemodel = it.ar !== undefined ? `★${it.ar.toFixed(2)}` : '-';
  return [
    { label: '所持率', allVal: `${((100 * it.oc) / base).toFixed(1)}%`, topVal: `${cohort[0].toFixed(1)}%` },
    { label: '★10所持率', allVal: maxRate, topVal: hasRemodelStat ? `${cohort[1].toFixed(1)}%` : '-' },
    { label: '平均改修値', allVal: avgRemodel, topVal: hasRemodelStat ? `★${cohort[2].toFixed(2)}` : '-' },
  ];
});

const itemDetailRows = computed(() => {
  const it = itemStat.value;
  if (!it) return [];
  const base = Math.max(1, props.analyzeResult.meta.itemCount);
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
});

const itemRemodelRows = computed(() => {
  const it = itemStat.value;
  if (!it || !it.rm) return [];
  const total = Math.max(1, it.tc);
  const maxVal = Math.max(1, ...it.rm);
  const rows = [];
  for (let r = 0; r <= 10; r += 1) {
    const cnt = it.rm[r] || 0;
    rows.push({
      remodel: r,
      serverCount: cnt,
      rate: ((100 * cnt) / total).toFixed(1),
      barPct: Math.round((100 * cnt) / maxVal),
      myCount: myItemStock.value ? (myItemStock.value.num[r] || 0) : 0,
    });
  }
  return rows;
});

const deviationValue = computed(() => {
  const avg = origStat.value ? origStat.value.av : (shipStat.value?.av ?? 0);
  const div = origStat.value ? origStat.value.dv : (shipStat.value?.dv ?? 0);
  if (!manualLevel.value || manualLevel.value <= 0 || manualLevel.value > maxLevel || div <= 0) {
    return '-';
  }
  return calcDeviation(manualLevel.value, avg, div).toFixed(1);
});

function syncDefaultManualLevel(): void {
  if (props.initialLevel > 0 && props.initialLevel <= maxLevel) {
    manualLevel.value = props.initialLevel;
  } else if (props.mode === 'orig' && myOrigMaxLevel.value > 0) {
    manualLevel.value = myOrigMaxLevel.value;
  } else if (props.mode === 'ship' && myShipStocks.value.length > 0) {
    manualLevel.value = Math.max(...myShipStocks.value.map((s) => s.level));
  } else {
    manualLevel.value = 99;
  }
}

watch(
  () => [props.targetId, props.mode, props.initialLevel, props.open] as const,
  ([, , , isOpen]) => {
    if (isOpen) syncDefaultManualLevel();
  },
  { immediate: true },
);

function switchToOrig(): void {
  if (shipMaster.value) {
    emit('select-target', {
      mode: 'orig',
      id: shipMaster.value.originalId || shipMaster.value.id,
    });
  }
}

function getShipName(ship: ShipMaster, withFormSuffix = false): string {
  let name = ship.name || '';
  if (props.needTrans) {
    const array = ShipMaster.getSuffix(ship);
    name = array.map((v) => (v ? String(t(v)) : '')).join('');
  }
  return withFormSuffix ? appendDistinctFormSuffix(ship.id, name, locale.value === 'ja') : name;
}
</script>

<template>
  <UiDialog
    :open="props.open && hasTarget"
    hide-header
    :title="mode === 'item' && itemMaster ? (needTrans ? t(itemMaster.name) : itemMaster.name) : (shipMaster ? getShipName(shipMaster, mode === 'ship') : '')"
    body-class="max-h-[90vh] p-0 flex flex-col overflow-hidden"
    class="w-[min(96vw,560px)] max-w-none overflow-hidden"
    @update:open="emit('update:open', $event)"
  >
    <div v-if="hasTarget" class="flex max-h-[90vh] flex-col">
      <!-- Header -->
      <div class="flex shrink-0 items-center gap-2 border-b border-border-subtle px-3 py-2">
        <div class="flex min-w-0 flex-1 items-center">
          <template v-if="mode !== 'item' && shipMaster">
            <img
              :src="assetUrl(`img/ship/banner/${shipMaster.id}.png`)"
              alt=""
              draggable="false"
              class="h-8 w-32 shrink-0 rounded-xs object-cover"
            />
            <div class="ml-2 min-w-0">
              <div class="truncate text-sm font-medium text-text-primary">
                {{ getShipName(shipMaster, mode === 'ship') }}
              </div>
              <div class="text-[11px] text-text-secondary">
                {{ mode === 'orig' ? t('Database.艦娘単位統合') : t('Database.改装形態別') }}
              </div>
            </div>
          </template>
          <template v-else-if="mode === 'item' && itemMaster">
            <img
              :src="assetUrl(`img/type/icon${itemMaster.iconTypeId}.png`)"
              alt=""
              draggable="false"
              class="h-[30px] w-[30px] shrink-0 object-contain"
            />
            <div class="ml-2 truncate text-sm font-medium text-text-primary">
              {{ needTrans ? t(itemMaster.name) : itemMaster.name }}
            </div>
          </template>
        </div>
        <UiButton
          v-if="mode === 'ship' && shipMaster"
          variant="ghost"
          size="xs"
          class="mr-1 shrink-0 text-accent"
          @click="switchToOrig"
        >
          {{ t('Database.系統統計へ') }}
        </UiButton>
        <UiButton
          variant="ghost"
          size="icon"
          class="h-7 w-7 shrink-0"
          aria-label="閉じる"
          @click="emit('update:open', false)"
        >
          <IconClose class="h-4 w-4" />
        </UiButton>
      </div>

      <!-- Body -->
      <div class="flex-1 overflow-y-auto p-3 text-xs">
        <div
          v-if="mySummaryText"
          :class="[
            'mb-3 rounded-md border px-2.5 py-1.5 text-[11px] tabular-nums',
            myOwnedFlag
              ? 'border-status-info/40 bg-status-info-soft/50 text-status-info'
              : 'border-status-warning/40 bg-status-warning-soft/50 text-status-warning',
          ]"
        >
          {{ mySummaryText }}
        </div>

        <!-- ===== 艦娘 orig モード ===== -->
        <template v-if="mode === 'orig' && origStat">
          <div class="mb-3">
            <div class="mb-1 flex items-center">
              <span class="font-medium text-text-primary">{{ t('Database.メイン艦Lv分布') }}</span>
              <span v-if="myOrigHighlightBin >= 0" class="ml-auto text-[11px] text-amber-500 tabular-nums">
                ■ {{ t('Database.あなたの最高Lv帯') }} (Lv.{{ myOrigMaxLevel }})
              </span>
            </div>
            <StaticsBarChart
              :labels="analyzeResult.meta.levelBins"
              :values="origStat.lh"
              :highlight-index="myOrigHighlightBin"
              :height="170"
            />
          </div>

          <div class="mb-3">
            <div class="mb-1 font-medium text-text-primary">{{ t('Database.保有隻数分布') }}</div>
            <div class="flex h-5 w-full overflow-hidden rounded bg-border-subtle/40">
              <div
                v-for="(seg, idx) in origCountDistSegments"
                :key="`cd_${idx}`"
                class="flex items-center justify-center overflow-hidden whitespace-nowrap text-[10px] text-white transition-[width] duration-200 tabular-nums"
                :style="{ width: `${seg.rate}%`, backgroundColor: seg.color }"
                :title="`${seg.label}: ${seg.rate}% (${seg.count.toLocaleString()})`"
              >
                <span v-if="seg.rate >= 11">{{ seg.label }} {{ seg.rate }}%</span>
              </div>
            </div>
            <div class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-text-secondary tabular-nums">
              <div v-for="(seg, idx) in origCountDistSegments" :key="`cdl_${idx}`" class="flex items-center">
                <span class="mr-1 inline-block h-2 w-2 rounded-full" :style="{ backgroundColor: seg.color }"></span>
                <span>{{ seg.label }}: {{ seg.rate }}% ({{ seg.count.toLocaleString() }})</span>
              </div>
            </div>
          </div>

          <div v-if="origCohortComparison.length" class="mb-3">
            <div class="mb-1 font-medium text-text-primary">
              {{ t('Database.全体と上位20%提督の比較') }}
              <span class="ml-1 font-normal text-text-secondary">({{ t('Database.上位20%提督説明') }})</span>
            </div>
            <table class="w-full border-collapse text-[11px]">
              <thead>
                <tr class="border-b border-border-subtle text-text-secondary">
                  <th class="h-[30px] px-2 text-left font-medium"></th>
                  <th class="h-[30px] px-2 text-right font-medium">{{ t('Database.全体') }}</th>
                  <th class="h-[30px] px-2 text-right font-medium">{{ t('Database.上位20%提督') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-border-subtle/70">
                <tr v-for="(row, idx) in origCohortComparison" :key="`co_${idx}`">
                  <td class="h-[30px] px-2 text-text-primary">{{ t(`Database.${row.label}`) }}</td>
                  <td class="h-[30px] px-2 text-right text-text-secondary tabular-nums">{{ row.allVal }}</td>
                  <td class="h-[30px] px-2 text-right font-medium text-accent tabular-nums">{{ row.topVal }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <table class="mb-3 w-full border-collapse text-[11px]">
            <tbody class="divide-y divide-border-subtle/70">
              <tr v-for="(row, idx) in origDetailRows" :key="`or_${idx}`">
                <td class="h-[30px] px-2 text-text-secondary">{{ t(`Database.${row.header}`) }}</td>
                <td class="h-[30px] px-2 text-right text-text-primary tabular-nums">{{ row.value }}</td>
              </tr>
            </tbody>
          </table>

          <div v-if="origFormRows.length > 1" class="mb-3">
            <div class="mb-1 font-medium text-text-primary">{{ t('Database.改装形態別の内訳') }}</div>
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-[11px]">
                <thead>
                  <tr class="border-b border-border-subtle text-text-secondary">
                    <th class="h-[30px] px-2 text-left font-medium">{{ t('Common.艦娘名') }}</th>
                    <th class="h-[30px] px-2 text-right font-medium">{{ t('Database.在籍率') }}</th>
                    <th class="h-[30px] px-2 text-right font-medium">{{ t('Database.総在籍数') }}</th>
                    <th class="h-[30px] px-2 text-right font-medium">{{ t('Database.Lv平均') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-border-subtle/70">
                  <tr
                    v-for="row in origFormRows"
                    :key="`fm_${row.master.id}`"
                    class="cursor-pointer transition-colors hover:bg-subtle/70"
                    @click="emit('select-target', { mode: 'ship', id: row.master.id })"
                  >
                    <td class="px-2 py-1">
                      <div class="flex items-center">
                        <img
                          :src="assetUrl(`img/ship/banner/${row.master.id}.png`)"
                          alt=""
                          draggable="false"
                          class="mr-1.5 h-[22px] w-[88px] shrink-0 object-cover"
                        />
                        <span class="truncate text-text-primary">{{ getShipName(row.master, true) }}</span>
                      </div>
                    </td>
                    <td class="px-2 text-right tabular-nums">{{ row.rate }}%</td>
                    <td class="px-2 text-right tabular-nums">{{ row.totalCount.toLocaleString() }}</td>
                    <td class="px-2 text-right tabular-nums">{{ row.avgLevel.toFixed(1) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="mt-2 flex items-center border-t border-border-subtle pt-2.5">
            <span class="mr-3 text-text-secondary">{{ t('Database.Lv偏差値計算') }}</span>
            <label class="flex items-center gap-1.5 text-[11px] text-text-muted">
              <span>Lv</span>
              <UiNumberInput
                v-model="manualLevel"
                :min="1"
                :max="maxLevel"
                class="w-[82px]"
              />
            </label>
            <div class="ml-auto text-sm font-medium text-text-primary tabular-nums">{{ deviationValue }}</div>
          </div>
        </template>

        <!-- ===== 艦娘 改装形態別モード ===== -->
        <template v-else-if="mode === 'ship' && (shipStat || slotExpansionShipStat)">
          <table v-if="shipStat" class="mb-3 w-full border-collapse text-[11px]">
            <tbody class="divide-y divide-border-subtle/70">
              <tr v-for="(row, idx) in shipDetailRows" :key="`sr_${idx}`">
                <td class="h-[30px] px-2 text-text-secondary">{{ t(`Database.${row.header}`) }}</td>
                <td class="h-[30px] px-2 text-right text-text-primary tabular-nums">{{ row.value }}</td>
              </tr>
            </tbody>
          </table>

          <div v-if="slotExpansionShipStat && shipMaster && analyzeResult.slotExpansion" class="mb-3">
            <div v-if="shipStat" class="my-2 border-t border-border-subtle"></div>
            <div class="mb-2 flex flex-wrap items-center gap-1">
              <IconAirplane class="h-4 w-4 text-accent" />
              <span class="font-semibold text-text-primary">{{ t('Database.格納庫増設') }}</span>
              <span class="ml-auto text-[11px] text-text-secondary">{{ slotExpansionBaseNote }}</span>
            </div>

            <table class="mb-3 w-full border-collapse text-[11px]">
              <tbody class="divide-y divide-border-subtle/70">
                <tr v-for="(row, idx) in slotExpansionSummaryRows" :key="`ser_${idx}`">
                  <td class="h-[30px] px-2 text-text-secondary">{{ t(`Database.${row.header}`) }}</td>
                  <td class="h-[30px] px-2 text-right text-text-primary tabular-nums">{{ row.value }}</td>
                </tr>
              </tbody>
            </table>

            <div v-if="slotExpansionSlotRows.length" class="mb-3">
              <div class="mb-1 font-medium text-text-primary">{{ t('Database.スロット別内訳') }}</div>
              <div v-for="slot in slotExpansionSlotRows" :key="`ses_${slot.slotIndex}`" class="mb-2">
                <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                  <div class="whitespace-nowrap text-text-primary">
                    #{{ slot.slotIndex + 1 }} ({{ t('Database.初期搭載数') }} {{ slot.baseSlot }})
                  </div>
                  <div class="ml-auto whitespace-nowrap">
                    <span class="font-medium text-text-primary">{{ slot.adoptedRate.toFixed(1) }}%</span>
                    <span class="ml-2 text-text-secondary">
                      +{{ slot.avgAddedAll.toFixed(2) }} (→{{ slot.avgResultSlot.toFixed(1) }})
                    </span>
                  </div>
                </div>
                <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/40">
                  <div class="h-full rounded-full bg-blue-500" :style="{ width: `${Math.min(100, slot.adoptedRate)}%` }"></div>
                </div>
              </div>
              <div class="text-right text-[11px] text-text-secondary tabular-nums">
                {{ slotAdoptedAvgNote }}
              </div>
            </div>

            <div v-if="slotExpansionPatternRows.length" class="mb-3">
              <div class="mb-1 font-medium text-text-primary">{{ t('Database.配分パターン上位') }}</div>
              <div v-for="(pat, idx) in slotExpansionPatternRows" :key="`sep_${idx}`" class="mb-2">
                <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                  <div class="min-w-0 break-words">
                    <span class="mr-1 font-medium text-text-primary">{{ pat.diffText }}</span>
                    <span class="text-text-secondary">[{{ pat.resultText }}]</span>
                  </div>
                  <div class="ml-auto whitespace-nowrap text-text-secondary">
                    {{ pat.count.toLocaleString() }} ({{ pat.rate.toFixed(1) }}%)
                  </div>
                </div>
                <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/40">
                  <div class="h-full rounded-full bg-teal-500" :style="{ width: `${Math.min(100, pat.rate)}%` }"></div>
                </div>
              </div>
            </div>

            <div v-if="slotExpansionDepthSegments.length" class="mb-1">
              <div class="mb-1 font-medium text-text-primary">{{ t('Database.増設機数分布') }}</div>
              <div class="flex h-5 w-full overflow-hidden rounded bg-border-subtle/40">
                <div
                  v-for="(seg, idx) in slotExpansionDepthSegments"
                  :key="`sed_${idx}`"
                  class="flex items-center justify-center overflow-hidden whitespace-nowrap text-[10px] text-white tabular-nums"
                  :style="{ width: `${seg.rate}%`, backgroundColor: seg.color }"
                  :title="`${seg.label}: ${seg.rate}% (${seg.count.toLocaleString()})`"
                >
                  <span v-if="seg.rate >= 11">{{ seg.label }} {{ seg.rate }}%</span>
                </div>
              </div>
              <div class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-text-secondary tabular-nums">
                <div v-for="(seg, idx) in slotExpansionDepthSegments" :key="`sedl_${idx}`" class="flex items-center">
                  <span class="mr-1 inline-block h-2 w-2 rounded-full" :style="{ backgroundColor: seg.color }"></span>
                  <span>{{ seg.label }}: {{ seg.rate }}% ({{ seg.count.toLocaleString() }})</span>
                </div>
              </div>
            </div>
          </div>

          <div v-if="shipStat" class="mt-2 flex items-center border-t border-border-subtle pt-2.5">
            <span class="mr-3 text-text-secondary">{{ t('Database.Lv偏差値計算') }}</span>
            <label class="flex items-center gap-1.5 text-[11px] text-text-muted">
              <span>Lv</span>
              <UiNumberInput
                v-model="manualLevel"
                :min="1"
                :max="maxLevel"
                class="w-[82px]"
              />
            </label>
            <div class="ml-auto text-sm font-medium text-text-primary tabular-nums">{{ deviationValue }}</div>
          </div>
        </template>

        <!-- ===== 装備モード ===== -->
        <template v-else-if="mode === 'item' && itemStat">
          <div v-if="itemCohortComparison.length" class="mb-3">
            <div class="mb-1 font-medium text-text-primary">
              {{ t('Database.全体と上位20%提督の比較') }}
              <span class="ml-1 font-normal text-text-secondary">({{ t('Database.上位20%提督説明') }})</span>
            </div>
            <table class="w-full border-collapse text-[11px]">
              <thead>
                <tr class="border-b border-border-subtle text-text-secondary">
                  <th class="h-[30px] px-2 text-left font-medium"></th>
                  <th class="h-[30px] px-2 text-right font-medium">{{ t('Database.全体') }}</th>
                  <th class="h-[30px] px-2 text-right font-medium">{{ t('Database.上位20%提督') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-border-subtle/70">
                <tr v-for="(row, idx) in itemCohortComparison" :key="`ico_${idx}`">
                  <td class="h-[30px] px-2 text-text-primary">{{ t(`Database.${row.label}`) }}</td>
                  <td class="h-[30px] px-2 text-right text-text-secondary tabular-nums">{{ row.allVal }}</td>
                  <td class="h-[30px] px-2 text-right font-medium text-accent tabular-nums">{{ row.topVal }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="mb-3">
            <div class="mb-1 font-medium text-text-primary">{{ t('Database.所持数分布') }}</div>
            <div class="flex h-5 w-full overflow-hidden rounded bg-border-subtle/40">
              <div
                v-for="(seg, idx) in itemCountDistSegments"
                :key="`icd_${idx}`"
                class="flex items-center justify-center overflow-hidden whitespace-nowrap text-[10px] text-white tabular-nums"
                :style="{ width: `${seg.rate}%`, backgroundColor: seg.color }"
                :title="`${seg.label}: ${seg.rate}% (${seg.count.toLocaleString()})`"
              >
                <span v-if="seg.rate >= 11">{{ seg.label }} {{ seg.rate }}%</span>
              </div>
            </div>
            <div class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-text-secondary tabular-nums">
              <div v-for="(seg, idx) in itemCountDistSegments" :key="`icdl_${idx}`" class="flex items-center">
                <span class="mr-1 inline-block h-2 w-2 rounded-full" :style="{ backgroundColor: seg.color }"></span>
                <span>{{ seg.label }}: {{ seg.rate }}% ({{ seg.count.toLocaleString() }})</span>
              </div>
            </div>
          </div>

          <table class="mb-3 w-full border-collapse text-[11px]">
            <tbody class="divide-y divide-border-subtle/70">
              <tr v-for="(row, idx) in itemDetailRows" :key="`ir_${idx}`">
                <td class="h-[30px] px-2 text-text-secondary">{{ t(`Database.${row.header}`) }}</td>
                <td class="h-[30px] px-2 text-right text-text-primary tabular-nums">{{ row.value }}</td>
              </tr>
            </tbody>
          </table>

          <div v-if="itemRemodelRows.length" class="mt-2">
            <div class="mb-1 flex items-center">
              <span class="font-medium text-text-primary">{{ t('Database.改修値別の分布') }}</span>
              <span v-if="myItemStock" class="ml-auto text-[11px] text-teal-400">
                {{ t('Database.あなたの所持') }}
              </span>
            </div>
            <div v-for="row in itemRemodelRows" :key="`rm_${row.remodel}`" class="mb-1">
              <div class="flex items-center text-[11px] tabular-nums">
                <div class="flex w-11 shrink-0 items-center text-teal-400">
                  <IconStar class="mr-0.5 h-3 w-3" />
                  <span>+{{ row.remodel }}</span>
                </div>
                <div class="mx-2 h-1.5 flex-1 overflow-hidden rounded-full bg-border-subtle/40">
                  <div class="h-full rounded-full bg-teal-500" :style="{ width: `${row.barPct}%` }"></div>
                </div>
                <div class="w-24 shrink-0 text-right text-text-secondary">
                  {{ row.serverCount.toLocaleString() }} ({{ row.rate }}%)
                </div>
                <div
                  v-if="myItemStock"
                  :class="[
                    'ml-2 w-8 shrink-0 text-right font-medium',
                    row.myCount > 0 ? 'text-teal-400' : 'text-text-muted/50',
                  ]"
                >
                  {{ row.myCount }}
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </UiDialog>
</template>
