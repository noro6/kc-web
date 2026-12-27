<script setup lang="ts">
import { computed, shallowRef, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlert from '~icons/mdi/alert';
import IconArrowDown from '~icons/mdi/arrow-down';
import IconChartAreaspline from '~icons/mdi/chart-areaspline';
import IconLoading from '~icons/mdi/loading';
import IconMinus from '~icons/mdi/minus';
import IconRefresh from '~icons/mdi/refresh';
import IconTimerOutline from '~icons/mdi/timer-outline';
import AirCalcResult from '@/classes/airCalcResult';
import CommonCalc from '@/classes/commonCalc';
import Const, { AIR_STATE, CELL_TYPE } from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import {
  evaluateAirbaseRangeErrors,
  summarizeFleetLossRisk,
} from '@/composables/calcSummaryLogic';
import { getEnemyCellIconPath, isBossCell } from '@/composables/enemyMutations';
import { evaluateScoutWarnings } from '@/composables/fleetWarnings';
import {
  getAirStateBadgeVariant,
  getDeathRateSeverity,
} from '@/composables/mainResultLogic';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import AirStatusResultBar from '@/components/airbase/AirStatusResultBar.vue';
import { UiBadge, UiButton, UiCard, UiSelect, UiTooltip } from '@/components/ui';

interface Props {
  showMinimize?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showMinimize: false,
});

const emit = defineEmits<{
  minimize: [];
}>();

const RISK_TOOLTIP_LIMIT = 8;

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

// 計算結果は同じインスタンスへ書き戻される。computed では参照が同じだと通知が止まるため getter を使う
const manager = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager;
});

const mainBattleIndex = computed(() => manager.value.mainBattle);
const battles = computed(() => manager.value.battleInfo.fleets);
const activeEnemyFleet = computed(() => battles.value[mainBattleIndex.value]);
const mainFleet = computed(() => manager.value.fleetInfo.mainFleet);

// 再計算直後の一時的な results 縮小（長さ 1 リセット等）でバッジやバーが点滅するのを防ぐ
const displayedResults = shallowRef<AirCalcResult[]>(mainFleet.value.results);

watch(
  [() => mainFleet.value.results, () => airCalcStore.isCalculating, () => battles.value.length],
  ([nextResults, calculating, battleCount]) => {
    if (
      !calculating
      || displayedResults.value.length !== battleCount
      || nextResults.length >= battleCount
    ) {
      displayedResults.value = nextResults;
    }
  },
  { immediate: true },
);

const emptyResult = new AirCalcResult();
const displayedMainResult = computed(() => (
  displayedResults.value[mainBattleIndex.value] ?? mainFleet.value.mainResult ?? emptyResult
));

const mainAirStateRate = computed(() => {
  const res = displayedMainResult.value;
  if (res.airState.value === AIR_STATE.NONE) return 0;
  return Math.round((res.rates[res.airState.value] ?? 0) * 10) / 10;
});

const borders = computed(() => CommonCalc.getAirStatusBorder(displayedMainResult.value.avgEnemyAirPower));

const formationOptions = computed(() =>
  Const.FORMATIONS.map((f) => ({
    value: String(f.value),
    label: locale.value !== 'ja' ? t(`Common.${f.text}`) : f.text,
  })),
);

const currentFormationValue = computed(() => {
  const val = activeEnemyFleet.value?.mainFleetFormation ?? mainFleet.value.formation;
  return String(val);
});

const battleTabs = computed(() =>
  battles.value.map((ef, idx) => {
    const label = ef.nodeName ? `${idx + 1}: ${ef.nodeName}` : t('Enemies.x戦目', { number: idx + 1 });
    const isBoss = isBossCell(ef, masterStore.maps);
    const cellIconPath = getEnemyCellIconPath(ef, masterStore.maps, false);
    const foundCellType = Const.CELL_TYPES.find((c) => c.value === ef.cellType);
    const cellTypeLabel = foundCellType ? t(`Common.${foundCellType.text}`) : '';
    const result = displayedResults.value[idx];
    return {
      idx,
      label,
      nodeName: ef.nodeName,
      isBoss,
      cellIconPath,
      cellTypeLabel,
      result,
    };
  }),
);

const lossRisk = computed(() => summarizeFleetLossRisk(mainFleet.value));
const visibleSlotRisks = computed(() => lossRisk.value.slotRisks.slice(0, RISK_TOOLTIP_LIMIT));
const hiddenSlotRiskCount = computed(() => Math.max(0, lossRisk.value.slotRisks.length - RISK_TOOLTIP_LIMIT));
const visibleCarrierRisks = computed(() => lossRisk.value.carrierRisks.slice(0, RISK_TOOLTIP_LIMIT));
const hiddenCarrierRiskCount = computed(() => Math.max(0, lossRisk.value.carrierRisks.length - RISK_TOOLTIP_LIMIT));

const existUnknownEnemy = computed(() => battles.value.some((v) => v.existUnknownEnemy));
const rangeError = computed(() => (
  evaluateAirbaseRangeErrors(manager.value.airbaseInfo.airbases, battles.value)
));
const scoutWarning = computed(() => (
  evaluateScoutWarnings(manager.value.fleetInfo, manager.value.battleInfo)
));

const rangeErrorTargetLabel = computed(() => {
  const nums = rangeError.value.airbaseNumbers;
  if (!nums.length) return '';
  if (locale.value !== 'ja') return nums.map((n) => `#${n}`).join(', ');
  return `第${nums.join(', 第')}`;
});

const rangeErrorDetail = computed(() => {
  const { airbaseNumbers, hasVariableRadius } = rangeError.value;
  if (!airbaseNumbers.length) return '';
  if (locale.value !== 'ja') {
    const target = airbaseNumbers.map((n) => t('Airbase.第x基地航空隊', { number: n })).join(' & ');
    return hasVariableRadius
      ? t('Airbase.{target}基地航空隊の半径が不足している可能性があります。', { target })
      : t('Airbase.{target}基地航空隊の半径が不足しています。', { target });
  }
  const label = `第${airbaseNumbers.join(', 第')}`;
  return hasVariableRadius
    ? `${label}基地航空隊の半径が不足している可能性があります。`
    : `${label}基地航空隊の半径が不足しています。`;
});

const hasArScoreWarning = computed(() => (
  scoutWarning.value.arScoreBorder > 0 && scoutWarning.value.arScore < scoutWarning.value.arScoreBorder
));

const hasAnyWarning = computed(() => (
  existUnknownEnemy.value
  || rangeError.value.airbaseNumbers.length > 0
  || scoutWarning.value.losRequired > 0
  || hasArScoreWarning.value
));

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
  const enemyPower = enemy.airbaseAirPower;
  return {
    isSuper,
    isHigh,
    power,
    enemyPower,
    isUnknownEnemy: enemy.existUnknownEnemy,
    borders: CommonCalc.getAirStatusBorder(enemyPower),
    normalResult: lb.airbases[0]?.resultWave1 ?? emptyResult,
    superResults: lb.superHighAirRaidResults,
  };
});

function getShipName(master: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(master).map((v) => (v ? t(v) : '')).join('');
  }
  return master.name || '';
}

function getRiskChipClass(rate: number): string {
  const severity = getDeathRateSeverity(rate);
  if (severity === 3) return 'border-status-danger/45 bg-status-danger-soft/50 text-status-danger';
  if (severity === 2) return 'border-status-warning/45 bg-status-warning-soft/45 text-status-warning';
  if (severity === 1) return 'border-border-subtle bg-elevated text-text-secondary';
  return 'border-border-subtle bg-elevated/70 text-text-muted';
}

function handleFormationChange(val: string): void {
  const num = Number(val);
  if (Number.isFinite(num)) {
    void airCalcStore.changeFormation(num);
  }
}

function scrollToDetail(): void {
  document.getElementById('main-result-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
</script>

<template>
  <UiCard compact class="border-border-strong/70">
    <template #header>
      <div class="flex min-w-0 flex-wrap items-center gap-1.5">
        <div class="flex shrink-0 items-center gap-1">
          <IconChartAreaspline class="h-3.5 w-3.5 text-accent" />
          <span class="text-xs font-semibold text-text-primary">{{ t('Result.計算結果') }}</span>
        </div>

        <!-- Defense mode badge -->
        <UiBadge v-if="manager.isDefense" variant="warning" size="xs">
          {{ defenseSummary.isSuper ? t('Common.超重爆') : defenseSummary.isHigh ? t('Common.重爆') : t('Airbase.防空') }}
        </UiBadge>

        <!-- Multi-battle selector chips with cell icon & per-battle air state mini badges -->
        <div v-else-if="battleTabs.length > 1" class="flex flex-wrap items-center gap-1">
          <button
            v-for="tab in battleTabs"
            :key="tab.idx"
            type="button"
            class="inline-flex h-6 cursor-pointer items-center gap-1 rounded border px-1.5 text-[10px] font-medium tabular-nums transition-colors"
            :class="tab.idx === mainBattleIndex
              ? 'border-accent bg-accent-soft text-text-primary shadow-xs'
              : tab.isBoss
                ? 'border-status-danger/40 bg-status-danger-soft/20 text-text-secondary hover:border-status-danger hover:text-text-primary'
                : 'border-border-subtle bg-elevated text-text-muted hover:border-border-strong hover:text-text-primary'"
            @click="airCalcStore.setMainBattle(tab.idx)"
          >
            <img
              :src="assetUrl(tab.cellIconPath)"
              :alt="tab.cellTypeLabel"
              :title="tab.cellTypeLabel"
              class="h-3.5 w-auto max-w-[20px] shrink-0 object-contain"
            />
            <span>{{ tab.label }}</span>
            <UiBadge
              v-if="tab.result"
              :variant="getAirStateBadgeVariant(tab.result.airState.value)"
              size="xs"
              class="h-4 px-1 text-[9px] leading-none"
            >
              {{ t(`Common.${tab.result.airState.text}`) }}
            </UiBadge>
          </button>
        </div>

        <!-- Single-battle node label chip -->
        <div
          v-else-if="battleTabs[0]"
          class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium text-text-secondary"
          :class="battleTabs[0].isBoss
            ? 'border-status-danger/40 bg-status-danger-soft/20'
            : 'border-border-subtle bg-subtle/60'"
        >
          <img
            :src="assetUrl(battleTabs[0].cellIconPath)"
            :alt="battleTabs[0].cellTypeLabel"
            :title="battleTabs[0].cellTypeLabel"
            class="h-3.5 w-auto max-w-[20px] shrink-0 object-contain"
          />
          <span>{{ battleTabs[0].label }}</span>
        </div>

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

        <div v-if="!manager.isDefense" class="hidden w-32 sm:block">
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

        <UiTooltip v-if="!manager.isDefense && !props.showMinimize" :text="t('UI.計算結果の詳細へ移動')" side="bottom">
          <UiButton variant="ghost" size="sm" @click="scrollToDetail">
            <IconArrowDown class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">{{ t('UI.詳細へ') }}</span>
          </UiButton>
        </UiTooltip>

        <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="emit('minimize')">
            <IconMinus class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </template>

    <!-- Defense Mode Result -->
    <div v-if="manager.isDefense" class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div class="flex items-baseline gap-1.5 text-text-secondary">
          <span>{{ t('Common.制空値') }}</span>
          <strong class="text-lg font-bold leading-none text-text-primary">{{ defenseSummary.power }}</strong>
          <span class="text-[11px] text-text-muted">
            / {{ t('Common.敵制空値') }} {{ defenseSummary.enemyPower }}
            <span v-if="defenseSummary.isUnknownEnemy" class="font-semibold text-status-warning">?</span>
          </span>
        </div>
        <div class="flex items-center gap-2 text-[11px]">
          <span class="text-text-muted">{{ t('Common.確保') }} <strong class="text-air-as-plus">{{ defenseSummary.borders[0] }}</strong></span>
          <span class="text-text-muted">{{ t('Common.優勢') }} <strong class="text-air-as">{{ defenseSummary.borders[1] }}</strong></span>
          <span class="text-text-muted">{{ t('Common.拮抗') }} <strong class="text-air-ap">{{ defenseSummary.borders[2] }}</strong></span>
        </div>
      </div>

      <div v-if="defenseSummary.isSuper" class="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div
          v-for="(res, idx) in defenseSummary.superResults"
          :key="idx"
          class="flex items-center gap-2 rounded border border-border-subtle bg-elevated/60 px-2.5 py-1.5"
        >
          <span class="shrink-0 text-[10px] font-medium text-text-muted">{{ t('Airbase.第x波', { number: idx + 1 }) }}</span>
          <div class="min-w-0 flex-1">
            <AirStatusResultBar :result="res" dense />
          </div>
        </div>
      </div>
      <AirStatusResultBar v-else :result="defenseSummary.normalResult" />
    </div>

    <!-- Normal Sortie Mode Result -->
    <template v-else>
      <div class="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-4">
        <!-- B: Selected battle air power summary + unified AirStatusResultBar -->
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
          <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <UiBadge
                :variant="getAirStateBadgeVariant(displayedMainResult.airState.value)"
                size="sm"
                class="px-2 py-0.5 text-xs tabular-nums"
              >
                {{ t(`Common.${displayedMainResult.airState.text}`) }}
                <template v-if="displayedMainResult.airState.value !== AIR_STATE.NONE">
                  {{ mainAirStateRate }}%
                </template>
              </UiBadge>
              <div class="flex items-baseline gap-1 tabular-nums">
                <span class="text-lg font-bold leading-none text-text-primary">{{ displayedMainResult.avgAirPower }}</span>
                <span class="text-[11px] text-text-muted">
                  / {{ t('UI.敵制空') }} {{ displayedMainResult.avgEnemyAirPower }}
                  <span v-if="displayedMainResult.isUnknownEnemyAirPower" class="font-semibold text-status-warning">?</span>
                </span>
              </div>
            </div>

            <div class="flex items-center gap-2 text-[11px] tabular-nums">
              <span class="text-text-muted">{{ t('Common.確保') }} <strong class="text-air-as-plus">{{ borders[0] }}</strong></span>
              <span class="text-text-muted">{{ t('Common.優勢') }} <strong class="text-air-as">{{ borders[1] }}</strong></span>
              <span class="text-text-muted">{{ t('Common.拮抗') }} <strong class="text-air-ap">{{ borders[2] }}</strong></span>
            </div>
          </div>

          <AirStatusResultBar :result="displayedMainResult" hide-left-label />
        </div>

        <!-- C: Fleet aircraft loss risk summary -->
        <div
          v-if="lossRisk.hasAnyPlane"
          class="flex shrink-0 flex-wrap items-center gap-1.5 lg:border-l lg:border-border-subtle lg:pl-3.5"
        >
          <UiTooltip side="bottom" align="end" :delay-duration="150" class="max-w-xs p-2.5">
            <div
              class="inline-flex cursor-default items-center gap-1.5 rounded border px-2 py-1 text-[11px] tabular-nums"
              :class="getRiskChipClass(lossRisk.maxSlotDeathRate)"
            >
              <span class="text-[10px] opacity-85">{{ t('UI.最大全滅率') }}</span>
              <strong class="font-semibold">{{ lossRisk.maxSlotDeathRate }}%</strong>
            </div>
            <template #content>
              <div v-if="visibleSlotRisks.length === 0" class="text-[11px] text-text-muted">
                {{ t('UI.全滅スロットなし') }}
              </div>
              <div v-else class="flex flex-col gap-1 text-[11px] tabular-nums">
                <div
                  v-for="(entry, idx) in visibleSlotRisks"
                  :key="idx"
                  class="flex items-center justify-between gap-3"
                >
                  <div class="flex min-w-0 items-center gap-1">
                    <span class="max-w-20 shrink-0 truncate font-medium text-text-primary">{{ getShipName(entry.ship.data) }}</span>
                    <img :src="assetUrl(`img/type/icon${entry.item.data.iconTypeId}.png`)" alt="" class="h-3.5 w-3.5 shrink-0 object-contain" />
                    <span class="max-w-28 truncate text-text-secondary">{{ needTrans ? t(entry.item.data.name) : entry.item.data.name }}</span>
                  </div>
                  <span
                    class="shrink-0 font-semibold"
                    :class="getDeathRateSeverity(entry.deathRate) >= 3 ? 'text-status-danger' : getDeathRateSeverity(entry.deathRate) === 2 ? 'text-status-warning' : 'text-text-secondary'"
                  >
                    {{ entry.deathRate }}%
                  </span>
                </div>
                <div v-if="hiddenSlotRiskCount > 0" class="pt-0.5 text-right text-[10px] text-text-muted">
                  {{ t('UI.他x件', { count: hiddenSlotRiskCount }) }}
                </div>
              </div>
            </template>
          </UiTooltip>

          <UiTooltip v-if="lossRisk.hasAnyCarrier" side="bottom" align="end" :delay-duration="150" class="max-w-xs p-2.5">
            <div
              class="inline-flex cursor-default items-center gap-1.5 rounded border px-2 py-1 text-[11px] tabular-nums"
              :class="getRiskChipClass(lossRisk.maxAllPlaneDeathRate)"
            >
              <span class="text-[10px] opacity-85">{{ t('UI.最大棒立ち率') }}</span>
              <strong class="font-semibold">{{ lossRisk.maxAllPlaneDeathRate }}%</strong>
            </div>
            <template #content>
              <div v-if="visibleCarrierRisks.length === 0" class="text-[11px] text-text-muted">
                {{ t('UI.棒立ち空母なし') }}
              </div>
              <div v-else class="flex flex-col gap-1 text-[11px] tabular-nums">
                <div
                  v-for="(entry, idx) in visibleCarrierRisks"
                  :key="idx"
                  class="flex items-center justify-between gap-3"
                >
                  <span class="truncate font-medium text-text-primary">{{ getShipName(entry.ship.data) }}</span>
                  <span
                    class="shrink-0 font-semibold"
                    :class="getDeathRateSeverity(entry.allPlaneDeathRate) >= 3 ? 'text-status-danger' : getDeathRateSeverity(entry.allPlaneDeathRate) === 2 ? 'text-status-warning' : 'text-text-secondary'"
                  >
                    {{ entry.allPlaneDeathRate }}%
                  </span>
                </div>
                <div v-if="hiddenCarrierRiskCount > 0" class="pt-0.5 text-right text-[10px] text-text-muted">
                  {{ t('UI.他x件', { count: hiddenCarrierRiskCount }) }}
                </div>
              </div>
            </template>
          </UiTooltip>
        </div>
      </div>

      <!-- E: Warning pills (shown only when active) -->
      <div v-if="hasAnyWarning" class="mt-2 flex flex-wrap items-center gap-1.5">
        <UiTooltip v-if="existUnknownEnemy" side="bottom" align="start" class="max-w-xs p-2">
          <span class="inline-flex cursor-default items-center gap-1 rounded border border-status-warning/55 bg-status-warning-soft/60 px-2 py-0.5 text-[10px] font-medium text-status-warning">
            <IconAlert class="h-3 w-3 shrink-0" />
            <span>{{ t('UI.敵搭載数未確定') }}</span>
          </span>
          <template #content>
            <p class="text-[11px] text-text-primary">
              {{ t('Enemies.搭載数が未確定の敵艦が含まれています。') }}{{ t('Result.計算結果が実際の制空状態と異なる可能性があります。') }}
            </p>
          </template>
        </UiTooltip>

        <UiTooltip v-if="rangeError.airbaseNumbers.length > 0" side="bottom" align="start" class="max-w-xs p-2">
          <span class="inline-flex cursor-default items-center gap-1 rounded border border-status-warning/55 bg-status-warning-soft/60 px-2 py-0.5 text-[10px] font-medium text-status-warning">
            <IconAlert class="h-3 w-3 shrink-0" />
            <span>{{ t('UI.基地半径不足') }} ({{ rangeErrorTargetLabel }})</span>
          </span>
          <template #content>
            <p class="text-[11px] text-text-primary">{{ rangeErrorDetail }}</p>
          </template>
        </UiTooltip>

        <UiTooltip v-if="scoutWarning.losRequired > 0" side="bottom" align="start" class="max-w-xs p-2">
          <span class="inline-flex cursor-default items-center gap-1 rounded border border-status-warning/55 bg-status-warning-soft/60 px-2 py-0.5 text-[10px] font-medium text-status-warning tabular-nums">
            <IconAlert class="h-3 w-3 shrink-0" />
            <span>{{ t('UI.索敵不足') }} (Cn{{ scoutWarning.coefficient }}: {{ scoutWarning.losRequired }}+)</span>
          </span>
          <template #content>
            <p class="text-[11px] text-text-primary">
              {{ t('Fleet.索敵値が不足している可能性があります。', { LoS: scoutWarning.losRequired, num: scoutWarning.coefficient }) }}
            </p>
          </template>
        </UiTooltip>

        <UiTooltip v-if="hasArScoreWarning" side="bottom" align="start" class="max-w-xs p-2">
          <span class="inline-flex cursor-default items-center gap-1 rounded border border-status-info/55 bg-status-info-soft/60 px-2 py-0.5 text-[10px] font-medium text-status-info tabular-nums">
            <IconAlert class="h-3 w-3 shrink-0" />
            <span>{{ t('UI.航空偵察不足') }} ({{ Math.floor(10 * scoutWarning.arScore) / 10 }} / {{ scoutWarning.arScoreBorder }})</span>
          </span>
          <template #content>
            <p class="text-[11px] text-text-primary">
              {{ t('Fleet.航空偵察', { score: Math.floor(10 * scoutWarning.arScore) / 10, required: scoutWarning.arScoreBorder, success: scoutWarning.arScoreBorder * 2.2 }) }}
            </p>
          </template>
        </UiTooltip>
      </div>
    </template>
  </UiCard>
</template>
