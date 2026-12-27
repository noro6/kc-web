<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import Item from '@/classes/item/item';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import AirstrikeCalculatorPanel from './AirstrikeCalculatorPanel.vue';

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

const selectedShip = computed(() => enabledShips.value[selectedShipIndex.value] ?? null);
const items = computed<Item[]>(() => selectedShip.value?.items.filter((v) => v.fullSlot) ?? []);
const selectedItem = computed(() => items.value[selectedItemIndex.value] ?? new Item());

const battleFleets = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.battleInfo.fleets;
});

function selectShip(idx: number): void {
  selectedShipIndex.value = idx;
  const current = items.value[selectedItemIndex.value];
  if (!current || !current.fullSlot || !current.data.isAttacker) {
    const nextIdx = items.value.findIndex((v) => v.data.isAttacker);
    selectedItemIndex.value = nextIdx >= 0 ? nextIdx : 0;
  }
}

watch(enabledShips, (list) => {
  if (!list.length) {
    selectedShipIndex.value = 0;
    selectedItemIndex.value = 0;
    return;
  }
  const safeIdx = Math.min(selectedShipIndex.value, list.length - 1);
  selectShip(safeIdx);
}, { immediate: true });

function getShipName(master: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(master).map((v) => (v ? t(v) : '')).join('');
  }
  return master.name || '';
}

const hasBonusCard = computed(() => Boolean(
  selectedItem.value.attackerTorpedoBonus
  || selectedItem.value.crewBomberBonus
  || selectedItem.value.crewTorpedoBonus,
));
</script>

<template>
  <div class="flex flex-col gap-3 p-1">
    <div v-if="!enabledShips.length" class="flex h-40 items-center justify-center rounded-md border border-dashed border-border-strong text-xs text-text-muted">
      -
    </div>

    <template v-else>
      <div class="flex items-center gap-2 text-[11px] text-text-secondary">
        <span>{{ t('Result.攻撃機選択') }}</span>
        <div class="h-px flex-1 bg-border-subtle"></div>
      </div>

      <div class="grid grid-cols-1 gap-2 md:grid-cols-[auto_minmax(0,1fr)_auto]">
        <!-- Ships -->
        <div class="flex max-h-40 flex-row gap-1 overflow-auto md:flex-col">
          <button
            v-for="(ship, i) in enabledShips"
            :key="i"
            type="button"
            class="flex shrink-0 cursor-pointer items-center gap-1.5 rounded border p-1 text-left transition-colors"
            :class="i === selectedShipIndex
              ? 'border-accent bg-accent-soft/50'
              : 'border-transparent hover:bg-accent-soft/25'"
            @click="selectShip(i)"
          >
            <img :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)" :alt="getShipName(ship.data)" class="h-[30px] w-[120px] shrink-0 object-contain" />
            <div class="hidden min-w-0 pr-1 sm:block">
              <div class="text-[10px] leading-tight text-accent tabular-nums">Lv {{ ship.level }}</div>
              <div class="truncate text-[11px] text-text-primary">{{ getShipName(ship.data) }}</div>
            </div>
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
            @click="selectedItemIndex = i"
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
              <span v-if="item.crewTorpedoBonus || item.attackerTorpedoBonus" class="text-accent">
                (+{{ item.crewTorpedoBonus + item.attackerTorpedoBonus }})
              </span>
            </span>
            <span
              v-else-if="item.data.isAttacker"
              class="hidden shrink-0 items-center gap-1 text-[11px] tabular-nums sm:inline-flex"
            >
              <span class="text-text-muted">{{ t('Common.爆装') }}</span>
              <strong class="w-5 text-right text-text-primary">{{ item.data.bomber }}</strong>
              <span v-if="item.crewBomberBonus || item.attackerTorpedoBonus" class="text-accent">
                (+{{ item.crewBomberBonus + item.attackerTorpedoBonus }})
              </span>
            </span>
          </button>
        </div>

        <!-- Synergy bonus summary -->
        <div
          v-if="hasBonusCard"
          class="flex h-fit flex-col gap-1 rounded-md border border-border-subtle bg-elevated p-2.5 text-[11px] tabular-nums"
        >
          <div v-if="selectedItem.attackerTorpedoBonus" class="flex items-center justify-between gap-3">
            <span class="text-text-secondary">{{ t('Result.装備シナジーボーナス') }}</span>
            <strong class="text-accent">+ {{ selectedItem.attackerTorpedoBonus }}</strong>
          </div>
          <div v-if="selectedItem.data.isTorpedoAttacker && selectedItem.crewTorpedoBonus" class="flex items-center justify-between gap-3">
            <span class="text-text-secondary">{{ t('Result.熟練甲板要員ボーナス') }}</span>
            <strong class="text-accent">+ {{ selectedItem.crewTorpedoBonus }}</strong>
          </div>
          <div v-else-if="selectedItem.data.isAttacker && selectedItem.crewBomberBonus" class="flex items-center justify-between gap-3">
            <span class="text-text-secondary">{{ t('Result.熟練甲板要員ボーナス') }}</span>
            <strong class="text-accent">+ {{ selectedItem.crewBomberBonus }}</strong>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2 text-[11px] text-text-secondary">
        <span>{{ t('Result.航空戦火力計算機') }}</span>
        <div class="h-px flex-1 bg-border-subtle"></div>
      </div>

      <!-- 残機数分布は全戦闘終了後の値で、選んだ防御艦隊の時点とは一致しないため使わない -->
      <AirstrikeCalculatorPanel
        v-if="selectedShip"
        :attacker="selectedShip"
        :item="selectedItem"
        :battle-fleets="battleFleets"
        disable-distribution
      />
    </template>
  </div>
</template>
