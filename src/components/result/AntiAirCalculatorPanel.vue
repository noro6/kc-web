<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconFunctionVariant from '~icons/mdi/function-variant';
import Const from '@/classes/const';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type Enemy from '@/classes/enemy/enemy';
import {
  buildAntiAirCutInBreakdown,
  buildAntiAirCutInOptions,
  calculateStage2Table,
} from '@/composables/antiAirLogic';
import { useSettingStore } from '@/stores/setting';
import { UiNumberInput, UiPopover, UiSelect } from '@/components/ui';
import AntiAirCutInPanel from './AntiAirCutInPanel.vue';
import AntiAirFleetFormulaDetail from './AntiAirFleetFormulaDetail.vue';
import AntiAirStage2Table from './AntiAirStage2Table.vue';

interface Props {
  fleet: Fleet | EnemyFleet;
}

const SLOT_PRESETS = [12, 18, 24, 36] as const;

const props = defineProps<Props>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const ships = computed<(Ship | Enemy)[]>(() => {
  if (props.fleet instanceof EnemyFleet) {
    return props.fleet.enemies.filter((v) => v.data.id > 0);
  }
  return props.fleet.ships.filter((v) => v.isActive && !v.isEmpty);
});

const isEnemyMode = computed(() => props.fleet instanceof EnemyFleet);

const formation = ref(1);
const avoid = ref(0);
const attackerSlot = ref(18);
const adj1 = ref(1);
const adj2 = ref(1);
const cutInId = ref(0);
const isEnemyFormula = ref(false);
const isAirRaid = ref(false);
const isEnemyUnion = ref(false);

const isManual = computed(() => avoid.value === Const.MANUAL_AVOID);

watch(
  () => props.fleet,
  (fleet) => {
    const isEnemy = fleet instanceof EnemyFleet;
    isEnemyFormula.value = isEnemy;
    formation.value = fleet.formation;
    cutInId.value = 0;
  },
  { immediate: true },
);

watch(avoid, (val) => {
  if (val !== Const.MANUAL_AVOID) {
    const found = Const.AVOID_TYPE.find((v) => v.value === val);
    if (found) {
      adj1.value = found.c1;
      adj2.value = found.c2;
    }
  }
});

const formationOptions = computed(() =>
  Const.FORMATIONS.map((f) => ({
    value: String(f.value),
    label: locale.value !== 'ja' ? t(`Common.${f.text}`) : f.text,
  })),
);

const avoidOptions = computed(() =>
  Const.AVOID_TYPE.map((a) => ({
    value: String(a.value),
    label: locale.value !== 'ja' ? t(`Common.回避性能.${a.text}`) : a.text,
  })),
);

const currentAvoidHint = computed(() => {
  if (isManual.value) return '';
  const found = Const.AVOID_TYPE.find((v) => v.value === avoid.value);
  if (!found) return '';
  return `×${found.c1} / ×${found.c2}`;
});

const cutInOptions = computed(() =>
  buildAntiAirCutInOptions(props.fleet, t('Result.不発')),
);

const cutInSelectOptions = computed(() =>
  cutInOptions.value.map((opt) => ({
    value: String(opt.value),
    label: opt.label,
  })),
);

const baseCalcParams = computed(() => ({
  fleet: props.fleet,
  ships: ships.value,
  formationValue: formation.value,
  avoidValue: avoid.value,
  adj1: adj1.value,
  adj2: adj2.value,
  attackerSlot: attackerSlot.value,
  isEnemyFormula: isEnemyFormula.value,
  isAirRaid: isAirRaid.value,
  isEnemyUnion: isEnemyUnion.value,
}));

const stage2Result = computed(() => calculateStage2Table({
  ...baseCalcParams.value,
  cutInId: cutInId.value,
}));

const cutInBreakdown = computed(() => buildAntiAirCutInBreakdown(
  props.fleet,
  ships.value,
  t('Result.不発'),
));

const isUnionFleetDisplay = computed(() => props.fleet.isUnion || isEnemyUnion.value);

function getShipName(master: ShipMaster | EnemyMaster): string {
  if (needTrans.value) {
    if (master instanceof ShipMaster) {
      return ShipMaster.getSuffix(master).map((v) => (v ? t(v) : '')).join('');
    }
    if (master.name) {
      return EnemyMaster.getSuffix(master.name).map((v) => (v ? t(v) : '')).join('');
    }
  }
  return master.name || '';
}

function selectCutIn(id: number): void {
  cutInId.value = id;
}
</script>

<template>
  <div class="flex flex-col gap-2.5 p-1">
    <!-- Controls card -->
    <div class="flex flex-col gap-2 rounded-lg border border-border-subtle bg-elevated/40 p-2.5">
      <div class="grid grid-cols-1 gap-2 text-[10px] text-text-secondary sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.15fr)_minmax(0,1fr)]">
        <label class="flex flex-col gap-0.5">
          <span>{{ t('Common.陣形') }}</span>
          <UiSelect
            :model-value="String(formation)"
            :options="formationOptions"
            @update:model-value="(v) => { formation = Number(v); }"
          />
        </label>

        <label class="flex flex-col gap-0.5">
          <span>{{ t('Fleet.対空CI') }}</span>
          <UiSelect
            :model-value="String(cutInId)"
            :options="cutInSelectOptions"
            @update:model-value="(v) => { cutInId = Number(v); }"
          />
        </label>

        <div class="flex flex-col gap-0.5">
          <span>{{ t('Fleet.攻撃機搭載数') }}</span>
          <div class="flex items-center gap-1">
            <UiNumberInput
              v-model="attackerSlot"
              :min="0"
              :max="999"
              :aria-label="t('Fleet.攻撃機搭載数')"
              class="w-16 shrink-0 text-right tabular-nums"
            />
            <div class="flex flex-wrap items-center gap-0.5">
              <button
                v-for="preset in SLOT_PRESETS"
                :key="preset"
                type="button"
                class="h-7 min-w-[1.85rem] cursor-pointer rounded border px-1 text-[10px] font-medium tabular-nums transition-colors"
                :class="attackerSlot === preset
                  ? 'border-accent bg-accent text-accent-foreground'
                  : 'border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary'"
                @click="attackerSlot = preset"
              >
                {{ preset }}
              </button>
            </div>
          </div>
        </div>

        <label class="flex flex-col gap-0.5">
          <span class="flex items-center justify-between gap-1">
            <span>{{ t('Fleet.対空射撃回避') }}</span>
            <span v-if="currentAvoidHint" class="text-[9px] text-text-muted tabular-nums">
              {{ currentAvoidHint }}
            </span>
          </span>
          <UiSelect
            :model-value="String(avoid)"
            :options="avoidOptions"
            @update:model-value="(v) => { avoid = Number(v); }"
          />
        </label>
      </div>

      <!-- Manual avoid multipliers (only when manual mode is selected) -->
      <div
        v-if="isManual"
        class="grid grid-cols-2 gap-2 border-t border-border-subtle/70 pt-2 text-[10px] text-text-secondary sm:max-w-xs"
      >
        <label class="flex flex-col gap-0.5">
          <span>{{ t('Fleet.加重対空補正') }}</span>
          <UiNumberInput
            v-model="adj1"
            :min="0"
            :max="2"
            :step="0.1"
            :integer="false"
            class="text-right tabular-nums"
          />
        </label>
        <label class="flex flex-col gap-0.5">
          <span>{{ t('Fleet.艦隊防空補正') }}</span>
          <UiNumberInput
            v-model="adj2"
            :min="0"
            :max="2"
            :step="0.1"
            :integer="false"
            class="text-right tabular-nums"
          />
        </label>
      </div>

      <!-- Formula flags & fleet anti-air value -->
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border-subtle/70 pt-2 text-[11px] text-text-primary">
        <div class="flex items-center gap-1.5 tabular-nums">
          <span class="text-text-secondary">{{ t('Common.艦隊防空値') }}</span>
          <strong class="text-sm font-bold text-text-primary">{{ stage2Result.fleetAntiAir }}</strong>
          <UiPopover
            side="bottom"
            align="start"
            class="max-h-[78vh] w-[min(96vw,54rem)]"
          >
            <template #trigger>
              <button
                type="button"
                class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-border-subtle bg-elevated text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary data-[state=open]:border-accent data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
                :title="t('Result.計算式')"
              >
                <IconFunctionVariant class="h-3.5 w-3.5" />
              </button>
            </template>
            <AntiAirFleetFormulaDetail
              :breakdown="stage2Result.fleetAntiAirBreakdown"
              :get-ship-name="getShipName"
            />
          </UiPopover>
        </div>

        <div class="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input v-model="isAirRaid" type="checkbox" class="accent-accent" />
            <span>{{ t('Fleet.空襲マス') }}</span>
          </label>
          <label v-if="!isEnemyMode && !props.fleet.isUnion" class="inline-flex cursor-pointer items-center gap-1.5">
            <input v-model="isEnemyUnion" type="checkbox" class="accent-accent" />
            <span>{{ t('Result.対敵連合艦隊') }}</span>
          </label>
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input v-model="isEnemyFormula" type="checkbox" class="accent-accent" />
            <span>{{ t('Fleet.敵側式') }}</span>
          </label>
        </div>
      </div>
    </div>

    <!-- Interactive AA Cut-In panel (simultaneous view) -->
    <AntiAirCutInPanel
      :breakdown="cutInBreakdown"
      :selected-cut-in-id="cutInId"
      :get-ship-name="getShipName"
      @select-cut-in="selectCutIn"
    />

    <!-- Stage 2 Shootdown table -->
    <AntiAirStage2Table
      :rows="stage2Result.rows"
      :summary="stage2Result.summary"
      :attacker-slot="attackerSlot"
      :selected-cut-in-id="cutInId"
      :is-union-fleet="isUnionFleetDisplay"
      :need-trans="needTrans"
      :get-ship-name="getShipName"
      @select-cut-in="selectCutIn"
    />
  </div>
</template>
