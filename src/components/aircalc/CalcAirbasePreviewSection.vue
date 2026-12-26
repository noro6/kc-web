<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplaneTakeoff from '~icons/mdi/airplane-takeoff';
import IconMinus from '~icons/mdi/minus';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import { AB_MODE, AIR_STATE } from '@/classes/const';
import { useAirCalcStore } from '@/stores/airCalc';
import { useUiStore } from '@/stores/ui';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiBadge, UiButton, UiCard, UiSwitch, UiTooltip } from '@/components/ui';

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
const ui = useUiStore();

const airbaseInfo = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.airbaseInfo;
});

const modeOptions = [
  { value: AB_MODE.BATTLE, labelKey: 'Airbase.出撃', activeClass: 'bg-status-danger-soft text-status-danger font-semibold' },
  { value: AB_MODE.DEFENSE, labelKey: 'Airbase.防空', activeClass: 'bg-status-info-soft text-status-info font-semibold' },
  { value: AB_MODE.WAIT, labelKey: 'Airbase.待機', activeClass: 'bg-accent-soft text-text-primary font-semibold' },
];

const airStateBadgeMap: Record<number, { code: string; variant: 'as-plus' | 'as' | 'ap' | 'ad' | 'ai' | 'neutral' }> = {
  [AIR_STATE.KAKUHO]: { code: 'AS+', variant: 'as-plus' },
  [AIR_STATE.YUSEI]: { code: 'AS', variant: 'as' },
  [AIR_STATE.KINKO]: { code: 'AP', variant: 'ap' },
  [AIR_STATE.RESSEI]: { code: 'AD', variant: 'ad' },
  [AIR_STATE.SOSHITSU]: { code: 'AI', variant: 'ai' },
  [AIR_STATE.NONE]: { code: '--', variant: 'neutral' },
};

function setMode(index: number, mode: number): void {
  const current = airbaseInfo.value;
  const nextAirbases = current.airbases.slice();
  nextAirbases[index] = new Airbase({ airbase: current.airbases[index], mode });
  const nextInfo = new AirbaseInfo({ info: current, airbases: nextAirbases });
  void airCalcStore.updateAirbase(nextInfo);
}

function toggleDefenseMode(isDefense: boolean): void {
  const nextInfo = new AirbaseInfo({ info: airbaseInfo.value, isDefense });
  void airCalcStore.updateAirbase(nextInfo);
}

function formatTargetLabel(ab: Airbase): string {
  const fleets = airCalcStore.calcManager.battleInfo.fleets;
  const uniq = Array.from(new Set(ab.battleTarget)).filter((i) => i >= 0 && i < fleets.length);
  if (uniq.length === 0) return '-';
  return uniq.map((i) => fleets[i].nodeName || `${i + 1}${t('Enemies.戦目')}`).join(' / ');
}

function handleSlotSelect(): void {
  ui.notify(t('UI.装備編集UIはStep2-2で接続予定です。'), 'info');
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex items-center gap-1.5">
        <IconAirplaneTakeoff class="h-3.5 w-3.5 text-accent" />
        <h3 class="text-xs font-semibold text-text-primary">{{ t('Airbase.基地航空隊') }}</h3>
        <UiBadge variant="neutral" size="xs">{{ airbaseInfo.airbases.length }}</UiBadge>
      </div>
    </template>
    <template #actions>
      <div class="flex items-center gap-2">
        <UiSwitch
          :model-value="airbaseInfo.isDefense"
          :label="t('Airbase.防空計算モード')"
          @update:model-value="toggleDefenseMode"
        />
        <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="emit('minimize')">
            <IconMinus class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </template>

    <div class="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
      <div
        v-for="(unit, idx) in airbaseInfo.airbases"
        :key="idx"
        class="flex flex-col rounded-md border border-border-subtle bg-elevated/60 p-2"
      >
        <div class="mb-1.5 flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-1.5">
            <span class="truncate text-xs font-semibold text-text-primary">
              {{ t('Airbase.第x航空隊', { number: idx + 1 }) }}
            </span>
            <span
              v-if="unit.mode === AB_MODE.BATTLE"
              class="truncate rounded bg-subtle px-1 py-0.5 text-[10px] text-text-secondary"
            >
              {{ formatTargetLabel(unit) }}
            </span>
          </div>

          <div class="flex shrink-0 items-center gap-0.5 rounded border border-border-subtle bg-surface p-0.5">
            <button
              v-for="opt in modeOptions"
              :key="opt.value"
              type="button"
              class="cursor-pointer rounded px-1.5 py-0.5 text-[10px] transition-colors"
              :class="unit.mode === opt.value ? opt.activeClass : 'text-text-muted hover:bg-subtle hover:text-text-primary'"
              @click="setMode(idx, opt.value)"
            >
              {{ t(opt.labelKey) }}
            </button>
          </div>
        </div>

        <!-- Real equipment slot rows -->
        <div class="flex flex-col">
          <ItemSlotRow
            v-for="(item, slotIdx) in unit.items"
            :key="slotIdx"
            :item="item"
            :index="slotIdx"
            :max-slot="item.data.airbaseMaxSlot"
            :init-slot="item.data.airbaseMaxSlot"
            is-airbase
            :is-defense="unit.mode === AB_MODE.DEFENSE"
            readonly
            @select="handleSlotSelect"
          />
        </div>

        <!-- Footer stats -->
        <div class="mt-1.5 flex flex-wrap items-center justify-between gap-1 border-t border-border-subtle pt-1 text-[10px] text-text-muted tabular-nums">
          <span>
            {{ t('Common.制空') }}
            <strong class="text-text-primary">
              {{ unit.mode === AB_MODE.DEFENSE ? unit.defenseAirPower : unit.fullAirPower }}
            </strong>
          </span>
          <span>{{ t('Common.半径') }} <strong class="text-text-primary">{{ unit.radius || 0 }}</strong></span>
          <span>{{ t('Common.コスト') }} <strong class="text-text-primary">{{ unit.totalSupplyBauxite || 0 }}</strong></span>
          <div v-if="unit.mode === AB_MODE.BATTLE && unit.items.some((i) => i.data.id > 0)" class="flex items-center gap-1">
            <UiBadge
              :variant="(airStateBadgeMap[unit.resultWave1.airState.value] ?? airStateBadgeMap[AIR_STATE.NONE]).variant"
              size="xs"
            >
              1: {{ (airStateBadgeMap[unit.resultWave1.airState.value] ?? airStateBadgeMap[AIR_STATE.NONE]).code }}
            </UiBadge>
            <UiBadge
              :variant="(airStateBadgeMap[unit.resultWave2.airState.value] ?? airStateBadgeMap[AIR_STATE.NONE]).variant"
              size="xs"
            >
              2: {{ (airStateBadgeMap[unit.resultWave2.airState.value] ?? airStateBadgeMap[AIR_STATE.NONE]).code }}
            </UiBadge>
          </div>
        </div>
      </div>
    </div>
  </UiCard>
</template>
