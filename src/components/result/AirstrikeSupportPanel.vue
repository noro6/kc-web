<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconSync from '~icons/mdi/sync';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import Item from '@/classes/item/item';
import {
  calculateAirstrikeSupport,
  floor2,
  formatDamageRange,
  getAirstrikeSupportSlotPreview,
  getArmorRange,
  getDamageRangeForPower,
} from '@/composables/fleetFirepowerLogic';
import { useBattleDefenseSelect } from '@/composables/useBattleDefenseSelect';
import { UiBadge, UiButton, UiNumberInput, UiSelect, UiSwitch } from '@/components/ui';
import FirepowerAttackerSelector, { type SelectorSlotItem } from './FirepowerAttackerSelector.vue';
import FirepowerDamageTable, { type FirepowerDamageTableRow } from './FirepowerDamageTable.vue';

interface Props {
  fleet: Fleet;
  defenseIndex?: number;
  dirtyShipIndices?: ReadonlySet<number>;
}

const props = withDefaults(defineProps<Props>(), {
  defenseIndex: undefined,
  dirtyShipIndices: undefined,
});

const emit = defineEmits<{
  'update:defenseIndex': [index: number];
  'open-asw-tab': [];
  'open-picker': [shipIndex: number, slotIndex: number];
  'remove-item': [shipIndex: number, slotIndex: number];
  'reset-ship': [shipIndex: number];
}>();

const { t } = useI18n();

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

const selectedShipIndex = ref(0);
const selectedItemIndex = ref(0);
const slot = ref(18);
const torpedoMultiplier1 = ref(true);
const torpedoMultiplier2 = ref(true);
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
const selectedItem = computed(() => slotEntries.value[selectedItemIndex.value]?.item ?? new Item());

const {
  defenseSelectOptions,
  activeDefenseIndex,
  defenseFleet,
  handleDefenseChange,
} = useBattleDefenseSelect({
  fleet: () => props.fleet,
  defenseIndex: () => props.defenseIndex,
  onUpdateDefenseIndex: (idx) => emit('update:defenseIndex', idx),
});

function selectItem(idx: number): void {
  selectedItemIndex.value = idx;
  slot.value = slotEntries.value[idx]?.item.fullSlot ?? 0;
}

function selectShip(idx: number): void {
  selectedShipIndex.value = idx;
  const current = slotEntries.value[selectedItemIndex.value]?.item;
  if (!current || !current.fullSlot || !current.data.isAttacker) {
    const nextIdx = slotEntries.value.findIndex((v) => v.item.data.isAttacker);
    selectItem(nextIdx >= 0 ? nextIdx : 0);
  } else {
    selectItem(selectedItemIndex.value);
  }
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
      const attackerShipIdx = list.findIndex((e) => e.ship.items.some((w) => w.data.isAttacker));
      selectShip(attackerShipIdx >= 0 ? attackerShipIdx : 0);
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
  () => [selectedItem.value.data.id, selectedItem.value.fullSlot],
  () => { slot.value = selectedItem.value.fullSlot; },
  { immediate: true },
);

const isManualSlot = computed(() => selectedItem.value.fullSlot !== slot.value);

const multipliers = computed<number[]>(() => {
  if (selectedItem.value.data.isTorpedoAttacker) {
    const list: number[] = [];
    if (torpedoMultiplier1.value) list.push(0.8);
    if (torpedoMultiplier2.value) list.push(1.5);
    return list;
  }
  return [1];
});

const slotOptions = computed<SelectorSlotItem[]>(() =>
  slotEntries.value.map(({ item, rawSlotIndex }, idx) => {
    const isTorpedo = item.data.isTorpedoAttacker;
    const isAttacker = item.data.isAttacker;
    return {
      index: idx,
      rawSlotIndex,
      item,
      slotCount: item.fullSlot,
      enabled: isAttacker,
      statLabel: isTorpedo ? t('Common.雷装') : (isAttacker ? t('Common.爆装') : undefined),
      statValue: isTorpedo ? item.data.torpedo : (isAttacker ? item.data.bomber : undefined),
      powerPreview: getAirstrikeSupportSlotPreview(item, isCritical.value),
      isManual: idx === selectedItemIndex.value && isManualSlot.value,
    };
  }),
);

const calculation = computed(() => calculateAirstrikeSupport({
  item: selectedItem.value,
  slot: slot.value,
  isCritical: isCritical.value,
  multipliers: multipliers.value,
  enemies: defenseFleet.value?.ships ?? [],
}));

const tableRows = computed<FirepowerDamageTableRow[]>(() => {
  const proportional = t('Result.割合ダメージ');
  return calculation.value.rows.map((row, i) => ({
    key: `${row.enemy.data.id}-${i}`,
    enemy: row.enemy,
    hp: row.enemy.data.hp,
    armor: row.enemy.actualArmor,
    status: row.disabledAsw ? 'supportAswHint' : (row.emptyPower ? 'empty' : 'normal'),
    damageText: row.disabledAsw || row.emptyPower
      ? ''
      : formatDamageRange(row.minDamage, row.maxDamage, proportional),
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
            <div v-if="isManualSlot" class="flex items-center gap-1.5">
              <UiBadge variant="warning" size="xs">{{ t('Result.手動変更中') }}</UiBadge>
              <button
                type="button"
                class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
                :aria-label="t('Common.リセット')"
                :title="t('Common.リセット')"
                @click="slot = selectedItem.fullSlot"
              >
                <IconSync class="h-3 w-3" />
              </button>
            </div>
          </div>

          <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
            <span>{{ t('Result.搭載数') }}</span>
            <UiNumberInput v-model="slot" :min="0" :max="999" class="text-right tabular-nums" />
          </label>

          <UiSwitch v-model="isCritical" :label="t('Result.クリティカル')" />

          <div v-if="selectedItem.data.isTorpedoAttacker" class="flex flex-wrap items-center gap-3 text-[11px]">
            <label
              class="inline-flex cursor-pointer items-center gap-1.5"
              :class="!multipliers.length ? 'text-status-danger' : 'text-text-primary'"
            >
              <input v-model="torpedoMultiplier1" type="checkbox" class="accent-accent" />
              <span>{{ t('Result.倍率x', { number: 0.8 }) }}</span>
            </label>
            <label
              class="inline-flex cursor-pointer items-center gap-1.5"
              :class="!multipliers.length ? 'text-status-danger' : 'text-text-primary'"
            >
              <input v-model="torpedoMultiplier2" type="checkbox" class="accent-accent" />
              <span>{{ t('Result.倍率x', { number: 1.5 }) }}</span>
            </label>
          </div>
        </div>
      </div>

      <!-- Right pane: summary & damage table -->
      <div class="flex min-h-0 flex-col gap-2">
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-subtle bg-elevated/40 px-2.5 py-2 text-xs">
          <div class="flex items-center gap-2">
            <span class="text-[11px] text-text-secondary">{{ t('Result.防御艦隊') }}</span>
            <div class="w-40">
              <UiSelect
                :model-value="String(activeDefenseIndex)"
                :options="defenseSelectOptions"
                @update:model-value="handleDefenseChange"
              />
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <span class="text-text-secondary">{{ t('Result.航空支援火力') }}</span>
            <template v-if="calculation.powerTexts.length">
              <UiBadge
                v-for="(p, i) in calculation.powerTexts"
                :key="i"
                variant="accent"
                size="sm"
                class="text-xs font-bold"
              >
                {{ p }}
              </UiBadge>
            </template>
            <span v-else class="text-text-muted">-</span>
          </div>
        </div>

        <FirepowerDamageTable :rows="tableRows" @open-asw-tab="emit('open-asw-tab')">
          <template #tooltip="{ row }">
            <div
              v-if="calculation.terms.length"
              class="grid gap-2"
              :class="calculation.terms.length > 1 ? 'grid-cols-2' : ''"
            >
              <div
                v-for="(term, ti) in calculation.terms"
                :key="ti"
                class="flex min-w-44 flex-col text-[11px] font-normal tabular-nums"
                :class="calculation.terms.length > 1 ? 'rounded border border-border-subtle p-2' : ''"
              >
                <dl class="grid grid-cols-[auto_auto] gap-x-4">
                  <dt class="text-text-secondary">{{ term.isTorpedo ? t('Common.雷装') : t('Common.爆装') }}</dt>
                  <dd class="text-right text-text-primary">{{ term.rawStat }}</dd>
                  <dt class="text-text-secondary">{{ t('Result.搭載数') }}</dt>
                  <dd class="text-right text-text-primary">{{ slot }}</dd>
                  <dt class="text-text-secondary">{{ t('Result.種別倍率') }}</dt>
                  <dd class="text-right text-text-primary">× {{ term.multiplier }}</dd>
                </dl>
                <dl class="mt-1 grid grid-cols-[auto_auto] gap-x-4 border-t border-border-subtle pt-1">
                  <dt class="text-text-secondary">{{ t('Result.基本攻撃力') }}</dt>
                  <dd class="text-right text-text-primary">{{ term.basePower }}</dd>
                  <dt class="text-text-secondary">{{ t('Result.キャップ後攻撃力') }}</dt>
                  <dd class="text-right text-text-primary">{{ floor2(term.postCapPower) }}</dd>
                  <template v-if="isCritical">
                    <dt class="text-text-secondary">{{ t('Result.クリティカル補正') }}</dt>
                    <dd class="text-right text-text-primary">× 1.50</dd>
                  </template>
                  <dt class="text-text-secondary">{{ t('Result.支援補正') }}</dt>
                  <dd class="text-right text-text-primary">× 1.35</dd>
                </dl>
                <dl class="mt-1 grid grid-cols-[auto_auto] gap-x-4 border-t border-border-subtle pt-1">
                  <dt class="text-text-secondary">{{ t('Result.最終攻撃力') }}</dt>
                  <dd class="text-right text-text-primary">{{ floor2(term.finalPower) }}</dd>
                  <dt class="text-text-secondary">{{ t('Common.装甲') }}</dt>
                  <dd class="text-right text-text-primary">{{ getTooltipArmorText(row.armor) }}</dd>
                  <dt class="text-text-secondary">{{ t('Result.ダメージ幅') }}</dt>
                  <dd class="text-right text-text-primary">
                    {{ getDamageRangeForPower(term.finalPower, row.armor, 1, t('Result.割合ダメージ')) }}
                  </dd>
                </dl>
              </div>
            </div>
          </template>
        </FirepowerDamageTable>
      </div>
    </div>
  </div>
</template>
