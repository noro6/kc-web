<script setup lang="ts">
import { computed, toRef } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCrosshairs from '~icons/mdi/crosshairs';
import IconMinus from '~icons/mdi/minus';
import Const from '@/classes/const';
import type Enemy from '@/classes/enemy/enemy';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import EnemyTooltip from '@/components/enemy/EnemyTooltip.vue';
import { UiBadge, UiButton, UiCard, UiTooltip } from '@/components/ui';

interface Props {
  showMinimize?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showMinimize: false,
});

const emit = defineEmits<{
  minimize: [];
}>();

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const settingStore = useSettingStore();

// 計算結果は同じインスタンスへ書き戻される。computed では参照が同じだと通知が止まるため getter を使う
const battleInfo = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.battleInfo;
});

const mainBattleIndex = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.mainBattle;
});

const isDefense = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.isDefense;
});

const currentFleet = computed(() =>
  isDefense.value ? battleInfo.value.airRaidFleet : battleInfo.value.fleets[mainBattleIndex.value],
);

const visibleEnemies = computed(() =>
  (currentFleet.value?.enemies ?? []).filter((e) => e.data.id > 0),
);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getEnemyName(enemy: Enemy): string {
  const name = enemy.data.name;
  if (!name) return '';
  if (!needTrans.value) return name;
  return EnemyMaster.getSuffix(name).map((v) => (v ? t(v) : '')).join('');
}

function getFormationLabel(value: number): string {
  const found = Const.FORMATIONS.find((f) => f.value === value);
  return found ? t(`Common.${found.text}`) : '-';
}

function formatArea(area: number, nodeName: string): string {
  if (!area) return nodeName || t('UI.手動敵艦');
  const world = Math.floor(area / 10);
  const wLabel = world > 40 ? 'E' : String(world);
  return `${wLabel}-${area % 10}${nodeName ? ` ${nodeName}` : ''}`;
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex items-center gap-1.5">
        <IconCrosshairs class="h-3.5 w-3.5 text-status-danger" />
        <h3 class="text-xs font-semibold text-text-primary">{{ t('Enemies.敵艦隊') }}</h3>
        <UiBadge variant="neutral" size="xs">{{ isDefense ? t('Airbase.防空') : `${battleInfo.fleets.length}` }}</UiBadge>
      </div>
    </template>
    <template #actions>
      <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
        <UiButton variant="ghost" size="icon" @click="emit('minimize')">
          <IconMinus class="h-3.5 w-3.5" />
        </UiButton>
      </UiTooltip>
    </template>

    <!-- Battle list -->
    <div v-if="!isDefense && battleInfo.fleets.length > 0" class="mb-2 flex flex-col gap-1">
      <button
        v-for="(fleet, idx) in battleInfo.fleets"
        :key="idx"
        type="button"
        class="flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2 py-1 text-left text-[11px] transition-colors"
        :class="idx === mainBattleIndex
          ? 'border-accent bg-accent-soft text-text-primary'
          : 'border-border-subtle bg-elevated/60 text-text-secondary hover:border-border-strong'"
        @click="airCalcStore.setMainBattle(idx)"
      >
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="shrink-0 font-semibold tabular-nums">{{ idx + 1 }}</span>
          <span class="truncate">{{ formatArea(fleet.area, fleet.nodeName) }}</span>
        </div>
        <span class="shrink-0 text-[10px] text-text-muted tabular-nums">
          {{ t('Common.制空') }} {{ fleet.fullAirPower }}
        </span>
      </button>
    </div>

    <!-- Active enemy fleet summary -->
    <div v-if="currentFleet" class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center justify-between gap-1 rounded bg-subtle px-2 py-1 text-[10px] text-text-secondary tabular-nums">
        <span>{{ getFormationLabel(currentFleet.formation) }}</span>
        <span>
          {{ t('Common.制空') }} <strong class="text-text-primary">{{ isDefense ? currentFleet.fullAirbaseAirPower : currentFleet.fullAirPower }}</strong>
        </span>
        <span v-if="!isDefense && currentFleet.fullAirbaseAirPower !== currentFleet.fullAirPower">
          {{ t('Common.基地制空') }} <strong class="text-text-primary">{{ currentFleet.fullAirbaseAirPower }}</strong>
        </span>
      </div>

      <div v-if="visibleEnemies.length === 0" class="rounded border border-dashed border-border-strong py-6 text-center text-xs text-text-muted">
        {{ t('UI.敵艦隊が設定されていません。') }}
      </div>

      <div v-else class="flex flex-col gap-1">
        <UiTooltip
          v-for="(enemy, idx) in visibleEnemies"
          :key="`${enemy.data.id}-${idx}`"
          side="bottom"
          align="start"
          follow-cursor
          class="max-w-[calc(100vw-16px)] p-2.5"
        >
          <div class="flex items-center gap-2 rounded border border-border-subtle bg-elevated/60 px-1.5 py-1 transition-colors hover:border-border-strong">
            <img
              :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
              :alt="getEnemyName(enemy)"
              class="h-[26px] w-[104px] shrink-0 rounded-xs object-contain"
            />
            <div class="min-w-0 flex-1">
              <div class="truncate text-[11px] font-medium text-text-primary">{{ getEnemyName(enemy) }}</div>
              <div class="flex items-center gap-2 text-[10px] text-text-muted tabular-nums">
                <span>{{ t('Common.制空') }} {{ isDefense ? enemy.fullLBAirPower : enemy.fullAirPower }}</span>
                <span v-if="enemy.allPlaneDeathRate > 0" class="text-status-success">
                  {{ t('UI.枯') }} {{ enemy.allPlaneDeathRate }}%
                </span>
              </div>
            </div>
          </div>
          <template #content>
            <EnemyTooltip :enemy="enemy" />
          </template>
        </UiTooltip>
      </div>
    </div>
  </UiCard>
</template>
