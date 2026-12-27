<script setup lang="ts">
import sum from 'lodash/sum';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import SpecialAttack from '@/classes/specialAttack';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';

interface Props {
  ship: Ship;
  fleetRosCorr?: number;
  isFlagship?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  fleetRosCorr: 0,
  isFlagship: false,
});

const { t, locale } = useI18n();
const settingStore = useSettingStore();
const masterStore = useMasterStore();
const airCalcStore = useAirCalcStore();

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getShipName(master: ShipMaster): string {
  if (!master.id) return '';
  if (needTrans.value) {
    return ShipMaster.getSuffix(master).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return master.name || '';
}

function formatBonus(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

const shipTypeText = computed(() => {
  const found = Const.SHIP_TYPES_FORMAL.find((v) => v.type === props.ship.data.type);
  return found ? t(`SType.${found.text}`) : '';
});

const buffHP = computed(() => {
  const s = props.ship;
  const baseHP = s.level > 99 ? s.data.hp2 : s.data.hp;
  return s.hp - baseHP;
});

const buffLuck = computed(() => props.ship.luck - props.ship.data.luck);
const buffSpeed = computed(() => (props.ship.speed - props.ship.data.speed) / 5);
const rangeBonus = computed(() => props.ship.itemBonusStatus.range ?? 0);

const speedText = computed(() => {
  const s = props.ship.speed;
  if (s <= 5) return t('Fleet.低速');
  if (s <= 10) return t('Fleet.高速');
  if (s <= 15) return t('Fleet.高速+');
  return t('Fleet.最速');
});

const rangeText = computed(() => {
  const key = RANGE_TEXT[props.ship.displayStatus.range];
  return key ? t(`Common.${key}`) : '－';
});

const dayBattleFirePower = computed(() => {
  const manager = airCalcStore.calcManager;
  const lastBattle = manager.battleInfo.fleets[manager.battleInfo.fleets.length - 1];
  if (lastBattle) {
    return Math.floor(Ship.getDayBattleFirePower(props.ship, manager.fleetInfo.fleetType, lastBattle.isUnion));
  }
  return Math.floor(props.ship.baseDayBattleFirePower);
});

const firepowerTiles = computed(() => [
  { label: t('Common.砲戦火力'), value: dayBattleFirePower.value },
  { label: t('Common.夜戦火力'), value: Math.floor(props.ship.nightBattleFirePower) },
  { label: t('Common.支援火力'), value: props.ship.supportFirePower },
]);

const statusEntries = computed(() => {
  const s = props.ship;
  const b = s.itemBonusStatus;
  return [
    { label: t('Common.耐久'), value: `${s.hp}`, bonus: buffHP.value, manual: true },
    { label: t('Common.装甲'), value: `${s.displayStatus.armor}`, bonus: b.armor ?? 0 },
    { label: t('Common.火力'), value: `${s.displayStatus.firePower}`, bonus: b.firePower ?? 0 },
    { label: t('Common.雷装'), value: `${s.displayStatus.torpedo}`, bonus: b.torpedo ?? 0 },
    { label: t('Common.対空'), value: `${s.displayStatus.antiAir}`, bonus: b.antiAir ?? 0 },
    { label: t('Common.回避'), value: `${s.displayStatus.avoid}`, bonus: b.avoid ?? 0 },
    {
      label: t('Common.対潜'),
      value: `${s.displayStatus.asw}`,
      bonus: b.asw ?? 0,
      extraManual: s.improveAsw,
    },
    { label: t('Common.命中'), value: `${s.displayStatus.accuracy}`, bonus: b.accuracy ?? 0 },
    { label: t('Common.索敵'), value: `${s.displayStatus.LoS}`, bonus: b.scout ?? 0 },
    { label: t('Common.運'), value: `${s.luck}`, bonus: buffLuck.value, manual: true },
  ];
});

const slotItems = computed(() => {
  const slots = Ship.getSlots(props.ship.slots, props.ship.data);
  const diffs = Ship.getExpandedSlotDiffs(props.ship.slots, props.ship.data);
  return slots.map((slot, index) => ({ slot, diff: diffs[index] ?? 0 }));
});
const hasAnySlots = computed(() => slotItems.value.some((v) => v.slot > 0));

const tpNote = computed(() => Math.floor(10 * props.ship.tp * 0.7) / 10);

const taihaRate = computed(() => {
  const curHP = props.ship.hp;
  if (!curHP) return '0.0 %';
  let count = 0;
  const border = Math.floor(curHP / 4);
  for (let i = 0; i < curHP; i += 1) {
    if (curHP - Math.floor(curHP * 0.5 + i * 0.3) <= border) count += 1;
  }
  return `${((100 * count) / curHP).toFixed(1)} %`;
});

const chuhaRate = computed(() => {
  const curHP = props.ship.hp;
  if (!curHP) return '0.0 %';
  let count = 0;
  const border = Math.floor(curHP / 4);
  const border2 = Math.floor(curHP / 2);
  for (let i = 0; i < curHP; i += 1) {
    const hp = curHP - Math.floor(curHP * 0.5 + i * 0.3);
    if (border < hp && hp <= border2) count += 1;
  }
  return `${((100 * count) / curHP).toFixed(1)} %`;
});

const specialAttacks = computed(() => {
  if (!props.fleetRosCorr) return [];
  const arr = SpecialAttack.getDayBattleSpecialAttackRate(props.ship, props.fleetRosCorr, props.isFlagship);
  if (arr.length > 1) {
    arr.push({
      text: '合計',
      rate: [sum(arr.map((v) => v.rate[0])), sum(arr.map((v) => v.rate[1]))],
    });
  }
  return arr.map((v) => ({ text: v.text, rate: v.rate.map((x) => Math.round(1000 * x) / 10) }));
});

const nightSpecialAttacks = computed(() => {
  const arr = SpecialAttack.getNightBattleSpecialAttackRate(props.ship, props.isFlagship);
  if (arr.length > 1) {
    arr.push({
      text: '合計',
      rate: [
        sum(arr.map((v) => v.rate[0])),
        sum(arr.map((v) => v.rate[1])),
        sum(arr.map((v) => v.rate[2])),
        sum(arr.map((v) => v.rate[3])),
      ],
    });
  }
  return arr.map((v) => ({ text: v.text, rate: v.rate.map((x) => Math.round(1000 * x) / 10) }));
});

const versions = computed(() => {
  if (!props.ship.data.originalId) return [];
  return masterStore.ships
    .filter((v) => v.originalId === props.ship.data.originalId)
    .sort((a, b) => a.version - b.version);
});

const hasSideColumn = computed(() => (
  specialAttacks.value.length > 0
  || nightSpecialAttacks.value.length > 0
  || versions.value.length > 0
));
</script>

<template>
  <div
    class="flex max-w-full flex-col gap-2 text-[11px] font-normal text-text-primary"
    :class="hasSideColumn ? 'w-[34rem]' : 'w-[19rem]'"
  >
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-1.5">
      <div class="flex min-w-0 items-center gap-2">
        <img
          :src="assetUrl(`img/ship/banner/${props.ship.data.id}.png`)"
          :alt="getShipName(props.ship.data)"
          class="h-[28px] w-[112px] shrink-0 rounded-xs object-contain"
        />
        <div class="min-w-0">
          <div class="text-[10px] font-bold leading-tight text-accent tabular-nums">
            Lv {{ props.ship.level }}
          </div>
          <div class="truncate text-xs font-semibold leading-tight">
            {{ getShipName(props.ship.data) }}
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-1 text-[10px] tabular-nums">
        <span
          v-if="shipTypeText"
          class="rounded bg-subtle/80 px-1.5 py-0.5 text-text-secondary"
        >
          {{ shipTypeText }}
        </span>
        <span class="inline-flex items-center gap-0.5 rounded bg-subtle/80 px-1.5 py-0.5">
          <span class="text-text-muted">{{ t('Common.速力') }}</span>
          <span class="font-medium text-text-primary">{{ speedText }}</span>
          <span
            v-if="buffSpeed"
            class="text-[9px] font-semibold"
            :class="buffSpeed < 0 ? 'text-status-danger' : 'text-status-info'"
          >{{ formatBonus(buffSpeed) }}</span>
        </span>
        <span
          class="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5"
          :class="props.ship.displayStatus.range >= 4 ? 'bg-accent-soft/65 text-accent' : 'bg-subtle/80 text-text-primary'"
        >
          <span :class="props.ship.displayStatus.range >= 4 ? 'text-accent/80' : 'text-text-muted'">{{ t('Common.射程') }}</span>
          <span class="font-medium">{{ rangeText }}</span>
          <span
            v-if="rangeBonus"
            class="text-[9px] font-semibold"
            :class="rangeBonus < 0 ? 'text-status-danger' : 'text-status-info'"
          >{{ formatBonus(rangeBonus) }}</span>
        </span>
      </div>
    </div>

    <!-- Body -->
    <div
      class="grid grid-cols-1 gap-2.5"
      :class="hasSideColumn ? 'sm:grid-cols-[15.5rem_minmax(0,1fr)]' : ''"
    >
      <!-- Left column: Firepower KPIs + Core stats + Slots + Survival/TP -->
      <div class="flex min-w-0 flex-col gap-2">
        <!-- Firepower KPI strip -->
        <div class="grid grid-cols-3 gap-1">
          <div
            v-for="tile in firepowerTiles"
            :key="tile.label"
            class="flex flex-col items-center rounded bg-subtle/55 px-1.5 py-1 text-center"
          >
            <span class="w-full truncate text-[9.5px] leading-tight text-text-muted">{{ tile.label }}</span>
            <span class="text-xs font-semibold leading-snug text-text-primary tabular-nums">{{ tile.value }}</span>
          </div>
        </div>

        <!-- Core 10 stats (2x5) -->
        <div class="grid grid-cols-2 gap-x-2.5 gap-y-0.5 tabular-nums">
          <div v-for="entry in statusEntries" :key="entry.label" class="flex items-center justify-between gap-1 text-[10px]">
            <span class="shrink-0 text-text-muted">{{ entry.label }}</span>
            <span class="flex items-center gap-0.5 text-right font-medium text-text-primary">
              <span>{{ entry.value }}</span>
              <span
                v-if="entry.bonus || entry.extraManual"
                class="text-[9px]"
              >
                (<span
                  v-if="entry.bonus"
                  :class="entry.bonus < 0 ? 'text-status-danger' : (entry.manual ? 'text-amber-500 dark:text-amber-300' : 'text-status-info')"
                >{{ formatBonus(entry.bonus) }}</span><span
                  v-if="entry.extraManual"
                  class="text-amber-500 dark:text-amber-300"
                >{{ formatBonus(entry.extraManual) }}</span>)
              </span>
            </span>
          </div>
        </div>

        <!-- Slot counts -->
        <div v-if="hasAnySlots" class="flex flex-wrap items-center justify-between gap-1.5 border-t border-border-subtle pt-1.5 text-[10px] tabular-nums">
          <span class="shrink-0 text-text-muted">{{ t('Common.搭載数') }}</span>
          <div class="flex flex-wrap items-center justify-end gap-1">
            <span
              v-for="(slot, idx) in slotItems"
              :key="idx"
              class="rounded bg-subtle/65 px-1.5 py-px text-[10px]"
              :class="slot.diff > 0 ? 'font-semibold text-teal-600 dark:text-teal-400' : 'text-text-primary'"
            >
              {{ slot.slot }}<span v-if="slot.diff > 0">(+{{ slot.diff }})</span>
            </span>
          </div>
        </div>

        <!-- Survival rates & TP -->
        <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t border-border-subtle pt-1.5 text-[10px] tabular-nums">
          <span class="inline-flex items-center gap-1">
            <span class="text-text-muted">{{ t('Fleet.一撃大破') }}</span>
            <span class="font-medium text-text-primary">{{ taihaRate }}</span>
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="text-text-muted">{{ t('Fleet.一撃中破') }}</span>
            <span class="font-medium text-text-primary">{{ chuhaRate }}</span>
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="text-text-muted">{{ t('Common.TP') }}</span>
            <span class="font-medium text-text-primary">{{ props.ship.tp }}</span>
            <span class="text-[9px] text-text-muted">({{ tpNote }})</span>
          </span>
        </div>
      </div>

      <!-- Right column: Special attacks + Remodel chain -->
      <div
        v-if="hasSideColumn"
        class="flex min-w-0 flex-col gap-2 border-t border-border-subtle pt-1.5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2.5"
      >
        <!-- Day special attacks -->
        <div v-if="specialAttacks.length" class="text-[10px] tabular-nums">
          <div class="grid grid-cols-[1fr_auto_auto] gap-x-2.5 gap-y-0.5">
            <span class="text-text-muted">{{ t('Fleet.特殊攻撃') }}</span>
            <span class="text-right text-text-muted">{{ t('Common.確保') }}</span>
            <span class="text-right text-text-muted">{{ t('Common.優勢') }}</span>
            <template v-for="row in specialAttacks" :key="`day-${row.text}`">
              <span class="whitespace-nowrap" :class="row.text !== '合計' ? 'text-amber-500 dark:text-amber-300' : 'font-semibold'">
                {{ t(`Fleet.${row.text}`) }}
              </span>
              <span class="text-right">{{ row.rate[0].toFixed(1) }}%</span>
              <span class="text-right">{{ row.rate[1].toFixed(1) }}%</span>
            </template>
          </div>
        </div>

        <!-- Night special attacks -->
        <div
          v-if="nightSpecialAttacks.length"
          class="text-[10px] tabular-nums"
          :class="specialAttacks.length ? 'border-t border-border-subtle pt-1.5' : ''"
        >
          <div class="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-x-1.5 gap-y-0.5">
            <span class="whitespace-nowrap text-text-muted">{{ t('Fleet.夜間特殊攻撃') }}</span>
            <span class="text-right text-text-muted">{{ t('Fleet.通常') }}</span>
            <img :src="assetUrl('img/type/icon24.png')" alt="" class="ml-auto h-3.5 w-3.5 object-contain" />
            <img :src="assetUrl('img/type/icon27.png')" alt="" class="ml-auto h-3.5 w-3.5 object-contain" />
            <span class="ml-auto flex items-center -space-x-1">
              <img :src="assetUrl('img/type/icon24.png')" alt="" class="h-3.5 w-3.5 object-contain" />
              <img :src="assetUrl('img/type/icon27.png')" alt="" class="h-3.5 w-3.5 object-contain" />
            </span>
            <template v-for="row in nightSpecialAttacks" :key="`night-${row.text}`">
              <span class="whitespace-nowrap" :class="row.text !== '合計' ? 'text-indigo-500 dark:text-indigo-300' : 'font-semibold'">
                {{ t(`Fleet.${row.text}`) }}
              </span>
              <span class="text-right">{{ row.rate[0] }}%</span>
              <span class="text-right">{{ row.rate[1] }}%</span>
              <span class="text-right">{{ row.rate[2] }}%</span>
              <span class="text-right">{{ row.rate[3] }}%</span>
            </template>
          </div>
        </div>

        <!-- Compact remodel timeline -->
        <div
          v-if="versions.length"
          class="flex flex-col gap-1"
          :class="(specialAttacks.length || nightSpecialAttacks.length) ? 'border-t border-border-subtle pt-1.5' : ''"
        >
          <div class="text-[9.5px] font-medium text-text-muted">{{ t('Fleet.改造状態') }}</div>
          <div class="relative flex flex-col">
            <div
              v-for="(ver, i) in versions"
              :key="ver.id"
              class="relative flex items-center justify-between gap-1.5 py-0.5 pl-3.5 text-[10px] leading-tight"
            >
              <span
                v-if="i < versions.length - 1"
                aria-hidden="true"
                class="absolute top-2.5 bottom-[-6px] left-[4.5px] w-px bg-border-strong/70"
              ></span>
              <span
                aria-hidden="true"
                class="absolute top-1/2 left-[2px] h-1.5 w-1.5 -translate-y-1/2 rounded-full"
                :class="ver.id === props.ship.data.id ? 'bg-accent ring-2 ring-accent/30' : 'bg-border-strong'"
              ></span>
              <span
                class="min-w-0 truncate"
                :class="ver.id === props.ship.data.id
                  ? 'rounded bg-accent-soft/45 px-1 font-semibold text-text-primary'
                  : 'text-text-secondary'"
              >
                {{ getShipName(ver) }}
              </span>
              <span
                class="shrink-0 text-[9.5px] tabular-nums"
                :class="ver.id === props.ship.data.id ? 'font-semibold text-accent' : 'text-text-muted'"
              >
                {{ versions[i - 1] ? `Lv ${versions[i - 1].nextLv}` : '-' }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
