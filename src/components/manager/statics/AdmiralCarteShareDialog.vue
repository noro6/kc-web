<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  DialogContent,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconClose from '~icons/mdi/close';
import IconContentCopy from '~icons/mdi/content-copy';
import IconDownload from '~icons/mdi/download';
import IconImageOutline from '~icons/mdi/image-outline';
import IconMagnify from '~icons/mdi/magnify';
import IconMagnifyPlusOutline from '~icons/mdi/magnify-plus-outline';
import IconMedalOutline from '~icons/mdi/medal-outline';
import IconStarOutline from '~icons/mdi/star-outline';
import Convert from '@/classes/convert';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ItemMaster from '@/classes/item/itemMaster';
import type { AnalyzeResultV2 } from '@/classes/saveData/userStockShare';
import type { CardProudItemPick } from '@/classes/siteSetting';
import type {
  AdmiralProfileResult,
  AdmiralTitleBadge,
  FavoriteShipRow,
  OverallMetricComparison,
  ShipExpRankingRow,
} from '@/classes/fleet/fleetStaticsHelper';
import { StaticsRadarChart, type StaticsRadarDataset } from '@/components/charts';
import { UiButton, UiDialog, UiInput, UiPopover } from '@/components/ui';
import { captureElement } from '@/lib/captureElement';
import {
  CARD_THEME_ORDER,
  CARD_THEMES,
  formatMetricValue,
  getRankMedalColor,
  getTitleAccentHex,
  getTitleMedalStyle,
  getTopPercentHex,
  groupAdmiralTitles,
  resolveDefaultCardTheme,
  type CardThemeKey,
  type CardThemePalette,
} from '@/lib/staticsUiHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import CarteProudItemDialog, { type CardProudItemRow } from './CarteProudItemDialog.vue';
import CarteTitleSelectDialog from './CarteTitleSelectDialog.vue';

interface Props {
  open: boolean;
  analyzeResult: AnalyzeResultV2;
  profile: AdmiralProfileResult;
  favorites: readonly FavoriteShipRow[];
  expRanking: readonly ShipExpRankingRow[];
  origGroups: Map<number, ShipMaster[]>;
  selectedTitleIds: readonly string[];
  proudPicks: readonly CardProudItemPick[];
  proudRows: readonly CardProudItemRow[];
  radarSixLabels: readonly string[];
  shipTypeLabels: readonly string[];
  isNotJapanese: boolean;
  getShipName: (ship: ShipMaster, withFormSuffix?: boolean) => string;
  getItemName: (item: ItemMaster) => string;
  getTitleText: (badge: AdmiralTitleBadge) => string;
  getTitleReason: (badge: AdmiralTitleBadge) => string;
  formatFavoriteTags: (row: FavoriteShipRow, includeLevel?: boolean) => string[];
}

const props = defineProps<Props>();
const selectedFlagshipOrigId = defineModel<number | null>('flagshipOrigId', { default: null });

const emit = defineEmits<{
  'update:open': [value: boolean];
  'toggle-title': [id: string];
  'update:proud-picks': [picks: CardProudItemPick[]];
  'open-proud-dialog': [];
}>();

const { t } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const cardTheme = ref<CardThemeKey>(
  resolveDefaultCardTheme(settingStore.setting.themeColor, settingStore.setting.themeMode),
);

watch(
  () => resolveDefaultCardTheme(settingStore.setting.themeColor, settingStore.setting.themeMode),
  (theme) => {
    cardTheme.value = theme;
  },
);
const flagshipSearchOpen = ref(false);
const flagshipSearchQuery = ref('');
const flagshipImgFallback = ref(false);
const customAdmiralName = ref('');
const expandCardFavorites = ref(false);

const cardTitleDialogOpen = ref(false);
const proudItemDialogOpen = ref(false);

const captureRef = ref<HTMLDivElement | null>(null);
const capturing = ref(false);
const copying = ref(false);
const expanding = ref(false);
const expandedCardDialog = ref(false);
const expandedCardUrl = ref('');
const copyStatusText = ref('');
const copyStatusError = ref(false);

const cardThemeOptions = computed<CardThemePalette[]>(() => CARD_THEME_ORDER.map((k) => CARD_THEMES[k]));
const activeTheme = computed<CardThemePalette>(() => CARD_THEMES[cardTheme.value] || CARD_THEMES.naval);

const cardRootStyle = computed<Record<string, string>>(() => ({
  background: activeTheme.value.bg,
  backgroundColor: activeTheme.value.bgColor,
  borderColor: activeTheme.value.border,
  color: activeTheme.value.textPrimary,
}));

const cardGridBgStyle = computed<Record<string, string>>(() => {
  const line = activeTheme.value.gridLine;
  return {
    backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
  };
});

const trimmedAdmiralName = computed(() => customAdmiralName.value.trim());
const cardFavoriteLimit = computed(() => (expandCardFavorites.value ? 8 : 3));
const cardFavoriteRows = computed(() => props.favorites.slice(0, cardFavoriteLimit.value));
const cardFavoriteTitleRank = computed(() =>
  cardFavoriteRows.value.length > 0 ? cardFavoriteRows.value.length : cardFavoriteLimit.value,
);
const canExportCard = computed(() => expandCardFavorites.value || props.proudRows.length > 0);
const canCopyImage = computed(
  () => typeof ClipboardItem !== 'undefined' && typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.write),
);

const cardDateLabel = computed(() => (props.analyzeResult.updatedAt || '').split(' ')[0] || '');
const cardPeriodLabel = computed(() => {
  if (props.analyzeResult.period === '365d') return 'LAST 365D';
  if (props.analyzeResult.period === '180d') return 'LAST 180D';
  return '';
});

const cardBadges = computed(() => {
  const selected = new Set(props.selectedTitleIds);
  return props.profile.titles.filter((b) => selected.has(b.id)).slice(0, 4);
});

const cardTitleGroups = computed(() => groupAdmiralTitles(props.profile.titles));

const cardKpis = computed<OverallMetricComparison[]>(() => {
  const secondKey = props.analyzeResult.overall.lv99PlusCount ? 'lv99PlusCount' : 'shipTotal';
  const fourthKey = props.profile.hasItemData ? 'itemRemodelStars' : 'marriageTotal';
  return ['totalExp', secondKey, 'exSlotTotal', fourthKey]
    .map((k) => props.profile.metrics.find((m) => m.key === k))
    .filter((v): v is OverallMetricComparison => Boolean(v));
});

const cardSummaryStrip = computed(() => {
  const mMap = new Map(props.profile.metrics.map((m) => [m.key, m]));
  const pick = (key: string, labelKey: string) => {
    const found = mMap.get(key);
    if (!found) return null;
    return {
      label: String(t(`Database.${labelKey}`)),
      value: formatMetricValue(found.value, found.decimals, found.unit),
    };
  };
  return [
    pick('shipTotal', '合計艦娘数'),
    pick('marriageTotal', 'ケッコン艦'),
    pick('avgLevel', '艦隊平均Lv') || pick('uniqueOrigCount', '着任艦娘数'),
    pick('blueprints', '改装設計図消費数'),
  ].filter((v): v is { label: string; value: string } => Boolean(v));
});

const flagshipSelectItems = computed(() => {
  const items: { origId: number; label: string; searchText: string }[] = [];
  const seen = new Set<number>();

  const pushEntry = (origId: number, master: ShipMaster, maxLevel: number, idx: number | null) => {
    if (seen.has(origId)) return;
    seen.add(origId);
    const displayName = props.getShipName(master);
    const rankPrefix = idx !== null ? `#${idx + 1} ` : '';
    const forms = props.origGroups.get(origId) || [master];
    const searchTerms = [displayName.toLowerCase()];
    for (let j = 0; j < forms.length; j += 1) {
      const f = forms[j];
      searchTerms.push(f.name.toLowerCase());
      searchTerms.push(props.getShipName(f).toLowerCase());
      if (f.yomi) searchTerms.push(f.yomi.toLowerCase());
    }
    items.push({
      origId,
      label: `${rankPrefix}${displayName} (Lv.${maxLevel})`,
      searchText: searchTerms.join(' '),
    });
  };

  for (let i = 0; i < props.favorites.length; i += 1) {
    const f = props.favorites[i];
    pushEntry(f.origId, f.data, f.maxLevel, i);
  }
  for (let i = 0; i < props.expRanking.length; i += 1) {
    const e = props.expRanking[i];
    pushEntry(e.origId, e.data, e.maxLevel, null);
  }
  return items;
});

const filteredFlagshipItems = computed(() => {
  const q = flagshipSearchQuery.value.trim().toLowerCase();
  if (!q) return flagshipSelectItems.value;
  return flagshipSelectItems.value.filter((it) => it.searchText.includes(q) || it.label.toLowerCase().includes(q));
});

const selectedFlagshipLabel = computed(() => {
  if (!selectedFlagshipOrigId.value) return '';
  return flagshipSelectItems.value.find((it) => it.origId === selectedFlagshipOrigId.value)?.label || '';
});

const isDefaultFlagship = computed(() => {
  if (!selectedFlagshipOrigId.value) return true;
  return props.favorites[0]?.origId === selectedFlagshipOrigId.value;
});

const flagshipDisplay = computed(() => {
  const favList = props.favorites;
  const expList = props.expRanking;
  if (!favList.length && !expList.length) return null;

  if (selectedFlagshipOrigId.value) {
    const pickedFav = favList.find((f) => f.origId === selectedFlagshipOrigId.value);
    if (pickedFav) {
      return {
        master: pickedFav.data,
        name: props.getShipName(pickedFav.data),
        maxLevel: pickedFav.maxLevel,
        score: pickedFav.score,
        tags: props.formatFavoriteTags(pickedFav, false),
      };
    }
    const pickedExp = expList.find((e) => e.origId === selectedFlagshipOrigId.value);
    if (pickedExp) {
      return {
        master: pickedExp.data,
        name: props.getShipName(pickedExp.data),
        maxLevel: pickedExp.maxLevel,
        score: 0,
        tags: pickedExp.count >= 2 ? [`${pickedExp.count}${t('Database.隻')}`] : [],
      };
    }
  }

  const fallback = favList[0];
  if (fallback) {
    return {
      master: fallback.data,
      name: props.getShipName(fallback.data),
      maxLevel: fallback.maxLevel,
      score: fallback.score,
      tags: props.formatFavoriteTags(fallback, false),
    };
  }
  const topExp = expList[0];
  return {
    master: topExp.data,
    name: props.getShipName(topExp.data),
    maxLevel: topExp.maxLevel,
    score: 0,
    tags: [],
  };
});

watch(
  () => flagshipDisplay.value?.master.id,
  (nextId, prevId) => {
    if (nextId !== prevId) flagshipImgFallback.value = false;
  },
);

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      expandedCardDialog.value = false;
      cardTitleDialogOpen.value = false;
      proudItemDialogOpen.value = false;
      flagshipSearchOpen.value = false;
    } else {
      copyStatusText.value = '';
      copyStatusError.value = false;
    }
  },
);

const flagshipImgSrc = computed(() => {
  if (!flagshipDisplay.value) return '';
  const { id } = flagshipDisplay.value.master;
  return assetUrl(flagshipImgFallback.value ? `img/ship/card/${id}.png` : `img/ship/character_up/${id}.png`);
});

const cardRadarSixDatasets = computed<StaticsRadarDataset[]>(() => [
  {
    label: String(t('Database.あなたのデータ')),
    data: props.profile.radarSixUser,
    borderColor: activeTheme.value.radarLine,
    backgroundColor: activeTheme.value.radarFill,
    pointRadius: 3,
  },
  {
    label: String(t('Database.サーバー中央値')),
    data: props.profile.radarSixMedian,
    borderColor: activeTheme.value.radarMedColor,
    backgroundColor: activeTheme.value.radarMedFill,
    borderDash: [4, 4],
    pointRadius: 1.5,
  },
  {
    label: String(t('Database.上位10%ライン')),
    data: props.profile.radarSixTop10,
    borderColor: activeTheme.value.radarTop10Color,
    backgroundColor: activeTheme.value.radarTop10Fill,
    borderDash: [2, 3],
    pointRadius: 1.5,
  },
]);

const cardTopShipTypes = computed(() => {
  const rows = props.profile.shipTypeUserShares.map((userShare, idx) => ({
    idx,
    label: props.shipTypeLabels[idx] || '',
    userShare,
    serverShare: props.profile.shipTypeServerShares[idx] || 0,
  }));
  rows.sort((a, b) => b.userShare - a.userShare);
  const top3 = rows.slice(0, 3);
  const maxShare = Math.max(25, ...top3.map((r) => r.userShare));
  return top3.map((r) => ({
    ...r,
    barPct: Math.min(100, Math.round((100 * r.userShare) / maxShare)),
  }));
});

function formatFavoriteCardMeta(fav: FavoriteShipRow): string {
  const parts: string[] = [];
  if (fav.count >= 2) {
    parts.push(`${fav.count}${t('Database.隻')}`);
    parts.push(`${t('Database.総Lv')}.${fav.totalLevel.toLocaleString()}`);
  }
  if (fav.totalLuck >= 3) parts.push(`${t('Common.運')}+${fav.totalLuck}`);
  if (fav.totalAsw > 0) parts.push(`${t('Common.対潜')}+${fav.totalAsw}`);
  if (!parts.length && fav.totalHp > 0) parts.push(`${t('Common.耐久')}+${fav.totalHp}`);
  return parts.join(' · ');
}

function proudItemStarText(it: CardProudItemRow): string {
  return `★${it.remodel}`;
}

function proudItemCountText(it: CardProudItemRow): string {
  return `x${it.ownedCount}`;
}

function proudItemTotalText(it: CardProudItemRow): string {
  const prefix = String(t('Database.自慢装備全所持接頭'));
  return `${prefix} x${it.ownedTotal}`;
}

function onFlagshipImgError(): void {
  if (!flagshipImgFallback.value) flagshipImgFallback.value = true;
}

function selectFlagship(origId: number | null): void {
  selectedFlagshipOrigId.value = origId;
  flagshipSearchOpen.value = false;
  flagshipSearchQuery.value = '';
}

watch(flagshipSearchOpen, (isOpen) => {
  if (!isOpen) flagshipSearchQuery.value = '';
});

function handleFlagshipSearchEnter(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229 || !flagshipSearchQuery.value.trim()) return;
  const first = filteredFlagshipItems.value[0];
  if (first) selectFlagship(first.origId);
}

function openProudDialog(): void {
  emit('open-proud-dialog');
  proudItemDialogOpen.value = true;
}

function waitForImages(root: HTMLElement, timeoutMs = 3000): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img')).filter((img) => !img.complete);
  if (!imgs.length) return Promise.resolve();
  return new Promise((resolve) => {
    let remaining = imgs.length;
    const timer = window.setTimeout(resolve, timeoutMs);
    const done = (): void => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearTimeout(timer);
        resolve();
      }
    };
    for (let i = 0; i < imgs.length; i += 1) {
      imgs[i].addEventListener('load', done, { once: true });
      imgs[i].addEventListener('error', done, { once: true });
    }
  });
}

async function renderCardCanvas(): Promise<HTMLCanvasElement | null> {
  await nextTick();
  const el = captureRef.value;
  if (!el) return null;
  await waitForImages(el);
  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, 80);
  });
  return captureElement(el, { scale: 2 });
}

async function captureCarteCard(): Promise<void> {
  if (!canExportCard.value) return;
  capturing.value = true;
  try {
    const canvas = await renderCardCanvas();
    if (!canvas) return;
    const link = document.createElement('a');
    const ext = settingStore.setting.imageType === 'jpg' ? 'jpg' : 'png';
    link.href = canvas.toDataURL(ext === 'png' ? 'image/png' : 'image/jpeg');
    link.download = `fleet_statics_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${ext}`;
    link.click();
  } finally {
    capturing.value = false;
  }
}

async function copyCarteCard(): Promise<void> {
  if (!canExportCard.value || !canCopyImage.value) return;
  copying.value = true;
  copyStatusText.value = '';
  copyStatusError.value = false;
  try {
    const canvas = await renderCardCanvas();
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
    if (!blob) throw new Error('blob_failed');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    copyStatusText.value = String(t('Database.画像をコピーしました'));
  } catch {
    copyStatusError.value = true;
    copyStatusText.value = String(t('Database.画像コピー失敗'));
  } finally {
    copying.value = false;
  }
}

function revokeExpandedCardUrl(): void {
  if (expandedCardUrl.value && expandedCardUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(expandedCardUrl.value);
  }
  expandedCardUrl.value = '';
}

async function openExpandedCard(): Promise<void> {
  if (!canExportCard.value) return;
  expanding.value = true;
  try {
    const canvas = await renderCardCanvas();
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
    if (!props.open) return;
    const nextUrl = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
    revokeExpandedCardUrl();
    expandedCardUrl.value = nextUrl;
    expandedCardDialog.value = true;
  } finally {
    expanding.value = false;
  }
}

onBeforeUnmount(() => {
  revokeExpandedCardUrl();
});
</script>

<template>
  <UiDialog
    :open="props.open"
    hide-header
    :title="t('Database.統計カード出力')"
    body-class="flex max-h-[92vh] flex-col overflow-hidden p-0"
    class="w-[min(98vw,1020px)] max-w-none overflow-hidden"
    @update:open="emit('update:open', $event)"
  >
    <div class="flex max-h-[92vh] flex-col">
      <!-- Header -->
      <div class="flex shrink-0 items-center border-b border-border-subtle px-3 py-2">
        <IconImageOutline class="mr-1.5 h-4 w-4 text-accent" />
        <span class="text-sm font-medium text-text-primary">{{ t('Database.統計カード出力') }}</span>
        <UiButton
          variant="ghost"
          size="icon"
          class="ml-auto h-7 w-7 shrink-0"
          aria-label="閉じる"
          @click="emit('update:open', false)"
        >
          <IconClose class="h-4 w-4" />
        </UiButton>
      </div>

      <!-- Controls bar -->
      <div class="shrink-0 border-b border-border-subtle bg-subtle/40 p-3">
        <!-- Theme row -->
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="mr-1 text-[11px] text-text-secondary">{{ t('Database.カードテーマ') }}</span>
          <button
            v-for="th in cardThemeOptions"
            :key="`th_${th.key}`"
            type="button"
            :class="[
              'inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded border px-2 text-[11px] font-medium transition-colors',
              cardTheme === th.key
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-border-subtle bg-surface text-text-primary hover:bg-subtle',
            ]"
            @click="cardTheme = th.key"
          >
            <span
              class="inline-block h-[11px] w-[11px] shrink-0 rounded-full border-2"
              :style="{ backgroundColor: th.swatchBg, borderColor: th.swatchAccent }"
            ></span>
            <span>{{ t(`Database.${th.labelKey}`) }}</span>
          </button>
        </div>

        <!-- Inputs row -->
        <div class="mt-2 flex flex-wrap items-center gap-3">
          <!-- Flagship searchable combobox -->
          <div class="w-[240px] max-w-full">
            <UiPopover v-model:open="flagshipSearchOpen" align="start" class="w-[280px] p-1.5">
              <template #trigger>
                <button
                  type="button"
                  class="flex h-9 w-full cursor-pointer items-center justify-between gap-1.5 rounded-md border border-border-subtle bg-elevated px-2.5 text-left text-xs text-text-primary hover:border-border-strong"
                >
                  <span :class="selectedFlagshipLabel ? 'truncate text-text-primary' : 'truncate text-text-muted'">
                    {{ selectedFlagshipLabel || t('Database.看板艦') }}
                  </span>
                  <div class="flex shrink-0 items-center gap-0.5">
                    <span
                      v-if="selectedFlagshipOrigId !== null"
                      role="button"
                      tabindex="0"
                      :aria-label="t('Common.リセット')"
                      class="rounded p-0.5 text-text-muted hover:bg-subtle hover:text-text-primary"
                      @click.stop="selectFlagship(null)"
                      @keydown.enter.stop="selectFlagship(null)"
                    >
                      <IconClose class="h-3.5 w-3.5" />
                    </span>
                    <IconChevronDown class="h-3.5 w-3.5 text-text-muted" />
                  </div>
                </button>
              </template>
              <div class="flex flex-col gap-1.5">
                <div class="relative">
                  <IconMagnify class="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                  <UiInput
                    v-model="flagshipSearchQuery"
                    :placeholder="t('Database.看板艦')"
                    class="pl-7"
                    @keydown.enter="handleFlagshipSearchEnter"
                  />
                </div>
                <div class="max-h-56 overflow-y-auto">
                  <div v-if="!filteredFlagshipItems.length" class="px-2 py-3 text-center text-xs text-text-muted">
                    {{ t('UI.データがありません') }}
                  </div>
                  <button
                    v-for="item in filteredFlagshipItems"
                    :key="`fs_${item.origId}`"
                    type="button"
                    :class="[
                      'flex w-full cursor-pointer items-center rounded px-2 py-1.5 text-left text-xs hover:bg-subtle',
                      selectedFlagshipOrigId === item.origId ? 'bg-accent-soft font-medium text-accent' : 'text-text-primary',
                    ]"
                    @click="selectFlagship(item.origId)"
                  >
                    <span class="truncate">{{ item.label }}</span>
                  </button>
                </div>
              </div>
            </UiPopover>
          </div>

          <!-- Admiral name -->
          <div class="relative w-[260px] max-w-full">
            <UiInput
              v-model="customAdmiralName"
              maxlength="24"
              :placeholder="t('Database.提督名任意')"
              class="h-9 pr-7"
            />
            <button
              v-if="customAdmiralName"
              type="button"
              class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
              aria-label="クリア"
              @click="customAdmiralName = ''"
            >
              <IconClose class="h-3.5 w-3.5" />
            </button>
          </div>

          <UiButton
            v-if="props.profile.titles.length"
            variant="outline"
            size="md"
            class="h-9 border-accent/60 text-accent"
            @click="cardTitleDialogOpen = true"
          >
            <IconMedalOutline class="h-4 w-4" />
            <span>{{ t('Database.カード表示称号変更') }}</span>
            <span class="text-[11px] tabular-nums">({{ cardBadges.length }}/4)</span>
          </UiButton>

          <UiButton
            variant="outline"
            size="md"
            class="h-9 border-accent/60 text-accent"
            @click="openProudDialog"
          >
            <IconStarOutline class="h-4 w-4" />
            <span>{{ t('Database.自慢装備選択') }}</span>
            <span class="text-[11px] tabular-nums">({{ props.proudRows.length }}/3)</span>
          </UiButton>
        </div>

        <label class="mt-2 inline-flex cursor-pointer items-center gap-2 text-[13px] text-text-primary">
          <input v-model="expandCardFavorites" type="checkbox" class="h-4 w-4 accent-blue-500" />
          <span>{{ t('Database.カード偏愛度拡張') }}</span>
        </label>
      </div>

      <!-- Card preview scroll area -->
      <div class="flex-1 overflow-auto p-3">
        <div
          id="admiral-carte-capture"
          ref="captureRef"
          class="share-card"
          :style="cardRootStyle"
        >
          <div class="card-grid-bg" :style="cardGridBgStyle"></div>
          <div class="corner-bracket corner-tl" :style="{ borderColor: activeTheme.accent }"></div>
          <div class="corner-bracket corner-tr" :style="{ borderColor: activeTheme.accent }"></div>
          <div class="corner-bracket corner-bl" :style="{ borderColor: activeTheme.accent }"></div>
          <div class="corner-bracket corner-br" :style="{ borderColor: activeTheme.accent }"></div>

          <!-- Card header -->
          <div class="share-card-header" :style="{ borderBottomColor: activeTheme.border }">
            <div class="share-card-head-left">
              <div class="share-card-eyebrow" :style="{ color: activeTheme.accent }">
                ADMIRAL FLEET STATISTICAL DOSSIER<template v-if="cardDateLabel"> // {{ cardDateLabel }}</template><template v-if="cardPeriodLabel"> // {{ cardPeriodLabel }}</template>
              </div>
              <div class="share-card-title-row">
                <span class="share-card-title" :style="{ color: activeTheme.textPrimary }">
                  {{ trimmedAdmiralName || 'ADMIRAL FLEET STATISTICS ' }}
                </span>
                <span v-if="trimmedAdmiralName" class="share-card-title-sub" :style="{ color: activeTheme.textMuted }">
                  // ADMIRAL FLEET STATISTICS
                </span>
              </div>
            </div>
            <div v-if="cardBadges.length" class="share-card-badges">
              <span
                v-for="badge in cardBadges"
                :key="`sb_${badge.id}`"
                class="share-badge"
                :style="getTitleMedalStyle(badge.color, activeTheme.isLight, activeTheme.textPrimary)"
              >
                <span
                  class="medal-dot"
                  :style="{ backgroundColor: getTitleAccentHex(badge.color, activeTheme.isLight) }"
                ></span>
                <span>{{ props.getTitleText(badge) }}</span>
              </span>
            </div>
          </div>

          <!-- 3-column body -->
          <div class="share-card-body">
            <!-- Left: Flagship -->
            <div
              v-if="flagshipDisplay"
              class="flagship-panel"
              :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
            >
              <div class="flagship-frame" :style="{ background: activeTheme.flagshipFrameBg }">
                <img
                  :src="flagshipImgSrc"
                  width="214"
                  :height="flagshipImgFallback ? 294 : 320"
                  class="flagship-card-img"
                  crossorigin="anonymous"
                  alt=""
                  @error="onFlagshipImgError"
                />
                <div
                  class="flagship-tag"
                  :style="{ borderColor: activeTheme.accent, color: activeTheme.accent, backgroundColor: activeTheme.pillBg }"
                >
                  {{ isDefaultFlagship ? '#1 FAVORITE' : 'FLAGSHIP' }}
                </div>
                <div class="flagship-fade" :style="{ background: activeTheme.flagshipFade }"></div>
              </div>
              <div class="flagship-plate">
                <div class="flex items-center justify-between">
                  <span class="flagship-name" :style="{ color: activeTheme.textPrimary }">{{ flagshipDisplay.name }}</span>
                  <span
                    class="flagship-lv-pill tabular-nums"
                    :style="{ borderColor: activeTheme.accent, color: activeTheme.accent, backgroundColor: activeTheme.pillBg }"
                  >
                    Lv.{{ flagshipDisplay.maxLevel }}
                  </span>
                </div>
                <div class="flagship-tags-row">
                  <span
                    v-for="tag in flagshipDisplay.tags.slice(0, 4)"
                    :key="`ft_${tag}`"
                    class="flagship-mini-tag"
                    :style="{ backgroundColor: activeTheme.tagBg, color: activeTheme.tagText }"
                  >
                    {{ tag }}
                  </span>
                </div>
                <div class="flagship-foot-row">
                  <span :style="{ color: activeTheme.textMuted }">{{ t('Database.偏愛度ランキング') }}</span>
                  <span class="flagship-score-val tabular-nums" :style="{ color: activeTheme.accent }">
                    {{ flagshipDisplay.score.toFixed(1) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Center: KPI 2x2 + summary strip + lists -->
            <div class="share-center-col">
              <div class="share-kpi-list">
                <div
                  v-for="kpi in cardKpis"
                  :key="`sk_${kpi.key}`"
                  class="share-kpi-item"
                  :style="{
                    background: activeTheme.panelBg,
                    borderColor: activeTheme.border,
                    borderLeftColor: getTopPercentHex(kpi.topPercent, activeTheme.isLight),
                  }"
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="share-kpi-label" :style="{ color: activeTheme.textMuted }">{{ t(`Database.${kpi.titleKey}`) }}</span>
                    <span
                      class="share-kpi-top tabular-nums"
                      :style="{ color: getTopPercentHex(kpi.topPercent, activeTheme.isLight) }"
                    >
                      TOP {{ kpi.topPercent.toFixed(1) }}%
                    </span>
                  </div>
                  <div class="share-kpi-val tabular-nums" :style="{ color: activeTheme.textPrimary }">
                    {{ formatMetricValue(kpi.value, kpi.decimals, kpi.unit) }}
                  </div>
                  <div class="share-kpi-bar-track" :style="{ backgroundColor: activeTheme.trackBg }">
                    <div
                      class="share-kpi-bar-fill"
                      :style="{ width: `${kpi.percentile}%`, backgroundColor: getTopPercentHex(kpi.topPercent, activeTheme.isLight) }"
                    ></div>
                  </div>
                </div>
              </div>

              <div
                class="share-summary-strip"
                :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
              >
                <div v-for="cell in cardSummaryStrip" :key="`cs_${cell.label}`" class="summary-strip-cell">
                  <span class="strip-label" :style="{ color: activeTheme.textMuted }">{{ cell.label }}</span>
                  <span class="strip-val tabular-nums" :style="{ color: activeTheme.accent }">{{ cell.value }}</span>
                </div>
              </div>

              <div
                :class="['share-list-panel', expandCardFavorites && 'share-list-panel-expanded']"
                :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
              >
                <div class="share-section-title" :style="{ color: activeTheme.accent }">
                  {{ t('Database.偏愛度ランキング') }} TOP {{ cardFavoriteTitleRank }}
                </div>
                <div class="share-list-rows">
                  <div v-for="(fav, idx) in cardFavoriteRows" :key="`sf_${fav.origId}`" class="share-ship-row">
                    <span
                      class="share-rank tabular-nums"
                      :style="{ color: getRankMedalColor(idx, activeTheme.isLight, activeTheme.textMuted) }"
                    >
                      #{{ idx + 1 }}
                    </span>
                    <div class="share-banner-wrap">
                      <img
                        :src="assetUrl(`img/ship/banner/${fav.data.id}.png`)"
                        height="20"
                        width="80"
                        class="share-banner-img"
                        crossorigin="anonymous"
                        alt=""
                      />
                      <img
                        v-if="fav.ribbonCount > 0"
                        :src="assetUrl('img/util/miiro_min.png')"
                        height="20"
                        width="12"
                        :class="['share-sp-item-img', fav.tasukiCount > 0 && 'shifted-left']"
                        crossorigin="anonymous"
                        alt=""
                      />
                      <img
                        v-if="fav.tasukiCount > 0"
                        :src="assetUrl('img/util/tasuki_min.png')"
                        height="20"
                        width="12"
                        class="share-sp-item-img"
                        crossorigin="anonymous"
                        alt=""
                      />
                    </div>
                    <span class="share-name">{{ props.getShipName(fav.data) }}</span>
                    <span v-if="formatFavoriteCardMeta(fav)" class="share-count-sub tabular-nums" :style="{ color: activeTheme.textMuted }">
                      {{ formatFavoriteCardMeta(fav) }}
                    </span>
                    <span class="share-meta tabular-nums" :style="{ color: activeTheme.accent }">Lv.{{ fav.maxLevel }}</span>
                  </div>
                </div>
              </div>

              <div
                v-if="!expandCardFavorites"
                class="share-list-panel"
                :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
              >
                <div class="share-section-title" :style="{ color: activeTheme.accent }">
                  {{ t('Database.自慢の装備') }}
                </div>
                <div v-if="props.proudRows.length" class="share-list-rows">
                  <div v-for="(it, idx) in props.proudRows" :key="`si_${it.id}_${it.remodel}`" class="share-item-row">
                    <span
                      class="share-rank tabular-nums"
                      :style="{ color: getRankMedalColor(idx, activeTheme.isLight, activeTheme.textMuted) }"
                    >
                      #{{ idx + 1 }}
                    </span>
                    <img
                      :src="assetUrl(`img/type/icon${it.data.iconTypeId}.png`)"
                      height="20"
                      width="20"
                      crossorigin="anonymous"
                      alt=""
                    />
                    <span class="share-name">{{ props.getItemName(it.data) }}</span>
                    <span class="share-proud-star tabular-nums" :style="{ color: activeTheme.accent }">{{ proudItemStarText(it) }}</span>
                    <span class="share-proud-count tabular-nums" :style="{ color: activeTheme.accent }">{{ proudItemCountText(it) }}</span>
                    <span class="share-proud-total tabular-nums" :style="{ color: activeTheme.textPrimary }">{{ proudItemTotalText(it) }}</span>
                  </div>
                </div>
                <div v-else class="share-proud-empty">
                  <div class="share-proud-empty-main">{{ t('Database.自慢の装備を選んでください') }}</div>
                  <div class="share-proud-empty-hint" :style="{ color: activeTheme.textMuted }">
                    {{ t('Database.自慢装備変更案内') }}
                  </div>
                </div>
              </div>
            </div>

            <!-- Right: Radar + top ship types -->
            <div class="share-right-col">
              <div
                class="share-radar-panel"
                :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
              >
                <div class="share-section-title mb-1 text-center" :style="{ color: activeTheme.accent }">
                  {{ t('Database.総合力レーダー') }}
                </div>
                <div class="share-radar-wrap">
                  <StaticsRadarChart
                    v-if="props.open"
                    :key="`card_radar_${cardTheme}`"
                    :labels="[...props.radarSixLabels]"
                    :datasets="cardRadarSixDatasets"
                    :max="100"
                    :step-size="25"
                    :height="196"
                    :disable-animation="true"
                    :force-dark="!activeTheme.isLight"
                    :show-legend="false"
                    :compact="true"
                    :label-color="activeTheme.radarLabel"
                    :grid-color="activeTheme.radarGrid"
                    unit="%"
                  />
                </div>
                <div class="share-radar-legend" :style="{ color: activeTheme.textMuted }">
                  <span class="legend-item">
                    <span class="legend-swatch" :style="{ backgroundColor: activeTheme.radarLine }"></span>
                    {{ t('Database.あなた') }}
                  </span>
                  <span class="legend-item">
                    <span class="legend-dash legend-med" :style="{ borderTopColor: activeTheme.radarMedColor }"></span>
                    {{ t('Database.中央値_短') }}
                  </span>
                  <span class="legend-item">
                    <span class="legend-dash legend-top10" :style="{ borderTopColor: activeTheme.radarTop10Color }"></span>
                    {{ t('Database.上位10%_短') }}
                  </span>
                </div>
              </div>

              <div
                class="share-type-panel"
                :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
              >
                <div class="share-section-title mb-1" :style="{ color: activeTheme.accent }">
                  {{ t('Database.艦種経験値トップ') }}
                </div>
                <div v-for="st in cardTopShipTypes" :key="`stt_${st.idx}`" class="share-type-row">
                  <div class="share-type-labels flex items-center justify-between">
                    <span :style="{ color: activeTheme.textPrimary }">{{ st.label }}</span>
                    <span class="tabular-nums">
                      <span class="share-type-avg" :style="{ color: activeTheme.textSubtle }">({{ st.serverShare.toFixed(0) }}%)</span>
                      <span class="share-type-val ml-1" :style="{ color: activeTheme.accent }">{{ st.userShare.toFixed(1) }}%</span>
                    </span>
                  </div>
                  <div class="share-type-bar-track" :style="{ backgroundColor: activeTheme.trackBg }">
                    <div
                      class="share-type-bar-fill"
                      :style="{ width: `${st.barPct}%`, backgroundColor: activeTheme.accent }"
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="share-card-footer" :style="{ borderTopColor: activeTheme.border, color: activeTheme.textMuted }">
            <span>{{ t('Common.制空権シミュレータ') }}{{ props.isNotJapanese ? ' ' : '' }}v{{ masterStore.siteVersion }}</span>
            <span>https://kc.noro6.net</span>
          </div>
        </div>
      </div>

      <!-- Footer actions -->
      <div class="flex shrink-0 flex-wrap items-center gap-2 border-t border-border-subtle p-3">
        <span
          v-if="copyStatusText"
          :class="[
            'rounded-full px-2.5 py-0.5 text-[11px] font-medium text-white',
            copyStatusError ? 'bg-red-500' : 'bg-emerald-600',
          ]"
        >
          {{ copyStatusText }}
        </span>
        <div class="ml-auto flex flex-wrap items-center gap-2">
          <UiButton
            size="sm"
            class="bg-indigo-600 text-white hover:bg-indigo-500"
            :disabled="!canExportCard || capturing || copying || expanding"
            @click="openExpandedCard"
          >
            <IconMagnifyPlusOutline class="h-4 w-4" />
            <span>{{ t('Database.拡大表示') }}</span>
          </UiButton>
          <UiButton
            v-if="canCopyImage"
            size="sm"
            class="bg-teal-600 text-white hover:bg-teal-500"
            :disabled="!canExportCard || capturing || expanding || copying"
            @click="copyCarteCard"
          >
            <IconContentCopy class="h-4 w-4" />
            <span>{{ t('Database.画像をコピー') }}</span>
          </UiButton>
          <UiButton
            size="sm"
            :disabled="!canExportCard || copying || expanding || capturing"
            @click="captureCarteCard"
          >
            <IconDownload class="h-4 w-4" />
            <span>{{ t('Database.画像として保存') }}</span>
          </UiButton>
        </div>
      </div>
    </div>

    <!-- 先に生成しておくと親ダイアログに aria-hidden を付けられるため、開くときに生成する -->
    <CarteTitleSelectDialog
      v-if="cardTitleDialogOpen"
      v-model:open="cardTitleDialogOpen"
      :selected-badges="cardBadges"
      :selected-ids="props.selectedTitleIds"
      :groups="cardTitleGroups"
      :get-title-text="props.getTitleText"
      :get-title-reason="props.getTitleReason"
      @toggle="emit('toggle-title', $event)"
    />

    <CarteProudItemDialog
      v-if="proudItemDialogOpen"
      v-model:open="proudItemDialogOpen"
      :picks="props.proudPicks"
      :rows="props.proudRows"
      :get-item-name="props.getItemName"
      @update:picks="emit('update:proud-picks', $event)"
    />

    <!-- Fullscreen expanded preview -->
    <DialogRoot :open="expandedCardDialog" @update:open="expandedCardDialog = $event">
      <DialogPortal>
        <DialogOverlay class="fixed inset-0 z-[60] bg-[#0a0e18]/92" />
        <DialogContent
          class="fixed inset-0 z-[60] flex items-center justify-center overflow-hidden p-4 focus:outline-none"
          @click.self="expandedCardDialog = false"
        >
          <DialogTitle class="sr-only">{{ t('Database.拡大表示') }}</DialogTitle>
          <button
            type="button"
            class="fixed top-3.5 right-3.5 z-[61] inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-slate-900/80 text-white hover:bg-slate-800"
            aria-label="閉じる"
            @click.stop="expandedCardDialog = false"
          >
            <IconClose class="h-5 w-5" />
          </button>
          <img
            v-if="expandedCardUrl"
            :src="expandedCardUrl"
            class="block max-h-full max-w-full rounded-[10px] object-contain shadow-[0_12px_48px_rgba(0,0,0,0.65)]"
            alt=""
          />
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </UiDialog>
</template>

<style scoped>
.share-card {
  position: relative;
  width: 960px;
  height: 540px;
  margin: 0 auto;
  padding: 14px 20px;
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(148, 163, 184, 0.3);
}
.card-grid-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-size: 28px 28px;
}
.corner-bracket {
  position: absolute;
  width: 12px;
  height: 12px;
  pointer-events: none;
}
.corner-tl { top: 6px; left: 6px; border-top: 2px solid; border-left: 2px solid; }
.corner-tr { top: 6px; right: 6px; border-top: 2px solid; border-right: 2px solid; }
.corner-bl { bottom: 6px; left: 6px; border-bottom: 2px solid; border-left: 2px solid; }
.corner-br { bottom: 6px; right: 6px; border-bottom: 2px solid; border-right: 2px solid; }
.share-card-header {
  position: relative;
  z-index: 1;
  min-height: 48px;
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  border-bottom: 1px solid;
  padding-bottom: 6px;
  margin-bottom: 8px;
}
.share-card-head-left { flex: 1 1 0; min-width: 0; overflow: hidden; }
.share-card-eyebrow {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.1em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.share-card-title-row { display: flex; align-items: baseline; gap: 8px; margin-top: 1px; min-width: 0; overflow: hidden; }
.share-card-title {
  display: block;
  flex: 0 1 auto;
  min-width: 0;
  font-size: 20px;
  line-height: 1.15;
  font-weight: 500;
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.share-card-title-sub { flex: 0 0 auto; font-size: 11px; white-space: nowrap; }
.share-card-badges { flex: 0 0 auto; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 5px; max-width: 490px; }
.share-badge {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(144, 202, 249, 0.55);
  white-space: nowrap;
}
.medal-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; margin-right: 6px; flex-shrink: 0; }
.share-card-body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: grid;
  grid-template-columns: 216px 1fr 276px;
  gap: 14px;
}
.flagship-panel { border-radius: 8px; border: 1px solid; overflow: hidden; display: flex; flex-direction: column; height: 100%; }
.flagship-frame { position: relative; width: 214px; height: 318px; flex-shrink: 0; overflow: hidden; display: flex; align-items: flex-start; justify-content: center; }
.flagship-card-img { display: block; }
.flagship-tag { position: absolute; top: 7px; left: 7px; font-size: 9px; font-weight: 500; letter-spacing: 0.1em; padding: 2px 7px; border-radius: 4px; border: 1px solid; }
.flagship-fade { position: absolute; left: 0; right: 0; bottom: 0; height: 30px; }
.flagship-plate { flex: 1; padding: 8px 10px; display: flex; flex-direction: column; justify-content: space-between; min-height: 0; }
.flagship-name { font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.flagship-lv-pill { font-size: 11px; font-weight: 500; padding: 1px 6px; border-radius: 4px; border: 1px solid; white-space: nowrap; margin-left: 6px; }
.flagship-tags-row { display: flex; flex-wrap: wrap; gap: 4px; max-height: 22px; overflow: hidden; }
.flagship-mini-tag { font-size: 10px; padding: 1px 5px; border-radius: 3px; white-space: nowrap; }
.flagship-foot-row { display: flex; align-items: center; justify-content: space-between; font-size: 10px; }
.flagship-score-val { font-size: 12px; font-weight: 500; }
.share-center-col { display: flex; flex-direction: column; gap: 6px; min-width: 0; min-height: 0; overflow: hidden; height: 100%; }
.share-kpi-list { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.share-kpi-item { border: 1px solid; border-left-width: 3px; border-radius: 7px; padding: 5px 9px; }
.share-kpi-label { font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.share-kpi-val { font-size: 15px; line-height: 1.2; font-weight: 500; margin-top: 1px; }
.share-kpi-top { font-size: 10px; font-weight: 500; white-space: nowrap; }
.share-kpi-bar-track { height: 3px; border-radius: 2px; margin-top: 4px; overflow: hidden; }
.share-kpi-bar-fill { height: 100%; border-radius: 2px; }
.share-summary-strip { border: 1px solid; border-radius: 6px; padding: 4px 9px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.summary-strip-cell { display: flex; flex-direction: column; min-width: 0; }
.strip-label { font-size: 9px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.strip-val { font-size: 12px; font-weight: 500; }
.share-list-panel { flex: 1; min-height: 0; border: 1px solid; border-radius: 7px; padding: 6px 10px; display: flex; flex-direction: column; justify-content: space-between; }
.share-list-rows { flex: 1; display: flex; flex-direction: column; justify-content: space-around; }
.share-list-panel-expanded .share-list-rows { justify-content: space-evenly; }
.share-section-title { font-size: 11px; font-weight: 500; letter-spacing: 0.03em; margin-bottom: 4px; }
.share-proud-empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 8px 8px; gap: 6px; }
.share-proud-empty-main { color: #e53935; font-size: 18px; font-weight: 600; line-height: 1.35; letter-spacing: 0.02em; }
.share-proud-empty-hint { font-size: 11px; line-height: 1.4; max-width: 92%; }
.share-ship-row { display: flex; align-items: center; gap: 7px; height: 22px; font-size: 12px; }
.share-item-row { display: flex; align-items: center; gap: 4px; height: 22px; font-size: 12px; }
.share-banner-wrap { position: relative; width: 80px; height: 20px; border-radius: 2px; overflow: hidden; flex-shrink: 0; }
.share-banner-img { display: block; border-radius: 2px; flex-shrink: 0; }
.share-sp-item-img { position: absolute; bottom: 0; right: 0; width: 12px; height: 20px; pointer-events: none; }
.share-sp-item-img.shifted-left { right: 11px; }
.share-rank { width: 18px; font-size: 11px; font-weight: 500; flex-shrink: 0; }
.share-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.share-count-sub { font-size: 10px; white-space: nowrap; }
.share-proud-star, .share-proud-count { flex-shrink: 0; font-size: 11px; font-weight: 500; white-space: nowrap; text-align: right; }
.share-proud-star { width: 2.6em; }
.share-proud-count { width: 2em; }
.share-proud-total { flex-shrink: 0; width: 3.6em; font-size: 10px; white-space: nowrap; text-align: right; }
.share-meta { font-size: 11px; font-weight: 500; white-space: nowrap; }
.share-right-col { display: flex; flex-direction: column; gap: 6px; min-width: 0; min-height: 0; overflow: hidden; height: 100%; }
.share-radar-panel { border: 1px solid; border-radius: 7px; padding: 6px 10px 5px; height: 256px; flex-shrink: 0; display: flex; flex-direction: column; }
.share-radar-wrap { height: 196px; }
.share-radar-legend { display: flex; justify-content: center; gap: 10px; font-size: 10px; margin-top: 2px; }
.legend-item { display: inline-flex; align-items: center; gap: 4px; }
.legend-swatch { display: inline-block; width: 9px; height: 9px; border-radius: 2px; }
.legend-dash { display: inline-block; width: 11px; height: 0; }
.legend-med { border-top: 2px dashed rgb(255, 167, 38); }
.legend-top10 { border-top: 2px dotted rgb(186, 104, 200); }
.share-type-panel { flex: 1; border: 1px solid; border-radius: 7px; padding: 7px 10px; display: flex; flex-direction: column; justify-content: space-between; min-height: 0; }
.share-type-row { margin-bottom: 2px; }
.share-type-labels { font-size: 11px; }
.share-type-avg { font-size: 9px; }
.share-type-val { font-weight: 500; }
.share-type-bar-track { height: 4px; border-radius: 2px; margin-top: 2px; overflow: hidden; }
.share-type-bar-fill { height: 100%; border-radius: 2px; }
.share-card-footer { position: relative; z-index: 1; height: 22px; flex-shrink: 0; margin-top: 8px; padding-top: 5px; border-top: 1px solid; display: flex; justify-content: space-between; align-items: center; font-size: 10px; }
</style>
