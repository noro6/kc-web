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
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';

interface Props {
  item: Item;
  bonusStatus?: ItemBonusStatus;
  isAirbase?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  bonusStatus: undefined,
  isAirbase: false,
});

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const itemName = computed(() => {
  if (!props.item.data.id) return t('Fleet.未装備');
  return needTrans.value ? t(props.item.data.name) : props.item.data.name;
});

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

const baseStats = computed(() => {
  const d = props.item.data;
  const rows: { label: string; value: string | number }[] = [];
  if (d.fire) rows.push({ label: t('Common.火力'), value: d.fire });
  if (d.torpedo) rows.push({ label: t('Common.雷装'), value: d.torpedo });
  if (d.bomber) rows.push({ label: t('Common.爆装'), value: d.bomber });
  if (d.armor) rows.push({ label: t('Common.装甲'), value: d.armor });
  if (d.antiAir) rows.push({ label: t('Common.対空'), value: d.antiAir });
  if (d.isPlane && props.item.actualAntiAir && props.item.actualAntiAir !== d.antiAir) {
    rows.push({ label: t('Common.出撃対空'), value: formatActual(props.item.actualAntiAir) });
  }
  if (props.isAirbase && d.isPlane && props.item.actualDefenseAntiAir !== props.item.actualAntiAir) {
    rows.push({ label: t('Common.防空対空'), value: formatActual(props.item.actualDefenseAntiAir) });
  }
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
  if (d.range && !props.isAirbase) {
    const key = RANGE_TEXT[d.range];
    rows.push({ label: t('Common.射程'), value: key ? t(`Common.${key}`) : '－' });
  }
  if (props.isAirbase) {
    rows.push({ label: t('Common.半径'), value: d.radius });
    if (d.cost) rows.push({ label: t('Common.コスト'), value: d.cost });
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
  const rows: { label: string; value: string }[] = [];
  if (b.firePower) rows.push({ label: t('Common.火力'), value: formatSigned(b.firePower) });
  if (b.torpedo) rows.push({ label: t('Common.雷装'), value: formatSigned(b.torpedo) });
  if (b.bomber) rows.push({ label: t('Common.爆装'), value: formatSigned(b.bomber) });
  if (b.armor) rows.push({ label: t('Common.装甲'), value: formatSigned(b.armor) });
  if (b.antiAir) rows.push({ label: t('Common.対空'), value: formatSigned(b.antiAir) });
  if (b.scout) rows.push({ label: t('Common.索敵'), value: formatSigned(b.scout) });
  if (b.avoid) rows.push({ label: t('Common.回避'), value: formatSigned(b.avoid) });
  if (b.accuracy) rows.push({ label: t('Common.命中'), value: formatSigned(b.accuracy) });
  if (b.asw) rows.push({ label: t('Common.対潜'), value: formatSigned(b.asw) });
  if (b.range) rows.push({ label: t('Common.射程'), value: formatSigned(b.range) });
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
  <div class="flex w-60 max-w-full flex-col gap-2 text-[11px] font-normal text-text-primary">
    <div class="flex items-center gap-2">
      <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-subtle">
        <img
          v-if="props.item.data.iconTypeId > 0"
          :src="assetUrl(`img/type/icon${props.item.data.iconTypeId}.png`)"
          alt=""
          class="h-6 w-6 object-contain"
        />
        <IconMinus v-else class="h-4 w-4 text-text-muted" />
      </div>
      <div class="min-w-0 flex-1">
        <div v-if="props.item.data.id" class="text-[10px] font-medium text-accent tabular-nums">
          ID {{ props.item.data.id }}
        </div>
        <div class="flex items-center gap-1">
          <span class="truncate font-semibold">{{ itemName }}</span>
          <span v-if="props.item.remodel > 0" class="inline-flex shrink-0 items-center text-[10px] font-semibold text-remodel tabular-nums">
            <IconStar class="h-3 w-3" />
            <span>{{ props.item.remodel }}</span>
          </span>
        </div>
      </div>
    </div>

    <div v-if="baseStats.length > 0" class="flex flex-col gap-1 border-t border-border-subtle pt-1.5">
      <div class="text-[10px] font-medium text-text-muted">{{ t('Common.基本装備性能') }}</div>
      <div class="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
        <div v-for="row in baseStats" :key="row.label" class="flex items-center justify-between gap-2">
          <span class="text-text-secondary">{{ row.label }}</span>
          <span class="font-medium text-text-primary">{{ row.value }}</span>
        </div>
      </div>
    </div>

    <div v-if="synergyRows.length > 0" class="flex flex-col gap-1 border-t border-border-subtle pt-1.5">
      <div class="text-[10px] font-medium text-status-info">{{ t('Result.装備シナジーボーナス') }}</div>
      <div class="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
        <div v-for="row in synergyRows" :key="row.label" class="flex items-center justify-between gap-2">
          <span class="text-text-secondary">{{ row.label }}</span>
          <span class="font-medium text-status-info">{{ row.value }}</span>
        </div>
      </div>
    </div>

    <div v-if="remodelRows.length > 0" class="flex flex-col gap-1 border-t border-border-subtle pt-1.5">
      <div class="text-[10px] font-medium text-remodel">{{ t('Common.改修ボーナス') }}</div>
      <div class="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
        <div v-for="row in remodelRows" :key="row.label" class="flex items-center justify-between gap-2">
          <span class="text-text-secondary">{{ row.label }}</span>
          <span class="font-medium text-remodel">{{ row.value }}</span>
        </div>
      </div>
    </div>

    <div
      v-if="props.item.data.isPlane || avoidLabel || props.item.data.enabledAttackLandBase"
      class="flex flex-col gap-1 border-t border-border-subtle pt-1.5 text-[10px]"
    >
      <div v-if="avoidLabel" class="flex items-center justify-between">
        <span class="text-text-muted">{{ t('Common.射撃回避') }}</span>
        <span class="font-medium text-text-primary">{{ avoidLabel }}</span>
      </div>
      <div v-if="props.item.data.enabledAttackLandBase" class="flex items-center justify-between">
        <span class="text-text-muted">{{ t('ItemList.対地攻撃') }}</span>
        <span class="font-medium text-status-success">{{ t('Fleet.可') }}</span>
      </div>
      <div v-if="growSpeed" class="flex items-center justify-between">
        <div class="flex items-center gap-0.5">
          <img :src="assetUrl('img/util/prof0.png')" alt="" class="h-3.5 w-2.5 object-contain" />
          <IconArrowRightThin class="h-3.5 w-3.5 text-text-muted" />
          <img :src="assetUrl('img/util/prof7.png')" alt="" class="h-3.5 w-2.5 object-contain" />
        </div>
        <span class="text-text-secondary tabular-nums">{{ growSpeed }} {{ t('ItemList.戦') }}</span>
      </div>
    </div>
  </div>
</template>
