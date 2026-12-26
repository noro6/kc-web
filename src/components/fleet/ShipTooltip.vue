<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type Ship from '@/classes/fleet/ship';
import SpecialAttack from '@/classes/specialAttack';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';

interface Props {
  ship: Ship;
}

const props = defineProps<Props>();
const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const shipName = computed(() => {
  if (!props.ship.data.id) return '';
  return needTrans.value ? t(props.ship.data.name) : props.ship.data.name;
});

const speedText = computed(() => {
  const s = props.ship.speed;
  if (s >= 20) return t('Fleet.最速');
  if (s >= 15) return t('Fleet.高速+');
  if (s >= 10) return t('Fleet.高速');
  return t('Fleet.低速');
});

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

const rangeText = computed(() => {
  const key = RANGE_TEXT[props.ship.displayStatus.range];
  return key ? t(`Common.${key}`) : '－';
});

const statusRows = computed(() => {
  const s = props.ship;
  const b = s.itemBonusStatus;
  const baseHP = s.level > 99 ? s.data.hp2 : s.data.hp;
  const buffHP = s.hp - baseHP;
  const buffLuck = s.luck - s.data.luck;
  return [
    { label: t('Common.耐久'), value: s.hp, bonus: buffHP },
    { label: t('Common.火力'), value: s.displayStatus.firePower, bonus: b.firePower ?? 0 },
    { label: t('Common.雷装'), value: s.displayStatus.torpedo, bonus: b.torpedo ?? 0 },
    { label: t('Common.対空'), value: s.displayStatus.antiAir, bonus: b.antiAir ?? 0 },
    { label: t('Common.装甲'), value: s.displayStatus.armor, bonus: b.armor ?? 0 },
    { label: t('Common.回避'), value: s.displayStatus.avoid, bonus: b.avoid ?? 0 },
    { label: t('Common.対潜'), value: s.displayStatus.asw, bonus: (b.asw ?? 0) + s.improveAsw },
    { label: t('Common.索敵'), value: s.displayStatus.LoS, bonus: b.scout ?? 0 },
    { label: t('Common.命中'), value: s.displayStatus.accuracy, bonus: b.accuracy ?? 0 },
    { label: t('Common.運'), value: s.luck, bonus: buffLuck },
  ];
});

const specialAttacks = computed(() =>
  SpecialAttack.getDayBattleSpecialAttackRate(props.ship, 1, false).map((v) => ({
    text: v.text,
    asPlus: v.rate[0],
    as: v.rate[1],
  })),
);

const nightSpecialAttacks = computed(() =>
  SpecialAttack.getNightBattleSpecialAttackRate(props.ship, false).map((v) => v.text),
);
</script>

<template>
  <div class="flex w-64 max-w-full flex-col gap-2 text-[11px] font-normal text-text-primary">
    <div class="flex items-center gap-2">
      <img
        :src="assetUrl(`img/ship/banner/${props.ship.data.id}.png`)"
        :alt="shipName"
        class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain"
      />
      <div class="min-w-0 flex-1">
        <div class="text-[10px] font-semibold text-accent tabular-nums">Lv.{{ props.ship.level }}</div>
        <div class="truncate text-xs font-semibold">{{ shipName }}</div>
      </div>
    </div>

    <div class="flex items-center justify-between rounded bg-subtle px-2 py-1 text-[10px] text-text-secondary tabular-nums">
      <span>{{ speedText }}</span>
      <span>{{ t('Common.射程') }}: {{ rangeText }}</span>
      <span>TP {{ props.ship.tp }}</span>
    </div>

    <div class="grid grid-cols-2 gap-x-3 gap-y-0.5 border-t border-border-subtle pt-1.5 tabular-nums">
      <div v-for="row in statusRows" :key="row.label" class="flex items-center justify-between gap-1">
        <span class="text-text-secondary">{{ row.label }}</span>
        <span class="font-medium text-text-primary">
          {{ row.value }}
          <span v-if="row.bonus" :class="row.bonus > 0 ? 'text-status-info' : 'text-status-danger'">
            ({{ row.bonus > 0 ? `+${row.bonus}` : row.bonus }})
          </span>
        </span>
      </div>
    </div>

    <div
      v-if="props.ship.antiAirCutIn.length || specialAttacks.length || nightSpecialAttacks.length"
      class="flex flex-col gap-1 border-t border-border-subtle pt-1.5 text-[10px]"
    >
      <div class="flex flex-wrap gap-1.5">
        <span v-if="props.ship.antiAirCutIn.length" class="rounded bg-status-success-soft px-1.5 py-0.5 text-status-success">
          {{ t('Fleet.対空CI') }}
        </span>
        <span
          v-for="sp in specialAttacks.slice(0, 3)"
          :key="`day-${sp.text}`"
          class="rounded bg-status-warning-soft px-1.5 py-0.5 text-status-warning"
        >
          {{ t(`Fleet.${sp.text}`) }} {{ sp.asPlus.toFixed(0) }}%
        </span>
        <span
          v-for="sp in nightSpecialAttacks.slice(0, 2)"
          :key="`night-${sp}`"
          class="rounded bg-status-info-soft px-1.5 py-0.5 text-status-info"
        >
          {{ t(`Fleet.${sp}`) }}
        </span>
      </div>
    </div>
  </div>
</template>
