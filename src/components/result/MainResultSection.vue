<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, toRef } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCamera from '~icons/mdi/camera';
import IconChartAreaspline from '~icons/mdi/chart-areaspline';
import IconMinus from '~icons/mdi/minus';
import IconRefresh from '~icons/mdi/refresh';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import { AB_MODE } from '@/classes/const';
import Convert from '@/classes/convert';
import type Enemy from '@/classes/enemy/enemy';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import Ship from '@/classes/fleet/ship';
import type Item from '@/classes/item/item';
import {
  calculateAirbaseResourceConsumption,
  calculateFleetResourceConsumption,
  calculateRemainingFuelAndAmmo,
  resolveShipLocationInFleetInfo,
} from '@/composables/mainResultLogic';
import type { PlaneDetailTarget } from '@/composables/usePlaneDetail';
import { captureElement } from '@/lib/captureElement';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiCard, UiTooltip } from '@/components/ui';
import MainResultBattleTabs from './MainResultBattleTabs.vue';
import MainResultEnemyTable from './MainResultEnemyTable.vue';
import MainResultPlaneTable from './MainResultPlaneTable.vue';
import MainResultSupportTable from './MainResultSupportTable.vue';
import PlaneDetailDialog from './PlaneDetailDialog.vue';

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
const settingStore = useSettingStore();
const ui = useUiStore();

const captureRef = ref<HTMLElement | null>(null);
const capturing = ref(false);
const detailOpen = ref(false);
const detailTarget = shallowRef<PlaneDetailTarget | null>(null);

// 計算結果は同一インスタンスへ書き戻されるため getter toRef で購読する
const manager = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager;
});

const mainBattle = computed(() => manager.value.mainBattle);
const battleInfo = computed(() => manager.value.battleInfo);
const fleetInfo = computed(() => manager.value.fleetInfo);
const mainFleet = computed(() => fleetInfo.value.mainFleet);
const airbases = computed(() => manager.value.airbaseInfo.airbases);
const activeEnemyFleet = computed(() => battleInfo.value.fleets[mainBattle.value]);

const hasBattleAirbase = computed(() => airbases.value.some((v) => v.mode === AB_MODE.BATTLE));
const existUnknownEnemy = computed(() => battleInfo.value.fleets.some((v) => v.existUnknownEnemy));
const consumptions = computed(() => battleInfo.value.getResourceConsumptions(masterStore.maps));
const remainingFuelAndAmmo = computed(() => calculateRemainingFuelAndAmmo(consumptions.value));
const fleetResource = computed(() => calculateFleetResourceConsumption(mainFleet.value.ships, consumptions.value));
const airbaseResource = computed(() => calculateAirbaseResourceConsumption(airbases.value));
const calcBauxite = computed(() => Math.round(5 * mainFleet.value.mainResult.avgDownSlot));
const calcSteel = computed(() => Math.round(mainFleet.value.mainResult.avgUsedSteels));
const formations = computed(() => battleInfo.value.fleets.map((f) => f.mainFleetFormation));

const calculateCount = computed(() =>
  airCalcStore.lastSimulationCount || settingStore.setting.simulationCount,
);

function handleRefresh(): void {
  void airCalcStore.runCalculation({ recordHistory: false });
}

function handleChangeBattle(index: number): void {
  void airCalcStore.setMainBattle(index);
}

function handleChangeFormation(formation: number): void {
  void airCalcStore.changeFormation(formation);
}

function handleSelectShip(ship: Ship): void {
  const loc = resolveShipLocationInFleetInfo(fleetInfo.value, ship);
  if (!loc) return;
  detailTarget.value = { kind: 'ship', ship, fleetIndex: loc.fleetIndex, shipIndex: loc.shipIndex };
  detailOpen.value = true;
}

function handleSelectAirbase(baseIndex: number): void {
  const airbase = airbases.value[baseIndex];
  if (!airbase) return;
  detailTarget.value = { kind: 'airbase', airbase, airbaseIndex: baseIndex };
  detailOpen.value = true;
}

function handleSelectEnemy(enemy: Enemy, enemyIndex: number): void {
  detailTarget.value = { kind: 'enemy', enemy, battleIndex: mainBattle.value, enemyIndex };
  detailOpen.value = true;
}

function handleCommitShip(payload: { fleetIndex: number; shipIndex: number; items: Item[] }): void {
  const baseFleet = fleetInfo.value.fleets[payload.fleetIndex];
  const baseShip = baseFleet?.ships[payload.shipIndex];
  if (!baseFleet || !baseShip) return;
  const ships = baseFleet.ships.slice();
  ships[payload.shipIndex] = new Ship({ ship: baseShip, items: payload.items });
  const fleets = fleetInfo.value.fleets.slice();
  fleets[payload.fleetIndex] = new Fleet({ fleet: baseFleet, ships });
  void airCalcStore.updateFleet(new FleetInfo({ info: fleetInfo.value, fleets }));
}

function handleCommitAirbase(payload: { airbaseIndex: number; items: Item[] }): void {
  const baseAirbase = airbases.value[payload.airbaseIndex];
  if (!baseAirbase) return;
  const nextList = airbases.value.slice();
  nextList[payload.airbaseIndex] = new Airbase({ airbase: baseAirbase, items: payload.items });
  void airCalcStore.updateAirbase(new AirbaseInfo({ info: manager.value.airbaseInfo, airbases: nextList }));
}

async function captureResult(): Promise<void> {
  if (!captureRef.value) return;
  capturing.value = true;
  await nextTick();
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  try {
    const canvas = await captureElement(captureRef.value);
    const imageType = settingStore.setting.imageType === 'png' ? 'png' : 'jpg';
    const link = document.createElement('a');
    link.href = canvas.toDataURL(imageType === 'png' ? 'image/png' : 'image/jpeg');
    link.download = `result_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${imageType}`;
    link.click();
  } catch (error) {
    console.error(error);
    ui.notify(t('UI.エラーが発生しました。'), 'error');
  } finally {
    capturing.value = false;
  }
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex items-center gap-1.5">
        <IconChartAreaspline class="h-3.5 w-3.5 text-accent" />
        <h3 class="text-xs font-semibold text-text-primary">{{ t('Result.計算結果') }}</h3>
      </div>
    </template>

    <template #actions>
      <div class="flex items-center gap-0.5">
        <UiTooltip :text="t('Result.再計算')" side="bottom">
          <UiButton variant="ghost" size="icon" :disabled="airCalcStore.isCalculating" @click="handleRefresh">
            <IconRefresh class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.スクリーンショットを保存')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="captureResult">
            <IconCamera class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="emit('minimize')">
            <IconMinus class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
      </div>
    </template>

    <div ref="captureRef" class="flex flex-col gap-3" :class="capturing ? 'w-[1000px] bg-surface p-3' : ''">
      <!-- Precision notice -->
      <div
        v-if="!airCalcStore.moreCalculateRequested && !capturing"
        class="flex flex-wrap items-center gap-2 rounded-md border border-status-info/50 bg-status-info-soft/40 px-3 py-2 text-xs text-text-primary"
      >
        <span>{{ t('Result.出撃x回分の計算結果が表示されています。', { number: calculateCount.toLocaleString() }) }}</span>
        <UiButton
          variant="primary"
          size="sm"
          :disabled="airCalcStore.moreCalculateRequested || airCalcStore.isCalculating"
          @click="airCalcStore.runMoreSimulation(100000)"
        >
          {{ t('Result.再計算して精度を上げる') }}
        </UiButton>
      </div>

      <!-- Unknown enemy warning -->
      <div
        v-if="existUnknownEnemy"
        class="rounded-md border border-status-warning/60 bg-status-warning-soft/50 px-3 py-2 text-xs text-status-warning"
      >
        {{ t('Enemies.搭載数が未確定の敵艦が含まれています。') }}{{ t('Result.計算結果が実際の制空状態と異なる可能性があります。') }}
      </div>

      <MainResultPlaneTable
        :fleet="mainFleet"
        :battle-count="battleInfo.battleCount"
        :results="mainFleet.results"
        :formations="formations"
        :remaining-fuel-and-ammo="remainingFuelAndAmmo"
        :fleet-resource="fleetResource"
        :airbase-resource="airbaseResource"
        :has-battle-airbase="hasBattleAirbase"
        :calc-steel="calcSteel"
        :calc-bauxite="calcBauxite"
        :capturing="capturing"
        @select-ship="handleSelectShip"
      />

      <MainResultBattleTabs
        :battles="battleInfo.fleets"
        :main-battle="mainBattle"
        :fleet="mainFleet"
        :airbases="airbases"
        @change-battle="handleChangeBattle"
        @change-formation="handleChangeFormation"
        @select-airbase="handleSelectAirbase"
      />

      <MainResultEnemyTable
        :enemy-fleet="activeEnemyFleet"
        :capturing="capturing"
        @select-enemy="handleSelectEnemy"
      />

      <MainResultSupportTable
        :fleet-info="fleetInfo"
        :enemy-fleet="activeEnemyFleet"
      />
    </div>

    <PlaneDetailDialog
      v-model:open="detailOpen"
      :target="detailTarget"
      @commit-ship="handleCommitShip"
      @commit-airbase="handleCommitAirbase"
    />
  </UiCard>
</template>
