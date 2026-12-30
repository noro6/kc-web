<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconCalculatorVariantOutline from '~icons/mdi/calculator-variant-outline';
import { useSettingStore } from '@/stores/setting';
import { UiInput } from '@/components/ui';
import PlaneInitialLevelSection from './PlaneInitialLevelSection.vue';

const { t } = useI18n();
const settingStore = useSettingStore();
const setting = computed(() => settingStore.setting);

const simulationDraft = ref(String(setting.value.simulationCount));
const admiralLevelDraft = ref(String(setting.value.admiralLevel));

watch(
  () => setting.value.simulationCount,
  (val) => {
    simulationDraft.value = String(val);
  },
);

watch(
  () => setting.value.admiralLevel,
  (val) => {
    admiralLevelDraft.value = String(val);
  },
);

function commitSimulationCount(): void {
  const num = Number(simulationDraft.value);
  if (!Number.isFinite(num) || simulationDraft.value.trim() === '') {
    simulationDraft.value = String(setting.value.simulationCount);
    return;
  }
  const clamped = Math.min(100000, Math.max(100, Math.round(num)));
  simulationDraft.value = String(clamped);
  if (clamped !== setting.value.simulationCount) {
    void settingStore.patchSetting({ simulationCount: clamped });
  }
}

function commitAdmiralLevel(): void {
  const num = Number(admiralLevelDraft.value);
  if (!Number.isFinite(num) || admiralLevelDraft.value.trim() === '') {
    admiralLevelDraft.value = String(setting.value.admiralLevel);
    return;
  }
  const clamped = Math.min(120, Math.max(1, Math.round(num)));
  admiralLevelDraft.value = String(clamped);
  if (clamped !== setting.value.admiralLevel) {
    void settingStore.patchSetting({ admiralLevel: clamped });
  }
}
</script>

<template>
  <div class="flex flex-col density-gap">
    <!-- Card 1: Simulation Parameters -->
    <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
      <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <IconCalculatorVariantOutline class="h-4 w-4 text-accent" />
        <span>{{ t('Setting.計算パラメータ') }}</span>
      </header>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-medium text-text-secondary">
            {{ t('Setting.制空計算時のシミュレーション回数') }}
          </label>
          <p class="rounded border border-status-warning/40 bg-status-warning/10 px-2 py-1 text-[10px] leading-relaxed text-text-secondary">
            {{ t('Setting.数値が大きいほど計算の精度が上がりますが、') }}{{ t('Setting.計算時のパフォーマンスが低下します。') }}
          </p>
          <div class="flex items-center gap-1.5">
            <UiInput
              v-model="simulationDraft"
              type="number"
              :min="100"
              :max="100000"
              class="text-right tabular-nums"
              @blur="commitSimulationCount"
              @keydown.enter="commitSimulationCount"
            />
            <span class="shrink-0 text-[10px] text-text-muted">{{ t('Setting.回') }} (100〜100000)</span>
          </div>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-medium text-text-secondary">{{ t('UI.司令部レベル') }}</label>
          <p class="text-[10px] leading-relaxed text-text-muted">
            {{ t('Setting.司令部レベル補足') }}
          </p>
          <div class="flex items-center gap-1.5">
            <UiInput
              v-model="admiralLevelDraft"
              type="number"
              :min="1"
              :max="120"
              class="text-right tabular-nums"
              @blur="commitAdmiralLevel"
              @keydown.enter="commitAdmiralLevel"
            />
            <span class="shrink-0 text-[10px] text-text-muted">Lv (1〜120)</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Card 2: Default Proficiency -->
    <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
      <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <IconAirplane class="h-4 w-4 text-accent" />
        <span>{{ t('Setting.装備選択時のデフォルト熟練度') }}</span>
      </header>

      <PlaneInitialLevelSection hide-title />
    </section>
  </div>
</template>
