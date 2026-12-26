<script setup lang="ts">
import { THEME_COLOR_OPTIONS, THEME_MODE_OPTIONS, useTheme } from '@/composables/useTheme';
import IconPaletteOutline from '~icons/mdi/palette-outline';
import IconWeatherNight from '~icons/mdi/weather-night';
import IconWhiteBalanceSunny from '~icons/mdi/white-balance-sunny';
import PocResultSummary from '@/components/poc/PocResultSummary.vue';
import PocAirbaseSection from '@/components/poc/PocAirbaseSection.vue';
import PocFleetSection from '@/components/poc/PocFleetSection.vue';
import PocEnemySection from '@/components/poc/PocEnemySection.vue';

const { themeColor, themeMode, setTheme } = useTheme();
</script>

<template>
  <div class="flex flex-col density-gap p-2.5 sm:p-3">
    <!-- Quick 10-theme comparison bar -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5">
      <div class="flex items-center gap-1.5 text-[11px] font-medium text-text-secondary">
        <IconPaletteOutline class="h-3.5 w-3.5 text-accent" />
        <span>10 テーマ クイック切替</span>
      </div>
      <div class="flex flex-wrap items-center gap-1">
        <template v-for="mode in THEME_MODE_OPTIONS" :key="mode.id">
          <button
            v-for="opt in THEME_COLOR_OPTIONS"
            :key="`${opt.id}-${mode.id}`"
            type="button"
            :class="[
              'inline-flex h-6 cursor-pointer items-center gap-1 rounded border px-1.5 text-[10px] font-medium transition-colors',
              themeColor === opt.id && themeMode === mode.id
                ? 'border-accent bg-accent-soft text-text-primary shadow-xs'
                : 'border-border-subtle bg-elevated text-text-muted hover:border-border-strong hover:text-text-primary',
            ]"
            :title="`${opt.label} / ${mode.label}`"
            @click="setTheme(opt.id, mode.id)"
          >
            <span
              class="h-2.5 w-2.5 rounded-full border border-black/20 dark:border-white/25"
              :style="{ backgroundColor: mode.id === 'dark' ? opt.swatchDark : opt.swatchLight }"
            ></span>
            <span class="hidden sm:inline">{{ opt.label }}</span>
            <IconWeatherNight v-if="mode.id === 'dark'" class="h-2.5 w-2.5" />
            <IconWhiteBalanceSunny v-else class="h-2.5 w-2.5" />
          </button>
        </template>
      </div>
    </div>

    <!-- Top result summary -->
    <PocResultSummary />

    <!-- Main workspace grid: Airbase + Fleet on left, Enemy on right (xl+) -->
    <div class="grid grid-cols-1 density-gap lg:grid-cols-12">
      <div class="flex min-w-0 flex-col density-gap lg:col-span-8 xl:col-span-9">
        <PocAirbaseSection />
        <PocFleetSection />
      </div>
      <div class="flex min-w-0 flex-col density-gap lg:col-span-4 xl:col-span-3">
        <PocEnemySection />
      </div>
    </div>
  </div>
</template>
