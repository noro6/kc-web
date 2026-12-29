<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconSync from '~icons/mdi/sync';
import { FLEET_TYPE } from '@/classes/const';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import Item from '@/classes/item/item';
import {
  AMMO_OPTIONS,
  CONTACT_OPTIONS,
  floor2,
  formatDamageRange,
  formatPowerList,
  getAirstrikeSummaryPowers,
  getItemBattleHistogram,
  getItemSlotPresets,
} from '@/composables/fleetFirepowerLogic';
import {
  calculateAirstrikeRows,
  createAirstrikeItem,
  getCriticalBonus,
  histogramToSlotDist,
  type AirstrikeOptions,
} from '@/classes/aerialCombat/airstrikeDamage';
import { useBattleDefenseSelect } from '@/composables/useBattleDefenseSelect';
import AirstrikeTermsTooltip from '@/components/airbase/AirstrikeTermsTooltip.vue';
import { UiBadge, UiButton, UiNumberInput, UiSelect, UiSwitch, UiTooltip } from '@/components/ui';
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
const remodel = ref(0);
const manualSlot = ref(0);
const useResult = ref(true);
const contactBonus = ref(1);
const afterCapBonus = ref(1);
const ammoRate = ref(1);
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

function syncItemParams(item: Item | undefined): void {
  remodel.value = item?.remodel ?? 0;
  manualSlot.value = item?.fullSlot ?? 0;
}

function selectItem(idx: number): void {
  selectedItemIndex.value = idx;
  syncItemParams(slotEntries.value[idx]?.item);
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
  () => [selectedItem.value.data.id, selectedItem.value.remodel, selectedItem.value.fullSlot],
  () => syncItemParams(selectedItem.value),
  { immediate: true },
);

const resultDist = computed(() => histogramToSlotDist(getItemBattleHistogram(selectedItem.value, activeDefenseIndex.value)));
const enabledDist = computed(() => resultDist.value.length > 0);
const slotDist = computed(() => (
  enabledDist.value && useResult.value ? resultDist.value : [{ slot: manualSlot.value, rate: 1 }]
));
const minSlot = computed(() => slotDist.value[0].slot);
const maxSlot = computed(() => slotDist.value[slotDist.value.length - 1].slot);

const isManualItem = computed(() => (
  selectedItem.value.remodel !== remodel.value
  || (enabledDist.value ? !useResult.value : selectedItem.value.fullSlot !== manualSlot.value)
));

function resetItemParams(): void {
  syncItemParams(selectedItem.value);
  useResult.value = true;
}

function applySlotPreset(mode: 'full' | 'max' | 'avg' | 'min'): void {
  useResult.value = false;
  const presets = getItemSlotPresets(selectedItem.value, activeDefenseIndex.value);
  manualSlot.value = presets[mode];
}

const calcItem = computed(() => createAirstrikeItem(selectedItem.value, manualSlot.value, remodel.value));
const criticalBonus = computed(() => (
  selectedShip.value ? getCriticalBonus(selectedShip.value, calcItem.value) : 1
));

const options = computed<AirstrikeOptions>(() => ({
  attacker: selectedShip.value ?? props.fleet.ships[0],
  item: calcItem.value,
  isUnion: defenseFleet.value?.isUnion ?? false,
  fleetType: FLEET_TYPE.SINGLE,
  isCritical: isCritical.value,
  contactBonus: contactBonus.value,
  rikuteiBonus: 1,
  manualAfterCapBonus: afterCapBonus.value,
  ammoRate: ammoRate.value,
}));

const summarySlot = computed(() => (
  enabledDist.value && useResult.value
    ? getItemSlotPresets(selectedItem.value, activeDefenseIndex.value).avg
    : manualSlot.value
));

const summaryPowers = computed(() => (
  selectedShip.value ? getAirstrikeSummaryPowers(options.value, summarySlot.value) : []
));

const slotOptions = computed<SelectorSlotItem[]>(() => {
  const ship = selectedShip.value;
  return slotEntries.value.map(({ item, rawSlotIndex }, idx) => {
    let preview = '';
    if (ship && item.data.isAttacker && item.fullSlot > 0) {
      const slotItem = createAirstrikeItem(item, item.fullSlot, item.remodel);
      const slotOpts: AirstrikeOptions = {
        attacker: ship,
        item: slotItem,
        isUnion: defenseFleet.value?.isUnion ?? false,
        fleetType: FLEET_TYPE.SINGLE,
        isCritical: isCritical.value,
        contactBonus: contactBonus.value,
        rikuteiBonus: 1,
        manualAfterCapBonus: afterCapBonus.value,
        ammoRate: ammoRate.value,
      };
      preview = formatPowerList(getAirstrikeSummaryPowers(slotOpts, item.fullSlot).map((p) => p.finalPower));
    }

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
      statBonus: isTorpedo
        ? item.crewTorpedoBonus + item.attackerTorpedoBonus
        : (isAttacker ? item.crewBomberBonus + item.attackerTorpedoBonus : 0),
      powerPreview: preview,
      isManual: idx === selectedItemIndex.value && isManualItem.value,
    };
  });
});

const hasBonusCard = computed(() => Boolean(
  selectedItem.value.attackerTorpedoBonus
  || selectedItem.value.crewBomberBonus
  || selectedItem.value.crewTorpedoBonus,
));

const airstrikeRows = computed(() => {
  if (!selectedShip.value) return [];
  const enemies = defenseFleet.value?.ships ?? [];
  return calculateAirstrikeRows(options.value, slotDist.value, enemies);
});

const tableRows = computed<FirepowerDamageTableRow[]>(() => {
  const proportional = t('Result.割合ダメージ');
  return airstrikeRows.value.map((row, i) => {
    const enemy = defenseFleet.value?.ships[i];
    const isNormal = row.status === 'normal';
    const damageText = isNormal
      ? (row.maxDamage === 0
        ? (maxSlot.value > 0 ? proportional : '')
        : formatDamageRange(row.minDamage, row.maxDamage, proportional, { minZeroAsZero: minSlot.value <= 0 }))
      : '';
    return {
      key: `${row.defense.data.id}-${i}`,
      enemy: enemy ?? (row.defense as never),
      hp: row.defense.hp,
      armor: row.defense.actualArmor,
      status: row.status === 'disabledAsw' ? 'disabledAsw' : (isNormal ? 'normal' : 'empty'),
      damageText,
      death: row.death,
      taiha: row.taiha,
      chuha: row.chuha,
      tooltipDisabled: !isNormal,
    };
  });
});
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
      <!-- Left pane: selector, bonuses, presets, parameters -->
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

          <div
            v-if="hasBonusCard"
            class="flex flex-col gap-1 rounded border border-border-subtle bg-surface px-2 py-1.5 text-[10px] tabular-nums"
          >
            <div v-if="selectedItem.attackerTorpedoBonus" class="flex items-center justify-between gap-2">
              <span class="text-text-secondary">{{ t('Result.装備シナジーボーナス') }}</span>
              <strong class="text-accent">+ {{ selectedItem.attackerTorpedoBonus }}</strong>
            </div>
            <div v-if="selectedItem.data.isTorpedoAttacker && selectedItem.crewTorpedoBonus" class="flex items-center justify-between gap-2">
              <span class="text-text-secondary">{{ t('Result.熟練甲板要員ボーナス') }}</span>
              <strong class="text-accent">+ {{ selectedItem.crewTorpedoBonus }}</strong>
            </div>
            <div v-else-if="selectedItem.data.isAttacker && selectedItem.crewBomberBonus" class="flex items-center justify-between gap-2">
              <span class="text-text-secondary">{{ t('Result.熟練甲板要員ボーナス') }}</span>
              <strong class="text-accent">+ {{ selectedItem.crewBomberBonus }}</strong>
            </div>
          </div>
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
                @click="resetItemParams"
              >
                <IconSync class="h-3 w-3" />
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2 text-[10px] text-text-secondary">
            <label class="flex flex-col gap-0.5">
              <span>{{ t('Common.改修値') }}</span>
              <UiNumberInput v-model="remodel" :min="0" :max="10" class="text-right tabular-nums" />
            </label>
            <label class="flex flex-col gap-0.5">
              <span>{{ t('Result.搭載数') }}</span>
              <UiNumberInput
                v-model="manualSlot"
                :min="0"
                :max="999"
                :disabled="enabledDist && useResult"
                class="text-right tabular-nums"
              />
            </label>
          </div>

          <!-- Slot presets -->
          <div class="flex flex-col gap-1">
            <div class="flex items-center gap-1 text-[10px] text-text-secondary">
              <span>{{ t('Fleet.搭載数') }}</span>
              <UiTooltip :text="t('Result.選択中の戦闘の撃墜数に応じて、搭載数を自動設定します。')">
                <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
              </UiTooltip>
            </div>
            <div class="grid grid-cols-4 gap-1">
              <UiButton variant="secondary" size="sm" class="h-7 border-status-success/50 px-1 text-[11px] text-status-success" @click="applySlotPreset('full')">
                {{ t('Fleet.満タン') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="h-7 border-accent/50 px-1 text-[11px] text-accent" @click="applySlotPreset('max')">
                {{ t('Fleet.最大') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="h-7 border-status-warning/50 px-1 text-[11px] text-status-warning" @click="applySlotPreset('avg')">
                {{ t('Fleet.平均') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="h-7 border-status-danger/50 px-1 text-[11px] text-status-danger" @click="applySlotPreset('min')">
                {{ t('Fleet.最小') }}
              </UiButton>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2 text-[10px] text-text-secondary">
            <label class="flex flex-col gap-0.5">
              <span>{{ t('Fleet.触接') }}</span>
              <UiSelect
                :model-value="String(contactBonus)"
                :options="[...CONTACT_OPTIONS]"
                @update:model-value="(v) => { contactBonus = Number(v); }"
              />
            </label>
            <label class="flex flex-col gap-0.5">
              <span>{{ t('Result.残弾薬') }}</span>
              <UiSelect
                :model-value="String(ammoRate)"
                :options="[...AMMO_OPTIONS]"
                @update:model-value="(v) => { ammoRate = Number(v); }"
              />
            </label>
          </div>

          <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
            <span class="inline-flex items-center gap-1">
              {{ t('Result.特効') }}
              <UiTooltip :text="t('Result.キャップ後火力に適用される倍率です。')">
                <IconHelpCircleOutline class="h-3 w-3 text-text-muted" />
              </UiTooltip>
            </span>
            <div class="flex items-center gap-1">
              <UiNumberInput
                v-model="afterCapBonus"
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
                @click="afterCapBonus = 1"
              >
                <IconSync class="h-3.5 w-3.5" />
              </button>
            </div>
          </label>

          <div v-if="enabledDist" class="inline-flex items-center gap-1">
            <UiSwitch v-model="useResult" :label="t('Result.残機数分布を利用')" />
            <UiTooltip class="max-w-72">
              <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
              <template #content>
                <p>{{ t('Result.対空砲火により撃墜される機数の確率分布を利用して計算します。') }}</p>
                <p>{{ t('Result.搭載数を固定してダメージを確認したい場合はチェックを外してください。') }}</p>
              </template>
            </UiTooltip>
          </div>

          <div class="inline-flex items-center gap-1">
            <UiSwitch v-model="isCritical" :label="t('Result.クリティカル')" />
            <UiTooltip class="max-w-72">
              <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
              <template #content>
                <p>{{ t('Result.クリティカル発生時のダメージを表示します。') }}</p>
                <p class="tabular-nums">
                  {{ t('Result.クリティカル補正') }}(×1.50) × {{ t('Result.熟練度クリティカル補正') }}(×{{ criticalBonus.toFixed(2) }})
                </p>
              </template>
            </UiTooltip>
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
            <span class="text-text-secondary">{{ t('Result.最終攻撃力') }}</span>
            <template v-if="summaryPowers.length">
              <UiBadge
                v-for="(p, i) in summaryPowers"
                :key="i"
                variant="accent"
                size="sm"
                class="text-xs font-bold"
              >
                {{ floor2(p.finalPower) }}
                <span class="text-[10px] font-normal text-text-secondary">(×{{ p.typeMultiplier }})</span>
              </UiBadge>
            </template>
            <span v-else class="text-text-muted">-</span>
          </div>
        </div>

        <FirepowerDamageTable :rows="tableRows">
          <template #tooltip="{ index }">
            <AirstrikeTermsTooltip
              v-if="airstrikeRows[index]"
              :options="options"
              :defense="airstrikeRows[index].defense"
              :min-slot="minSlot"
              :max-slot="maxSlot"
            />
          </template>
        </FirepowerDamageTable>
      </div>
    </div>
  </div>
</template>
