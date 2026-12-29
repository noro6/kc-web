<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCancel from '~icons/mdi/cancel';
import IconClose from '~icons/mdi/close';
import IconSwapHorizontal from '~icons/mdi/swap-horizontal';
import Const from '@/classes/const';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type Item from '@/classes/item/item';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import ShipTooltip from '@/components/fleet/ShipTooltip.vue';
import { UiBadge, UiTooltip } from '@/components/ui';

export interface SelectorSlotItem {
  index: number;
  rawSlotIndex: number;
  item: Item;
  slotCount: number;
  enabled: boolean;
  statLabel?: string;
  statValue?: number;
  statBonus?: number;
  powerPreview?: string;
  isManual?: boolean;
  isExpandSlot?: boolean;
}

interface Props {
  ships: Ship[];
  selectedShipIndex: number;
  slots: SelectorSlotItem[];
  selectedSlotIndex: number;
  flagshipIndex?: number;
  editable?: boolean;
  shipDirtyFlags?: boolean[];
  exItem?: Item | null;
  exItemReleased?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  flagshipIndex: -1,
  editable: false,
  shipDirtyFlags: () => [],
  exItem: null,
  exItemReleased: true,
});

const emit = defineEmits<{
  'select-ship': [index: number];
  'select-slot': [index: number];
  'edit-slot': [rawSlotIndex: number];
  'remove-slot': [rawSlotIndex: number];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getShipName(master: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(master).map((v) => (v ? t(v) : '')).join('');
  }
  return master.name || '';
}

function getItemName(item: Item): string {
  if (item.data.id === 0) return t('Result.空きスロット');
  return needTrans.value ? t(item.data.name) : item.data.name;
}

function getShipButtonClasses(index: number): string {
  const isSelected = index === props.selectedShipIndex;
  const isDirty = Boolean(props.shipDirtyFlags?.[index]);
  if (isSelected) {
    return isDirty
      ? 'border-status-warning bg-status-warning-soft/45'
      : 'border-accent bg-accent-soft/50';
  }
  if (isDirty) {
    return 'border-status-warning/60 bg-surface/60 hover:bg-status-warning-soft/25';
  }
  return 'border-border-subtle/60 bg-surface/60 hover:bg-accent-soft/25';
}

function getSlotRowClasses(slot: SelectorSlotItem): string {
  if (slot.index === props.selectedSlotIndex) {
    return slot.isManual
      ? 'border-status-warning bg-status-warning-soft/50'
      : 'border-accent bg-accent-soft/50';
  }
  return slot.enabled
    ? 'border-transparent hover:bg-accent-soft/25'
    : 'border-transparent opacity-65 hover:opacity-95 hover:bg-subtle/60';
}

function handleSlotClick(slot: SelectorSlotItem): void {
  if (slot.item.data.id === 0 && props.editable) {
    emit('edit-slot', slot.rawSlotIndex);
    return;
  }
  emit('select-slot', slot.index);
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- Ships -->
    <div class="grid grid-cols-2 gap-1">
      <UiTooltip
        v-for="(ship, i) in props.ships"
        :key="i"
        :disabled="settingStore.setting.disabledShipTooltip"
        :delay-duration="settingStore.setting.popUpCount"
        side="bottom"
        align="start"
      >
        <button
          type="button"
          class="flex min-w-0 cursor-pointer flex-col gap-0.5 rounded border p-1 text-left transition-colors"
          :class="getShipButtonClasses(i)"
          @click="emit('select-ship', i)"
        >
          <img
            :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)"
            :alt="getShipName(ship.data)"
            class="h-[26px] w-[104px] max-w-full object-contain"
          />
          <div class="flex w-full min-w-0 items-baseline justify-between gap-1 px-0.5">
            <span class="truncate text-[10px] font-medium text-text-primary">{{ getShipName(ship.data) }}</span>
            <span class="shrink-0 text-[9px] text-accent tabular-nums">Lv{{ ship.level }}</span>
          </div>
        </button>
        <template #content>
          <ShipTooltip :ship="ship" :is-flagship="i === props.flagshipIndex" />
        </template>
      </UiTooltip>
    </div>

    <!-- Slots -->
    <div class="flex flex-col gap-0.5 border-t border-border-subtle pt-1.5">
      <div
        v-for="slot in props.slots"
        :key="slot.rawSlotIndex"
        class="flex items-center gap-1 rounded border pr-1 transition-colors"
        :class="getSlotRowClasses(slot)"
      >
        <button
          type="button"
          class="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 px-1.5 py-1 text-left text-xs"
          @click="handleSlotClick(slot)"
        >
          <span class="w-5 shrink-0 text-right text-[11px] font-medium text-text-secondary tabular-nums">
            {{ slot.slotCount }}
          </span>
          <img
            v-if="slot.item.data.id > 0"
            :src="assetUrl(`img/type/icon${slot.item.data.iconTypeId}.png`)"
            alt=""
            class="h-5 w-5 shrink-0 object-contain"
          />
          <span
            v-else
            class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-dashed border-border-strong text-[10px] text-text-muted"
          >
            +
          </span>
          <div class="min-w-0 flex-1">
            <div
              class="truncate text-[11px]"
              :class="slot.item.data.id > 0 ? 'text-text-primary' : 'text-text-muted'"
            >
              {{ getItemName(slot.item) }}
            </div>
            <div v-if="slot.item.data.id > 0" class="flex items-center gap-1.5 text-[10px] tabular-nums">
              <span v-if="slot.statLabel !== undefined && slot.statValue !== undefined" class="text-text-muted">
                {{ slot.statLabel }}
                <strong class="font-semibold text-text-primary">{{ slot.statValue }}</strong>
                <span v-if="slot.statBonus" class="ml-0.5 text-accent">(+{{ slot.statBonus }})</span>
              </span>
            </div>
          </div>
          <span
            v-if="slot.powerPreview"
            class="shrink-0 rounded border border-border-subtle bg-elevated px-1.5 py-0.5 text-[10px] font-semibold text-text-primary tabular-nums"
          >
            {{ slot.powerPreview }}
          </span>
        </button>

        <div v-if="props.editable" class="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
            :aria-label="t('Result.装備を変更')"
            :title="t('Result.装備を変更')"
            @click="emit('edit-slot', slot.rawSlotIndex)"
          >
            <IconSwapHorizontal class="h-3.5 w-3.5" />
          </button>
          <button
            v-if="slot.item.data.id > 0"
            type="button"
            class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-status-danger-soft hover:text-status-danger"
            :aria-label="t('Result.装備を外す')"
            :title="t('Result.装備を外す')"
            @click="emit('remove-slot', slot.rawSlotIndex)"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <!-- Expand slot -->
      <div
        v-if="props.editable && props.exItem"
        class="mt-0.5 flex items-center gap-1 rounded border border-dashed border-border-subtle bg-surface/40 pr-1"
      >
        <button
          type="button"
          class="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 px-1.5 py-1 text-left text-xs hover:bg-accent-soft/20"
          @click="emit('edit-slot', Const.EXPAND_SLOT_INDEX)"
        >
          <UiBadge variant="neutral" size="xs" class="shrink-0 px-1 py-0 text-[9px]">
            {{ t('Fleet.補強増設') }}
          </UiBadge>
          <IconCancel
            v-if="props.exItem.data.id === 0 && !props.exItemReleased"
            class="h-4 w-4 shrink-0 text-text-muted"
          />
          <img
            v-else-if="props.exItem.data.id > 0"
            :src="assetUrl(`img/type/icon${props.exItem.data.iconTypeId}.png`)"
            alt=""
            class="h-4 w-4 shrink-0 object-contain"
          />
          <span
            class="min-w-0 flex-1 truncate text-[11px]"
            :class="props.exItem.data.id > 0 ? 'text-text-primary' : 'text-text-muted'"
          >
            {{ props.exItem.data.id === 0 && !props.exItemReleased ? t('Fleet.補強増設未開放') : getItemName(props.exItem) }}
          </span>
        </button>
        <div class="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
            :aria-label="t('Result.装備を変更')"
            :title="t('Result.装備を変更')"
            @click="emit('edit-slot', Const.EXPAND_SLOT_INDEX)"
          >
            <IconSwapHorizontal class="h-3.5 w-3.5" />
          </button>
          <button
            v-if="props.exItem.data.id > 0"
            type="button"
            class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-status-danger-soft hover:text-status-danger"
            :aria-label="t('Result.装備を外す')"
            :title="t('Result.装備を外す')"
            @click="emit('remove-slot', Const.EXPAND_SLOT_INDEX)"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
