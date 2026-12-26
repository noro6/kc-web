<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconTune from '~icons/mdi/tune';
import { useSettingStore } from '@/stores/setting';
import { UiInput, UiSeparator, UiSwitch } from '@/components/ui';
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
  <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
    <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
      <IconTune class="h-4 w-4 text-accent" />
      <span>{{ t('Setting.操作・読込') }} / {{ t('Setting.計算・熟練度') }}</span>
    </header>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="flex flex-col gap-1">
        <div class="text-[11px] font-medium text-text-secondary">
          {{ t('Setting.未保存の編成タブを閉じる際の挙動') }}
        </div>
        <UiSwitch
          :model-value="setting.confirmCloseTab"
          :label="t('Setting.確認ダイアログを表示する')"
          @update:model-value="(val) => settingStore.patchSetting({ confirmCloseTab: val })"
        />
      </div>

      <div class="flex flex-col gap-1">
        <div class="text-[11px] font-medium text-text-secondary">
          {{ t('Setting.編成データのオートセーブ') }}
        </div>
        <UiSwitch
          :model-value="setting.enabledAutoSave"
          :label="t('Setting.オートセーブを有効にする')"
          @update:model-value="(val) => settingStore.patchSetting({ enabledAutoSave: val })"
        />
      </div>

      <div class="flex flex-col gap-1">
        <div class="text-[11px] font-medium text-text-secondary">
          {{ t('Setting.装備変更時の比較画面の表示') }}
        </div>
        <UiSwitch
          :model-value="setting.showItemCompareDialog"
          :label="t('ItemList.装備選択時は常に表示する')"
          @update:model-value="(val) => settingStore.patchSetting({ showItemCompareDialog: val })"
        />
      </div>

      <div class="flex flex-col gap-1">
        <div class="text-[11px] font-medium text-text-secondary">
          {{ t('Setting.艦娘配置時の自動搭載') }}
        </div>
        <UiSwitch
          :model-value="setting.autoEquipOnPlace"
          :label="t('Fleet.配置時に自動で開く')"
          @update:model-value="(val) => settingStore.patchSetting({ autoEquipOnPlace: val })"
        />
      </div>
    </div>

    <UiSeparator />

    <div class="flex flex-col gap-2">
      <div class="text-[11px] font-medium text-text-secondary">
        {{ t('Setting.デッキビルダー形式データ読込設定') }}
      </div>
      <div class="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-2">
        <UiSwitch
          :model-value="setting.importAllDeck"
          :label="t('Setting.常に全艦隊データを読み込む')"
          @update:model-value="(val) => settingStore.patchSetting({ importAllDeck: val })"
        />
        <UiSwitch
          :model-value="setting.importFleetName"
          :label="t('Setting.艦隊名も取り込む')"
          @update:model-value="(val) => settingStore.patchSetting({ importFleetName: val })"
        />
        <UiSwitch
          :model-value="setting.isAvoidSpoiler"
          :label="t('UI.ネタバレ防止')"
          @update:model-value="(val) => settingStore.patchSetting({ isAvoidSpoiler: val })"
        />
      </div>
    </div>

    <UiSeparator />

    <PlaneInitialLevelSection />

    <UiSeparator />

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-medium text-text-secondary">
          {{ t('Setting.制空計算時のシミュレーション回数') }}
        </label>
        <p class="rounded border border-warning/40 bg-warning/10 px-2 py-1 text-[10px] leading-relaxed text-text-secondary">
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
</template>
