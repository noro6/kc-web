<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCheck from '~icons/mdi/check';
import IconPaletteOutline from '~icons/mdi/palette-outline';
import IconWeatherNight from '~icons/mdi/weather-night';
import IconWhiteBalanceSunny from '~icons/mdi/white-balance-sunny';
import IconViewCompactOutline from '~icons/mdi/view-compact-outline';
import IconViewAgendaOutline from '~icons/mdi/view-agenda-outline';
import type { DensityMode, ShipBannerStyle } from '@/classes/siteSetting';
import { THEME_COLOR_OPTIONS, THEME_MODE_OPTIONS, useTheme } from '@/composables/useTheme';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiSeparator } from '@/components/ui';

const { t } = useI18n();
const settingStore = useSettingStore();
const { themeColor, themeMode, densityMode, setThemeColor, setThemeMode, setDensity } = useTheme();

const shipBannerStyle = computed<ShipBannerStyle>(() => settingStore.setting.shipBannerStyle);

const densityOptions: { value: DensityMode; labelKey: string; descKey: string }[] = [
  { value: 'compact', labelKey: 'Setting.高密度', descKey: 'UI.高密度の説明' },
  { value: 'comfortable', labelKey: 'Setting.標準', descKey: 'UI.標準密度の説明' },
];

const bannerOptions: { value: ShipBannerStyle; labelKey: string; descKey: string }[] = [
  { value: 'remodel', labelKey: 'Setting.リモデル表示', descKey: 'UI.リモデル表示の説明' },
  { value: 'banner', labelKey: 'Setting.従来バナー', descKey: 'UI.従来バナーの説明' },
];

function selectBannerStyle(style: ShipBannerStyle): void {
  void settingStore.setShipBannerStyle(style);
}
</script>

<template>
  <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
    <header class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <IconPaletteOutline class="h-4 w-4 text-accent" />
        <span>{{ t('Setting.サイトカラーテーマ') }}</span>
      </div>
      <UiBadge variant="accent" size="xs">{{ themeColor }} / {{ themeMode }}</UiBadge>
    </header>

    <!-- Color mode -->
    <div class="flex flex-col gap-1.5">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.カラーモード') }}</div>
      <div class="grid grid-cols-2 gap-1 rounded-md border border-border-subtle bg-subtle p-0.5">
        <button
          v-for="mode in THEME_MODE_OPTIONS"
          :key="mode.id"
          type="button"
          class="inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded text-xs font-medium transition-colors"
          :class="themeMode === mode.id ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
          @click="setThemeMode(mode.id)"
        >
          <IconWhiteBalanceSunny v-if="mode.id === 'light'" class="h-3.5 w-3.5" />
          <IconWeatherNight v-else class="h-3.5 w-3.5" />
          <span>{{ mode.label }}</span>
        </button>
      </div>
    </div>

    <!-- Theme color swatches -->
    <div class="flex flex-col gap-1.5">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.テーマカラー') }}</div>
      <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        <button
          v-for="opt in THEME_COLOR_OPTIONS"
          :key="opt.id"
          type="button"
          class="flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left transition-colors"
          :class="themeColor === opt.id ? 'border-accent bg-accent-soft' : 'border-border-subtle bg-elevated hover:border-border-strong'"
          @click="setThemeColor(opt.id)"
        >
          <div class="flex min-w-0 items-center gap-2">
            <span
              class="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15 dark:border-white/25"
              :style="{ backgroundColor: themeMode === 'dark' ? opt.swatchDark : opt.swatchLight }"
            ></span>
            <span class="truncate text-xs font-medium text-text-primary">{{ opt.label }}</span>
          </div>
          <IconCheck v-if="themeColor === opt.id" class="h-3.5 w-3.5 shrink-0 text-accent" />
        </button>
      </div>
    </div>

    <UiSeparator />

    <!-- Density mode -->
    <div class="flex flex-col gap-1.5">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.表示密度') }}</div>
      <div class="grid grid-cols-2 gap-1.5">
        <button
          v-for="opt in densityOptions"
          :key="opt.value"
          type="button"
          class="flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors"
          :class="densityMode === opt.value ? 'border-accent bg-accent-soft' : 'border-border-subtle bg-elevated hover:border-border-strong'"
          @click="setDensity(opt.value)"
        >
          <IconViewCompactOutline v-if="opt.value === 'compact'" class="h-4 w-4 shrink-0 text-accent" />
          <IconViewAgendaOutline v-else class="h-4 w-4 shrink-0 text-accent" />
          <div class="min-w-0">
            <div class="text-xs font-medium text-text-primary">{{ t(opt.labelKey) }}</div>
            <div class="truncate text-[10px] text-text-muted">{{ t(opt.descKey) }}</div>
          </div>
        </button>
      </div>
    </div>

    <UiSeparator />

    <!-- Ship banner style preview -->
    <div class="flex flex-col gap-1.5">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.艦娘バナー表示') }}</div>
      <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        <button
          v-for="opt in bannerOptions"
          :key="opt.value"
          type="button"
          class="flex cursor-pointer flex-col gap-1.5 overflow-hidden rounded-md border p-2 text-left transition-colors"
          :class="shipBannerStyle === opt.value ? 'border-accent bg-accent-soft' : 'border-border-subtle bg-elevated hover:border-border-strong'"
          @click="selectBannerStyle(opt.value)"
        >
          <div class="flex items-center justify-between gap-1">
            <span class="text-xs font-medium text-text-primary">{{ t(opt.labelKey) }}</span>
            <IconCheck v-if="shipBannerStyle === opt.value" class="h-3.5 w-3.5 text-accent" />
          </div>
          <div class="relative flex h-9 items-center overflow-hidden rounded border border-border-subtle bg-surface">
            <template v-if="opt.value === 'remodel'">
              <img
                :src="assetUrl('img/ship/remodel/541.png')"
                alt="remodel preview"
                class="h-full w-auto object-contain object-left"
              />
              <span class="ml-auto pr-2 text-[10px] font-medium text-text-secondary">{{ t('541') !== '541' ? t('541') : '長門改二' }}</span>
            </template>
            <template v-else>
              <img
                :src="assetUrl('img/ship/banner/541.png')"
                alt="banner preview"
                class="ml-1 h-[30px] w-[120px] object-contain"
              />
            </template>
          </div>
          <span class="text-[10px] text-text-muted">{{ t(opt.descKey) }}</span>
        </button>
      </div>
    </div>
  </section>
</template>
