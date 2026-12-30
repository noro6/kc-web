<script setup lang="ts">
import { useVirtualizer } from '@tanstack/vue-virtual';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconArrowLeftDropCircleOutline from '~icons/mdi/arrow-left-drop-circle-outline';
import IconCheckboxMarkedOutline from '~icons/mdi/checkbox-marked-outline';
import IconCheckboxMultipleMarkedOutline from '~icons/mdi/checkbox-multiple-marked-outline';
import IconClose from '~icons/mdi/close';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconMagnify from '~icons/mdi/magnify';
import IconPlus from '~icons/mdi/plus';
import IconTagRemoveOutline from '~icons/mdi/tag-remove-outline';
import Const from '@/classes/const';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type { AreaTagMemo } from '@/classes/siteSetting';
import {
  AREA_DRAG_MIME,
  countActivePoolDetailFilters,
  type AreaPoolFilter,
  type AreaPoolScope,
  type AreaPoolSortKey,
  type AreaShipItem,
} from '@/lib/shipAreaManagerHelper';
import { SHIP_NATIONALITIES } from '@/lib/shipManagerFilter';
import { assetUrl } from '@/lib/utils';
import { useAreaManagerStore } from '@/stores/areaManager';
import {
  UiButton,
  UiInput,
  UiPopover,
  UiSelect,
  UiSwitch,
  type SelectOption,
} from '@/components/ui';

interface Props {
  ships: readonly AreaShipItem[];
  totalCount: number;
  unassignedCount: number;
  assignedCount: number;
  maxAreas: number;
  filter: AreaPoolFilter;
  memoMap: ReadonlyMap<number, AreaTagMemo>;
  readOnly: boolean;
  getShipName: (ship: ShipMaster) => string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filter': [value: AreaPoolFilter];
  'reset-filter': [];
  'assign-indices': [indices: number[], targetArea: number];
  'remove-indices': [indices: number[]];
  'hover-ship': [ship: AreaShipItem, event: MouseEvent];
  'leave-ship': [];
}>();

const { t } = useI18n();
const areaStore = useAreaManagerStore();
const scrollContainerRef = ref<HTMLElement | null>(null);
const filterPopoverOpen = ref(false);
const targetPopoverOpen = ref(false);

const hasValidTargetArea = computed(
  () => props.maxAreas > 0 && areaStore.activeTargetArea >= 1 && areaStore.activeTargetArea <= props.maxAreas,
);

const activeTargetMemo = computed(() => props.memoMap.get(areaStore.activeTargetArea));
const activeTargetLabel = computed(() => (
  !hasValidTargetArea.value
    ? String(t('UI.札なし'))
    : (activeTargetMemo.value?.name ? activeTargetMemo.value.name : `${t('UI.札')} ${areaStore.activeTargetArea}`)
));

function selectTargetArea(area: number): void {
  areaStore.setActiveTargetArea(area, props.maxAreas);
  targetPopoverOpen.value = false;
}

const activeDetailCount = computed(() => countActivePoolDetailFilters(props.filter));

const sortOptions = computed<SelectOption[]>(() => [
  { value: 'level', label: String(t('Common.Lv')) },
  { value: 'type', label: String(t('Database.艦種')) },
  { value: 'luck', label: String(t('Common.運')) },
  { value: 'name', label: String(t('Database.名称')) },
]);

const scopeOptions = computed<Array<{ value: AreaPoolScope; label: string; count: number }>>(() => [
  { value: 'unassigned', label: String(t('UI.未割当')), count: props.unassignedCount },
  { value: 'all', label: String(t('ItemList.すべて')), count: props.totalCount },
  { value: 'assigned', label: String(t('UI.割当済')), count: props.assignedCount },
]);

const virtualizer = useVirtualizer(
  computed(() => ({
    count: props.ships.length,
    getScrollElement: () => scrollContainerRef.value,
    estimateSize: () => 52,
    overscan: 10,
    getItemKey: (idx: number) => props.ships[idx]?.stockIndex ?? idx,
  })),
);

const virtualRows = computed(() => virtualizer.value.getVirtualItems());
const totalSize = computed(() => virtualizer.value.getTotalSize());

const showUnassignDropZone = computed(
  () => !props.readOnly && areaStore.draggingSource === 'board',
);

function patchFilter(patch: Partial<AreaPoolFilter>): void {
  emit('update:filter', { ...props.filter, ...patch });
}

function toggleTypeIndex(idx: number): void {
  const current = props.filter.selectedTypeIndices;
  const next = current.includes(idx)
    ? current.filter((v) => v !== idx)
    : [...current, idx];
  patchFilter({ selectedTypeIndices: next });
}

function toggleNationality(val: number): void {
  patchFilter({ nationalityValue: props.filter.nationalityValue === val ? null : val });
}

function handleRowClick(ship: AreaShipItem): void {
  if (props.readOnly) return;
  if (areaStore.clickMode === 'select') {
    areaStore.togglePoolSelection(ship.stockIndex);
    return;
  }
  if (!hasValidTargetArea.value) return;
  emit('assign-indices', [ship.stockIndex], areaStore.activeTargetArea);
}

function handleQuickAssign(ship: AreaShipItem, event: MouseEvent): void {
  event.stopPropagation();
  if (props.readOnly || !hasValidTargetArea.value) return;
  emit('assign-indices', [ship.stockIndex], areaStore.activeTargetArea);
}

function handleToggleCheckbox(ship: AreaShipItem, event: MouseEvent): void {
  event.stopPropagation();
  areaStore.togglePoolSelection(ship.stockIndex);
}

function formatDuplicateTitle(ship: AreaShipItem): string {
  const parts: string[] = [
    `${t('UI.未割当')} ${ship.summary.freeCount}`,
  ];
  for (let i = 0; i < ship.summary.assignedAreas.length; i += 1) {
    const a = ship.summary.assignedAreas[i];
    const name = props.memoMap.get(a.area)?.name || `${t('UI.札')}${a.area}`;
    parts.push(`${name}: ${a.count}`);
  }
  return String(t('UI.同名艦内訳', {
    total: ship.summary.totalCount,
    detail: parts.join(' / '),
  }));
}

function handleAssignSelected(): void {
  if (props.readOnly || !hasValidTargetArea.value || !areaStore.selectedPoolIndices.size) return;
  emit('assign-indices', Array.from(areaStore.selectedPoolIndices), areaStore.activeTargetArea);
  areaStore.clearPoolSelection();
}

// HTML5 D&D: pool ship drag start (setData BEFORE reactive store updates)
function onShipDragStart(ship: AreaShipItem, event: DragEvent): void {
  if (props.readOnly || !hasValidTargetArea.value) {
    event.preventDefault();
    return;
  }
  const indices = areaStore.selectedPoolIndices.has(ship.stockIndex)
    ? Array.from(areaStore.selectedPoolIndices)
    : [ship.stockIndex];

  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(
      AREA_DRAG_MIME,
      JSON.stringify({ stockIndices: indices, fromArea: ship.area }),
    );
  }
  emit('leave-ship');
  areaStore.startDrag(indices, ship.area, 'pool');
}

function onShipDragEnd(): void {
  areaStore.endDrag();
}

// Drop zone to unassign ships dragged from area cards
function hasValidRemovePayload(event: DragEvent): boolean {
  if (props.readOnly) return false;
  if (areaStore.draggingSource === 'board') return true;
  return Boolean(event.dataTransfer?.types.includes(AREA_DRAG_MIME));
}

function onUnassignDragEnter(event: DragEvent): void {
  if (!hasValidRemovePayload(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  areaStore.setDragOver(0);
}

function onUnassignDragOver(event: DragEvent): void {
  if (!hasValidRemovePayload(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  if (areaStore.dragOverArea !== 0) {
    areaStore.setDragOver(0);
  }
}

function onUnassignDragLeave(event: DragEvent): void {
  const current = event.currentTarget as HTMLElement | null;
  const related = event.relatedTarget as Node | null;
  if (current && related && current.contains(related)) return;
  if (areaStore.dragOverArea === 0) {
    areaStore.setDragOver(null);
  }
}

function onUnassignDrop(event: DragEvent): void {
  if (!hasValidRemovePayload(event)) return;
  event.preventDefault();
  let indices = areaStore.draggingStockIndices.slice();
  if (!indices.length && event.dataTransfer) {
    const raw = event.dataTransfer.getData(AREA_DRAG_MIME);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { stockIndices?: number[] };
        if (Array.isArray(parsed.stockIndices)) {
          indices = parsed.stockIndices.filter((n) => typeof n === 'number');
        }
      } catch {
        // ignore invalid payload
      }
    }
  }
  areaStore.endDrag();
  if (props.readOnly || !indices.length) return;
  emit('remove-indices', indices);
}
</script>

<template>
  <section
    class="flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-xs lg:sticky lg:top-[5.25rem] lg:h-[calc(100vh-6.25rem)]"
  >
    <!-- Header: active target & click mode -->
    <div class="shrink-0 space-y-2 border-b border-border-subtle bg-elevated/60 p-2.5">
      <div class="flex items-center justify-between gap-2">
        <UiPopover v-if="props.maxAreas > 0" v-model:open="targetPopoverOpen" align="start" class="w-[min(86vw,18rem)] p-2.5 text-xs">
          <template #trigger>
            <button
              type="button"
              class="flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-1 py-0.5 text-left transition-colors hover:border-border-subtle hover:bg-subtle/70"
            >
              <img
                v-if="hasValidTargetArea"
                :src="assetUrl(`img/tags/area${areaStore.activeTargetArea}_min.webp`)"
                :alt="`area-${areaStore.activeTargetArea}`"
                class="h-6 w-5 shrink-0 object-contain"
                draggable="false"
              />
              <div class="min-w-0">
                <div class="text-[10px] leading-none text-text-muted">{{ t('UI.配備先') }}</div>
                <div class="truncate text-xs font-semibold text-text-primary">{{ activeTargetLabel }}</div>
              </div>
            </button>
          </template>
          <div class="grid grid-cols-3 gap-1">
            <button
              v-for="a in props.maxAreas"
              :key="`pool-target-${a}`"
              type="button"
              class="flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-1 text-left transition-colors"
              :class="areaStore.activeTargetArea === a
                ? 'border-accent bg-accent-soft text-text-primary'
                : 'border-transparent hover:border-border-subtle hover:bg-subtle'"
              @click="selectTargetArea(a)"
            >
              <img
                :src="assetUrl(`img/tags/area${a}_min.webp`)"
                :alt="`area-${a}`"
                class="h-5 w-4 shrink-0 object-contain"
                draggable="false"
              />
              <span class="truncate text-[10px] font-medium">
                {{ props.memoMap.get(a)?.name || `#${a}` }}
              </span>
            </button>
          </div>
        </UiPopover>
        <div v-else class="flex min-w-0 items-center gap-1.5">
          <div class="min-w-0">
            <div class="text-[10px] leading-none text-text-muted">{{ t('UI.配備先') }}</div>
            <div class="truncate text-xs font-semibold text-text-muted">{{ t('UI.札なし') }}</div>
          </div>
        </div>

        <div
          v-if="!props.readOnly"
          class="inline-flex h-7 shrink-0 items-center rounded-md border border-border-subtle bg-subtle p-0.5 text-[11px]"
        >
          <button
            type="button"
            class="inline-flex h-5.5 cursor-pointer items-center gap-1 rounded px-2 transition-colors"
            :class="areaStore.clickMode === 'assign' ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            @click="areaStore.clickMode = 'assign'"
          >
            <IconArrowLeftDropCircleOutline class="h-3.5 w-3.5" />
            <span>{{ t('UI.即配備') }}</span>
          </button>
          <button
            type="button"
            class="inline-flex h-5.5 cursor-pointer items-center gap-1 rounded px-2 transition-colors"
            :class="areaStore.clickMode === 'select' ? 'bg-surface font-medium text-accent shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            @click="areaStore.clickMode = 'select'"
          >
            <IconCheckboxMultipleMarkedOutline class="h-3.5 w-3.5" />
            <span>{{ t('UI.複数選択') }}</span>
          </button>
        </div>
      </div>

      <!-- Scope pills -->
      <div class="grid grid-cols-3 gap-1 rounded-lg bg-subtle p-0.5">
        <button
          v-for="opt in scopeOptions"
          :key="opt.value"
          type="button"
          class="inline-flex h-6.5 cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 text-[11px] transition-colors"
          :class="props.filter.scope === opt.value
            ? 'bg-surface font-semibold text-text-primary shadow-xs'
            : 'text-text-secondary hover:text-text-primary'"
          @click="patchFilter({ scope: opt.value })"
        >
          <span class="truncate">{{ opt.label }}</span>
          <span class="text-[10px] text-text-muted tabular-nums">{{ opt.count }}</span>
        </button>
      </div>

      <!-- Search + Sort + Detail filter popover -->
      <div class="flex items-center gap-1.5">
        <div class="relative min-w-0 flex-1">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            :model-value="props.filter.searchWord"
            :placeholder="String(t('Database.名称検索'))"
            class="h-7 pr-6 pl-7 text-xs"
            @update:model-value="(val) => patchFilter({ searchWord: String(val) })"
          />
          <button
            v-if="props.filter.searchWord"
            type="button"
            class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
            @click="patchFilter({ searchWord: '' })"
          >
            <IconClose class="h-3 w-3" />
          </button>
        </div>

        <UiSelect
          :model-value="props.filter.sortKey"
          :options="sortOptions"
          class="w-[82px] shrink-0"
          @update:model-value="(val) => patchFilter({ sortKey: val as AreaPoolSortKey })"
        />

        <UiPopover v-model:open="filterPopoverOpen" align="end" class="w-72 space-y-3">
          <template #trigger>
            <button
              type="button"
              class="relative inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-subtle bg-elevated text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary"
              :class="activeDetailCount > 0 ? 'border-accent/60 bg-accent-soft/50 text-accent' : ''"
              :title="String(t('UI.詳細絞り込み'))"
            >
              <IconFilterVariant class="h-4 w-4" />
              <span
                v-if="activeDetailCount > 0"
                class="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-accent px-0.5 text-[9px] font-semibold text-accent-foreground tabular-nums"
              >
                {{ activeDetailCount }}
              </span>
            </button>
          </template>

          <div class="space-y-2.5 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-text-primary">{{ t('UI.詳細絞り込み') }}</span>
              <UiButton variant="ghost" size="xs" @click="emit('reset-filter')">
                {{ t('Common.リセット') }}
              </UiButton>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <UiSwitch
                :model-value="props.filter.onlyDaihatsu"
                :label="String(t('UI.大発可'))"
                @update:model-value="(val) => patchFilter({ onlyDaihatsu: val })"
              />
              <UiSwitch
                :model-value="props.filter.onlyKamisha"
                :label="String(t('UI.内火艇可'))"
                @update:model-value="(val) => patchFilter({ onlyKamisha: val })"
              />
              <UiSwitch
                :model-value="props.filter.onlyExpanded"
                :label="String(t('UI.補強増設済'))"
                @update:model-value="(val) => patchFilter({ onlyExpanded: val })"
              />
              <UiSwitch
                :model-value="props.filter.onlySlotExpanded"
                :label="String(t('UI.格納庫増設済'))"
                @update:model-value="(val) => patchFilter({ onlySlotExpanded: val })"
              />
              <UiSwitch
                :model-value="props.filter.onlyBookmarked"
                :label="String(t('Fleet.お気に入り'))"
                @update:model-value="(val) => patchFilter({ onlyBookmarked: val })"
              />
              <UiSwitch
                :model-value="props.filter.onlyHasSub"
                :label="String(t('UI.サブ艦あり'))"
                @update:model-value="(val) => patchFilter({ onlyHasSub: val })"
              />
              <UiSwitch
                :model-value="props.filter.onlyFinal"
                :label="String(t('UI.最終改装のみ'))"
                @update:model-value="(val) => patchFilter({ onlyFinal: val })"
              />
            </div>

            <div class="space-y-1.5 border-t border-border-subtle pt-2">
              <div class="text-[11px] font-medium text-text-secondary">{{ t('Database.国籍') }}</div>
              <div class="flex flex-wrap gap-1">
                <button
                  v-for="nat in SHIP_NATIONALITIES"
                  :key="nat.value"
                  type="button"
                  class="cursor-pointer rounded border px-2 py-0.5 text-[11px] transition-colors"
                  :class="props.filter.nationalityValue === nat.value
                    ? 'border-accent bg-accent-soft font-medium text-accent'
                    : 'border-border-subtle bg-subtle/60 text-text-secondary hover:text-text-primary'"
                  @click="toggleNationality(nat.value)"
                >
                  {{ t(`Database.${nat.text}`) }}
                </button>
              </div>
            </div>
          </div>
        </UiPopover>
      </div>

      <!-- Ship type chips -->
      <div class="flex flex-wrap items-center gap-1">
        <button
          v-for="(def, idx) in Const.SHIP_TYPES_ALT"
          :key="def.text"
          type="button"
          class="cursor-pointer rounded border px-1.5 py-0.5 text-[10px] leading-tight transition-colors"
          :class="props.filter.selectedTypeIndices.includes(idx)
            ? 'border-accent bg-accent-soft font-medium text-accent'
            : 'border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary'"
          @click="toggleTypeIndex(idx)"
        >
          {{ t(`SType.${def.text}`) }}
        </button>
        <button
          v-if="props.filter.selectedTypeIndices.length > 0"
          type="button"
          class="cursor-pointer rounded px-1.5 py-0.5 text-[10px] text-text-muted hover:text-text-primary"
          @click="patchFilter({ selectedTypeIndices: [] })"
        >
          {{ t('Database.解除') }}
        </button>
      </div>
    </div>

    <!-- Unassign drop zone (visible only when dragging from a board card) -->
    <div
      v-if="showUnassignDropZone"
      class="mx-2 mt-2 flex shrink-0 items-center justify-center gap-2 rounded-lg border-2 border-dashed px-3 py-3 text-xs font-medium transition-colors"
      :class="areaStore.dragOverArea === 0
        ? 'border-status-danger bg-status-danger-soft text-status-danger'
        : 'border-border-strong bg-subtle/70 text-text-secondary'"
      @dragenter="onUnassignDragEnter"
      @dragover="onUnassignDragOver"
      @dragleave="onUnassignDragLeave"
      @drop="onUnassignDrop"
    >
      <IconTagRemoveOutline class="h-4.5 w-4.5 shrink-0" />
      <span>{{ t('UI.ここにドロップで札を解除') }}</span>
    </div>

    <!-- Virtualized ship list -->
    <div
      ref="scrollContainerRef"
      class="min-h-[220px] max-h-[60vh] flex-1 overflow-y-auto px-1.5 py-1.5 lg:min-h-0 lg:max-h-none"
    >
      <div
        v-if="!props.ships.length"
        class="flex h-36 flex-col items-center justify-center gap-2 px-4 text-center text-xs text-text-muted"
      >
        <p>{{ t('Common.探したけど見つからなかったよ') }}</p>
        <UiButton variant="outline" size="xs" @click="emit('reset-filter')">
          {{ t('Common.リセット') }}
        </UiButton>
      </div>

      <div v-else class="relative w-full" :style="{ height: `${totalSize}px` }">
        <div
          v-for="vRow in virtualRows"
          :key="String(vRow.key)"
          :style="{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: `${vRow.size}px`,
            transform: `translateY(${vRow.start}px)`,
          }"
          class="pb-1"
        >
          <div
            v-if="props.ships[vRow.index]"
            :draggable="!props.readOnly && hasValidTargetArea"
            class="group flex h-full cursor-pointer items-center gap-1.5 rounded-md border px-1.5 transition-colors"
            :class="[
              areaStore.selectedPoolIndices.has(props.ships[vRow.index].stockIndex)
                ? 'border-accent bg-accent-soft/60'
                : 'border-transparent hover:border-border-subtle hover:bg-subtle/70',
              areaStore.draggingStockIndices.includes(props.ships[vRow.index].stockIndex)
                ? 'opacity-40'
                : '',
            ]"
            @dragstart="(e: DragEvent) => onShipDragStart(props.ships[vRow.index], e)"
            @dragend="onShipDragEnd"
            @click="handleRowClick(props.ships[vRow.index])"
          >
            <!-- Selection checkbox -->
            <button
              v-if="!props.readOnly && (areaStore.clickMode === 'select' || areaStore.selectedPoolIndices.size > 0)"
              type="button"
              class="inline-flex h-4.5 w-4.5 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:text-accent"
              :class="areaStore.selectedPoolIndices.has(props.ships[vRow.index].stockIndex) ? 'text-accent' : ''"
              @click="(e: MouseEvent) => handleToggleCheckbox(props.ships[vRow.index], e)"
            >
              <IconCheckboxMarkedOutline
                v-if="areaStore.selectedPoolIndices.has(props.ships[vRow.index].stockIndex)"
                class="h-4 w-4"
              />
              <span v-else class="block h-3.5 w-3.5 rounded-sm border border-border-strong"></span>
            </button>

            <!-- Banner (tooltip hover restricted to banner image area) -->
            <div
              class="relative h-[28px] w-[112px] shrink-0 overflow-hidden rounded-sm bg-subtle"
              @mouseenter="(e: MouseEvent) => emit('hover-ship', props.ships[vRow.index], e)"
              @mouseleave="emit('leave-ship')"
            >
              <img
                :src="assetUrl(`img/ship/banner/${props.ships[vRow.index].master.id}.png`)"
                :alt="props.ships[vRow.index].master.name"
                draggable="false"
                class="block h-full w-full object-cover"
              />
              <img
                v-if="props.ships[vRow.index].expand"
                :src="assetUrl('img/util/slot_ex.png')"
                alt="ex"
                draggable="false"
                class="pointer-events-none absolute right-0 bottom-0 h-[18px] w-[18px] object-contain"
              />
              <span
                v-if="props.ships[vRow.index].expandedSlotTotal > 0"
                class="pointer-events-none absolute bottom-0.5 left-0.5 inline-flex items-center gap-0.5 rounded bg-teal-700/90 px-1 py-px text-[9px] leading-none font-bold text-white tabular-nums shadow-xs"
              >
                <IconAirplane class="h-2.5 w-2.5" />
                +{{ props.ships[vRow.index].expandedSlotTotal }}
              </span>
              <img
                v-if="props.ships[vRow.index].area > 0"
                :src="assetUrl(`img/tags/area${props.ships[vRow.index].area}_min.webp`)"
                alt="area"
                draggable="false"
                class="pointer-events-none absolute top-0 left-0 h-[24px] w-[18px] object-contain drop-shadow"
              />
            </div>

            <!-- Info -->
            <div class="min-w-0 flex-1 leading-tight">
              <div class="flex items-center gap-1">
                <span class="truncate text-[11px] font-medium text-text-primary">
                  {{ props.getShipName(props.ships[vRow.index].master) }}
                </span>
                <img
                  v-if="props.ships[vRow.index].spEffectItemId > 0"
                  :src="assetUrl(`img/util/${props.ships[vRow.index].spEffectItemId === 1 ? 'miiro_min' : 'tasuki_min'}.png`)"
                  alt="sp-item"
                  draggable="false"
                  class="h-4 w-[10px] shrink-0 object-contain"
                />
              </div>
              <div class="mt-0.5 flex flex-nowrap items-center gap-x-1.5 overflow-hidden text-[10px] tabular-nums">
                <span class="shrink-0 font-semibold text-accent">Lv{{ props.ships[vRow.index].level }}</span>
                <span class="shrink-0 text-text-secondary">{{ t('Common.運') }}{{ props.ships[vRow.index].luck }}</span>
                <span
                  v-if="props.ships[vRow.index].summary.totalCount >= 2"
                  class="inline-flex min-w-0 shrink-0 items-center gap-0.5 overflow-hidden rounded px-1 py-0 text-[9px] font-medium whitespace-nowrap"
                  :class="props.ships[vRow.index].summary.freeCount <= 1
                    ? 'bg-status-warning-soft text-status-warning'
                    : 'bg-subtle text-text-secondary'"
                  :title="formatDuplicateTitle(props.ships[vRow.index])"
                >
                  <span>{{ t('UI.残') }}{{ props.ships[vRow.index].summary.freeCount }}/{{ props.ships[vRow.index].summary.totalCount }}</span>
                  <img
                    v-for="assigned in props.ships[vRow.index].summary.assignedAreas.slice(0, 2)"
                    :key="`sub-${props.ships[vRow.index].stockIndex}-${assigned.area}`"
                    :src="assetUrl(`img/tags/area${assigned.area}_min.webp`)"
                    :alt="`area-${assigned.area}`"
                    draggable="false"
                    class="h-3 w-2.5 shrink-0 object-contain"
                  />
                </span>
              </div>
            </div>

            <!-- Quick assign button -->
            <button
              v-if="!props.readOnly && hasValidTargetArea && props.ships[vRow.index].area !== areaStore.activeTargetArea"
              type="button"
              class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary opacity-75 transition-colors hover:border-accent hover:bg-accent hover:text-accent-foreground group-hover:opacity-100"
              :title="`${activeTargetLabel} ${t('Common.配備')}`"
              @click="(e: MouseEvent) => handleQuickAssign(props.ships[vRow.index], e)"
            >
              <IconPlus class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Bottom floating batch action bar -->
    <div
      v-if="!props.readOnly && areaStore.selectedPoolIndices.size > 0"
      class="flex shrink-0 items-center justify-between gap-2 border-t border-accent/40 bg-accent-soft px-2.5 py-2 text-xs"
    >
      <span class="font-medium text-text-primary tabular-nums">
        {{ t('UI.選択中件数', { count: areaStore.selectedPoolIndices.size }) }}
      </span>
      <div class="flex items-center gap-1.5">
        <UiButton variant="primary" size="xs" :disabled="!hasValidTargetArea" @click="handleAssignSelected">
          {{ activeTargetLabel }} {{ t('Common.配備') }}
        </UiButton>
        <UiButton variant="ghost" size="xs" @click="areaStore.clearPoolSelection()">
          {{ t('UI.選択解除') }}
        </UiButton>
      </div>
    </div>
  </section>
</template>
