<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { summarizeDamageDistribution } from '@/classes/aerialCombat/airstrikeDamage';
import AerialFirePowerCalculator from '@/classes/aerialCombat/powerCalculator';
import CommonCalc from '@/classes/commonCalc';
import Const, { SHIP_TYPE } from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import type Item from '@/classes/item/item';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { UiNumberInput, UiSwitch } from '@/components/ui';

interface Props {
  fleet: Fleet;
}

const props = defineProps<Props>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const enemies = computed<Enemy[]>(() => {
  const list: Enemy[] = [];
  for (let i = 0; i < masterStore.enemies.length; i += 1) {
    const enemy = masterStore.enemies[i];
    if (enemy.type === SHIP_TYPE.SS || enemy.type === SHIP_TYPE.SSV) {
      list.push(Enemy.createEnemyFromMaster(enemy, false, masterStore.items));
    }
  }
  return list;
});

const enabledShips = computed<Ship[]>(() => props.fleet.ships.filter((v) => v.items.some((w) => w.fullSlot)));

const displayPrincess = ref(false);
const selectedShipIndex = ref(0);
const selectedItemIndex = ref(0);
const slot = ref(18);
const asw = ref(10);
const armorDeBuff = ref(0);
const isCritical = ref(false);

const selectedShip = computed(() => enabledShips.value[selectedShipIndex.value] ?? null);
const items = computed<Item[]>(() => selectedShip.value?.items.filter((v) => v.fullSlot) ?? []);
const selectedItem = computed(() => items.value[selectedItemIndex.value] ?? null);

const isManualItem = computed(() => {
  const item = selectedItem.value;
  if (!item) return true;
  return item.fullSlot !== slot.value || item.data.asw !== asw.value;
});

function selectItem(idx: number): void {
  selectedItemIndex.value = idx;
  const item = items.value[idx];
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
  const current = items.value[selectedItemIndex.value];
  if (!current || !current.fullSlot || !Const.ENABLED_ASW_SUPPORT.includes(current.data.apiTypeId)) {
    const nextIdx = items.value.findIndex((v) => Const.ENABLED_ASW_SUPPORT.includes(v.data.apiTypeId));
    selectItem(nextIdx >= 0 ? nextIdx : 0);
  } else {
    selectItem(selectedItemIndex.value);
  }
  const ship = enabledShips.value[idx];
  armorDeBuff.value = ship ? Math.round(1000 * ship.getAswArmorDeBuff()) / 1000 : 0;
}

watch(enabledShips, (list) => {
  if (!list.length) {
    selectedShipIndex.value = 0;
    selectedItemIndex.value = 0;
    return;
  }
  selectShip(Math.min(selectedShipIndex.value, list.length - 1));
}, { immediate: true });

const displayEnemies = computed(() => (
  displayPrincess.value ? enemies.value : enemies.value.filter((v) => v.data.id <= 1600)
));

const calculation = computed(() => {
  const powers = AerialFirePowerCalculator.getAswSupportFirePowers(asw.value, slot.value, isCritical.value);
  const powerTexts = powers.map((v) => `${Math.floor(100 * v.power) / 100}(${100 * v.rate}%)`);
  const debuff = Math.min(armorDeBuff.value, 0);

  const rows = displayEnemies.value.map((enemy) => {
    const armor = Math.max(enemy.actualArmor + debuff, 1);
    const dist = CommonCalc.getDamageDistribution(powers, armor, 1, enemy.data.hp, true);
    const summary = summarizeDamageDistribution(dist, enemy.data.hp);
    let damage = `${summary.minDamage} ~ ${summary.maxDamage}`;
    if (summary.minDamage === 0) damage = `${t('Result.割合ダメージ')} ~ ${summary.maxDamage}`;
    if (summary.maxDamage === 0) damage = t('Result.割合ダメージ');
    if (slot.value <= 0 || asw.value <= 0) damage = '';
    return {
      enemy,
      damage,
      death: summary.death,
      taiha: summary.taiha,
      chuha: summary.chuha,
    };
  });

  if (!displayPrincess.value) {
    rows.sort((a, b) => {
      if (a.enemy.data.armor !== b.enemy.data.armor) {
        return a.enemy.data.armor - b.enemy.data.armor;
      }
      return b.enemy.data.hp - a.enemy.data.hp;
    });
  }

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

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_14rem]">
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
              ? (isManualItem ? 'border-status-warning bg-status-warning-soft/50' : 'border-accent bg-accent-soft/50')
              : 'border-transparent hover:bg-accent-soft/25'"
            @click="selectItem(i)"
          >
            <span class="w-5 shrink-0 text-right text-[11px] text-text-secondary tabular-nums">{{ item.fullSlot }}</span>
            <img :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)" alt="" class="h-6 w-6 shrink-0 object-contain" />
            <span class="min-w-0 flex-1 truncate text-[11px] text-text-primary">
              {{ needTrans ? t(item.data.name) : item.data.name }}
            </span>
            <span class="shrink-0 text-[10px] text-text-muted">{{ t('Common.対潜') }}</span>
            <strong class="w-5 shrink-0 text-right text-[11px] text-text-primary tabular-nums">{{ item.data.asw }}</strong>
          </button>
        </div>
      </div>

      <!-- Inputs -->
      <div class="flex flex-col gap-2 border-t border-border-subtle pt-2 md:border-l md:border-t-0 md:pl-3 md:pt-0">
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

    <div class="flex items-center gap-2 text-[11px] text-text-secondary">
      <span>{{ t('Result.計算結果') }}</span>
      <div class="h-px flex-1 bg-border-subtle"></div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
      <UiSwitch v-model="displayPrincess" :label="t('Result.姫級表示')" />
      <div class="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
        <span class="text-text-secondary">{{ t('Result.対潜火力(確率)') }}</span>
        <strong v-for="(p, i) in calculation.powerTexts" :key="i" class="text-text-primary">{{ p }}</strong>
      </div>
    </div>

    <div class="max-h-[38vh] overflow-auto rounded-md border border-border-subtle">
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
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
