<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import IconMenu from '~icons/mdi/menu';
import IconPaletteOutline from '~icons/mdi/palette-outline';
import IconWeatherNight from '~icons/mdi/weather-night';
import IconWhiteBalanceSunny from '~icons/mdi/white-balance-sunny';
import IconViewCompactOutline from '~icons/mdi/view-compact-outline';
import IconViewAgendaOutline from '~icons/mdi/view-agenda-outline';
import IconTranslate from '~icons/mdi/translate';
import IconCheck from '~icons/mdi/check';
import IconCalculatorVariantOutline from '~icons/mdi/calculator-variant-outline';
import IconAccountGroupOutline from '~icons/mdi/account-group-outline';
import IconFolderOutline from '~icons/mdi/folder-outline';
import IconShapeOutline from '~icons/mdi/shape-outline';
import logoUrl from '@/assets/logo.svg';
import {
  THEME_COLOR_OPTIONS,
  THEME_MODE_OPTIONS,
  useTheme,
} from '@/composables/useTheme';
import { UiBadge, UiButton, UiPopover, UiSeparator, UiTooltip } from '@/components/ui';
import type { SupportedLocale } from '@/i18n';

const emit = defineEmits<{
  'toggle-sidebar': [];
}>();

const route = useRoute();
const { locale } = useI18n();
const {
  themeColor,
  themeMode,
  densityMode,
  currentLabel,
  setThemeColor,
  setThemeMode,
  toggleThemeMode,
  toggleDensity,
} = useTheme();

const navItems = [
  { to: '/aircalc', label: 'シミュレータ', icon: IconCalculatorVariantOutline, match: ['/', '/aircalc'] },
  { to: '/manager', label: '艦隊管理', icon: IconAccountGroupOutline, match: ['/manager'] },
  { to: '/list', label: '編成一覧', icon: IconFolderOutline, match: ['/list'] },
  { to: '/extra', label: 'テーマ / UI Kit', icon: IconShapeOutline, match: ['/extra'] },
];

const locales: { value: SupportedLocale; label: string }[] = [
  { value: 'ja', label: 'JP' },
  { value: 'en', label: 'EN' },
  { value: 'cn', label: 'CN' },
];

function isActive(matches: string[]): boolean {
  return matches.includes(route.path);
}

function setLocale(next: SupportedLocale): void {
  locale.value = next;
}
</script>

<template>
  <header class="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-sidebar/95 px-2.5 backdrop-blur-sm sm:px-3">
    <!-- Left: Menu + Brand + Nav -->
    <div class="flex min-w-0 items-center gap-2 sm:gap-3">
      <UiButton
        variant="ghost"
        size="icon"
        aria-label="サイドバー切替"
        @click="emit('toggle-sidebar')"
      >
        <IconMenu class="h-4 w-4" />
      </UiButton>

      <RouterLink to="/" class="flex shrink-0 items-center gap-2 rounded-md px-1 py-0.5 transition-opacity hover:opacity-85">
        <img :src="logoUrl" alt="kc-web" class="h-6 w-6 shrink-0" />
        <div class="flex items-baseline gap-1.5">
          <span class="text-sm font-semibold tracking-tight text-text-primary">制空権シミュレータ</span>
          <UiBadge variant="accent" size="xs">v3 PoC</UiBadge>
        </div>
      </RouterLink>

      <nav class="hidden items-center gap-0.5 md:flex" aria-label="メインナビゲーション">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          :class="[
            'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap',
            isActive(item.match)
              ? 'bg-accent-soft text-text-primary'
              : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
          ]"
        >
          <component :is="item.icon" class="h-3.5 w-3.5" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>
    </div>

    <!-- Right: Controls -->
    <div class="flex shrink-0 items-center gap-1">
      <!-- Density toggle -->
      <UiTooltip :text="densityMode === 'compact' ? '表示密度: 高密度（クリックで標準へ）' : '表示密度: 標準（クリックで高密度へ）'" side="bottom">
        <UiButton variant="ghost" size="sm" class="hidden sm:inline-flex" @click="toggleDensity">
          <IconViewCompactOutline v-if="densityMode === 'compact'" class="h-3.5 w-3.5" />
          <IconViewAgendaOutline v-else class="h-3.5 w-3.5" />
          <span class="hidden lg:inline">{{ densityMode === 'compact' ? '高密度' : '標準' }}</span>
        </UiButton>
      </UiTooltip>

      <!-- Language popover -->
      <UiPopover align="end" class="w-32 p-1.5">
        <template #trigger>
          <UiButton variant="ghost" size="sm" aria-label="言語切替">
            <IconTranslate class="h-3.5 w-3.5" />
            <span class="hidden text-[11px] uppercase sm:inline">{{ locale === 'ja' ? 'JP' : locale }}</span>
          </UiButton>
        </template>
        <div class="flex flex-col gap-0.5">
          <button
            v-for="item in locales"
            :key="item.value"
            type="button"
            class="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs transition-colors hover:bg-subtle"
            :class="locale === item.value ? 'bg-accent-soft font-medium text-text-primary' : 'text-text-secondary'"
            @click="setLocale(item.value)"
          >
            <span>{{ item.label }}</span>
            <IconCheck v-if="locale === item.value" class="h-3.5 w-3.5 text-accent" />
          </button>
        </div>
      </UiPopover>

      <!-- Quick Light/Dark toggle -->
      <UiTooltip :text="themeMode === 'dark' ? 'ライトモードへ切替' : 'ダークモードへ切替'" side="bottom">
        <UiButton variant="ghost" size="icon" aria-label="明暗切替" @click="toggleThemeMode">
          <IconWeatherNight v-if="themeMode === 'dark'" class="h-4 w-4" />
          <IconWhiteBalanceSunny v-else class="h-4 w-4" />
        </UiButton>
      </UiTooltip>

      <!-- 10-Theme Popover -->
      <UiPopover align="end" class="w-72 p-3">
        <template #trigger>
          <UiButton variant="secondary" size="sm" class="gap-1.5">
            <IconPaletteOutline class="h-3.5 w-3.5 text-accent" />
            <span class="hidden sm:inline">{{ currentLabel }}</span>
          </UiButton>
        </template>

        <div class="flex flex-col gap-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-text-primary">テーマ切替（10 種）</span>
            <UiBadge variant="neutral" size="xs">OKLCH</UiBadge>
          </div>

          <div class="grid grid-cols-2 gap-1 rounded-md border border-border-subtle bg-subtle p-0.5">
            <button
              v-for="mode in THEME_MODE_OPTIONS"
              :key="mode.id"
              type="button"
              class="inline-flex h-6 cursor-pointer items-center justify-center gap-1 rounded text-[11px] font-medium transition-colors"
              :class="themeMode === mode.id ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
              @click="setThemeMode(mode.id)"
            >
              <IconWhiteBalanceSunny v-if="mode.id === 'light'" class="h-3.5 w-3.5" />
              <IconWeatherNight v-else class="h-3.5 w-3.5" />
              <span>{{ mode.label }}</span>
            </button>
          </div>

          <div class="flex flex-col gap-1">
            <button
              v-for="opt in THEME_COLOR_OPTIONS"
              :key="opt.id"
              type="button"
              class="flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left transition-colors"
              :class="themeColor === opt.id ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-subtle'"
              @click="setThemeColor(opt.id)"
            >
              <div class="flex min-w-0 items-center gap-2">
                <span
                  class="h-4 w-4 shrink-0 rounded-full border border-black/15 dark:border-white/20"
                  :style="{ backgroundColor: themeMode === 'dark' ? opt.swatchDark : opt.swatchLight }"
                ></span>
                <div class="min-w-0">
                  <div class="text-xs font-medium text-text-primary">{{ opt.label }}</div>
                  <div class="truncate text-[10px] text-text-muted">{{ opt.description }}</div>
                </div>
              </div>
              <IconCheck v-if="themeColor === opt.id" class="h-3.5 w-3.5 shrink-0 text-accent" />
            </button>
          </div>

          <UiSeparator />

          <RouterLink
            to="/extra"
            class="inline-flex items-center justify-center gap-1.5 rounded-md bg-subtle px-2.5 py-1.5 text-[11px] font-medium text-text-primary transition-colors hover:bg-accent-soft"
          >
            <IconShapeOutline class="h-3.5 w-3.5" />
            <span>全 10 テーマ ＆ UI Kit を比較表示</span>
          </RouterLink>
        </div>
      </UiPopover>
    </div>
  </header>
</template>
