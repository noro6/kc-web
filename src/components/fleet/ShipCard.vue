<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconBriefcaseVariant from '~icons/mdi/briefcase-variant';
import IconClipboardArrowDown from '~icons/mdi/clipboard-arrow-down';
import IconClipboardArrowUp from '~icons/mdi/clipboard-arrow-up';
import IconClose from '~icons/mdi/close';
import IconEye from '~icons/mdi/eye';
import IconEyeOff from '~icons/mdi/eye-off';
import IconPlus from '~icons/mdi/plus';
import IconRobot from '~icons/mdi/robot';
import IconSync from '~icons/mdi/sync';
import IconTrayPlus from '~icons/mdi/tray-plus';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import Item from '@/classes/item/item';
import { canConvertShip, convertShipVersion } from '@/composables/fleetMutations';
import { useItemSlotDrag } from '@/composables/useItemSlotDrag';
import { useShipDrag } from '@/composables/useShipDrag';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiButton, UiTooltip } from '@/components/ui';
import ShipStatusEditor from './ShipStatusEditor.vue';
import ShipTooltip from './ShipTooltip.vue';

interface Props {
  ship: Ship;
  fleetIndex: number;
  shipIndex: number;
  fleetRosCorr?: number;
  isLine2?: boolean;
  hideActiveButton?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  fleetRosCorr: 0,
  isLine2: false,
  hideActiveButton: false,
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
  'open-preset': [];
  'create-tray': [];
  'swap-ship': [fromFleetIndex: number, fromShipIndex: number, toFleetIndex: number, toShipIndex: number];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const itemDrag = useItemSlotDrag();
const shipDrag = useShipDrag();

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

const statusMenuOpen = ref(false);
const remodelFallback = ref(false);
const dragOver = ref(false);
let dragEnterDepth = 0;

const setting = computed(() => settingStore.setting);
const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);
const isNoShip = computed(() => props.ship.data.id === 0);
const noItem = computed(() => props.ship.items.concat(props.ship.exItem).every((v) => !v.data.id));
const rateDownValue = computed(() => Math.floor(props.ship.rateDown * 100));
const canConvert = computed(() => canConvertShip(props.ship, masterStore.ships));
const useRemodel = computed(() => setting.value.shipBannerStyle === 'remodel' && !remodelFallback.value);

watch(() => [props.ship.data.id, setting.value.shipBannerStyle], () => {
  remodelFallback.value = false;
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

const airPowerDetail = computed(() => {
  const arr = props.ship.items.map((v) => (v.fullAirPower && !v.data.isRecon ? v.fullAirPower : 0));
  return arr.some((v) => v > 0) ? `( ${arr.join(' | ')} )` : '';
});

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

function resetItems(): void {
  emit('update:ship', new Ship({ ship: props.ship, items: [], exItem: new Item() }));
}

function handleConvert(): void {
  const next = convertShipVersion(props.ship, masterStore.ships);
  if (next) emit('update:ship', next);
}

function onCardDragStart(e: DragEvent): void {
  const started = shipDrag.startShipDrag(props.fleetIndex, props.shipIndex, props.ship);
  if (!started) {
    e.preventDefault();
    return;
  }
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', `ship-${props.fleetIndex}-${props.shipIndex}`);
  }
}

watch(
  () => shipDrag.isAnyShipDragging.value,
  (dragging) => {
    if (!dragging) {
      dragEnterDepth = 0;
      dragOver.value = false;
    }
  },
);

function onCardDragEnter(e: DragEvent): void {
  if (!shipDrag.isAnyShipDragging.value) return;
  dragEnterDepth += 1;
  if (shipDrag.evaluateShipDrop(props.fleetIndex, props.shipIndex) === 'allowed') {
    e.preventDefault();
    dragOver.value = true;
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
  }
}

function onCardDragOver(e: DragEvent): void {
  if (itemDrag.isAnyDragging.value) {
    e.stopPropagation();
    return;
  }
  if (!shipDrag.isAnyShipDragging.value) return;
  if (shipDrag.evaluateShipDrop(props.fleetIndex, props.shipIndex) === 'allowed') {
    e.preventDefault();
    dragOver.value = true;
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
  }
}

function onCardDragLeave(): void {
  if (!shipDrag.isAnyShipDragging.value) return;
  dragEnterDepth = Math.max(0, dragEnterDepth - 1);
  if (dragEnterDepth === 0) dragOver.value = false;
}

function onCardDrop(e: DragEvent): void {
  if (itemDrag.isAnyDragging.value) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  if (!shipDrag.isAnyShipDragging.value) return;
  dragEnterDepth = 0;
  dragOver.value = false;
  if (shipDrag.evaluateShipDrop(props.fleetIndex, props.shipIndex) !== 'allowed') return;
  e.preventDefault();
  e.stopPropagation();
  shipDrag.consumeShipDrop(props.fleetIndex, props.shipIndex, (ff, fs, tf, ts) => {
    emit('swap-ship', ff, fs, tf, ts);
  });
}

function onCardDragEnd(): void {
  dragEnterDepth = 0;
  dragOver.value = false;
  shipDrag.finishShipDrag();
}
</script>

<template>
  <article
    class="relative flex flex-col overflow-hidden rounded-md border bg-elevated/55 transition-all"
    :class="[
      !props.ship.isActive && !props.ship.isTray ? 'opacity-50' : '',
      dragOver ? 'border-accent' : 'border-border-subtle hover:border-border-strong',
      shipDrag.isAnyShipDragging.value ? '[&>*]:pointer-events-none' : '',
    ]"
    :draggable="!props.ship.isEmpty || props.ship.isTray"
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
      class="relative flex h-full min-h-[82px] cursor-pointer items-center justify-center gap-1 text-xs text-text-secondary transition-colors hover:bg-accent-soft/25 hover:text-text-primary"
      @click="emit('select-ship', $event)"
    >
      <IconPlus class="h-4 w-4" />
      <span>{{ shipName }}</span>
      <div class="kc-capture-hide absolute right-1 top-1 flex items-center gap-0.5">
        <UiTooltip :text="t('Fleet.装備置き場生成')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-6 w-6 text-sky-500" @click.stop="emit('create-tray')">
            <IconTrayPlus class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Fleet.艦娘クリップボード')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-6 w-6 text-amber-500" @click.stop="emit('open-clipboard')">
            <IconClipboardArrowDown class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </div>

    <!-- Tray slot -->
    <template v-else-if="props.ship.isTray">
      <div class="flex items-center gap-2 border-b border-border-subtle bg-surface px-2 py-1.5">
        <img :src="assetUrl('img/util/mushi.png')" alt="" class="h-5 w-5 shrink-0 object-contain" />
        <span class="min-w-0 flex-1 truncate text-[11px] text-text-secondary">{{ t('Fleet.装備を自由に置くスペースです。') }}</span>
        <UiButton variant="ghost" size="icon" class="kc-capture-hide h-6 w-6" @click.stop="emit('remove-ship')">
          <IconClose class="h-3.5 w-3.5" />
        </UiButton>
      </div>
      <div class="grid grid-cols-2 gap-0.5 p-1">
        <ItemSlotRow
          v-for="(item, slotIdx) in props.ship.items"
          :key="slotIdx"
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
    </template>

    <!-- Active ship -->
    <template v-else>
      <div class="relative flex items-center border-b border-border-subtle bg-surface">
        <!-- Remodel style header -->
        <div
          v-if="useRemodel"
          class="relative flex h-[50px] min-w-0 flex-1 items-center overflow-hidden"
          :style="{
            background: 'linear-gradient(115deg, color-mix(in oklch, var(--accent) 10%, var(--bg-surface)) 0%, var(--bg-surface) 58%)',
          }"
        >
          <img
            :src="assetUrl(`img/ship/remodel/${props.ship.data.id}.png`)"
            :alt="shipName"
            class="pointer-events-none absolute inset-y-0 left-0 z-0 h-full w-auto max-w-none select-none object-contain object-left"
            @error="remodelFallback = true"
          />
          <div
            class="pointer-events-none absolute inset-0 z-[1]"
            :style="{
              background: 'linear-gradient(to right, transparent 0%, transparent 72px, color-mix(in oklch, var(--bg-surface) 88%, transparent) 108px, var(--bg-surface) 148px)',
            }"
          ></div>
          <UiTooltip
            :disabled="setting.disabledShipTooltip || statusMenuOpen || shipDrag.isAnyShipDragging.value"
            :delay-duration="setting.popUpCount"
            side="bottom"
            align="start"
            follow-cursor
            class="max-w-[calc(100vw-16px)] p-2.5"
          >
            <button
              type="button"
              class="relative z-10 h-full w-[104px] shrink-0 cursor-pointer"
              :aria-label="shipName"
              @click.stop="emit('select-ship', $event)"
            >
              <img
                v-if="props.ship.area > 0 && props.ship.area <= masterStore.areaCount"
                :src="assetUrl(`img/tags/area${props.ship.area}.webp`)"
                alt=""
                class="pointer-events-none absolute -top-0.5 left-4 h-9 w-6 object-contain"
              />
              <img
                v-if="props.ship.spEffectItemId"
                :src="assetUrl(`img/util/${props.ship.spEffectItemId === 1 ? 'miiro' : 'tasuki'}.png`)"
                alt=""
                class="pointer-events-none absolute bottom-0 right-2 h-7 w-3 object-contain"
              />
            </button>
            <template #content>
              <ShipTooltip :ship="props.ship" :fleet-ros-corr="props.fleetRosCorr" :is-flagship="props.shipIndex === 0" />
            </template>
          </UiTooltip>
          <div class="relative z-20 flex min-w-0 flex-1 flex-col gap-0.5 pr-7">
            <ShipStatusEditor v-model:open="statusMenuOpen" :ship="props.ship" @update:ship="(next) => emit('update:ship', next)" />
            <button
              type="button"
              class="cursor-pointer truncate rounded px-0.5 text-left text-xs font-semibold hover:bg-subtle"
              :class="props.ship.noStock ? 'text-status-danger' : 'text-text-primary'"
              @click.stop="emit('select-ship', $event)"
            >
              {{ shipName }}
            </button>
          </div>
        </div>

        <!-- Legacy banner style header -->
        <div v-else class="flex min-w-0 flex-1 items-center gap-1.5 px-1.5 py-1 pr-7">
          <UiTooltip
            :disabled="setting.disabledShipTooltip || statusMenuOpen || shipDrag.isAnyShipDragging.value"
            :delay-duration="setting.popUpCount"
            side="bottom"
            align="start"
            follow-cursor
            class="max-w-[calc(100vw-16px)] p-2.5"
          >
            <button type="button" class="relative shrink-0 cursor-pointer" @click.stop="emit('select-ship', $event)">
              <img :src="assetUrl(`img/ship/banner/${props.ship.data.id}.png`)" :alt="shipName" class="h-[30px] w-[120px] rounded-xs object-contain" />
              <img v-if="props.ship.area > 0 && props.ship.area <= masterStore.areaCount" :src="assetUrl(`img/tags/area${props.ship.area}.webp`)" alt="" class="pointer-events-none absolute -top-1 left-5 h-9 w-6 object-contain" />
              <img v-if="props.ship.spEffectItemId" :src="assetUrl(`img/util/${props.ship.spEffectItemId === 1 ? 'miiro' : 'tasuki'}.png`)" alt="" class="pointer-events-none absolute bottom-0 right-1 h-[30px] w-3 object-contain" />
            </button>
            <template #content>
              <ShipTooltip :ship="props.ship" :fleet-ros-corr="props.fleetRosCorr" :is-flagship="props.shipIndex === 0" />
            </template>
          </UiTooltip>
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <ShipStatusEditor v-model:open="statusMenuOpen" :ship="props.ship" @update:ship="(next) => emit('update:ship', next)" />
            <button
              type="button"
              class="cursor-pointer truncate rounded px-0.5 text-left text-xs font-semibold hover:bg-subtle"
              :class="props.ship.noStock ? 'text-status-danger' : 'text-text-primary'"
              @click.stop="emit('select-ship', $event)"
            >
              {{ shipName }}
            </button>
          </div>
        </div>

        <UiButton variant="ghost" size="icon" class="kc-capture-hide absolute right-0.5 top-0.5 z-20 h-6 w-6 opacity-60 hover:opacity-100" @click.stop="emit('remove-ship')">
          <IconClose class="h-3.5 w-3.5" />
        </UiButton>
      </div>

      <!-- Status row 1 -->
      <div class="flex flex-wrap items-center gap-x-2 px-1.5 pt-1 text-[10px] text-text-secondary tabular-nums">
        <span><span class="text-text-muted">{{ t('Fleet.撃墜') }}</span> {{ rateDownValue }}%,{{ props.ship.fixDown }}{{ isNotJapanese ? '' : '機' }}</span>
        <span v-if="props.ship.hunshinRate"><span class="text-text-muted">{{ t('Fleet.噴進') }}</span> {{ props.ship.hunshinRate.toFixed(1) }}%</span>
        <span><span class="text-text-muted">{{ t('Common.射程') }}</span> {{ rangeText }}</span>
        <UiTooltip v-if="props.ship.data.maxAsw || props.ship.enabledTSBK" side="bottom" class="max-w-xs p-2">
          <span class="cursor-help">
            <span class="text-text-muted">{{ t('Fleet.先制対潜') }}</span>
            <span class="ml-0.5 font-medium" :class="props.ship.enabledTSBK ? 'text-status-info' : 'text-status-danger'">
              {{ props.ship.enabledTSBK ? (isNotJapanese ? '✓' : t('Fleet.可')) : '×' }}
            </span>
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

      <!-- Status row 2 & action buttons -->
      <div class="flex min-h-[26px] flex-wrap items-center justify-between gap-1 px-1 pb-0.5">
        <UiButton v-if="!isNoShip && noItem" variant="ghost" size="sm" class="kc-capture-hide h-5 px-1.5 text-[10px] text-accent" @click.stop="emit('open-batch-item')">
          {{ t('ItemList.一括配備') }}
        </UiButton>
        <div v-else-if="props.ship.fullAirPower" class="px-0.5 text-[10px] tabular-nums">
          <span class="text-text-muted">{{ t('Common.制空') }}</span>
          <strong class="ml-0.5 text-text-primary">{{ props.ship.fullAirPower }}</strong>
          <span v-if="airPowerDetail" class="ml-1 text-text-muted">{{ airPowerDetail }}</span>
        </div>
        <UiTooltip
          v-else
          :disabled="setting.disabledShipTooltip || statusMenuOpen || shipDrag.isAnyShipDragging.value"
          :delay-duration="setting.popUpCount"
          side="bottom"
          align="start"
          follow-cursor
          class="max-w-[calc(100vw-16px)] p-2.5"
        >
          <div class="flex items-center gap-1.5 px-0.5 text-[10px] tabular-nums">
            <span><span class="text-text-muted">{{ t('Common.火力') }}</span> {{ props.ship.displayStatus.firePower }}</span>
            <span v-if="props.ship.data.torpedo"><span class="text-text-muted">{{ t('Common.雷装') }}</span> {{ props.ship.displayStatus.torpedo }}</span>
            <span v-else><span class="text-text-muted">{{ t('Common.装甲') }}</span> {{ props.ship.displayStatus.armor }}</span>
            <span v-if="props.ship.data.maxAsw"><span class="text-text-muted">{{ t('Common.対潜') }}</span> {{ props.ship.displayStatus.asw }}</span>
            <span v-else><span class="text-text-muted">{{ t('Common.回避') }}</span> {{ props.ship.displayStatus.avoid }}</span>
          </div>
          <template #content>
            <ShipTooltip :ship="props.ship" :fleet-ros-corr="props.fleetRosCorr" :is-flagship="props.shipIndex === 0" />
          </template>
        </UiTooltip>

        <div class="kc-capture-hide ml-auto flex items-center gap-0">
          <UiTooltip v-if="canConvert" :text="t('Fleet.コンバート改造')" side="top">
            <UiButton variant="ghost" size="icon" class="h-5 w-5 text-sky-500" @click.stop="handleConvert"><IconSync class="h-3.5 w-3.5" /></UiButton>
          </UiTooltip>
          <UiTooltip v-if="!isNoShip" :text="t('Fleet.自動搭載')" side="top">
            <UiButton variant="ghost" size="icon" class="h-5 w-5 text-sky-500" @click.stop="emit('open-auto-equip')"><IconRobot class="h-3.5 w-3.5" /></UiButton>
          </UiTooltip>
          <UiTooltip :text="t('Fleet.艦娘クリップボード')" side="top">
            <UiButton variant="ghost" size="icon" class="h-5 w-5 text-amber-500" @click.stop="emit('open-clipboard')"><IconClipboardArrowUp class="h-3.5 w-3.5" /></UiButton>
          </UiTooltip>
          <UiTooltip :text="t('Fleet.装備プリセット展開')" side="top">
            <UiButton variant="ghost" size="icon" class="h-5 w-5 text-orange-500" @click.stop="emit('open-preset')"><IconBriefcaseVariant class="h-3.5 w-3.5" /></UiButton>
          </UiTooltip>
          <UiTooltip v-if="!props.hideActiveButton" :text="props.ship.isActive ? t('Fleet.計算対象から省く') : t('UI.計算対象に戻す')" side="top">
            <UiButton variant="ghost" size="icon" class="h-5 w-5" @click.stop="toggleActive">
              <IconEye v-if="props.ship.isActive" class="h-3.5 w-3.5" />
              <IconEyeOff v-else class="h-3.5 w-3.5" />
            </UiButton>
          </UiTooltip>
          <UiTooltip :text="t('Fleet.装備一括解除')" side="top">
            <UiButton variant="ghost" size="icon" class="h-5 w-5" @click.stop="resetItems"><IconClose class="h-3.5 w-3.5" /></UiButton>
          </UiTooltip>
        </div>
      </div>

      <!-- Equipment slots -->
      <div class="flex flex-col px-1 pb-0.5">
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
    </template>
    <div
      v-if="dragOver"
      class="pointer-events-none absolute inset-0 z-30 rounded-[5px] bg-accent-soft/15 ring-1 ring-inset ring-accent"
      aria-hidden="true"
    ></div>
  </article>
</template>
