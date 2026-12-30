<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCamera from '~icons/mdi/camera';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronUp from '~icons/mdi/chevron-up';
import IconClose from '~icons/mdi/close';
import IconCollapseAll from '~icons/mdi/collapse-all';
import IconExpandAll from '~icons/mdi/expand-all';
import IconMagnify from '~icons/mdi/magnify';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import Convert from '@/classes/convert';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import ShipPickerDialog from '@/components/fleet/ShipPickerDialog.vue';
import type { ViewShip } from '@/composables/shipPickerFilter';
import { captureElement } from '@/lib/captureElement';
import {
  buildAreaShipGroups,
  findStockIndexForAreaAssign,
  findStockIndexForAreaRemove,
  type AreaGroupShip,
} from '@/lib/shipAreaManagerHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import {
  UiButton,
  UiCard,
  UiDialog,
  UiInput,
  UiTooltip,
} from '@/components/ui';

const AREA_DRAG_MIME = 'application/x-kc-area-ship';

interface Props {
  shipStock: readonly ShipStock[];
  readOnly: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'hover-ship': [ship: AreaGroupShip, event: MouseEvent];
  'leave-ship': [];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const searchWord = ref('');
const minimizeArea = ref<Set<number>>(new Set());
const capturing = ref(false);
const captureRootRef = ref<HTMLElement | null>(null);

const shipPickerOpen = ref(false);
const selectedArea = ref(0);
const confirmDialogOpen = ref(false);
const confirmShip = ref<AreaGroupShip | null>(null);
const confirmResetAllOpen = ref(false);

// Reactive D&D state (no direct DOM manipulation)
const draggingShipId = ref(0);
const draggingFromArea = ref(0);
const dragOverArea = ref(0);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const disabledEdit = computed(
  () => !stockStore.shipStock.length || props.readOnly || Boolean(searchWord.value.trim()),
);

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

const areaGroups = computed(() =>
  buildAreaShipGroups(
    masterStore.ships,
    props.shipStock,
    masterStore.areaCount,
    searchWord.value,
    needTrans.value ? getShipName : undefined,
  ),
);

function expandAll(): void {
  minimizeArea.value = new Set();
}

function collapseAll(): void {
  const next = new Set<number>();
  for (let i = 1; i <= masterStore.areaCount; i += 1) {
    next.add(i);
  }
  minimizeArea.value = next;
}

function toggleMinimize(area: number): void {
  const next = new Set(minimizeArea.value);
  if (next.has(area)) next.delete(area);
  else next.add(area);
  minimizeArea.value = next;
}

function openAssignPicker(area: number): void {
  if (disabledEdit.value) return;
  selectedArea.value = area;
  shipPickerOpen.value = true;
}

async function handleAssignShip(ship: ViewShip): Promise<void> {
  if (disabledEdit.value || selectedArea.value <= 0) return;
  const idx = findStockIndexForAreaAssign(stockStore.shipStock, ship);
  if (idx < 0) return;
  const nextList = stockStore.shipStock.slice();
  nextList[idx] = { ...nextList[idx], area: selectedArea.value };
  stockStore.setNeedShipStockDiff(false);
  await stockStore.updateShipStock(nextList);
}

function handleClickShip(area: number, ship: AreaGroupShip): void {
  if (disabledEdit.value) return;
  emit('leave-ship');
  confirmShip.value = ship;
  selectedArea.value = area;
  confirmDialogOpen.value = true;
}

function handleClickResetArea(area: number): void {
  if (disabledEdit.value) return;
  confirmShip.value = null;
  selectedArea.value = area;
  confirmDialogOpen.value = true;
}

async function handleConfirmRemoveShip(): Promise<void> {
  if (!confirmShip.value || selectedArea.value <= 0) return;
  const idx = findStockIndexForAreaRemove(
    stockStore.shipStock,
    selectedArea.value,
    confirmShip.value,
  );
  if (idx >= 0) {
    const nextList = stockStore.shipStock.slice();
    nextList[idx] = { ...nextList[idx], area: 0 };
    stockStore.setNeedShipStockDiff(false);
    await stockStore.updateShipStock(nextList);
  }
  confirmDialogOpen.value = false;
  confirmShip.value = null;
}

async function handleConfirmResetArea(): Promise<void> {
  const targetArea = selectedArea.value;
  if (targetArea <= 0) return;
  const nextList = stockStore.shipStock.map((s) => (
    s.area === targetArea ? { ...s, area: 0 } : s
  ));
  stockStore.setNeedShipStockDiff(false);
  await stockStore.updateShipStock(nextList);
  confirmDialogOpen.value = false;
}

async function handleConfirmResetAll(): Promise<void> {
  const nextList = stockStore.shipStock.map((s) => (s.area !== 0 ? { ...s, area: 0 } : s));
  stockStore.setNeedShipStockDiff(false);
  await stockStore.updateShipStock(nextList);
  confirmResetAllOpen.value = false;
}

// HTML5 D&D handlers
function onShipDragStart(ship: AreaGroupShip, fromArea: number, event: DragEvent): void {
  if (disabledEdit.value) {
    event.preventDefault();
    return;
  }
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(
      AREA_DRAG_MIME,
      JSON.stringify({ uniqueId: ship.unique, fromArea }),
    );
  }
  emit('leave-ship');
  draggingShipId.value = ship.unique;
  draggingFromArea.value = fromArea;
}

function onShipDragEnd(): void {
  draggingShipId.value = 0;
  draggingFromArea.value = 0;
  dragOverArea.value = 0;
}

function onAreaDragEnter(area: number, event: DragEvent): void {
  if (disabledEdit.value) return;
  if (draggingFromArea.value === area) return;
  const hasPayload = Boolean(
    draggingShipId.value || event.dataTransfer?.types.includes(AREA_DRAG_MIME),
  );
  if (!hasPayload) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dragOverArea.value = area;
}

function onAreaDragOver(area: number, event: DragEvent): void {
  if (disabledEdit.value || draggingFromArea.value === area) return;
  const hasPayload = Boolean(
    draggingShipId.value || event.dataTransfer?.types.includes(AREA_DRAG_MIME),
  );
  if (!hasPayload) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  if (dragOverArea.value !== area) {
    dragOverArea.value = area;
  }
}

function onAreaDragLeave(area: number, event: DragEvent): void {
  const current = event.currentTarget as HTMLElement | null;
  const related = event.relatedTarget as Node | null;
  if (current && related && current.contains(related)) return;
  if (dragOverArea.value === area) {
    dragOverArea.value = 0;
  }
}

async function onAreaDrop(targetArea: number, event: DragEvent): Promise<void> {
  event.preventDefault();
  let uniqueId = draggingShipId.value;
  if (!uniqueId && event.dataTransfer) {
    const raw = event.dataTransfer.getData(AREA_DRAG_MIME);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { uniqueId?: number };
        if (typeof parsed.uniqueId === 'number') uniqueId = parsed.uniqueId;
      } catch {
        // ignore invalid payload
      }
    }
  }
  onShipDragEnd();
  if (!uniqueId || disabledEdit.value) return;

  const idx = stockStore.shipStock.findIndex((s) => s.uniqueId === uniqueId);
  if (idx < 0 || stockStore.shipStock[idx].area === targetArea) return;
  const nextList = stockStore.shipStock.slice();
  nextList[idx] = { ...nextList[idx], area: targetArea };
  stockStore.setNeedShipStockDiff(false);
  await stockStore.updateShipStock(nextList);
}

async function captureTagManager(): Promise<void> {
  const el = captureRootRef.value;
  if (!el || capturing.value) return;
  capturing.value = true;
  emit('leave-ship');
  try {
    await nextTick();
    await new Promise((resolve) => window.setTimeout(resolve, 50));
    const canvas = await captureElement(el, { scale: 1 });
    const imageType = settingStore.setting.imageType === 'png' ? 'png' : 'jpeg';
    const link = document.createElement('a');
    link.href = canvas.toDataURL(imageType === 'png' ? 'image/png' : 'image/jpeg');
    link.download = `area_tag_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${imageType}`;
    link.click();
  } finally {
    capturing.value = false;
  }
}
</script>

<template>
  <div class="space-y-2.5 py-2 text-xs">
    <!-- Toolbar -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="relative min-w-[180px] flex-1 sm:max-w-xs">
        <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          v-model="searchWord"
          :placeholder="String(t('Database.名称検索'))"
          class="h-8 pr-7 pl-7 text-xs"
        />
        <button
          v-if="searchWord"
          type="button"
          class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
          @click="searchWord = ''"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <div class="ml-auto flex items-center gap-1">
        <UiTooltip side="bottom">
          <UiButton variant="ghost" size="icon" class="h-8 w-8" @click="expandAll">
            <IconExpandAll class="h-4.5 w-4.5" />
          </UiButton>
          <template #content>{{ t('Database.全て展開') }}</template>
        </UiTooltip>
        <UiTooltip side="bottom">
          <UiButton variant="ghost" size="icon" class="h-8 w-8" @click="collapseAll">
            <IconCollapseAll class="h-4.5 w-4.5" />
          </UiButton>
          <template #content>{{ t('Database.全て折りたたむ') }}</template>
        </UiTooltip>
        <UiTooltip side="bottom">
          <UiButton variant="ghost" size="icon" class="h-8 w-8" :disabled="capturing" @click="captureTagManager">
            <IconCamera class="h-4.5 w-4.5" />
          </UiButton>
          <template #content>{{ t('Common.スクリーンショットを保存') }}</template>
        </UiTooltip>
        <UiTooltip side="bottom">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-8 w-8 text-text-secondary hover:text-status-danger"
            :disabled="disabledEdit"
            @click="confirmResetAllOpen = true"
          >
            <IconTrashCanOutline class="h-4.5 w-4.5" />
          </UiButton>
          <template #content>{{ t('Database.お札一斉解除') }}</template>
        </UiTooltip>
      </div>
    </div>

    <!-- Area cards container (capture target) -->
    <div
      ref="captureRootRef"
      class="grid gap-2"
      :class="capturing
        ? 'w-[1780px] grid-cols-2 rounded-lg border border-border-strong bg-surface p-3'
        : 'grid-cols-1 md:grid-cols-2'"
    >
      <UiCard
        v-for="data in areaGroups"
        :key="`area-${data.area}`"
        :class="[
          'relative transition-shadow',
          capturing ? 'px-3 py-1.5 shadow-none' : 'px-2.5 py-2.5',
          minimizeArea.has(data.area) && !capturing ? 'h-[60px] overflow-hidden' : '',
          dragOverArea === data.area ? 'ring-2 ring-inset ring-accent shadow-[inset_0_0_60px_rgba(20,160,255,0.25)]' : '',
        ].filter(Boolean).join(' ')"
        @dragenter="(e: DragEvent) => onAreaDragEnter(data.area, e)"
        @dragover="(e: DragEvent) => onAreaDragOver(data.area, e)"
        @dragleave="(e: DragEvent) => onAreaDragLeave(data.area, e)"
        @drop="(e: DragEvent) => onAreaDrop(data.area, e)"
      >
        <!-- Card header (hidden during capture) -->
        <div v-if="!capturing" class="mb-2 flex items-center gap-2">
          <img
            :src="assetUrl(`img/tags/area${data.area}.webp`)"
            :alt="`area-${data.area}`"
            class="pointer-events-none absolute top-0 left-2.5 h-[54px] w-[40px] object-contain"
            draggable="false"
          />
          <UiButton
            variant="primary"
            size="xs"
            class="ml-12"
            :disabled="disabledEdit"
            @click="openAssignPicker(data.area)"
          >
            {{ t('Common.配備') }}
          </UiButton>
          <UiButton
            variant="outline"
            size="xs"
            :disabled="disabledEdit"
            @click="handleClickResetArea(data.area)"
          >
            {{ t('Database.解散') }}
          </UiButton>
          <UiButton
            variant="ghost"
            size="icon"
            class="ml-auto h-7 w-7"
            @click="toggleMinimize(data.area)"
          >
            <IconChevronDown v-if="minimizeArea.has(data.area)" class="h-4 w-4" />
            <IconChevronUp v-else class="h-4 w-4" />
          </UiButton>
        </div>

        <!-- Ships grouped by type -->
        <template v-if="!minimizeArea.has(data.area) || capturing">
          <div v-for="header in data.headers" :key="`type-${header.text}`" class="mt-1 first:mt-0">
            <div class="flex items-center gap-1.5" :class="capturing ? 'mt-1.5 mb-1' : 'mb-0.5'">
              <span class="text-[11px] font-medium text-text-secondary">{{ t(`SType.${header.text}`) }}</span>
              <span class="text-[10px] text-text-muted tabular-nums">({{ header.ships.length }})</span>
              <div class="h-px flex-1 bg-border-subtle"></div>
            </div>

            <div
              class="gap-0.5"
              :class="capturing
                ? 'flex flex-wrap'
                : 'grid grid-cols-2 min-[500px]:grid-cols-3 sm:flex sm:flex-wrap'"
            >
              <div
                v-for="(ship, i) in header.ships"
                :key="`area-${data.area}-${ship.unique}-${i}`"
                :draggable="!disabledEdit && !capturing"
                class="rounded border border-transparent p-0.5 transition-colors hover:bg-subtle/80"
                :class="[
                  capturing ? 'flex h-[32px] items-center' : 'sm:flex sm:h-[32px] sm:items-center',
                  !disabledEdit && !capturing ? 'cursor-move' : 'cursor-default',
                  draggingShipId === ship.unique ? 'opacity-40' : '',
                ]"
                @dragstart="(e: DragEvent) => onShipDragStart(ship, data.area, e)"
                @dragend="onShipDragEnd"
                @click="handleClickShip(data.area, ship)"
                @mouseenter="(e: MouseEvent) => emit('hover-ship', ship, e)"
                @mouseleave="emit('leave-ship')"
              >
                <div class="relative shrink-0">
                  <img
                    :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)"
                    :alt="`ship-${ship.data.id}`"
                    draggable="false"
                    class="block object-contain"
                    :class="capturing ? 'h-[30px] w-[120px]' : 'h-[36px] w-[144px] sm:h-[30px] sm:w-[120px]'"
                  />
                  <img
                    v-if="ship.expand"
                    :src="assetUrl('img/util/slot_ex.png')"
                    alt="slot_ex"
                    draggable="false"
                    class="pointer-events-none absolute right-0 bottom-0 h-[25px] w-[25px] object-contain"
                  />
                  <img
                    v-if="capturing"
                    :src="assetUrl(`img/tags/area${data.area}.webp`)"
                    alt="area-badge"
                    draggable="false"
                    class="pointer-events-none absolute -bottom-1 left-[22px] h-[40px] w-[29px] object-contain"
                  />
                </div>
                <div
                  class="ml-0.5 min-w-0 text-[10px] leading-tight"
                  :class="capturing ? 'block' : 'flex items-center gap-1.5 sm:block'"
                >
                  <div class="flex items-center gap-1 tabular-nums">
                    <span class="text-accent">Lv <strong class="font-semibold">{{ ship.level }}</strong></span>
                    <span class="hidden text-text-secondary sm:inline">
                      {{ t('Common.運') }} <strong class="font-semibold">{{ ship.luck }}</strong>
                    </span>
                  </div>
                  <div class="w-[80px] truncate text-text-primary">{{ getShipName(ship.data) }}</div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </UiCard>
    </div>

    <!-- Ship picker dialog (locked to stock only) -->
    <ShipPickerDialog
      v-model:open="shipPickerOpen"
      :enabled-user-ship="false"
      :force-stock-only="true"
      @select="handleAssignShip"
    />

    <!-- Confirm single ship removal or area reset -->
    <UiDialog
      v-model:open="confirmDialogOpen"
      :title="t('Common.確認')"
      class="w-[min(92vw,24rem)]"
    >
      <div class="space-y-3 text-xs">
        <div v-if="confirmShip" class="flex items-center gap-2">
          <img
            :src="assetUrl(`img/ship/banner/${confirmShip.data.id}.png`)"
            :alt="confirmShip.data.name"
            class="h-[30px] w-[120px] shrink-0 object-contain"
          />
          <div class="min-w-0">
            <div class="text-[11px] tabular-nums">
              <span class="text-accent">Lv:{{ confirmShip.level }}</span>
              <span class="ml-1.5 text-text-secondary">{{ t('Common.運') }} {{ confirmShip.luck }}</span>
            </div>
            <div class="truncate font-medium text-text-primary">{{ getShipName(confirmShip.data) }}</div>
          </div>
        </div>
        <p class="text-text-primary">
          {{ confirmShip ? t('Database.札を解除します。よろしいですか？') : t('Database.解散します。よろしいですか？') }}
        </p>
      </div>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="confirmDialogOpen = false">
          {{ t('Common.戻る') }}
        </UiButton>
        <UiButton
          v-if="confirmShip"
          variant="danger"
          size="sm"
          @click="handleConfirmRemoveShip"
        >
          {{ t('Database.解除') }}
        </UiButton>
        <UiButton
          v-else
          variant="danger"
          size="sm"
          @click="handleConfirmResetArea"
        >
          {{ t('Database.解散') }}
        </UiButton>
      </template>
    </UiDialog>

    <!-- Confirm reset all area tags -->
    <UiDialog
      v-model:open="confirmResetAllOpen"
      :title="t('Database.お札一斉解除')"
      class="w-[min(92vw,24rem)]"
    >
      <p class="text-xs text-text-primary">{{ t('Database.札を解除します。よろしいですか？') }}</p>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="confirmResetAllOpen = false">
          {{ t('Common.戻る') }}
        </UiButton>
        <UiButton variant="danger" size="sm" @click="handleConfirmResetAll">
          {{ t('Database.解除') }}
        </UiButton>
      </template>
    </UiDialog>
  </div>
</template>
