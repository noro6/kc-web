<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconArrowRightThin from '~icons/mdi/arrow-right-thin';
import IconMinus from '~icons/mdi/minus';
import IconStar from '~icons/mdi/star';
import CommonCalc from '@/classes/commonCalc';
import Const from '@/classes/const';
import type Item from '@/classes/item/item';
import type { ItemBonusStatus } from '@/classes/item/ItemBonus';
import { assetUrl, cn } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';

interface Props {
  item: Item;
  bonusStatus?: ItemBonusStatus;
  isAirbase?: boolean;
  hideType?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  bonusStatus: undefined,
  isAirbase: false,
  hideType: false,
  class: '',
});

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const itemName = computed(() => {
  if (!props.item.data.id) return t('Fleet.未装備');
  return needTrans.value ? t(props.item.data.name) : props.item.data.name;
});

const itemTypeLabel = computed(() => {
  if (props.hideType || !props.item.data.apiTypeId) return '';
  const found = Const.ITEM_API_TYPE.find((v) => v.id === props.item.data.apiTypeId);
  return found ? t(`EType.${found.name}`) : '';
});

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

const metaChips = computed(() => {
  const d = props.item.data;
  const chips: { label: string; value: string | number }[] = [];
  if (d.range && !props.isAirbase) {
    const key = RANGE_TEXT[d.range];
    chips.push({ label: t('Common.射程'), value: key ? t(`Common.${key}`) : '－' });
  }
  if (props.isAirbase) {
    if (d.radius) chips.push({ label: t('Common.半径'), value: d.radius });
    if (d.cost) chips.push({ label: t('Common.コスト'), value: d.cost });
  }
  if (d.isPlane && props.item.actualAntiAir && props.item.actualAntiAir !== d.antiAir) {
    chips.push({ label: t('Common.出撃対空'), value: formatActual(props.item.actualAntiAir) });
  }
  if (props.isAirbase && d.isPlane && props.item.actualDefenseAntiAir !== props.item.actualAntiAir) {
    chips.push({ label: t('Common.防空対空'), value: formatActual(props.item.actualDefenseAntiAir) });
  }
  return chips;
});

const baseStats = computed(() => {
  const d = props.item.data;
  const rows: { label: string; value: string | number }[] = [];
  if (d.fire) rows.push({ label: t('Common.火力'), value: d.fire });
  if (!props.isAirbase) {
    const dayBattle = props.item.aircraftDayBattleFirePower !== props.item.dayBattleFirePower
      ? props.item.aircraftDayBattleFirePower
      : props.item.dayBattleFirePower;
    if (dayBattle) rows.push({ label: t('Common.砲戦火力'), value: formatActual(dayBattle) });
  }
  if (d.torpedo) rows.push({ label: t('Common.雷装'), value: d.torpedo });
  if (d.bomber) rows.push({ label: t('Common.爆装'), value: d.bomber });
  if (d.armor) rows.push({ label: t('Common.装甲'), value: d.armor });
  if (d.antiAir) rows.push({ label: t('Common.対空'), value: d.antiAir });
  if (d.asw) rows.push({ label: t('Common.対潜'), value: d.asw });
  if (d.scout) rows.push({ label: t('Common.索敵'), value: d.scout });
  if (d.antiBomber) {
    rows.push({ label: t('Common.対爆'), value: d.antiBomber });
  } else if (d.accuracy) {
    rows.push({ label: t('Common.命中'), value: d.accuracy });
  }
  if (d.interception) {
    rows.push({ label: t('Common.迎撃'), value: d.interception });
  } else if (d.avoid) {
    rows.push({ label: t('Common.回避'), value: d.avoid });
  }
  return rows;
});

const remodelRows = computed(() => {
  const it = props.item;
  if (!it.remodel) return [];
  const rows: { label: string; value: string }[] = [];
  if (it.bonusFire) rows.push({ label: t('Common.砲戦火力'), value: formatSigned(it.bonusFire) });
  if (it.bonusTorpedo) rows.push({ label: t('Common.雷装'), value: formatSigned(it.bonusTorpedo) });
  if (it.bonusNightFire) rows.push({ label: t('Common.夜戦火力'), value: formatSigned(it.bonusNightFire) });
  if (it.bonusBomber) rows.push({ label: t('Common.爆装'), value: formatSigned(it.bonusBomber) });
  if (it.bonusArmor) rows.push({ label: t('Common.装甲'), value: formatSigned(it.bonusArmor) });
  if (it.bonusAntiAir) rows.push({ label: t('Common.対空'), value: formatSigned(it.bonusAntiAir) });
  if (it.bonusScout) rows.push({ label: t('Common.索敵'), value: formatSigned(it.bonusScout) });
  if (it.bonusAccuracy) rows.push({ label: t('Common.命中'), value: formatSigned(it.bonusAccuracy) });
  if (it.bonusAsw) rows.push({ label: t('Common.対潜'), value: formatSigned(it.bonusAsw) });
  return rows;
});

const synergyRows = computed(() => {
  const b = props.bonusStatus;
  if (!b) return [];
  const rows: { label: string; value: string; rawValue: number }[] = [];
  const push = (label: string, raw?: number) => {
    if (raw) rows.push({ label, value: formatSigned(raw), rawValue: raw });
  };
  push(t('Common.火力'), b.firePower);
  push(t('Common.雷装'), b.torpedo);
  push(t('Common.爆装'), b.bomber);
  push(t('Common.装甲'), b.armor);
  push(t('Common.対空'), b.antiAir);
  push(t('Common.索敵'), b.scout);
  push(t('Common.回避'), b.avoid);
  push(t('Common.命中'), b.accuracy);
  push(t('Common.対潜'), b.asw);
  push(t('Common.射程'), b.range);
  return rows;
});

const avoidLabel = computed(() => {
  const avoidId = props.item.data.avoidId;
  if (!avoidId) return '';
  const avoid = Const.AVOID_TYPE[avoidId];
  return avoid ? t(`Common.回避性能.${avoid.text}`) : '';
});

const growSpeed = computed(() =>
  props.item.data.isPlane ? CommonCalc.getGrowSpeedString(props.item.data) : '',
);

function formatActual(val: number): string {
  return (Math.round(val * 100) / 100).toString();
}

function formatSigned(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
}
</script>

<template>
  <div
    :class="cn(
      '@container flex w-[18.5rem] max-w-full flex-col gap-2 text-[11px] font-normal text-text-primary',
      props.class,
    )"
  >
    <!-- Header -->
    <div class="flex items-start gap-2">
      <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-subtle/70 bg-subtle/80">
        <img
          v-if="props.item.data.iconTypeId > 0"
          :src="assetUrl(`img/type/icon${props.item.data.iconTypeId}.png`)"
          alt=""
          class="h-6 w-6 object-contain"
        />
        <IconMinus v-else class="h-4 w-4 text-text-muted" />
      </div>
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <div class="flex items-start justify-between gap-1.5">
          <span class="min-w-0 break-words text-xs font-semibold leading-snug">{{ itemName }}</span>
          <span
            v-if="props.item.remodel > 0"
            class="inline-flex shrink-0 items-center gap-0.5 rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold leading-none text-remodel tabular-nums"
          >
            <IconStar class="h-2.5 w-2.5" />
            <span>{{ props.item.remodel }}</span>
          </span>
        </div>
        <div v-if="itemTypeLabel || props.item.data.id" class="flex flex-wrap items-center gap-1.5 text-[10px]">
          <span
            v-if="itemTypeLabel"
            class="rounded bg-subtle/80 px-1.5 py-px leading-tight text-text-secondary"
          >
            {{ itemTypeLabel }}
          </span>
          <span v-if="props.item.data.id" class="text-text-muted tabular-nums">
            ID {{ props.item.data.id }}
          </span>
        </div>
      </div>
    </div>

    <!-- Operational / aircraft meta chips -->
    <div v-if="metaChips.length > 0" class="flex flex-wrap gap-1 border-t border-border-subtle pt-1.5 tabular-nums">
      <span
        v-for="chip in metaChips"
        :key="chip.label"
        class="inline-flex items-center gap-1 rounded bg-subtle/60 px-1.5 py-0.5 text-[10px]"
      >
        <span class="text-text-muted">{{ chip.label }}</span>
        <span class="font-medium text-text-primary">{{ chip.value }}</span>
      </span>
    </div>

    <!-- Base equipment stats -->
    <div v-if="baseStats.length > 0" class="flex flex-col gap-1 border-t border-border-subtle pt-1.5">
      <div class="text-[9.5px] font-medium text-text-muted">{{ t('Common.基本装備性能') }}</div>
      <div class="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
        <div v-for="row in baseStats" :key="row.label" class="flex items-center justify-between gap-2 text-[10.5px]">
          <span class="text-text-secondary">{{ row.label }}</span>
          <span class="font-medium text-text-primary">{{ row.value }}</span>
        </div>
      </div>
    </div>

    <!-- Equipment synergy bonus (distinct card) -->
    <div
      v-if="synergyRows.length > 0"
      class="flex flex-col gap-1 rounded-md border border-bonus/35 bg-bonus-soft/45 px-2 py-1.5"
    >
      <div class="text-[10px] font-semibold text-bonus">{{ t('Result.装備シナジーボーナス') }}</div>
      <div class="grid grid-cols-2 gap-x-2.5 gap-y-0.5 tabular-nums">
        <div v-for="row in synergyRows" :key="row.label" class="flex items-center justify-between gap-1.5 text-[10px]">
          <span class="text-text-secondary">{{ row.label }}</span>
          <span
            class="font-semibold"
            :class="row.rawValue < 0 ? 'text-status-danger' : 'text-bonus'"
          >
            {{ row.value }}
          </span>
        </div>
      </div>
    </div>

    <!-- Improvement bonus (distinct card) -->
    <div
      v-if="remodelRows.length > 0"
      class="flex flex-col gap-1 rounded-md border border-border-subtle bg-subtle/45 px-2 py-1.5"
    >
      <div class="flex items-center gap-0.5 text-[10px] font-semibold text-remodel">
        <IconStar class="h-3 w-3 shrink-0" />
        <span class="tabular-nums">{{ props.item.remodel }}</span>
        <span class="ml-0.5">{{ t('Common.改修ボーナス') }}</span>
      </div>
      <div class="grid grid-cols-2 gap-x-2.5 gap-y-0.5 tabular-nums">
        <div v-for="row in remodelRows" :key="row.label" class="flex items-center justify-between gap-1.5 text-[10px]">
          <span class="text-text-secondary">{{ row.label }}</span>
          <span class="font-semibold text-remodel">{{ row.value }}</span>
        </div>
      </div>
    </div>

    <!-- Special traits footer pills -->
    <div
      v-if="avoidLabel || props.item.data.enabledAttackLandBase || growSpeed"
      class="flex flex-wrap items-center gap-1 border-t border-border-subtle pt-1.5 text-[10px]"
    >
      <span
        v-if="avoidLabel"
        class="inline-flex items-center gap-1 rounded bg-subtle/75 px-1.5 py-0.5"
      >
        <span class="text-text-muted">{{ t('Common.射撃回避') }}</span>
        <span class="font-medium text-text-primary">{{ avoidLabel }}</span>
      </span>
      <span
        v-if="props.item.data.enabledAttackLandBase"
        class="inline-flex items-center gap-1 rounded bg-status-success-soft/60 px-1.5 py-0.5 text-status-success"
      >
        <span>{{ t('ItemList.対地攻撃') }}</span>
        <span class="font-semibold">{{ t('Fleet.可') }}</span>
      </span>
      <span
        v-if="growSpeed"
        class="inline-flex items-center gap-1 rounded bg-subtle/75 px-1.5 py-0.5 tabular-nums"
      >
        <img :src="assetUrl('img/util/prof0.png')" alt="" class="h-3 w-2 object-contain" />
        <IconArrowRightThin class="h-3 w-3 text-text-muted" />
        <img :src="assetUrl('img/util/prof7.png')" alt="" class="h-3 w-2 object-contain" />
        <span class="text-text-secondary">{{ growSpeed }} {{ t('ItemList.戦') }}</span>
      </span>
    </div>
  </div>
</template>
