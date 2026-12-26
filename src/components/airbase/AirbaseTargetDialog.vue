<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import Const, { AB_MODE } from '@/classes/const';
import type BattleInfo from '@/classes/enemy/battleInfo';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiDialog, UiTooltip } from '@/components/ui';

interface Props {
  open: boolean;
  airbaseInfo: AirbaseInfo;
  battleInfo: BattleInfo;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  update: [next: AirbaseInfo];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const draftTargets = ref<number[][]>([]);
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

watch(
  () => props.open,
  (open) => {
    if (open) {
      draftTargets.value = props.airbaseInfo.airbases.map((ab) => ab.battleTarget.slice());
    }
  },
  { immediate: true },
);

function setWaveTarget(baseIdx: number, waveIdx: number, battleIdx: number): void {
  const next = draftTargets.value.map((row) => row.slice());
  next[baseIdx][waveIdx] = battleIdx;
  draftTargets.value = next;
}

function getFormationName(val: number): string {
  const found = Const.FORMATIONS.find((v) => v.value === val);
  return found ? t(`Common.${found.text}`) : '';
}

function getCellName(val: number): string {
  const found = Const.CELL_TYPES.find((v) => v.value === val);
  return found ? t(`Common.${found.text}`) : '';
}

function getEnemyName(name: string): string {
  if (!name || !needTrans.value) return name || '';
  return EnemyMaster.getSuffix(name).map((v) => (v ? t(v) : '')).join('');
}

function formatNodeLabel(fleet: EnemyFleet, idx: number): string {
  return fleet.nodeName ? fleet.nodeName : String(idx + 1);
}

function applyAndClose(): void {
  const nextAirbases = props.airbaseInfo.airbases.map((ab, idx) => (
    new Airbase({
      airbase: ab,
      items: ab.items.slice(),
      battleTarget: (draftTargets.value[idx] ?? ab.battleTarget).slice(),
    })
  ));
  emit('update', new AirbaseInfo({ info: props.airbaseInfo, airbases: nextAirbases }));
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Airbase.基地航空隊派遣先設定')"
    class="w-[min(95vw,38rem)]"
    @update:open="(val) => { if (!val) applyAndClose(); }"
  >
    <div class="flex flex-col divide-y divide-border-subtle">
      <div
        v-for="(ab, baseIdx) in props.airbaseInfo.airbases"
        :key="baseIdx"
        class="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0"
      >
        <div
          v-for="waveIdx in 2"
          :key="`${baseIdx}-${waveIdx}`"
          class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <span class="text-xs font-medium text-text-primary">
            {{ t('Airbase.第x基地航空隊', { number: baseIdx + 1 }) }} {{ t('Airbase.第x波', { number: waveIdx }) }}
          </span>

          <div class="flex flex-wrap gap-1">
            <UiTooltip
              v-for="(fleet, bIdx) in props.battleInfo.fleets"
              :key="bIdx"
              side="bottom"
              align="start"
              :delay-duration="300"
              class="max-w-[calc(100vw-16px)] p-2.5"
            >
              <button
                type="button"
                class="h-7 min-w-9 cursor-pointer rounded border px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                :class="draftTargets[baseIdx]?.[waveIdx - 1] === bIdx
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border-subtle bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary'"
                :disabled="ab.mode !== AB_MODE.BATTLE"
                @click="setWaveTarget(baseIdx, waveIdx - 1, bIdx)"
              >
                {{ formatNodeLabel(fleet, bIdx) }}
              </button>
              <template #content>
                <div class="flex flex-col gap-1.5 text-[11px] text-text-primary">
                  <div class="flex flex-wrap items-center gap-2 text-[10px] text-text-secondary">
                    <span>{{ t('Enemies.戦闘形式') }}: <strong class="text-text-primary">{{ getCellName(fleet.cellType) }}</strong></span>
                    <span>{{ t('Enemies.陣形') }}: <strong class="text-text-primary">{{ getFormationName(fleet.formation) }}</strong></span>
                    <span v-if="fleet.radius[0]">{{ t('Common.半径') }}: <strong class="text-text-primary">{{ fleet.radius.join(' or ') }}</strong></span>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <template v-for="(enemy, eIdx) in fleet.enemies" :key="eIdx">
                      <div v-if="enemy.data.id" class="flex items-center gap-1.5">
                        <img
                          :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
                          alt=""
                          class="h-[26px] w-[104px] shrink-0 rounded-xs object-contain"
                        />
                        <div class="min-w-0">
                          <div class="text-[9px] text-accent tabular-nums">ID {{ enemy.data.id }}</div>
                          <div class="truncate text-[11px]">{{ getEnemyName(enemy.data.name) }}</div>
                        </div>
                      </div>
                    </template>
                  </div>
                </div>
              </template>
            </UiTooltip>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <UiButton variant="primary" size="sm" @click="applyAndClose">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
