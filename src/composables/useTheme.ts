import { computed } from 'vue';
import {
  mapLegacyTheme,
  toLegacyTheme,
  type DensityMode,
  type ThemeColor,
  type ThemeMode,
} from '@/classes/siteSetting';
import { useSettingStore } from '@/stores/setting';

export type { DensityMode, ThemeColor, ThemeMode };
export { mapLegacyTheme, toLegacyTheme };

export interface ThemeColorOption {
  id: ThemeColor;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export const THEME_COLOR_OPTIONS: ThemeColorOption[] = [
  {
    id: 'neutral',
    label: 'Neutral',
    swatchLight: 'oklch(0.28 0.008 260)',
    swatchDark: 'oklch(0.88 0.004 260)',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatchLight: 'oklch(0.52 0.16 248)',
    swatchDark: 'oklch(0.67 0.145 244)',
  },
  {
    id: 'red',
    label: 'Red',
    swatchLight: 'oklch(0.53 0.175 16)',
    swatchDark: 'oklch(0.67 0.125 15)',
  },
  {
    id: 'green',
    label: 'Green',
    swatchLight: 'oklch(0.5 0.13 162)',
    swatchDark: 'oklch(0.69 0.105 160)',
  },
  {
    id: 'yellow',
    label: 'Yellow',
    swatchLight: 'oklch(0.57 0.13 72)',
    swatchDark: 'oklch(0.76 0.098 82)',
  },
];

export const THEME_MODE_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

/**
 * 10 テーマ・表示密度を useSettingStore 経由で操作・永続化する composable
 */
export function useTheme() {
  const settingStore = useSettingStore();

  const themeColor = computed<ThemeColor>(() => settingStore.setting.themeColor);
  const themeMode = computed<ThemeMode>(() => settingStore.setting.themeMode);
  const densityMode = computed<DensityMode>(() => settingStore.setting.densityMode);

  const currentLabel = computed(() => {
    const opt = THEME_COLOR_OPTIONS.find((item) => item.id === themeColor.value);
    return `${opt?.label ?? themeColor.value} / ${themeMode.value === 'dark' ? 'Dark' : 'Light'}`;
  });

  function setThemeColor(color: ThemeColor): void {
    void settingStore.setThemeColor(color);
  }

  function setThemeMode(mode: ThemeMode): void {
    void settingStore.setThemeMode(mode);
  }

  function setTheme(color: ThemeColor, mode: ThemeMode): void {
    void settingStore.setTheme(color, mode);
  }

  function toggleThemeMode(): void {
    void settingStore.toggleThemeMode();
  }

  function toggleDensity(): void {
    void settingStore.toggleDensity();
  }

  function setDensity(density: DensityMode): void {
    void settingStore.setDensity(density);
  }

  return {
    themeColor,
    themeMode,
    densityMode,
    currentLabel,
    setThemeColor,
    setThemeMode,
    setTheme,
    toggleThemeMode,
    toggleDensity,
    setDensity,
    mapLegacyTheme,
    toLegacyTheme,
  };
}
