<script setup lang="ts">
import { computed, toRef } from 'vue';
import { useI18n } from 'vue-i18n';
import IconLoading from '~icons/mdi/loading';
import IconMinus from '~icons/mdi/minus';
import IconPackageVariantClosed from '~icons/mdi/package-variant-closed';
import IconRefresh from '~icons/mdi/refresh';
import IconShieldAirplane from '~icons/mdi/shield-airplane';
import IconSwordCross from '~icons/mdi/sword-cross';
import IconTimerOutline from '~icons/mdi/timer-outline';
import CommonCalc from '@/classes/commonCalc';
import Const, { AIR_STATE, CELL_TYPE } from '@/classes/const';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { UiBadge, UiButton, UiCard, UiSelect, UiSeparator, UiTooltip } from '@/components/ui';

interface Props {
  showMinimize?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showMinimize: false,
});

const emit = defineEmits<{
  minimize: [];
}>();

const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();

// 計算結果は同じインスタンスへ書き戻される。computed では参照が同じだと通知が止まるため getter を使う
const manager = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager;
});

const mainBattleIndex = computed(() => manager.value.mainBattle);
const activeEnemyFleet = computed(() => manager.value.battleInfo.fleets[mainBattleIndex.value]);
const mainResult = computed(() => manager.value.fleetInfo.mainFleet.mainResult);

const airStateMap = {
  [AIR_STATE.KAKUHO]: { code: 'AS+', labelKey: 'Common.確保', variant: 'as-plus' as const, barClass: 'bg-air-as-plus' },
  [AIR_STATE.YUSEI]: { code: 'AS', labelKey: 'Common.優勢', variant: 'as' as const, barClass: 'bg-air-as' },
  [AIR_STATE.KINKO]: { code: 'AP', labelKey: 'Common.拮抗', variant: 'ap' as const, barClass: 'bg-air-ap' },
  [AIR_STATE.RESSEI]: { code: 'AD', labelKey: 'Common.劣勢', variant: 'ad' as const, barClass: 'bg-air-ad' },
  [AIR_STATE.SOSHITSU]: { code: 'AI', labelKey: 'Common.喪失', variant: 'ai' as const, barClass: 'bg-air-ai' },
  [AIR_STATE.NONE]: { code: '--', labelKey: 'Common.なし', variant: 'neutral' as const, barClass: 'bg-border-strong' },
};

const currentAirState = computed(() => {
  const val = mainResult.value.airState.value;
  return airStateMap[val as keyof typeof airStateMap] ?? airStateMap[AIR_STATE.NONE];
});

const borders = computed(() => CommonCalc.getAirStatusBorder(mainResult.value.avgEnemyAirPower));

const probSegments = computed(() => {
  const rates = mainResult.value.rates;
  const order = [
    AIR_STATE.KAKUHO,
    AIR_STATE.YUSEI,
    AIR_STATE.KINKO,
    AIR_STATE.RESSEI,
    AIR_STATE.SOSHITSU,
  ];
  return order
    .map((state) => ({
      state,
      code: airStateMap[state].code,
      label: t(airStateMap[state].labelKey),
      value: rates[state] ?? 0,
      colorClass: airStateMap[state].barClass,
    }))
    .filter((s) => s.value > 0);
});

const formationOptions = computed(() =>
  Const.FORMATIONS.map((f) => ({
    value: String(f.value),
    label: t(`Common.${f.text}`),
  })),
);

const currentFormationValue = computed(() => {
  const val = activeEnemyFleet.value?.mainFleetFormation ?? manager.value.fleetInfo.mainFleet.formation;
  return String(val);
});

const estimatedBauxite = computed(() => Math.round(mainResult.value.avgDownSlot * 5));
const totalAirbaseBauxite = computed(() =>
  manager.value.airbaseInfo.airbases.reduce((sum, ab) => sum + (ab.totalSupplyBauxite || 0), 0),
);
const totalAirbaseSteel = computed(() =>
  manager.value.airbaseInfo.airbases.reduce((sum, ab) => sum + (ab.totalUsedSteel || 0), 0),
);

const mainAaCutInRate = computed(() => {
  const list = manager.value.fleetInfo.mainFleet.shootDownList;
  if (!list || list.length <= 1) return 0;
  const rate = list[list.length - 2].border;
  return Math.round(rate * 100);
});

const scoutScore = computed(() => {
  const f = manager.value.fleetInfo.mainFleet;
  return f.fleetRosCorr ?? 0;
});

const battleTabs = computed(() =>
  manager.value.battleInfo.fleets.map((ef, idx) => {
    const mapInfo = masterStore.maps.find((m) => m.area === ef.area);
    const label = ef.nodeName ? `${idx + 1}: ${ef.nodeName}` : t('Enemies.x戦目', { number: idx + 1 });
    const isBoss = Boolean(mapInfo?.boss?.includes(ef.nodeName));
    return { idx, label, isBoss };
  }),
);

const defenseSummary = computed(() => {
  const lb = manager.value.airbaseInfo;
  const enemy = manager.value.battleInfo.airRaidFleet;
  const isSuper = enemy.cellType === CELL_TYPE.SUPER_HIGH_AIR_RAID;
  const isHigh = enemy.cellType === CELL_TYPE.HIGH_AIR_RAID;
  const power = isSuper
    ? lb.fullSuperHighDefenseAirPower
    : isHigh
      ? lb.highDefenseAirPower
      : lb.defenseAirPower;
  return {
    isSuper,
    isHigh,
    power,
    enemyPower: enemy.airbaseAirPower,
    results: isSuper ? lb.superHighAirRaidResults : [lb.airbases[0]?.resultWave1].filter(Boolean),
  };
});

function handleFormationChange(val: string): void {
  const num = Number(val);
  if (Number.isFinite(num)) {
    void airCalcStore.changeFormation(num);
  }
}
</script>

<template>
  <UiCard compact class="border-border-strong/70">
    <template #header>
      <div class="flex min-w-0 flex-wrap items-center gap-1.5">
        <span class="text-xs font-semibold text-text-primary">{{ t('Result.計算結果') }}</span>

        <!-- Battle selector chips -->
        <div v-if="!manager.isDefense && battleTabs.length > 1" class="flex flex-wrap items-center gap-1">
          <button
            v-for="tab in battleTabs"
            :key="tab.idx"
            type="button"
            class="inline-flex h-5 cursor-pointer items-center gap-1 rounded border px-1.5 text-[10px] font-medium transition-colors"
            :class="tab.idx === mainBattleIndex
              ? 'border-accent bg-accent-soft text-text-primary'
              : 'border-border-subtle bg-elevated text-text-muted hover:text-text-primary'"
            @click="airCalcStore.setMainBattle(tab.idx)"
          >
            <span>{{ tab.label }}</span>
            <span v-if="tab.isBoss" class="text-[9px] text-status-danger">B</span>
          </button>
        </div>

        <UiBadge v-if="manager.isDefense" variant="warning" size="xs">
          {{ t('Airbase.防空') }}
        </UiBadge>

        <span
          v-if="airCalcStore.showCalculatingIndicator"
          class="inline-flex items-center gap-1 text-[10px] text-accent"
        >
          <IconLoading class="h-3 w-3 animate-spin" />
          <span>{{ t('UI.計算中') }}</span>
        </span>
      </div>
    </template>

    <template #actions>
      <div class="flex flex-wrap items-center gap-1.5">
        <span
          v-if="airCalcStore.lastSimulationCount > 0"
          class="hidden items-center gap-1 rounded bg-subtle px-1.5 py-0.5 text-[10px] text-text-muted tabular-nums sm:inline-flex"
        >
          <IconTimerOutline class="h-3 w-3" />
          <span>{{ airCalcStore.lastSimulationCount.toLocaleString() }}{{ t('UI.回') }} · {{ airCalcStore.lastDurationMs.toFixed(1) }}ms</span>
        </span>

        <div v-if="!manager.isDefense" class="hidden w-36 sm:block">
          <UiSelect
            :model-value="currentFormationValue"
            :options="formationOptions"
            @update:model-value="handleFormationChange"
          />
        </div>

        <UiButton
          variant="secondary"
          size="sm"
          :disabled="airCalcStore.moreCalculateRequested || airCalcStore.isCalculating"
          @click="airCalcStore.runMoreSimulation(100000)"
        >
          <IconRefresh class="h-3.5 w-3.5 text-accent" />
          <span class="hidden sm:inline">{{ t('UI.10万回計算') }}</span>
        </UiButton>

        <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="emit('minimize')">
            <IconMinus class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </template>

    <!-- Defense Mode Result -->
    <div v-if="manager.isDefense" class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center gap-3 text-xs tabular-nums">
        <UiBadge variant="info" size="sm">
          {{ defenseSummary.isSuper ? t('Common.超重爆') : defenseSummary.isHigh ? t('Common.重爆') : t('Airbase.防空') }}
        </UiBadge>
        <span class="text-text-secondary">
          {{ t('Common.制空値') }} <strong class="text-lg font-bold text-text-primary">{{ defenseSummary.power }}</strong>
          / {{ t('Common.敵制空値') }} <strong>{{ defenseSummary.enemyPower }}</strong>
        </span>
      </div>
      <div v-if="defenseSummary.results.length > 0" class="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div
          v-for="(res, idx) in defenseSummary.results"
          :key="idx"
          class="flex items-center justify-between rounded border border-border-subtle bg-elevated px-2.5 py-1.5 text-xs tabular-nums"
        >
          <span class="text-text-muted">{{ defenseSummary.isSuper ? `Wave ${idx + 1}` : t('Airbase.防空') }}</span>
          <UiBadge :variant="(airStateMap[res.airState.value as keyof typeof airStateMap] ?? airStateMap[AIR_STATE.NONE]).variant" size="xs">
            {{ (airStateMap[res.airState.value as keyof typeof airStateMap] ?? airStateMap[AIR_STATE.NONE]).code }} · {{ res.avgAirPower }}
          </UiBadge>
        </div>
      </div>
    </div>

    <!-- Normal Sortie Mode Result -->
    <template v-else>
      <div class="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-2">
            <UiBadge :variant="currentAirState.variant" size="sm" class="px-2.5 py-1 text-xs">
              {{ currentAirState.code }} · {{ t(currentAirState.labelKey) }}
            </UiBadge>
            <div class="flex items-baseline gap-1 tabular-nums">
              <span class="text-xl font-bold leading-none text-text-primary">{{ mainResult.avgAirPower }}</span>
              <span class="text-[11px] text-text-muted">
                / {{ t('UI.敵制空') }} {{ mainResult.avgEnemyAirPower }}
                <span v-if="mainResult.isUnknownEnemyAirPower" class="text-status-warning">?</span>
              </span>
            </div>
          </div>

          <UiSeparator orientation="vertical" class="hidden h-5 sm:block" />

          <div class="flex items-center gap-2 text-[11px] tabular-nums">
            <span class="text-text-muted">{{ t('Common.確保') }} <strong class="text-air-as-plus">{{ borders[0] }}</strong></span>
            <span class="text-text-muted">{{ t('Common.優勢') }} <strong class="text-air-as">{{ borders[1] }}</strong></span>
            <span class="text-text-muted">{{ t('Common.拮抗') }} <strong class="text-air-ap">{{ borders[2] }}</strong></span>
          </div>
        </div>

        <!-- KPI Chips -->
        <div class="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
          <div class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-0.5">
            <IconShieldAirplane class="h-3.5 w-3.5 text-status-info" />
            <span class="text-text-muted">{{ t('Fleet.対空CI') }}</span>
            <strong class="text-text-primary">{{ mainAaCutInRate }}%</strong>
          </div>
          <div class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-0.5">
            <IconPackageVariantClosed class="h-3.5 w-3.5 text-remodel" />
            <span class="text-text-muted">{{ t('UI.ボーキ目安') }}</span>
            <strong class="text-text-primary">{{ estimatedBauxite + totalAirbaseBauxite }}</strong>
          </div>
          <div
            v-if="mainResult.avgUsedSteels > 0 || totalAirbaseSteel > 0"
            class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-0.5"
          >
            <IconSwordCross class="h-3.5 w-3.5 text-text-secondary" />
            <span class="text-text-muted">{{ t('UI.鋼材') }}</span>
            <strong class="text-text-primary">{{ Math.round(mainResult.avgUsedSteels) + totalAirbaseSteel }}</strong>
          </div>
          <div class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-0.5">
            <span class="text-text-muted">{{ t('UI.索敵補正') }}</span>
            <strong class="text-text-primary">{{ scoutScore }}</strong>
          </div>
        </div>
      </div>

      <!-- Air state probability bar -->
      <div class="mt-2.5 flex items-center gap-2">
        <span class="shrink-0 text-[10px] font-medium text-text-muted">{{ t('UI.制空分布') }}</span>
        <div class="flex h-2.5 flex-1 overflow-hidden rounded-full bg-subtle">
          <div
            v-for="seg in probSegments"
            :key="seg.state"
            :class="[seg.colorClass, 'h-full transition-all duration-150']"
            :style="{ width: `${seg.value}%` }"
            :title="`${seg.label}: ${seg.value}%`"
          ></div>
        </div>
        <div class="hidden shrink-0 items-center gap-2 text-[10px] font-medium tabular-nums sm:flex">
          <span v-for="seg in probSegments" :key="seg.state" class="flex items-center gap-1 text-text-secondary">
            <span :class="[seg.colorClass, 'h-2 w-2 rounded-full']"></span>
            <span>{{ seg.code }} {{ seg.value.toFixed(1) }}%</span>
          </span>
        </div>
      </div>
    </template>
  </UiCard>
</template>
