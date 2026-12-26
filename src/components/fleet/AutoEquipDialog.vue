<script setup lang="ts">
import { watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconRobot from '~icons/mdi/robot';
import IconWeatherNight from '~icons/mdi/weather-night';
import IconWhiteBalanceSunny from '~icons/mdi/white-balance-sunny';
import type Ship from '@/classes/fleet/ship';
import { useAutoEquip } from '@/composables/useAutoEquip';
import { assetUrl } from '@/lib/utils';
import { UiButton, UiDialog, UiSelect, UiTooltip } from '@/components/ui';

const EMPTY_VALUE = '__none__';

interface Props {
  open: boolean;
  fleetIndex: number;
  shipIndex: number;
  ship: Ship | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  apply: [fleetIndex: number, shipIndex: number, ship: Ship];
}>();

const { t } = useI18n();
const ctrl = useAutoEquip();

watch(
  () => props.open,
  (open) => {
    if (open && props.ship && !props.ship.isEmpty && !props.ship.isTray) {
      ctrl.initialize(props.fleetIndex, props.shipIndex, props.ship);
    }
  },
  { immediate: true },
);

function handleExecute(): void {
  if (!props.ship) return;
  const { nextShip, allMet } = ctrl.execute(props.ship);
  if (nextShip) {
    emit('apply', ctrl.targetFleetIndex.value, ctrl.targetShipIndex.value, nextShip);
  }
  if (allMet) {
    emit('update:open', false);
  }
}

function handleToggleExpand(): void {
  ctrl.useExpand.value = !ctrl.useExpand.value;
  ctrl.refreshScope(props.ship);
}

function hasError(id: string): boolean {
  return id === ctrl.lockWarningId.value || ctrl.unmet.value.required.includes(id);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="`${t('Fleet.自動搭載')} ${t('Fleet.自動搭載仮')}`"
    class="w-[min(96vw,38rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-3 text-xs">
      <div class="flex items-center gap-1.5 text-[11px] text-text-secondary">
        <IconRobot class="h-4 w-4 shrink-0 text-sky-500" />
        <span>{{ t('Fleet.自動搭載説明') }}</span>
      </div>

      <!-- Goal -->
      <section class="rounded-lg border border-border-subtle p-2.5">
        <div class="mb-1.5 text-[10px] font-medium text-text-muted">{{ t('Fleet.自動搭載の目標') }}</div>
        <div class="flex flex-wrap gap-x-4 gap-y-1.5">
          <label
            v-for="goal in ctrl.goalItems.value"
            :key="goal.id"
            class="inline-flex cursor-pointer items-center gap-1.5 text-xs"
          >
            <input
              type="radio"
              name="auto-equip-goal"
              :value="goal.id"
              :checked="ctrl.goalId.value === goal.id"
              class="accent-accent"
              @change="ctrl.goalId.value = goal.id; ctrl.goalPicked.value = true"
            />
            <span>{{ goal.text }}</span>
          </label>
        </div>
      </section>

      <!-- Special attacks -->
      <section class="rounded-lg border border-border-subtle p-2.5">
        <div class="mb-1.5 text-[10px] font-medium text-text-muted">{{ t('Fleet.特殊攻撃') }}</div>
        <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div class="flex flex-col gap-1" :class="!ctrl.dayOptions.value.length ? 'opacity-40' : ''">
            <div class="flex items-center gap-1 text-[11px] text-text-secondary">
              <IconWhiteBalanceSunny class="h-3.5 w-3.5 text-amber-500" />
              <span>{{ t('Fleet.昼戦特殊攻撃') }}</span>
            </div>
            <UiSelect
              :model-value="ctrl.activeDayAttack.value || EMPTY_VALUE"
              :options="ctrl.dayItems.value.map((i) => ({ value: i.id || EMPTY_VALUE, label: i.text }))"
              :disabled="!ctrl.dayOptions.value.length"
              :class="ctrl.unmet.value.day ? 'border-status-danger' : ''"
              @update:model-value="(v) => ctrl.setDayAttack(v === EMPTY_VALUE ? '' : v)"
            />
          </div>

          <div class="flex flex-col gap-1" :class="!ctrl.nightOptions.value.length ? 'opacity-40' : ''">
            <div class="flex items-center gap-1 text-[11px] text-text-secondary">
              <IconWeatherNight class="h-3.5 w-3.5 text-sky-500" />
              <span>{{ t('Fleet.夜間特殊攻撃') }}</span>
            </div>
            <UiSelect
              :model-value="ctrl.activeNightAttack.value || EMPTY_VALUE"
              :options="ctrl.nightItems.value.map((i) => ({ value: i.id || EMPTY_VALUE, label: i.text }))"
              :disabled="!ctrl.nightOptions.value.length"
              :class="ctrl.unmet.value.night ? 'border-status-danger' : ''"
              @update:model-value="(v) => ctrl.setNightAttack(v === EMPTY_VALUE ? '' : v)"
            />
          </div>
        </div>
      </section>

      <!-- Speed & Other -->
      <section class="flex flex-col gap-2.5 rounded-lg border border-border-subtle p-2.5">
        <div :class="!ctrl.speedOptions.value.length ? 'opacity-40' : ''">
          <div class="mb-1 flex items-center gap-1 text-[11px] text-text-secondary">
            <img :src="assetUrl('img/type/icon19.png')" alt="" class="h-4 w-4 object-contain" />
            <span>{{ t('Common.速力') }}</span>
          </div>
          <div class="flex flex-wrap gap-x-4 gap-y-1.5" :class="ctrl.unmet.value.speed ? 'text-status-danger' : ''">
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs">
              <input type="radio" name="auto-equip-speed" :checked="!ctrl.activeSpeed.value" class="accent-accent" @change="ctrl.setSpeed('')" />
              <span>{{ t('Fleet.指定なし') }}</span>
            </label>
            <label
              v-for="choice in ctrl.speedChoices"
              :key="choice.id"
              class="inline-flex items-center gap-1.5 text-xs"
              :class="ctrl.speedOptions.value.some((o) => o.id === choice.id) ? 'cursor-pointer' : 'opacity-40'"
            >
              <input
                type="radio"
                name="auto-equip-speed"
                :disabled="!ctrl.speedOptions.value.some((o) => o.id === choice.id)"
                :checked="ctrl.activeSpeed.value === choice.id"
                class="accent-accent"
                @change="ctrl.setSpeed(choice.id)"
              />
              <span>{{ t(choice.labelKey) }}</span>
            </label>
          </div>
        </div>

        <div class="border-t border-border-subtle pt-2">
          <div class="mb-1 text-[10px] font-medium text-text-muted">{{ t('Fleet.その他') }}</div>
          <div class="flex flex-wrap gap-x-4 gap-y-1.5">
            <label
              class="inline-flex items-center gap-1 text-xs"
              :class="[!ctrl.openingAswAvailable.value ? 'opacity-40' : 'cursor-pointer', ctrl.unmet.value.openingAsw ? 'text-status-danger' : '']"
            >
              <input
                type="checkbox"
                :disabled="!ctrl.openingAswAvailable.value"
                :checked="ctrl.openingAsw.value"
                class="accent-accent"
                @change="ctrl.openingAsw.value = !ctrl.openingAsw.value; ctrl.clearUnmetField('openingAsw')"
              />
              <img :src="assetUrl('img/type/icon18.png')" alt="" class="h-4 w-4 object-contain" />
              <span>{{ t('Fleet.先制対潜') }}</span>
            </label>
            <label
              class="inline-flex items-center gap-1 text-xs"
              :class="[!ctrl.openingTorpedoAvailable.value ? 'opacity-40' : 'cursor-pointer', ctrl.unmet.value.openingTorpedo ? 'text-status-danger' : '']"
            >
              <input
                type="checkbox"
                :disabled="!ctrl.openingTorpedoAvailable.value"
                :checked="ctrl.openingTorpedo.value"
                class="accent-accent"
                @change="ctrl.openingTorpedo.value = !ctrl.openingTorpedo.value; ctrl.clearUnmetField('openingTorpedo')"
              />
              <img :src="assetUrl('img/type/icon5.png')" alt="" class="h-4 w-4 object-contain" />
              <span>{{ t('Fleet.先制雷撃') }}</span>
            </label>
            <label
              class="inline-flex items-center gap-1 text-xs"
              :class="[!ctrl.rocketBarrageAvailable.value ? 'opacity-40' : 'cursor-pointer', ctrl.unmet.value.rocketBarrage ? 'text-status-danger' : '']"
            >
              <input
                type="checkbox"
                :disabled="!ctrl.rocketBarrageAvailable.value"
                :checked="ctrl.rocketBarrage.value"
                class="accent-accent"
                @change="ctrl.rocketBarrage.value = !ctrl.rocketBarrage.value; ctrl.clearUnmetField('rocketBarrage')"
              />
              <img :src="assetUrl('img/type/icon15.png')" alt="" class="h-4 w-4 object-contain" />
              <span>{{ t('Fleet.噴進') }}</span>
            </label>
          </div>
          <label v-if="!ctrl.expandReleased.value" class="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs">
            <input type="checkbox" :checked="ctrl.useExpand.value" class="accent-accent" @change="handleToggleExpand" />
            <span>{{ t('Fleet.補強増設も使う') }}</span>
          </label>
        </div>
      </section>

      <!-- Required equipment -->
      <section v-if="ctrl.options.value.length" class="rounded-lg border border-border-subtle p-2.5">
        <div class="text-[10px] font-medium text-text-muted">{{ t('Fleet.必ず1つ載せる') }}</div>
        <p class="mb-2 text-[10px] text-text-muted">{{ t('Fleet.必ず1つ載せる説明') }}</p>
        <div class="flex flex-wrap gap-2">
          <UiTooltip v-for="opt in ctrl.options.value" :key="opt.id" :text="t(opt.labelKey)" side="bottom">
            <button
              type="button"
              class="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 transition-colors"
              :class="[
                hasError(opt.id) ? 'border-status-danger bg-status-danger-soft' : '',
                !hasError(opt.id) && ctrl.requiredSelection.value.includes(opt.id) ? 'border-accent bg-accent-soft' : 'border-border-subtle hover:bg-subtle',
              ]"
              @click="ctrl.toggleRequired(opt.id)"
            >
              <img :src="assetUrl(`img/type/${opt.iconFile || `type${opt.iconId}.png`}`)" alt="" class="h-6 w-6 object-contain" />
            </button>
          </UiTooltip>
        </div>
        <p v-if="ctrl.lockWarningId.value" class="mt-1.5 text-[11px] text-status-danger">{{ t('Fleet.搭載必須固定') }}</p>
      </section>

      <div v-if="ctrl.unmetText.value" class="rounded-md border border-status-danger/60 bg-status-danger-soft px-2.5 py-1.5 text-[11px] text-status-danger">
        {{ ctrl.unmetText.value }}
      </div>
    </div>

    <template #footer>
      <label class="mr-auto inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-text-secondary">
        <input v-model="ctrl.autoEquipOnPlace.value" type="checkbox" class="accent-accent" />
        <span>{{ t('Fleet.配置時に自動で開く') }}</span>
      </label>
      <UiButton variant="ghost" size="sm" @click="ctrl.resetConditions(props.ship)">
        {{ t('Fleet.条件リセット') }}
      </UiButton>
      <UiButton variant="primary" size="sm" @click="handleExecute">
        {{ t('Common.実行') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
