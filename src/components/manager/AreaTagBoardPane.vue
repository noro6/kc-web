<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconTagRemoveOutline from '~icons/mdi/tag-remove-outline';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type { AreaTagMemo } from '@/classes/siteSetting';
import {
  AREA_DRAG_MIME,
  type AreaBoardGroup,
  type AreaShipItem,
} from '@/lib/shipAreaManagerHelper';
import { assetUrl } from '@/lib/utils';
import { useAreaManagerStore } from '@/stores/areaManager';
import { UiButton } from '@/components/ui';
import AreaTagCard from './AreaTagCard.vue';

interface Props {
  allGroups: readonly AreaBoardGroup[];
  memoMap: ReadonlyMap<number, AreaTagMemo>;
  maxAreas: number;
  hideEmptyAreas: boolean;
  minimizeAreas: ReadonlySet<number>;
  readOnly: boolean;
  isFiltered?: boolean;
  unfilteredCounts?: ReadonlyMap<number, number>;
  getShipName: (ship: ShipMaster) => string;
}

const props = withDefaults(defineProps<Props>(), {
  isFiltered: false,
  unfilteredCounts: undefined,
});

const emit = defineEmits<{
  'toggle-minimize': [area: number];
  'request-reset-area': [area: number];
  'move-indices': [indices: number[], targetArea: number];
  'remove-indices': [indices: number[]];
  'save-memo': [area: number, name: string, memo: string];
  'hover-ship': [ship: AreaShipItem, event: MouseEvent];
  'leave-ship': [];
}>();

const { t } = useI18n();
const areaStore = useAreaManagerStore();
const boardRootRef = ref<HTMLElement | null>(null);

const visibleGroups = computed(() => {
  if (areaStore.viewMode === 'focus') {
    const focused = props.allGroups.find((g) => g.area === areaStore.activeTargetArea);
    return focused ? [focused] : props.allGroups.slice(0, 1);
  }
  if (props.hideEmptyAreas) {
    return props.allGroups.filter((g) => g.totalCount > 0);
  }
  return props.allGroups;
});

function getShortLabel(area: number): string {
  const name = props.memoMap.get(area)?.name;
  if (!name) return `${area}`;
  return name.length > 6 ? `${name.slice(0, 6)}…` : name;
}

function handleChipClick(area: number): void {
  areaStore.setActiveTargetArea(area, props.maxAreas);
  if (areaStore.viewMode === 'focus') return;
  const el = boardRootRef.value?.querySelector(`[data-area-card="${area}"]`);
  el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function handleToggleFocus(area: number): void {
  if (areaStore.viewMode === 'focus' && areaStore.activeTargetArea === area) {
    areaStore.viewMode = 'grid';
  } else {
    areaStore.setActiveTargetArea(area, props.maxAreas);
    areaStore.viewMode = 'focus';
  }
}

function handleBatchMove(targetArea: number): void {
  if (props.readOnly || !areaStore.selectedBoardIndices.size) return;
  emit('move-indices', Array.from(areaStore.selectedBoardIndices), targetArea);
  areaStore.clearBoardSelection();
}

function handleBatchRemove(): void {
  if (props.readOnly || !areaStore.selectedBoardIndices.size) return;
  emit('remove-indices', Array.from(areaStore.selectedBoardIndices));
  areaStore.clearBoardSelection();
}

// Quick-nav chip D&D handlers
function isAllInArea(area: number, indices: readonly number[]): boolean {
  const group = props.allGroups.find((g) => g.area === area);
  if (!group || !indices.length) return false;
  const set = new Set<number>();
  for (let i = 0; i < group.headers.length; i += 1) {
    const ships = group.headers[i].ships;
    for (let j = 0; j < ships.length; j += 1) {
      set.add(ships[j].stockIndex);
    }
  }
  return indices.every((idx) => set.has(idx));
}

function canAcceptChipDrop(area: number, event: DragEvent): boolean {
  if (props.readOnly) return false;
  if (areaStore.draggingStockIndices.length > 0) {
    if (areaStore.draggingSource === 'board' && isAllInArea(area, areaStore.draggingStockIndices)) {
      return false;
    }
    return true;
  }
  return Boolean(event.dataTransfer?.types.includes(AREA_DRAG_MIME));
}

function onChipDragEnter(area: number, event: DragEvent): void {
  if (!canAcceptChipDrop(area, event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  areaStore.setDragOver(area);
}

function onChipDragOver(area: number, event: DragEvent): void {
  if (!canAcceptChipDrop(area, event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  if (areaStore.dragOverArea !== area) {
    areaStore.setDragOver(area);
  }
}

function onChipDragLeave(area: number, event: DragEvent): void {
  const current = event.currentTarget as HTMLElement | null;
  const related = event.relatedTarget as Node | null;
  if (current && related && current.contains(related)) return;
  if (areaStore.dragOverArea === area) {
    areaStore.setDragOver(null);
  }
}

function onChipDrop(area: number, event: DragEvent): void {
  if (!canAcceptChipDrop(area, event)) return;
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
  emit('move-indices', indices, area);
}
</script>

<template>
  <div ref="boardRootRef" class="flex min-w-0 flex-col gap-2.5">
    <!-- Quick navigation strip (also acts as drop targets!) -->
    <div
      class="flex gap-1.5 overflow-x-auto rounded-xl border border-border-subtle bg-elevated/60 p-1.5 lg:sticky lg:top-[5.25rem] lg:z-10 lg:backdrop-blur-xs"
    >
      <button
        v-for="group in props.allGroups"
        :key="`chip-${group.area}`"
        type="button"
        class="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-left transition-all"
        :class="[
          areaStore.dragOverArea === group.area
            ? 'scale-105 border-accent bg-accent text-accent-foreground ring-2 ring-accent'
            : areaStore.activeTargetArea === group.area
              ? 'border-accent bg-accent-soft font-semibold text-text-primary shadow-xs'
              : group.totalCount > 0
                ? 'border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary'
                : 'border-transparent bg-subtle/50 text-text-muted hover:bg-surface hover:text-text-secondary',
        ]"
        :title="props.memoMap.get(group.area)?.name || `${t('UI.札')} ${group.area}`"
        @click="handleChipClick(group.area)"
        @dragenter="(e: DragEvent) => onChipDragEnter(group.area, e)"
        @dragover="(e: DragEvent) => onChipDragOver(group.area, e)"
        @dragleave="(e: DragEvent) => onChipDragLeave(group.area, e)"
        @drop="(e: DragEvent) => onChipDrop(group.area, e)"
      >
        <img
          :src="assetUrl(`img/tags/area${group.area}_min.webp`)"
          :alt="`area-${group.area}`"
          class="h-6 w-5 shrink-0 object-contain"
          draggable="false"
        />
        <div class="leading-none">
          <div class="text-[10px]">{{ getShortLabel(group.area) }}</div>
          <div
            class="mt-0.5 text-[10px] tabular-nums"
            :class="areaStore.dragOverArea === group.area ? 'text-accent-foreground/90' : 'text-text-muted'"
          >
            {{ group.totalCount }}
          </div>
        </div>
      </button>
    </div>

    <!-- Empty filtered hint -->
    <div
      v-if="!visibleGroups.length"
      class="rounded-xl border border-border-subtle bg-surface p-8 text-center text-xs text-text-muted"
    >
      {{ t('Common.探したけど見つからなかったよ') }}
    </div>

    <!-- Area cards -->
    <div
      v-else
      class="grid gap-2.5"
      :class="areaStore.viewMode === 'focus' ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-2'"
    >
      <AreaTagCard
        v-for="group in visibleGroups"
        :key="`board-area-${group.area}`"
        :group="group"
        :memo="props.memoMap.get(group.area)"
        :max-areas="props.maxAreas"
        :minimized="props.minimizeAreas.has(group.area)"
        :is-focused="areaStore.viewMode === 'focus'"
        :read-only="props.readOnly"
        :is-filtered="props.isFiltered"
        :total-area-count="props.unfilteredCounts?.get(group.area) ?? group.totalCount"
        :get-ship-name="props.getShipName"
        @toggle-minimize="emit('toggle-minimize', group.area)"
        @toggle-focus="handleToggleFocus(group.area)"
        @request-reset-area="emit('request-reset-area', $event)"
        @move-indices="(indices, target) => emit('move-indices', indices, target)"
        @remove-indices="(indices) => emit('remove-indices', indices)"
        @save-memo="(area, name, memo) => emit('save-memo', area, name, memo)"
        @hover-ship="(ship, ev) => emit('hover-ship', ship, ev)"
        @leave-ship="emit('leave-ship')"
      />
    </div>

    <!-- Sticky batch bar for board selections -->
    <div
      v-if="!props.readOnly && areaStore.selectedBoardIndices.size > 0"
      class="sticky bottom-3 z-20 mx-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-accent/60 bg-elevated px-3 py-2 text-xs shadow-xl"
    >
      <span class="font-semibold text-text-primary tabular-nums">
        {{ t('UI.選択中件数', { count: areaStore.selectedBoardIndices.size }) }}
      </span>
      <span class="text-text-muted">|</span>
      <div class="flex flex-wrap items-center gap-1">
        <button
          v-for="a in props.maxAreas"
          :key="`batch-move-${a}`"
          type="button"
          class="cursor-pointer rounded p-0.5 transition-transform hover:scale-110 hover:bg-subtle"
          :title="`${props.memoMap.get(a)?.name || `${t('UI.札')} ${a}`} ${t('Common.配備')}`"
          @click="handleBatchMove(a)"
        >
          <img
            :src="assetUrl(`img/tags/area${a}_min.webp`)"
            :alt="`area-${a}`"
            class="h-6 w-5 object-contain"
            draggable="false"
          />
        </button>
      </div>
      <UiButton variant="danger" size="xs" @click="handleBatchRemove">
        <IconTagRemoveOutline class="h-3.5 w-3.5" />
        <span>{{ t('UI.一括解除') }}</span>
      </UiButton>
      <UiButton variant="ghost" size="xs" @click="areaStore.clearBoardSelection()">
        {{ t('UI.選択解除') }}
      </UiButton>
    </div>
  </div>
</template>
