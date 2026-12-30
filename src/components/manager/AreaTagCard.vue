<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconCheck from '~icons/mdi/check';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronUp from '~icons/mdi/chevron-up';
import IconClose from '~icons/mdi/close';
import IconDotsVertical from '~icons/mdi/dots-vertical';
import IconFullscreen from '~icons/mdi/fullscreen';
import IconFullscreenExit from '~icons/mdi/fullscreen-exit';
import IconPencilOutline from '~icons/mdi/pencil-outline';
import IconTagRemoveOutline from '~icons/mdi/tag-remove-outline';
import type ShipMaster from '@/classes/fleet/shipMaster';
import {
  AREA_TAG_MEMO_MAX_LENGTH,
  AREA_TAG_NAME_MAX_LENGTH,
  type AreaTagMemo,
} from '@/classes/siteSetting';
import {
  AREA_DRAG_MIME,
  type AreaBoardGroup,
  type AreaShipItem,
} from '@/lib/shipAreaManagerHelper';
import { assetUrl } from '@/lib/utils';
import { useAreaManagerStore } from '@/stores/areaManager';
import { UiButton, UiInput, UiPopover } from '@/components/ui';

interface Props {
  group: AreaBoardGroup;
  memo?: AreaTagMemo;
  maxAreas: number;
  minimized: boolean;
  isFocused: boolean;
  readOnly: boolean;
  isFiltered?: boolean;
  totalAreaCount?: number;
  getShipName: (ship: ShipMaster) => string;
}

const props = withDefaults(defineProps<Props>(), {
  memo: undefined,
  isFiltered: false,
  totalAreaCount: undefined,
});

const emit = defineEmits<{
  'toggle-minimize': [];
  'toggle-focus': [];
  'request-reset-area': [area: number];
  'move-indices': [indices: number[], targetArea: number];
  'remove-indices': [indices: number[]];
  'save-memo': [area: number, name: string, memo: string];
  'hover-ship': [ship: AreaShipItem, event: MouseEvent];
  'leave-ship': [];
}>();

const { t } = useI18n();
const areaStore = useAreaManagerStore();

const editingMemo = ref(false);
const draftName = ref('');
const draftMemo = ref('');
const memoEditorRef = ref<HTMLElement | null>(null);
const openShipMenuIndex = ref<number | null>(null);

const isTarget = computed(() => areaStore.activeTargetArea === props.group.area);
const isDragOver = computed(() => areaStore.dragOverArea === props.group.area);
const displayName = computed(() => props.memo?.name || '');

const groupStockIndexSet = computed(() => {
  const set = new Set<number>();
  for (let i = 0; i < props.group.headers.length; i += 1) {
    const ships = props.group.headers[i].ships;
    for (let j = 0; j < ships.length; j += 1) {
      set.add(ships[j].stockIndex);
    }
  }
  return set;
});

watch(
  () => props.readOnly,
  (ro) => {
    if (ro) {
      editingMemo.value = false;
    }
  },
);

function beginEditMemo(event?: MouseEvent): void {
  event?.stopPropagation();
  if (props.readOnly) return;
  draftName.value = props.memo?.name ?? '';
  draftMemo.value = props.memo?.memo ?? '';
  editingMemo.value = true;
  void nextTick(() => {
    memoEditorRef.value?.querySelector<HTMLInputElement>('input')?.focus();
  });
}

function cancelEditMemo(): void {
  editingMemo.value = false;
}

function commitEditMemo(): void {
  emit(
    'save-memo',
    props.group.area,
    draftName.value.trim().slice(0, AREA_TAG_NAME_MAX_LENGTH),
    draftMemo.value.trim().slice(0, AREA_TAG_MEMO_MAX_LENGTH),
  );
  editingMemo.value = false;
}

function handleMemoKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    cancelEditMemo();
    return;
  }
  if (event.key === 'Enter') {
    // IME 変換確定の Enter は無視する
    if (event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    commitEditMemo();
  }
}

function handleHeaderClick(): void {
  areaStore.setActiveTargetArea(props.group.area, props.maxAreas);
}

function handleShipClick(ship: AreaShipItem): void {
  if (props.readOnly) return;
  areaStore.toggleBoardSelection(ship.stockIndex);
}

function handleQuickRemove(ship: AreaShipItem, event: MouseEvent): void {
  event.stopPropagation();
  if (props.readOnly) return;
  emit('leave-ship');
  emit('remove-indices', [ship.stockIndex]);
}

function handleMoveFromMenu(ship: AreaShipItem, targetArea: number): void {
  openShipMenuIndex.value = null;
  if (props.readOnly || targetArea === props.group.area) return;
  emit('move-indices', [ship.stockIndex], targetArea);
}

function handleRemoveFromMenu(ship: AreaShipItem): void {
  openShipMenuIndex.value = null;
  if (props.readOnly) return;
  emit('remove-indices', [ship.stockIndex]);
}

// HTML5 D&D: ship drag start (setData BEFORE reactive updates)
function onShipDragStart(ship: AreaShipItem, event: DragEvent): void {
  if (props.readOnly) {
    event.preventDefault();
    return;
  }
  const indices = areaStore.selectedBoardIndices.has(ship.stockIndex)
    ? Array.from(areaStore.selectedBoardIndices)
    : [ship.stockIndex];

  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(
      AREA_DRAG_MIME,
      JSON.stringify({ stockIndices: indices, fromArea: props.group.area }),
    );
  }
  emit('leave-ship');
  areaStore.startDrag(indices, props.group.area, 'board');
}

function onShipDragEnd(): void {
  areaStore.endDrag();
}

// Card drop zone handlers
function canAcceptDrop(event: DragEvent): boolean {
  if (props.readOnly) return false;
  if (areaStore.draggingStockIndices.length > 0) {
    if (
      areaStore.draggingSource === 'board'
      && areaStore.draggingStockIndices.every((idx) => groupStockIndexSet.value.has(idx))
    ) {
      return false;
    }
    return true;
  }
  return Boolean(event.dataTransfer?.types.includes(AREA_DRAG_MIME));
}

function onCardDragEnter(event: DragEvent): void {
  if (!canAcceptDrop(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  areaStore.setDragOver(props.group.area);
}

function onCardDragOver(event: DragEvent): void {
  if (!canAcceptDrop(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  if (areaStore.dragOverArea !== props.group.area) {
    areaStore.setDragOver(props.group.area);
  }
}

function onCardDragLeave(event: DragEvent): void {
  const current = event.currentTarget as HTMLElement | null;
  const related = event.relatedTarget as Node | null;
  if (current && related && current.contains(related)) return;
  if (areaStore.dragOverArea === props.group.area) {
    areaStore.setDragOver(null);
  }
}

function onCardDrop(event: DragEvent): void {
  if (!canAcceptDrop(event)) return;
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
  emit('move-indices', indices, props.group.area);
}
</script>

<template>
  <article
    :data-area-card="props.group.area"
    class="relative rounded-xl border bg-surface p-2.5 transition-all"
    :class="[
      isDragOver
        ? 'border-accent ring-2 ring-accent shadow-[inset_0_0_48px_rgba(20,160,255,0.18)]'
        : isTarget
          ? 'border-accent/70 shadow-sm'
          : 'border-border-subtle shadow-xs hover:border-border-strong',
    ]"
    @dragenter="onCardDragEnter"
    @dragover="onCardDragOver"
    @dragleave="onCardDragLeave"
    @drop="onCardDrop"
  >
    <!-- Header -->
    <div
      class="flex cursor-pointer items-start gap-2"
      :class="props.minimized && !props.isFocused ? '' : 'mb-2'"
      @click="handleHeaderClick"
    >
      <img
        :src="assetUrl(`img/tags/area${props.group.area}.webp`)"
        :alt="`area-${props.group.area}`"
        class="h-[46px] w-[34px] shrink-0 object-contain"
        draggable="false"
      />

      <div class="min-w-0 flex-1 space-y-1">
        <!-- Inline name & memo editor -->
        <div v-if="editingMemo" ref="memoEditorRef" class="space-y-1" @click.stop>
          <div class="flex items-center gap-1">
            <UiInput
              v-model="draftName"
              :maxlength="AREA_TAG_NAME_MAX_LENGTH"
              :placeholder="`${t('UI.札')} ${props.group.area} (${t('UI.札名を入力')})`"
              class="h-6.5 flex-1 text-xs"
              @keydown="handleMemoKeydown"
            />
            <UiButton variant="primary" size="xs" class="h-6.5 px-2" @click="commitEditMemo">
              <IconCheck class="h-3.5 w-3.5" />
            </UiButton>
            <UiButton variant="ghost" size="xs" class="h-6.5 px-1.5" @click="cancelEditMemo">
              <IconClose class="h-3.5 w-3.5" />
            </UiButton>
          </div>
          <UiInput
            v-model="draftMemo"
            :maxlength="AREA_TAG_MEMO_MAX_LENGTH"
            :placeholder="String(t('UI.札メモを入力'))"
            class="h-6.5 text-[11px]"
            @keydown="handleMemoKeydown"
          />
        </div>

        <template v-else>
          <div class="flex flex-wrap items-center gap-1.5">
            <span
              class="text-xs font-semibold"
              :class="displayName ? 'text-text-primary' : 'text-text-secondary'"
            >
              {{ displayName || `${t('UI.札')} ${props.group.area}` }}
            </span>
            <span v-if="displayName" class="text-[10px] text-text-muted tabular-nums">
              #{{ props.group.area }}
            </span>
            <button
              v-if="!props.readOnly"
              type="button"
              class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
              :title="String(t('UI.札名メモ編集'))"
              @click="beginEditMemo"
            >
              <IconPencilOutline class="h-3 w-3" />
            </button>
            <span class="rounded-full bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary tabular-nums">
              {{ props.isFiltered ? `${props.group.totalCount} / ${props.totalAreaCount ?? props.group.totalCount}` : props.group.totalCount }}
            </span>
          </div>

          <p
            v-if="props.memo?.memo"
            class="line-clamp-2 text-[11px] leading-snug text-text-secondary whitespace-pre-wrap"
          >
            {{ props.memo.memo }}
          </p>

          <div v-if="props.group.typeSummary.length" class="flex flex-wrap gap-1">
            <span
              v-for="item in props.group.typeSummary"
              :key="`sum-${props.group.area}-${item.text}`"
              class="rounded bg-subtle/80 px-1 py-0 text-[9px] text-text-muted tabular-nums"
            >
              {{ t(`SType.${item.text}`) }}{{ item.count }}
            </span>
          </div>
        </template>
      </div>

      <!-- Header controls -->
      <div class="flex shrink-0 items-center gap-0.5" @click.stop>
        <UiButton
          variant="ghost"
          size="icon"
          class="h-7 w-7"
          :title="String(props.isFocused ? t('UI.グリッド表示に戻る') : t('UI.この札を拡大表示'))"
          @click="emit('toggle-focus')"
        >
          <IconFullscreenExit v-if="props.isFocused" class="h-4 w-4" />
          <IconFullscreen v-else class="h-4 w-4" />
        </UiButton>
        <span
          v-if="!props.readOnly && props.group.totalCount > 0"
          class="inline-flex"
          :title="props.isFiltered ? String(t('UI.検索中は解散できません')) : undefined"
        >
          <UiButton
            variant="ghost"
            size="xs"
            class="h-7 px-1.5 text-[11px] text-text-secondary hover:text-status-danger"
            :disabled="props.isFiltered"
            @click="emit('request-reset-area', props.group.area)"
          >
            {{ t('Database.解散') }}
          </UiButton>
        </span>
        <UiButton
          v-if="!props.isFocused"
          variant="ghost"
          size="icon"
          class="h-7 w-7"
          @click="emit('toggle-minimize')"
        >
          <IconChevronDown v-if="props.minimized" class="h-4 w-4" />
          <IconChevronUp v-else class="h-4 w-4" />
        </UiButton>
      </div>
    </div>

    <!-- Ship groups -->
    <template v-if="!props.minimized || props.isFocused">
      <div
        v-if="props.group.totalCount === 0"
        class="flex min-h-[60px] items-center justify-center rounded-lg border border-dashed border-border-subtle bg-subtle/30 px-3 py-3 text-[11px] text-text-muted"
      >
        {{ props.readOnly ? t('UI.配備中の艦娘なし') : t('UI.ドラッグまたはプールから配備') }}
      </div>

      <div v-else class="space-y-1.5">
        <div v-for="header in props.group.headers" :key="`type-${props.group.area}-${header.text}`">
          <div class="mb-1 flex items-center gap-1.5">
            <span class="text-[10px] font-semibold text-text-secondary">{{ t(`SType.${header.text}`) }}</span>
            <span class="text-[10px] text-text-muted tabular-nums">({{ header.ships.length }})</span>
            <div class="h-px flex-1 bg-border-subtle"></div>
          </div>

          <div class="flex flex-wrap gap-1">
            <div
              v-for="ship in header.ships"
              :key="`card-ship-${ship.stockIndex}`"
              :draggable="!props.readOnly"
              class="group/ship relative flex items-center gap-1 rounded-md border p-0.5 transition-colors"
              :class="[
                areaStore.selectedBoardIndices.has(ship.stockIndex)
                  ? 'border-accent bg-accent-soft/70 ring-1 ring-accent/50'
                  : 'border-transparent bg-elevated/40 hover:border-border-subtle hover:bg-subtle/80',
                !props.readOnly ? 'cursor-move' : 'cursor-default',
                areaStore.draggingStockIndices.includes(ship.stockIndex) ? 'opacity-40' : '',
              ]"
              @dragstart="(e: DragEvent) => onShipDragStart(ship, e)"
              @dragend="onShipDragEnd"
              @click="handleShipClick(ship)"
            >
              <div
                class="relative h-[30px] w-[120px] shrink-0 overflow-hidden rounded-sm bg-subtle"
                @mouseenter="(e: MouseEvent) => emit('hover-ship', ship, e)"
                @mouseleave="emit('leave-ship')"
              >
                <img
                  :src="assetUrl(`img/ship/banner/${ship.master.id}.png`)"
                  :alt="ship.master.name"
                  draggable="false"
                  class="block h-full w-full object-cover"
                />
                <img
                  v-if="ship.expand"
                  :src="assetUrl('img/util/slot_ex.png')"
                  alt="ex"
                  draggable="false"
                  class="pointer-events-none absolute right-0 bottom-0 h-[20px] w-[20px] object-contain"
                />
                <span
                  v-if="ship.expandedSlotTotal > 0"
                  class="pointer-events-none absolute bottom-0.5 left-0.5 inline-flex items-center gap-0.5 rounded bg-teal-700/90 px-1 py-px text-[9px] leading-none font-bold text-white tabular-nums shadow-xs"
                >
                  <IconAirplane class="h-2.5 w-2.5" />
                  +{{ ship.expandedSlotTotal }}
                </span>
                <!-- Quick unassign button on hover (mouse/hover devices only) -->
                <button
                  v-if="!props.readOnly"
                  type="button"
                  class="pointer-events-none absolute top-0.5 right-0.5 hidden h-4.5 w-4.5 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-text-secondary opacity-0 shadow-xs transition-opacity hover:bg-status-danger hover:text-white group-hover/ship:pointer-events-auto group-hover/ship:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:flex"
                  :title="String(t('Database.解除'))"
                  @mouseenter="emit('leave-ship')"
                  @click="(e: MouseEvent) => handleQuickRemove(ship, e)"
                >
                  <IconClose class="h-3 w-3" />
                </button>
              </div>

              <div class="min-w-0 pr-0.5 leading-tight">
                <div class="flex w-[86px] items-center gap-0.5">
                  <span class="min-w-0 truncate text-[10px] font-medium text-text-primary">
                    {{ props.getShipName(ship.master) }}
                  </span>
                  <img
                    v-if="ship.spEffectItemId > 0"
                    :src="assetUrl(`img/util/${ship.spEffectItemId === 1 ? 'miiro_min' : 'tasuki_min'}.png`)"
                    alt="sp-item"
                    draggable="false"
                    class="h-3.5 w-[9px] shrink-0 object-contain"
                  />
                </div>
                <div class="mt-0.5 flex items-center gap-1 text-[10px] tabular-nums">
                  <span class="font-semibold text-accent">Lv{{ ship.level }}</span>
                  <span class="text-text-secondary">{{ t('Common.運') }}{{ ship.luck }}</span>
                </div>
              </div>

              <!-- Context menu popover -->
              <UiPopover
                v-if="!props.readOnly"
                :open="openShipMenuIndex === ship.stockIndex"
                align="end"
                class="w-56 space-y-2 p-2.5"
                @update:open="(val) => { if (val) emit('leave-ship'); openShipMenuIndex = val ? ship.stockIndex : null; }"
              >
                <template #trigger>
                  <button
                    type="button"
                    class="inline-flex h-6 w-4.5 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted opacity-40 transition-opacity hover:bg-subtle hover:text-text-primary group-hover/ship:opacity-100"
                    @mouseenter="emit('leave-ship')"
                    @click.stop
                  >
                    <IconDotsVertical class="h-3.5 w-3.5" />
                  </button>
                </template>
                <div class="space-y-2 text-xs">
                  <div class="truncate font-semibold text-text-primary">
                    {{ props.getShipName(ship.master) }}
                    <span class="ml-1 font-normal text-accent tabular-nums">Lv{{ ship.level }}</span>
                  </div>
                  <div class="space-y-1">
                    <div class="text-[10px] text-text-muted">{{ t('UI.別の札へ移動') }}</div>
                    <div class="flex flex-wrap gap-1">
                      <button
                        v-for="a in props.maxAreas"
                        :key="`menu-move-${ship.stockIndex}-${a}`"
                        type="button"
                        class="cursor-pointer rounded transition-opacity"
                        :class="a === props.group.area
                          ? 'opacity-100 ring-2 ring-accent'
                          : 'opacity-45 hover:opacity-100'"
                        :disabled="a === props.group.area"
                        @click="handleMoveFromMenu(ship, a)"
                      >
                        <img
                          :src="assetUrl(`img/tags/area${a}_min.webp`)"
                          :alt="`area-${a}`"
                          class="h-8 w-6 object-contain"
                          draggable="false"
                        />
                      </button>
                    </div>
                  </div>
                  <div class="flex flex-col gap-1 border-t border-border-subtle pt-1.5">
                    <button
                      type="button"
                      class="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-left text-xs text-status-danger hover:bg-status-danger-soft"
                      @click="handleRemoveFromMenu(ship)"
                    >
                      <IconTagRemoveOutline class="h-3.5 w-3.5" />
                      <span>{{ t('Database.解除') }}</span>
                    </button>
                  </div>
                </div>
              </UiPopover>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- Drop indicator overlay -->
    <div
      v-if="isDragOver"
      class="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-accent/10"
    >
      <span class="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground shadow-md">
        {{ displayName || `${t('UI.札')} ${props.group.area}` }} {{ t('Common.配備') }}
      </span>
    </div>
  </article>
</template>
