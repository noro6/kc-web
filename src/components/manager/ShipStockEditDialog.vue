<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import cloneDeep from 'lodash/cloneDeep';
import max from 'lodash/max';
import IconHeart from '~icons/mdi/heart';
import IconOpenInNew from '~icons/mdi/open-in-new';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type { ShipRowData } from '@/lib/shipManagerFilter';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import {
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
const spEffectItemId = ref(0);
const versionButtons = ref<ShipMaster[]>([]);
const versionIndex = ref(0);
const editLuck = ref(0);
const busy = ref(false);
const confirmDeleteOpen = ref(false);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const selectedMaster = computed<ShipMaster | null>(
  () => versionButtons.value[versionIndex.value] ?? props.row?.ship ?? null,
);
const maxAreas = computed(() => masterStore.areaCount);
const isFav = computed(() => {
  const id = props.row?.ship.id;
  return Boolean(id && settingStore.setting.bookmarkedShipIds.includes(id));
});

watch(
  () => [props.open, props.row] as const,
  ([open, row]) => {
    if (!open || !row) return;
    const versions = masterStore.ships
      .filter((v) => v.originalId === row.ship.originalId)
      .sort((a, b) => a.version - b.version);
    versionButtons.value = versions.length ? versions : [row.ship];
    const idx = versionButtons.value.findIndex((v) => v.id === row.ship.id);
    versionIndex.value = idx >= 0 ? idx : 0;
    draft.value = cloneDeep(row.stockData);
    spEffectItemId.value = row.spEffectItemId;
    editLuck.value = row.luck;
    busy.value = false;
    confirmDeleteOpen.value = false;
  },
  { immediate: true },
);

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

function setVersion(idx: number): void {
  versionIndex.value = idx;
  const master = versionButtons.value[idx];
  if (master) {
    editLuck.value = Math.max(master.luck, Math.min(master.maxLuck, editLuck.value));
  }
}

function setLevel(val: number): void {
  if (!draft.value) return;
  draft.value.level = Math.max(1, Math.min(Const.MAX_LEVEL, Math.round(val)));
}

function setLuck(val: number): void {
  const master = selectedMaster.value;
  if (!master) return;
  editLuck.value = Math.max(master.luck, Math.min(master.maxLuck, Math.round(val)));
}

function setHpImp(val: number): void {
  if (!draft.value) return;
  draft.value.improvement.hp = Math.max(0, Math.min(2, Math.round(val)));
}

function setAswImp(val: number): void {
  if (!draft.value) return;
  draft.value.improvement.asw = Math.max(0, Math.min(9, Math.round(val)));
}

function toggleArea(area: number): void {
  if (!draft.value) return;
  draft.value.area = draft.value.area !== area ? area : 0;
}

function buildUpdatedStock(): ShipStock | null {
  if (!draft.value || !selectedMaster.value) return null;
  const next = cloneDeep(draft.value);
  const master = selectedMaster.value;
  next.id = master.id;
  next.improvement.luck = editLuck.value - master.luck;
  next.spEffectItems = [];
  if (spEffectItemId.value === 1) {
    next.spEffectItems.push({ kind: 1, torpedo: 1, armor: 1 });
  } else if (spEffectItemId.value === 2) {
    next.spEffectItems.push({ kind: 2, fire: 2, avoid: 2 });
  }
  const exp = Const.LEVEL_BORDERS.find((v) => v.lv === next.level);
  next.exp = exp ? exp.req : 0;
  next.isManualInput = true;
  return next;
}

async function commitNewStock(): Promise<void> {
  if (props.readOnly || busy.value) return;
  const next = buildUpdatedStock();
  if (!next) return;
  busy.value = true;
  try {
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
  if (props.readOnly || busy.value) return;
  const next = buildUpdatedStock();
  if (!next || !next.uniqueId) return;
  busy.value = true;
  try {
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

function toggleFav(): void {
  const id = props.row?.ship.id;
  if (!id) return;
  const current = settingStore.setting.bookmarkedShipIds;
  const next = current.includes(id)
    ? current.filter((v) => v !== id)
    : [...current, id];
  void settingStore.patchSetting({ bookmarkedShipIds: next });
}
</script>

<template>
  <UiDialog
    :open="props.open && Boolean(draft && selectedMaster)"
    :title="selectedMaster ? getShipName(selectedMaster) : ''"
    class="w-[min(94vw,38rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div v-if="draft && selectedMaster" class="space-y-4 text-xs">
      <!-- Banner & version toggle -->
      <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div class="relative h-[40px] w-[160px] shrink-0">
          <img
            :src="assetUrl(`img/ship/banner/${selectedMaster.id}.png`)"
            :alt="selectedMaster.name"
            class="h-[40px] w-[160px] rounded-xs object-contain"
          />
          <img
            v-if="draft.area > 0 && draft.area <= maxAreas"
            :src="assetUrl(`img/tags/area${draft.area}.webp`)"
            :alt="`area-${draft.area}`"
            class="pointer-events-none absolute -top-2 left-7 h-[58px] w-[42px] object-contain"
          />
        </div>
        <div class="flex flex-wrap gap-1">
          <button
            v-for="(ship, i) in versionButtons"
            :key="`ver-${ship.id}`"
            type="button"
            class="h-7 cursor-pointer rounded-md border px-2 text-[11px] transition-colors"
            :class="versionIndex === i
              ? 'border-accent/60 bg-accent-soft font-medium text-accent'
              : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle'"
            @click="setVersion(i)"
          >
            {{ getShipName(ship) }}
          </button>
        </div>
      </div>

      <div class="space-y-3 border-t border-border-subtle pt-3">
        <!-- Level -->
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div class="flex flex-1 items-center gap-2.5">
            <label class="w-20 shrink-0">
              <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.練度(Lv)') }}</span>
              <UiNumberInput
                :model-value="draft.level"
                :min="1"
                :max="Const.MAX_LEVEL"
                class="h-8 text-xs tabular-nums"
                @update:model-value="setLevel"
              />
            </label>
            <div class="flex-1 pt-3">
              <UiSlider
                :model-value="[draft.level]"
                :min="1"
                :max="Const.MAX_LEVEL"
                @update:model-value="(v) => setLevel(v[0] ?? draft!.level)"
              />
            </div>
          </div>
          <div class="flex shrink-0 gap-1.5 sm:pt-3">
            <UiButton variant="outline" size="xs" @click="setLevel(99)">Lv99</UiButton>
            <UiButton variant="outline" size="xs" @click="setLevel(Const.MAX_LEVEL)">Lv{{ Const.MAX_LEVEL }}</UiButton>
          </div>
        </div>

        <!-- Luck -->
        <div class="flex items-center gap-2.5">
          <label class="w-20 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Common.運') }}</span>
            <UiNumberInput
              :model-value="editLuck"
              :min="selectedMaster.luck"
              :max="selectedMaster.maxLuck"
              class="h-8 text-xs tabular-nums"
              @update:model-value="setLuck"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="[editLuck]"
              :min="selectedMaster.luck"
              :max="Math.max(selectedMaster.luck, selectedMaster.maxLuck)"
              @update:model-value="(v) => setLuck(v[0] ?? editLuck)"
            />
          </div>
        </div>

        <!-- HP improvement -->
        <div class="flex items-center gap-2.5">
          <label class="w-20 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.耐久改修') }}</span>
            <UiNumberInput
              :model-value="draft.improvement.hp"
              :min="0"
              :max="2"
              class="h-8 text-xs tabular-nums"
              @update:model-value="setHpImp"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="[draft.improvement.hp]"
              :min="0"
              :max="2"
              @update:model-value="(v) => setHpImp(v[0] ?? 0)"
            />
          </div>
        </div>

        <!-- ASW improvement -->
        <div class="flex items-center gap-2.5">
          <label class="w-20 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.対潜改修') }}</span>
            <UiNumberInput
              :model-value="draft.improvement.asw"
              :min="0"
              :max="9"
              :disabled="!selectedMaster.maxAsw"
              class="h-8 text-xs tabular-nums"
              @update:model-value="setAswImp"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="[draft.improvement.asw]"
              :min="0"
              :max="9"
              :disabled="!selectedMaster.maxAsw"
              @update:model-value="(v) => setAswImp(v[0] ?? 0)"
            />
          </div>
        </div>
      </div>

      <!-- Ex slot & SP effect item -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-3">
        <UiSwitch
          :model-value="draft.releaseExpand"
          :label="t('Database.補強増設開放済')"
          @update:model-value="(val) => { if (draft) draft.releaseExpand = val; }"
        />
        <div class="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-subtle p-0.5 text-[11px]">
          <button
            v-for="opt in ([
              { value: 0, label: t('Common.なし') },
              { value: 1, label: t('Database.海色リボン') },
              { value: 2, label: t('Database.白たすき') },
            ] as const)"
            :key="opt.value"
            type="button"
            class="h-6 cursor-pointer rounded px-2 transition-colors"
            :class="spEffectItemId === opt.value
              ? 'bg-surface font-medium text-accent shadow-xs'
              : 'text-text-secondary hover:text-text-primary'"
            @click="spEffectItemId = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <!-- Area tags -->
      <div class="flex flex-wrap justify-center gap-1.5 border-t border-border-subtle pt-3">
        <button
          v-for="area in maxAreas"
          :key="`edit-area-${area}`"
          type="button"
          class="cursor-pointer rounded transition-opacity"
          :class="draft.area === area ? 'opacity-100 ring-2 ring-accent/70' : 'opacity-35 hover:opacity-70'"
          @click="toggleArea(area)"
        >
          <img
            :src="assetUrl(`img/tags/area${area}.webp`)"
            :alt="`area-${area}`"
            class="h-[60px] w-[44px] object-contain"
          />
        </button>
      </div>
    </div>

    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-8 w-8"
            :class="isFav ? 'text-pink-500' : 'text-text-muted'"
            :aria-label="t('Fleet.お気に入り')"
            @click="toggleFav"
          >
            <IconHeart class="h-4.5 w-4.5" />
          </UiButton>
          <a
            v-if="selectedMaster"
            :href="ShipMaster.getWikiURL(selectedMaster)"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-0.5 text-xs text-accent hover:underline"
          >
            wiki
            <IconOpenInNew class="h-3 w-3" />
          </a>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <UiButton
            variant="primary"
            size="sm"
            :disabled="busy || props.readOnly"
            @click="commitNewStock"
          >
            {{ t('Database.着任') }}
          </UiButton>
          <UiButton
            variant="outline"
            size="sm"
            :disabled="busy || !draft?.uniqueId || props.readOnly"
            @click="updateExistingStock"
          >
            {{ t('Common.更新') }}
          </UiButton>
          <UiButton
            variant="danger"
            size="sm"
            :disabled="busy || !draft?.uniqueId || props.readOnly"
            @click="confirmDeleteOpen = true"
          >
            {{ t('Database.除籍') }}
          </UiButton>
          <UiButton
            variant="ghost"
            size="sm"
            @click="emit('update:open', false)"
          >
            {{ t('Common.戻る') }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiDialog>

  <UiDialog
    v-model:open="confirmDeleteOpen"
    :title="t('Common.確認')"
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
