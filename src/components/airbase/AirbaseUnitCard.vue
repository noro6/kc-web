<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconBriefcaseVariant from '~icons/mdi/briefcase-variant';
import IconClipboard from '~icons/mdi/clipboard';
import IconDragVertical from '~icons/mdi/drag-vertical';
import IconInformationOutline from '~icons/mdi/information-outline';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import AirCalcResult from '@/classes/airCalcResult';
import type Airbase from '@/classes/airbase/airbase';
import { AB_MODE } from '@/classes/const';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type Item from '@/classes/item/item';
import ItemPreset from '@/classes/item/itemPreset';
import { canDeployPresetToAirbase } from '@/composables/itemPresetLogic';
import {
  CLIPBOARD_AIRBASE_DRAG_MIME,
  hasClipboardAirbaseDragEvent,
  useAirbaseClipboardDrag,
} from '@/composables/useAirbaseClipboardDrag';
import {
  ITEM_PRESET_AIRBASE_DRAG_MIME,
  hasAirbasePresetDragEvent,
  useItemPresetDrag,
} from '@/composables/useItemPresetDrag';
import { useItemSlotDrag } from '@/composables/useItemSlotDrag';
import { assetUrl } from '@/lib/utils';
import { useAirbaseClipboardStore } from '@/stores/airbaseClipboard';
import { useItemPresetTrayStore } from '@/stores/itemPresetTray';
import { useStockStore } from '@/stores/stock';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiButton, UiTooltip } from '@/components/ui';
import AirStatusResultBar from './AirStatusResultBar.vue';

interface Props {
  airbase: Airbase;
  index: number;
  isDefenseMode: boolean;
  enemyFleets: EnemyFleet[];
  unmatched?: boolean;
  isClipboardTarget?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  unmatched: false,
  isClipboardTarget: false,
});

const emit = defineEmits<{
  'change-mode': [mode: number];
  'update-item': [slotIndex: number, item: Item];
  'remove-item': [slotIndex: number];
  'select-slot': [slotIndex: number];
  'open-batch': [];
  'open-target': [];
  'open-detail': [];
  'open-clipboard': [];
  'drop-clipboard': [airbase: Airbase];
  'open-preset': [];
  'drop-preset': [preset: ItemPreset];
  reset: [];
}>();

const { t } = useI18n();
const itemDrag = useItemSlotDrag();
const airbaseDrag = useAirbaseClipboardDrag();
const presetDrag = useItemPresetDrag();
const airbaseClipboardStore = useAirbaseClipboardStore();
const itemPresetTrayStore = useItemPresetTrayStore();
const stockStore = useStockStore();
const emptyResult = new AirCalcResult();

const dragOverClipboard = ref(false);
let dragEnterDepth = 0;

watch(
  () => airbaseDrag.isAnyAirbaseDragging.value,
  (dragging) => {
    if (!dragging) {
      dragEnterDepth = 0;
      dragOverClipboard.value = false;
    }
  },
);

watch(
  () => presetDrag.isAirbasePresetDragging.value,
  (dragging) => {
    if (!dragging) {
      dragEnterDepth = 0;
      dragOverClipboard.value = false;
    }
  },
);

function canAcceptPresetDrop(e: DragEvent): boolean {
  const active = presetDrag.activePresetDrag.value;
  if (active) {
    if (active.scope !== 'airbase') return false;
    return canDeployPresetToAirbase(active.preset, props.airbase, active.itemMasters);
  }
  return hasAirbasePresetDragEvent(e);
}

function onAirbaseDragEnter(e: DragEvent): void {
  if (itemDrag.isAnyDragging.value) return;
  if (presetDrag.isAirbasePresetDragging.value || hasAirbasePresetDragEvent(e)) {
    if (canAcceptPresetDrop(e)) {
      dragEnterDepth += 1;
      dragOverClipboard.value = true;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    }
    return;
  }
  const isFallback = hasClipboardAirbaseDragEvent(e);
  if (!airbaseDrag.isAnyAirbaseDragging.value && !isFallback) return;
  dragEnterDepth += 1;
  dragOverClipboard.value = true;
  e.preventDefault();
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = 'copy';
  }
}

function onAirbaseDragOver(e: DragEvent): void {
  if (itemDrag.isAnyDragging.value) {
    e.preventDefault();
    return;
  }
  if (presetDrag.isAirbasePresetDragging.value || hasAirbasePresetDragEvent(e)) {
    if (canAcceptPresetDrop(e)) {
      e.preventDefault();
      dragOverClipboard.value = true;
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    }
    return;
  }
  const isFallback = hasClipboardAirbaseDragEvent(e);
  if (!airbaseDrag.isAnyAirbaseDragging.value && !isFallback) return;
  e.preventDefault();
  dragOverClipboard.value = true;
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = 'copy';
  }
}

function onAirbaseDragLeave(e: DragEvent): void {
  if (itemDrag.isAnyDragging.value) return;
  if (presetDrag.isAirbasePresetDragging.value || hasAirbasePresetDragEvent(e)) {
    if (!canAcceptPresetDrop(e)) return;
    dragEnterDepth = Math.max(0, dragEnterDepth - 1);
    if (dragEnterDepth === 0) dragOverClipboard.value = false;
    return;
  }
  if (!airbaseDrag.isAnyAirbaseDragging.value && !hasClipboardAirbaseDragEvent(e)) return;
  dragEnterDepth = Math.max(0, dragEnterDepth - 1);
  if (dragEnterDepth === 0) dragOverClipboard.value = false;
}

function onAirbaseDrop(e: DragEvent): void {
  if (itemDrag.isAnyDragging.value) {
    e.stopPropagation();
    return;
  }
  const presetIdRaw = e.dataTransfer?.getData(ITEM_PRESET_AIRBASE_DRAG_MIME) ?? '';
  if (presetDrag.isAirbasePresetDragging.value || presetIdRaw) {
    dragEnterDepth = 0;
    dragOverClipboard.value = false;
    if (!canAcceptPresetDrop(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const handled = presetDrag.consumeAirbasePresetDrop((preset) => emit('drop-preset', preset));
    if (!handled && presetIdRaw) {
      const presetId = Number(presetIdRaw);
      const found = ItemPreset.convertOldItemPresets(stockStore.itemPresets).find((p) => p.id === presetId);
      if (found) emit('drop-preset', found);
      presetDrag.finishPresetDrag();
    }
    return;
  }
  const entryId = e.dataTransfer?.getData(CLIPBOARD_AIRBASE_DRAG_MIME) ?? '';
  if (!airbaseDrag.isAnyAirbaseDragging.value && !entryId) return;
  dragEnterDepth = 0;
  dragOverClipboard.value = false;
  e.preventDefault();
  e.stopPropagation();
  const handled = airbaseDrag.consumeAirbaseDrop((ab) => emit('drop-clipboard', ab));
  if (!handled && entryId) {
    const found = airbaseClipboardStore.entries.find((entry) => entry.id === entryId);
    if (found) emit('drop-clipboard', found.airbase);
    airbaseDrag.finishAirbaseDrag();
  }
}

const modeOptions = [
  { value: AB_MODE.BATTLE, labelKey: 'Airbase.出撃', activeClass: 'bg-status-danger-soft text-status-danger font-semibold' },
  { value: AB_MODE.DEFENSE, labelKey: 'Airbase.防空', activeClass: 'bg-status-info-soft text-status-info font-semibold' },
  { value: AB_MODE.WAIT, labelKey: 'Airbase.待機', activeClass: 'bg-accent-soft text-text-primary font-semibold' },
];

const isPresetTarget = computed(() => (
  itemPresetTrayStore.drawerOpen
  && itemPresetTrayStore.target?.kind === 'airbase'
  && itemPresetTrayStore.target.airbaseIndex === props.index
));
const isTrayTarget = computed(() => isPresetTarget.value || props.isClipboardTarget);

const hasItem = computed(() => props.airbase.items.some((v) => v.data.id > 0));
const enabledDetail = computed(() => props.airbase.mode === AB_MODE.BATTLE && hasItem.value);
const showAirStatusBar = computed(() => !props.isDefenseMode && props.airbase.mode !== AB_MODE.DEFENSE);
const isWait = computed(() => props.airbase.mode === AB_MODE.WAIT);

const displayAirPower = computed(() => (
  props.airbase.mode === AB_MODE.DEFENSE ? props.airbase.defenseAirPower : props.airbase.fullAirPower
));

const airPowerBreakdown = computed(() => {
  const powers = props.airbase.items.map((v) => (
    props.airbase.mode === AB_MODE.DEFENSE ? v.fullDefenseAirPower : v.fullAirPower
  ));
  return powers.some((p) => p > 0) ? `( ${powers.join(' | ')} )` : '';
});

const reconCorrText = computed(() => {
  if (props.airbase.mode === AB_MODE.BATTLE && props.airbase.reconCorr > 1) {
    return `${props.airbase.reconCorr}`;
  }
  if (props.airbase.mode === AB_MODE.DEFENSE && props.airbase.reconCorrDefense > 1) {
    return `${props.airbase.reconCorrDefense}`;
  }
  return '';
});

const targetLabel = computed(() => {
  const uniq = Array.from(new Set(props.airbase.battleTarget)).filter(
    (i) => i >= 0 && i < props.enemyFleets.length,
  );
  if (uniq.length === 0) return '-';
  return uniq.map((i) => props.enemyFleets[i].nodeName || t('Enemies.x戦目', { number: i + 1 })).join(' / ');
});
</script>

<template>
  <div
    class="flex flex-col rounded-md border p-2 transition-colors"
    :class="[
      props.unmatched ? 'opacity-60' : '',
      dragOverClipboard
        ? 'border-accent bg-accent-soft/20 ring-2 ring-accent'
        : isTrayTarget
          ? 'border-accent bg-elevated/70 ring-2 ring-accent/55 shadow-sm'
          : 'border-border-subtle bg-elevated/60',
      airbaseDrag.isAnyAirbaseDragging.value || presetDrag.isAirbasePresetDragging.value ? '[&>*]:pointer-events-none' : '',
    ]"
    @dragenter="onAirbaseDragEnter"
    @dragover="onAirbaseDragOver"
    @dragleave="onAirbaseDragLeave"
    @drop="onAirbaseDrop"
  >
    <!-- Header row -->
    <div class="mb-1 flex items-center justify-between gap-1.5">
      <div class="airbase-drag-handle flex min-w-0 cursor-move items-center gap-0.5 select-none">
        <IconDragVertical class="kc-capture-hide h-3.5 w-3.5 shrink-0 text-text-muted" />
        <span class="truncate text-xs font-semibold text-text-primary">
          {{ t('Airbase.第x航空隊', { number: props.index + 1 }) }}
        </span>
      </div>

      <button
        v-if="props.airbase.mode === AB_MODE.BATTLE && props.enemyFleets.length > 0"
        type="button"
        class="shrink-0 cursor-pointer truncate rounded bg-subtle px-1.5 py-0.5 text-[10px] text-text-secondary transition-colors hover:bg-accent-soft hover:text-accent"
        @click="emit('open-target')"
      >
        {{ targetLabel }}
      </button>

      <!-- Action buttons -->
      <div class="kc-capture-hide ml-auto flex shrink-0 items-center gap-0.5">
        <UiTooltip :text="t('Airbase.基地航空隊詳細')" side="top">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-6 w-6 text-status-info"
            :disabled="!enabledDetail"
            @click="emit('open-detail')"
          >
            <IconInformationOutline class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Airbase.基地クリップボード')" side="top">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-6 w-6"
            :class="props.isClipboardTarget ? 'bg-accent-soft/60 text-accent hover:text-accent' : 'text-amber-500'"
            @click="emit('open-clipboard')"
          >
            <IconClipboard class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('ItemList.装備プリセット')" side="top">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-6 w-6"
            :class="isPresetTarget ? 'bg-accent-soft/60 text-accent hover:text-accent' : 'text-orange-500'"
            @click="emit('open-preset')"
          >
            <IconBriefcaseVariant class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.リセット')" side="top">
          <UiButton variant="ghost" size="icon" class="h-6 w-6" @click="emit('reset')">
            <IconTrashCanOutline class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </div>

    <!-- Mode & main status row -->
    <div class="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <div class="flex shrink-0 items-center gap-0.5 rounded border border-border-subtle bg-surface p-0.5">
        <button
          v-for="opt in modeOptions"
          :key="opt.value"
          type="button"
          class="cursor-pointer whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="!hasItem"
          :class="props.airbase.mode === opt.value ? opt.activeClass : 'kc-capture-hide text-text-muted hover:bg-subtle hover:text-text-primary'"
          @click="emit('change-mode', opt.value)"
        >
          {{ t(opt.labelKey) }}
        </button>
      </div>

      <div v-if="hasItem" class="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[10px] text-text-muted tabular-nums">
        <span class="shrink-0 whitespace-nowrap">
          {{ t('Common.制空') }} <strong class="text-text-primary">{{ displayAirPower }}</strong>
        </span>
        <span v-if="reconCorrText" class="shrink-0 whitespace-nowrap text-accent">×{{ reconCorrText }}</span>
        <span class="shrink-0 whitespace-nowrap">
          {{ t('Common.半径') }} <strong class="text-text-primary">{{ props.airbase.radius }}</strong>
        </span>
      </div>

      <UiButton v-else variant="ghost" size="sm" class="kc-capture-hide h-6 px-2 text-[11px] text-accent" @click="emit('open-batch')">
        {{ t('ItemList.一括配備') }}
      </UiButton>
    </div>

    <!-- Compact sub-row: slot breakdown & sortie resource cost -->
    <div
      v-if="hasItem"
      class="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] leading-tight text-text-muted tabular-nums"
    >
      <span v-if="airPowerBreakdown" class="whitespace-nowrap">{{ airPowerBreakdown }}</span>
      <span v-else></span>
      <div class="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap">
        <span class="inline-flex items-center gap-0.5">
          <img :src="assetUrl('img/util/fuel.png')" alt="" class="h-3.5 w-3.5 object-contain" />
          {{ props.airbase.fuel }}
        </span>
        <span class="inline-flex items-center gap-0.5">
          <img :src="assetUrl('img/util/ammo.png')" alt="" class="h-3.5 w-3.5 object-contain" />
          {{ props.airbase.ammo }}
        </span>
        <span v-if="props.airbase.steel" class="inline-flex items-center gap-0.5">
          <img :src="assetUrl('img/util/steel.png')" alt="" class="h-3.5 w-3.5 object-contain" />
          {{ props.airbase.steel }}
        </span>
        <span class="inline-flex items-center gap-0.5">
          <img :src="assetUrl('img/util/bauxite.png')" alt="" class="h-3.5 w-3.5 object-contain" />
          {{ props.airbase.bauxite }}
        </span>
      </div>
    </div>

    <!-- Equipment slot rows -->
    <div class="flex flex-col">
      <ItemSlotRow
        v-for="(item, slotIdx) in props.airbase.items"
        :key="slotIdx"
        :item="item"
        :index="slotIdx"
        :max-slot="item.data.airbaseMaxSlot"
        :init-slot="item.data.airbaseMaxSlot"
        is-airbase
        :item-parent="props.airbase"
        :drag-slot="true"
        :drag-source-id="`airbase-${props.index}-slot-${slotIdx}`"
        @select="emit('select-slot', slotIdx)"
        @remove="emit('remove-item', slotIdx)"
        @update:item="(next) => emit('update-item', slotIdx, next)"
      />
    </div>

    <!-- Wave 1 & Wave 2 bars -->
    <div v-if="showAirStatusBar" class="mt-1.5 flex flex-col gap-1 border-t border-border-subtle pt-1.5">
      <AirStatusResultBar :result="isWait ? emptyResult : props.airbase.resultWave1" dense />
      <AirStatusResultBar :result="isWait ? emptyResult : props.airbase.resultWave2" dense />
    </div>
  </div>
</template>
