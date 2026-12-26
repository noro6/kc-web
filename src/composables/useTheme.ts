import { computed, ref, watchEffect } from 'vue';
import type { SiteTheme } from '@/classes/siteSetting';

export type ThemeColor = 'neutral' | 'blue' | 'red' | 'green' | 'yellow';
export type ThemeMode = 'light' | 'dark';
export type DensityMode = 'comfortable' | 'compact';

export interface ThemeColorOption {
  id: ThemeColor;
  label: string;
  description: string;
  swatchLight: string;
  swatchDark: string;
}

export const THEME_COLOR_OPTIONS: ThemeColorOption[] = [
  {
    id: 'neutral',
    label: 'Neutral',
    description: '無彩色・高コントラスト基準',
    swatchLight: 'oklch(0.28 0.008 260)',
    swatchDark: 'oklch(0.88 0.004 260)',
  },
  {
    id: 'blue',
    label: 'Blue',
    description: '空・海・深海トーン',
    swatchLight: 'oklch(0.52 0.16 248)',
    swatchDark: 'oklch(0.67 0.145 244)',
  },
  {
    id: 'red',
    label: 'Red',
    description: '桜・紅（落ち着いたローズ）',
    swatchLight: 'oklch(0.53 0.175 16)',
    swatchDark: 'oklch(0.67 0.125 15)',
  },
  {
    id: 'green',
    label: 'Green',
    description: '翠・深緑トーン',
    swatchLight: 'oklch(0.5 0.13 162)',
    swatchDark: 'oklch(0.69 0.105 160)',
  },
  {
    id: 'yellow',
    label: 'Yellow',
    description: '琥珀・シャンパンゴールド',
    swatchLight: 'oklch(0.57 0.13 72)',
    swatchDark: 'oklch(0.76 0.098 82)',
  },
];

export const THEME_MODE_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

const STORAGE_COLOR_KEY = 'kc-web-v3-theme-color';
const STORAGE_MODE_KEY = 'kc-web-v3-theme-mode';
const STORAGE_DENSITY_KEY = 'kc-web-v3-density';

const VALID_COLORS = new Set<ThemeColor>(['neutral', 'blue', 'red', 'green', 'yellow']);
const VALID_MODES = new Set<ThemeMode>(['light', 'dark']);
const VALID_DENSITIES = new Set<DensityMode>(['comfortable', 'compact']);

/** 旧 SiteSetting.themeDetail（6 種）を新 10 テーマの (color, mode) へ後方互換マッピングする */
export function mapLegacyTheme(theme: SiteTheme): { color: ThemeColor; mode: ThemeMode } {
  switch (theme) {
    case 'light':
      return { color: 'neutral', mode: 'light' };
    case 'ice':
      return { color: 'blue', mode: 'light' };
    case 'deep-sea':
      return { color: 'blue', mode: 'dark' };
    case 'pink':
      return { color: 'red', mode: 'light' };
    case 'green':
      return { color: 'green', mode: 'light' };
    case 'dark':
    default:
      return { color: 'neutral', mode: 'dark' };
  }
}

function readInitialColor(): ThemeColor {
  try {
    const saved = localStorage.getItem(STORAGE_COLOR_KEY) as ThemeColor | null;
    if (saved && VALID_COLORS.has(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'neutral';
}

function readInitialMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_MODE_KEY) as ThemeMode | null;
    if (saved && VALID_MODES.has(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function readInitialDensity(): DensityMode {
  try {
    const saved = localStorage.getItem(STORAGE_DENSITY_KEY) as DensityMode | null;
    if (saved && VALID_DENSITIES.has(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'compact';
}

const themeColor = ref<ThemeColor>(readInitialColor());
const themeMode = ref<ThemeMode>(readInitialMode());
const densityMode = ref<DensityMode>(readInitialDensity());

let initialized = false;

function ensureWatcher(): void {
  if (initialized) return;
  initialized = true;
  watchEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.dataset.themeColor = themeColor.value;
      root.dataset.themeMode = themeMode.value;
      root.dataset.density = densityMode.value;
    }
    try {
      localStorage.setItem(STORAGE_COLOR_KEY, themeColor.value);
      localStorage.setItem(STORAGE_MODE_KEY, themeMode.value);
      localStorage.setItem(STORAGE_DENSITY_KEY, densityMode.value);
    } catch {
      // ignore storage errors
    }
  });
}

export function useTheme() {
  ensureWatcher();

  const currentLabel = computed(() => {
    const opt = THEME_COLOR_OPTIONS.find((item) => item.id === themeColor.value);
    return `${opt?.label ?? themeColor.value} / ${themeMode.value === 'dark' ? 'Dark' : 'Light'}`;
  });

  function setThemeColor(color: ThemeColor): void {
    themeColor.value = color;
  }

  function setThemeMode(mode: ThemeMode): void {
    themeMode.value = mode;
  }

  function setTheme(color: ThemeColor, mode: ThemeMode): void {
    themeColor.value = color;
    themeMode.value = mode;
  }

  function toggleThemeMode(): void {
    themeMode.value = themeMode.value === 'dark' ? 'light' : 'dark';
  }

  function toggleDensity(): void {
    densityMode.value = densityMode.value === 'compact' ? 'comfortable' : 'compact';
  }

  function setDensity(density: DensityMode): void {
    densityMode.value = density;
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
  };
}
