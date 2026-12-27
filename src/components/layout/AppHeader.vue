<script setup lang="ts">
import { computed } from 'vue';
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
import IconCogOutline from '~icons/mdi/cog-outline';
import IconContentSaveOutline from '~icons/mdi/content-save-outline';
import IconContentDuplicate from '~icons/mdi/content-duplicate';
import IconUndoVariant from '~icons/mdi/undo-variant';
import IconRedoVariant from '~icons/mdi/redo-variant';
import IconGithub from '~icons/mdi/github';
import IconCalculatorVariantOutline from '~icons/mdi/calculator-variant-outline';
import IconAccountGroupOutline from '~icons/mdi/account-group-outline';
import IconFolderOutline from '~icons/mdi/folder-outline';
import IconShapeOutline from '~icons/mdi/shape-outline';
import { THEME_COLOR_OPTIONS, THEME_MODE_OPTIONS, useTheme } from '@/composables/useTheme';
import type { SupportedLocale } from '@/i18n';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiButton, UiPopover, UiSeparator, UiTooltip } from '@/components/ui';

const emit = defineEmits<{
  'toggle-sidebar': [];
}>();

const route = useRoute();
const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const ui = useUiStore();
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
  { to: '/aircalc', labelKey: 'UI.シミュレータ', icon: IconCalculatorVariantOutline, match: ['/aircalc'] },
  { to: '/manager', labelKey: 'UI.艦隊管理', icon: IconAccountGroupOutline, match: ['/manager'] },
  { to: '/list', labelKey: 'UI.編成一覧', icon: IconFolderOutline, match: ['/list'] },
  { to: '/settings', labelKey: 'UI.設定', icon: IconCogOutline, match: ['/settings'] },
  { to: '/extra', labelKey: 'UI.UIKit', icon: IconShapeOutline, match: ['/extra'] },
];

const locales: { value: SupportedLocale; label: string }[] = [
  { value: 'ja', label: 'JP' },
  { value: 'en', label: 'EN' },
  { value: 'cn', label: 'CN' },
];

const isAirCalcPage = computed(() => route.path === '/aircalc');

function isActive(matches: string[]): boolean {
  return matches.includes(route.path);
}

function setLocale(next: SupportedLocale): void {
  void settingStore.setLocale(next);
}

async function handleSave(): Promise<void> {
  if (!isAirCalcPage.value) return;
  const mainDeck = saveDataStore.mainDeck;
  if (!mainDeck) return;
  if (mainDeck.isUnsaved) {
    ui.renameDialogState = { mode: 'save', deckId: mainDeck.id };
    return;
  }
  const saved = await saveDataStore.saveCurrentDeck();
  if (saved) {
    ui.notify(t('Home.保存しました。'), 'success');
  }
}

function handleSaveAs(): void {
  if (!isAirCalcPage.value) return;
  const mainDeck = saveDataStore.mainDeck;
  if (!mainDeck || mainDeck.isUnsaved) return;
  ui.renameDialogState = { mode: 'save-as', deckId: mainDeck.id };
}

async function handleUndo(): Promise<void> {
  if (!isAirCalcPage.value || !saveDataStore.canUndo) return;
  await airCalcStore.undo();
}

async function handleRedo(): Promise<void> {
  if (!isAirCalcPage.value || !saveDataStore.canRedo) return;
  await airCalcStore.redo();
}
</script>

<template>
  <header class="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-sidebar/95 px-2.5 backdrop-blur-sm sm:px-3">
    <!-- Left: Menu + Brand + Nav -->
    <div class="flex min-w-0 items-center gap-2 sm:gap-3">
      <UiButton variant="ghost" size="icon" :aria-label="t('UI.サイドバー切替')" @click="emit('toggle-sidebar')">
        <IconMenu class="h-4 w-4" />
      </UiButton>

      <div class="flex min-w-0 shrink items-center gap-1.5">
        <RouterLink to="/" class="flex min-w-0 shrink items-center gap-2 rounded-md px-1 py-0.5 transition-opacity hover:opacity-85">
          <!-- TODO: 制作依頼中の正式ロゴ画像が届いたらここに配置 -->
          <span class="truncate text-sm font-semibold tracking-tight text-text-primary">{{ t('Common.制空権シミュレータ') }}</span>
        </RouterLink>
        <UiTooltip :text="t('Home.更新履歴')" side="bottom">
          <button
            type="button"
            class="hidden shrink-0 cursor-pointer items-center rounded-full border border-accent/40 bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent tabular-nums transition-colors hover:border-accent hover:bg-accent hover:text-accent-foreground sm:inline-flex"
            :aria-label="t('Home.更新履歴')"
            @click="ui.openReleaseNoteHistory(masterStore.siteVersion)"
          >
            v{{ masterStore.siteVersion }}
          </button>
        </UiTooltip>
      </div>

      <nav class="hidden shrink-0 items-center gap-0.5 lg:flex" :aria-label="t('Home.メインメニュー')">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          :class="[
            'inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors',
            isActive(item.match)
              ? 'bg-accent-soft text-text-primary'
              : 'text-text-secondary hover:bg-subtle hover:text-text-primary',
          ]"
        >
          <component :is="item.icon" class="h-3.5 w-3.5" />
          <span>{{ t(item.labelKey) }}</span>
        </RouterLink>
      </nav>
    </div>

    <!-- Right: Save / SaveAs / Undo / Redo + Controls -->
    <div class="flex shrink-0 items-center gap-1">
      <div class="hidden items-center gap-0.5 sm:flex">
        <UiTooltip :text="isAirCalcPage && saveDataStore.mainDeck ? `${t('Common.保存')}: ${saveDataStore.mainDeck.name}` : t('Common.保存')" side="bottom">
          <UiButton
            variant="secondary"
            size="sm"
            class="hidden xl:inline-flex"
            :disabled="!isAirCalcPage || !saveDataStore.mainDeck"
            @click="handleSave"
          >
            <IconContentSaveOutline class="h-3.5 w-3.5 text-accent" />
            <span class="max-w-24 truncate">
              {{ isAirCalcPage && saveDataStore.mainDeck ? saveDataStore.mainDeck.name : t('Common.保存') }}
            </span>
            <span v-if="isAirCalcPage && saveDataStore.isMainDeckEdited" class="h-1.5 w-1.5 rounded-full bg-warning"></span>
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.保存')" side="bottom">
          <UiButton
            variant="ghost"
            size="icon"
            class="xl:hidden"
            :aria-label="t('Common.保存')"
            :disabled="!isAirCalcPage || !saveDataStore.mainDeck"
            @click="handleSave"
          >
            <IconContentSaveOutline class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.別名保存')" side="bottom">
          <UiButton
            variant="ghost"
            size="icon"
            :aria-label="t('Common.別名保存')"
            :disabled="!isAirCalcPage || !saveDataStore.mainDeck || saveDataStore.mainDeck.isUnsaved"
            @click="handleSaveAs"
          >
            <IconContentDuplicate class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.元に戻す')" side="bottom">
          <UiButton
            variant="ghost"
            size="icon"
            :aria-label="t('Common.元に戻す')"
            :disabled="!isAirCalcPage || !saveDataStore.canUndo"
            @click="handleUndo"
          >
            <IconUndoVariant class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.やり直す')" side="bottom">
          <UiButton
            variant="ghost"
            size="icon"
            :aria-label="t('Common.やり直す')"
            :disabled="!isAirCalcPage || !saveDataStore.canRedo"
            @click="handleRedo"
          >
            <IconRedoVariant class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
      </div>

      <UiBadge v-if="!masterStore.completed && masterStore.loading" variant="info" size="xs" class="hidden lg:inline-flex">
        {{ t('Common.マスターデータ読込中') }}
      </UiBadge>

      <UiTooltip :text="`${t('Setting.表示密度')}: ${densityMode === 'compact' ? t('Setting.高密度') : t('Setting.標準')}`" side="bottom">
        <UiButton variant="ghost" size="sm" class="hidden sm:inline-flex" @click="toggleDensity">
          <IconViewCompactOutline v-if="densityMode === 'compact'" class="h-3.5 w-3.5" />
          <IconViewAgendaOutline v-else class="h-3.5 w-3.5" />
          <span class="hidden 2xl:inline">{{ densityMode === 'compact' ? t('Setting.高密度') : t('Setting.標準') }}</span>
        </UiButton>
      </UiTooltip>

      <UiPopover align="end" class="w-32 p-1.5">
        <template #trigger>
          <UiButton variant="ghost" size="sm" :aria-label="t('Setting.言語')">
            <IconTranslate class="h-3.5 w-3.5" />
            <span class="hidden text-[11px] uppercase sm:inline">
              {{ settingStore.setting.locale === 'ja' ? 'JP' : settingStore.setting.locale }}
            </span>
          </UiButton>
        </template>
        <div class="flex flex-col gap-0.5">
          <button
            v-for="item in locales"
            :key="item.value"
            type="button"
            class="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs transition-colors hover:bg-subtle"
            :class="settingStore.setting.locale === item.value ? 'bg-accent-soft font-medium text-text-primary' : 'text-text-secondary'"
            @click="setLocale(item.value)"
          >
            <span>{{ item.label }}</span>
            <IconCheck v-if="settingStore.setting.locale === item.value" class="h-3.5 w-3.5 text-accent" />
          </button>
        </div>
      </UiPopover>

      <UiTooltip :text="themeMode === 'dark' ? t('UI.ライトモードへ切替') : t('UI.ダークモードへ切替')" side="bottom">
        <UiButton variant="ghost" size="icon" :aria-label="t('Setting.カラーモード')" @click="toggleThemeMode">
          <IconWeatherNight v-if="themeMode === 'dark'" class="h-4 w-4" />
          <IconWhiteBalanceSunny v-else class="h-4 w-4" />
        </UiButton>
      </UiTooltip>

      <UiPopover align="end" class="w-56 p-3">
        <template #trigger>
          <UiButton variant="secondary" size="sm" class="gap-1.5">
            <IconPaletteOutline class="h-3.5 w-3.5 text-accent" />
            <span class="hidden sm:inline">{{ currentLabel }}</span>
          </UiButton>
        </template>

        <div class="flex flex-col gap-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-text-primary">{{ t('UI.テーマ切替') }}</span>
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
                  class="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15 dark:border-white/20"
                  :style="{ backgroundColor: themeMode === 'dark' ? opt.swatchDark : opt.swatchLight }"
                ></span>
                <span class="text-xs font-medium text-text-primary">{{ opt.label }}</span>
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
            <span>{{ t('UI.テーマ比較を開く') }}</span>
          </RouterLink>
        </div>
      </UiPopover>

      <UiTooltip text="GitHub" side="bottom">
        <a
          href="https://github.com/noro6/kc-web/"
          target="_blank"
          rel="noopener noreferrer"
          class="hidden h-7 w-7 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary md:inline-flex"
          aria-label="GitHub"
        >
          <IconGithub class="h-4 w-4" />
        </a>
      </UiTooltip>

      <UiTooltip :text="t('Common.サイト設定')" side="bottom">
        <UiButton variant="ghost" size="icon" :aria-label="t('Common.サイト設定')" @click="ui.settingsDrawerOpen = true">
          <IconCogOutline class="h-4 w-4" />
        </UiButton>
      </UiTooltip>
    </div>
  </header>
</template>
