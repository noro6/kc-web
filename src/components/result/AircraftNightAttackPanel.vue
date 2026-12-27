<script setup lang="ts">
import cloneDeep from 'lodash/cloneDeep';
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import Const from '@/classes/const';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type Fleet from '@/classes/fleet/fleet';
import Ship from '@/classes/fleet/ship';
import Item from '@/classes/item/item';
import SpecialAttack from '@/classes/specialAttack';
import { calculateNightAttack, type NightAttackRow } from '@/composables/nightAttackLogic';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import ShipTooltip from '@/components/fleet/ShipTooltip.vue';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiButton, UiNumberInput, UiSelect, UiSwitch, UiTooltip } from '@/components/ui';

interface Props {
  fleet: Fleet;
}

const props = defineProps<Props>();

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const settingStore = useSettingStore();

const AMMO_OPTIONS = [
  { value: '1', label: '～50%' },
  { value: '0.9', label: '45%' },
  { value: '0.8', label: '40%' },
  { value: '0.7', label: '35%' },
  { value: '0.6', label: '30%' },
  { value: '0.5', label: '25%' },
  { value: '0.4', label: '20%' },
  { value: '0.3', label: '15%' },
  { value: '0.2', label: '10%' },
  { value: '0.1', label: '5%' },
];

const NORMAL_ATTACK = { text: '通常', rate: [0], multiplier: 1 };

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const workingShips = shallowRef<Ship[]>([]);
const fullSlots = ref<number[][]>([]);
const maxSlots = ref<number[][]>([]);
const avgSlots = ref<number[][]>([]);
const minSlots = ref<number[][]>([]);

const selectedShipIndex = ref(0);
/** 選択中の夜襲 CI。候補の並びは装備や搭載数で変わるため、位置ではなく名称で保持する */
const specialText = ref(NORMAL_ATTACK.text);
const manualAfterCapBonus = ref(1);
const ammo = ref(1);
const isCritical = ref(false);
const defenseIndex = ref(0);

const pickerOpen = ref(false);
const pickerSlot = ref(0);

const defenseFleets = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.battleInfo.fleets.map((f, i) => ({
    label: f.nodeName ? `${t('Result.x戦目', { number: i + 1 })} (${f.nodeName})` : t('Result.x戦目', { number: i + 1 }),
    value: i,
    ships: f.enemies.filter((v) => v.data.id > 0),
  }));
});

const defenseSelectOptions = computed(() =>
  defenseFleets.value.map((d) => ({ value: String(d.value), label: d.label })),
);

const selectedShip = computed(() => workingShips.value[selectedShipIndex.value] ?? null);

const specials = computed(() => {
  const ship = selectedShip.value;
  if (!ship || ship.isEmpty) return [NORMAL_ATTACK];
  const list = SpecialAttack.getNightBattleSpecialAttackRate(ship, selectedShipIndex.value === 0);
  return [...list, NORMAL_ATTACK];
});

const specialOptions = computed(() =>
  specials.value.map((item) => ({
    value: item.text,
    label: `${item.text ? t(`Fleet.${item.text}`) : ''}${item.rate?.[0] ? ` ( ${Math.floor(item.rate[0] * 100)}% )` : ''}`,
  })),
);

function buildShipWithSlots(ship: Ship, slots: number[]): Ship {
  const items = ship.items.map((item, j) => new Item({ item, slot: slots[j] ?? 0 }));
  return new Ship({ ship, items });
}

watch(
  () => props.fleet,
  (fleet) => {
    const enabled = cloneDeep(fleet.ships).filter((v) => v.enabledAircraftNightAttack);
    fullSlots.value = enabled.map((s) => s.items.map((it) => it.fullSlot));
    maxSlots.value = enabled.map((s) => s.items.map((it) => it.maxSlot));
    avgSlots.value = enabled.map((s) => s.items.map((it) => (it.data.isPlane ? it.slotResult : it.fullSlot)));
    minSlots.value = enabled.map((s) => s.items.map((it) => it.minSlot));
    workingShips.value = enabled.map((s, idx) => buildShipWithSlots(s, avgSlots.value[idx] ?? []));
    selectedShipIndex.value = 0;
    defenseIndex.value = Math.max(0, defenseFleets.value.length - 1);
    specialText.value = NORMAL_ATTACK.text;
  },
  { immediate: true },
);

function selectShip(idx: number): void {
  selectedShipIndex.value = idx;
  const ship = workingShips.value[idx];
  const preset = avgSlots.value[idx];
  if (ship && !ship.isEmpty && preset) {
    const next = workingShips.value.slice();
    next[idx] = buildShipWithSlots(ship, preset);
    workingShips.value = next;
  }
}

function bulkSetSlots(slotMatrix: number[][]): void {
  const idx = selectedShipIndex.value;
  const ship = workingShips.value[idx];
  const preset = slotMatrix[idx];
  if (!ship || ship.isEmpty || !preset) return;
  const next = workingShips.value.slice();
  next[idx] = buildShipWithSlots(ship, preset);
  workingShips.value = next;
}

function updateItem(slotIdx: number, nextItem: Item): void {
  const idx = selectedShipIndex.value;
  const ship = workingShips.value[idx];
  if (!ship || ship.isEmpty) return;
  let updated: Ship;
  if (slotIdx === Const.EXPAND_SLOT_INDEX) {
    updated = new Ship({ ship, exItem: nextItem });
  } else {
    const items = ship.items.slice();
    items[slotIdx] = nextItem;
    updated = new Ship({ ship, items });
  }
  const next = workingShips.value.slice();
  next[idx] = updated;
  workingShips.value = next;
}

function openPicker(slotIdx: number): void {
  pickerSlot.value = slotIdx;
  pickerOpen.value = true;
}

function handleEquip(item: Item): void {
  const ship = selectedShip.value;
  if (!ship || ship.isEmpty) return;
  const master = item.data;
  const initialLevels = settingStore.setting.planeInitialLevels;
  const initData = initialLevels?.find((v) => v.id === master.apiTypeId);
  const level = initData?.level ?? 0;

  if (pickerSlot.value === Const.EXPAND_SLOT_INDEX) {
    updateItem(Const.EXPAND_SLOT_INDEX, new Item({ item: ship.exItem, master, remodel: item.remodel }));
    return;
  }
  const current = ship.items[pickerSlot.value];
  if (!current) return;
  const slotOverride = master.apiTypeId === 41 && ship.data.type2 === 90 ? 1 : undefined;
  updateItem(
    pickerSlot.value,
    new Item({ item: current, master, remodel: item.remodel, level, slot: slotOverride }),
  );
}

// 発動できなくなった CI は「通常」として計算する
const activeSpecial = computed(() => specials.value.find((v) => v.text === specialText.value) ?? NORMAL_ATTACK);

const result = computed(() => {
  const ship = selectedShip.value;
  const enemies = defenseFleets.value[defenseIndex.value]?.ships ?? [];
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

function floor2(value: number): number {
  return value ? Math.floor(100 * value) / 100 : 0;
}

function getEnemyName(name: string): string {
  if (name && needTrans.value) {
    return EnemyMaster.getSuffix(name).map((v) => (v ? t(v) : '')).join('');
  }
  return name || '';
}

function getDamageText(row: NightAttackRow): string {
  if (row.disabled) return '-';
  if (row.maxDamage === 0) return t('Result.割合ダメージ');
  if (row.minDamage === 0) return `${t('Result.割合ダメージ')} ~ ${row.maxDamage}`;
  return `${row.minDamage} ~ ${row.maxDamage}`;
}

function getDamageRangeForPower(power: number, armor: number): string {
  if (!power) return '-';
  const minArmor = floor2(armor * 0.7);
  const maxArmor = floor2(armor * 1.3 - 0.6);
  const maxDmg = Math.floor((power - minArmor) * ammo.value);
  const minDmg = Math.floor((power - maxArmor) * ammo.value);
  if (maxDmg <= 0) return t('Result.割合ダメージ');
  if (minDmg <= 0) return `${t('Result.割合ダメージ')} ~ ${maxDmg}`;
  return `${minDmg} ~ ${maxDmg}`;
}

function getRowClass(row: NightAttackRow): string {
  if (row.death >= 90) return 'bg-status-info-soft/60 hover:bg-status-info-soft';
  if (row.death + row.taiha >= 70) return 'bg-status-danger-soft/60 hover:bg-status-danger-soft';
  if (row.death + row.taiha + row.chuha >= 50) return 'bg-status-warning-soft/60 hover:bg-status-warning-soft';
  return 'hover:bg-subtle/40';
}
</script>

<template>
  <div class="flex flex-col gap-3 p-1">
    <div v-if="!workingShips.length" class="flex h-40 items-center justify-center rounded-md border border-dashed border-border-strong text-xs text-text-muted">
      -
    </div>

    <template v-else-if="selectedShip">
      <div class="rounded-md border border-border-subtle bg-elevated/40 p-2.5">
        <div class="mb-2 flex items-center gap-2 text-[11px] text-text-secondary">
          <span>{{ t('Fleet.艦娘選択') }}</span>
          <div class="h-px flex-1 bg-border-subtle"></div>
        </div>

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_8.5rem_11.5rem]">
          <!-- Ships & Items -->
          <div class="flex min-w-0 flex-col gap-2">
            <div class="flex gap-1 overflow-x-auto pb-0.5">
              <UiTooltip
                v-for="(ship, i) in workingShips"
                :key="i"
                :disabled="settingStore.setting.disabledShipTooltip"
                :delay-duration="settingStore.setting.popUpCount"
                side="bottom"
                align="start"
              >
                <button
                  type="button"
                  class="shrink-0 cursor-pointer rounded border p-0.5 transition-colors"
                  :class="i === selectedShipIndex
                    ? 'border-accent bg-accent-soft/50'
                    : 'border-transparent hover:bg-accent-soft/25'"
                  @click="selectShip(i)"
                >
                  <img :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)" alt="" class="h-[30px] w-[120px] object-contain" />
                </button>
                <template #content>
                  <ShipTooltip :ship="ship" :is-flagship="i === 0" />
                </template>
              </UiTooltip>
            </div>

            <div class="flex flex-col gap-0.5">
              <ItemSlotRow
                v-for="(item, j) in selectedShip.items"
                :key="j"
                :item="item"
                :index="j"
                :max-slot="99"
                :init-slot="selectedShip.data.slots[j]"
                :drag-slot="false"
                :bonus-status="selectedShip.getItemBonusDiff(j)"
                :item-parent="selectedShip"
                @select="openPicker(j)"
                @remove="updateItem(j, new Item())"
                @update:item="(next) => updateItem(j, next)"
              />
              <ItemSlotRow
                :item="selectedShip.exItem"
                :index="Const.EXPAND_SLOT_INDEX"
                is-expand-slot
                :is-released="true"
                :drag-slot="false"
                :bonus-status="selectedShip.getItemBonusDiff(Const.EXPAND_SLOT_INDEX)"
                :item-parent="selectedShip"
                @select="openPicker(Const.EXPAND_SLOT_INDEX)"
                @remove="updateItem(Const.EXPAND_SLOT_INDEX, new Item())"
                @update:item="(next) => updateItem(Const.EXPAND_SLOT_INDEX, next)"
              />
            </div>
          </div>

          <!-- Slot preset buttons -->
          <div class="flex flex-col justify-between gap-1.5 border-t border-border-subtle pt-2 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
            <div class="flex items-center gap-1 text-xs font-medium text-text-primary">
              <span>{{ t('Fleet.搭載数') }}</span>
              <UiTooltip :text="t('Fleet.最終戦闘までの撃墜数に応じて、搭載数を自動設定します。')">
                <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
              </UiTooltip>
            </div>
            <div class="grid grid-cols-4 gap-1.5 lg:grid-cols-1">
              <UiButton variant="secondary" size="sm" class="border-status-success/50 text-status-success" @click="bulkSetSlots(fullSlots)">
                {{ t('Fleet.満タン') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="border-accent/50 text-accent" @click="bulkSetSlots(maxSlots)">
                {{ t('Fleet.最大') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="border-status-warning/50 text-status-warning" @click="bulkSetSlots(avgSlots)">
                {{ t('Fleet.平均') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" class="border-status-danger/50 text-status-danger" @click="bulkSetSlots(minSlots)">
                {{ t('Fleet.最小') }}
              </UiButton>
            </div>
          </div>

          <!-- Night attack inputs -->
          <div class="flex flex-col gap-2 border-t border-border-subtle pt-2 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
            <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
              <span>{{ t('Result.夜襲CI') }}</span>
              <UiSelect
                :model-value="activeSpecial.text"
                :options="specialOptions"
                @update:model-value="(v) => { specialText = String(v); }"
              />
            </label>
            <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
              <span>{{ t('Result.特効') }}</span>
              <UiNumberInput
                v-model="manualAfterCapBonus"
                :min="0"
                :max="9999"
                :step="0.01"
                :integer="false"
                class="text-right tabular-nums"
              />
            </label>
            <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
              <span>{{ t('Result.残弾薬') }}</span>
              <UiSelect
                :model-value="String(ammo)"
                :options="AMMO_OPTIONS"
                @update:model-value="(v) => { ammo = Number(v); }"
              />
            </label>
            <UiSwitch v-model="isCritical" :label="t('Result.クリティカル')" />
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2 text-[11px] text-text-secondary">
        <span>{{ t('Result.計算結果') }}</span>
        <div class="h-px flex-1 bg-border-subtle"></div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex items-center gap-2">
          <span class="text-[11px] text-text-secondary">{{ t('Result.防御艦隊') }}</span>
          <div class="w-40">
            <UiSelect
              :model-value="String(defenseIndex)"
              :options="defenseSelectOptions"
              @update:model-value="(v) => { defenseIndex = Number(v); }"
            />
          </div>
        </div>
        <div class="flex items-center gap-1.5 text-[11px] tabular-nums">
          <span class="text-text-secondary">{{ t('Result.最終攻撃力') }}</span>
          <strong class="text-sm font-bold text-text-primary">{{ floor2(result?.finalFirePower ?? 0) }}</strong>
        </div>
      </div>

      <div v-if="result" class="max-h-[40vh] overflow-auto rounded-md border border-border-subtle">
        <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
          <thead class="sticky top-0 z-10 bg-subtle text-[10px] text-text-secondary">
            <tr class="border-b border-border-strong">
              <th class="px-2 py-1.5 text-left"></th>
              <th class="px-2 py-1.5">{{ t('Common.耐久') }}</th>
              <th class="px-2 py-1.5">{{ t('Common.装甲') }}</th>
              <th class="px-2 py-1.5">{{ t('Result.ダメージ幅') }}</th>
              <th class="px-2 py-1.5">{{ t('Result.撃沈率') }}</th>
              <th class="px-2 py-1.5">{{ t('Result.大破率') }}</th>
              <th class="px-2 py-1.5">{{ t('Result.中破率') }}</th>
            </tr>
          </thead>
          <tbody>
            <UiTooltip
              v-for="(row, i) in result.rows"
              :key="i"
              :disabled="row.disabled"
              :delay-duration="settingStore.setting.popUpCount"
              side="top"
              follow-cursor
              class="p-2.5"
            >
              <tr class="border-b border-border-subtle" :class="getRowClass(row)">
                <td class="px-2 py-0.5 text-left">
                  <div class="flex items-center gap-2">
                    <img :src="assetUrl(`img/ship/banner/${row.enemy.data.id}.png`)" alt="" class="h-[30px] w-[120px] shrink-0 object-contain" />
                    <div class="hidden min-w-0 sm:block">
                      <div class="text-[10px] leading-tight text-accent">id {{ row.enemy.data.id }}</div>
                      <div class="truncate text-xs text-text-primary">{{ getEnemyName(row.enemy.data.name) }}</div>
                    </div>
                  </div>
                </td>
                <td v-if="row.disabled" colspan="6" class="px-2 py-1 text-center text-text-muted">-</td>
                <template v-else>
                  <td class="px-2 py-1">{{ row.enemy.data.hp }}</td>
                  <td class="px-2 py-1">{{ row.enemy.actualArmor }}</td>
                  <td class="px-2 py-1">{{ getDamageText(row) }}</td>
                  <td v-if="row.death >= 100" colspan="3" class="px-2 py-1 text-center font-semibold text-status-danger">
                    {{ t('Result.確殺') }}
                  </td>
                  <template v-else>
                    <td class="px-2 py-1">{{ row.death }}%</td>
                    <td class="px-2 py-1">{{ row.taiha }}%</td>
                    <td class="px-2 py-1">{{ row.chuha }}%</td>
                  </template>
                </template>
              </tr>
              <template #content>
                <div class="flex min-w-48 flex-col text-[11px] font-normal tabular-nums">
                  <dl class="grid grid-cols-[auto_auto] gap-x-4">
                    <dt class="text-text-secondary">{{ t('Result.基本攻撃力') }}</dt>
                    <dd class="text-right text-text-primary">
                      {{ floor2(row.isLandBase ? result.baseFirePowerForLandBase : result.baseFirePower) }}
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
                      {{ floor2(row.isLandBase ? result.finalFirePowerForLandBase : result.finalFirePower) }}
                    </dd>
                    <dt class="text-text-secondary">{{ t('Common.装甲') }}</dt>
                    <dd class="text-right text-text-primary">
                      {{ floor2(row.enemy.actualArmor * 0.7) }} ~ {{ floor2(row.enemy.actualArmor * 1.3 - 0.6) }}
                    </dd>
                    <template v-if="ammo !== 1">
                      <dt class="text-text-secondary">{{ t('Result.弾薬補正値') }}</dt>
                      <dd class="text-right text-text-primary">× {{ ammo }}</dd>
                    </template>
                    <dt class="text-text-secondary">{{ t('Result.ダメージ幅') }}</dt>
                    <dd class="text-right text-text-primary">
                      {{ getDamageRangeForPower(row.isLandBase ? result.finalFirePowerForLandBase : result.finalFirePower, row.enemy.actualArmor) }}
                    </dd>
                  </dl>
                </div>
              </template>
            </UiTooltip>
          </tbody>
        </table>
      </div>

      <ItemPickerDialog
        v-model:open="pickerOpen"
        :parent="selectedShip"
        :slot-index="pickerSlot"
        :used-items="selectedShip.items"
        @equip="handleEquip"
      />
    </template>
  </div>
</template>
