<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type Enemy from '@/classes/enemy/enemy';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import SpecialAttack from '@/classes/specialAttack';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';

interface Props {
  enemy: Enemy;
}

const props = defineProps<Props>();
const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const enemyName = computed(() => {
  const name = props.enemy.data.name;
  if (!name) return '';
  if (!needTrans.value) return name;
  return EnemyMaster.getSuffix(name).map((v) => (v ? t(v) : '')).join('');
});

const totalArmor = computed(() =>
  props.enemy.data.armor + props.enemy.items.reduce((sum, it) => sum + it.data.armor, 0),
);

const hasOpeningTorpedo = computed(() => {
  const n = props.enemy.data.name;
  if (
    n.includes('深海日棲姫')
    || n.includes('船渠棲姫')
    || n.includes('深海梅棲姫')
    || n.includes('深海雨雲姫')
    || n.includes('防空埋護姫')
    || n.includes('外南洋駆逐棲姫')
    || n.includes('標準型戦艦棲姫')
    || [1742, 1743, 1744].includes(props.enemy.data.id)
  ) {
    return false;
  }
  if (n.includes('深海玉棲姫') || n.includes('米駆逐棲姫') || n.includes('駆逐ラ級')) {
    return true;
  }
  return props.enemy.items.some((v) => v.data.apiTypeId === 22)
    || (props.enemy.isSubmarine && props.enemy.level >= 10);
});

const hasOasw = computed(() =>
  (props.enemy.data.type === 7 && props.enemy.items.some((v) => [1574, 1575, 1586].includes(v.data.id)))
  || [1623, 1624, 1862, 1690, 1691, 1692, 1849, 1850, 1851, 1927, 1928, 1929, 1930, 1931, 1932, 1947].includes(props.enemy.data.id)
  || [2204, 2205, 2206, 2207, 2208, 2209, 2216, 2217, 2218, 2219, 2220, 2221].includes(props.enemy.data.id)
  || props.enemy.data.name.includes('駆逐ラ級'),
);

const specialAttacks = computed(() =>
  SpecialAttack.getDayBattleSpecialAttackRate(props.enemy, 1, false).map((v) => v.text),
);
const nightSpecialAttacks = computed(() =>
  SpecialAttack.getNightBattleSpecialAttackRate(props.enemy, false).map((v) => v.text),
);
</script>

<template>
  <div class="flex w-64 max-w-full flex-col gap-2 text-[11px] font-normal text-text-primary">
    <div class="flex flex-col gap-0.5">
      <div class="flex items-center gap-2 text-[10px] text-text-secondary tabular-nums">
        <span class="font-semibold text-accent">ID {{ props.enemy.data.id }}</span>
        <span>{{ t('Common.耐久') }} <strong>{{ props.enemy.data.hp }}</strong></span>
        <span>{{ t('Common.装甲') }} <strong>{{ props.enemy.data.armor }} ({{ totalArmor }})</strong></span>
      </div>
      <div class="text-xs font-semibold">{{ enemyName }}</div>
    </div>

    <div v-if="props.enemy.items.length > 0" class="flex flex-col gap-0.5 border-t border-border-subtle pt-1.5">
      <div
        v-for="(item, idx) in props.enemy.items"
        :key="idx"
        class="flex items-center gap-1.5 text-[11px]"
      >
        <span
          class="w-6 shrink-0 text-right text-[10px] font-semibold tabular-nums"
          :class="props.enemy.data.isUnknown ? 'text-status-warning' : 'text-text-secondary'"
        >
          {{ item.fullSlot }}{{ props.enemy.data.isUnknown ? '?' : '' }}
        </span>
        <img
          :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
          alt=""
          class="h-4 w-4 shrink-0 object-contain"
        />
        <span class="shrink-0 text-[10px] font-semibold text-accent tabular-nums">
          id {{ item.data.id }}
        </span>
        <span class="min-w-0 flex-1 truncate">
          {{ needTrans && item.data.name ? t(item.data.name) : item.data.name }}
        </span>
      </div>
    </div>

    <div
      v-if="hasOasw || hasOpeningTorpedo || props.enemy.antiAirCutIn.length || specialAttacks.length || nightSpecialAttacks.length"
      class="flex flex-wrap gap-1 border-t border-border-subtle pt-1.5 text-[10px]"
    >
      <span v-if="props.enemy.antiAirCutIn.length" class="rounded bg-status-success-soft px-1.5 py-0.5 text-status-success">
        {{ t('Fleet.対空CI') }}
      </span>
      <span v-if="hasOasw" class="rounded bg-status-info-soft px-1.5 py-0.5 text-status-info">
        {{ t('Fleet.先制対潜') }}
      </span>
      <span v-if="hasOpeningTorpedo" class="rounded bg-status-info-soft px-1.5 py-0.5 text-status-info">
        {{ t('UI.先制雷撃') }}
      </span>
      <span
        v-for="text in specialAttacks"
        :key="`day-${text}`"
        class="rounded bg-status-warning-soft px-1.5 py-0.5 text-status-warning"
      >
        {{ t(`Fleet.${text}`) }}
      </span>
      <span
        v-for="text in nightSpecialAttacks"
        :key="`night-${text}`"
        class="rounded bg-subtle px-1.5 py-0.5 text-text-secondary"
      >
        {{ t(`Fleet.${text}`) }}
      </span>
    </div>
  </div>
</template>
