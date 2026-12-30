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
import type ItemPreset from '@/classes/item/itemPreset';
import { useFleetClipboardStore } from '@/stores/fleetClipboard';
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
  hideInfoBar?: boolean;
  hideResultBar?: boolean;
  sectionLabel?: string;
  sectionTone?: 'main' | 'escort';
  showUnitAirPower?: boolean;
  capturing?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isUnion: false,
  unionFleet: undefined,
  admiralLv: 120,
  hideInfoBar: false,
  hideResultBar: false,
  sectionLabel: '',
  sectionTone: 'main',
  showUnitAirPower: false,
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
  'open-ship-clipboard': [shipIndex: number];
  'restore-ship-clipboard': [shipIndex: number, ship: Ship];
  'open-preset': [shipIndex: number];
  'drop-preset': [shipIndex: number, preset: ItemPreset];
  'create-tray': [shipIndex: number];
  'swap-ship': [fromFleetIndex: number, fromShipIndex: number, toFleetIndex: number, toShipIndex: number];
}>();

const { t } = useI18n();
const fleetClipboardStore = useFleetClipboardStore();
const masterStore = useMasterStore();
const stockStore = useStockStore();
const settingStore = useSettingStore();

const isShipView2Line = computed(() => settingStore.setting.isShipView2Line);
const shipAddEnabled = computed(() => props.fleet.ships.length < 11);
const shipRemoveEnabled = computed(() => props.fleet.ships.length > 1);
const isShipAllEmpty = computed(() => props.fleet.ships.every((v) => v.isEmpty || v.isTray));
const tempFleetCount = computed(() => fleetClipboardStore.count);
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
    ? 'grid grid-cols-1 gap-1.5 @[640px]/fleet-grid:grid-cols-2'
    : 'grid grid-cols-1 gap-1.5 @[640px]/fleet-grid:grid-cols-2 @[1050px]/fleet-grid:grid-cols-3';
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
</script>

<template>
  <div class="@container/fleet-grid flex flex-col gap-1.5">
    <!-- 5th+ fleet notice -->
    <div v-if="props.index >= 4 && !props.capturing" class="flex flex-wrap items-center gap-2 rounded-md border border-status-warning/60 bg-status-warning-soft px-2.5 py-1.5 text-[11px] text-status-warning">
      <span class="flex-1">{{ t('Fleet.第x艦隊以降のデータは本サイト内でのみ有効で、外部サイトへの出力の対象になりません。', { number: props.index + 1 }) }}</span>
      <UiButton variant="secondary" size="sm" @click="emit('remove-fleet')">{{ t('Fleet.艦隊削除') }}</UiButton>
    </div>

    <!-- KPI summary strip -->
    <FleetInfoBar
      v-if="!props.hideInfoBar && !isShipAllEmpty"
      :fleet="props.fleet"
      :index="props.index"
      :is-union="props.isUnion"
      :union-fleet="props.unionFleet"
      :admiral-lv="props.admiralLv"
      :capturing="props.capturing"
      @open-detail="(f) => emit('open-detail', f)"
    />

    <!-- Action sub-bar -->
    <div
      v-if="!props.capturing || props.sectionLabel"
      class="flex flex-wrap items-center gap-1.5 rounded-md border border-border-subtle/80 bg-subtle/25 px-2 py-1"
      :class="props.capturing ? 'border-transparent bg-transparent px-0.5 py-0' : ''"
    >
      <!-- Section label (used in 12-ship combined view) -->
      <div v-if="props.sectionLabel" class="flex items-center gap-1.5">
        <span
          class="h-1.5 w-1.5 shrink-0 rounded-full"
          :class="props.sectionTone === 'escort' ? 'bg-status-success' : 'bg-accent'"
        ></span>
        <span
          class="text-xs font-bold"
          :class="props.sectionTone === 'escort' ? 'text-status-success' : 'text-accent'"
        >
          {{ props.sectionLabel }}
        </span>
        <span v-if="props.showUnitAirPower" class="ml-0.5 text-[11px] text-text-muted tabular-nums">
          {{ t('Common.制空') }}
          <strong class="font-semibold text-text-primary">{{ props.fleet.fullAirPower }}</strong>
        </span>
      </div>
      <div v-if="props.sectionLabel && !props.capturing" class="kc-capture-hide hidden h-3.5 w-px bg-border-subtle sm:block"></div>

      <!-- Primary edit actions -->
      <div v-if="!props.capturing" class="kc-capture-hide flex flex-wrap items-center gap-1">
        <UiButton
          :variant="isShipAllEmpty ? 'primary' : 'secondary'"
          size="xs"
          :class="isShipAllEmpty
            ? 'h-6 gap-1 px-2 text-[11px]'
            : 'h-6 gap-1 border-accent/40 bg-accent-soft/25 px-2 text-[11px] text-accent hover:border-accent/65 hover:bg-accent-soft/50'"
          @click="emit('open-batch-ship')"
        >
          <IconPlus class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.一括編成') }}</span>
        </UiButton>

        <UiTooltip :text="t('Fleet.艦隊クリップボード')" side="bottom">
          <UiButton variant="secondary" size="xs" class="h-6 gap-1 px-2 text-[11px]" @click="emit('open-temp-fleet')">
            <IconClipboardEdit class="h-3.5 w-3.5 text-text-secondary" />
            <span class="hidden sm:inline">{{ t('Fleet.クリップボード') }}</span>
            <span
              v-if="tempFleetCount > 0"
              class="rounded-full bg-accent-soft px-1.5 text-[10px] font-semibold leading-tight text-accent tabular-nums"
            >
              {{ tempFleetCount }}
            </span>
          </UiButton>
        </UiTooltip>

        <UiTooltip :text="t('Database.お札一括更新')" side="bottom">
          <UiButton variant="secondary" size="xs" class="h-6 gap-1 px-2 text-[11px]" :disabled="!areaTagEnabled" @click="emit('open-area-tag')">
            <IconCards class="h-3.5 w-3.5 text-text-secondary" />
            <span class="hidden sm:inline">{{ t('Database.お札') }}</span>
          </UiButton>
        </UiTooltip>
      </div>

      <!-- Right controls: ship count stepper & reset -->
      <div v-if="!props.capturing" class="kc-capture-hide ml-auto flex items-center gap-1.5">
        <div class="inline-flex h-6 items-center overflow-hidden rounded-md border border-border-subtle bg-surface">
          <UiTooltip :text="t('Fleet.艦娘入力欄を減らす')" side="bottom">
            <button
              type="button"
              class="inline-flex h-full w-6 cursor-pointer items-center justify-center text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
              :disabled="!shipRemoveEnabled"
              @click="removeLastShip"
            >
              <IconMinus class="h-3.5 w-3.5" />
            </button>
          </UiTooltip>
          <span class="border-x border-border-subtle px-2 text-[11px] font-medium text-text-secondary tabular-nums select-none">
            {{ t('UI.x隻', { count: props.fleet.ships.length }) }}
          </span>
          <UiTooltip :text="t('Fleet.艦娘入力欄を増やす')" side="bottom">
            <button
              type="button"
              class="inline-flex h-full w-6 cursor-pointer items-center justify-center text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
              :disabled="!shipAddEnabled"
              @click="addEmptyShip"
            >
              <IconPlus class="h-3.5 w-3.5" />
            </button>
          </UiTooltip>
        </div>

        <UiTooltip :text="t('Fleet.艦隊リセット')" side="bottom">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-6 w-6 text-text-muted hover:bg-status-danger-soft hover:text-status-danger"
            @click="resetFleet"
          >
            <IconTrashCanOutline class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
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
        @open-clipboard="emit('open-ship-clipboard', shipIdx)"
        @restore-clipboard="(s) => emit('restore-ship-clipboard', shipIdx, s)"
        @open-preset="emit('open-preset', shipIdx)"
        @drop-preset="(preset) => emit('drop-preset', shipIdx, preset)"
        @create-tray="emit('create-tray', shipIdx)"
        @swap-ship="(ff, fs, tf, ts) => emit('swap-ship', ff, fs, tf, ts)"
      />
    </div>

    <!-- Air status bar -->
    <AirStatusResultBar v-if="!props.hideResultBar" :result="actualFleet.mainResult" class="mt-0.5" />
  </div>
</template>
