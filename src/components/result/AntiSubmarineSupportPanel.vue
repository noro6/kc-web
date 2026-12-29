<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconSync from '~icons/mdi/sync';
import Const, { SHIP_TYPE } from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import type Item from '@/classes/item/item';
import {
  calculateAswSupport,
  collectBattleSubmarineIds,
  floor2,
  formatDamageRange,
  getArmorRange,
  getAswSupportSlotPreview,
  getDamageRangeForPower,
} from '@/composables/fleetFirepowerLogic';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { UiBadge, UiButton, UiNumberInput, UiSwitch } from '@/components/ui';
import FirepowerAttackerSelector, { type SelectorSlotItem } from './FirepowerAttackerSelector.vue';
import FirepowerDamageTable, { type FirepowerDamageTableRow } from './FirepowerDamageTable.vue';

interface Props {
  fleet: Fleet;
  dirtyShipIndices?: ReadonlySet<number>;
}

const props = withDefaults(defineProps<Props>(), {
  dirtyShipIndices: undefined,
});

const emit = defineEmits<{
  'open-picker': [shipIndex: number, slotIndex: number];
  'remove-item': [shipIndex: number, slotIndex: number];
  'reset-ship': [shipIndex: number];
}>();

const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();

const allSubmarines = computed<Enemy[]>(() => {
  const list: Enemy[] = [];
  for (let i = 0; i < masterStore.enemies.length; i += 1) {
    const enemy = masterStore.enemies[i];
    if (enemy.type === SHIP_TYPE.SS || enemy.type === SHIP_TYPE.SSV) {
      list.push(Enemy.createEnemyFromMaster(enemy, false, masterStore.items));
    }
  }
  return list;
});

const battleSubmarineIds = computed<Set<number>>(() => {
  void airCalcStore.calcRevision;
  return collectBattleSubmarineIds(airCalcStore.calcManager.battleInfo.fleets);
});

interface ShipEntry {
  ship: Ship;
  origIndex: number;
}

const shipEntries = computed<ShipEntry[]>(() =>
  props.fleet.ships
    .map((ship, origIndex) => ({ ship, origIndex }))
    .filter(({ ship, origIndex }) => (
      ship.items.some((w) => w.fullSlot > 0) || Boolean(props.dirtyShipIndices?.has(origIndex))
    )),
);
const enabledShips = computed<Ship[]>(() => shipEntries.value.map((e) => e.ship));
const shipDirtyFlags = computed<boolean[]>(() =>
  shipEntries.value.map((e) => Boolean(props.dirtyShipIndices?.has(e.origIndex))),
);
const flagshipIndex = computed(() => shipEntries.value.findIndex((e) => e.origIndex === 0));

const displayPrincess = ref(false);
const onlyBattleTargets = ref(false);
const selectedShipIndex = ref(0);
const selectedItemIndex = ref(0);
const slot = ref(18);
const asw = ref(10);
const armorDeBuff = ref(0);
const isCritical = ref(false);

const selectedShipEntry = computed(() => shipEntries.value[selectedShipIndex.value] ?? null);
const selectedShip = computed(() => selectedShipEntry.value?.ship ?? null);
const isSelectedShipDirty = computed(() => (
  selectedShipEntry.value ? Boolean(props.dirtyShipIndices?.has(selectedShipEntry.value.origIndex)) : false
));

interface SlotEntry {
  item: Item;
  rawSlotIndex: number;
}

const slotEntries = computed<SlotEntry[]>(() =>
  (selectedShip.value?.items ?? [])
    .map((item, rawSlotIndex) => ({ item, rawSlotIndex }))
    .filter((e) => e.item.fullSlot > 0),
);
const selectedItem = computed(() => slotEntries.value[selectedItemIndex.value]?.item ?? null);

const autoArmorDeBuff = computed(() => (
  selectedShip.value ? Math.round(1000 * selectedShip.value.getAswArmorDeBuff()) / 1000 : 0
));

const isManualItem = computed(() => {
  const item = selectedItem.value;
  if (!item) return true;
  const expectedSlot = Const.ENABLED_ASW_SUPPORT.includes(item.data.apiTypeId) ? item.fullSlot : 0;
  return expectedSlot !== slot.value || item.data.asw !== asw.value || autoArmorDeBuff.value !== armorDeBuff.value;
});

function selectItem(idx: number): void {
  selectedItemIndex.value = idx;
  const item = slotEntries.value[idx]?.item;
  if (item) {
    slot.value = Const.ENABLED_ASW_SUPPORT.includes(item.data.apiTypeId) ? item.fullSlot : 0;
    asw.value = item.data.asw;
  } else {
    slot.value = 0;
    asw.value = 0;
  }
}

function selectShip(idx: number): void {
  selectedShipIndex.value = idx;
  const current = slotEntries.value[selectedItemIndex.value]?.item;
  if (!current || !current.fullSlot || !Const.ENABLED_ASW_SUPPORT.includes(current.data.apiTypeId)) {
    const nextIdx = slotEntries.value.findIndex((v) => Const.ENABLED_ASW_SUPPORT.includes(v.item.data.apiTypeId));
    selectItem(nextIdx >= 0 ? nextIdx : 0);
  } else {
    selectItem(selectedItemIndex.value);
  }
  const ship = enabledShips.value[idx];
  armorDeBuff.value = ship ? Math.round(1000 * ship.getAswArmorDeBuff()) / 1000 : 0;
}

function resetParams(): void {
  selectItem(selectedItemIndex.value);
  armorDeBuff.value = autoArmorDeBuff.value;
}

let initializedFleet = false;
watch(
  shipEntries,
  (list) => {
    if (!list.length) {
      selectedShipIndex.value = 0;
      selectedItemIndex.value = 0;
      initializedFleet = false;
      return;
    }
    if (!initializedFleet) {
      const aswShipIdx = list.findIndex((e) => e.ship.items.some((w) => Const.ENABLED_ASW_SUPPORT.includes(w.data.apiTypeId)));
      selectShip(aswShipIdx >= 0 ? aswShipIdx : 0);
      initializedFleet = true;
      return;
    }
    if (selectedShipIndex.value >= list.length) {
      selectShip(list.length - 1);
    } else if (selectedItemIndex.value >= slotEntries.value.length) {
      selectItem(Math.max(0, slotEntries.value.length - 1));
    }
  },
  { immediate: true },
);

watch(
  () => [selectedItem.value?.data.id, selectedItem.value?.data.asw, selectedItem.value?.fullSlot, autoArmorDeBuff.value],
  () => {
    const item = selectedItem.value;
    if (item) {
      slot.value = Const.ENABLED_ASW_SUPPORT.includes(item.data.apiTypeId) ? item.fullSlot : 0;
      asw.value = item.data.asw;
    } else {
      slot.value = 0;
      asw.value = 0;
    }
    armorDeBuff.value = autoArmorDeBuff.value;
  },
  { immediate: true },
);

watch(
  () => battleSubmarineIds.value.size,
  (size) => {
    if (size === 0) onlyBattleTargets.value = false;
  },
);

const slotOptions = computed<SelectorSlotItem[]>(() =>
  slotEntries.value.map(({ item, rawSlotIndex }, idx) => ({
    index: idx,
    rawSlotIndex,
    item,
    slotCount: item.fullSlot,
    enabled: Const.ENABLED_ASW_SUPPORT.includes(item.data.apiTypeId),
    statLabel: t('Common.対潜'),
    statValue: item.data.asw,
    powerPreview: getAswSupportSlotPreview(item, isCritical.value),
    isManual: idx === selectedItemIndex.value && isManualItem.value,
  })),
);

const displayEnemies = computed<Enemy[]>(() => {
  if (onlyBattleTargets.value && battleSubmarineIds.value.size > 0) {
    return allSubmarines.value.filter((v) => battleSubmarineIds.value.has(v.data.id));
  }
  return displayPrincess.value
    ? allSubmarines.value
    : allSubmarines.value.filter((v) => v.data.id <= 1600);
});

const calculation = computed(() => calculateAswSupport({
  asw: asw.value,
  slot: slot.value,
  armorDeBuff: armorDeBuff.value,
  isCritical: isCritical.value,
  enemies: displayEnemies.value,
  sortByArmor: !displayPrincess.value,
}));

const tableRows = computed<FirepowerDamageTableRow[]>(() => {
  const proportional = t('Result.割合ダメージ');
  return calculation.value.rows.map((row, i) => ({
    key: `${row.enemy.data.id}-${i}`,
    enemy: row.enemy,
    hp: row.enemy.data.hp,
    armor: row.enemy.actualArmor,
    effectiveArmor: row.effectiveArmor,
    highlightTag: battleSubmarineIds.value.has(row.enemy.data.id) ? t('Result.出撃先') : undefined,
    status: row.emptyPower ? 'empty' : 'normal',
    damageText: row.emptyPower ? '' : formatDamageRange(row.minDamage, row.maxDamage, proportional),
    death: row.death,
    taiha: row.taiha,
    chuha: row.chuha,
  }));
});

function getTooltipArmorText(armor: number): string {
  const range = getArmorRange(armor);
  return `${range.min} ~ ${range.max}`;
}
</script>

<template>
  <div class="flex flex-col gap-2 p-1 lg:h-full lg:min-h-0">
    <div
      v-if="!enabledShips.length"
      class="flex h-40 items-center justify-center rounded-md border border-dashed border-border-strong text-xs text-text-muted"
    >
      {{ t('Result.搭載可能艦なし') }}
    </div>

    <div
      v-else-if="selectedShip"
      class="grid grid-cols-1 gap-3 lg:h-full lg:min-h-0 lg:grid-cols-[23rem_minmax(0,1fr)]"
    >
      <!-- Left pane: selector & parameters -->
      <div class="flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
        <div class="flex flex-col gap-2 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
          <div class="flex items-center justify-between gap-2 text-[11px] font-medium text-text-secondary">
            <span>{{ t('Result.攻撃機選択') }}</span>
            <div v-if="isSelectedShipDirty && selectedShipEntry" class="flex items-center gap-1.5">
              <UiBadge variant="warning" size="xs">{{ t('Result.装備変更中') }}</UiBadge>
              <UiButton
                variant="ghost"
                size="sm"
                class="h-5 gap-1 px-1.5 text-[10px]"
                @click="emit('reset-ship', selectedShipEntry.origIndex)"
              >
                <IconSync class="h-3 w-3" />
                <span>{{ t('Result.艦隊の状態に戻す') }}</span>
              </UiButton>
            </div>
          </div>
          <FirepowerAttackerSelector
            :ships="enabledShips"
            :selected-ship-index="selectedShipIndex"
            :slots="slotOptions"
            :selected-slot-index="selectedItemIndex"
            :flagship-index="flagshipIndex"
            editable
            :ship-dirty-flags="shipDirtyFlags"
            :ex-item="selectedShip.exItem"
            :ex-item-released="selectedShip.releaseExpand"
            @select-ship="selectShip"
            @select-slot="selectItem"
            @edit-slot="(rawIdx) => selectedShipEntry && emit('open-picker', selectedShipEntry.origIndex, rawIdx)"
            @remove-slot="(rawIdx) => selectedShipEntry && emit('remove-item', selectedShipEntry.origIndex, rawIdx)"
          />
        </div>

        <div class="flex flex-col gap-2.5 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-medium text-text-primary">{{ t('Result.火力計算') }}</span>
            <div v-if="isManualItem" class="flex items-center gap-1.5">
              <UiBadge variant="warning" size="xs">{{ t('Result.手動変更中') }}</UiBadge>
              <button
                type="button"
                class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
                :aria-label="t('Common.リセット')"
                :title="t('Common.リセット')"
                @click="resetParams"
              >
                <IconSync class="h-3 w-3" />
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2 text-[10px] text-text-secondary">
            <label class="flex flex-col gap-0.5">
              <span>{{ t('Result.搭載数') }}</span>
              <UiNumberInput v-model="slot" :min="0" :max="999" class="text-right tabular-nums" />
            </label>
            <label class="flex flex-col gap-0.5">
              <span>{{ t('Common.対潜') }}</span>
              <UiNumberInput v-model="asw" :min="0" :max="999" class="text-right tabular-nums" />
            </label>
          </div>

          <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
            <span>{{ t('Common.装甲減少') }}</span>
            <UiNumberInput
              v-model="armorDeBuff"
              :min="-99"
              :max="0"
              :step="0.1"
              :integer="false"
              class="text-right tabular-nums"
            />
          </label>

          <UiSwitch v-model="isCritical" :label="t('Result.クリティカル')" />
        </div>
      </div>

      <!-- Right pane: filters, power summary & damage table -->
      <div class="flex min-h-0 flex-col gap-2">
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-subtle bg-elevated/40 px-2.5 py-2 text-xs">
          <div class="flex flex-wrap items-center gap-3">
            <UiSwitch v-model="displayPrincess" :disabled="onlyBattleTargets" :label="t('Result.姫級表示')" />
            <UiSwitch
              v-if="battleSubmarineIds.size > 0"
              v-model="onlyBattleTargets"
              :label="`${t('Result.出撃先のみ')} (${battleSubmarineIds.size})`"
            />
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <span class="text-text-secondary">{{ t('Result.対潜火力(確率)') }}</span>
            <template v-if="calculation.powers.length">
              <UiBadge
                v-for="(p, i) in calculation.powers"
                :key="i"
                variant="accent"
                size="sm"
                class="font-semibold"
              >
                {{ floor2(p.power) }}
                <span class="text-[10px] font-normal text-text-secondary">({{ 100 * p.rate }}%)</span>
              </UiBadge>
            </template>
            <span v-else class="text-text-muted">-</span>
          </div>
        </div>

        <FirepowerDamageTable :rows="tableRows">
          <template #tooltip="{ row }">
            <div class="flex min-w-56 flex-col text-[11px] font-normal tabular-nums">
              <dl class="grid grid-cols-[auto_auto] gap-x-4">
                <dt class="text-text-secondary">{{ t('Common.対潜') }}</dt>
                <dd class="text-right text-text-primary">{{ asw }}</dd>
                <dt class="text-text-secondary">{{ t('Result.搭載数') }}</dt>
                <dd class="text-right text-text-primary">{{ slot }}</dd>
                <dt class="text-text-secondary">{{ t('Result.基本攻撃力') }}</dt>
                <dd class="text-right text-text-primary">{{ calculation.basePower }}</dd>
                <dt class="text-text-secondary">{{ t('Result.キャップ後攻撃力') }}</dt>
                <dd class="text-right text-text-primary">{{ floor2(calculation.postCapPower) }}</dd>
                <dt class="text-text-secondary">{{ t('Result.対潜支援補正') }}</dt>
                <dd class="text-right text-text-primary">× 1.75</dd>
                <template v-if="isCritical">
                  <dt class="text-text-secondary">{{ t('Result.クリティカル補正') }}</dt>
                  <dd class="text-right text-text-primary">× 1.50</dd>
                </template>
              </dl>

              <dl class="mt-1 grid grid-cols-[auto_auto] gap-x-4 border-t border-border-subtle pt-1">
                <dt class="text-text-secondary">{{ t('Common.装甲') }}</dt>
                <dd class="text-right text-text-primary">
                  {{ getTooltipArmorText(row.effectiveArmor ?? row.armor) }}
                </dd>
              </dl>

              <div class="mt-1 flex flex-col gap-0.5 border-t border-border-subtle pt-1">
                <div class="text-[10px] text-text-secondary">{{ t('Result.変動倍率') }}</div>
                <div
                  v-for="(p, pi) in calculation.powers"
                  :key="pi"
                  class="flex items-center justify-between gap-3"
                >
                  <span class="text-text-secondary">
                    ×{{ p.varianceMultiplier }} ({{ 100 * p.rate }}%) → {{ floor2(p.power) }}
                  </span>
                  <span class="font-medium text-text-primary">
                    {{ getDamageRangeForPower(p.power, row.effectiveArmor ?? row.armor, 1, t('Result.割合ダメージ')) }}
                  </span>
                </div>
              </div>
            </div>
          </template>
        </FirepowerDamageTable>
      </div>
    </div>
  </div>
</template>
