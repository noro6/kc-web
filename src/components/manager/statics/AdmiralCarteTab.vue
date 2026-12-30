<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCardAccountDetails from '~icons/mdi/card-account-details';
import IconChartBar from '~icons/mdi/chart-bar';
import IconFerry from '~icons/mdi/ferry';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconImageMultipleOutline from '~icons/mdi/image-multiple-outline';
import IconWrench from '~icons/mdi/wrench';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';
import type { AnalyzeResultV2 } from '@/classes/saveData/userStockShare';
import {
  CARD_PROUD_ITEM_LIMIT,
  restoreCardProudItems as normalizeCardProudItems,
  type CardProudItemPick,
} from '@/classes/siteSetting';
import {
  appendDistinctFormSuffix,
  computeAdmiralProfile,
  computeItemComparisons,
  computeShipComparisons,
  getChipColor,
  getTopPercentColor,
  type AdmiralProfileResult,
  type AdmiralTitleBadge,
  type FavoriteShipRow,
  type ItemComparisonRow,
  type OverallMetricComparison,
} from '@/classes/fleet/fleetStaticsHelper';
import { StaticsRadarChart, type StaticsRadarDataset } from '@/components/charts';
import { UiButton, UiCard, UiTooltip } from '@/components/ui';
import { resolveStaticsIcon } from '@/lib/staticsIconMap';
import {
  CARD_THEMES,
  buildHeroOverlayGradient,
  formatMetricValue,
  getTitleAccentHex,
  getTitleMedalStyle,
  getTopPercentHex,
  getTopPercentTextHex,
  resolveDefaultCardTheme,
  resolveDeviationChipStyle,
  resolveTopPercentChipStyle,
  selectDefaultCardTitleIds,
  splitShipFanTitleRows,
  statInt,
  statNum,
  type CardThemePalette,
} from '@/lib/staticsUiHelper';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import AdmiralCarteShareDialog from './AdmiralCarteShareDialog.vue';
import CarteFullListDialog, { type CarteFullListColumn, type CarteFullRowItem } from './CarteFullListDialog.vue';
import type { CardProudItemRow } from './CarteProudItemDialog.vue';

type FullListKind =
  | 'favorites'
  | 'expRanking'
  | 'deviations'
  | 'expDeviations'
  | 'rareShips'
  | 'missingShips'
  | 'rareItems'
  | 'rareMaxItems'
  | 'missingItems'
  | 'underRemodeled';

interface Props {
  analyzeResult: AnalyzeResultV2;
  shipStock: readonly ShipStock[];
  itemStock: readonly ItemStock[];
  shipMasterMap: Map<number, ShipMaster>;
  itemMasterMap: Map<number, ItemMaster>;
  origGroups: Map<number, ShipMaster[]>;
  needTrans?: boolean;
  isNotJapanese?: boolean;
  isMobile?: boolean;
  periodLabel?: string;
  preview?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  needTrans: false,
  isNotJapanese: false,
  isMobile: false,
  periodLabel: '',
  preview: false,
});

const emit = defineEmits<{
  'open-detail': [payload: { mode: 'orig' | 'ship' | 'item'; id: number; level?: number }];
}>();

const { t } = useI18n();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const heroTheme = computed<CardThemePalette>(
  () => CARD_THEMES[resolveDefaultCardTheme(settingStore.setting.themeColor, settingStore.setting.themeMode)],
);
const heroBgOverlay = computed(() =>
  buildHeroOverlayGradient(heroTheme.value.bgColor, heroTheme.value.isLight),
);

const metricCategory = ref<'all' | 'fleet' | 'mod' | 'item'>('all');
const deviationOrigMode = ref(true);
const itemUseTopCohort = ref(false);
const fullListDialog = ref(false);
const fullListKind = ref<FullListKind>('favorites');
const cardDialog = ref(false);
const selectedFlagshipOrigId = ref<number | null>(null);
const selectedCardTitleIds = ref<string[]>([]);
const hasCustomCardTitles = ref(false);
const cardProudItems = ref<CardProudItemPick[]>([]);
const hasTempProudEdits = ref(false);

const profile = computed<AdmiralProfileResult>(() =>
  computeAdmiralProfile(
    [...props.shipStock],
    [...props.itemStock],
    props.shipMasterMap,
    props.origGroups,
    props.analyzeResult,
    props.itemMasterMap,
  ),
);

watch(
  () => profile.value.titles,
  (titles) => {
    selectedCardTitleIds.value = selectDefaultCardTitleIds(
      titles,
      selectedCardTitleIds.value,
      hasCustomCardTitles.value,
    );
  },
  { immediate: true },
);

const displayTitles = computed<AdmiralTitleBadge[]>(() => {
  if (!props.preview) return profile.value.titles;
  if (profile.value.titles.length) return profile.value.titles.slice(0, 4);
  return [
    { id: 'preview-1', key: 'preview', reasonKey: 'preview', icon: 'mdi-crown', color: 'deep-purple' },
    { id: 'preview-2', key: 'preview', reasonKey: 'preview', icon: 'mdi-medal', color: 'indigo' },
    { id: 'preview-3', key: 'preview', reasonKey: 'preview', icon: 'mdi-star', color: 'amber' },
  ];
});

const heroTitleRows = computed(() => splitShipFanTitleRows(displayTitles.value));
const hasMyItems = computed(() => profile.value.hasItemData);
const cardDateLabel = computed(() => (props.analyzeResult.updatedAt || '').split(' ')[0] || '');
const cardPeriodLabel = computed(() => {
  if (props.analyzeResult.period === '365d') return 'LAST 365D';
  if (props.analyzeResult.period === '180d') return 'LAST 180D';
  return '';
});

const shipComp = computed(() =>
  computeShipComparisons([...props.shipStock], props.shipMasterMap, props.analyzeResult, {
    useOrigMode: deviationOrigMode.value,
    shipTypesFilter: null,
    includeInitial: true,
    includeIntermediate: true,
    includeFinal: true,
  }),
);

const itemComp = computed(() =>
  computeItemComparisons([...props.itemStock], props.itemMasterMap, props.analyzeResult, itemUseTopCohort.value),
);

/** 統計カードで選んだ看板艦。未選択・該当なしなら偏愛度1位 → 合算EXP1位の順で決める */
const heroCutinShip = computed<ShipMaster | null>(() => {
  const { favorites, expRanking } = shipComp.value;
  const origId = selectedFlagshipOrigId.value;
  const picked = origId
    ? favorites.find((v) => v.origId === origId) || expRanking.find((v) => v.origId === origId)
    : undefined;
  return (picked || favorites[0] || expRanking[0])?.data || null;
});

const visibleMetrics = computed<OverallMetricComparison[]>(() => {
  const itemHiddenKeys = new Set([
    'itemRemodelStars',
    'itemMaxRemodels',
    'itemUniqueCount',
    'itemRemodeledUniqueCount',
    'itemTotalCount',
  ]);
  const base = hasMyItems.value
    ? profile.value.metrics
    : profile.value.metrics.filter((m) => !itemHiddenKeys.has(m.key));
  if (metricCategory.value === 'all') return base;
  const fleetKeys = new Set([
    'totalExp',
    'shipTotal',
    'lv99PlusCount',
    'lv99Rate',
    'avgLevel',
    'uniqueOrigCount',
    'multiOrigCount',
    'marriageTotal',
  ]);
  const modKeys = new Set([
    'exSlotTotal',
    'improveLuck',
    'improveHp',
    'improveAsw',
    'maruyu',
    'blueprints',
    'actionReports',
    'catapults',
  ]);
  if (metricCategory.value === 'fleet') return base.filter((m) => fleetKeys.has(m.key));
  if (metricCategory.value === 'mod') return base.filter((m) => modKeys.has(m.key));
  return base.filter((m) => itemHiddenKeys.has(m.key));
});

const summaryKpis = computed<OverallMetricComparison[]>(() => {
  const targetKeys = hasMyItems.value
    ? ['totalExp', 'marriageTotal', 'exSlotTotal', 'itemRemodelStars']
    : ['totalExp', 'shipTotal', 'marriageTotal', 'exSlotTotal'];
  return targetKeys
    .map((k) => profile.value.metrics.find((m) => m.key === k))
    .filter((v): v is OverallMetricComparison => Boolean(v));
});

const shipTypeLabels = computed(() =>
  Const.SHIP_TYPES_ALT2.map((st) => (props.isNotJapanese ? String(t(`SType.${st.text}`)) : st.text)),
);

const radarSixLabels = computed(() => {
  const equipLabel = !props.preview && !hasMyItems.value
    ? `${t('Database.装備改修力')} (-)`
    : String(t('Database.装備改修力'));
  return [
    String(t('Database.総経験値')),
    props.analyzeResult.overall.lv99PlusCount
      ? String(t('Database.Lv99以上艦'))
      : String(t('Database.ケッコン艦')),
    String(t('Database.近代化改修')),
    String(t('Database.補強増設艦')),
    equipLabel,
    String(t('Database.合計艦娘数')),
  ];
});

const radarSixDatasets = computed<StaticsRadarDataset[]>(() => {
  const blank = [0, 0, 0, 0, 0, 0];
  return [
    {
      label: String(t('Database.あなたのデータ')),
      data: props.preview ? blank : profile.value.radarSixUser,
      borderColor: 'rgb(66, 165, 245)',
      backgroundColor: 'rgba(66, 165, 245, 0.28)',
      pointRadius: 3,
    },
    {
      label: String(t('Database.サーバー中央値')),
      data: props.preview ? blank : profile.value.radarSixMedian,
      borderColor: 'rgb(255, 167, 38)',
      backgroundColor: 'rgba(255, 167, 38, 0.08)',
      borderDash: [4, 4],
      pointRadius: 1.5,
    },
    {
      label: String(t('Database.上位10%ライン')),
      data: props.preview ? blank : profile.value.radarSixTop10,
      borderColor: 'rgb(171, 71, 188)',
      backgroundColor: 'rgba(171, 71, 188, 0.04)',
      borderDash: [2, 3],
      pointRadius: 1.5,
    },
  ];
});

const radarShipTypeDatasets = computed<StaticsRadarDataset[]>(() => [
  {
    label: String(t('Database.あなたのデータ')),
    data: props.preview ? profile.value.shipTypeUserShares.map(() => 0) : profile.value.shipTypeUserShares,
    borderColor: 'rgb(38, 198, 218)',
    backgroundColor: 'rgba(38, 198, 218, 0.25)',
    pointRadius: 3,
  },
  {
    label: String(t('Database.サーバー平均')),
    data: props.preview ? profile.value.shipTypeServerShares.map(() => 0) : profile.value.shipTypeServerShares,
    borderColor: 'rgb(255, 112, 67)',
    backgroundColor: 'rgba(255, 112, 67, 0.1)',
    borderDash: [4, 4],
    pointRadius: 2,
  },
]);

const shipTypeRadarMax = computed(() => {
  const maxVal = Math.max(20, ...profile.value.shipTypeUserShares, ...profile.value.shipTypeServerShares);
  return Math.ceil(maxVal / 10) * 10;
});

const topCohortTooltipText = computed(() => {
  const desc = String(t('Database.上位20%提督説明'));
  const threshold = props.analyzeResult.topCohort?.thresholdExp || 0;
  if (threshold > 0) {
    return `${desc} (${t('Database.総経験値')}: ${Math.floor(threshold).toLocaleString()}+)`;
  }
  return desc;
});

function getShipName(ship: ShipMaster, withFormSuffix = false): string {
  let name = ship.name || '';
  if (props.needTrans) {
    const array = ShipMaster.getSuffix(ship);
    name = array.map((v) => (v ? String(t(v)) : '')).join('');
  }
  return withFormSuffix ? appendDistinctFormSuffix(ship.id, name, !props.isNotJapanese) : name;
}

function getItemName(item: ItemMaster): string {
  return props.needTrans ? String(t(item.name)) : item.name;
}

function getTitleText(badge: AdmiralTitleBadge): string {
  if (props.preview) return '------';
  if (!badge.param) return String(t(`Database.${badge.key}`));
  let displayName = badge.param;
  if (props.needTrans && badge.paramShipId) {
    const ship = props.shipMasterMap.get(badge.paramShipId);
    if (ship) displayName = getShipName(ship);
  }
  return String(t(`Database.${badge.key}`, { name: displayName }));
}

function getTitleReason(badge: AdmiralTitleBadge): string {
  const params: Record<string, string | number> = { ...(badge.reasonParams || {}) };
  if (props.needTrans && badge.paramShipId) {
    const ship = props.shipMasterMap.get(badge.paramShipId);
    if (ship) params.name = getShipName(ship);
  }
  if (badge.reasonNatKey) params.nat = String(t(`Database.${badge.reasonNatKey}`));
  if (badge.reasonTypeIdx !== undefined) params.typeName = shipTypeLabels.value[badge.reasonTypeIdx] || '';
  if (badge.reasonDetailKeys && badge.reasonDetailKeys.length) {
    const sep = props.isNotJapanese ? ', ' : '・';
    params.details = badge.reasonDetailKeys.map((k) => String(t(`Database.${k}`))).join(sep);
  }
  return String(t(`Database.${badge.reasonKey}`, params));
}

function formatFavoriteTags(row: FavoriteShipRow, includeLevel = true): string[] {
  if (props.preview) {
    const quiet: string[] = [];
    if (row.ribbonCount > 0) quiet.push(String(t('Database.リボン短')));
    if (row.tasukiCount > 0) quiet.push(String(t('Database.たすき短')));
    return quiet;
  }
  const tags: string[] = [];
  if (includeLevel) tags.push(`Lv${row.maxLevel}`);
  if (row.count >= 2) tags.push(`${row.count}${t('Database.隻')}`);
  if (row.totalLuck >= 3) tags.push(`${t('Common.運')}+${row.totalLuck}`);
  if (row.totalHp > 0) tags.push(`${t('Common.耐久')}+${row.totalHp}`);
  if (row.totalAsw > 0) tags.push(`${t('Common.対潜')}+${row.totalAsw}`);
  if (row.ribbonCount > 0) tags.push(String(t('Database.リボン短')));
  if (row.tasukiCount > 0) tags.push(String(t('Database.たすき短')));
  return tags;
}

function formatPercentRate(rate: number | null): string {
  if (props.preview) return '';
  if (rate === null || !Number.isFinite(rate)) return '-';
  return `${rate.toFixed(1)}%`;
}

function formatShipListSubText(level: number, count = 1): string {
  if (props.preview) return '';
  const lvText = `Lv.${level}`;
  return count >= 2 ? `${lvText} / ${count}${t('Database.隻')}` : lvText;
}

function getRareItemRate(row: ItemComparisonRow): number | null {
  return itemUseTopCohort.value ? row.topCohortRate : row.serverRate;
}

function getRareMaxStarRate(row: ItemComparisonRow): number | null {
  return itemUseTopCohort.value ? row.topCohortMaxStarRate : row.serverMaxStarRate;
}

function getUnderRemodeledTargetText(row: ItemComparisonRow): string {
  const target = itemUseTopCohort.value ? row.topCohortAvgRemodel : row.serverAvgRemodel;
  return target !== null ? `★${row.ownedMaxStar} → ★${target.toFixed(1)}` : `★${row.ownedMaxStar} → -`;
}

function formatRareItemOwned(row: ItemComparisonRow): string {
  if (props.preview) return '';
  if (row.ownedCount <= 1) return row.ownedMaxStar > 0 ? `★${row.ownedMaxStar}` : '';
  const unit = String(t('Database.所持個数単位'));
  const prefix = String(t('Database.所持計接頭'));
  if (row.ownedMaxStar === 10 && row.ownedMaxStarCount === row.ownedCount) {
    return props.isNotJapanese && !unit ? `${row.ownedCount}× ★10` : `★10×${row.ownedCount}${unit}`;
  }
  if (row.ownedMaxStar === 10 && row.ownedMaxStarCount >= 2) {
    return `${prefix}${row.ownedCount}${unit}(★10×${row.ownedMaxStarCount})`;
  }
  if (row.ownedMaxStar > 0) {
    return `${prefix}${row.ownedCount}${unit}(${t('Database.最大改修短')}${row.ownedMaxStar})`;
  }
  return prefix ? `${prefix}${row.ownedCount}${unit}` : `x${row.ownedCount}`;
}

function toggleCardTitle(id: string): void {
  const idx = selectedCardTitleIds.value.indexOf(id);
  if (idx >= 0) {
    hasCustomCardTitles.value = true;
    selectedCardTitleIds.value = selectedCardTitleIds.value.filter((v) => v !== id);
    return;
  }
  if (selectedCardTitleIds.value.length >= 4) return;
  hasCustomCardTitles.value = true;
  selectedCardTitleIds.value = [...selectedCardTitleIds.value, id];
}

// Proud items restore & persist
const cardProudRows = computed<CardProudItemRow[]>(() => {
  const stockMap = new Map(props.itemStock.map((st) => [st.id, st]));
  const rows: CardProudItemRow[] = [];
  for (let i = 0; i < cardProudItems.value.length; i += 1) {
    const pick = cardProudItems.value[i];
    const master = props.itemMasterMap.get(pick.id);
    if (!master || master.isEnemyItem) continue;
    const stock = stockMap.get(pick.id);
    let ownedTotal = 0;
    if (stock) {
      for (let r = 0; r < stock.num.length; r += 1) ownedTotal += stock.num[r] || 0;
    }
    rows.push({
      id: pick.id,
      remodel: pick.remodel,
      data: master,
      ownedCount: stock ? (stock.num[pick.remodel] || 0) : 0,
      ownedTotal,
    });
  }
  return rows;
});

function hasOwnedItemStock(): boolean {
  for (let i = 0; i < props.itemStock.length; i += 1) {
    const { num } = props.itemStock[i];
    for (let r = 0; r < num.length; r += 1) {
      if ((num[r] || 0) > 0) return true;
    }
  }
  return false;
}

function pruneCardProudItems(picks: CardProudItemPick[]): CardProudItemPick[] {
  const hasStock = hasOwnedItemStock();
  const next: CardProudItemPick[] = [];
  for (let i = 0; i < picks.length && next.length < CARD_PROUD_ITEM_LIMIT; i += 1) {
    const pick = picks[i];
    const master = props.itemMasterMap.get(pick.id);
    if (!master || master.isEnemyItem) continue;
    const stock = props.itemStock.find((st) => st.id === pick.id);
    if (hasStock && (stock ? (stock.num[pick.remodel] || 0) : 0) <= 0) continue;
    if (next.some((v) => v.id === pick.id)) continue;
    next.push({ id: pick.id, remodel: pick.remodel });
  }
  return next;
}

function persistCardProudItems(picks: CardProudItemPick[]): void {
  const plain = picks.map((v) => ({ id: v.id, remodel: v.remodel }));
  void settingStore.patchSetting({ cardProudItems: plain });
}

function restoreCardProudItems(): void {
  if (props.preview) return;
  if (stockStore.existsTempStock && hasTempProudEdits.value) {
    if (props.itemMasterMap.size) {
      cardProudItems.value = pruneCardProudItems(cardProudItems.value);
    }
    return;
  }
  const restored = normalizeCardProudItems(settingStore.setting.cardProudItems);
  if (!props.itemMasterMap.size) {
    cardProudItems.value = restored;
    return;
  }
  const pruned = pruneCardProudItems(restored);
  cardProudItems.value = pruned;
  const changed = pruned.length !== restored.length
    || pruned.some((v, i) => v.id !== restored[i].id || v.remodel !== restored[i].remodel);
  // 共有データの閲覧中は、他人の所持状況で自分の選択を消さない
  if (changed && !stockStore.existsTempStock) persistCardProudItems(pruned);
}

function handleUpdateProudPicks(picks: CardProudItemPick[]): void {
  cardProudItems.value = picks.slice(0, CARD_PROUD_ITEM_LIMIT);
  if (stockStore.existsTempStock) {
    hasTempProudEdits.value = true;
    return;
  }
  persistCardProudItems(cardProudItems.value);
}

watch(() => props.itemStock, () => {
  hasTempProudEdits.value = false;
  restoreCardProudItems();
});
watch(() => stockStore.existsTempStock, () => {
  hasTempProudEdits.value = false;
  restoreCardProudItems();
});
watch(() => settingStore.settingLoadCompleted, (done) => {
  if (done) restoreCardProudItems();
});
watch(cardDialog, (isOpen) => {
  if (isOpen) restoreCardProudItems();
});
onMounted(restoreCardProudItems);

// Full list dialog
const fullListTitle = computed(() => {
  const map: Record<FullListKind, string> = {
    favorites: '偏愛度ランキング',
    expRanking: '艦娘別合算EXP',
    deviations: '艦娘偏差値',
    expDeviations: '艦娘総EXP偏差値',
    rareShips: 'レア着任艦',
    missingShips: '未着任の定番艦',
    rareItems: '自慢のレア装備',
    rareMaxItems: '自慢の★10装備',
    missingItems: '未所持の定番装備',
    underRemodeled: '改修おすすめ装備',
  };
  return String(t(`Database.${map[fullListKind.value]}`));
});

const fullListColumns = computed<CarteFullListColumn[]>(() => {
  const kind = fullListKind.value;
  if (kind === 'favorites') return [{ key: 'score', header: 'Database.偏愛度ランキング' }];
  if (kind === 'expRanking') return [{ key: 'exp', header: 'Database.合算EXP' }];
  if (kind === 'deviations') return [{ key: 'lv', header: 'Common.Lv' }, { key: 'dev', header: 'Database.偏差値' }];
  if (kind === 'expDeviations') return [{ key: 'exp', header: 'Database.合算EXP' }, { key: 'dev', header: 'Database.偏差値' }];
  if (kind === 'rareShips' || kind === 'missingShips') return [{ key: 'rate', header: 'Database.在籍率' }];
  if (kind === 'rareItems') return [{ key: 'owned', header: 'Database.所持' }, { key: 'rate', header: 'Database.所持率' }];
  if (kind === 'rareMaxItems') return [{ key: 'count', header: 'Database.個数' }, { key: 'rate', header: 'Database.★10所持率' }];
  if (kind === 'missingItems') return [{ key: 'rate', header: 'Database.所持率' }];
  return [{ key: 'remodel', header: 'Common.改修' }];
});

const fullRows = computed<CarteFullRowItem[]>(() => {
  const kind = fullListKind.value;
  if (kind === 'favorites') {
    return shipComp.value.favorites.map((r, i) => ({
      rank: i + 1, name: getShipName(r.data), imgId: r.data.id, isShip: true,
      subText: props.preview ? '' : `Lv.${r.maxLevel}`, cells: [props.preview ? '' : r.score.toFixed(1)],
      detailMode: 'orig', detailId: r.origId, detailLevel: r.maxLevel,
    }));
  }
  if (kind === 'expRanking') {
    return shipComp.value.expRanking.map((r, i) => ({
      rank: i + 1, name: getShipName(r.data), imgId: r.data.id, isShip: true,
      subText: formatShipListSubText(r.maxLevel, r.count), cells: [statInt(r.totalExp, props.preview)],
      detailMode: 'orig', detailId: r.origId, detailLevel: r.maxLevel,
    }));
  }
  if (kind === 'deviations') {
    return shipComp.value.deviations.map((r, i) => ({
      rank: i + 1, name: getShipName(r.data, !deviationOrigMode.value), imgId: r.data.id, isShip: true,
      cells: [props.preview ? '' : `Lv.${r.level}`, statNum(r.deviation, 1, '', props.preview)],
      detailMode: deviationOrigMode.value ? 'orig' : 'ship',
      detailId: deviationOrigMode.value ? r.origId : r.data.id, detailLevel: r.level,
    }));
  }
  if (kind === 'expDeviations') {
    return shipComp.value.expDeviations.map((r, i) => ({
      rank: i + 1, name: getShipName(r.data, !deviationOrigMode.value), imgId: r.data.id, isShip: true,
      subText: formatShipListSubText(r.maxLevel, r.count),
      cells: [statInt(r.totalExp, props.preview), statNum(r.deviation, 1, '', props.preview)],
      detailMode: deviationOrigMode.value ? 'orig' : 'ship',
      detailId: deviationOrigMode.value ? r.origId : r.data.id, detailLevel: r.maxLevel,
    }));
  }
  if (kind === 'rareShips') {
    return shipComp.value.rareOwned.map((r, i) => ({
      rank: i + 1, name: getShipName(r.data), imgId: r.data.id, isShip: true,
      subText: props.preview ? '' : `Lv.${r.maxLevel}`, cells: [props.preview ? '' : `${r.rate.toFixed(1)}%`],
      detailMode: 'orig', detailId: r.origId, detailLevel: r.maxLevel,
    }));
  }
  if (kind === 'missingShips') {
    return shipComp.value.missingPopular.map((r, i) => ({
      rank: i + 1, name: getShipName(r.data), imgId: r.data.id, isShip: true,
      cells: [props.preview ? '' : `${r.rate.toFixed(1)}%`],
      detailMode: 'orig', detailId: r.origId,
    }));
  }
  if (kind === 'rareItems') {
    return itemComp.value.rareOwned.map((r, i) => ({
      rank: i + 1, name: getItemName(r.data), imgId: r.data.iconTypeId, isShip: false,
      cells: [formatRareItemOwned(r), formatPercentRate(getRareItemRate(r))],
      detailMode: 'item', detailId: r.data.id,
    }));
  }
  if (kind === 'rareMaxItems') {
    return itemComp.value.rareMaxStar.map((r, i) => ({
      rank: i + 1, name: getItemName(r.data), imgId: r.data.iconTypeId, isShip: false,
      cells: [props.preview ? '' : `${r.ownedMaxStarCount}`, formatPercentRate(getRareMaxStarRate(r))],
      detailMode: 'item', detailId: r.data.id,
    }));
  }
  if (kind === 'missingItems') {
    return itemComp.value.missingPopular.map((r, i) => ({
      rank: i + 1, name: getItemName(r.data), imgId: r.data.iconTypeId, isShip: false,
      cells: [formatPercentRate(r.gap)],
      detailMode: 'item', detailId: r.data.id,
    }));
  }
  return itemComp.value.underRemodeled.map((r, i) => ({
    rank: i + 1, name: getItemName(r.data), imgId: r.data.iconTypeId, isShip: false,
    cells: [props.preview ? '' : getUnderRemodeledTargetText(r)],
    detailMode: 'item', detailId: r.data.id,
  }));
});

function openFullList(kind: FullListKind): void {
  fullListKind.value = kind;
  fullListDialog.value = true;
}

const metricCategoryOptions = computed(() => {
  const opts: { value: 'all' | 'fleet' | 'mod' | 'item'; label: string }[] = [
    { value: 'all', label: String(t('Database.絞込_すべて')) },
    { value: 'fleet', label: String(t('Database.カテゴリ_練度艦隊')) },
    { value: 'mod', label: String(t('Database.カテゴリ_改修資材')) },
  ];
  if (hasMyItems.value) opts.push({ value: 'item', label: String(t('Fleet.装備')) });
  return opts;
});
</script>

<template>
  <div class="mt-3">
    <div
      v-if="!preview && !shipStock.length"
      class="rounded-lg border border-status-info/40 bg-status-info-soft/50 px-3 py-2.5 text-xs text-status-info"
    >
      {{ t('Database.自分のデータ比較案内') }}
    </div>

    <template v-else>
      <!-- Hero panel & 4 KPIs -->
      <div
        class="carte-hero-card mb-4 overflow-hidden rounded-xl border"
        :style="{
          background: heroTheme.bg,
          backgroundColor: heroTheme.bgColor,
          borderColor: heroTheme.border,
          color: heroTheme.textPrimary,
        }"
      >
        <img
          v-if="heroCutinShip && !preview"
          :src="assetUrl(`img/ship/remodel/${heroCutinShip.id}.png`)"
          class="pointer-events-none absolute top-0 right-0 h-[150px] w-auto opacity-28"
          draggable="false"
          alt=""
        />
        <div class="hero-bg-overlay" :style="{ background: heroBgOverlay }"></div>
        <div class="relative z-[1] p-4">
          <div class="text-[10px] font-medium tracking-[0.12em]" :style="{ color: heroTheme.isLight ? heroTheme.tagText : heroTheme.accent }">
            ADMIRAL FLEET DOSSIER<template v-if="cardDateLabel"> // {{ cardDateLabel }}</template><template v-if="cardPeriodLabel"> // {{ cardPeriodLabel }}</template>
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-2">
            <div class="flex items-center text-lg font-medium" :style="{ color: heroTheme.textPrimary }">
              <IconCardAccountDetails class="mr-2 h-5 w-5" :style="{ color: heroTheme.accent }" />
              <span>{{ t('Database.鎮守府カルテ') }}</span>
            </div>
            <UiButton
              variant="primary"
              size="sm"
              class="ml-auto shrink-0"
              @click="cardDialog = true"
            >
              <IconImageMultipleOutline class="h-4 w-4" />
              <span>{{ t('Database.統計カード出力') }}</span>
            </UiButton>
          </div>

          <div class="mt-2">
            <div
              v-for="(titleRow, titleRowIdx) in heroTitleRows"
              :key="`hero-title-row-${titleRowIdx}`"
              :class="['flex flex-wrap', titleRowIdx > 0 && 'mt-1']"
            >
              <UiTooltip v-for="badge in titleRow" :key="badge.id" :text="getTitleReason(badge)" :disabled="preview" side="bottom" open-on-tap>
                <span
                  class="mr-2 mb-1 inline-flex cursor-help items-center rounded-full border px-2.5 py-[3px] text-xs"
                  :style="getTitleMedalStyle(badge.color, heroTheme.isLight, heroTheme.textPrimary)"
                >
                  <span
                    class="mr-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                    :style="{ backgroundColor: getTitleAccentHex(badge.color, heroTheme.isLight) }"
                  ></span>
                  <component :is="resolveStaticsIcon(badge.icon)" class="mr-1 h-3 w-3 shrink-0" />
                  <span>{{ getTitleText(badge) }}</span>
                </span>
              </UiTooltip>
            </div>
          </div>

          <div class="my-3 border-t" :style="{ borderColor: heroTheme.border }"></div>

          <div class="grid grid-cols-2 gap-2.5 min-[700px]:grid-cols-4">
            <div
              v-for="kpi in summaryKpis"
              :key="kpi.key"
              class="rounded-[7px] border border-l-[3px] px-3 py-2.5"
              :style="{
                background: heroTheme.panelBg,
                borderColor: heroTheme.border,
                borderLeftColor: getTopPercentHex(kpi.topPercent, heroTheme.isLight),
              }"
            >
              <div class="flex items-center justify-between gap-1">
                <span class="truncate text-[11px]" :style="{ color: heroTheme.textMuted }">{{ t(`Database.${kpi.titleKey}`) }}</span>
                <span class="whitespace-nowrap text-[10px] tabular-nums" :style="{ color: heroTheme.textMuted }">
                  {{ t('Database.偏差値') }} {{ statNum(kpi.deviation, 1, '', preview) }}
                </span>
              </div>
              <div class="mt-1 text-[21px] leading-[1.2] font-medium tabular-nums" :style="{ color: heroTheme.textPrimary }">
                {{ formatMetricValue(kpi.value, kpi.decimals, kpi.unit, preview) }}
              </div>
              <div class="mt-2 h-1 overflow-hidden rounded-xs" :style="{ backgroundColor: heroTheme.trackBg }">
                <div
                  class="h-full rounded-xs"
                  :style="{ width: `${preview ? 0 : kpi.percentile}%`, backgroundColor: getTopPercentHex(kpi.topPercent, heroTheme.isLight) }"
                ></div>
              </div>
              <div class="mt-1 flex items-center justify-between text-[11px] tabular-nums">
                <span class="font-medium" :style="{ color: getTopPercentTextHex(kpi.topPercent, heroTheme.isLight) }">
                  {{ t('Database.上位') }} {{ statNum(kpi.topPercent, 1, '%', preview) }}
                </span>
                <span class="text-[10px]" :style="{ color: heroTheme.textSubtle }">{{ preview ? '' : `P${kpi.percentile.toFixed(0)}` }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Two radar charts -->
      <div class="mb-4 grid grid-cols-1 gap-3 min-[960px]:grid-cols-2">
        <UiCard class="p-3">
          <div class="mb-0.5 text-center text-xs font-medium text-text-primary">{{ t('Database.総合力レーダー') }}</div>
          <div class="mb-2 text-center text-[11px] text-text-secondary">{{ t('Database.パーセンタイル基準') }}</div>
          <StaticsRadarChart
            :labels="radarSixLabels"
            :datasets="radarSixDatasets"
            :max="100"
            :step-size="20"
            :height="300"
            unit="%"
            :hide-value-labels="preview"
          />
        </UiCard>
        <UiCard class="p-3">
          <div class="mb-0.5 text-center text-xs font-medium text-text-primary">{{ t('Database.艦種別経験値バランス') }}</div>
          <div class="mb-2 text-center text-[11px] text-text-secondary">{{ t('Database.経験値シェア比較') }}</div>
          <StaticsRadarChart
            :labels="shipTypeLabels"
            :datasets="radarShipTypeDatasets"
            :max="shipTypeRadarMax"
            :step-size="10"
            :height="300"
            unit="%"
            :hide-value-labels="preview"
          />
        </UiCard>
      </div>

      <!-- Overall metrics comparison table -->
      <UiCard class="mb-4 overflow-hidden">
        <div class="flex flex-wrap items-center gap-2 border-b border-border-subtle px-3 py-2">
          <div class="mr-2 flex items-center text-xs font-medium text-text-primary">
            <IconChartBar class="mr-1.5 h-4 w-4 text-text-secondary" />
            <span>
              {{ t('Database.全体指標ポジション比較') }}<template v-if="!preview"> ({{ visibleMetrics.length }})</template>
            </span>
          </div>
          <div class="ml-auto inline-flex rounded-md border border-border-subtle bg-elevated p-0.5">
            <button
              v-for="opt in metricCategoryOptions"
              :key="opt.value"
              type="button"
              :class="[
                'cursor-pointer rounded px-2 py-1 text-[11px] font-medium transition-colors',
                metricCategory === opt.value
                  ? 'bg-accent text-accent-foreground'
                  : 'text-text-secondary hover:bg-subtle',
              ]"
              @click="metricCategory = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-xs">
            <thead>
              <tr class="border-b border-border-subtle bg-subtle/60 text-[11px] text-text-secondary">
                <th class="whitespace-nowrap px-3 py-1.5 text-left font-medium">{{ t('Database.指標') }}</th>
                <th class="whitespace-nowrap px-3 py-1.5 text-right font-medium">{{ t('Database.サーバー平均') }}</th>
                <th class="whitespace-nowrap px-3 py-1.5 text-right font-medium">{{ t('Database.サーバー中央値') }}</th>
                <th class="whitespace-nowrap px-3 py-1.5 text-right font-medium">{{ t('Database.あなたのデータ') }}</th>
                <th class="min-w-[110px] whitespace-nowrap px-3 py-1.5 text-center font-medium">{{ t('Database.位置') }}</th>
                <th class="whitespace-nowrap px-3 py-1.5 text-center font-medium">{{ t('Database.上位率') }}</th>
                <th class="whitespace-nowrap px-3 py-1.5 text-center font-medium">{{ t('Database.偏差値') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-subtle/70">
              <tr v-for="row in visibleMetrics" :key="row.key" class="hover:bg-subtle/40">
                <td class="whitespace-nowrap px-3 py-1.5 text-[11px] text-text-primary">{{ t(`Database.${row.titleKey}`) }}</td>
                <td class="px-3 py-1.5 text-right text-[11px] text-text-secondary tabular-nums">{{ formatMetricValue(row.avg, row.decimals, row.unit, preview) }}</td>
                <td class="px-3 py-1.5 text-right text-[11px] text-text-secondary tabular-nums">{{ formatMetricValue(row.med, row.decimals, row.unit, preview) }}</td>
                <td class="px-3 py-1.5 text-right text-[11px] font-medium text-text-primary tabular-nums">{{ formatMetricValue(row.value, row.decimals, row.unit, preview) }}</td>
                <td class="min-w-[110px] px-3 py-1.5">
                  <div class="h-2 w-full overflow-hidden rounded-full bg-border-subtle/45">
                    <div
                      class="h-full rounded-full"
                      :style="{
                        width: `${preview ? 0 : row.percentile}%`,
                        backgroundColor: resolveTopPercentChipStyle(getTopPercentColor(row.topPercent)).backgroundColor,
                      }"
                    ></div>
                  </div>
                </td>
                <td class="px-3 py-1.5 text-center">
                  <span
                    class="inline-flex min-w-[54px] justify-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
                    :style="resolveTopPercentChipStyle(getTopPercentColor(row.topPercent))"
                  >
                    {{ statNum(row.topPercent, 1, '%', preview) }}
                  </span>
                </td>
                <td class="px-3 py-1.5 text-center">
                  <span
                    class="inline-flex min-w-[46px] justify-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
                    :style="resolveDeviationChipStyle(getChipColor(row.deviation), row.deviation <= 55 && row.deviation > 38)"
                  >
                    {{ statNum(row.deviation, 1, '', preview) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UiCard>

      <!-- Ship comparison section -->
      <div class="mb-2 flex flex-wrap items-center gap-2">
        <IconFerry class="h-5 w-5 text-blue-500" />
        <span class="text-sm font-medium text-text-primary">{{ t('Database.艦娘の自分比較') }}</span>
        <div class="ml-auto inline-flex rounded-md border border-border-subtle bg-elevated p-0.5">
          <button
            v-for="u in ([{ v: true, k: '艦娘単位統合' }, { v: false, k: '改装形態別' }] as const)"
            :key="String(u.v)"
            type="button"
            :class="[
              'cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium transition-colors',
              deviationOrigMode === u.v ? 'bg-accent text-accent-foreground' : 'text-text-secondary hover:bg-subtle',
            ]"
            @click="deviationOrigMode = u.v"
          >
            {{ t(`Database.${u.k}`) }}
          </button>
        </div>
      </div>

      <div class="mb-5 grid grid-cols-1 gap-3 min-[960px]:grid-cols-2">
        <!-- 偏愛度 TOP10 -->
        <UiCard class="overflow-hidden" body-class="overflow-x-auto">
          <div class="flex items-center border-b border-border-subtle p-2">
            <span class="text-xs font-medium text-text-primary">{{ t('Database.偏愛度ランキング') }} TOP10</span>
            <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="shipComp.favorites.length <= 10" @click="openFullList('favorites')">
              {{ t('Database.さらに見る') }}
            </UiButton>
          </div>
          <table class="w-full border-collapse text-xs">
            <tbody class="divide-y divide-border-subtle/60">
              <tr
                v-for="(row, idx) in shipComp.favorites.slice(0, 10)"
                :key="`fav_${row.origId}`"
                class="cursor-pointer hover:bg-subtle/60"
                @click="emit('open-detail', { mode: 'orig', id: row.origId, level: row.maxLevel })"
              >
                <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                <td class="py-1 pr-0 pl-2">
                  <div class="flex items-center">
                    <div class="relative h-7 w-28 shrink-0">
                      <img :src="assetUrl(`img/ship/banner/${row.data.id}.png`)" alt="" draggable="false" loading="lazy" class="h-7 w-28 object-cover" />
                      <img v-if="row.ribbonCount > 0" :src="assetUrl('img/util/miiro_min.png')" alt="" :class="['pointer-events-none absolute bottom-0 h-7 w-[17px]', row.tasukiCount > 0 ? 'right-[15px]' : 'right-0']" />
                      <img v-if="row.tasukiCount > 0" :src="assetUrl('img/util/tasuki_min.png')" alt="" class="pointer-events-none absolute right-0 bottom-0 h-7 w-[17px]" />
                    </div>
                    <div class="ml-1.5 min-w-0">
                      <div class="max-w-[130px] truncate text-[11px] text-text-primary">{{ getShipName(row.data) }}</div>
                      <div class="flex flex-wrap gap-0.5">
                        <span
                          v-for="tag in formatFavoriteTags(row, true).slice(0, 4)"
                          :key="tag"
                          class="whitespace-nowrap rounded-[3px] bg-blue-500/16 px-1 text-[10px] text-blue-400"
                        >
                          {{ tag }}
                        </span>
                      </div>
                    </div>
                  </div>
                </td>
                <td class="whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-primary tabular-nums">{{ statNum(row.score, 1, '', preview) }}</td>
              </tr>
            </tbody>
          </table>
        </UiCard>

        <!-- 合算EXP TOP10 -->
        <UiCard class="overflow-hidden" body-class="overflow-x-auto">
          <div class="flex items-center border-b border-border-subtle p-2">
            <span class="text-xs font-medium text-text-primary">{{ t('Database.艦娘別合算EXP') }} TOP10</span>
            <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="shipComp.expRanking.length <= 10" @click="openFullList('expRanking')">
              {{ t('Database.さらに見る') }}
            </UiButton>
          </div>
          <table class="w-full border-collapse text-xs">
            <tbody class="divide-y divide-border-subtle/60">
              <tr
                v-for="(row, idx) in shipComp.expRanking.slice(0, 10)"
                :key="`exp_${row.origId}`"
                class="cursor-pointer hover:bg-subtle/60"
                @click="emit('open-detail', { mode: 'orig', id: row.origId, level: row.maxLevel })"
              >
                <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                <td class="py-1 pr-0 pl-2">
                  <div class="flex items-center">
                    <img :src="assetUrl(`img/ship/banner/${row.data.id}.png`)" alt="" draggable="false" loading="lazy" class="h-7 w-28 shrink-0 object-cover" />
                    <div class="ml-1.5 min-w-0">
                      <div class="max-w-[130px] truncate text-[11px] text-text-primary">{{ getShipName(row.data) }}</div>
                      <div class="text-[11px] leading-tight text-text-secondary tabular-nums">
                        Lv.{{ statNum(row.maxLevel, undefined, '', preview) }}<template v-if="!preview && row.count >= 2"> / {{ row.count }}{{ t('Database.隻') }}</template>
                      </div>
                    </div>
                  </div>
                </td>
                <td class="whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-primary tabular-nums">{{ statInt(row.totalExp, preview) }}</td>
              </tr>
            </tbody>
          </table>
        </UiCard>

        <!-- 艦娘Lv偏差値 TOP10 -->
        <UiCard class="overflow-hidden" body-class="overflow-x-auto">
          <div class="flex items-center border-b border-border-subtle p-2">
            <span class="text-xs font-medium text-text-primary">{{ t('Database.艦娘偏差値') }} TOP10</span>
            <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="shipComp.deviations.length <= 10" @click="openFullList('deviations')">
              {{ t('Database.さらに見る') }}
            </UiButton>
          </div>
          <table class="w-full border-collapse text-xs">
            <tbody class="divide-y divide-border-subtle/60">
              <tr
                v-for="(row, idx) in shipComp.deviations.slice(0, 10)"
                :key="`dev_${row.data.id}_${row.level}`"
                class="cursor-pointer hover:bg-subtle/60"
                @click="emit('open-detail', { mode: deviationOrigMode ? 'orig' : 'ship', id: deviationOrigMode ? row.origId : row.data.id, level: row.level })"
              >
                <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                <td class="py-1 pr-0 pl-2">
                  <div class="flex items-center">
                    <img :src="assetUrl(`img/ship/banner/${row.data.id}.png`)" alt="" draggable="false" loading="lazy" class="h-7 w-28 shrink-0 object-cover" />
                    <div class="ml-1.5 min-w-0">
                      <div class="max-w-[130px] truncate text-[11px] text-text-primary">{{ getShipName(row.data, !deviationOrigMode) }}</div>
                      <div class="invisible text-[11px] leading-tight" aria-hidden="true">&nbsp;</div>
                    </div>
                  </div>
                </td>
                <td class="whitespace-nowrap px-1 py-1 text-right text-[11px] text-text-primary tabular-nums">Lv.{{ statNum(row.level, undefined, '', preview) }}</td>
                <td class="px-2 py-1 text-right">
                  <span
                    class="inline-flex min-w-[42px] justify-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
                    :style="resolveDeviationChipStyle(row.color, row.isLight)"
                  >
                    {{ statNum(row.deviation, 1, '', preview) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </UiCard>

        <!-- 艦娘総EXP偏差値 TOP10 -->
        <UiCard class="overflow-hidden" body-class="overflow-x-auto">
          <div class="flex items-center border-b border-border-subtle p-2">
            <span class="text-xs font-medium text-text-primary">{{ t('Database.艦娘総EXP偏差値') }} TOP10</span>
            <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="shipComp.expDeviations.length <= 10" @click="openFullList('expDeviations')">
              {{ t('Database.さらに見る') }}
            </UiButton>
          </div>
          <div v-if="!shipComp.expDeviations.length" class="p-4 text-center text-[11px] text-text-secondary">{{ t('Database.データなし') }}</div>
          <table v-else class="w-full border-collapse text-xs">
            <tbody class="divide-y divide-border-subtle/60">
              <tr
                v-for="(row, idx) in shipComp.expDeviations.slice(0, 10)"
                :key="`edev_${row.data.id}_${row.origId}`"
                class="cursor-pointer hover:bg-subtle/60"
                @click="emit('open-detail', { mode: deviationOrigMode ? 'orig' : 'ship', id: deviationOrigMode ? row.origId : row.data.id, level: row.maxLevel })"
              >
                <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                <td class="py-1 pr-0 pl-2">
                  <div class="flex items-center">
                    <img :src="assetUrl(`img/ship/banner/${row.data.id}.png`)" alt="" draggable="false" loading="lazy" class="h-7 w-28 shrink-0 object-cover" />
                    <div class="ml-1.5 min-w-0">
                      <div class="max-w-[130px] truncate text-[11px] text-text-primary">{{ getShipName(row.data, !deviationOrigMode) }}</div>
                      <div class="text-[11px] leading-tight text-text-secondary tabular-nums">
                        Lv.{{ statNum(row.maxLevel, undefined, '', preview) }}<template v-if="!preview && row.count >= 2"> / {{ row.count }}{{ t('Database.隻') }}</template>
                      </div>
                    </div>
                  </div>
                </td>
                <td class="whitespace-nowrap px-1 py-1 text-right text-[11px] text-text-primary tabular-nums">{{ statInt(row.totalExp, preview) }}</td>
                <td class="px-2 py-1 text-right">
                  <span
                    class="inline-flex min-w-[42px] justify-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
                    :style="resolveDeviationChipStyle(row.color, row.isLight)"
                  >
                    {{ statNum(row.deviation, 1, '', preview) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </UiCard>

        <!-- レア着任艦 TOP10 -->
        <UiCard class="overflow-hidden" body-class="overflow-x-auto">
          <div class="flex items-center border-b border-border-subtle p-2">
            <span class="text-xs font-medium text-text-primary">{{ t('Database.レア着任艦') }} TOP10</span>
            <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="shipComp.rareOwned.length <= 10" @click="openFullList('rareShips')">
              {{ t('Database.さらに見る') }}
            </UiButton>
          </div>
          <table class="w-full border-collapse text-xs">
            <tbody class="divide-y divide-border-subtle/60">
              <tr
                v-for="(row, idx) in shipComp.rareOwned.slice(0, 10)"
                :key="`rs_${row.origId}`"
                class="cursor-pointer hover:bg-subtle/60"
                @click="emit('open-detail', { mode: 'orig', id: row.origId, level: row.maxLevel })"
              >
                <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                <td class="py-1 pr-0 pl-2">
                  <div class="flex items-center">
                    <img :src="assetUrl(`img/ship/banner/${row.data.id}.png`)" alt="" draggable="false" loading="lazy" class="h-7 w-28 shrink-0 object-cover" />
                    <div class="ml-1.5 max-w-[130px] truncate text-[11px] text-text-primary">{{ getShipName(row.data, !deviationOrigMode) }}</div>
                  </div>
                </td>
                <td class="whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-primary tabular-nums">{{ statNum(row.rate, 1, '%', preview) }}</td>
              </tr>
            </tbody>
          </table>
        </UiCard>

        <!-- 未着任の定番艦 TOP10 -->
        <UiCard class="overflow-hidden" body-class="overflow-x-auto">
          <div class="flex items-center border-b border-border-subtle p-2">
            <span class="text-xs font-medium text-text-primary">{{ t('Database.未着任の定番艦') }} TOP10</span>
            <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="shipComp.missingPopular.length <= 10" @click="openFullList('missingShips')">
              {{ t('Database.さらに見る') }}
            </UiButton>
          </div>
          <div v-if="!shipComp.missingPopular.length" class="p-4 text-center text-[11px] text-text-secondary">{{ t('Database.全艦着任済み') }}</div>
          <table v-else class="w-full border-collapse text-xs">
            <tbody class="divide-y divide-border-subtle/60">
              <tr
                v-for="(row, idx) in shipComp.missingPopular.slice(0, 10)"
                :key="`ms_${row.origId}`"
                class="cursor-pointer hover:bg-subtle/60"
                @click="emit('open-detail', { mode: 'orig', id: row.origId })"
              >
                <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                <td class="py-1 pr-0 pl-2">
                  <div class="flex items-center">
                    <img :src="assetUrl(`img/ship/banner/${row.data.id}.png`)" alt="" draggable="false" loading="lazy" class="h-7 w-28 shrink-0 object-cover" />
                    <div class="ml-1.5 max-w-[130px] truncate text-[11px] text-text-primary">{{ getShipName(row.data, !deviationOrigMode) }}</div>
                  </div>
                </td>
                <td class="whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-primary tabular-nums">{{ statNum(row.rate, 1, '%', preview) }}</td>
              </tr>
            </tbody>
          </table>
        </UiCard>
      </div>

      <!-- Item comparison section -->
      <template v-if="hasMyItems">
        <div class="mb-2 flex flex-wrap items-center gap-2">
          <IconWrench class="h-5 w-5 text-emerald-500" />
          <span class="text-sm font-medium text-text-primary">{{ t('Database.装備の自分比較') }}</span>
          <div class="ml-auto inline-flex rounded-md border border-border-subtle bg-elevated p-0.5">
            <button
              type="button"
              :class="[
                'cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium transition-colors',
                !itemUseTopCohort ? 'bg-accent text-accent-foreground' : 'text-text-secondary hover:bg-subtle',
              ]"
              @click="itemUseTopCohort = false"
            >
              {{ t('Database.全体基準') }}
            </button>
            <UiTooltip :text="topCohortTooltipText" side="bottom" open-on-tap>
              <button
                type="button"
                :class="[
                  'inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors',
                  itemUseTopCohort ? 'bg-accent text-accent-foreground' : 'text-text-secondary hover:bg-subtle',
                ]"
                @click="itemUseTopCohort = true"
              >
                <span>{{ t('Database.上位20%提督基準') }}</span>
                <IconHelpCircleOutline class="h-3.5 w-3.5" />
              </button>
            </UiTooltip>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 min-[960px]:grid-cols-2">
          <!-- 自慢のレア装備 TOP10 -->
          <UiCard class="overflow-hidden" body-class="overflow-x-auto">
            <div class="flex items-center border-b border-border-subtle p-2">
              <span class="text-xs font-medium text-text-primary">{{ t('Database.自慢のレア装備') }} TOP10</span>
              <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="itemComp.rareOwned.length <= 10" @click="openFullList('rareItems')">
                {{ t('Database.さらに見る') }}
              </UiButton>
            </div>
            <table class="w-full border-collapse text-xs">
              <tbody class="divide-y divide-border-subtle/60">
                <tr
                  v-for="(row, idx) in itemComp.rareOwned.slice(0, 10)"
                  :key="`ri_${row.data.id}`"
                  class="cursor-pointer hover:bg-subtle/60"
                  @click="emit('open-detail', { mode: 'item', id: row.data.id })"
                >
                  <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                  <td class="w-full max-w-0 overflow-hidden py-1 pr-0 pl-2">
                    <div class="flex min-w-0 items-center">
                      <img :src="assetUrl(`img/type/icon${row.data.iconTypeId}.png`)" alt="" draggable="false" loading="lazy" class="h-[26px] w-[26px] shrink-0 object-contain" />
                      <span class="ml-1.5 min-w-0 truncate text-[11px] text-text-primary">{{ getItemName(row.data) }}</span>
                    </div>
                  </td>
                  <td class="w-[1%] whitespace-nowrap px-1.5 py-1 text-right text-[11px] text-teal-400 tabular-nums">{{ formatRareItemOwned(row) }}</td>
                  <td class="w-[1%] whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-primary tabular-nums">{{ formatPercentRate(getRareItemRate(row)) }}</td>
                </tr>
              </tbody>
            </table>
          </UiCard>

          <!-- 自慢の★10装備 TOP10 -->
          <UiCard class="overflow-hidden" body-class="overflow-x-auto">
            <div class="flex items-center border-b border-border-subtle p-2">
              <span class="text-xs font-medium text-text-primary">{{ t('Database.自慢の★10装備') }} TOP10</span>
              <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="itemComp.rareMaxStar.length <= 10" @click="openFullList('rareMaxItems')">
                {{ t('Database.さらに見る') }}
              </UiButton>
            </div>
            <div v-if="!itemComp.rareMaxStar.length" class="p-4 text-center text-[11px] text-text-secondary">{{ t('Database.該当装備なし') }}</div>
            <table v-else class="w-full border-collapse text-xs">
              <tbody class="divide-y divide-border-subtle/60">
                <tr
                  v-for="(row, idx) in itemComp.rareMaxStar.slice(0, 10)"
                  :key="`rmx_${row.data.id}`"
                  class="cursor-pointer hover:bg-subtle/60"
                  @click="emit('open-detail', { mode: 'item', id: row.data.id })"
                >
                  <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                  <td class="w-full max-w-0 overflow-hidden py-1 pr-0 pl-2">
                    <div class="flex min-w-0 items-center">
                      <img :src="assetUrl(`img/type/icon${row.data.iconTypeId}.png`)" alt="" draggable="false" loading="lazy" class="h-[26px] w-[26px] shrink-0 object-contain" />
                      <span class="ml-1.5 min-w-0 truncate text-[11px] text-text-primary">{{ getItemName(row.data) }}</span>
                    </div>
                  </td>
                  <td class="w-[1%] whitespace-nowrap px-1.5 py-1 text-right text-[11px] text-text-primary tabular-nums">{{ preview ? '' : row.ownedMaxStarCount }}</td>
                  <td class="w-[1%] whitespace-nowrap px-2 py-1 text-right text-[11px] text-teal-400 tabular-nums">{{ formatPercentRate(getRareMaxStarRate(row)) }}</td>
                </tr>
              </tbody>
            </table>
          </UiCard>

          <!-- 未所持の定番装備 TOP10 -->
          <UiCard class="overflow-hidden" body-class="overflow-x-auto">
            <div class="flex items-center border-b border-border-subtle p-2">
              <span class="text-xs font-medium text-text-primary">{{ t('Database.未所持の定番装備') }} TOP10</span>
              <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="itemComp.missingPopular.length <= 10" @click="openFullList('missingItems')">
                {{ t('Database.さらに見る') }}
              </UiButton>
            </div>
            <div v-if="!itemComp.missingPopular.length" class="p-4 text-center text-[11px] text-text-secondary">{{ t('Database.該当装備なし') }}</div>
            <table v-else class="w-full border-collapse text-xs">
              <tbody class="divide-y divide-border-subtle/60">
                <tr
                  v-for="(row, idx) in itemComp.missingPopular.slice(0, 10)"
                  :key="`mi_${row.data.id}`"
                  class="cursor-pointer hover:bg-subtle/60"
                  @click="emit('open-detail', { mode: 'item', id: row.data.id })"
                >
                  <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                  <td class="w-full max-w-0 overflow-hidden py-1 pr-0 pl-2">
                    <div class="flex min-w-0 items-center">
                      <img :src="assetUrl(`img/type/icon${row.data.iconTypeId}.png`)" alt="" draggable="false" loading="lazy" class="h-[26px] w-[26px] shrink-0 object-contain" />
                      <span class="ml-1.5 min-w-0 truncate text-[11px] text-text-primary">{{ getItemName(row.data) }}</span>
                    </div>
                  </td>
                  <td class="w-[1%] whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-primary tabular-nums">{{ formatPercentRate(row.gap) }}</td>
                </tr>
              </tbody>
            </table>
          </UiCard>

          <!-- 改修おすすめ装備 TOP10 -->
          <UiCard class="overflow-hidden" body-class="overflow-x-auto">
            <div class="flex items-center border-b border-border-subtle p-2">
              <span class="text-xs font-medium text-text-primary">{{ t('Database.改修おすすめ装備') }} TOP10</span>
              <UiButton variant="secondary" size="xs" class="ml-auto" :disabled="itemComp.underRemodeled.length <= 10" @click="openFullList('underRemodeled')">
                {{ t('Database.さらに見る') }}
              </UiButton>
            </div>
            <div v-if="!itemComp.underRemodeled.length" class="p-4 text-center text-[11px] text-text-secondary">{{ t('Database.該当装備なし') }}</div>
            <table v-else class="w-full border-collapse text-xs">
              <tbody class="divide-y divide-border-subtle/60">
                <tr
                  v-for="(row, idx) in itemComp.underRemodeled.slice(0, 10)"
                  :key="`ur_${row.data.id}`"
                  class="cursor-pointer hover:bg-subtle/60"
                  @click="emit('open-detail', { mode: 'item', id: row.data.id })"
                >
                  <td v-if="!isMobile" class="w-[30px] py-1 pr-0 pl-2 text-right text-[11px] text-text-secondary tabular-nums">{{ statNum(idx + 1, undefined, '', preview) }}</td>
                  <td class="w-full max-w-0 overflow-hidden py-1 pr-0 pl-2">
                    <div class="flex min-w-0 items-center">
                      <img :src="assetUrl(`img/type/icon${row.data.iconTypeId}.png`)" alt="" draggable="false" loading="lazy" class="h-[26px] w-[26px] shrink-0 object-contain" />
                      <span class="ml-1.5 min-w-0 truncate text-[11px] text-text-primary">{{ getItemName(row.data) }}</span>
                    </div>
                  </td>
                  <td class="w-[1%] whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-primary tabular-nums">
                    <template v-if="!preview">{{ getUnderRemodeledTargetText(row) }}</template>
                  </td>
                </tr>
              </tbody>
            </table>
          </UiCard>
        </div>
      </template>
    </template>

    <CarteFullListDialog
      v-model:open="fullListDialog"
      :title="fullListTitle"
      :columns="fullListColumns"
      :rows="fullRows"
      @open-detail="emit('open-detail', $event)"
    />

    <AdmiralCarteShareDialog
      v-model:open="cardDialog"
      v-model:flagship-orig-id="selectedFlagshipOrigId"
      :analyze-result="analyzeResult"
      :profile="profile"
      :favorites="shipComp.favorites"
      :exp-ranking="shipComp.expRanking"
      :orig-groups="origGroups"
      :selected-title-ids="selectedCardTitleIds"
      :proud-picks="cardProudItems"
      :proud-rows="cardProudRows"
      :radar-six-labels="radarSixLabels"
      :ship-type-labels="shipTypeLabels"
      :is-not-japanese="isNotJapanese"
      :get-ship-name="getShipName"
      :get-item-name="getItemName"
      :get-title-text="getTitleText"
      :get-title-reason="getTitleReason"
      :format-favorite-tags="formatFavoriteTags"
      @toggle-title="toggleCardTitle"
      @update:proud-picks="handleUpdateProudPicks"
      @open-proud-dialog="restoreCardProudItems"
    />
  </div>
</template>

<style scoped>
.carte-hero-card {
  position: relative;
}
.hero-bg-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
</style>
