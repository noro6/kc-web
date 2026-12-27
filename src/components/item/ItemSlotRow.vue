<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCancel from '~icons/mdi/cancel';
import IconClose from '~icons/mdi/close';
import IconRecord from '~icons/mdi/record';
import IconStar from '~icons/mdi/star';
import IconTriangle from '~icons/mdi/triangle';
import IconWrench from '~icons/mdi/wrench';
import Airbase from '@/classes/airbase/airbase';
import Const from '@/classes/const';
import Item from '@/classes/item/item';
import type { ItemBonusStatus } from '@/classes/item/ItemBonus';
import { type ItemSlotOwner } from '@/composables/itemSlotDragLogic';
import { useItemSlotDrag } from '@/composables/useItemSlotDrag';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiInput, UiPopover, UiSlider, UiTooltip } from '@/components/ui';
import ItemSpecialTags from './ItemSpecialTags.vue';
import ItemTooltip from './ItemTooltip.vue';

interface Props {
  item: Item;
  index?: number;
  maxSlot?: number;
  initSlot?: number;
  isExpandSlot?: boolean;
  isReleased?: boolean;
  isAirbase?: boolean;
  isEnemy?: boolean;
  readonly?: boolean;
  dense?: boolean;
  disableTooltip?: boolean;
  bonusStatus?: ItemBonusStatus;
  itemParent?: ItemSlotOwner;
  dragSlot?: boolean;
  dragSourceId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  index: 0,
  maxSlot: 0,
  initSlot: 0,
  isExpandSlot: false,
  isReleased: true,
  isAirbase: false,
  isEnemy: false,
  readonly: false,
  dense: false,
  disableTooltip: false,
  bonusStatus: undefined,
  itemParent: undefined,
  dragSlot: true,
  dragSourceId: '',
});

const emit = defineEmits<{
  select: [index: number];
  remove: [index: number];
  'update:item': [item: Item];
}>();

const instanceSourceId = useId();
const effectiveSourceId = computed(() => props.dragSourceId || instanceSourceId);

const { t, locale } = useI18n();
const settingStore = useSettingStore();
const drag = useItemSlotDrag();

const slotPopoverOpen = ref(false);
const slotDraft = ref(0);
const remodelPopoverOpen = ref(false);
const levelPopoverOpen = ref(false);
const hoveringDeathIndicator = ref(false);
const dragOverState = ref<'allowed' | 'forbidden' | null>(null);
let dragEnterDepth = 0;

const setting = computed(() => settingStore.setting);
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);
const isNoItem = computed(() => props.item.data.id === 0);
const isDraggable = computed(() => !props.readonly && !isNoItem.value);
const effectiveMaxSlot = computed(() =>
  Math.max(0, props.maxSlot || props.item.data.airbaseMaxSlot || props.item.fullSlot),
);
const canEditSlot = computed(() =>
  !props.readonly && !props.dense && !props.isExpandSlot && props.item.data.isPlane && !isNoItem.value,
);
const canEditRemodel = computed(() =>
  !props.readonly && !isNoItem.value && !props.isEnemy,
);
const canEditLevel = computed(() =>
  !props.readonly && !isNoItem.value && !props.isEnemy && props.item.data.isPlane && !props.isExpandSlot,
);
const anyPopoverOpen = computed(
  () => slotPopoverOpen.value || remodelPopoverOpen.value || levelPopoverOpen.value,
);

const itemName = computed(() => {
  if (needTrans.value && props.item.data.name) {
    return t(props.item.data.name);
  }
  if (props.isExpandSlot && !props.isReleased && isNoItem.value) {
    return t('Fleet.補強増設未開放');
  }
  return props.item.data.name || t('Fleet.未装備');
});

const deathIndicatorClass = computed(() => {
  if (!props.item.data.isPlane || !props.item.deathRate || !setting.value.showDeathRateIndicator) {
    return '';
  }
  if (props.item.deathRate < 10) return 'text-status-warning';
  if (props.item.deathRate < 20) return 'text-orange-500';
  return 'text-status-danger';
});

const isTriangleIcon = computed(() =>
  setting.value.isGraphicModeDeathRateIndicator && props.item.deathRate >= 10,
);

const remodelColorClass = computed(() => {
  if (!props.item.data.canRemodel) return 'text-status-danger/80';
  return props.item.remodel > 0 ? 'text-remodel' : 'text-text-muted/60';
});

const bonusTexts = computed<string[]>(() => {
  if (!props.item.data.id || !props.item.data.bonuses.length || !setting.value.displayBonusKey) {
    return [];
  }
  const key = setting.value.displayBonusKey;
  const isAb = props.isAirbase || props.itemParent instanceof Airbase;
  const contextual = isAb
    ? props.item.data.bonuses.filter((b) => !b.isOnlyShip)
    : props.item.data.bonuses.filter((b) => !b.isOnlyAB);
  return Array.from(new Set(contextual.filter((v) => v.key === key).flatMap((v) => v.text)));
});

// 色クラスの併記は CSS の定義順で勝敗が決まるため、必ず 1 つだけ返す
const itemNameClass = computed(() => {
  if (isNoItem.value) return 'text-text-muted';
  if (props.item.noStock) return 'text-status-danger';
  return props.item.data.isSpecial ? 'text-status-success' : 'text-text-primary';
});

const tooltipDisabled = computed(() =>
  props.disableTooltip
  || setting.value.disabledItemTooltip
  || isNoItem.value
  || anyPopoverOpen.value
  || hoveringDeathIndicator.value
  || drag.isAnyDragging.value,
);

const slotClass = computed(() => [
  'kc-item-slot group/slot relative flex w-full items-center gap-1 px-1.5 text-left transition-colors',
  `type-${props.item.data.iconTypeId}`,
  props.dense ? 'min-h-[22px] text-[11px]' : 'density-row',
  isNoItem.value ? 'text-text-muted' : 'text-text-primary',
  props.readonly ? 'cursor-default' : 'cursor-pointer',
  props.item.noStock ? 'ring-1 ring-inset ring-status-danger/40' : '',
  dragOverState.value === 'allowed' ? 'kc-drag-allowed' : '',
  dragOverState.value === 'forbidden' ? 'kc-drag-forbidden' : '',
  drag.isAnyDragging.value ? '[&>*]:pointer-events-none' : '',
]);

const slotDraftInput = computed({
  get: () => String(slotDraft.value),
  set: (val: string) => {
    const num = Number(val);
    if (Number.isFinite(num)) {
      slotDraft.value = Math.max(0, Math.min(effectiveMaxSlot.value, Math.floor(num)));
    }
  },
});

watch(deathIndicatorClass, (val) => {
  if (!val) hoveringDeathIndicator.value = false;
});

watch(
  () => drag.isAnyDragging.value,
  (dragging) => {
    if (!dragging) {
      dragEnterDepth = 0;
      dragOverState.value = null;
    }
  },
);

watch(slotPopoverOpen, (open) => {
  if (open) {
    slotDraft.value = props.item.fullSlot;
  } else {
    commitSlotDraft();
  }
});

function commitSlotDraft(): void {
  const clamped = Math.max(0, Math.min(effectiveMaxSlot.value, Math.floor(slotDraft.value)));
  if (clamped !== props.item.fullSlot) {
    emit('update:item', new Item({ item: props.item, slot: clamped }));
  }
}

function handleSlotEnter(): void {
  slotPopoverOpen.value = false;
}

function applyRemodel(remodel: number): void {
  remodelPopoverOpen.value = false;
  if (remodel !== props.item.remodel) {
    emit('update:item', new Item({ item: props.item, remodel }));
  }
}

function applyLevel(levelIndex: number): void {
  levelPopoverOpen.value = false;
  const level = Const.PROF_LEVEL_BORDER[levelIndex];
  if (level !== props.item.level) {
    emit('update:item', new Item({ item: props.item, level }));
  }
}

function buildContext() {
  return {
    sourceId: effectiveSourceId.value,
    item: props.item,
    parent: props.itemParent,
    slotIndex: props.index,
    dragSlot: props.dragSlot,
    maxSlot: effectiveMaxSlot.value,
    initSlot: props.initSlot,
  };
}

function onDragStart(e: DragEvent): void {
  if (!isDraggable.value) {
    e.preventDefault();
    return;
  }
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData('text/plain', String(props.item.data.id));
  }
  drag.startDrag({
    ...buildContext(),
    onSourceReplace: (next) => emit('update:item', next),
  });
}

function onDragEnter(e: DragEvent): void {
  if (props.readonly || !drag.isAnyDragging.value) return;
  dragEnterDepth += 1;
  const evaluation = drag.evaluateDrop(props.itemParent, props.index, effectiveSourceId.value);
  if (evaluation === 'allowed' || evaluation === 'forbidden') {
    e.preventDefault();
    dragOverState.value = evaluation;
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = evaluation === 'allowed' ? (e.ctrlKey ? 'copy' : 'move') : 'none';
    }
  }
}

function onDragOver(e: DragEvent): void {
  if (props.readonly || !drag.isAnyDragging.value) return;
  const evaluation = drag.evaluateDrop(props.itemParent, props.index, effectiveSourceId.value);
  if (evaluation === 'allowed') {
    e.preventDefault();
    dragOverState.value = 'allowed';
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move';
    }
  } else if (evaluation === 'forbidden') {
    e.preventDefault();
    dragOverState.value = 'forbidden';
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'none';
    }
  }
}

function onDragLeave(): void {
  if (!drag.isAnyDragging.value) return;
  dragEnterDepth = Math.max(0, dragEnterDepth - 1);
  if (dragEnterDepth === 0) {
    dragOverState.value = null;
  }
}

function onDrop(e: DragEvent): void {
  if (props.readonly || !drag.isAnyDragging.value) return;
  e.preventDefault();
  e.stopPropagation();
  dragEnterDepth = 0;
  dragOverState.value = null;
  drag.performDrop(buildContext(), e.ctrlKey, (next) => emit('update:item', next));
  drag.finishDrag();
}

function onDragEnd(): void {
  dragEnterDepth = 0;
  dragOverState.value = null;
  drag.finishDrag();
}
</script>

<template>
  <UiTooltip
    :disabled="tooltipDisabled"
    :delay-duration="setting.popUpCount"
    side="bottom"
    align="start"
    follow-cursor
    class="max-w-[calc(100vw-16px)] p-2.5"
  >
    <div
      :class="slotClass"
      :draggable="isDraggable"
      @click="emit('select', props.index)"
      @dragstart.stop="onDragStart"
      @dragenter="onDragEnter"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
      @dragend="onDragEnd"
    >
      <!-- Slot count / Expand icon -->
      <span v-if="!props.dense" class="flex w-5 shrink-0 items-center justify-end text-[10px] font-medium text-text-secondary tabular-nums">
        <span v-if="props.isExpandSlot" class="inline-flex h-5 w-full items-center justify-end pr-0.5">
          <IconCancel v-if="!props.isReleased" class="h-3.5 w-3.5 text-text-muted" />
          <IconWrench v-else class="h-3.5 w-3.5 text-text-muted" />
        </span>
        <UiPopover v-else-if="canEditSlot" v-model:open="slotPopoverOpen" align="start" side="bottom" class="w-48 p-2.5">
          <template #trigger>
            <button
              type="button"
              class="inline-flex h-5 w-full cursor-pointer items-center justify-end rounded pr-0.5 text-[10px] font-medium text-text-secondary hover:bg-subtle hover:text-text-primary tabular-nums"
              @click.stop
            >
              {{ props.item.fullSlot }}
            </button>
          </template>
          <div class="flex flex-col gap-2" @click.stop>
            <div class="flex items-center gap-1.5">
              <UiInput
                v-model="slotDraftInput"
                type="number"
                :min="0"
                :max="effectiveMaxSlot"
                class="h-7 w-16 text-right text-xs tabular-nums"
                @keydown.enter="handleSlotEnter"
              />
              <UiButton variant="secondary" size="sm" class="h-7 flex-1 text-[11px]" @click="slotDraft = props.initSlot">
                {{ t('Common.初期値') }}
              </UiButton>
            </div>
            <UiSlider
              :model-value="[slotDraft]"
              :min="0"
              :max="effectiveMaxSlot"
              @update:model-value="(val) => { slotDraft = val[0] ?? 0; }"
            />
          </div>
        </UiPopover>
        <span
          v-else-if="props.item.data.isPlane || props.item.fullSlot > 0"
          class="inline-flex h-5 w-full items-center justify-end pr-0.5"
        >
          {{ props.item.fullSlot }}
        </span>
      </span>

      <!-- Icon -->
      <span
        class="flex shrink-0 items-center justify-center"
        :class="[
          props.dense ? 'h-[18px] w-[18px]' : 'h-[var(--item-icon-size)] w-[var(--item-icon-size)]',
          isDraggable ? 'cursor-move' : '',
        ]"
      >
        <img
          v-if="props.item.data.iconTypeId > 0"
          :src="assetUrl(`img/type/icon${props.item.data.iconTypeId}.png`)"
          alt=""
          class="pointer-events-none h-full w-full select-none object-contain"
          draggable="false"
        />
      </span>

      <!-- Name & bonus tags -->
      <span class="flex min-w-0 flex-1 items-center gap-1">
        <span class="min-w-0 truncate" :class="itemNameClass">{{ itemName }}</span>
        <ItemSpecialTags v-if="bonusTexts.length" :texts="bonusTexts" :max="3" />
      </span>

      <!-- Remodel -->
      <template v-if="!isNoItem && !props.isEnemy && (!props.dense || props.item.remodel > 0)">
        <UiPopover v-if="canEditRemodel" v-model:open="remodelPopoverOpen" align="end" side="bottom" class="w-auto p-1.5">
          <template #trigger>
            <button
              type="button"
              class="inline-flex h-5 w-8 shrink-0 cursor-pointer items-center justify-start gap-0.5 rounded px-0.5 text-[10px] font-medium hover:bg-subtle tabular-nums"
              :class="[
                remodelColorClass,
                props.item.remodel === 0 && !props.item.data.canRemodel ? 'opacity-0 group-hover/slot:opacity-100' : '',
                props.item.remodel === 0 && props.item.data.canRemodel ? 'opacity-45 hover:opacity-100' : '',
              ]"
              @click.stop
            >
              <IconStar class="h-2.5 w-2.5 shrink-0" />
              <span>{{ props.item.remodel }}</span>
            </button>
          </template>
          <div class="grid grid-cols-6 gap-0.5 sm:flex sm:flex-row" @click.stop>
            <button
              v-for="r in 11"
              :key="r - 1"
              type="button"
              class="inline-flex h-7 min-w-8 cursor-pointer items-center justify-center gap-0.5 rounded px-1 text-[11px] font-medium transition-colors tabular-nums"
              :class="props.item.remodel === r - 1 ? 'bg-accent-soft text-remodel' : 'text-remodel hover:bg-subtle'"
              @click="applyRemodel(r - 1)"
            >
              <IconStar class="h-2.5 w-2.5" />
              <span>{{ r - 1 }}</span>
            </button>
          </div>
        </UiPopover>
        <span
          v-else-if="props.item.remodel > 0"
          class="inline-flex h-5 w-8 shrink-0 items-center justify-start gap-0.5 px-0.5 text-[10px] font-medium tabular-nums"
          :class="remodelColorClass"
        >
          <IconStar class="h-2.5 w-2.5 shrink-0" />
          <span>{{ props.item.remodel }}</span>
        </span>
        <span v-else class="inline-block h-5 w-8 shrink-0" aria-hidden="true"></span>
      </template>

      <!-- Proficiency: reserve the column so remodel stars stay aligned on non-planes -->
      <span
        v-if="!isNoItem && !props.isEnemy && (!props.dense || props.item.data.isPlane)"
        class="flex w-4 shrink-0 items-center justify-center"
      >
        <template v-if="props.item.data.isPlane && !props.isExpandSlot && (!props.readonly || props.item.level > 0)">
          <UiPopover v-if="canEditLevel" v-model:open="levelPopoverOpen" align="end" side="bottom" class="w-auto p-1.5">
            <template #trigger>
              <button
                type="button"
                class="relative flex h-5 w-4 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-subtle"
                @click.stop
              >
                <img
                  :src="assetUrl(`img/util/prof${props.item.levelAlt}.png`)"
                  alt=""
                  class="h-4 w-3 object-contain"
                  draggable="false"
                />
                <span class="pointer-events-none absolute -bottom-0.5 right-0 rounded bg-surface/90 px-0.5 text-[8px] font-semibold leading-none text-text-primary opacity-0 transition-opacity group-hover/slot:opacity-100 tabular-nums">
                  {{ props.item.level }}
                </span>
              </button>
            </template>
            <div class="grid grid-cols-5 gap-1 sm:flex sm:flex-row" @click.stop>
              <button
                v-for="lv in 9"
                :key="lv - 1"
                type="button"
                class="relative flex h-9 w-8 cursor-pointer flex-col items-center justify-center rounded transition-colors hover:bg-subtle"
                :class="props.item.level === Const.PROF_LEVEL_BORDER[lv - 1] ? 'bg-accent-soft ring-1 ring-accent' : ''"
                @click="applyLevel(lv - 1)"
              >
                <img :src="assetUrl(`img/util/prof${lv - 1}.png`)" alt="" class="h-5 w-4 object-contain" />
                <span class="text-[9px] font-bold leading-none text-text-primary tabular-nums">
                  {{ Const.PROF_LEVEL_BORDER[lv - 1] }}
                </span>
              </button>
            </div>
          </UiPopover>
          <img
            v-else
            :src="assetUrl(`img/util/prof${props.item.levelAlt}.png`)"
            alt=""
            class="h-4 w-3 object-contain"
            draggable="false"
          />
        </template>
      </span>

      <!-- Death rate indicator / Remove button -->
      <span
        v-if="!isNoItem"
        class="flex w-4 shrink-0 items-center justify-center"
        :class="!props.readonly ? '[@media(hover:none)]:w-auto [@media(hover:none)]:flex-row-reverse' : ''"
        @pointerenter="deathIndicatorClass && (hoveringDeathIndicator = true)"
        @pointerleave="hoveringDeathIndicator = false"
      >
        <template v-if="!props.readonly">
          <UiTooltip
            :disabled="!deathIndicatorClass"
            :text="`${t('Result.全滅率')} ${props.item.deathRate}%`"
            :delay-duration="200"
            side="top"
          >
            <button
              type="button"
              class="group/remove h-4 w-4 cursor-pointer items-center justify-center rounded hover:bg-subtle [@media(hover:none)]:inline-flex [@media(hover:none)]:h-6 [@media(hover:none)]:w-6"
              :class="deathIndicatorClass ? ['inline-flex', deathIndicatorClass] : 'hidden text-text-muted hover:text-text-primary group-hover/slot:inline-flex'"
              :aria-label="t('Common.削除')"
              @click.stop="emit('remove', props.index)"
            >
              <template v-if="deathIndicatorClass">
                <IconTriangle
                  v-if="isTriangleIcon"
                  class="block h-2.5 w-2.5 group-hover/remove:hidden [@media(hover:none)]:hidden"
                />
                <IconRecord
                  v-else
                  class="block h-3 w-3 group-hover/remove:hidden [@media(hover:none)]:hidden"
                />
                <IconClose class="hidden h-3 w-3 group-hover/remove:block [@media(hover:none)]:block" />
              </template>
              <IconClose v-else class="h-3 w-3" />
            </button>
          </UiTooltip>
          <span
            v-if="deathIndicatorClass"
            class="hidden h-4 w-4 items-center justify-center [@media(hover:none)]:inline-flex"
            :class="deathIndicatorClass"
          >
            <IconTriangle v-if="isTriangleIcon" class="h-2.5 w-2.5" />
            <IconRecord v-else class="h-3 w-3" />
          </span>
        </template>
        <UiTooltip
          v-else-if="deathIndicatorClass"
          :text="`${t('Result.全滅率')} ${props.item.deathRate}%`"
          :delay-duration="200"
          side="top"
        >
          <span
            class="inline-flex h-4 w-4 items-center justify-center"
            :class="deathIndicatorClass"
          >
            <IconTriangle v-if="isTriangleIcon" class="h-2.5 w-2.5" />
            <IconRecord v-else class="h-3 w-3" />
          </span>
        </UiTooltip>
      </span>
    </div>

    <template #content>
      <ItemTooltip :item="props.item" :bonus-status="props.bonusStatus" :is-airbase="props.isAirbase" />
    </template>
  </UiTooltip>
</template>
