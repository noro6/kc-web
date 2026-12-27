<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconAlertCircleOutline from '~icons/mdi/alert-circle-outline';
import IconCheckAll from '~icons/mdi/check-all';
import IconClose from '~icons/mdi/close';
import IconHeartCog from '~icons/mdi/heart-cog';
import IconHeartPlusOutline from '~icons/mdi/heart-plus-outline';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type ShipFilter from '@/classes/fleet/shipFilter';
import {
  getShipFilterSlotCount,
  setShipFilterSlotCount,
  type ShipFilterTabId,
  type VisibleShipEquipFilters,
} from '@/composables/shipPickerFilter';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { UiButton, UiTabs, UiTabsContent, UiTabsList, UiTabsTrigger } from '@/components/ui';
import ShipFilterStatusSection from './ShipFilterStatusSection.vue';

interface Props {
  shipFilter: ShipFilter;
  phase1: boolean;
  phase2: boolean;
  isStockOnly: boolean;
  visibleFilters: VisibleShipEquipFilters;
  disabledDetailFilter: boolean;
  tabCounts: Record<ShipFilterTabId, number>;
  activeCount: number;
  hasDetailFilter: boolean;
  bookmarkedCount: number;
  totalCount: number;
  showHeader?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showHeader: true,
});

const emit = defineEmits<{
  'update:phase1': [value: boolean];
  'update:phase2': [value: boolean];
  updateFilter: [updater: (draft: ShipFilter) => void];
  setAreaMode: [mode: 'all' | 'has' | 'none'];
  setExSlotMode: [mode: 'all' | 'ok' | 'ng'];
  setSlotExpandedMode: [mode: 'all' | 'ok' | 'ng'];
  selectAreaTag: [area: number];
  reset: [];
  clearSearch: [];
  openBookmarks: [];
  openBookmarksGuide: [];
  close: [];
}>();

const { t } = useI18n();
const masterStore = useMasterStore();

const activeTab = ref<ShipFilterTabId>('basic');

const isAllUncheckedHP = computed(() => (
  !props.shipFilter.HPIs4n && !props.shipFilter.HPIs4n1 && !props.shipFilter.HPIs4n2 && !props.shipFilter.HPIs4n3
));
const isAllUncheckedRemodel = computed(() => (
  !props.shipFilter.includeInitial && !props.shipFilter.includeIntermediate && !props.shipFilter.includeFinal
));
const isAllUncheckedSpeed = computed(() => !props.shipFilter.includeFast && !props.shipFilter.includeSlow);
const isAllUncheckedRange = computed(() => (
  !props.shipFilter.includeRange1
  && !props.shipFilter.includeRange2
  && !props.shipFilter.includeRange3
  && !props.shipFilter.includeRange4
));
const isAllUncheckedPhase = computed(() => !props.phase1 && !props.phase2);

const isFinalOnly = computed(() => (
  !props.shipFilter.includeInitial && !props.shipFilter.includeIntermediate && props.shipFilter.includeFinal
));

const areaMode = computed<'all' | 'has' | 'none'>(() => {
  if (props.shipFilter.hasAreaOnly) return 'has';
  if (props.shipFilter.hasNotAreaOnly) return 'none';
  return 'all';
});

const exSlotMode = computed<'all' | 'ok' | 'ng'>(() => {
  if (props.shipFilter.isReleaseExSlotOnly) return 'ok';
  if (props.shipFilter.isNotReleaseExSlotOnly) return 'ng';
  return 'all';
});

const slotExpandedMode = computed<'all' | 'ok' | 'ng'>(() => {
  if (props.shipFilter.isSlotExpandedOnly) return 'ok';
  if (props.shipFilter.isNotSlotExpandedOnly) return 'ng';
  return 'all';
});

const slotCountValue = computed(() => getShipFilterSlotCount(props.shipFilter));

const needsBookmarkGuide = computed(() => (
  props.bookmarkedCount === 0 && !props.shipFilter.onlyBookmarked
));

const pausedSectionClass = computed(() => (
  props.disabledDetailFilter ? 'pointer-events-none opacity-50' : ''
));

function toggleBool(key: keyof ShipFilter): void {
  emit('updateFilter', (draft) => {
    const rec = draft as unknown as Record<string, boolean>;
    rec[key as string] = !rec[key as string];
  });
}

function cycleTri(okKey: keyof ShipFilter, ngKey: keyof ShipFilter): void {
  emit('updateFilter', (draft) => {
    const rec = draft as unknown as Record<string, boolean>;
    if (rec[okKey as string]) {
      rec[okKey as string] = false;
      rec[ngKey as string] = true;
    } else if (rec[ngKey as string]) {
      rec[ngKey as string] = false;
    } else {
      rec[okKey as string] = true;
    }
  });
}

function setFinalOnly(only: boolean): void {
  emit('updateFilter', (draft) => {
    draft.includeInitial = !only;
    draft.includeIntermediate = !only;
    draft.includeFinal = true;
  });
}

function setSlotCount(minSlots: 0 | 2 | 3 | 4 | 5): void {
  emit('updateFilter', (draft) => {
    setShipFilterSlotCount(draft, minSlots);
  });
}

function toggleAllNationalities(): void {
  emit('updateFilter', (draft) => {
    const checkAll = draft.nationalities.some((n) => !n.isChecked);
    draft.nationalities.forEach((n) => { n.isChecked = checkAll; });
  });
}

function toggleNationality(index: number): void {
  emit('updateFilter', (draft) => {
    if (draft.nationalities[index]) {
      draft.nationalities[index].isChecked = !draft.nationalities[index].isChecked;
    }
  });
}

function pillClass(active: boolean, warn = false): string {
  if (warn) return 'border-status-danger/60 bg-status-danger-soft/50 text-status-danger';
  return active
    ? 'border-accent/60 bg-accent-soft font-medium text-accent'
    : 'border-border-subtle bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary';
}

function triCardClass(ok: boolean, ng: boolean, inactiveByType = false, disabled = false): string {
  if (disabled) return 'border-border-subtle bg-subtle/30 text-text-muted opacity-45 cursor-not-allowed';
  if (inactiveByType) return 'border-dashed border-border-strong bg-elevated/60 text-text-muted opacity-75';
  if (ok) return 'border-status-success/60 bg-status-success-soft text-status-success font-medium';
  if (ng) return 'border-status-danger/60 bg-status-danger-soft text-status-danger font-medium';
  return 'border-border-subtle bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary';
}

function triSegmentClass(current: 'all' | 'ok' | 'ng', target: 'all' | 'ok' | 'ng'): string {
  if (current !== target) return 'text-text-secondary hover:text-text-primary';
  if (target === 'ok') return 'bg-status-success-soft font-medium text-status-success shadow-xs';
  if (target === 'ng') return 'bg-status-danger-soft font-medium text-status-danger shadow-xs';
  return 'bg-surface font-medium text-text-primary shadow-xs';
}

interface EquipTriDef {
  ok: keyof ShipFilter;
  ng: keyof ShipFilter;
  icon: string;
  label: string;
  supported: boolean;
}

const allEquipTriItems = computed<EquipTriDef[]>(() => [
  { ok: 'landingCraftOK', ng: 'landingCraftNG', icon: 'type24.png', label: t('UI.大発系'), supported: true },
  { ok: 'tankOK', ng: 'tankNG', icon: 'type46.png', label: t('UI.内火艇'), supported: true },
  { ok: 'spBomberOK', ng: 'spBomberNG', icon: 'type1100.png', label: t('UI.水爆'), supported: props.visibleFilters.spBomber },
  { ok: 'fighterOK', ng: 'fighterNG', icon: 'type4500.png', label: t('UI.水戦'), supported: props.visibleFilters.fighter },
  { ok: 'aswPlaneOK', ng: 'aswPlaneNG', icon: 'type25.png', label: t('UI.回転翼機'), supported: true },
  { ok: 'commanderOK', ng: 'commanderNG', icon: 'type34.png', label: t('UI.司令部'), supported: props.visibleFilters.commander },
  { ok: 'armorOK', ng: 'armorNG', icon: 'type27.png', label: t('UI.バルジ'), supported: props.visibleFilters.armor },
]);

const visibleEquipTriItems = computed(() => (
  allEquipTriItems.value.filter((item) => (
    item.supported || Boolean(props.shipFilter[item.ok]) || Boolean(props.shipFilter[item.ng])
  ))
));

const showMidgetSub = computed(() => (
  props.visibleFilters.midgetSubmarine || props.shipFilter.midgetSubmarineOK
));

const showEscortCarrier = computed(() => (
  props.visibleFilters.escortCarrier || props.shipFilter.escortCarrierOnly
));

const hasHiddenByType = computed(() => (
  visibleEquipTriItems.value.length < allEquipTriItems.value.length
  || !showMidgetSub.value
  || !showEscortCarrier.value
));

const exEquipChecks: { key: keyof ShipFilter; labelKey: string; icon: string }[] = [
  { key: 'canEquip13RadarOnly', labelKey: 'Fleet.13号電探系', icon: 'type12.png' },
  { key: 'canEquip22RadarOnly', labelKey: 'Fleet.22号電探系', icon: 'type12.png' },
  { key: 'canEquipMastRadarOnly', labelKey: 'Fleet.電探マスト', icon: 'type12.png' },
  { key: 'canEquipRadarOnly', labelKey: 'Fleet.その他電探', icon: 'type13.png' },
  { key: 'canEquipExSmallGunOnly', labelKey: 'EType.小口径主砲', icon: 'type1.png' },
  { key: 'canEquipExSubGunOnly', labelKey: 'EType.副砲', icon: 'type4.png' },
  { key: 'canEquipExCommanderOnly', labelKey: 'EType.司令部施設', icon: 'type34.png' },
  { key: 'canEquipExDepthChargeOnly', labelKey: 'EType.爆雷', icon: 'type15.png' },
  { key: 'canEquipExArmorOnly', labelKey: 'EType.追加装甲', icon: 'type27.png' },
  { key: 'canEquipExTankOnly', labelKey: 'EType.特型内火艇', icon: 'type46.png' },
];

const slotOptions: { value: 0 | 2 | 3 | 4 | 5; label: string }[] = [
  { value: 0, label: 'ALL' },
  { value: 2, label: '2+' },
  { value: 3, label: '3+' },
  { value: 4, label: '4+' },
  { value: 5, label: '5+' },
];

const areaOptions: { value: 'all' | 'has' | 'none'; labelKey: string }[] = [
  { value: 'all', labelKey: 'UI.未指定' },
  { value: 'has', labelKey: 'UI.お札あり' },
  { value: 'none', labelKey: 'UI.お札なし' },
];

const exSlotOptions: { value: 'all' | 'ok' | 'ng'; labelKey: string }[] = [
  { value: 'all', labelKey: 'UI.未指定' },
  { value: 'ok', labelKey: 'UI.開放済' },
  { value: 'ng', labelKey: 'UI.未開放' },
];

const slotExpandedOptions: { value: 'all' | 'ok' | 'ng'; labelKey: string }[] = [
  { value: 'all', labelKey: 'UI.未指定' },
  { value: 'ok', labelKey: 'UI.増設済' },
  { value: 'ng', labelKey: 'UI.未増設' },
];
</script>

<template>
  <div class="flex h-full min-h-0 flex-col text-xs">
    <!-- Pane header (PC left pane) -->
    <header
      v-if="props.showHeader"
      class="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-3 py-2"
    >
      <div class="flex min-w-0 items-center gap-1.5">
        <span class="truncate text-xs font-semibold text-text-primary">{{ t('Common.絞り込み') }}</span>
        <span
          v-if="props.activeCount > 0"
          class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground tabular-nums"
        >
          {{ props.activeCount }}
        </span>
        <span class="text-[10px] text-text-muted tabular-nums">
          {{ t('ItemList.x件', { number: props.totalCount }) }}
        </span>
      </div>
      <div class="flex shrink-0 items-center gap-1">
        <UiButton
          variant="ghost"
          size="sm"
          class="h-6 px-1.5 text-[10px] text-text-muted hover:text-text-primary"
          :disabled="!props.hasDetailFilter && !props.disabledDetailFilter"
          @click="emit('reset')"
        >
          <IconTrashCanOutline class="h-3.5 w-3.5" />
          <span>{{ t('Common.リセット') }}</span>
        </UiButton>
        <button
          type="button"
          class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
          :aria-label="t('Common.閉じる')"
          @click="emit('close')"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>
    </header>

    <!-- Search active banner -->
    <div
      v-if="props.disabledDetailFilter"
      class="mx-2.5 mt-2 flex shrink-0 items-center justify-between gap-2 rounded-md border border-status-warning/40 bg-status-warning-soft/50 px-2.5 py-1.5 text-[10px] text-text-primary"
    >
      <div class="flex min-w-0 items-center gap-1.5">
        <IconAlertCircleOutline class="h-3.5 w-3.5 shrink-0 text-status-warning" />
        <span class="leading-snug">{{ t('UI.検索中は詳細絞り込み一時停止') }}</span>
      </div>
      <button
        type="button"
        class="shrink-0 cursor-pointer rounded border border-border-strong bg-surface px-1.5 py-0.5 text-[10px] font-medium text-text-primary hover:bg-subtle"
        @click="emit('clearSearch')"
      >
        {{ t('UI.検索語をクリア') }}
      </button>
    </div>

    <!-- 3 Tabs -->
    <UiTabs v-model="activeTab" class="flex min-h-0 flex-1 flex-col gap-0 pt-2">
      <div class="shrink-0 px-2.5">
        <UiTabsList class="grid w-full grid-cols-3">
          <UiTabsTrigger value="basic" class="px-1.5 text-[11px]">
            <span class="truncate">{{ t('UI.基本・装備') }}</span>
            <span
              v-if="props.tabCounts.basic > 0"
              class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground tabular-nums"
            >
              {{ props.tabCounts.basic }}
            </span>
          </UiTabsTrigger>
          <UiTabsTrigger value="attr" class="px-1.5 text-[11px]">
            <span class="truncate">{{ t('UI.属性') }}</span>
            <span
              v-if="props.tabCounts.attr > 0"
              class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground tabular-nums"
            >
              {{ props.tabCounts.attr }}
            </span>
          </UiTabsTrigger>
          <UiTabsTrigger value="status" class="px-1.5 text-[11px]">
            <span class="truncate">{{ t('UI.ステータス範囲') }}</span>
            <span
              v-if="props.tabCounts.status > 0"
              class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground tabular-nums"
            >
              {{ props.tabCounts.status }}
            </span>
          </UiTabsTrigger>
        </UiTabsList>
      </div>

      <!-- Tab 1: Basic & Equipment -->
      <UiTabsContent value="basic" class="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4 pt-3">
        <div class="flex flex-col gap-4">
          <!-- Area tag -->
          <section v-if="props.isStockOnly" class="flex flex-col gap-1.5">
            <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Database.お札') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div class="grid grid-cols-3 gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
              <button
                v-for="opt in areaOptions"
                :key="opt.value"
                type="button"
                class="h-7 cursor-pointer rounded text-[11px] transition-colors"
                :class="areaMode === opt.value
                  ? 'bg-surface font-medium text-accent shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'"
                @click="emit('setAreaMode', opt.value)"
              >
                {{ t(opt.labelKey) }}
              </button>
            </div>
            <div v-if="props.shipFilter.hasAreaOnly" class="flex flex-wrap gap-1 pt-0.5">
              <button
                v-for="area in masterStore.areaCount"
                :key="area"
                type="button"
                class="cursor-pointer rounded p-0.5 transition-opacity"
                :class="props.shipFilter.selectedArea === area || !props.shipFilter.selectedArea
                  ? 'opacity-100 ring-1 ring-accent'
                  : 'opacity-40 hover:opacity-75'"
                @click="emit('selectAreaTag', area)"
              >
                <img :src="assetUrl(`img/tags/area${area}_min.webp`)" alt="" class="h-8 w-7 object-contain" />
              </button>
            </div>
          </section>

          <!-- Remodel stage -->
          <section class="flex flex-col gap-1.5" :class="pausedSectionClass">
            <div class="flex items-center justify-between gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Fleet.改造状態') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
              <button
                type="button"
                class="cursor-pointer text-[10px] font-medium text-accent hover:underline"
                @click="setFinalOnly(!isFinalOnly)"
              >
                {{ isFinalOnly ? t('ItemList.すべて') : t('UI.最終改造のみ') }}
              </button>
            </div>
            <div class="grid grid-cols-3 gap-1">
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border px-1.5 text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeInitial, isAllUncheckedRemodel)"
                @click="toggleBool('includeInitial')"
              >
                {{ t('Fleet.未改造') }}
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border px-1.5 text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeIntermediate, isAllUncheckedRemodel)"
                @click="toggleBool('includeIntermediate')"
              >
                {{ t('Fleet.中間改造') }}
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border px-1.5 text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeFinal, isAllUncheckedRemodel)"
                @click="toggleBool('includeFinal')"
              >
                {{ t('Fleet.最終改造') }}
              </button>
            </div>
            <p v-if="isAllUncheckedRemodel" class="text-[10px] text-status-danger">
              {{ t('UI.全解除警告') }}
            </p>
          </section>

          <!-- Equippable items -->
          <section class="flex flex-col gap-1.5" :class="pausedSectionClass">
            <div class="flex items-center justify-between gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Fleet.装備搭載可否') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
              <span class="text-[9px] text-text-muted">OK / NG</span>
            </div>
            <div class="grid grid-cols-2 gap-1">
              <button
                v-for="item in visibleEquipTriItems"
                :key="item.ok"
                type="button"
                :title="!item.supported ? t('UI.艦種対象外') : item.label"
                class="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[11px] transition-colors"
                :class="triCardClass(Boolean(props.shipFilter[item.ok]), Boolean(props.shipFilter[item.ng]), !item.supported)"
                @click="cycleTri(item.ok, item.ng)"
              >
                <img :src="assetUrl(`img/type/${item.icon}`)" alt="" class="h-4 w-4 shrink-0 object-contain" />
                <span class="min-w-0 flex-1 truncate text-left">{{ item.label }}</span>
                <span
                  v-if="props.shipFilter[item.ok]"
                  class="shrink-0 text-[9px] font-bold"
                >
                  OK
                </span>
                <span
                  v-else-if="props.shipFilter[item.ng]"
                  class="shrink-0 text-[9px] font-bold"
                >
                  NG
                </span>
              </button>

              <button
                v-if="showMidgetSub"
                type="button"
                :title="!props.visibleFilters.midgetSubmarine ? t('UI.艦種対象外') : undefined"
                class="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[11px] transition-colors"
                :class="!props.visibleFilters.midgetSubmarine
                  ? 'border-dashed border-border-strong bg-elevated/60 text-text-muted opacity-75'
                  : pillClass(props.shipFilter.midgetSubmarineOK)"
                @click="toggleBool('midgetSubmarineOK')"
              >
                <img :src="assetUrl('img/type/type22.png')" alt="" class="h-4 w-4 shrink-0 object-contain" />
                <span class="min-w-0 flex-1 truncate text-left">{{ t('Fleet.甲標的') }}</span>
                <span v-if="props.shipFilter.midgetSubmarineOK" class="shrink-0 text-[9px] font-bold">OK</span>
              </button>

              <button
                type="button"
                class="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.largeSearchlightOK)"
                @click="toggleBool('largeSearchlightOK')"
              >
                <img :src="assetUrl('img/type/type42.png')" alt="" class="h-4 w-4 shrink-0 object-contain" />
                <span class="min-w-0 flex-1 truncate text-left">{{ t('Fleet.大型探照灯') }}</span>
                <span v-if="props.shipFilter.largeSearchlightOK" class="shrink-0 text-[9px] font-bold">OK</span>
              </button>
            </div>
            <p v-if="hasHiddenByType" class="text-[10px] text-text-muted">
              {{ t('UI.現艦種に該当する項目のみ表示') }}
            </p>
          </section>

          <!-- Expansion slot -->
          <section class="flex flex-col gap-1.5" :class="pausedSectionClass">
            <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('ItemList.補強増設') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div
              v-if="props.isStockOnly"
              class="grid grid-cols-3 gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5"
            >
              <button
                v-for="opt in exSlotOptions"
                :key="opt.value"
                type="button"
                class="h-7 cursor-pointer rounded text-[11px] transition-colors"
                :class="triSegmentClass(exSlotMode, opt.value)"
                @click="emit('setExSlotMode', opt.value)"
              >
                {{ t(opt.labelKey) }}
              </button>
            </div>
            <div class="grid grid-cols-2 gap-1">
              <button
                v-for="chk in exEquipChecks"
                :key="chk.key"
                type="button"
                class="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-left text-[11px] transition-colors"
                :class="pillClass(Boolean(props.shipFilter[chk.key]))"
                @click="toggleBool(chk.key)"
              >
                <img :src="assetUrl(`img/type/${chk.icon}`)" alt="" class="h-4 w-4 shrink-0 object-contain" />
                <span class="min-w-0 flex-1 truncate">{{ t(chk.labelKey) }}</span>
              </button>
            </div>
          </section>

          <!-- Hangar / Slot expansion (independent section) -->
          <section v-if="props.isStockOnly" class="flex flex-col gap-1.5" :class="pausedSectionClass">
            <div class="flex items-center gap-1.5 text-[11px] font-medium text-text-secondary">
              <IconAirplane class="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
              <span>{{ t('Fleet.格納庫増設') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div class="grid grid-cols-3 gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
              <button
                v-for="opt in slotExpandedOptions"
                :key="opt.value"
                type="button"
                class="h-7 cursor-pointer rounded text-[11px] transition-colors"
                :class="triSegmentClass(slotExpandedMode, opt.value)"
                @click="emit('setSlotExpandedMode', opt.value)"
              >
                {{ t(opt.labelKey) }}
              </button>
            </div>
          </section>

          <!-- Slot count segmented control -->
          <section class="flex flex-col gap-1.5" :class="pausedSectionClass">
            <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Fleet.装備スロット数') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div class="grid grid-cols-5 gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
              <button
                v-for="opt in slotOptions"
                :key="opt.value"
                type="button"
                class="h-7 cursor-pointer rounded text-[11px] tabular-nums transition-colors"
                :class="slotCountValue === opt.value
                  ? 'bg-surface font-semibold text-accent shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'"
                @click="setSlotCount(opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </section>

          <!-- Others & bookmarks -->
          <section class="flex flex-col gap-1.5" :class="pausedSectionClass">
            <div class="flex items-center justify-between gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Common.その他') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
              <UiButton
                variant="secondary"
                size="sm"
                class="h-6 border-pink-400/50 px-2 text-[10px] text-pink-500"
                @click="emit('openBookmarks')"
              >
                <IconHeartCog class="h-3.5 w-3.5" />
                <span>{{ t('Fleet.お気に入り編集') }}</span>
              </UiButton>
            </div>
            <div class="grid grid-cols-2 gap-1">
              <button
                v-if="needsBookmarkGuide"
                type="button"
                :title="t('UI.お気に入り未登録誘導')"
                class="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-dashed border-pink-400/60 bg-pink-500/5 px-2 text-left text-[11px] text-pink-500 transition-colors hover:bg-pink-500/12"
                @click="emit('openBookmarksGuide')"
              >
                <IconHeartPlusOutline class="h-3.5 w-3.5 shrink-0" />
                <span class="min-w-0 flex-1 truncate">{{ t('UI.お気に入りを登録') }}</span>
              </button>
              <button
                v-else
                type="button"
                class="h-7 cursor-pointer truncate rounded-md border px-2 text-left text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.onlyBookmarked)"
                @click="toggleBool('onlyBookmarked')"
              >
                {{ t('Fleet.お気に入り') }}
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer truncate rounded-md border px-2 text-left text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.onlyAutoOASW)"
                @click="toggleBool('onlyAutoOASW')"
              >
                {{ t('Fleet.自動先制対潜') }}
              </button>
              <button
                v-if="showEscortCarrier"
                type="button"
                :title="!props.visibleFilters.escortCarrier ? t('UI.艦種対象外') : undefined"
                class="h-7 cursor-pointer truncate rounded-md border px-2 text-left text-[11px] transition-colors"
                :class="!props.visibleFilters.escortCarrier
                  ? 'border-dashed border-border-strong bg-elevated/60 text-text-muted opacity-75'
                  : pillClass(props.shipFilter.escortCarrierOnly)"
                @click="toggleBool('escortCarrierOnly')"
              >
                {{ t('Fleet.護衛空母') }}
              </button>
              <button
                v-if="props.isStockOnly"
                type="button"
                class="h-7 cursor-pointer truncate rounded-md border px-2 text-left text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.onlyMarriage)"
                @click="toggleBool('onlyMarriage')"
              >
                {{ t('Fleet.ケッコン艦') }}
              </button>
            </div>
            <button
              v-if="needsBookmarkGuide"
              type="button"
              class="cursor-pointer self-start text-[10px] text-pink-500/85 hover:underline"
              @click="emit('openBookmarksGuide')"
            >
              {{ t('UI.お気に入り未登録誘導') }}
            </button>
          </section>
        </div>
      </UiTabsContent>

      <!-- Tab 2: Attributes -->
      <UiTabsContent value="attr" class="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4 pt-3">
        <div class="flex flex-col gap-4" :class="pausedSectionClass">
          <!-- Speed -->
          <section class="flex flex-col gap-1.5">
            <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Common.速力') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div class="grid grid-cols-2 gap-1">
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeFast, isAllUncheckedSpeed)"
                @click="toggleBool('includeFast')"
              >
                {{ t('Fleet.高速') }}
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeSlow, isAllUncheckedSpeed)"
                @click="toggleBool('includeSlow')"
              >
                {{ t('Fleet.低速') }}
              </button>
            </div>
            <p v-if="isAllUncheckedSpeed" class="text-[10px] text-status-danger">
              {{ t('UI.全解除警告') }}
            </p>
          </section>

          <!-- Range -->
          <section class="flex flex-col gap-1.5">
            <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Common.射程') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div class="grid grid-cols-4 gap-1">
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeRange1, isAllUncheckedRange)"
                @click="toggleBool('includeRange1')"
              >
                {{ t('Common.短') }}
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeRange2, isAllUncheckedRange)"
                @click="toggleBool('includeRange2')"
              >
                {{ t('Common.中') }}
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeRange3, isAllUncheckedRange)"
                @click="toggleBool('includeRange3')"
              >
                {{ t('Common.長') }}
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] transition-colors"
                :class="pillClass(props.shipFilter.includeRange4, isAllUncheckedRange)"
                @click="toggleBool('includeRange4')"
              >
                {{ t('Common.超長') }}
              </button>
            </div>
            <p v-if="isAllUncheckedRange" class="text-[10px] text-status-danger">
              {{ t('UI.全解除警告') }}
            </p>
          </section>

          <!-- HP 4n -->
          <section class="flex flex-col gap-1.5">
            <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Common.耐久') }} (4n)</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div class="grid grid-cols-4 gap-1">
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] tabular-nums transition-colors"
                :class="pillClass(props.shipFilter.HPIs4n1, isAllUncheckedHP)"
                @click="toggleBool('HPIs4n1')"
              >
                4n-1
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] tabular-nums transition-colors"
                :class="pillClass(props.shipFilter.HPIs4n2, isAllUncheckedHP)"
                @click="toggleBool('HPIs4n2')"
              >
                4n-2
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] tabular-nums transition-colors"
                :class="pillClass(props.shipFilter.HPIs4n3, isAllUncheckedHP)"
                @click="toggleBool('HPIs4n3')"
              >
                4n-3
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] tabular-nums transition-colors"
                :class="pillClass(props.shipFilter.HPIs4n, isAllUncheckedHP)"
                @click="toggleBool('HPIs4n')"
              >
                4n
              </button>
            </div>
            <p v-if="isAllUncheckedHP" class="text-[10px] text-status-danger">
              {{ t('UI.全解除警告') }}
            </p>
          </section>

          <!-- Nationality -->
          <section class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Database.国籍') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
              <UiButton variant="secondary" size="sm" class="h-6 px-2 text-[10px]" @click="toggleAllNationalities">
                <IconCheckAll class="h-3.5 w-3.5" />
                <span>{{ t('Database.一括チェック') }}</span>
              </UiButton>
            </div>
            <div class="grid grid-cols-2 gap-1">
              <button
                v-for="(nat, idx) in props.shipFilter.nationalities"
                :key="nat.value"
                type="button"
                class="h-7 cursor-pointer truncate rounded-md border px-2 text-left text-[11px] transition-colors"
                :class="pillClass(nat.isChecked)"
                @click="toggleNationality(idx)"
              >
                {{ t(`Database.${nat.text}`) }}
              </button>
            </div>
          </section>

          <!-- Implementation phase -->
          <section class="flex flex-col gap-1.5">
            <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
              <span>{{ t('Fleet.実装') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div class="grid grid-cols-2 gap-1">
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] transition-colors"
                :class="pillClass(props.phase1, isAllUncheckedPhase)"
                @click="emit('update:phase1', !props.phase1)"
              >
                {{ t('Fleet.第1期') }}
              </button>
              <button
                type="button"
                class="h-7 cursor-pointer rounded-md border text-[11px] transition-colors"
                :class="pillClass(props.phase2, isAllUncheckedPhase)"
                @click="emit('update:phase2', !props.phase2)"
              >
                {{ t('Fleet.第2期') }}
              </button>
            </div>
            <p v-if="isAllUncheckedPhase" class="text-[10px] text-status-danger">
              {{ t('UI.全解除警告') }}
            </p>
          </section>
        </div>
      </UiTabsContent>

      <!-- Tab 3: Status ranges -->
      <UiTabsContent value="status" class="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4 pt-3">
        <ShipFilterStatusSection
          :class="pausedSectionClass"
          :ship-filter="props.shipFilter"
          :is-stock-only="props.isStockOnly"
          @update-filter="(u) => emit('updateFilter', u)"
        />
      </UiTabsContent>
    </UiTabs>
  </div>
</template>
