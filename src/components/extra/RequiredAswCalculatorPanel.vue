<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Const from '@/classes/const';
import Fleet from '@/classes/fleet/fleet';
import Ship from '@/classes/fleet/ship';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item from '@/classes/item/item';
import type ItemPreset from '@/classes/item/itemPreset';
import { expandItemPresetToShip } from '@/composables/fleetMutations';
import type { ViewShip } from '@/composables/shipPickerFilter';
import {
  buildLevelGrowthRows,
  calculateAswTargetRows,
  evaluateOpeningAswGate,
  type AswTargetRow,
} from '@/lib/extraCalculatorLogic';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import ShipCard from '@/components/fleet/ShipCard.vue';
import ShipPickerDialog from '@/components/fleet/ShipPickerDialog.vue';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import { UiNumberInput } from '@/components/ui';
import StandaloneItemPresetDialog from './StandaloneItemPresetDialog.vue';

const DEFAULT_TARGETS = [100, 85, 70, 65, 60, 50, 0, 0, 0, 0];
const TARGET_COUNT = 10;

const { t } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const fleet = shallowRef<Fleet>(new Fleet());
const level = ref(1);
const improveAsw = ref(0);
const targetInputs = ref<number[]>(DEFAULT_TARGETS.slice());

const shipPickerOpen = ref(false);
const itemPickerOpen = ref(false);
const itemSlotIndex = ref(0);
const itemBatchMax = ref(0);
const presetDialogOpen = ref(false);

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let hasPendingPersist = false;
let initializedTargets = false;

function schedulePersistTargets(): void {
  hasPendingPersist = true;
  if (persistTimer !== null) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    if (!hasPendingPersist) return;
    hasPendingPersist = false;
    void settingStore.patchSetting({ requiredAswTargets: targetInputs.value.slice() });
  }, 300);
}

onBeforeUnmount(() => {
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (hasPendingPersist) {
    hasPendingPersist = false;
    void settingStore.patchSetting({ requiredAswTargets: targetInputs.value.slice() });
  }
});

watch(
  () => settingStore.settingLoadCompleted,
  (loaded) => {
    if (initializedTargets || (!loaded && settingStore.setting.requiredAswTargets.length === 0)) {
      return;
    }
    initializedTargets = true;
    const saved = settingStore.setting.requiredAswTargets;
    if (saved.length > 0) {
      const next = new Array<number>(TARGET_COUNT).fill(0);
      for (let i = 0; i < Math.min(TARGET_COUNT, saved.length); i += 1) {
        const val = Number(saved[i]);
        next[i] = Number.isFinite(val) ? Math.max(0, Math.min(200, Math.round(val))) : 0;
      }
      targetInputs.value = next;
    }
  },
  { immediate: true },
);

const ship = computed<Ship>(() => fleet.value.ships[0]);
const baseAsw = computed(() => ship.value.asw - improveAsw.value);
const minAsw = computed(() => ship.value.data.minAsw);
const maxAsw = computed(() => ship.value.data.maxAsw);

const results = computed<AswTargetRow[]>(() => (
  calculateAswTargetRows(ship.value, level.value, targetInputs.value)
));

const goalLevels = computed(() => (
  new Set(
    results.value
      .filter((r) => r.targetAsw > 0 && r.requiredLevel > 0 && r.requiredLevel <= Const.MAX_LEVEL)
      .map((r) => r.requiredLevel),
  )
));

const growthRows = computed(() => {
  if (!ship.value.data.id) return [];
  return buildLevelGrowthRows(ship.value.data, level.value, Const.MAX_LEVEL);
});

const oaswGate = computed(() => evaluateOpeningAswGate(ship.value));

const oaswScale = computed(() => {
  const gate = oaswGate.value;
  if (gate.mode === 'value' && gate.value) return gate.value / 0.9;
  return Math.max(ship.value.displayStatus.asw, 1);
});

const oaswMargin = computed(() => {
  if (!oaswGate.value.value) return 0;
  return ship.value.displayStatus.asw - oaswGate.value.value;
});

const oaswLead = computed(() => {
  const gate = oaswGate.value;
  if (!ship.value.data.id) return '';
  if (gate.mode === 'always') return t('Extra.無条件で先制対潜');
  if (gate.mode === 'gear') return gate.open ? t('Extra.装備で先制対潜可') : '';
  if (gate.mode === 'none' || !gate.value) return t('Extra.先制対潜の対象外');
  if (!gate.open) {
    return oaswMargin.value < 0 ? t('Extra.対潜不足', { asw: -oaswMargin.value }) : '';
  }
  if (oaswMargin.value > 0) return `${t('Extra.対潜余裕')} +${oaswMargin.value}`;
  if (oaswMargin.value < 0) return t('Extra.対潜不足', { asw: -oaswMargin.value });
  return t('Extra.達成');
});

const oaswGear = computed(() => {
  const gate = oaswGate.value;
  if ((gate.mode === 'gear' || gate.mode === 'value') && !gate.open) return t('Extra.装備条件が未達');
  return '';
});

const oaswMet = computed(() => {
  const gate = oaswGate.value;
  if (gate.mode === 'always') return true;
  if (gate.mode === 'gear') return gate.open;
  return gate.mode === 'value' && gate.open && oaswMargin.value >= 0;
});

function setSingleShip(nextShip: Ship): void {
  fleet.value = new Fleet({ ships: [nextShip] });
  if (nextShip.isEmpty) {
    level.value = 1;
    improveAsw.value = 0;
  } else {
    level.value = nextShip.level;
    improveAsw.value = nextShip.improveAsw;
  }
}

function handleLevelInput(rawLevel: number): void {
  if (ship.value.isEmpty) return;
  const clamped = Math.max(Math.min(Math.round(rawLevel), Const.MAX_LEVEL), 1);
  level.value = clamped;
  const asw = Ship.getStatusFromLevel(clamped, ship.value.data.maxAsw, ship.value.data.minAsw);
  fleet.value = new Fleet({
    ships: [new Ship({ ship: ship.value, level: clamped, asw: asw + improveAsw.value })],
  });
}

function handleImproveAswInput(rawImprove: number): void {
  if (ship.value.isEmpty) return;
  const clamped = Math.max(Math.min(Math.round(rawImprove), 9), 0);
  improveAsw.value = clamped;
  const asw = Ship.getStatusFromLevel(level.value, ship.value.data.maxAsw, ship.value.data.minAsw);
  fleet.value = new Fleet({
    ships: [new Ship({ ship: ship.value, level: level.value, asw: asw + clamped })],
  });
}

function handleUpdateTarget(index: number, raw: number): void {
  const clamped = Math.max(Math.min(Math.round(raw), 200), 0);
  const next = targetInputs.value.slice();
  next[index] = clamped;
  targetInputs.value = next;
  schedulePersistTargets();
}

function handleSelectShip(viewShip: ViewShip): void {
  const master = viewShip.ship;
  const oldShip = ship.value;
  const oldItems = oldShip.items.slice();
  const newItems: Item[] = [];
  const slots = viewShip.slots.length ? viewShip.slots : master.slots;

  for (let slotIndex = 0; slotIndex < master.slotCount; slotIndex += 1) {
    const slot = slots[slotIndex] > 0 ? slots[slotIndex] : 0;
    if (slotIndex < oldItems.length && ShipValidation.isValidItem(master, oldItems[slotIndex].data, slotIndex)) {
      newItems.push(new Item({ item: oldItems[slotIndex], slot }));
    } else {
      newItems.push(new Item({ slot }));
    }
  }

  const oldEx = oldShip.exItem.data;
  const exItem = oldEx.id && ShipValidation.isValidItem(master, oldEx, Const.EXPAND_SLOT_INDEX, oldShip.exItem.remodel)
    ? new Item({ master: oldEx, remodel: oldShip.exItem.remodel })
    : new Item();

  setSingleShip(new Ship({
    master,
    slots,
    items: newItems,
    exItem,
    isActive: oldShip.isActive,
    hp: viewShip.hp,
    level: viewShip.level,
    luck: viewShip.luck,
    asw: viewShip.asw + Ship.getStatusFromLevel(viewShip.level, master.maxAsw, master.minAsw),
    area: viewShip.area,
  }));
}

function handleUpdateShip(nextShip: Ship): void {
  setSingleShip(new Ship({ ship: nextShip }));
}

function handleRemoveShip(): void {
  setSingleShip(new Ship());
}

function handleOpenSlot(slotIndex: number): void {
  if (ship.value.isEmpty) return;
  itemSlotIndex.value = slotIndex;
  itemBatchMax.value = 0;
  itemPickerOpen.value = true;
}

function handleOpenBatchItem(): void {
  if (ship.value.isEmpty) return;
  itemSlotIndex.value = 0;
  itemBatchMax.value = ship.value.data.slotCount + 1;
  itemPickerOpen.value = true;
}

function handleEquipItem(item: Item): void {
  const initialLevels = settingStore.setting.planeInitialLevels;
  setSingleShip(ship.value.putItem(item, itemSlotIndex.value, initialLevels));
}

function handleBatchEquip(items: Item[]): void {
  const initialLevels = settingStore.setting.planeInitialLevels;
  let next = new Ship({ ship: ship.value });
  for (let slot = 0; slot < next.items.length; slot += 1) {
    const picked = items[slot];
    if (picked && picked.data.id && ShipValidation.isValidItem(next.data, picked.data, slot)) {
      next = next.putItem(picked, slot, initialLevels);
    } else {
      next = next.putItem(new Item(), slot, initialLevels);
    }
  }
  const ex = items[next.data.slotCount];
  if (ex && ex.data.id && ShipValidation.isValidItem(next.data, ex.data, Const.EXPAND_SLOT_INDEX, ex.remodel)) {
    next = next.putItem(ex, Const.EXPAND_SLOT_INDEX, initialLevels);
  } else {
    next = next.putItem(new Item(), Const.EXPAND_SLOT_INDEX, initialLevels);
  }
  setSingleShip(next);
}

function handleRemoveSlot(slotIndex: number): void {
  const initialLevels = settingStore.setting.planeInitialLevels;
  setSingleShip(ship.value.putItem(new Item(), slotIndex, initialLevels));
}

function handleUpdateSlot(slotIndex: number, item: Item): void {
  const initialLevels = settingStore.setting.planeInitialLevels;
  setSingleShip(ship.value.putItem(item, slotIndex, initialLevels));
}

function handleExpandPreset(preset: ItemPreset, forceStock: boolean): void {
  if (ship.value.isEmpty) return;
  const next = expandItemPresetToShip(
    ship.value,
    preset,
    masterStore.items,
    settingStore.setting.planeInitialLevels,
    forceStock,
  );
  setSingleShip(next);
}

function partWidth(value: number): string {
  const scale = oaswScale.value;
  if (scale <= 0 || value <= 0) return '0%';
  return `${Math.min(100, (value / scale) * 100)}%`;
}

function aswMeter(target: number): string {
  if (target <= 0) return '0%';
  return `${Math.min(100, Math.round((ship.value.displayStatus.asw / target) * 100))}%`;
}

function isMet(result: AswTargetRow): boolean {
  return result.targetAsw > 0 && !result.missingAsw && !!(minAsw.value || maxAsw.value);
}

function isOver(result: AswTargetRow): boolean {
  if (ship.value.isEmpty || result.targetAsw <= 0) return false;
  if (!(minAsw.value || maxAsw.value)) return true;
  return result.requiredLevel > Const.MAX_LEVEL;
}

function missingText(result: AswTargetRow): string {
  if (ship.value.isEmpty || result.targetAsw <= 0) return '-';
  if (!result.missingAsw) return t('Extra.達成');
  return String(result.missingAsw);
}

function levelText(result: AswTargetRow): string {
  if (ship.value.isEmpty || result.targetAsw <= 0) return '-';
  if (!(minAsw.value || maxAsw.value)) return t('Extra.到達不可');
  if (result.requiredLevel <= 0) return '1';
  return String(result.requiredLevel);
}

function expText(result: AswTargetRow): string {
  if (ship.value.isEmpty || result.targetAsw <= 0) return '-';
  if (!(minAsw.value || maxAsw.value) || result.requiredLevel > Const.MAX_LEVEL) return '-';
  return result.requiredExp ? result.requiredExp.toLocaleString() : '0';
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
      <!-- Left column: Ship card + ASW breakdown board -->
      <div class="flex min-w-0 flex-col gap-3 lg:col-span-5">
        <ShipCard
          :ship="ship"
          :fleet-index="0"
          :ship-index="0"
          :fleet-ros-corr="fleet.fleetRosCorr"
          hide-active-button
          standalone
          @update:ship="handleUpdateShip"
          @select-ship="shipPickerOpen = true"
          @remove-ship="handleRemoveShip"
          @select-slot="handleOpenSlot"
          @remove-slot="handleRemoveSlot"
          @update-slot="handleUpdateSlot"
          @open-batch-item="handleOpenBatchItem"
          @open-preset="presetDialogOpen = true"
        />

        <section class="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-3.5">
          <div class="flex items-baseline gap-3" :title="t('Extra.対潜内訳表示')">
            <span class="text-xs text-text-secondary">{{ t('Extra.表示対潜') }}</span>
            <span class="text-3xl leading-none font-semibold text-text-primary tabular-nums">
              {{ ship.displayStatus.asw }}
            </span>
          </div>

          <!-- Stacked scale bar with OASW line -->
          <div
            class="relative h-2 rounded-xs bg-border-subtle/70"
            :class="oaswGate.value
              ? (oaswGate.mode === 'value' && oaswGate.open && oaswMargin >= 0
                ? 'bg-gradient-to-r from-border-subtle/70 from-90% to-status-success/35 to-90%'
                : 'bg-gradient-to-r from-border-subtle/70 from-90% to-status-warning/35 to-90%')
              : ''"
          >
            <div class="flex h-full overflow-hidden rounded-xs">
              <i class="block h-full flex-none bg-blue-500" :style="{ width: partWidth(baseAsw) }"></i>
              <i class="block h-full flex-none bg-cyan-300" :style="{ width: partWidth(improveAsw) }"></i>
              <i class="block h-full flex-none bg-teal-500" :style="{ width: partWidth(ship.itemAsw) }"></i>
              <i class="block h-full flex-none bg-violet-400" :style="{ width: partWidth(ship.itemBonusStatus.asw ?? 0) }"></i>
            </div>
            <div
              v-if="oaswGate.value"
              class="absolute -top-1 -bottom-1 left-[90%] z-10 w-0.5 -ml-px"
              :class="oaswGate.mode === 'value' && oaswGate.open && oaswMargin >= 0 ? 'bg-status-success' : 'bg-status-warning'"
            >
              <span class="absolute bottom-full left-1/2 -translate-x-1/2 whitespace-nowrap text-[10.5px] font-medium text-text-primary tabular-nums">
                {{ oaswGate.value }}
              </span>
            </div>
          </div>

          <p
            v-if="oaswLead || oaswGear"
            class="flex flex-wrap gap-x-2 text-xs"
            :class="oaswMet ? 'font-medium text-status-success' : 'text-text-secondary'"
          >
            <span v-if="oaswLead">{{ oaswLead }}</span>
            <span v-if="oaswGear" class="font-medium text-status-danger">{{ oaswGear }}</span>
          </p>

          <!-- Breakdown legend -->
          <div class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            <div class="flex items-center gap-2" :title="t('Extra.対潜内訳素')">
              <i class="h-2 w-2 shrink-0 rounded-xs bg-blue-500"></i>
              <span class="truncate text-text-secondary">{{ t('Extra.素対潜') }}</span>
              <span class="ml-auto text-text-primary tabular-nums">{{ baseAsw }}</span>
            </div>
            <div class="flex items-center gap-2" :title="t('Extra.対潜内訳改修')">
              <i class="h-2 w-2 shrink-0 rounded-xs bg-cyan-300"></i>
              <span class="truncate text-text-secondary">{{ t('Database.対潜改修') }}</span>
              <span class="ml-auto text-text-primary tabular-nums">{{ improveAsw }}</span>
            </div>
            <div class="flex items-center gap-2" :title="t('Extra.対潜内訳装備')">
              <i class="h-2 w-2 shrink-0 rounded-xs bg-teal-500"></i>
              <span class="truncate text-text-secondary">{{ t('Extra.装備対潜合計') }}</span>
              <span class="ml-auto text-text-primary tabular-nums">{{ ship.itemAsw }}</span>
            </div>
            <div class="flex items-center gap-2" :title="t('Extra.対潜内訳ボーナス')">
              <i class="h-2 w-2 shrink-0 rounded-xs bg-violet-400"></i>
              <span class="truncate text-text-secondary">{{ t('Extra.装備ボーナス合計') }}</span>
              <span class="ml-auto text-text-primary tabular-nums">{{ ship.itemBonusStatus.asw }}</span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <label class="flex flex-col gap-1">
              <span class="text-[11px] text-text-secondary">Lv</span>
              <UiNumberInput
                :model-value="level"
                :min="1"
                :max="Const.MAX_LEVEL"
                :disabled="ship.isEmpty"
                class="h-8 text-right tabular-nums"
                @update:model-value="handleLevelInput"
              />
            </label>
            <label class="flex flex-col gap-1">
              <span class="text-[11px] text-text-secondary">{{ t('Database.対潜改修') }}</span>
              <UiNumberInput
                :model-value="improveAsw"
                :min="0"
                :max="9"
                :disabled="ship.isEmpty"
                class="h-8 text-right tabular-nums"
                @update:model-value="handleImproveAswInput"
              />
            </label>
          </div>
        </section>
      </div>

      <!-- Right column: Target ASW table -->
      <section class="min-w-0 overflow-x-auto rounded-xl border border-border-subtle bg-surface p-3.5 lg:col-span-7">
        <div class="hidden grid-cols-[5.5rem_minmax(0,1.6fr)_5.5rem_6.2rem_6.4rem] items-center gap-2 pb-1.5 text-[11px] text-text-muted sm:grid">
          <span class="whitespace-nowrap">{{ t('Extra.目標対潜値') }}</span>
          <span class="whitespace-nowrap">{{ t('Extra.表示対潜') }}</span>
          <span class="whitespace-nowrap text-right">{{ t('Fleet.不足対潜値') }}</span>
          <span class="whitespace-nowrap text-right">{{ t('Fleet.必要艦娘Lv') }}</span>
          <span class="whitespace-nowrap text-right">{{ t('Extra.必要Exp') }}</span>
        </div>

        <div
          v-for="(row, i) in results"
          :key="i"
          class="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.15fr)] items-center gap-x-2.5 gap-y-1.5 border-t border-border-subtle/70 py-2 sm:grid-cols-[5.5rem_minmax(0,1.6fr)_5.5rem_6.2rem_6.4rem] sm:gap-2 sm:py-1"
          :class="row.targetAsw <= 0 ? 'opacity-65' : ''"
        >
          <UiNumberInput
            :model-value="targetInputs[i]"
            :min="0"
            :max="200"
            class="h-8 text-right text-xs tabular-nums"
            @update:model-value="(val) => handleUpdateTarget(i, val)"
          />

          <div class="col-span-2 h-1.5 overflow-hidden rounded-full bg-border-subtle/70 sm:col-span-1">
            <div
              v-if="row.targetAsw > 0"
              class="h-full rounded-full transition-all"
              :class="isOver(row)
                ? 'bg-status-danger/80'
                : isMet(row)
                  ? 'bg-status-success'
                  : 'bg-accent/75'"
              :style="{ width: aswMeter(row.targetAsw) }"
            ></div>
          </div>

          <div class="flex flex-col items-end gap-0.5 text-xs tabular-nums sm:block sm:text-right">
            <span class="text-[10px] text-text-muted sm:hidden">{{ t('Fleet.不足対潜値') }}</span>
            <span
              :class="isOver(row)
                ? 'font-medium text-status-danger'
                : isMet(row)
                  ? 'font-medium text-status-success'
                  : 'text-text-primary'"
            >
              {{ missingText(row) }}
            </span>
          </div>

          <div class="flex flex-col items-end gap-0.5 text-xs tabular-nums sm:block sm:text-right">
            <span class="text-[10px] text-text-muted sm:hidden">{{ t('Fleet.必要艦娘Lv') }}</span>
            <span :class="isOver(row) ? 'font-medium text-status-danger' : 'text-text-primary'">
              {{ levelText(row) }}
            </span>
          </div>

          <div class="flex flex-col items-end gap-0.5 text-xs tabular-nums sm:block sm:text-right">
            <span class="text-[10px] text-text-muted sm:hidden">{{ t('Extra.必要Exp') }}</span>
            <span :class="isOver(row) ? 'font-medium text-status-danger' : 'text-text-primary'">
              {{ expText(row) }}
            </span>
          </div>
        </div>
      </section>
    </div>

    <!-- Level growth table -->
    <section v-if="ship.data.id" class="flex flex-col gap-2 rounded-xl border border-border-subtle bg-surface p-3.5">
      <p class="text-xs text-text-secondary">{{ t('Extra.成長表の見方') }}</p>
      <div class="max-h-[52vh] overflow-auto rounded-lg border border-border-subtle">
        <table class="w-full border-collapse text-right text-xs tabular-nums">
          <thead class="sticky top-0 z-10 border-b border-border-subtle bg-subtle/95 text-[11px] font-medium text-text-secondary backdrop-blur-xs">
            <tr>
              <th class="px-3 py-1.5 text-right">Lv</th>
              <th class="px-3 py-1.5 text-right whitespace-nowrap">{{ t('Extra.必要Exp') }}</th>
              <th class="px-3 py-1.5 text-right whitespace-nowrap">{{ t('Common.対潜') }}</th>
              <th class="px-3 py-1.5 text-right whitespace-nowrap">{{ t('Common.索敵') }}</th>
              <th class="px-3 py-1.5 text-right whitespace-nowrap">{{ t('Common.回避') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle/50">
            <tr
              v-for="row in growthRows"
              :key="row.level"
              :class="[
                row.level === level ? 'bg-accent-soft/70 font-medium' : 'hover:bg-subtle/40',
              ]"
            >
              <td
                class="px-3 py-1 whitespace-nowrap"
                :class="goalLevels.has(row.level) ? 'font-semibold text-status-warning' : 'text-text-primary'"
              >
                {{ row.level }}
              </td>
              <td class="px-3 py-1 whitespace-nowrap text-text-primary">
                {{ row.requiredExp.toLocaleString() }}
              </td>
              <td
                class="px-3 py-1 whitespace-nowrap"
                :class="row.aswUp
                  ? 'font-medium text-accent'
                  : row.level === level || goalLevels.has(row.level)
                    ? 'text-text-primary'
                    : 'text-text-muted/50'"
              >
                {{ row.asw }}
              </td>
              <td
                class="px-3 py-1 whitespace-nowrap"
                :class="row.scoutUp
                  ? 'font-medium text-accent'
                  : row.level === level || goalLevels.has(row.level)
                    ? 'text-text-primary'
                    : 'text-text-muted/50'"
              >
                {{ row.scout }}
              </td>
              <td
                class="px-3 py-1 whitespace-nowrap"
                :class="row.avoidUp
                  ? 'font-medium text-accent'
                  : row.level === level || goalLevels.has(row.level)
                    ? 'text-text-primary'
                    : 'text-text-muted/50'"
              >
                {{ row.avoid }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <ShipPickerDialog
      v-model:open="shipPickerOpen"
      :enabled-user-ship="false"
      @select="handleSelectShip"
    />

    <ItemPickerDialog
      v-model:open="itemPickerOpen"
      :parent="ship"
      :slot-index="itemSlotIndex"
      :batch-max="itemBatchMax"
      :used-items="itemBatchMax > 0 ? [] : ship.items.concat(ship.exItem)"
      @equip="handleEquipItem"
      @batch-equip="handleBatchEquip"
    />

    <StandaloneItemPresetDialog
      v-model:open="presetDialogOpen"
      :ship="ship"
      @expand="handleExpandPreset"
    />
  </div>
</template>
