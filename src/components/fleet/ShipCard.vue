<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconBriefcaseVariant from '~icons/mdi/briefcase-variant';
import IconClipboard from '~icons/mdi/clipboard';
import IconClose from '~icons/mdi/close';
import IconEye from '~icons/mdi/eye';
import IconEyeOff from '~icons/mdi/eye-off';
import IconPlus from '~icons/mdi/plus';
import IconRobot from '~icons/mdi/robot';
import IconSync from '~icons/mdi/sync';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconTrayPlus from '~icons/mdi/tray-plus';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import Item from '@/classes/item/item';
import ItemPreset from '@/classes/item/itemPreset';
import { canConvertShip, convertShipVersion } from '@/composables/fleetMutations';
import { canDeployPresetToShip } from '@/composables/itemPresetLogic';
import {
  ITEM_PRESET_SHIP_DRAG_MIME,
  hasShipPresetDragEvent,
  useItemPresetDrag,
} from '@/composables/useItemPresetDrag';
import { useItemSlotDrag } from '@/composables/useItemSlotDrag';
import {
  CLIPBOARD_SHIP_DRAG_MIME,
  hasClipboardShipDragEvent,
  useShipDrag,
} from '@/composables/useShipDrag';
import { assetUrl } from '@/lib/utils';
import { useClipboardTrayStore } from '@/stores/clipboardTray';
import { useItemPresetTrayStore } from '@/stores/itemPresetTray';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useShipClipboardStore } from '@/stores/shipClipboard';
import { useStockStore } from '@/stores/stock';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiButton, UiTooltip } from '@/components/ui';
import ShipClipboardPopover from './ShipClipboardPopover.vue';
import ShipStatusEditor from './ShipStatusEditor.vue';
import ShipTooltip from './ShipTooltip.vue';
import { getShipTypeBadge } from './shipTypeBadge';

interface Props {
  ship: Ship;
  fleetIndex: number;
  shipIndex: number;
  fleetRosCorr?: number;
  isLine2?: boolean;
  hideActiveButton?: boolean;
  standalone?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  fleetRosCorr: 0,
  isLine2: false,
  hideActiveButton: false,
  standalone: false,
});

const emit = defineEmits<{
  'update:ship': [ship: Ship];
  'select-ship': [event: MouseEvent];
  'remove-ship': [];
  'select-slot': [slotIndex: number];
  'remove-slot': [slotIndex: number];
  'update-slot': [slotIndex: number, item: Item];
  'open-batch-item': [];
  'open-auto-equip': [];
  'open-clipboard': [];
  'restore-clipboard': [ship: Ship];
  'open-preset': [];
  'drop-preset': [preset: ItemPreset];
  'create-tray': [];
  'swap-ship': [fromFleetIndex: number, fromShipIndex: number, toFleetIndex: number, toShipIndex: number];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const clipboardTrayStore = useClipboardTrayStore();
const itemPresetTrayStore = useItemPresetTrayStore();
const settingStore = useSettingStore();
const shipClipboardStore = useShipClipboardStore();
const stockStore = useStockStore();
const itemDrag = useItemSlotDrag();
const shipDrag = useShipDrag();
const presetDrag = useItemPresetDrag();

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

const statusMenuOpen = ref(false);
const activeLayoutRef = ref<HTMLElement | null>(null);
const shipPaneRef = ref<HTMLElement | null>(null);
const isTwoPaneLayout = ref(false);
const remodelFallback = ref(false);
const characterUpFallback = ref(false);
const dragOver = ref(false);
const resetHovering = ref(false);
const resetPressing = ref(false);
let dragEnterDepth = 0;

const setting = computed(() => settingStore.setting);
const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);
const isNoShip = computed(() => props.ship.data.id === 0);
const noItem = computed(() => props.ship.items.concat(props.ship.exItem).every((v) => !v.data.id));
const trayUsedCount = computed(() => props.ship.items.filter((v) => v.data.id > 0).length);
const rateDownValue = computed(() => Math.floor(props.ship.rateDown * 100));
const isPresetTarget = computed(() => (
  itemPresetTrayStore.drawerOpen
  && itemPresetTrayStore.target?.kind === 'ship'
  && itemPresetTrayStore.target.fleetIndex === props.fleetIndex
  && itemPresetTrayStore.target.shipIndex === props.shipIndex
));
const isClipboardTarget = computed(() => (
  clipboardTrayStore.drawerOpen
  && clipboardTrayStore.activeTab === 'ship'
  && shipClipboardStore.targetSlot?.fleetIndex === props.fleetIndex
  && shipClipboardStore.targetSlot?.shipIndex === props.shipIndex
));
const isTrayTarget = computed(() => (
  !props.standalone && !props.ship.isEmpty && !props.ship.isTray && (isPresetTarget.value || isClipboardTarget.value)
));

const canConvert = computed(() => canConvertShip(props.ship, masterStore.ships));
const useRemodel = computed(() => setting.value.shipBannerStyle === 'remodel' && !remodelFallback.value);
const useWideCharacterUp = computed(() => !characterUpFallback.value);
const shipTooltipSide = computed<'right' | 'bottom'>(() => (isTwoPaneLayout.value ? 'right' : 'bottom'));

function syncTwoPaneLayout(): void {
  if (!useRemodel.value || !activeLayoutRef.value || typeof window === 'undefined') {
    isTwoPaneLayout.value = false;
    return;
  }
  isTwoPaneLayout.value = window.getComputedStyle(activeLayoutRef.value).flexDirection === 'row';
}

watch(activeLayoutRef, (el, _, onCleanup) => {
  syncTwoPaneLayout();
  if (!el || typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(() => syncTwoPaneLayout());
  observer.observe(el);
  onCleanup(() => observer.disconnect());
});

watch(useRemodel, () => {
  nextTick(syncTwoPaneLayout);
});

watch(() => [props.ship.data.id, setting.value.shipBannerStyle], () => {
  remodelFallback.value = false;
  characterUpFallback.value = false;
});

const shipName = computed(() => {
  if (!props.ship.data.name) return t('Fleet.艦娘選択');
  if (needTrans.value) {
    return ShipMaster.getSuffix(props.ship.data).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return props.ship.data.name;
});

const rangeText = computed(() => {
  const key = RANGE_TEXT[props.ship.displayStatus.range];
  return key ? t(`Common.${key}`) : '－';
});

const shipTypeBadge = computed(() => {
  if (!useRemodel.value || props.ship.data.id <= 0) return null;
  const badge = getShipTypeBadge(props.ship.data.type);
  if (!badge) return null;
  return {
    text: t(`SType.${badge.labelKey}`),
    badgeClass: badge.badgeClass,
  };
});

const airPowerSlots = computed(() => props.ship.items.map((v) => (v.fullAirPower && !v.data.isRecon ? v.fullAirPower : 0)));
const hasAirPowerSlots = computed(() => airPowerSlots.value.some((v) => v > 0));

// ホバーごとの再計算を避けるため装備ボーナス差分をキャッシュする
const slotBonusDiffs = computed(() => {
  if (props.ship.isEmpty || props.ship.isTray) return [];
  return props.ship.items.map((it, idx) => (it.data.id > 0 ? props.ship.getItemBonusDiff(idx) : undefined));
});
const exBonusDiff = computed(() => (
  props.ship.exItem.data.id > 0 ? props.ship.getItemBonusDiff(Const.EXPAND_SLOT_INDEX) : undefined
));

function toggleActive(): void {
  emit('update:ship', new Ship({ ship: props.ship, isActive: !props.ship.isActive }));
}

function clearResetHighlight(): void {
  resetHovering.value = false;
  resetPressing.value = false;
}

function resetItems(): void {
  clearResetHighlight();
  emit('update:ship', new Ship({ ship: props.ship, items: [], exItem: new Item() }));
}

function handleConvert(): void {
  const next = convertShipVersion(props.ship, masterStore.ships);
  if (next) emit('update:ship', next);
}

function onCardDragStart(e: DragEvent): void {
  if (props.standalone) {
    e.preventDefault();
    return;
  }
  clearResetHighlight();
  const started = shipDrag.startShipDrag(props.fleetIndex, props.shipIndex, props.ship);
  if (!started) {
    e.preventDefault();
    return;
  }
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData('text/plain', `ship-${props.fleetIndex}-${props.shipIndex}`);
  }
}

watch(
  () => shipDrag.isAnyShipDragging.value,
  (dragging) => {
    if (dragging) {
      clearResetHighlight();
    } else {
      dragEnterDepth = 0;
      dragOver.value = false;
    }
  },
);

watch(
  () => presetDrag.isShipPresetDragging.value,
  (dragging) => {
    if (dragging) {
      clearResetHighlight();
    } else {
      dragEnterDepth = 0;
      dragOver.value = false;
    }
  },
);

function canAcceptPresetDrop(e: DragEvent): boolean {
  if (props.ship.isEmpty || props.ship.isTray || props.ship.data.id <= 0) return false;
  const active = presetDrag.activePresetDrag.value;
  if (active) {
    if (active.scope !== 'ship') return false;
    return canDeployPresetToShip(active.preset, props.ship, active.itemMasters);
  }
  return hasShipPresetDragEvent(e);
}

function onCardDragEnter(e: DragEvent): void {
  if (props.standalone) return;
  if (itemDrag.isAnyDragging.value) return;
  if (presetDrag.isShipPresetDragging.value || hasShipPresetDragEvent(e)) {
    if (canAcceptPresetDrop(e)) {
      dragEnterDepth += 1;
      e.preventDefault();
      dragOver.value = true;
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    }
    return;
  }
  const isClipboardFallback = hasClipboardShipDragEvent(e);
  if (!shipDrag.isAnyShipDragging.value && !isClipboardFallback) return;
  dragEnterDepth += 1;
  if (shipDrag.evaluateShipDrop(props.fleetIndex, props.shipIndex) === 'allowed' || isClipboardFallback) {
    e.preventDefault();
    dragOver.value = true;
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = shipDrag.isClipboardDragging.value || isClipboardFallback ? 'copy' : 'move';
    }
  }
}

function onCardDragOver(e: DragEvent): void {
  if (props.standalone) return;
  if (itemDrag.isAnyDragging.value) {
    e.stopPropagation();
    return;
  }
  if (presetDrag.isShipPresetDragging.value || hasShipPresetDragEvent(e)) {
    if (canAcceptPresetDrop(e)) {
      e.preventDefault();
      dragOver.value = true;
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    }
    return;
  }
  const isClipboardFallback = hasClipboardShipDragEvent(e);
  if (!shipDrag.isAnyShipDragging.value && !isClipboardFallback) return;
  if (shipDrag.evaluateShipDrop(props.fleetIndex, props.shipIndex) === 'allowed' || isClipboardFallback) {
    e.preventDefault();
    dragOver.value = true;
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = shipDrag.isClipboardDragging.value || isClipboardFallback ? 'copy' : 'move';
    }
  }
}

function onCardDragLeave(e: DragEvent): void {
  if (props.standalone) return;
  if (presetDrag.isShipPresetDragging.value || hasShipPresetDragEvent(e)) {
    if (!canAcceptPresetDrop(e)) return;
    dragEnterDepth = Math.max(0, dragEnterDepth - 1);
    if (dragEnterDepth === 0) dragOver.value = false;
    return;
  }
  if (!shipDrag.isAnyShipDragging.value && !hasClipboardShipDragEvent(e)) return;
  dragEnterDepth = Math.max(0, dragEnterDepth - 1);
  if (dragEnterDepth === 0) dragOver.value = false;
}

function onCardDrop(e: DragEvent): void {
  if (props.standalone) return;
  if (itemDrag.isAnyDragging.value) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  const presetIdRaw = e.dataTransfer?.getData(ITEM_PRESET_SHIP_DRAG_MIME) ?? '';
  if (presetDrag.isShipPresetDragging.value || presetIdRaw) {
    dragEnterDepth = 0;
    dragOver.value = false;
    if (!canAcceptPresetDrop(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const handled = presetDrag.consumeShipPresetDrop((preset) => emit('drop-preset', preset));
    if (!handled && presetIdRaw) {
      const presetId = Number(presetIdRaw);
      const found = ItemPreset.convertOldItemPresets(stockStore.itemPresets).find((p) => p.id === presetId);
      if (found) emit('drop-preset', found);
      presetDrag.finishPresetDrag();
    }
    return;
  }
  const clipboardEntryId = e.dataTransfer?.getData(CLIPBOARD_SHIP_DRAG_MIME) ?? '';
  if (!shipDrag.isAnyShipDragging.value && !clipboardEntryId) return;
  dragEnterDepth = 0;
  dragOver.value = false;
  const canDrop = shipDrag.evaluateShipDrop(props.fleetIndex, props.shipIndex) === 'allowed' || Boolean(clipboardEntryId);
  if (!canDrop) return;
  e.preventDefault();
  e.stopPropagation();
  const handled = shipDrag.consumeShipDrop(props.fleetIndex, props.shipIndex, {
    onSwap: (ff, fs, tf, ts) => emit('swap-ship', ff, fs, tf, ts),
    onPlaceFromClipboard: (ship) => emit('restore-clipboard', ship),
  });
  if (!handled && clipboardEntryId) {
    const found = shipClipboardStore.entries.find((entry) => entry.id === clipboardEntryId);
    if (found) emit('restore-clipboard', found.ship);
    shipDrag.finishShipDrag();
  }
}

function onCardDragEnd(): void {
  dragEnterDepth = 0;
  dragOver.value = false;
  shipDrag.finishShipDrag();
}
</script>

<template>
  <article
    class="@container isolate relative flex flex-col overflow-hidden rounded-md border transition-all"
    :class="[
      !props.ship.isActive && !props.ship.isTray ? 'opacity-50' : '',
      dragOver
        ? 'border-accent'
        : isTrayTarget
          ? 'border-accent bg-elevated/70 ring-2 ring-accent/55 shadow-sm'
          : props.ship.isEmpty && !props.ship.isTray
            ? 'border-dashed border-border-strong/65 bg-subtle/20 hover:border-accent/65 hover:bg-accent-soft/15'
            : props.ship.isTray
              ? 'border-border-subtle bg-subtle/20 hover:border-border-strong'
              : 'border-border-subtle bg-elevated/55 hover:border-border-strong',
      shipDrag.isAnyShipDragging.value || presetDrag.isShipPresetDragging.value ? '[&>*]:pointer-events-none' : '',
    ]"
    :draggable="!props.standalone && (!props.ship.isEmpty || props.ship.isTray)"
    @dragstart="onCardDragStart"
    @dragenter="onCardDragEnter"
    @dragover="onCardDragOver"
    @dragleave="onCardDragLeave"
    @drop="onCardDrop"
    @dragend="onCardDragEnd"
  >
    <!-- Empty slot -->
    <div
      v-if="props.ship.isEmpty && !props.ship.isTray"
      class="group relative flex h-full min-h-[104px] w-full flex-1 cursor-pointer flex-col items-center justify-center gap-2.5 p-3 transition-colors"
      @click="emit('select-ship', $event)"
    >
      <div class="flex items-center gap-2">
        <span class="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border-subtle bg-surface text-text-secondary shadow-2xs transition-colors group-hover:border-accent/55 group-hover:text-accent">
          <IconPlus class="h-3.5 w-3.5" />
        </span>
        <span class="text-xs font-medium text-text-secondary transition-colors group-hover:text-text-primary">
          {{ shipName }}
        </span>
      </div>

      <div v-if="!props.standalone" class="kc-capture-hide flex flex-wrap items-center justify-center gap-1.5" @click.stop>
        <ShipClipboardPopover @select="(ship) => emit('restore-clipboard', ship)" />
        <UiTooltip :text="t('Fleet.装備置き場生成')" side="bottom">
          <UiButton
            variant="secondary"
            size="xs"
            class="h-6 gap-1 bg-surface/85 px-2 text-[10px] text-text-secondary hover:text-text-primary"
            @click.stop="emit('create-tray')"
          >
            <IconTrayPlus class="h-3.5 w-3.5" />
            <span>{{ t('UI.装備置き場') }}</span>
          </UiButton>
        </UiTooltip>
      </div>
    </div>

    <!-- Tray slot -->
    <div v-else-if="props.ship.isTray" class="flex min-w-0 flex-1 flex-col">
      <div class="flex items-center gap-1.5 border-b border-border-subtle bg-subtle/45 px-2.5 py-1.5">
        <img :src="assetUrl('img/util/mushi.png')" alt="" class="h-5 w-5 shrink-0 object-contain" />
        <span class="shrink-0 text-xs font-semibold text-text-primary">{{ t('UI.装備置き場') }}</span>
        <span class="shrink-0 rounded border border-border-subtle bg-surface px-1.5 py-px text-[10px] font-medium text-text-muted tabular-nums">
          {{ trayUsedCount }} / {{ props.ship.items.length }}
        </span>
        <span class="hidden min-w-0 flex-1 truncate text-[10px] text-text-muted @[360px]:block">
          {{ t('Fleet.装備を自由に置くスペースです。') }}
        </span>
        <div class="kc-capture-hide ml-auto flex shrink-0 items-center gap-0.5">
          <UiTooltip v-if="trayUsedCount > 0" :text="t('Fleet.装備一括解除')" side="top">
            <UiButton
              variant="ghost"
              size="icon"
              class="h-5.5 w-5.5 text-text-muted hover:bg-status-danger-soft hover:text-status-danger"
              @click.stop="resetItems"
            >
              <IconTrashCanOutline class="h-3.5 w-3.5" />
            </UiButton>
          </UiTooltip>
          <UiButton
            variant="ghost"
            size="icon"
            class="h-5.5 w-5.5 text-text-muted hover:text-text-primary"
            @click.stop="emit('remove-ship')"
          >
            <IconClose class="h-3.5 w-3.5" />
          </UiButton>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-1 p-1.5">
        <div
          v-for="(item, slotIdx) in props.ship.items"
          :key="slotIdx"
          class="min-w-0 transition-opacity"
          :class="[
            setting.itemUI.border
              ? ''
              : 'overflow-hidden rounded border border-border-subtle/70 bg-surface/85 transition-colors hover:border-border-strong [&_.kc-item-slot]:border-b-0',
            item.data.id === 0 ? 'opacity-60 hover:opacity-95' : '',
          ]"
        >
          <ItemSlotRow
            :item="item"
            :index="slotIdx"
            dense
            :item-parent="props.ship"
            :drag-slot="false"
            :drag-source-id="`fleet-${props.fleetIndex}-ship-${props.shipIndex}-slot-${slotIdx}`"
            @select="emit('select-slot', slotIdx)"
            @remove="emit('remove-slot', slotIdx)"
            @update:item="(next) => emit('update-slot', slotIdx, next)"
          />
        </div>
      </div>
    </div>

    <!-- Active ship -->
    <div
      v-else
      ref="activeLayoutRef"
      class="flex min-w-0 flex-1 flex-col"
      :class="useRemodel ? ['@[450px]:flex-row', useWideCharacterUp ? '@[450px]:min-h-[var(--ship-wide-min-h)]' : ''] : ''"
    >
      <!-- Child 1: Ship info (header on narrow/legacy, left pane on wide >=450px for modern style) -->
      <div
        ref="shipPaneRef"
        class="relative flex items-center border-b border-border-subtle bg-surface"
        :class="useRemodel ? '@[450px]:w-[168px] @[450px]:shrink-0 @[450px]:items-stretch @[450px]:border-r @[450px]:border-b-0 @[540px]:w-[184px] @[640px]:w-[200px]' : ''"
        @pointerenter="syncTwoPaneLayout"
        @focusin="syncTwoPaneLayout"
      >
        <!-- Unified header (Modern remodel/character_up or Legacy 120x30 banner) -->
        <div
          class="group/ship relative flex min-w-0 flex-1"
          :class="useRemodel
            ? 'h-[var(--ship-header-h)] items-center overflow-hidden @[450px]:h-auto @[450px]:flex-col @[450px]:items-stretch'
            : 'min-h-[var(--ship-banner-header-h)] items-center gap-1.5 px-1.5 py-0.5 pr-6'"
          :style="useRemodel
            ? {
              background: 'linear-gradient(115deg, color-mix(in oklch, var(--accent) 10%, var(--bg-surface)) 0%, var(--bg-surface) 58%)',
            }
            : undefined"
        >
          <!-- Modern style background & left clickable area -->
          <template v-if="useRemodel">
            <img
              :src="assetUrl(`img/ship/remodel/${props.ship.data.id}.png`)"
              :alt="shipName"
              class="pointer-events-none absolute inset-y-0 -left-3 z-0 h-full w-auto max-w-none origin-left select-none object-contain object-left transition-[scale,filter] duration-200 ease-out group-has-[.kc-ship-trigger:hover]/ship:scale-[1.025] group-has-[.kc-ship-trigger:hover]/ship:brightness-105"
              :class="useWideCharacterUp
                ? '@[450px]:hidden'
                : '@[450px]:inset-y-auto @[450px]:top-0 @[450px]:h-[var(--ship-wide-remodel-h)]'"
              @error="remodelFallback = true"
            />
            <img
              v-if="useWideCharacterUp"
              :src="assetUrl(`img/ship/character_up/${props.ship.data.id}.png`)"
              :alt="shipName"
              loading="lazy"
              class="pointer-events-none absolute inset-x-0 -top-1.5 z-0 mx-auto hidden h-auto w-[96%] origin-bottom select-none transition-[scale,filter] duration-200 ease-out group-has-[.kc-ship-trigger:hover]/ship:scale-[1.025] group-has-[.kc-ship-trigger:hover]/ship:brightness-105 @[450px]:block"
              :style="{
                maskImage: 'linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)',
              }"
              @error="characterUpFallback = true"
            />
            <div
              class="pointer-events-none absolute inset-0 z-[1] @[450px]:hidden"
              :style="{
                background: 'linear-gradient(to right, transparent 0%, transparent 70px, color-mix(in oklch, var(--bg-surface) 88%, transparent) 96px, var(--bg-surface) 124px)',
              }"
            ></div>
            <div
              v-if="useWideCharacterUp"
              class="pointer-events-none absolute inset-0 z-[1] hidden @[450px]:block"
              :style="{
                background: 'radial-gradient(circle at top right, color-mix(in oklch, var(--bg-surface) 92%, transparent) 0%, color-mix(in oklch, var(--bg-surface) 72%, transparent) 18px, transparent 40px), linear-gradient(to top, var(--bg-surface) 0%, color-mix(in oklch, var(--bg-surface) 92%, transparent) 38px, color-mix(in oklch, var(--bg-surface) 48%, transparent) 56px, transparent 80px)',
              }"
            ></div>
            <div
              v-else
              class="pointer-events-none absolute inset-x-0 top-0 z-[1] hidden h-[var(--ship-wide-remodel-h)] @[450px]:block"
              :style="{
                background: 'linear-gradient(to right, transparent 0%, transparent 82px, color-mix(in oklch, var(--bg-surface) 88%, transparent) 128px, var(--bg-surface) 172px), linear-gradient(to bottom, transparent 68%, var(--bg-surface) 100%)',
              }"
            ></div>
            <UiTooltip
              :disabled="setting.disabledShipTooltip || statusMenuOpen || shipDrag.isAnyShipDragging.value"
              :delay-duration="setting.popUpCount"
              :side="shipTooltipSide"
              align="start"
              :side-offset="0"
              :reference="shipPaneRef"
              disable-hoverable-content
              class="max-w-[calc(100vw-16px)] p-2.5"
            >
              <button
                type="button"
                :data-ship-portrait="`${props.fleetIndex}-${props.shipIndex}`"
                class="kc-ship-trigger relative z-10 h-full min-h-[var(--ship-header-h)] w-[90px] shrink-0 cursor-pointer self-stretch @[450px]:w-full @[450px]:self-auto"
                :class="useWideCharacterUp
                  ? '@[450px]:h-auto @[450px]:min-h-[var(--ship-wide-remodel-h)] @[450px]:flex-1'
                  : '@[450px]:h-[var(--ship-wide-remodel-h)] @[450px]:min-h-0 @[450px]:flex-none'"
                :aria-label="shipName"
                @click.stop="emit('select-ship', $event)"
              >
                <img
                  v-if="props.ship.area > 0 && props.ship.area <= masterStore.areaCount"
                  :src="assetUrl(`img/tags/area${props.ship.area}.webp`)"
                  alt=""
                  class="pointer-events-none absolute -top-0.5 left-3 h-9 w-6 object-contain"
                />
                <img
                  v-if="props.ship.spEffectItemId"
                  :src="assetUrl(`img/util/${props.ship.spEffectItemId === 1 ? 'miiro' : 'tasuki'}.png`)"
                  alt=""
                  class="pointer-events-none absolute bottom-0 right-1.5 h-7 w-3 object-contain @[450px]:top-1 @[450px]:right-6 @[450px]:bottom-auto @[450px]:left-auto"
                />
              </button>
              <template #content>
                <ShipTooltip :ship="props.ship" :fleet-ros-corr="props.fleetRosCorr" :is-flagship="props.shipIndex === 0" />
              </template>
            </UiTooltip>
          </template>

          <!-- Legacy banner style (120x30 ratio, always stacked) -->
          <UiTooltip
            v-else
            :disabled="setting.disabledShipTooltip || statusMenuOpen || shipDrag.isAnyShipDragging.value"
            :delay-duration="setting.popUpCount"
            :side="shipTooltipSide"
            align="start"
            :side-offset="0"
            :reference="shipPaneRef"
            disable-hoverable-content
            class="max-w-[calc(100vw-16px)] p-2.5"
          >
            <button
              type="button"
              :data-ship-portrait="`${props.fleetIndex}-${props.shipIndex}`"
              class="kc-ship-trigger relative block shrink-0 cursor-pointer"
              @click.stop="emit('select-ship', $event)"
            >
              <span class="block overflow-hidden rounded-xs">
                <img :src="assetUrl(`img/ship/banner/${props.ship.data.id}.png`)" :alt="shipName" draggable="false" class="h-[30px] w-[120px] object-contain transition-[scale,filter] duration-200 ease-out group-has-[.kc-ship-trigger:hover]/ship:scale-[1.02] group-has-[.kc-ship-trigger:hover]/ship:brightness-105" />
              </span>
              <img v-if="props.ship.area > 0 && props.ship.area <= masterStore.areaCount" :src="assetUrl(`img/tags/area${props.ship.area}.webp`)" alt="" draggable="false" class="pointer-events-none absolute -top-1 left-5 h-9 w-6 object-contain" />
              <img v-if="props.ship.spEffectItemId" :src="assetUrl(`img/util/${props.ship.spEffectItemId === 1 ? 'miiro' : 'tasuki'}.png`)" alt="" draggable="false" class="pointer-events-none absolute bottom-0 right-1 h-[30px] w-3 object-contain" />
            </button>
            <template #content>
              <ShipTooltip :ship="props.ship" :fleet-ros-corr="props.fleetRosCorr" :is-flagship="props.shipIndex === 0" />
            </template>
          </UiTooltip>

          <!-- Ship text content (shared between Modern & Legacy) -->
          <div
            :class="useRemodel
              ? 'relative z-20 flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-1 pr-1.5 @[450px]:flex-initial @[450px]:gap-0.5 @[450px]:px-1.5 @[450px]:pt-1 @[450px]:pb-1.5'
              : 'flex min-w-0 flex-1 flex-col justify-center gap-0.5'"
          >
            <!-- Row 1: Name + Status editor trigger -->
            <div
              class="flex flex-nowrap items-center gap-x-1"
              :class="useRemodel ? 'pr-5 @[450px]:flex-col @[450px]:items-start @[450px]:gap-0.5 @[450px]:pr-0' : ''"
            >
              <div class="min-w-0 shrink" :class="useRemodel ? '@[450px]:w-full' : ''">
                <UiTooltip
                  :disabled="setting.disabledShipTooltip || statusMenuOpen || shipDrag.isAnyShipDragging.value"
                  :delay-duration="setting.popUpCount"
                  :side="shipTooltipSide"
                  align="start"
                  :side-offset="0"
                  :reference="shipPaneRef"
                  disable-hoverable-content
                  class="max-w-[calc(100vw-16px)] p-2.5"
                >
                  <button
                    type="button"
                    class="kc-ship-trigger flex min-w-0 max-w-full shrink cursor-pointer items-center gap-1 px-0.5 text-left text-xs font-semibold leading-tight transition-colors"
                    :class="[
                      props.ship.noStock ? 'text-status-danger' : 'text-text-primary group-has-[.kc-ship-trigger:hover]/ship:text-accent',
                      useRemodel ? '@[450px]:w-full' : '',
                    ]"
                    @click.stop="emit('select-ship', $event)"
                  >
                    <span
                      v-if="shipTypeBadge"
                      class="hidden shrink-0 items-center whitespace-nowrap rounded-xs border px-1 py-px text-[9.5px] font-semibold leading-none tracking-tight select-none @[450px]:inline-flex"
                      :class="shipTypeBadge.badgeClass"
                    >
                      {{ shipTypeBadge.text }}
                    </span>
                    <span class="min-w-0 truncate">{{ shipName }}</span>
                  </button>
                  <template #content>
                    <ShipTooltip :ship="props.ship" :fleet-ros-corr="props.fleetRosCorr" :is-flagship="props.shipIndex === 0" />
                  </template>
                </UiTooltip>
              </div>
              <ShipStatusEditor v-model:open="statusMenuOpen" :ship="props.ship" @update:ship="(next) => emit('update:ship', next)" />
            </div>

            <!-- Row 2: Air power or primary stats -->
            <UiTooltip
              v-if="props.ship.fullAirPower"
              :disabled="setting.disabledShipTooltip || statusMenuOpen || shipDrag.isAnyShipDragging.value"
              :delay-duration="setting.popUpCount"
              :side="shipTooltipSide"
              align="start"
              :side-offset="0"
              :reference="shipPaneRef"
              disable-hoverable-content
              class="max-w-[calc(100vw-16px)] p-2.5"
            >
              <div class="flex min-w-0 items-center gap-1.5 overflow-hidden px-0.5 text-[10px] leading-none tabular-nums">
                <span
                  v-if="shipTypeBadge"
                  class="inline-flex shrink-0 items-center whitespace-nowrap rounded-xs border px-1 py-px text-[9.5px] font-semibold leading-none tracking-tight select-none @[450px]:hidden"
                  :class="shipTypeBadge.badgeClass"
                >
                  {{ shipTypeBadge.text }}
                </span>
                <span class="inline-flex shrink-0 items-center gap-0.5 py-0.5 leading-none">
                  <span class="text-text-muted">{{ t('Common.制空') }}</span>
                  <strong class="font-bold text-text-primary">{{ props.ship.fullAirPower }}</strong>
                </span>
                <span
                  v-if="hasAirPowerSlots"
                  class="inline-flex min-w-0 items-center gap-1 overflow-hidden rounded bg-subtle/65 px-1.5 py-0.5 text-[10px] leading-none"
                >
                  <template v-for="(val, sIdx) in airPowerSlots" :key="sIdx">
                    <span v-if="sIdx > 0" class="text-[9px] text-text-muted/70">|</span>
                    <span :class="val > 0 ? 'font-medium text-text-secondary' : 'text-text-muted/45'">{{ val }}</span>
                  </template>
                </span>
              </div>
              <template #content>
                <ShipTooltip :ship="props.ship" :fleet-ros-corr="props.fleetRosCorr" :is-flagship="props.shipIndex === 0" />
              </template>
            </UiTooltip>
            <UiTooltip
              v-else
              :disabled="setting.disabledShipTooltip || statusMenuOpen || shipDrag.isAnyShipDragging.value"
              :delay-duration="setting.popUpCount"
              :side="shipTooltipSide"
              align="start"
              :side-offset="0"
              :reference="shipPaneRef"
              disable-hoverable-content
              class="max-w-[calc(100vw-16px)] p-2.5"
            >
              <div class="flex min-w-0 items-center gap-1.5 overflow-hidden px-0.5 text-[10px] leading-tight tabular-nums">
                <span
                  v-if="shipTypeBadge"
                  class="inline-flex shrink-0 items-center whitespace-nowrap rounded-xs border px-1 py-px text-[9.5px] font-semibold leading-none tracking-tight select-none @[450px]:hidden"
                  :class="shipTypeBadge.badgeClass"
                >
                  {{ shipTypeBadge.text }}
                </span>
                <div class="flex min-w-0 flex-nowrap items-center divide-x divide-border-subtle/70 overflow-hidden whitespace-nowrap">
                  <span class="px-1.5 first:pl-0 last:pr-0">
                    <span class="text-text-muted">{{ t('Common.火力') }}</span>
                    <span class="ml-0.5 font-semibold text-text-primary">{{ props.ship.displayStatus.firePower }}</span>
                  </span>
                  <span v-if="props.ship.data.torpedo" class="px-1.5 first:pl-0 last:pr-0">
                    <span class="text-text-muted">{{ t('Common.雷装') }}</span>
                    <span class="ml-0.5 font-semibold text-text-primary">{{ props.ship.displayStatus.torpedo }}</span>
                  </span>
                  <span v-else class="px-1.5 first:pl-0 last:pr-0">
                    <span class="text-text-muted">{{ t('Common.装甲') }}</span>
                    <span class="ml-0.5 font-semibold text-text-primary">{{ props.ship.displayStatus.armor }}</span>
                  </span>
                  <span v-if="props.ship.data.maxAsw" class="px-1.5 first:pl-0 last:pr-0">
                    <span class="text-text-muted">{{ t('Common.対潜') }}</span>
                    <span class="ml-0.5 font-semibold text-text-primary">{{ props.ship.displayStatus.asw }}</span>
                  </span>
                  <span v-else class="px-1.5 first:pl-0 last:pr-0">
                    <span class="text-text-muted">{{ t('Common.回避') }}</span>
                    <span class="ml-0.5 font-semibold text-text-primary">{{ props.ship.displayStatus.avoid }}</span>
                  </span>
                </div>
              </div>
              <template #content>
                <ShipTooltip :ship="props.ship" :fleet-ros-corr="props.fleetRosCorr" :is-flagship="props.shipIndex === 0" />
              </template>
            </UiTooltip>
          </div>
        </div>

        <UiButton
          variant="ghost"
          size="icon"
          class="kc-capture-hide absolute right-0.5 top-0.5 z-20 h-5 w-5 opacity-75 hover:opacity-100"
          @click.stop="emit('remove-ship')"
        >
          <IconClose class="h-3.5 w-3.5" />
        </UiButton>
      </div>

      <!-- Child 2: Sub-bar + equipment slots (bottom on narrow, right pane on wide >=520px) -->
      <div class="flex min-w-0 flex-1 flex-col">
        <!-- Sub-bar: Shootdown / Barrage / Range / OASW + action buttons -->
        <div class="flex h-[var(--ship-subbar-h)] flex-nowrap items-center justify-between gap-x-1 bg-subtle/25 pl-1.5 pr-2">
          <div class="flex min-w-0 flex-1 flex-nowrap items-center gap-x-1.5 overflow-hidden whitespace-nowrap px-0.5 text-[10px] leading-tight text-text-secondary tabular-nums">
            <span>
              <span class="text-text-muted">{{ t('Fleet.撃墜') }}</span>
              <span
                class="ml-0.5 font-semibold"
                :class="rateDownValue > 0 || props.ship.fixDown > 0 ? 'text-text-primary' : 'text-text-muted/55'"
              >
                {{ rateDownValue }}%<span class="mx-0.5 text-text-muted/60">/</span>{{ props.ship.fixDown }}{{ isNotJapanese ? '' : '機' }}
              </span>
            </span>
            <span
              v-if="props.ship.hunshinRate"
              class="inline-flex items-center gap-0.5 rounded bg-status-info-soft/55 px-1 py-px text-status-info"
            >
              <span>{{ t('Fleet.噴進') }}</span>
              <strong class="font-semibold">{{ props.ship.hunshinRate.toFixed(1) }}%</strong>
            </span>
            <span class="inline-flex items-center gap-0.5">
              <span class="text-text-muted">{{ t('Common.射程') }}</span>
              <span
                class="rounded-xs px-1 py-px font-semibold leading-none"
                :class="props.ship.displayStatus.range >= 4 ? 'bg-accent-soft/75 text-accent' : 'text-text-primary'"
              >
                {{ rangeText }}
              </span>
            </span>
            <UiTooltip v-if="props.ship.data.maxAsw || props.ship.enabledTSBK" side="bottom" class="max-w-xs p-2">
              <span
                v-if="props.ship.enabledTSBK"
                class="inline-flex cursor-help items-center gap-0.5 rounded bg-status-info-soft/65 px-1 py-px font-semibold text-status-info"
              >
                {{ t('Fleet.先制対潜') }} {{ isNotJapanese ? '✓' : t('Fleet.可') }}
              </span>
              <span
                v-else
                class="inline-flex cursor-help items-center gap-0.5 text-text-muted/60"
              >
                {{ t('Fleet.先制対潜') }} ×
              </span>
              <template #content>
                <div class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-[10px] tabular-nums">
                  <span class="font-medium">{{ t('Fleet.対潜先制爆雷攻撃') }}</span>
                  <span :class="props.ship.enabledTSBK ? 'text-status-info' : 'text-status-danger'">{{ props.ship.enabledTSBK ? t('Fleet.可') : t('Fleet.不可') }}</span>
                  <span class="text-text-muted">{{ t('Common.対潜') }} ({{ t('Fleet.艦娘') }})</span><span>{{ props.ship.asw - props.ship.improveAsw }}</span>
                  <template v-if="props.ship.improveAsw"><span class="text-text-muted">{{ t('Common.対潜') }} ({{ t('Common.改修') }})</span><span>{{ props.ship.improveAsw }}</span></template>
                  <span class="text-text-muted">{{ t('Common.対潜') }} ({{ t('Fleet.装備') }})</span><span>{{ props.ship.itemAsw }}</span>
                  <template v-if="props.ship.itemBonusStatus.asw"><span class="text-text-muted">{{ t('Common.対潜') }} ({{ t('Fleet.装備ボーナス') }})</span><span>{{ props.ship.itemBonusStatus.asw }}</span></template>
                  <span class="border-t border-border-subtle pt-0.5 font-medium">{{ t('Common.合計') }}</span><span class="border-t border-border-subtle pt-0.5 font-medium">{{ props.ship.displayStatus.asw }}</span>
                  <template v-if="!props.ship.enabledTSBK && props.ship.missingAsw"><span class="text-text-muted">{{ t('Fleet.不足対潜値') }}</span><span>{{ props.ship.missingAsw }}</span></template>
                  <template v-if="!props.ship.enabledTSBK && props.ship.needTSBKLevel"><span class="text-text-muted">{{ t('Fleet.必要艦娘Lv') }}</span><span>{{ props.ship.needTSBKLevel }}</span></template>
                </div>
              </template>
            </UiTooltip>
          </div>

          <div class="kc-capture-hide ml-auto flex shrink-0 items-center gap-0.5">
            <UiButton
              v-if="!isNoShip && noItem"
              variant="ghost"
              size="sm"
              class="mr-0.5 h-5 border border-accent/40 bg-accent-soft/35 px-1.5 text-[10px] font-medium text-accent hover:border-accent/65 hover:bg-accent-soft/65"
              @click.stop="emit('open-batch-item')"
            >
              {{ t('ItemList.一括配備') }}
            </UiButton>
            <UiTooltip v-if="canConvert" :text="t('Fleet.コンバート改造')" side="top">
              <UiButton variant="ghost" size="icon" class="h-5 w-5 text-text-muted hover:text-accent" @click.stop="handleConvert"><IconSync class="h-3.5 w-3.5" /></UiButton>
            </UiTooltip>
            <UiTooltip v-if="!isNoShip && !props.standalone" :text="t('Fleet.自動搭載')" side="top">
              <UiButton variant="ghost" size="icon" class="h-5 w-5 text-text-muted hover:text-accent" @click.stop="emit('open-auto-equip')"><IconRobot class="h-3.5 w-3.5" /></UiButton>
            </UiTooltip>
            <UiTooltip v-if="!props.standalone" :text="t('Fleet.艦娘クリップボード')" side="top">
              <UiButton
                variant="ghost"
                size="icon"
                class="h-5 w-5"
                :class="isClipboardTarget ? 'bg-accent-soft/60 text-accent hover:text-accent' : 'text-text-muted hover:text-text-primary'"
                @click.stop="emit('open-clipboard')"
              >
                <IconClipboard class="h-3.5 w-3.5" />
              </UiButton>
            </UiTooltip>
            <UiTooltip :text="t('Fleet.装備プリセット展開')" side="top">
              <UiButton
                variant="ghost"
                size="icon"
                class="h-5 w-5"
                :class="isPresetTarget ? 'bg-accent-soft/60 text-accent hover:text-accent' : 'text-text-muted hover:text-text-primary'"
                @click.stop="emit('open-preset')"
              >
                <IconBriefcaseVariant class="h-3.5 w-3.5" />
              </UiButton>
            </UiTooltip>
            <UiTooltip v-if="!props.hideActiveButton && !props.standalone" :text="props.ship.isActive ? t('Fleet.計算対象から省く') : t('UI.計算対象に戻す')" side="top">
              <UiButton
                variant="ghost"
                size="icon"
                class="h-5 w-5"
                :class="props.ship.isActive ? 'text-text-muted hover:text-text-primary' : 'text-status-warning hover:text-status-warning'"
                @click.stop="toggleActive"
              >
                <IconEye v-if="props.ship.isActive" class="h-3.5 w-3.5" />
                <IconEyeOff v-else class="h-3.5 w-3.5" />
              </UiButton>
            </UiTooltip>
            <UiTooltip :text="t('Fleet.装備一括解除')" side="top">
              <UiButton
                variant="ghost"
                size="icon"
                class="h-5 w-5 text-text-muted hover:bg-status-danger-soft hover:text-status-danger"
                @pointerenter="resetHovering = true"
                @pointerleave="clearResetHighlight"
                @pointerdown="resetPressing = true"
                @pointerup="resetPressing = false"
                @blur="clearResetHighlight"
                @click.stop="resetItems"
              >
                <IconClose class="h-3.5 w-3.5" />
              </UiButton>
            </UiTooltip>
          </div>
        </div>

        <!-- Equipment slots -->
        <div class="flex flex-1 flex-col pb-0.5">
          <div class="relative flex flex-col px-1">
            <div
              aria-hidden="true"
              class="kc-capture-hide pointer-events-none absolute top-0 bottom-0.5 right-[16.5px] z-20 w-[3px] origin-top rounded-full transition-[transform,opacity,box-shadow] duration-120"
              :class="resetPressing
                ? 'scale-y-100 bg-sky-300 opacity-100 shadow-[0_0_10px_rgb(56,189,248)]'
                : resetHovering
                  ? 'scale-y-100 bg-sky-400/90 opacity-75 shadow-[0_0_5px_rgb(56,189,248)]'
                  : 'scale-y-0 bg-sky-400/90 opacity-0'"
            ></div>
            <div class="kc-item-slot-top-divider" aria-hidden="true"></div>
            <ItemSlotRow
              v-for="(item, slotIdx) in props.ship.items"
              :key="slotIdx"
              :item="item"
              :index="slotIdx"
              :max-slot="99"
              :init-slot="props.ship.slots[slotIdx] ?? 0"
              :item-parent="props.ship"
              :drag-slot="false"
              :bonus-status="slotBonusDiffs[slotIdx]"
              :drag-source-id="`fleet-${props.fleetIndex}-ship-${props.shipIndex}-slot-${slotIdx}`"
              @select="emit('select-slot', slotIdx)"
              @remove="emit('remove-slot', slotIdx)"
              @update:item="(next) => emit('update-slot', slotIdx, next)"
            />
            <ItemSlotRow
              :item="props.ship.exItem"
              :index="Const.EXPAND_SLOT_INDEX"
              :max-slot="0"
              :init-slot="0"
              is-expand-slot
              :is-released="props.ship.releaseExpand"
              :item-parent="props.ship"
              :drag-slot="false"
              :bonus-status="exBonusDiff"
              :drag-source-id="`fleet-${props.fleetIndex}-ship-${props.shipIndex}-slot-ex`"
              @select="emit('select-slot', Const.EXPAND_SLOT_INDEX)"
              @remove="emit('remove-slot', Const.EXPAND_SLOT_INDEX)"
              @update:item="(next) => emit('update-slot', Const.EXPAND_SLOT_INDEX, next)"
            />
          </div>
        </div>
      </div>
    </div>
    <div
      v-if="dragOver"
      class="pointer-events-none absolute inset-0 z-30 rounded-[5px] bg-accent-soft/20 ring-2 ring-inset ring-accent"
      aria-hidden="true"
    ></div>
  </article>
</template>
