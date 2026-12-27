<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { summarizeDamageDistribution } from '@/classes/aerialCombat/airstrikeDamage';
import AerialFirePowerCalculator, { type FirePowerCalcArgs } from '@/classes/aerialCombat/powerCalculator';
import CommonCalc from '@/classes/commonCalc';
import { FLEET_TYPE } from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import Item from '@/classes/item/item';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import { UiNumberInput, UiSelect, UiSwitch } from '@/components/ui';

interface Props {
  fleet: Fleet;
}

const props = defineProps<Props>();

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const enabledShips = computed<Ship[]>(() => props.fleet.ships.filter((v) => v.items.some((w) => w.data.isAttacker)));

const selectedShipIndex = ref(0);
const selectedItemIndex = ref(0);
const slot = ref(18);
const torpedoMultiplier1 = ref(true);
const torpedoMultiplier2 = ref(true);
const isCritical = ref(false);
const defenseIndex = ref(0);

const selectedShip = computed(() => enabledShips.value[selectedShipIndex.value] ?? null);
const items = computed<Item[]>(() => selectedShip.value?.items.filter((v) => v.fullSlot) ?? []);
const selectedItem = computed(() => items.value[selectedItemIndex.value] ?? new Item());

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

function selectItem(idx: number): void {
  selectedItemIndex.value = idx;
  const item = items.value[idx];
  slot.value = item?.slot ?? 0;
}

function selectShip(idx: number): void {
  selectedShipIndex.value = idx;
  const current = items.value[selectedItemIndex.value];
  if (!current || !current.fullSlot || !current.data.isAttacker) {
    const nextIdx = items.value.findIndex((v) => v.data.isAttacker);
    selectItem(nextIdx >= 0 ? nextIdx : 0);
  } else {
    selectItem(selectedItemIndex.value);
  }
}

watch(enabledShips, (list) => {
  if (!list.length) {
    selectedShipIndex.value = 0;
    selectedItemIndex.value = 0;
    return;
  }
  selectShip(Math.min(selectedShipIndex.value, list.length - 1));
}, { immediate: true });

watch(defenseFleets, (list) => {
  if (defenseIndex.value >= list.length) {
    defenseIndex.value = Math.max(0, list.length - 1);
  }
}, { immediate: true });

const multipliers = computed<number[]>(() => {
  if (selectedItem.value.data.isTorpedoAttacker) {
    const list: number[] = [];
    if (torpedoMultiplier1.value) list.push(0.8);
    if (torpedoMultiplier2.value) list.push(1.5);
    return list;
  }
  return [1];
});

const calculation = computed(() => {
  const args: FirePowerCalcArgs = {
    item: selectedItem.value,
    slot: slot.value,
    defense: new Enemy(),
    isAirbaseMode: false,
    isCritical: isCritical.value,
    isUnion: false,
    fleetType: FLEET_TYPE.SINGLE,
    criticalBonus: 1,
    contactBonus: 1,
    unionBonus: 1,
    rikuteiBonus: 1,
    manualAfterCapBonus: 1,
    multipliers: multipliers.value,
  };

  const powers = AerialFirePowerCalculator.getAirstrikeSupportPower(
    selectedItem.value,
    slot.value,
    args,
    false,
    1,
  );
  const powerTexts = powers.map((v, i) => `${Math.floor(100 * v.power) / 100} (x${args.multipliers[i]})`);

  const targetFleet = defenseFleets.value[defenseIndex.value];
  if (!targetFleet || !multipliers.value.length) {
    return { powerTexts, rows: [] };
  }

  const rows = targetFleet.ships.map((enemy) => {
    const dist = CommonCalc.getDamageDistribution(powers, enemy.actualArmor, 1, enemy.data.hp, true);
    const summary = summarizeDamageDistribution(dist, enemy.data.hp);
    let damage = `${summary.minDamage} ~ ${summary.maxDamage}`;
    if (summary.minDamage === 0) damage = `${t('Result.割合ダメージ')} ~ ${summary.maxDamage}`;
    if (summary.maxDamage === 0) damage = t('Result.割合ダメージ');
    if (slot.value <= 0 || (selectedItem.value.data.torpedo <= 0 && selectedItem.value.data.bomber <= 0)) {
      damage = '';
    }
    return {
      enemy,
      damage,
      death: summary.death,
      taiha: summary.taiha,
      chuha: summary.chuha,
      disabledASW: enemy.isSubmarine,
    };
  });

  return { powerTexts, rows };
});

function getEnemyName(name: string): string {
  if (name && needTrans.value) {
    return EnemyMaster.getSuffix(name).map((v) => (v ? t(v) : '')).join('');
  }
  return name || '';
}

function getRowClass(death: number, taiha: number, chuha: number): string {
  if (death >= 90) return 'bg-status-info-soft/60 hover:bg-status-info-soft';
  if (death + taiha >= 70) return 'bg-status-danger-soft/60 hover:bg-status-danger-soft';
  if (death + taiha + chuha >= 50) return 'bg-status-warning-soft/60 hover:bg-status-warning-soft';
  return 'hover:bg-subtle/40';
}
</script>

<template>
  <div class="flex flex-col gap-3 p-1">
    <div class="flex items-center gap-2 text-[11px] text-text-secondary">
      <span>{{ t('Result.攻撃機選択') }}</span>
      <div class="h-px flex-1 bg-border-subtle"></div>
    </div>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_13rem]">
      <div class="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
        <!-- Ships -->
        <div class="flex max-h-44 flex-col gap-0.5 overflow-y-auto">
          <button
            v-for="(ship, i) in enabledShips"
            :key="i"
            type="button"
            class="cursor-pointer rounded border p-0.5 transition-colors"
            :class="i === selectedShipIndex
              ? 'border-accent bg-accent-soft/50'
              : 'border-transparent hover:bg-accent-soft/25'"
            @click="selectShip(i)"
          >
            <img :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)" alt="" class="h-[30px] w-[120px] object-contain" />
          </button>
        </div>

        <!-- Slots -->
        <div class="flex max-h-44 flex-col gap-0.5 overflow-y-auto">
          <button
            v-for="(item, i) in items"
            :key="i"
            type="button"
            class="flex cursor-pointer items-center gap-1.5 rounded border px-1.5 py-0.5 text-left text-xs transition-colors"
            :class="i === selectedItemIndex
              ? 'border-accent bg-accent-soft/50'
              : 'border-transparent hover:bg-accent-soft/25'"
            @click="selectItem(i)"
          >
            <span class="w-5 shrink-0 text-right text-[11px] text-text-secondary tabular-nums">{{ item.fullSlot }}</span>
            <img :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)" alt="" class="h-6 w-6 shrink-0 object-contain" />
            <span class="min-w-0 flex-1 truncate text-[11px] text-text-primary">
              {{ needTrans ? t(item.data.name) : item.data.name }}
            </span>
            <span
              v-if="item.data.isTorpedoAttacker"
              class="hidden shrink-0 items-center gap-1 text-[11px] tabular-nums sm:inline-flex"
            >
              <span class="text-text-muted">{{ t('Common.雷装') }}</span>
              <strong class="w-5 text-right text-text-primary">{{ item.data.torpedo }}</strong>
            </span>
            <span
              v-else-if="item.data.isAttacker"
              class="hidden shrink-0 items-center gap-1 text-[11px] tabular-nums sm:inline-flex"
            >
              <span class="text-text-muted">{{ t('Common.爆装') }}</span>
              <strong class="w-5 text-right text-text-primary">{{ item.data.bomber }}</strong>
            </span>
          </button>
        </div>
      </div>

      <!-- Parameters -->
      <div class="flex flex-col gap-2.5 border-t border-border-subtle pt-2 md:border-l md:border-t-0 md:pl-3 md:pt-0">
        <label class="flex flex-col gap-0.5 text-[10px] text-text-secondary">
          <span>{{ t('Result.搭載数') }}</span>
          <UiNumberInput v-model="slot" :min="0" :max="999" class="text-right tabular-nums" />
        </label>

        <UiSwitch v-model="isCritical" :label="t('Result.クリティカル')" />

        <div v-if="selectedItem.data.isTorpedoAttacker" class="flex flex-wrap items-center gap-3 text-[11px]">
          <label class="inline-flex cursor-pointer items-center gap-1.5" :class="!multipliers.length ? 'text-status-danger' : 'text-text-primary'">
            <input v-model="torpedoMultiplier1" type="checkbox" class="accent-accent" />
            <span>{{ t('Result.倍率x', { number: 0.8 }) }}</span>
          </label>
          <label class="inline-flex cursor-pointer items-center gap-1.5" :class="!multipliers.length ? 'text-status-danger' : 'text-text-primary'">
            <input v-model="torpedoMultiplier2" type="checkbox" class="accent-accent" />
            <span>{{ t('Result.倍率x', { number: 1.5 }) }}</span>
          </label>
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
      <div class="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
        <span class="text-text-secondary">{{ t('Result.航空支援火力') }}</span>
        <strong v-for="(p, i) in calculation.powerTexts" :key="i" class="text-text-primary">{{ p }}</strong>
      </div>
    </div>

    <div class="max-h-[40vh] overflow-auto rounded-md border border-border-subtle">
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
          <tr
            v-for="(row, i) in calculation.rows"
            :key="i"
            class="border-b border-border-subtle"
            :class="getRowClass(row.death, row.taiha, row.chuha)"
          >
            <td class="px-2 py-0.5 text-left">
              <div class="flex items-center gap-2">
                <img :src="assetUrl(`img/ship/banner/${row.enemy.data.id}.png`)" alt="" class="h-[30px] w-[120px] shrink-0 object-contain" />
                <div class="hidden min-w-0 sm:block">
                  <div class="text-[10px] leading-tight text-accent">id {{ row.enemy.data.id }}</div>
                  <div class="truncate text-xs text-text-primary">{{ getEnemyName(row.enemy.data.name) }}</div>
                </div>
              </div>
            </td>
            <td v-if="row.disabledASW" colspan="6" class="px-2 py-1 text-center text-text-muted">
              {{ t('Result.対潜支援火力計算機で確認してください') }}
            </td>
            <template v-else>
              <td class="px-2 py-1">{{ row.enemy.data.hp }}</td>
              <td class="px-2 py-1">{{ row.enemy.actualArmor }}</td>
              <td class="px-2 py-1">{{ row.damage }}</td>
              <td v-if="row.death >= 100" colspan="3" class="px-2 py-1 text-center font-semibold text-status-danger">
                {{ t('Result.確殺') }}
              </td>
              <template v-else>
                <td class="px-2 py-1">{{ row.damage ? `${row.death}%` : '' }}</td>
                <td class="px-2 py-1">{{ row.damage ? `${row.taiha}%` : '' }}</td>
                <td class="px-2 py-1">{{ row.damage ? `${row.chuha}%` : '' }}</td>
              </template>
            </template>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
