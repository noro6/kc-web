<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconSync from '~icons/mdi/sync';
import Const from '@/classes/const';
import type Fleet from '@/classes/fleet/fleet';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import Item from '@/classes/item/item';
import SpecialAttack from '@/classes/specialAttack';
import {
  AMMO_OPTIONS,
  floor2,
  formatDamageRange,
  getArmorRange,
  getDamageRangeForPower,
  getItemSlotPresets,
} from '@/composables/fleetFirepowerLogic';
import { calculateNightAttack } from '@/composables/nightAttackLogic';
import { useBattleDefenseSelect } from '@/composables/useBattleDefenseSelect';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import ShipTooltip from '@/components/fleet/ShipTooltip.vue';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiBadge, UiButton, UiNumberInput, UiSelect, UiSwitch, UiTooltip } from '@/components/ui';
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
  'open-picker': [shipIndex: number, slotIndex: number];
  'update-item': [shipIndex: number, slotIndex: number, item: Item];
  'remove-item': [shipIndex: number, slotIndex: number];
  'reset-ship': [shipIndex: number];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const NORMAL_ATTACK = { text: '通常', rate: [0], multiplier: 1 };

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const retainedShipIndices = ref<Set<number>>(new Set());
/** 試算用の搭載数上書き（元 fleet 内の shipIndex -> スロット index -> 搭載数）。装備変更とは分離して扱う */
const slotOverrides = ref<Record<number, Partial<Record<number, number>>>>({});

const selectedShipIndex = ref(0);
/** 選択中の夜襲 CI。候補の並びは装備や搭載数で変わるため、位置ではなく名称で保持する */
const specialText = ref(NORMAL_ATTACK.text);
const manualAfterCapBonus = ref(1);
const ammo = ref(1);
const isCritical = ref(false);

const {
  defenseFleets,
  defenseSelectOptions,
  activeDefenseIndex,
  handleDefenseChange,
} = useBattleDefenseSelect({
  fleet: () => props.fleet,
  defenseIndex: () => props.defenseIndex,
  onUpdateDefenseIndex: (idx) => emit('update:defenseIndex', idx),
});

let lastShipCount = -1;
let lastShipIdsSignature = '';
let lastShipItemIds: number[][] = [];

function clearSlotOverride(origIndex: number, slotIdx?: number): void {
  const current = slotOverrides.value[origIndex];
  if (!current) return;
  const nextOverrides = { ...slotOverrides.value };
  if (slotIdx === undefined) {
    delete nextOverrides[origIndex];
  } else if (current[slotIdx] !== undefined) {
    const nextShipOverrides = { ...current };
    delete nextShipOverrides[slotIdx];
    if (Object.keys(nextShipOverrides).length === 0) {
      delete nextOverrides[origIndex];
    } else {
      nextOverrides[origIndex] = nextShipOverrides;
    }
  } else {
    return;
  }
  slotOverrides.value = nextOverrides;
}

watch(
  () => props.fleet,
  (fleet) => {
    const sig = fleet.ships.map((s) => s.data.id).join(',');
    const nextShipItemIds = fleet.ships.map((s) => s.items.map((it) => it.data.id));
    if (fleet.ships.length === lastShipCount && sig === lastShipIdsSignature) {
      nextShipItemIds.forEach((itemIds, shipIdx) => {
        const prevItemIds = lastShipItemIds[shipIdx];
        itemIds.forEach((itemId, slotIdx) => {
          if (prevItemIds && prevItemIds[slotIdx] !== itemId) {
            clearSlotOverride(shipIdx, slotIdx);
          }
        });
      });
      lastShipItemIds = nextShipItemIds;
      return;
    }
    lastShipCount = fleet.ships.length;
    lastShipIdsSignature = sig;
    lastShipItemIds = nextShipItemIds;
    const retained = new Set<number>();
    fleet.ships.forEach((ship, idx) => {
      if (ship.enabledAircraftNightAttack) retained.add(idx);
    });
    retainedShipIndices.value = retained;
    slotOverrides.value = {};
    selectedShipIndex.value = 0;
    specialText.value = NORMAL_ATTACK.text;
  },
  { immediate: true },
);

interface ShipEntry {
  ship: Ship;
  origIndex: number;
}

function buildEffectiveShip(ship: Ship, origIndex: number, battleIdx: number): Ship {
  const override = slotOverrides.value[origIndex];
  const slots = ship.items.map((it, j) => {
    const overrideSlot = override?.[j];
    return overrideSlot !== undefined
      ? overrideSlot
      : getItemSlotPresets(it, battleIdx).avg;
  });
  const items = ship.items.map((it, j) => new Item({ item: it, slot: slots[j] ?? 0 }));
  return new Ship({ ship, items });
}

const shipEntries = computed<ShipEntry[]>(() => {
  const battleIdx = activeDefenseIndex.value;
  return props.fleet.ships
    .map((ship, origIndex) => ({ ship, origIndex }))
    .filter(({ ship, origIndex }) => (
      ship.enabledAircraftNightAttack
      || retainedShipIndices.value.has(origIndex)
      || Boolean(props.dirtyShipIndices?.has(origIndex))
    ))
    .map(({ ship, origIndex }) => ({
      ship: buildEffectiveShip(ship, origIndex, battleIdx),
      origIndex,
    }));
});

const selectedEntry = computed(() => shipEntries.value[selectedShipIndex.value] ?? null);
const selectedShip = computed(() => selectedEntry.value?.ship ?? null);

watch(shipEntries, (list) => {
  if (!list.length) {
    selectedShipIndex.value = 0;
  } else if (selectedShipIndex.value >= list.length) {
    selectedShipIndex.value = list.length - 1;
  }
});

function isEntryDirty(origIndex: number): boolean {
  return Boolean(props.dirtyShipIndices?.has(origIndex)) || Boolean(slotOverrides.value[origIndex]);
}

const isCurrentEquipDirty = computed(() => (
  selectedEntry.value ? Boolean(props.dirtyShipIndices?.has(selectedEntry.value.origIndex)) : false
));
const isCurrentAnyDirty = computed(() => (
  selectedEntry.value ? isEntryDirty(selectedEntry.value.origIndex) : false
));

const specials = computed(() => {
  const entry = selectedEntry.value;
  if (!entry || entry.ship.isEmpty) return [NORMAL_ATTACK];
  const list = SpecialAttack.getNightBattleSpecialAttackRate(entry.ship, entry.origIndex === 0);
  return [...list, NORMAL_ATTACK];
});

const specialOptions = computed(() =>
  specials.value.map((item) => ({
    value: item.text,
    label: `${item.text ? t(`Fleet.${item.text}`) : ''}${item.rate?.[0] ? ` ( ${Math.floor(item.rate[0] * 100)}% )` : ''}`,
  })),
);

function getShipName(master: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(master).map((v) => (v ? t(v) : '')).join('');
  }
  return master.name || '';
}

function getShipPowerPreview(entry: ShipEntry): string {
  if (entry.ship.isEmpty) return '';
  const list = SpecialAttack.getNightBattleSpecialAttackRate(entry.ship, entry.origIndex === 0);
  const matched = list.find((v) => v.text === specialText.value);
  const res = calculateNightAttack({
    ship: entry.ship,
    enemies: [],
    ciMultiplier: matched?.multiplier ?? 1,
    manualAfterCapBonus: manualAfterCapBonus.value,
    ammo: ammo.value,
    isCritical: isCritical.value,
  });
  return String(floor2(res.finalFirePower));
}

function resetCurrentShip(): void {
  const entry = selectedEntry.value;
  if (!entry) return;
  clearSlotOverride(entry.origIndex);
  if (props.dirtyShipIndices?.has(entry.origIndex)) {
    emit('reset-ship', entry.origIndex);
  }
}

function bulkSetSlots(mode: 'full' | 'max' | 'avg' | 'min'): void {
  const entry = selectedEntry.value;
  if (!entry || entry.ship.isEmpty) return;
  const rawShip = props.fleet.ships[entry.origIndex];
  if (!rawShip) return;
  const shipOverrides: Partial<Record<number, number>> = {};
  rawShip.items.forEach((it, j) => {
    shipOverrides[j] = getItemSlotPresets(it, activeDefenseIndex.value)[mode];
  });
  slotOverrides.value = {
    ...slotOverrides.value,
    [entry.origIndex]: shipOverrides,
  };
}

function handleSlotRowUpdate(origIndex: number, slotIdx: number, currentItem: Item, nextItem: Item): void {
  if (
    slotIdx !== Const.EXPAND_SLOT_INDEX
    && nextItem.data.id === currentItem.data.id
    && nextItem.remodel === currentItem.remodel
    && nextItem.level === currentItem.level
    && nextItem.fullSlot !== currentItem.fullSlot
  ) {
    const currentShipOverrides = slotOverrides.value[origIndex] ?? {};
    slotOverrides.value = {
      ...slotOverrides.value,
      [origIndex]: {
        ...currentShipOverrides,
        [slotIdx]: nextItem.fullSlot,
      },
    };
    return;
  }
  if (slotIdx === Const.EXPAND_SLOT_INDEX) {
    emit('update-item', origIndex, slotIdx, nextItem);
    return;
  }
  if (nextItem.data.id !== currentItem.data.id) {
    clearSlotOverride(origIndex, slotIdx);
  }
  const rawShip = props.fleet.ships[origIndex];
  const origFullSlot = rawShip?.items[slotIdx]?.fullSlot ?? rawShip?.slots[slotIdx] ?? 0;
  const restored = new Item({ item: nextItem, slot: origFullSlot, noStock: nextItem.noStock });
  emit('update-item', origIndex, slotIdx, restored);
}

// 発動できなくなった CI は「通常」として計算する
const activeSpecial = computed(() => specials.value.find((v) => v.text === specialText.value) ?? NORMAL_ATTACK);

const result = computed(() => {
  const ship = selectedShip.value;
  const enemies = defenseFleets.value[activeDefenseIndex.value]?.ships ?? [];
  if (!ship || ship.isEmpty) return null;
  return calculateNightAttack({
    ship,
    enemies,
    ciMultiplier: activeSpecial.value.multiplier ?? 1,
    manualAfterCapBonus: manualAfterCapBonus.value,
    ammo: ammo.value,
    isCritical: isCritical.value,
  });
});

const hasLandBaseTarget = computed(() => Boolean(result.value?.rows.some((r) => !r.disabled && r.isLandBase)));

const tableRows = computed<FirepowerDamageTableRow[]>(() => {
  const res = result.value;
  if (!res) return [];
  const proportional = t('Result.割合ダメージ');
  return res.rows.map((row, i) => ({
    key: `${row.enemy.data.id}-${i}`,
    enemy: row.enemy,
    hp: row.enemy.data.hp,
    armor: row.enemy.actualArmor,
    status: row.disabled ? 'disabled' : 'normal',
    damageText: row.disabled ? '' : formatDamageRange(row.minDamage, row.maxDamage, proportional),
    death: row.death,
    taiha: row.taiha,
    chuha: row.chuha,
  }));
});

function getTooltipArmorText(armor: number): string {
  const range = getArmorRange(armor);
  return `${range.min} ~ ${range.max}`;
}

function getTooltipDamage(isLandBase: boolean, armor: number): string {
  const res = result.value;
  if (!res) return '-';
  const power = isLandBase ? res.finalFirePowerForLandBase : res.finalFirePower;
  return getDamageRangeForPower(power, armor, ammo.value, t('Result.割合ダメージ'));
}
</script>

<template>
  <div class="flex flex-col gap-2 p-1 lg:h-full lg:min-h-0">
    <div
      v-if="!shipEntries.length"
      class="flex h-40 items-center justify-center rounded-md border border-dashed border-border-strong text-xs text-text-muted"
    >
      {{ t('Result.対応装備なし') }}
    </div>

    <div
      v-else-if="selectedEntry"
      class="grid grid-cols-1 gap-3 lg:h-full lg:min-h-0 lg:grid-cols-[24rem_minmax(0,1fr)]"
    >
      <!-- Left pane: ship selector, temp equips, presets, conditions -->
      <div class="flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
        <div class="flex flex-col gap-2 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
          <div class="flex items-center justify-between gap-2 text-[11px] font-medium text-text-secondary">
            <span>{{ t('Fleet.艦娘選択') }}</span>
            <div v-if="isCurrentAnyDirty" class="flex items-center gap-1.5">
              <UiBadge variant="warning" size="xs">
                {{ isCurrentEquipDirty ? t('Result.装備変更中') : t('Result.手動変更中') }}
              </UiBadge>
              <UiButton
                variant="ghost"
                size="sm"
                class="h-5 gap-1 px-1.5 text-[10px]"
                @click="resetCurrentShip"
              >
                <IconSync class="h-3 w-3" />
                <span>{{ t('Result.艦隊の状態に戻す') }}</span>
              </UiButton>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-1">
            <UiTooltip
              v-for="(entry, i) in shipEntries"
              :key="entry.origIndex"
              :disabled="settingStore.setting.disabledShipTooltip"
              :delay-duration="settingStore.setting.popUpCount"
              side="bottom"
              align="start"
            >
              <button
                type="button"
                class="flex min-w-0 cursor-pointer flex-col gap-0.5 rounded border p-1 text-left transition-colors"
                :class="i === selectedShipIndex
                  ? (isEntryDirty(entry.origIndex) ? 'border-status-warning bg-status-warning-soft/45' : 'border-accent bg-accent-soft/50')
                  : (isEntryDirty(entry.origIndex) ? 'border-status-warning/60 bg-surface/60 hover:bg-status-warning-soft/25' : 'border-border-subtle/60 bg-surface/60 hover:bg-accent-soft/25')"
                @click="selectedShipIndex = i"
              >
                <img
                  :src="assetUrl(`img/ship/banner/${entry.ship.data.id}.png`)"
                  :alt="getShipName(entry.ship.data)"
                  class="h-[26px] w-[104px] max-w-full object-contain"
                />
                <div class="flex w-full min-w-0 items-center justify-between gap-1 px-0.5">
                  <span class="truncate text-[10px] font-medium text-text-primary">{{ getShipName(entry.ship.data) }}</span>
                  <span class="shrink-0 text-[9px] font-semibold text-accent tabular-nums">
                    {{ getShipPowerPreview(entry) }}
                  </span>
                </div>
              </button>
              <template #content>
                <ShipTooltip :ship="entry.ship" :is-flagship="entry.origIndex === 0" />
              </template>
            </UiTooltip>
          </div>

          <div class="flex flex-col gap-0.5 border-t border-border-subtle pt-1.5">
            <ItemSlotRow
              v-for="(item, j) in selectedEntry.ship.items"
              :key="j"
              :item="item"
              :index="j"
              :max-slot="99"
              :init-slot="selectedEntry.ship.slots[j] ?? selectedEntry.ship.data.slots[j] ?? 0"
              :drag-slot="false"
              :bonus-status="selectedEntry.ship.getItemBonusDiff(j)"
              :item-parent="selectedEntry.ship"
              @select="emit('open-picker', selectedEntry.origIndex, j)"
              @remove="() => { clearSlotOverride(selectedEntry!.origIndex, j); emit('remove-item', selectedEntry!.origIndex, j); }"
              @update:item="(next) => handleSlotRowUpdate(selectedEntry!.origIndex, j, item, next)"
            />
            <ItemSlotRow
              :item="selectedEntry.ship.exItem"
              :index="Const.EXPAND_SLOT_INDEX"
              is-expand-slot
              :is-released="selectedEntry.ship.releaseExpand"
              :drag-slot="false"
              :bonus-status="selectedEntry.ship.getItemBonusDiff(Const.EXPAND_SLOT_INDEX)"
              :item-parent="selectedEntry.ship"
              @select="emit('open-picker', selectedEntry.origIndex, Const.EXPAND_SLOT_INDEX)"
              @remove="emit('remove-item', selectedEntry.origIndex, Const.EXPAND_SLOT_INDEX)"
              @update:item="(next) => handleSlotRowUpdate(selectedEntry!.origIndex, Const.EXPAND_SLOT_INDEX, selectedEntry!.ship.exItem, next)"
            />
          </div>

          <!-- Slot presets -->
          <div class="flex flex-col gap-1 border-t border-border-subtle pt-1.5">
            <div class="flex items-center gap-1 text-[10px] text-text-secondary">
              <span>{{ t('Fleet.搭載数') }}</span>
              <UiTooltip :text="t('Result.選択中の戦闘の撃墜数に応じて、搭載数を自動設定します。')">
                <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
              </UiTooltip>
            </div>
            <div class="grid grid-cols-4 gap-1">
              <UiButton variant="secondary" size="sm" class="h-7 border-status-success/50 px-1 text-[11px] text-status-success" @click="bulkSetSlots('full')">
                {{ t('Fleet.満タン') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="h-7 border-accent/50 px-1 text-[11px] text-accent" @click="bulkSetSlots('max')">
                {{ t('Fleet.最大') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="h-7 border-status-warning/50 px-1 text-[11px] text-status-warning" @click="bulkSetSlots('avg')">
                {{ t('Fleet.平均') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="h-7 border-status-danger/50 px-1 text-[11px] text-status-danger" @click="bulkSetSlots('min')">
                {{ t('Fleet.最小') }}
              </UiButton>
            </div>
          </div>
        </div>

        <!-- Conditions -->
        <div class="flex flex-col gap-2 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
          <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
            <span>{{ t('Result.夜襲CI') }}</span>
            <UiSelect
              :model-value="activeSpecial.text"
              :options="specialOptions"
              @update:model-value="(v) => { specialText = String(v); }"
            />
          </label>

          <div class="grid grid-cols-2 gap-2">
            <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
              <span class="inline-flex items-center gap-1">
                {{ t('Result.特効') }}
                <UiTooltip :text="t('Result.キャップ後火力に適用される倍率です。')">
                  <IconHelpCircleOutline class="h-3 w-3 text-text-muted" />
                </UiTooltip>
              </span>
              <div class="flex items-center gap-1">
                <UiNumberInput
                  v-model="manualAfterCapBonus"
                  :min="0"
                  :max="9999"
                  :step="0.01"
                  :integer="false"
                  class="min-w-0 flex-1 text-right tabular-nums"
                />
                <button
                  type="button"
                  class="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
                  :aria-label="t('Common.リセット')"
                  :title="t('Common.リセット')"
                  @click="manualAfterCapBonus = 1"
                >
                  <IconSync class="h-3.5 w-3.5" />
                </button>
              </div>
            </label>

            <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
              <span>{{ t('Result.残弾薬') }}</span>
              <UiSelect
                :model-value="String(ammo)"
                :options="[...AMMO_OPTIONS]"
                @update:model-value="(v) => { ammo = Number(v); }"
              />
            </label>
          </div>

          <UiSwitch v-model="isCritical" :label="t('Result.クリティカル')" />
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

          <div class="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
            <span class="text-text-secondary">{{ t('Result.最終攻撃力') }}</span>
            <UiBadge variant="accent" size="sm" class="text-xs font-bold">
              {{ floor2(result?.finalFirePower ?? 0) }}
            </UiBadge>
            <UiBadge v-if="hasLandBaseTarget" variant="info" size="sm" class="font-semibold">
              {{ t('Result.対陸上型') }} {{ floor2(result?.finalFirePowerForLandBase ?? 0) }}
            </UiBadge>
          </div>
        </div>

        <FirepowerDamageTable :rows="tableRows">
          <template #tooltip="{ index }">
            <div v-if="result && result.rows[index]" class="flex min-w-48 flex-col text-[11px] font-normal tabular-nums">
              <dl class="grid grid-cols-[auto_auto] gap-x-4">
                <dt class="text-text-secondary">{{ t('Result.基本攻撃力') }}</dt>
                <dd class="text-right text-text-primary">
                  {{ floor2(result.rows[index].isLandBase ? result.baseFirePowerForLandBase : result.baseFirePower) }}
                </dd>
                <dt class="text-text-secondary">{{ t('Result.CI倍率') }}</dt>
                <dd class="text-right text-text-primary">× {{ result.ciMultiplier.toFixed(2) }}</dd>
                <dt class="text-text-secondary">{{ t('Result.キャップ前攻撃力') }}</dt>
                <dd class="text-right text-text-primary">{{ floor2(result.preCapFirePower) }}</dd>
              </dl>
              <dl class="mt-1 grid grid-cols-[auto_auto] gap-x-4 border-t border-border-subtle pt-1">
                <dt class="text-text-secondary">{{ t('Result.キャップ後攻撃力') }}</dt>
                <dd class="text-right text-text-primary">{{ floor2(result.postCapFirePower) }}</dd>
                <template v-if="manualAfterCapBonus !== 1">
                  <dt class="text-text-secondary">{{ t('Result.特効') }}</dt>
                  <dd class="text-right text-text-primary">× {{ manualAfterCapBonus }}</dd>
                </template>
                <template v-if="isCritical">
                  <dt class="text-text-secondary">{{ t('Result.クリティカル補正') }}</dt>
                  <dd class="text-right text-text-primary">× 1.50</dd>
                  <dt class="text-text-secondary">{{ t('Result.熟練度クリティカル補正') }}</dt>
                  <dd class="text-right text-text-primary">× {{ result.criticalBonus.toFixed(2) }}</dd>
                </template>
              </dl>
              <dl class="mt-1 grid grid-cols-[auto_auto] gap-x-4 border-t border-border-subtle pt-1">
                <dt class="text-text-secondary">{{ t('Result.最終攻撃力') }}</dt>
                <dd class="text-right text-text-primary">
                  {{ floor2(result.rows[index].isLandBase ? result.finalFirePowerForLandBase : result.finalFirePower) }}
                </dd>
                <dt class="text-text-secondary">{{ t('Common.装甲') }}</dt>
                <dd class="text-right text-text-primary">
                  {{ getTooltipArmorText(result.rows[index].enemy.actualArmor) }}
                </dd>
                <template v-if="ammo !== 1">
                  <dt class="text-text-secondary">{{ t('Result.弾薬補正値') }}</dt>
                  <dd class="text-right text-text-primary">× {{ ammo }}</dd>
                </template>
                <dt class="text-text-secondary">{{ t('Result.ダメージ幅') }}</dt>
                <dd class="text-right text-text-primary">
                  {{ getTooltipDamage(result.rows[index].isLandBase, result.rows[index].enemy.actualArmor) }}
                </dd>
              </dl>
            </div>
          </template>
        </FirepowerDamageTable>
      </div>
    </div>
  </div>
</template>
