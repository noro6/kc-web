<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconTranslate from '~icons/mdi/translate';
import { type SupportedLocale } from '@/i18n';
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

const localeOptions: { value: SupportedLocale; label: string }[] = [
  { value: 'ja', label: '日本語' },
  { value: 'en', label: 'English' },
  { value: 'cn', label: '中文' },
];

const imageTypes: { value: 'png' | 'jpg'; label: string }[] = [
  { value: 'png', label: 'PNG' },
  { value: 'jpg', label: 'JPG' },
];

function changeLocale(locale: SupportedLocale): void {
  void settingStore.setLocale(locale);
}

function updateItemUI(patch: Partial<{ border: boolean; bold: boolean; radius: boolean }>): void {
  void settingStore.patchSetting({
    itemUI: {
      ...setting.value.itemUI,
      ...patch,
    },
  });
}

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
  <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
    <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
      <IconTranslate class="h-4 w-4 text-accent" />
      <span>{{ t('Setting.表示・外観') }}</span>
    </header>

    <!-- Language -->
    <div class="flex flex-col gap-2">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.言語') }}</div>
      <div class="grid grid-cols-3 gap-1 rounded-md border border-border-subtle bg-subtle p-0.5">
        <button
          v-for="opt in localeOptions"
          :key="opt.value"
          type="button"
          class="inline-flex h-7 cursor-pointer items-center justify-center rounded text-xs font-medium transition-colors"
          :class="setting.locale === opt.value ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
          @click="changeLocale(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
      <UiSwitch
        :model-value="setting.nameIsNotTranslate"
        :disabled="setting.locale === 'ja'"
        :label="t('Setting.艦娘や装備名は翻訳しない')"
        @update:model-value="(val) => settingStore.patchSetting({ nameIsNotTranslate: val })"
      />
    </div>

    <UiSeparator />

    <!-- Item UI toggles -->
    <div class="flex flex-col gap-2">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.装備表示UI調整') }}</div>
      <div class="flex flex-wrap gap-3">
        <UiSwitch
          :model-value="setting.itemUI.border"
          :label="t('Setting.枠線')"
          @update:model-value="(val) => updateItemUI({ border: val })"
        />
        <UiSwitch
          :model-value="setting.itemUI.bold"
          :disabled="!setting.itemUI.border"
          :label="t('Setting.太枠')"
          @update:model-value="(val) => updateItemUI({ bold: val })"
        />
        <UiSwitch
          :model-value="setting.itemUI.radius"
          :disabled="!setting.itemUI.border"
          :label="t('Setting.角丸')"
          @update:model-value="(val) => updateItemUI({ radius: val })"
        />
      </div>
      <div class="flex flex-wrap gap-3 pt-0.5">
        <UiSwitch
          :model-value="setting.showDeathRateIndicator"
          :label="t('Setting.全滅率インジケーター表示')"
          @update:model-value="(val) => settingStore.patchSetting({ showDeathRateIndicator: val })"
        />
        <UiSwitch
          :model-value="setting.isGraphicModeDeathRateIndicator"
          :disabled="!setting.showDeathRateIndicator"
          :label="t('Setting.図形で区別')"
          @update:model-value="(val) => settingStore.patchSetting({ isGraphicModeDeathRateIndicator: val })"
        />
      </div>
    </div>

    <UiSeparator />

    <!-- Tooltip settings -->
    <div class="flex flex-col gap-2">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.マウスホバー時の詳細情報表示') }}</div>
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
    </div>

    <UiSeparator />

    <!-- Image save type -->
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
</template>
