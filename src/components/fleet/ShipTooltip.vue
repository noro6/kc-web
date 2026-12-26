<script setup lang="ts">
import sum from 'lodash/sum';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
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

const buffHP = computed(() => {
  const s = props.ship;
  const baseHP = s.level > 99 ? s.data.hp2 : s.data.hp;
  return s.hp - baseHP;
});

const buffLuck = computed(() => props.ship.luck - props.ship.data.luck);
const buffSpeed = computed(() => (props.ship.speed - props.ship.data.speed) / 5);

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

const statusEntries = computed(() => {
  const s = props.ship;
  const b = s.itemBonusStatus;
  return [
    { label: t('Common.耐久'), value: `${s.hp}`, bonus: buffHP.value, manual: true },
    { label: t('Common.TP'), value: `${s.tp}`, note: `(${Math.floor(10 * s.tp * 0.7) / 10})` },
    { label: t('Common.火力'), value: `${s.displayStatus.firePower}`, bonus: b.firePower ?? 0 },
    { label: t('Common.支援火力'), value: `${s.supportFirePower}` },
    { label: t('Common.砲戦火力'), value: `${dayBattleFirePower.value}` },
    { label: t('Common.夜戦火力'), value: `${Math.floor(s.nightBattleFirePower)}` },
    { label: t('Common.装甲'), value: `${s.displayStatus.armor}`, bonus: b.armor ?? 0 },
    { label: t('Common.雷装'), value: `${s.displayStatus.torpedo}`, bonus: b.torpedo ?? 0 },
    { label: t('Common.回避'), value: `${s.displayStatus.avoid}`, bonus: b.avoid ?? 0 },
    { label: t('Common.対空'), value: `${s.displayStatus.antiAir}`, bonus: b.antiAir ?? 0 },
    { label: t('Common.命中'), value: `${s.displayStatus.accuracy}`, bonus: b.accuracy ?? 0 },
    {
      label: t('Common.対潜'),
      value: `${s.displayStatus.asw}`,
      bonus: b.asw ?? 0,
      extraManual: s.improveAsw,
    },
    { label: t('Common.速力'), value: speedText.value, bonus: buffSpeed.value },
    { label: t('Common.索敵'), value: `${s.displayStatus.LoS}`, bonus: b.scout ?? 0 },
    { label: t('Common.射程'), value: rangeText.value, bonus: b.range ?? 0 },
    { label: t('Common.運'), value: `${s.luck}`, bonus: buffLuck.value, manual: true },
  ];
});

const slotItems = computed(() => {
  const slots = Ship.getSlots(props.ship.slots, props.ship.data);
  const diffs = Ship.getExpandedSlotDiffs(props.ship.slots, props.ship.data);
  return slots.map((slot, index) => ({ slot, diff: diffs[index] ?? 0 }));
});
const hasAnySlots = computed(() => slotItems.value.some((v) => v.slot > 0));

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
  if (arr.length) {
    arr.push({
      text: '合計',
      rate: [sum(arr.map((v) => v.rate[0])), sum(arr.map((v) => v.rate[1]))],
    });
  }
  return arr.map((v) => ({ text: v.text, rate: v.rate.map((x) => Math.round(1000 * x) / 10) }));
});

const nightSpecialAttacks = computed(() => {
  const arr = SpecialAttack.getNightBattleSpecialAttackRate(props.ship, props.isFlagship);
  if (arr.length) {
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
</script>

<template>
  <div class="flex w-[19.5rem] max-w-full flex-col gap-1.5 text-[11px] font-normal text-text-primary">
    <!-- Header -->
    <div class="flex items-center gap-2">
      <img
        :src="assetUrl(`img/ship/banner/${props.ship.data.id}.png`)"
        :alt="getShipName(props.ship.data)"
        class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain"
      />
      <div class="min-w-0 flex-1">
        <div class="text-[10px] font-bold text-accent tabular-nums">Lv {{ props.ship.level }}</div>
        <div class="truncate text-xs font-medium">{{ getShipName(props.ship.data) }}</div>
      </div>
    </div>

    <!-- Status grid (2 pairs per row) -->
    <div class="grid grid-cols-2 gap-x-2.5 gap-y-0.5 border-t border-border-subtle pt-1 tabular-nums">
      <div v-for="entry in statusEntries" :key="entry.label" class="flex items-center justify-between gap-1 text-[10px]">
        <span class="shrink-0 text-text-muted">{{ entry.label }}</span>
        <span class="flex items-center gap-1 text-right font-medium text-text-primary">
          <span>{{ entry.value }}</span>
          <span v-if="entry.note" class="text-[9px] text-text-muted">{{ entry.note }}</span>
          <span
            v-else-if="entry.bonus || entry.extraManual"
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
    <div v-if="hasAnySlots" class="flex items-center justify-between gap-2 border-t border-border-subtle pt-1 text-[10px] tabular-nums">
      <span class="text-text-muted">{{ t('Common.搭載数') }}</span>
      <span class="text-right">
        <template v-for="(slot, idx) in slotItems" :key="idx">
          <span v-if="idx > 0" class="mx-1 text-text-muted">/</span>
          <span :class="slot.diff > 0 ? 'font-semibold text-teal-600 dark:text-teal-400' : ''">
            {{ slot.slot }}<span v-if="slot.diff > 0">(+{{ slot.diff }})</span>
          </span>
        </template>
      </span>
    </div>

    <!-- Day special attacks -->
    <div v-if="specialAttacks.length" class="border-t border-border-subtle pt-1 text-[10px] tabular-nums">
      <div class="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-0.5">
        <span class="text-text-muted">{{ t('Fleet.特殊攻撃') }}</span>
        <span class="text-right text-text-muted">{{ t('Common.確保') }}</span>
        <span class="text-right text-text-muted">{{ t('Common.優勢') }}</span>
        <template v-for="row in specialAttacks" :key="`day-${row.text}`">
          <span :class="row.text !== '合計' ? 'text-amber-500 dark:text-amber-300' : 'font-semibold'">
            {{ t(`Fleet.${row.text}`) }}
          </span>
          <span class="text-right">{{ row.rate[0].toFixed(1) }}%</span>
          <span class="text-right">{{ row.rate[1].toFixed(1) }}%</span>
        </template>
      </div>
    </div>

    <!-- Night special attacks -->
    <div v-if="nightSpecialAttacks.length" class="border-t border-border-subtle pt-1 text-[10px] tabular-nums">
      <div class="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-x-2 gap-y-0.5">
        <span class="text-text-muted">{{ t('Fleet.夜間特殊攻撃') }}</span>
        <span class="text-right text-text-muted">{{ t('Fleet.通常') }}</span>
        <img :src="assetUrl('img/type/icon24.png')" alt="" class="ml-auto h-4 w-4 object-contain" />
        <img :src="assetUrl('img/type/icon27.png')" alt="" class="ml-auto h-4 w-4 object-contain" />
        <span class="ml-auto flex items-center -space-x-1">
          <img :src="assetUrl('img/type/icon24.png')" alt="" class="h-4 w-4 object-contain" />
          <img :src="assetUrl('img/type/icon27.png')" alt="" class="h-4 w-4 object-contain" />
        </span>
        <template v-for="row in nightSpecialAttacks" :key="`night-${row.text}`">
          <span class="truncate" :class="row.text !== '合計' ? 'text-indigo-500 dark:text-indigo-300' : 'font-semibold'">
            {{ t(`Fleet.${row.text}`) }}
          </span>
          <span class="text-right">{{ row.rate[0] }}%</span>
          <span class="text-right">{{ row.rate[1] }}%</span>
          <span class="text-right">{{ row.rate[2] }}%</span>
          <span class="text-right">{{ row.rate[3] }}%</span>
        </template>
      </div>
    </div>

    <!-- One-shot damage rates -->
    <div class="grid grid-cols-[1fr_auto] gap-y-0.5 border-t border-border-subtle pt-1 text-[10px] tabular-nums">
      <span class="text-text-muted">{{ t('Fleet.一撃大破') }}</span>
      <span class="text-right font-medium">{{ taihaRate }}</span>
      <span class="text-text-muted">{{ t('Fleet.一撃中破') }}</span>
      <span class="text-right font-medium">{{ chuhaRate }}</span>
    </div>

    <!-- Remodel chain -->
    <div v-if="versions.length" class="flex flex-col gap-0.5 border-t border-border-subtle pt-1">
      <div v-for="(ver, i) in versions" :key="ver.id" class="flex items-center gap-1.5">
        <img
          :src="assetUrl(`img/ship/banner/${ver.id}.png`)"
          :alt="getShipName(ver)"
          class="h-[24px] w-[96px] shrink-0 rounded-xs object-contain"
        />
        <div class="min-w-0 flex-1 text-[10px] leading-tight">
          <div class="font-semibold text-accent tabular-nums">
            {{ versions[i - 1] ? `Lv ${versions[i - 1].nextLv}` : '-' }}
          </div>
          <div class="truncate text-text-primary">{{ getShipName(ver) }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
