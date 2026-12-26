<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCards from '~icons/mdi/cards';
import IconClipboardEdit from '~icons/mdi/clipboard-edit';
import IconMinus from '~icons/mdi/minus';
import IconPlus from '~icons/mdi/plus';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import Fleet from '@/classes/fleet/fleet';
import { hasMatchedShipStock } from '@/classes/fleet/areaTagUpdater';
import Ship from '@/classes/fleet/ship';
import type Item from '@/classes/item/item';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import AirStatusResultBar from '@/components/airbase/AirStatusResultBar.vue';
import { UiButton, UiTooltip } from '@/components/ui';
import FleetInfoBar from './FleetInfoBar.vue';
import ShipCard from './ShipCard.vue';

interface Props {
  fleet: Fleet;
  index: number;
  isUnion?: boolean;
  unionFleet?: Fleet;
  admiralLv?: number;
  hideResultBar?: boolean;
  capturing?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isUnion: false,
  unionFleet: undefined,
  admiralLv: 120,
  hideResultBar: false,
  capturing: false,
});

const emit = defineEmits<{
  'update:fleet': [fleet: Fleet];
  'remove-fleet': [];
  'select-ship': [shipIndex: number, event: MouseEvent];
  'open-batch-ship': [];
  'open-temp-fleet': [];
  'open-area-tag': [];
  'open-detail': [fleet: Fleet];
  'select-slot': [shipIndex: number, slotIndex: number];
  'remove-slot': [shipIndex: number, slotIndex: number];
  'update-slot': [shipIndex: number, slotIndex: number, item: Item];
  'open-batch-item': [shipIndex: number];
  'open-auto-equip': [shipIndex: number];
  'open-temp-ship': [shipIndex: number];
  'open-preset': [shipIndex: number];
  'create-tray': [shipIndex: number];
  'swap-ship': [fromFleetIndex: number, fromShipIndex: number, toFleetIndex: number, toShipIndex: number];
}>();

const { t } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();
const settingStore = useSettingStore();

const isShipView2Line = computed(() => settingStore.setting.isShipView2Line);
const shipAddEnabled = computed(() => props.fleet.ships.length < 11);
const shipRemoveEnabled = computed(() => props.fleet.ships.length > 1);
const isShipAllEmpty = computed(() => props.fleet.ships.every((v) => v.isEmpty));
const areaTagEnabled = computed(() => (
  !stockStore.existsTempStock && hasMatchedShipStock(props.fleet, stockStore.shipStock, masterStore.ships)
));

const actualFleet = computed(() => (
  props.isUnion && props.index <= 1 && props.unionFleet ? props.unionFleet : props.fleet
));

const gridClass = computed(() => {
  if (props.capturing) {
    return isShipView2Line.value ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-3 gap-1.5';
  }
  return isShipView2Line.value
    ? 'grid grid-cols-1 gap-1.5 sm:grid-cols-2'
    : 'grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3';
});

function updateShip(shipIndex: number, nextShip: Ship): void {
  const ships = props.fleet.ships.slice();
  ships[shipIndex] = nextShip;
  emit('update:fleet', new Fleet({ fleet: props.fleet, ships }));
}

function removeShip(shipIndex: number): void {
  let ships = props.fleet.ships.slice();
  if (ships.length > 1 && ships[shipIndex]?.isTray) {
    ships = ships.filter((_, i) => i !== shipIndex);
  } else if (ships[shipIndex]) {
    ships[shipIndex] = new Ship();
  }
  emit('update:fleet', new Fleet({ fleet: props.fleet, ships }));
}

function removeLastShip(): void {
  if (props.fleet.ships.length > 1) {
    emit('update:fleet', new Fleet({ fleet: props.fleet, ships: props.fleet.ships.slice(0, -1) }));
  }
}

function addEmptyShip(): void {
  emit('update:fleet', new Fleet({ fleet: props.fleet, ships: [...props.fleet.ships, new Ship()] }));
}

function resetFleet(): void {
  emit('update:fleet', new Fleet({ fleet: props.fleet, ships: Array.from({ length: 6 }, () => new Ship()) }));
}

function setViewLine(is2Line: boolean): void {
  void settingStore.patchSetting({ isShipView2Line: is2Line });
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <!-- 5th+ fleet notice -->
    <div v-if="props.index >= 4 && !props.capturing" class="flex flex-wrap items-center gap-2 rounded-md border border-status-warning/60 bg-status-warning-soft px-2.5 py-1.5 text-[11px] text-status-warning">
      <span class="flex-1">{{ t('Fleet.第x艦隊以降のデータは本サイト内でのみ有効で、外部サイトへの出力の対象になりません。', { number: props.index + 1 }) }}</span>
      <UiButton variant="secondary" size="sm" @click="emit('remove-fleet')">{{ t('Fleet.艦隊削除') }}</UiButton>
    </div>

    <!-- Header bar & operations -->
    <div class="flex flex-wrap items-center gap-2">
      <UiButton
        v-if="isShipAllEmpty && !props.capturing"
        variant="primary"
        size="sm"
        class="hidden sm:inline-flex"
        @click="emit('open-batch-ship')"
      >
        {{ t('Fleet.一括編成') }}
      </UiButton>
      <FleetInfoBar
        v-if="!isShipAllEmpty"
        :fleet="props.fleet"
        :index="props.index"
        :is-union="props.isUnion"
        :union-fleet="props.unionFleet"
        :admiral-lv="props.admiralLv"
        :capturing="props.capturing"
        @open-detail="(f) => emit('open-detail', f)"
      />

      <div v-if="!props.capturing" class="ml-auto flex flex-wrap items-center gap-1">
        <UiTooltip :text="t('Fleet.艦娘入力欄を減らす')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-7 w-7" :disabled="!shipRemoveEnabled" @click="removeLastShip">
            <IconMinus class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Fleet.艦娘入力欄を増やす')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-7 w-7" :disabled="!shipAddEnabled" @click="addEmptyShip">
            <IconPlus class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Fleet.艦隊リセット')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-7 w-7" @click="resetFleet">
            <IconTrashCanOutline class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Fleet.艦隊クリップボード')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-7 w-7 text-amber-500" @click="emit('open-temp-fleet')">
            <IconClipboardEdit class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Database.お札一括更新')" side="bottom">
          <UiButton variant="ghost" size="icon" class="h-7 w-7 text-lime-500" :disabled="!areaTagEnabled" @click="emit('open-area-tag')">
            <IconCards class="h-4 w-4" />
          </UiButton>
        </UiTooltip>

        <div class="hidden items-center rounded border border-border-subtle bg-subtle p-0.5 xl:inline-flex">
          <button
            type="button"
            class="h-5 cursor-pointer rounded px-1.5 text-[10px] font-medium transition-colors"
            :class="isShipView2Line ? 'bg-surface text-text-primary shadow-xs' : 'text-text-muted hover:text-text-primary'"
            @click="setViewLine(true)"
          >
            {{ t('Fleet.x列', { number: 2 }) }}
          </button>
          <button
            type="button"
            class="h-5 cursor-pointer rounded px-1.5 text-[10px] font-medium transition-colors"
            :class="!isShipView2Line ? 'bg-surface text-text-primary shadow-xs' : 'text-text-muted hover:text-text-primary'"
            @click="setViewLine(false)"
          >
            {{ t('Fleet.x列', { number: 3 }) }}
          </button>
        </div>

        <UiButton variant="primary" size="sm" class="h-7 px-2.5 text-[11px]" @click="emit('open-batch-ship')">
          {{ t('Fleet.一括編成') }}
        </UiButton>
      </div>
    </div>

    <!-- Ships grid -->
    <div :class="gridClass">
      <ShipCard
        v-for="(ship, shipIdx) in props.fleet.ships"
        :key="shipIdx"
        :ship="ship"
        :fleet-index="props.index"
        :ship-index="shipIdx"
        :fleet-ros-corr="props.fleet.fleetRosCorr"
        :is-line2="isShipView2Line"
        @update:ship="(next) => updateShip(shipIdx, next)"
        @select-ship="(e) => emit('select-ship', shipIdx, e)"
        @remove-ship="removeShip(shipIdx)"
        @select-slot="(slotIdx) => emit('select-slot', shipIdx, slotIdx)"
        @remove-slot="(slotIdx) => emit('remove-slot', shipIdx, slotIdx)"
        @update-slot="(slotIdx, it) => emit('update-slot', shipIdx, slotIdx, it)"
        @open-batch-item="emit('open-batch-item', shipIdx)"
        @open-auto-equip="emit('open-auto-equip', shipIdx)"
        @open-clipboard="emit('open-temp-ship', shipIdx)"
        @open-preset="emit('open-preset', shipIdx)"
        @create-tray="emit('create-tray', shipIdx)"
        @swap-ship="(ff, fs, tf, ts) => emit('swap-ship', ff, fs, tf, ts)"
      />
    </div>

    <!-- Air status bar -->
    <AirStatusResultBar v-if="!props.hideResultBar" :result="actualFleet.mainResult" class="mt-1" />
  </div>
</template>
