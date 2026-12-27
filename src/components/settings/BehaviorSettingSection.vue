<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconSwapHorizontal from '~icons/mdi/swap-horizontal';
import IconTooltipTextOutline from '~icons/mdi/tooltip-text-outline';
import IconTune from '~icons/mdi/tune';
import { useSettingStore } from '@/stores/setting';
import { UiInput, UiSeparator, UiSwitch } from '@/components/ui';

const { t } = useI18n();
const settingStore = useSettingStore();
const setting = computed(() => settingStore.setting);

const popUpDraft = ref(String(setting.value.popUpCount));

watch(
  () => setting.value.popUpCount,
  (val) => {
    popUpDraft.value = String(val);
  },
);

const imageTypes: { value: 'png' | 'jpg'; label: string }[] = [
  { value: 'png', label: 'PNG' },
  { value: 'jpg', label: 'JPG' },
];

function commitPopUpCount(): void {
  const num = Number(popUpDraft.value);
  if (!Number.isFinite(num) || popUpDraft.value.trim() === '') {
    popUpDraft.value = String(setting.value.popUpCount);
    return;
  }
  const clamped = Math.min(10000, Math.max(10, Math.round(num)));
  popUpDraft.value = String(clamped);
  if (clamped !== setting.value.popUpCount) {
    void settingStore.patchSetting({ popUpCount: clamped });
  }
}
</script>

<template>
  <div class="flex flex-col density-gap">
    <!-- Card 1: Fleet & Tab Behavior -->
    <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
      <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <IconTune class="h-4 w-4 text-accent" />
        <span>{{ t('Setting.編成・タブの操作') }}</span>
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
    </section>

    <!-- Card 2: Hover Tooltips -->
    <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
      <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <IconTooltipTextOutline class="h-4 w-4 text-accent" />
        <span>{{ t('Setting.マウスホバー時の詳細情報表示') }}</span>
      </header>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap gap-3">
          <UiSwitch
            :model-value="setting.disabledItemTooltip"
            :label="t('Setting.無効(装備)')"
            @update:model-value="(val) => settingStore.patchSetting({ disabledItemTooltip: val })"
          />
          <UiSwitch
            :model-value="setting.disabledShipTooltip"
            :label="t('Setting.無効(艦娘)')"
            @update:model-value="(val) => settingStore.patchSetting({ disabledShipTooltip: val })"
          />
        </div>
        <div class="flex items-center gap-1.5">
          <span class="text-[11px] text-text-muted">{{ t('Setting.表示までのディレイ') }}</span>
          <UiInput
            v-model="popUpDraft"
            type="number"
            :min="10"
            :max="10000"
            :disabled="setting.disabledItemTooltip && setting.disabledShipTooltip"
            class="w-24 text-right tabular-nums"
            @blur="commitPopUpCount"
            @keydown.enter="commitPopUpCount"
          />
          <span class="text-[10px] text-text-muted">ms</span>
        </div>
      </div>
    </section>

    <!-- Card 3: Data Import & Image Export -->
    <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
      <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <IconSwapHorizontal class="h-4 w-4 text-accent" />
        <span>{{ t('Setting.データ読込・画像出力') }}</span>
      </header>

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
        </div>
      </div>

      <UiSeparator />

      <div class="flex items-center justify-between gap-2">
        <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.画像保存形式') }}</div>
        <div class="grid w-32 grid-cols-2 gap-1 rounded-md border border-border-subtle bg-subtle p-0.5">
          <button
            v-for="opt in imageTypes"
            :key="opt.value"
            type="button"
            class="inline-flex h-6 cursor-pointer items-center justify-center rounded text-[11px] font-medium transition-colors"
            :class="setting.imageType === opt.value ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            @click="settingStore.patchSetting({ imageType: opt.value })"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
