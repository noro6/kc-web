<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import cloneDeep from 'lodash/cloneDeep';
import max from 'lodash/max';
import IconAirplane from '~icons/mdi/airplane';
import IconHeart from '~icons/mdi/heart';
import IconHeartOutline from '~icons/mdi/heart-outline';
import IconMinus from '~icons/mdi/minus';
import IconOpenInNew from '~icons/mdi/open-in-new';
import IconPlus from '~icons/mdi/plus';
import IconRefresh from '~icons/mdi/refresh';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import { formatShipName } from '@/lib/shipDisplayHelper';
import type { ShipRowData } from '@/lib/shipManagerFilter';
import {
  buildCommittedShipStock,
  canImproveAsw,
  computeShipEditPreview,
  getMaxHpImprovement,
  normalizeDraftOnVersionChange,
  resolveInitialEditVersionIndex,
} from '@/lib/shipStockEditHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import {
  UiBadge,
  UiButton,
  UiDialog,
  UiNumberInput,
  UiSlider,
  UiSwitch,
} from '@/components/ui';

interface Props {
  open: boolean;
  row: ShipRowData | null;
  readOnly: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const draft = ref<ShipStock | null>(null);
const originalStock = ref<ShipStock | null>(null);
const spEffectItemId = ref(0);
const versionButtons = ref<ShipMaster[]>([]);
const versionIndex = ref(0);
const editLuck = ref(0);
const editSlots = ref<number[]>([]);
const versionSlotsCache = new Map<number, number[]>();
const rawImpLuck = ref(0);
const rawImpHp = ref(0);
const rawImpAsw = ref(0);
const busy = ref(false);
const confirmDeleteOpen = ref(false);
const heroImgStage = ref<'remodel' | 'banner'>('remodel');

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const selectedMaster = computed<ShipMaster | null>(
  () => versionButtons.value[versionIndex.value] ?? props.row?.ship ?? null,
);
const maxAreas = computed(() => masterStore.areaCount);
const isExisting = computed(() => Boolean(draft.value?.uniqueId));

const heroImgSrc = computed(() => {
  const id = selectedMaster.value?.id;
  if (!id) return '';
  if (heroImgStage.value === 'remodel') return assetUrl(`img/ship/remodel/${id}.png`);
  return assetUrl(`img/ship/banner/${id}.png`);
});

function handleHeroImgError(): void {
  if (heroImgStage.value === 'remodel') heroImgStage.value = 'banner';
}

watch(
  () => selectedMaster.value?.id,
  () => {
    heroImgStage.value = 'remodel';
  },
);

const isFav = computed(() => {
  const id = selectedMaster.value?.id;
  return Boolean(id && settingStore.setting.bookmarkedShipIds.includes(id));
});

const maxHpImp = computed(() => {
  if (!selectedMaster.value || !draft.value) return 2;
  return getMaxHpImprovement(selectedMaster.value, draft.value.level);
});

const aswImprovable = computed(() =>
  selectedMaster.value ? canImproveAsw(selectedMaster.value) : false,
);

const luckImprovable = computed(() => {
  const m = selectedMaster.value;
  return Boolean(m && m.maxLuck > m.luck);
});

const showSlotEditor = computed(() => {
  const m = selectedMaster.value;
  return Boolean(m && m.slotCount > 0 && m.slots.some((s) => s > 0));
});

const preview = computed(() => {
  if (!selectedMaster.value || !draft.value) return null;
  return computeShipEditPreview({
    master: selectedMaster.value,
    level: draft.value.level,
    luck: editLuck.value,
    impHp: draft.value.improvement.hp,
    impAsw: draft.value.improvement.asw,
    spEffectItemId: spEffectItemId.value,
    slots: editSlots.value,
  });
});

const levelPresets = computed(() => {
  const list = [1, 50, 80, 99, Const.MAX_LEVEL];
  const nextLv = selectedMaster.value?.nextLv ?? 0;
  return { list, nextLv: nextLv > 0 && nextLv <= Const.MAX_LEVEL && !list.includes(nextLv) ? nextLv : 0 };
});

watch(
  () => [props.open, props.row] as const,
  ([open, row]) => {
    if (!open || !row) return;
    const versions = masterStore.ships
      .filter((v) => v.originalId === row.ship.originalId)
      .sort((a, b) => a.version - b.version);
    versionButtons.value = versions.length ? versions : [row.ship];
    const resolvedIdx = resolveInitialEditVersionIndex(
      versionButtons.value,
      row.ship.id,
      row.count === 0,
      settingStore.setting.bookmarkedShipIds,
    );
    versionIndex.value = resolvedIdx;
    const initialMaster = versionButtons.value[resolvedIdx] ?? row.ship;

    const cloned = cloneDeep(row.stockData);
    const initMaxHpImp = getMaxHpImprovement(initialMaster, cloned.level);
    cloned.improvement.hp = Math.max(0, Math.min(initMaxHpImp, cloned.improvement.hp));
    cloned.improvement.asw = canImproveAsw(initialMaster)
      ? Math.max(0, Math.min(9, cloned.improvement.asw))
      : 0;
    draft.value = cloned;
    originalStock.value = row.count > 0 ? cloneDeep(row.stockData) : null;
    rawImpHp.value = cloned.improvement.hp;
    rawImpAsw.value = cloned.improvement.asw;
    spEffectItemId.value = row.spEffectItemId;
    const initialLuck = row.count > 0 ? row.luck : initialMaster.luck;
    editLuck.value = Math.max(
      initialMaster.luck,
      Math.min(Math.max(initialMaster.luck, initialMaster.maxLuck), initialLuck),
    );
    rawImpLuck.value = Math.max(0, editLuck.value - initialMaster.luck);
    editSlots.value = Ship.getSlots(row.stockData.slots, initialMaster);
    versionSlotsCache.clear();
    versionSlotsCache.set(initialMaster.id, editSlots.value.slice());
    busy.value = false;
    confirmDeleteOpen.value = false;
  },
  { immediate: true },
);

watch(
  () => (props.readOnly ? stockStore.tempShipStock : stockStore.shipStock),
  () => {
    if (props.open && !busy.value) {
      confirmDeleteOpen.value = false;
      emit('update:open', false);
    }
  },
);

function getShipName(ship: ShipMaster): string {
  return formatShipName(ship, needTrans.value, t);
}

function setVersion(idx: number): void {
  if (props.readOnly || idx === versionIndex.value) return;
  const prevMaster = selectedMaster.value;
  const nextMaster = versionButtons.value[idx];
  if (!prevMaster || !nextMaster || !draft.value) return;
  versionSlotsCache.set(prevMaster.id, editSlots.value.slice());
  versionIndex.value = idx;
  const normalized = normalizeDraftOnVersionChange({
    prevMaster,
    nextMaster,
    level: draft.value.level,
    editLuck: editLuck.value,
    impHp: draft.value.improvement.hp,
    impAsw: draft.value.improvement.asw,
    rawImpLuck: rawImpLuck.value,
    rawImpHp: rawImpHp.value,
    rawImpAsw: rawImpAsw.value,
    slots: editSlots.value,
  });
  editLuck.value = normalized.editLuck;
  const cachedSlots = versionSlotsCache.get(nextMaster.id);
  draft.value.improvement.hp = normalized.impHp;
  draft.value.improvement.asw = normalized.impAsw;
  editSlots.value = cachedSlots ? cachedSlots.slice() : normalized.slots;
}

function setLevel(val: number): void {
  if (!draft.value || !selectedMaster.value) return;
  const nextLv = Math.max(1, Math.min(Const.MAX_LEVEL, Math.round(val)));
  draft.value.level = nextLv;
  const cap = getMaxHpImprovement(selectedMaster.value, nextLv);
  draft.value.improvement.hp = Math.max(0, Math.min(cap, rawImpHp.value));
}

function setLuck(val: number): void {
  const master = selectedMaster.value;
  if (!master) return;
  const nextLuck = Math.max(master.luck, Math.min(Math.max(master.luck, master.maxLuck), Math.round(val)));
  editLuck.value = nextLuck;
  rawImpLuck.value = Math.max(0, nextLuck - master.luck);
}

function setHpImp(val: number): void {
  if (!draft.value) return;
  const nextHpImp = Math.max(0, Math.min(maxHpImp.value, Math.round(val)));
  draft.value.improvement.hp = nextHpImp;
  rawImpHp.value = nextHpImp;
}

function setAswImp(val: number): void {
  if (!draft.value || !aswImprovable.value) return;
  const nextAswImp = Math.max(0, Math.min(9, Math.round(val)));
  draft.value.improvement.asw = nextAswImp;
  rawImpAsw.value = nextAswImp;
}

function setSlotAt(idx: number, val: number): void {
  const master = selectedMaster.value;
  if (!master) return;
  const minSlot = master.slots[idx] ?? 0;
  const next = editSlots.value.slice();
  next[idx] = Math.max(minSlot, Math.min(255, Math.round(val)));
  editSlots.value = next;
}

function resetSlots(): void {
  const master = selectedMaster.value;
  if (!master) return;
  editSlots.value = Ship.getSlots(undefined, master);
}

function toggleArea(area: number): void {
  if (!draft.value) return;
  draft.value.area = draft.value.area !== area ? area : 0;
}

function toggleFav(): void {
  const id = selectedMaster.value?.id;
  if (!id) return;
  const current = settingStore.setting.bookmarkedShipIds;
  const next = current.includes(id)
    ? current.filter((v) => v !== id)
    : [...current, id];
  void settingStore.patchSetting({ bookmarkedShipIds: next });
}

function onFormEnter(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229 || props.readOnly || busy.value) return;
  if (event.target instanceof HTMLInputElement) {
    event.preventDefault();
    if (event.target.value.trim() === '') {
      event.target.blur();
      return;
    }
    if (isExisting.value) {
      void updateExistingStock();
    } else {
      void commitNewStock();
    }
  }
}

async function commitNewStock(): Promise<void> {
  if (props.readOnly || busy.value || !draft.value || !selectedMaster.value) return;
  busy.value = true;
  try {
    const next = buildCommittedShipStock({
      draft: draft.value,
      originalStock: originalStock.value,
      master: selectedMaster.value,
      editLuck: editLuck.value,
      spEffectItemId: spEffectItemId.value,
      slots: editSlots.value,
      isNew: true,
    });
    const stockAll = stockStore.shipStock.slice();
    const maxId = max(stockAll.map((v) => v.uniqueId)) ?? 1;
    next.uniqueId = maxId + 1;
    stockAll.push(next);
    stockStore.setNeedShipStockDiff(false);
    await stockStore.updateShipStock(stockAll);
    emit('update:open', false);
  } finally {
    busy.value = false;
  }
}

async function updateExistingStock(): Promise<void> {
  if (props.readOnly || busy.value || !draft.value || !selectedMaster.value || !draft.value.uniqueId) return;
  busy.value = true;
  try {
    const next = buildCommittedShipStock({
      draft: draft.value,
      originalStock: originalStock.value,
      master: selectedMaster.value,
      editLuck: editLuck.value,
      spEffectItemId: spEffectItemId.value,
      slots: editSlots.value,
      isNew: false,
    });
    const stockAll = stockStore.shipStock.slice();
    const idx = stockAll.findIndex((v) => v.uniqueId === next.uniqueId);
    if (idx >= 0) {
      stockAll[idx] = next;
      stockStore.setNeedShipStockDiff(false);
      await stockStore.updateShipStock(stockAll);
      emit('update:open', false);
    }
  } finally {
    busy.value = false;
  }
}

async function deleteExistingStock(): Promise<void> {
  if (props.readOnly || busy.value || !draft.value?.uniqueId) return;
  busy.value = true;
  confirmDeleteOpen.value = false;
  try {
    const targetId = draft.value.uniqueId;
    const nextList = stockStore.shipStock.filter((v) => v.uniqueId !== targetId);
    stockStore.setNeedShipStockDiff(false);
    await stockStore.updateShipStock(nextList);
    emit('update:open', false);
  } finally {
    busy.value = false;
  }
}

function hpModBadgeVariant(tone: 'danger' | 'success' | 'neutral') {
  if (tone === 'danger') return 'danger' as const;
  if (tone === 'success') return 'success' as const;
  return 'neutral' as const;
}
</script>

<template>
  <UiDialog
    :open="props.open && Boolean(draft && selectedMaster)"
    :title="selectedMaster ? getShipName(selectedMaster) : ''"
    class="w-[min(95vw,42rem)]"
    body-class="max-h-[80vh] overflow-y-auto p-3.5 sm:p-4 text-xs"
    @update:open="(val) => emit('update:open', val)"
  >
    <form
      v-if="draft && selectedMaster && preview"
      class="space-y-3 text-xs sm:space-y-3.5"
      @submit.prevent
      @keydown.enter="onFormEnter"
    >
      <!-- Hero header with remodel artwork (998x182, left face crop) -->
      <div
        class="relative flex shrink-0 flex-col overflow-hidden rounded-xl border border-border-subtle sm:min-h-[92px] sm:flex-row sm:items-center"
        :style="{
          background: 'linear-gradient(115deg, color-mix(in oklch, var(--accent) 10%, var(--bg-surface)) 0%, var(--bg-surface) 60%)',
        }"
      >
        <!-- Artwork area (full strip on mobile, left background on sm+) -->
        <div class="relative h-[74px] w-full shrink-0 overflow-hidden sm:absolute sm:inset-0 sm:h-full">
          <img
            v-if="heroImgSrc"
            :src="heroImgSrc"
            :alt="selectedMaster.name"
            class="pointer-events-none z-0 select-none"
            :class="heroImgStage === 'remodel'
              ? 'absolute inset-y-0 left-0 h-full w-auto max-w-none object-contain object-left'
              : 'absolute top-1/2 left-2.5 h-[40px] w-[160px] -translate-y-1/2 object-contain'"
            @error="handleHeroImgError"
          />

          <!-- Smooth fade overlay keeping face untouched (sm+ only) -->
          <div
            class="pointer-events-none absolute inset-0 z-[1] hidden sm:block"
            :style="{
              background: 'linear-gradient(to right, transparent 0%, transparent 150px, color-mix(in oklch, var(--bg-surface) 82%, transparent) 215px, var(--bg-surface) 275px)',
            }"
          ></div>
        </div>

        <!-- Controls (below artwork on mobile, right side on sm+) -->
        <div class="relative z-10 flex min-w-0 flex-1 flex-col gap-2 border-t border-border-subtle/70 bg-surface/90 px-3 py-2 sm:ml-auto sm:items-end sm:justify-between sm:border-t-0 sm:bg-transparent sm:py-2.5 sm:pr-3 sm:pl-[220px]">
          <div class="flex flex-wrap items-center gap-1.5 sm:justify-end">
            <img
              v-if="draft.area > 0 && draft.area <= maxAreas"
              :src="assetUrl(`img/tags/area${draft.area}_min.webp`)"
              :alt="`area-${draft.area}`"
              class="h-7 w-6 shrink-0 object-contain"
            />
            <UiBadge :variant="isExisting ? 'info' : 'neutral'">
              {{ isExisting ? t('Database.在籍') : t('UI.新規着任') }}
            </UiBadge>
            <UiButton
              variant="ghost"
              size="icon"
              class="h-7 w-7"
              :class="isFav ? 'text-pink-500' : 'text-text-muted'"
              :aria-label="String(t('Fleet.お気に入り'))"
              @click="toggleFav"
            >
              <IconHeart v-if="isFav" class="h-4 w-4" />
              <IconHeartOutline v-else class="h-4 w-4" />
            </UiButton>
            <a
              :href="ShipMaster.getWikiURL(selectedMaster)"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-accent hover:bg-subtle hover:underline"
            >
              wiki
              <IconOpenInNew class="h-3 w-3" />
            </a>
          </div>

          <div v-if="versionButtons.length > 1" class="flex flex-wrap gap-1 sm:justify-end">
            <button
              v-for="(ship, i) in versionButtons"
              :key="`ver-${ship.id}`"
              type="button"
              :disabled="props.readOnly"
              class="h-6.5 rounded-md border px-2 text-[11px] backdrop-blur-xs transition-colors"
              :class="[
                props.readOnly ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                versionIndex === i
                  ? 'border-accent/60 bg-accent-soft font-medium text-accent'
                  : 'border-border-subtle bg-surface/85 text-text-secondary hover:bg-subtle',
              ]"
              @click="setVersion(i)"
            >
              {{ getShipName(ship) }}
            </button>
          </div>
        </div>
      </div>

      <!-- Level & modernization with inline previews -->
      <section class="space-y-3 border-t border-border-subtle pt-3">
        <!-- Level -->
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-1">
            <UiButton
              v-for="lv in levelPresets.list"
              :key="`lv-${lv}`"
              variant="outline"
              size="xs"
              :disabled="props.readOnly"
              :class="draft.level === lv ? 'border-accent/60 bg-accent-soft text-accent' : ''"
              @click="setLevel(lv)"
            >
              Lv{{ lv }}
            </UiButton>
            <UiButton
              v-if="levelPresets.nextLv"
              variant="outline"
              size="xs"
              :disabled="props.readOnly"
              class="border-status-warning/50 text-status-warning"
              @click="setLevel(levelPresets.nextLv)"
            >
              {{ t('UI.次改装') }} Lv{{ levelPresets.nextLv }}
            </UiButton>
          </div>
          <div class="flex items-center gap-2.5">
            <label class="w-20 shrink-0 sm:w-24">
              <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.練度(Lv)') }}</span>
              <UiNumberInput
                :model-value="draft.level"
                :min="1"
                :max="Const.MAX_LEVEL"
                :disabled="props.readOnly"
                class="h-8 text-xs tabular-nums"
                @update:model-value="setLevel"
              />
            </label>
            <div class="flex-1 pt-3">
              <UiSlider
                :model-value="[draft.level]"
                :min="1"
                :max="Const.MAX_LEVEL"
                :disabled="props.readOnly"
                @update:model-value="(v) => setLevel(v[0] ?? draft!.level)"
              />
            </div>
            <div class="w-24 shrink-0 pt-3 text-right text-[11px] text-text-muted tabular-nums sm:w-28">
              1–{{ Const.MAX_LEVEL }}
            </div>
          </div>
        </div>

        <!-- Luck -->
        <div class="flex items-center gap-2.5">
          <label class="w-20 shrink-0 sm:w-24">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Common.運') }}</span>
            <UiNumberInput
              :model-value="editLuck"
              :min="selectedMaster.luck"
              :max="Math.max(selectedMaster.luck, selectedMaster.maxLuck)"
              :disabled="props.readOnly || !luckImprovable"
              class="h-8 text-xs tabular-nums"
              @update:model-value="setLuck"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="[editLuck]"
              :min="selectedMaster.luck"
              :max="Math.max(selectedMaster.luck + 1, selectedMaster.maxLuck)"
              :disabled="props.readOnly || !luckImprovable"
              @update:model-value="(v) => setLuck(v[0] ?? editLuck)"
            />
          </div>
          <div class="flex w-24 shrink-0 items-center justify-end gap-1 pt-3 text-right text-[11px] tabular-nums sm:w-28">
            <span
              v-if="preview.impLuck > 0"
              class="rounded bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-600 dark:text-teal-400"
            >
              +{{ preview.impLuck }}
            </span>
            <span class="text-text-muted">max {{ selectedMaster.maxLuck }}</span>
          </div>
        </div>

        <!-- HP improvement -->
        <div class="flex items-center gap-2.5">
          <label class="w-20 shrink-0 sm:w-24">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.耐久改修') }}</span>
            <UiNumberInput
              :model-value="draft.improvement.hp"
              :min="0"
              :max="maxHpImp"
              :disabled="props.readOnly || maxHpImp === 0"
              class="h-8 text-xs tabular-nums"
              @update:model-value="setHpImp"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="[draft.improvement.hp]"
              :min="0"
              :max="Math.max(1, maxHpImp)"
              :disabled="props.readOnly || maxHpImp === 0"
              @update:model-value="(v) => setHpImp(v[0] ?? 0)"
            />
          </div>
          <div
            class="flex w-24 shrink-0 items-center justify-end gap-1 pt-3 text-right text-[11px] tabular-nums sm:w-28"
            :title="`${t('UI.大破率')} ${preview.taihaRate}`"
          >
            <span class="font-semibold text-text-primary">HP {{ preview.hp }}</span>
            <UiBadge :variant="hpModBadgeVariant(preview.hpMod4.tone)" class="px-1.5 py-0 text-[10px]">
              {{ preview.hpMod4.label }}
            </UiBadge>
          </div>
        </div>

        <!-- ASW improvement -->
        <div class="flex items-center gap-2.5">
          <label class="w-20 shrink-0 sm:w-24">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.対潜改修') }}</span>
            <UiNumberInput
              :model-value="draft.improvement.asw"
              :min="0"
              :max="9"
              :disabled="props.readOnly || !aswImprovable"
              class="h-8 text-xs tabular-nums"
              @update:model-value="setAswImp"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="[draft.improvement.asw]"
              :min="0"
              :max="9"
              :disabled="props.readOnly || !aswImprovable"
              @update:model-value="(v) => setAswImp(v[0] ?? 0)"
            />
          </div>
          <div class="flex w-24 shrink-0 items-center justify-end gap-1 pt-3 text-right text-[11px] tabular-nums sm:w-28">
            <span v-if="aswImprovable" class="font-semibold text-text-primary">
              {{ t('Common.対潜') }} {{ preview.asw }}
            </span>
            <span v-else class="text-text-muted">—</span>
          </div>
        </div>
      </section>

      <!-- Ex slot & SP effect item -->
      <section class="flex flex-wrap items-center justify-between gap-2.5 border-t border-border-subtle pt-3">
        <UiSwitch
          :model-value="draft.releaseExpand"
          :disabled="props.readOnly"
          :label="String(t('Database.補強増設開放済'))"
          @update:model-value="(val) => { if (draft) draft.releaseExpand = val; }"
        />

        <div class="inline-flex items-center gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5 text-[11px]">
          <button
            v-for="opt in ([
              { value: 0, label: t('Common.なし'), icon: '' },
              { value: 1, label: t('Database.海色リボン'), icon: 'img/util/miiro_min.png' },
              { value: 2, label: t('Database.白たすき'), icon: 'img/util/tasuki_min.png' },
            ] as const)"
            :key="opt.value"
            type="button"
            :disabled="props.readOnly"
            class="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded px-2 transition-colors disabled:opacity-50"
            :class="spEffectItemId === opt.value
              ? 'bg-surface font-medium text-accent shadow-xs'
              : 'text-text-secondary hover:text-text-primary'"
            @click="spEffectItemId = opt.value"
          >
            <img v-if="opt.icon" :src="assetUrl(opt.icon)" alt="" class="h-4 w-2.5 object-contain" />
            <span>{{ opt.label }}</span>
          </button>
        </div>
      </section>

      <!-- Hangar / Slot expansion editor -->
      <section v-if="showSlotEditor" class="space-y-2 border-t border-border-subtle pt-3">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-[11px] font-medium text-text-secondary">
            <IconAirplane class="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>{{ t('Fleet.格納庫増設') }}</span>
            <span
              v-if="preview.expandedSlotTotal > 0"
              class="rounded bg-teal-700/90 px-1.5 py-px text-[10px] font-bold text-white tabular-nums"
            >
              +{{ preview.expandedSlotTotal }}
            </span>
          </div>
          <UiButton
            v-if="preview.expandedSlotTotal > 0"
            variant="ghost"
            size="xs"
            :disabled="props.readOnly"
            @click="resetSlots"
          >
            <IconRefresh class="mr-1 h-3 w-3" />
            {{ t('UI.基準値に戻す') }}
          </UiButton>
        </div>

        <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <div
            v-for="(slotVal, sIdx) in editSlots"
            :key="`edit-slot-${sIdx}`"
            class="flex flex-col gap-1 rounded-lg border p-2"
            :class="preview.expandedSlotDiffs[sIdx] > 0
              ? 'border-teal-500/60 bg-teal-500/10'
              : 'border-border-subtle bg-elevated/50'"
          >
            <div class="flex items-center justify-between text-[10px] tabular-nums">
              <span class="text-text-muted">#{{ sIdx + 1 }} ({{ selectedMaster.slots[sIdx] ?? 0 }})</span>
              <span
                v-if="preview.expandedSlotDiffs[sIdx] > 0"
                class="font-bold text-teal-700 dark:text-teal-300"
              >
                +{{ preview.expandedSlotDiffs[sIdx] }}
              </span>
            </div>
            <div class="flex items-center gap-1">
              <button
                type="button"
                :disabled="props.readOnly || slotVal <= (selectedMaster.slots[sIdx] ?? 0)"
                class="inline-flex h-6.5 w-6.5 shrink-0 cursor-pointer items-center justify-center rounded border border-border-subtle bg-surface text-text-secondary hover:bg-subtle disabled:opacity-40"
                @click="setSlotAt(sIdx, slotVal - 1)"
              >
                <IconMinus class="h-3 w-3" />
              </button>
              <UiNumberInput
                :model-value="slotVal"
                :min="selectedMaster.slots[sIdx] ?? 0"
                :max="255"
                :disabled="props.readOnly"
                class="h-6.5 min-w-0 flex-1 px-1 text-center text-xs tabular-nums"
                @update:model-value="(val) => setSlotAt(sIdx, val)"
              />
              <button
                type="button"
                :disabled="props.readOnly || slotVal >= 255"
                class="inline-flex h-6.5 w-6.5 shrink-0 cursor-pointer items-center justify-center rounded border border-border-subtle bg-surface text-text-secondary hover:bg-subtle disabled:opacity-40"
                @click="setSlotAt(sIdx, slotVal + 1)"
              >
                <IconPlus class="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Area tags -->
      <section class="space-y-2 border-t border-border-subtle pt-3">
        <div class="flex items-center gap-2">
          <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Database.お札') }}</span>
          <div class="h-px flex-1 bg-border-subtle"></div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            :disabled="props.readOnly"
            class="cursor-pointer rounded border-2 px-2 py-2 text-[11px] transition-opacity [writing-mode:vertical-rl] disabled:opacity-40"
            :class="draft.area === 0
              ? 'border-accent bg-accent-soft font-medium text-accent opacity-100'
              : 'border-border-strong text-text-muted opacity-50 hover:opacity-80'"
            @click="if (draft) draft.area = 0;"
          >
            {{ t('Database.札なし') }}
          </button>
          <button
            v-for="area in maxAreas"
            :key="`edit-area-${area}`"
            type="button"
            :disabled="props.readOnly"
            class="cursor-pointer rounded transition-opacity disabled:opacity-40"
            :class="draft.area === area ? 'opacity-100 ring-2 ring-accent/70' : 'opacity-35 hover:opacity-70'"
            @click="toggleArea(area)"
          >
            <img
              :src="assetUrl(`img/tags/area${area}.webp`)"
              :alt="`area-${area}`"
              class="h-[54px] w-[40px] object-contain"
            />
          </button>
        </div>
      </section>
    </form>

    <template #footer>
      <div class="flex w-full flex-wrap items-center gap-1.5">
        <UiButton
          v-if="isExisting"
          variant="danger"
          size="sm"
          class="mr-auto"
          :disabled="busy || props.readOnly"
          @click="confirmDeleteOpen = true"
        >
          {{ t('Database.除籍') }}
        </UiButton>
        <div class="ml-auto flex flex-wrap items-center gap-1.5">
          <UiButton
            v-if="isExisting"
            variant="outline"
            size="sm"
            :disabled="busy || props.readOnly"
            @click="commitNewStock"
          >
            {{ t('UI.もう1隻着任') }}
          </UiButton>
          <UiButton
            variant="ghost"
            size="sm"
            @click="emit('update:open', false)"
          >
            {{ t('Common.戻る') }}
          </UiButton>
          <UiButton
            v-if="isExisting"
            variant="primary"
            size="sm"
            :disabled="busy || props.readOnly"
            @click="updateExistingStock"
          >
            {{ t('Common.更新') }}
          </UiButton>
          <UiButton
            v-else
            variant="primary"
            size="sm"
            :disabled="busy || props.readOnly"
            @click="commitNewStock"
          >
            {{ t('Database.着任') }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiDialog>

  <UiDialog
    v-model:open="confirmDeleteOpen"
    :title="String(t('Common.確認'))"
    class="w-[min(92vw,24rem)]"
  >
    <p class="text-xs text-text-primary">{{ t('Database.本当に除籍しますか？') }}</p>
    <template #footer>
      <UiButton variant="ghost" size="sm" @click="confirmDeleteOpen = false">
        {{ t('Database.やっぱやめとく') }}
      </UiButton>
      <UiButton variant="danger" size="sm" :disabled="busy" @click="deleteExistingStock">
        {{ t('Database.除籍') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
