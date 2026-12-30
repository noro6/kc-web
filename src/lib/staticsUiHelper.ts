import type { AdmiralTitleBadge } from '@/classes/fleet/fleetStaticsHelper';
import type { AnalyzeResultV2, DistStatV2 } from '@/classes/saveData/userStockShare';
import type { ThemeColor, ThemeMode } from '@/classes/siteSetting';

export type HeatColorKey =
  | 'blue'
  | 'teal'
  | 'indigo'
  | 'amber'
  | 'green'
  | 'cyan'
  | 'pink'
  | 'deep-purple';

const HEAT_RGBA: Record<HeatColorKey, string> = {
  blue: 'rgba(33, 150, 243, 0.22)',
  teal: 'rgba(0, 150, 136, 0.22)',
  indigo: 'rgba(63, 81, 181, 0.24)',
  amber: 'rgba(255, 160, 0, 0.22)',
  green: 'rgba(76, 175, 80, 0.22)',
  cyan: 'rgba(0, 188, 212, 0.22)',
  pink: 'rgba(233, 30, 99, 0.22)',
  'deep-purple': 'rgba(103, 58, 183, 0.24)',
};

/** 統計テーブルの右→左ヒートマップ背景スタイルを生成する */
export function buildHeatCellStyle(rate: number, colorKey: HeatColorKey): Record<string, string> {
  const pct = Math.max(0, Math.min(100, Math.round(rate)));
  const rgba = HEAT_RGBA[colorKey] || HEAT_RGBA.blue;
  return {
    background: `linear-gradient(to left, ${rgba} 0%, ${rgba} ${pct}%, transparent ${pct}%)`,
  };
}

export type CardThemeKey =
  | 'naval'
  | 'gold'
  | 'sakura'
  | 'azure'
  | 'ivory'
  | 'blossom'
  | 'emerald'
  | 'mint'
  | 'slate'
  | 'silver';

export interface CardThemePalette {
  key: CardThemeKey;
  labelKey: string;
  isLight: boolean;
  swatchBg: string;
  swatchAccent: string;
  bg: string;
  bgColor: string;
  accent: string;
  border: string;
  panelBg: string;
  tagBg: string;
  tagText: string;
  textPrimary: string;
  textMuted: string;
  textSubtle: string;
  gridLine: string;
  trackBg: string;
  pillBg: string;
  flagshipFrameBg: string;
  flagshipFade: string;
  radarLine: string;
  radarFill: string;
  radarLabel: string;
  radarGrid: string;
  radarMedColor: string;
  radarMedFill: string;
  radarTop10Color: string;
  radarTop10Fill: string;
}

export const CARD_THEME_ORDER: readonly CardThemeKey[] = [
  'naval',
  'gold',
  'sakura',
  'emerald',
  'azure',
  'ivory',
  'blossom',
  'mint',
  'slate',
  'silver',
];

export const CARD_THEMES: Record<CardThemeKey, CardThemePalette> = {
  naval: {
    key: 'naval',
    labelKey: 'テーマ_ネイビー',
    isLight: false,
    swatchBg: '#0f213b',
    swatchAccent: '#38bdf8',
    bg: 'linear-gradient(135deg, #07101f 0%, #0f213b 52%, #132c4c 100%)',
    bgColor: '#07101f',
    accent: '#38bdf8',
    border: 'rgba(125, 211, 252, 0.28)',
    panelBg: 'rgba(10, 21, 39, 0.78)',
    tagBg: 'rgba(56, 189, 248, 0.18)',
    tagText: '#bae6fd',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(241, 245, 249, 0.7)',
    textSubtle: 'rgba(241, 245, 249, 0.55)',
    gridLine: 'rgba(255, 255, 255, 0.035)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(7, 13, 24, 0.82)',
    flagshipFrameBg:
      'radial-gradient(ellipse at 50% 38%, rgba(56, 189, 248, 0.18) 0%, rgba(7, 13, 24, 0.25) 72%, rgba(7, 13, 24, 0.72) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(8, 14, 26, 0.92))',
    radarLine: 'rgb(56, 189, 248)',
    radarFill: 'rgba(56, 189, 248, 0.28)',
    radarLabel: 'rgba(226, 232, 240, 0.94)',
    radarGrid: 'rgba(148, 163, 184, 0.22)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  gold: {
    key: 'gold',
    labelKey: 'テーマ_ゴールド',
    isLight: false,
    swatchBg: '#241b10',
    swatchAccent: '#f5c469',
    bg: 'linear-gradient(135deg, #120e09 0%, #241b10 52%, #2f2313 100%)',
    bgColor: '#120e09',
    accent: '#f5c469',
    border: 'rgba(245, 196, 105, 0.34)',
    panelBg: 'rgba(24, 18, 11, 0.8)',
    tagBg: 'rgba(245, 196, 105, 0.2)',
    tagText: '#fde68a',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(245, 236, 220, 0.72)',
    textSubtle: 'rgba(245, 236, 220, 0.55)',
    gridLine: 'rgba(245, 196, 105, 0.04)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(18, 14, 9, 0.82)',
    flagshipFrameBg:
      'radial-gradient(ellipse at 50% 38%, rgba(245, 196, 105, 0.2) 0%, rgba(18, 14, 9, 0.28) 72%, rgba(18, 14, 9, 0.74) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(18, 14, 9, 0.92))',
    radarLine: 'rgb(245, 196, 105)',
    radarFill: 'rgba(245, 196, 105, 0.26)',
    radarLabel: 'rgba(245, 236, 220, 0.94)',
    radarGrid: 'rgba(245, 196, 105, 0.2)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  sakura: {
    key: 'sakura',
    labelKey: 'テーマ_サクラ',
    isLight: false,
    swatchBg: '#231438',
    swatchAccent: '#f48fb1',
    bg: 'linear-gradient(135deg, #130c1f 0%, #231438 54%, #2d1846 100%)',
    bgColor: '#130c1f',
    accent: '#f48fb1',
    border: 'rgba(244, 143, 177, 0.34)',
    panelBg: 'rgba(24, 14, 38, 0.8)',
    tagBg: 'rgba(244, 143, 177, 0.2)',
    tagText: '#fce4ec',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(248, 232, 244, 0.72)',
    textSubtle: 'rgba(248, 232, 244, 0.55)',
    gridLine: 'rgba(244, 143, 177, 0.04)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(19, 12, 31, 0.82)',
    flagshipFrameBg:
      'radial-gradient(ellipse at 50% 38%, rgba(244, 143, 177, 0.2) 0%, rgba(19, 12, 31, 0.28) 72%, rgba(19, 12, 31, 0.74) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(19, 12, 31, 0.92))',
    radarLine: 'rgb(244, 143, 177)',
    radarFill: 'rgba(244, 143, 177, 0.28)',
    radarLabel: 'rgba(248, 232, 244, 0.94)',
    radarGrid: 'rgba(244, 143, 177, 0.2)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  azure: {
    key: 'azure',
    labelKey: 'テーマ_アズール',
    isLight: true,
    swatchBg: '#e0f2fe',
    swatchAccent: '#0284c7',
    bg: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 52%, #dbeafe 100%)',
    bgColor: '#f0f9ff',
    accent: '#0284c7',
    border: 'rgba(2, 132, 199, 0.26)',
    panelBg: 'rgba(255, 255, 255, 0.88)',
    tagBg: 'rgba(2, 132, 199, 0.12)',
    tagText: '#0369a1',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    textSubtle: '#64748b',
    gridLine: 'rgba(2, 132, 199, 0.06)',
    trackBg: 'rgba(15, 23, 42, 0.1)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #e0f2fe 70%, #bae6fd 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 255, 255, 0.96))',
    radarLine: 'rgb(2, 132, 199)',
    radarFill: 'rgba(2, 132, 199, 0.22)',
    radarLabel: 'rgba(15, 23, 42, 0.88)',
    radarGrid: 'rgba(15, 23, 42, 0.15)',
    radarMedColor: 'rgb(234, 88, 12)',
    radarMedFill: 'rgba(234, 88, 12, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
  ivory: {
    key: 'ivory',
    labelKey: 'テーマ_アイボリー',
    isLight: true,
    swatchBg: '#f7f1e3',
    swatchAccent: '#9a5b13',
    bg: 'linear-gradient(135deg, #fdfbf7 0%, #f7f1e3 54%, #efe6d5 100%)',
    bgColor: '#fdfbf7',
    accent: '#9a5b13',
    border: 'rgba(154, 91, 19, 0.28)',
    panelBg: 'rgba(255, 253, 248, 0.9)',
    tagBg: 'rgba(154, 91, 19, 0.12)',
    tagText: '#78350f',
    textPrimary: '#1c1917',
    textMuted: '#57534e',
    textSubtle: '#78716c',
    gridLine: 'rgba(120, 53, 15, 0.055)',
    trackBg: 'rgba(28, 25, 23, 0.11)',
    pillBg: 'rgba(255, 253, 248, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #f5ebd6 70%, #e7d5b4 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 253, 248, 0.96))',
    radarLine: 'rgb(180, 83, 9)',
    radarFill: 'rgba(180, 83, 9, 0.2)',
    radarLabel: 'rgba(28, 25, 23, 0.88)',
    radarGrid: 'rgba(120, 53, 15, 0.15)',
    radarMedColor: 'rgb(217, 119, 6)',
    radarMedFill: 'rgba(217, 119, 6, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
  blossom: {
    key: 'blossom',
    labelKey: 'テーマ_ブロッサム',
    isLight: true,
    swatchBg: '#fce7f3',
    swatchAccent: '#be185d',
    bg: 'linear-gradient(135deg, #fff5f8 0%, #fce7f3 54%, #f5e1f7 100%)',
    bgColor: '#fff5f8',
    accent: '#be185d',
    border: 'rgba(190, 24, 93, 0.25)',
    panelBg: 'rgba(255, 255, 255, 0.88)',
    tagBg: 'rgba(219, 39, 119, 0.11)',
    tagText: '#9d174d',
    textPrimary: '#2e1025',
    textMuted: '#6b445c',
    textSubtle: '#835a73',
    gridLine: 'rgba(190, 24, 93, 0.05)',
    trackBg: 'rgba(46, 16, 37, 0.1)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #fce7f3 70%, #fbcfe8 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 255, 255, 0.96))',
    radarLine: 'rgb(219, 39, 119)',
    radarFill: 'rgba(219, 39, 119, 0.22)',
    radarLabel: 'rgba(46, 16, 37, 0.88)',
    radarGrid: 'rgba(190, 24, 93, 0.14)',
    radarMedColor: 'rgb(234, 88, 12)',
    radarMedFill: 'rgba(234, 88, 12, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
  emerald: {
    key: 'emerald',
    labelKey: 'テーマ_エメラルド',
    isLight: false,
    swatchBg: '#0d1b13',
    swatchAccent: '#68ad88',
    bg: 'linear-gradient(135deg, #060d09 0%, #0d1b13 52%, #13271c 100%)',
    bgColor: '#060d09',
    accent: '#68ad88',
    border: 'rgba(104, 173, 136, 0.28)',
    panelBg: 'rgba(8, 18, 13, 0.82)',
    tagBg: 'rgba(104, 173, 136, 0.16)',
    tagText: '#c2e3d0',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(232, 240, 235, 0.72)',
    textSubtle: 'rgba(232, 240, 235, 0.55)',
    gridLine: 'rgba(104, 173, 136, 0.035)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(6, 13, 9, 0.84)',
    flagshipFrameBg:
      'radial-gradient(ellipse at 50% 38%, rgba(104, 173, 136, 0.14) 0%, rgba(6, 13, 9, 0.28) 72%, rgba(6, 13, 9, 0.76) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(6, 13, 9, 0.92))',
    radarLine: 'rgb(104, 173, 136)',
    radarFill: 'rgba(104, 173, 136, 0.24)',
    radarLabel: 'rgba(232, 240, 235, 0.94)',
    radarGrid: 'rgba(148, 168, 156, 0.2)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  mint: {
    key: 'mint',
    labelKey: 'テーマ_ミント',
    isLight: true,
    swatchBg: '#d1fae5',
    swatchAccent: '#047857',
    bg: 'linear-gradient(135deg, #f2fcf7 0%, #e1f7ec 52%, #d4f1e4 100%)',
    bgColor: '#f2fcf7',
    accent: '#047857',
    border: 'rgba(4, 120, 87, 0.25)',
    panelBg: 'rgba(255, 255, 255, 0.88)',
    tagBg: 'rgba(5, 150, 105, 0.11)',
    tagText: '#065f46',
    textPrimary: '#052e23',
    textMuted: '#3b5e54',
    textSubtle: '#4c7166',
    gridLine: 'rgba(4, 120, 87, 0.055)',
    trackBg: 'rgba(5, 46, 35, 0.1)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #d1fae5 70%, #a7f3d0 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 255, 255, 0.96))',
    radarLine: 'rgb(5, 150, 105)',
    radarFill: 'rgba(5, 150, 105, 0.22)',
    radarLabel: 'rgba(5, 46, 35, 0.88)',
    radarGrid: 'rgba(4, 120, 87, 0.15)',
    radarMedColor: 'rgb(234, 88, 12)',
    radarMedFill: 'rgba(234, 88, 12, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
  slate: {
    key: 'slate',
    labelKey: 'テーマ_スレート',
    isLight: false,
    swatchBg: '#141920',
    swatchAccent: '#cbd5e1',
    bg: 'linear-gradient(135deg, #090c10 0%, #141920 52%, #1d242e 100%)',
    bgColor: '#090c10',
    accent: '#cbd5e1',
    border: 'rgba(203, 213, 225, 0.25)',
    panelBg: 'rgba(11, 15, 20, 0.82)',
    tagBg: 'rgba(203, 213, 225, 0.14)',
    tagText: '#e2e8f0',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(226, 232, 240, 0.72)',
    textSubtle: 'rgba(226, 232, 240, 0.55)',
    gridLine: 'rgba(226, 232, 240, 0.035)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(9, 12, 16, 0.84)',
    flagshipFrameBg:
      'radial-gradient(ellipse at 50% 38%, rgba(203, 213, 225, 0.13) 0%, rgba(9, 12, 16, 0.28) 72%, rgba(9, 12, 16, 0.76) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(9, 12, 16, 0.92))',
    radarLine: 'rgb(203, 213, 225)',
    radarFill: 'rgba(203, 213, 225, 0.22)',
    radarLabel: 'rgba(226, 232, 240, 0.94)',
    radarGrid: 'rgba(148, 163, 184, 0.22)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  silver: {
    key: 'silver',
    labelKey: 'テーマ_シルバー',
    isLight: true,
    swatchBg: '#e2e8f0',
    swatchAccent: '#334155',
    bg: 'linear-gradient(135deg, #f8fafc 0%, #edf2f7 52%, #e2e8f0 100%)',
    bgColor: '#f8fafc',
    accent: '#334155',
    border: 'rgba(51, 65, 85, 0.24)',
    panelBg: 'rgba(255, 255, 255, 0.9)',
    tagBg: 'rgba(51, 65, 85, 0.1)',
    tagText: '#1e293b',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    textSubtle: '#64748b',
    gridLine: 'rgba(51, 65, 85, 0.05)',
    trackBg: 'rgba(15, 23, 42, 0.1)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #eef2f6 70%, #d8e0e9 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 255, 255, 0.96))',
    radarLine: 'rgb(71, 85, 105)',
    radarFill: 'rgba(71, 85, 105, 0.2)',
    radarLabel: 'rgba(15, 23, 42, 0.88)',
    radarGrid: 'rgba(15, 23, 42, 0.14)',
    radarMedColor: 'rgb(234, 88, 12)',
    radarMedFill: 'rgba(234, 88, 12, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
};

const SITE_TO_CARD_THEME: Record<ThemeColor, Record<ThemeMode, CardThemeKey>> = {
  neutral: { dark: 'slate', light: 'silver' },
  blue: { dark: 'naval', light: 'azure' },
  red: { dark: 'sakura', light: 'blossom' },
  green: { dark: 'emerald', light: 'mint' },
  yellow: { dark: 'gold', light: 'ivory' },
};

/** サイトテーマ（5配色 × 明暗2モード）に対応する統計カードのデフォルトテーマを返す */
export function resolveDefaultCardTheme(
  themeColor: ThemeColor,
  themeMode: ThemeMode,
): CardThemeKey {
  return SITE_TO_CARD_THEME[themeColor]?.[themeMode] ?? (themeMode === 'light' ? 'azure' : 'naval');
}

/** ヒーローカードの背景色と明暗に応じたカットインオーバーレイ用グラデーションを生成する */
export function buildHeroOverlayGradient(bgColor: string, isLight: boolean): string {
  const match = /^#([0-9a-fA-F]{6})$/.exec(bgColor.trim());
  const r = match ? parseInt(match[1].slice(0, 2), 16) : (isLight ? 255 : 11);
  const g = match ? parseInt(match[1].slice(2, 4), 16) : (isLight ? 255 : 22);
  const b = match ? parseInt(match[1].slice(4, 6), 16) : (isLight ? 255 : 40);
  if (isLight) {
    return `linear-gradient(90deg, rgba(${r}, ${g}, ${b}, 0.92) 0%, rgba(${r}, ${g}, ${b}, 0.68) 58%, rgba(${r}, ${g}, ${b}, 0.24) 100%)`;
  }
  return `linear-gradient(90deg, rgba(${r}, ${g}, ${b}, 0.94) 0%, rgba(${r}, ${g}, ${b}, 0.7) 58%, rgba(${r}, ${g}, ${b}, 0.35) 100%)`;
}

const VUETIFY_DEV_BG_MAP: Record<string, string> = {
  indigo: '#3f51b5',
  'blue darken-3': '#1565c0',
  blue: '#2196f3',
  teal: '#009688',
  green: '#4caf50',
  lime: '#cddc39',
  yellow: '#ffeb3b',
  amber: '#ffc107',
  orange: '#ff9800',
  'deep-orange': '#ff5722',
  error: '#ff5252',
};

/** 偏差値カラー名（getChipColor 戻り値）をチップ用スタイルへ変換 */
export function resolveDeviationChipStyle(
  color: string,
  isLight: boolean,
): { backgroundColor: string; color: string } {
  return {
    backgroundColor: VUETIFY_DEV_BG_MAP[color] || '#607d8b',
    color: isLight ? 'rgba(0, 0, 0, 0.87)' : '#ffffff',
  };
}

const VUETIFY_TOP_BG_MAP: Record<string, string> = {
  'deep-purple': '#673ab7',
  indigo: '#3f51b5',
  'blue darken-2': '#1976d2',
  teal: '#009688',
  green: '#4caf50',
  'light-green darken-1': '#7cb342',
  'amber darken-2': '#ffa000',
  'blue-grey': '#607d8b',
};

/** 上位%カラー名（getTopPercentColor 戻り値）をチップ用スタイルへ変換 */
export function resolveTopPercentChipStyle(color: string): { backgroundColor: string; color: string } {
  return {
    backgroundColor: VUETIFY_TOP_BG_MAP[color] || '#607d8b',
    color: '#ffffff',
  };
}

/** 称号アイコンの Vuetify カラー文字列を hex へ変換 */
export function resolveTitleIconHex(color: string): string {
  const map: Record<string, string> = {
    'amber darken-1': '#ffb300',
    'amber darken-2': '#ffa000',
    'amber darken-3': '#ff8f00',
    blue: '#2196f3',
    'blue darken-1': '#1e88e5',
    'blue darken-2': '#1976d2',
    'blue darken-3': '#1565c0',
    'blue-grey darken-1': '#546e7a',
    'blue-grey darken-2': '#455a64',
    'blue-grey lighten-1': '#78909c',
    brown: '#795548',
    'brown darken-1': '#6d4c41',
    'cyan darken-1': '#00acc1',
    'cyan darken-2': '#0097a7',
    'cyan darken-3': '#00838f',
    'deep-orange': '#ff5722',
    'deep-orange darken-1': '#f4511e',
    'deep-orange darken-2': '#e64a19',
    'deep-purple': '#673ab7',
    'deep-purple accent-2': '#7c4dff',
    'deep-purple darken-1': '#5e35b1',
    'green darken-1': '#43a047',
    'green darken-2': '#388e3c',
    'green darken-3': '#2e7d32',
    indigo: '#3f51b5',
    'indigo darken-1': '#3949ab',
    'indigo darken-2': '#303f9f',
    'indigo lighten-1': '#5c6bc0',
    'light-blue': '#03a9f4',
    'light-blue darken-1': '#039be5',
    'light-blue darken-2': '#0288d1',
    'light-green darken-2': '#689f38',
    'lime darken-3': '#9e9d24',
    'orange darken-2': '#f57c00',
    'orange darken-3': '#ef6c00',
    pink: '#e91e63',
    'pink accent-2': '#ff4081',
    'pink accent-3': '#f50057',
    'pink darken-1': '#d81b60',
    'pink lighten-1': '#ec407a',
    primary: '#38bdf8',
    purple: '#9c27b0',
    'purple darken-1': '#8e24aa',
    'purple darken-2': '#7b1fa2',
    'red accent-2': '#ff5252',
    'red darken-1': '#e53935',
    'red darken-2': '#d32f2f',
    'red darken-3': '#c62828',
    'red lighten-1': '#ef5350',
    teal: '#009688',
    'teal darken-1': '#00897b',
    'teal darken-2': '#00796b',
  };
  return map[color] || getTitleAccentHex(color, false);
}

export function getTopPercentHex(top: number, forLight = false): string {
  if (forLight) {
    if (top <= 1) return '#9333ea';
    if (top <= 5) return '#4f46e5';
    if (top <= 10) return '#0284c7';
    if (top <= 20) return '#0d9488';
    if (top <= 35) return '#16a34a';
    if (top <= 50) return '#65a30d';
    if (top <= 70) return '#d97706';
    return '#64748b';
  }
  if (top <= 1) return '#c084fc';
  if (top <= 5) return '#818cf8';
  if (top <= 10) return '#38bdf8';
  if (top <= 20) return '#2dd4bf';
  if (top <= 35) return '#4ade80';
  if (top <= 50) return '#a3e635';
  if (top <= 70) return '#fbbf24';
  return '#94a3b8';
}

/** 上位%のテキスト表示用カラー（ライト背景では小文字の視認性確保のため 1 段濃い色を返す） */
export function getTopPercentTextHex(top: number, forLight = false): string {
  if (!forLight) return getTopPercentHex(top, false);
  if (top <= 1) return '#7e22ce';
  if (top <= 5) return '#4338ca';
  if (top <= 10) return '#0369a1';
  if (top <= 20) return '#0f766e';
  if (top <= 35) return '#15803d';
  if (top <= 50) return '#4d7c0f';
  if (top <= 70) return '#b45309';
  return '#475569';
}

export function getTitleAccentHex(color: string, forLight = false): string {
  if (forLight) {
    if (color.includes('deep-purple') || color.includes('purple')) return '#9333ea';
    if (color.includes('indigo')) return '#4f46e5';
    if (color.includes('pink')) return '#db2777';
    if (color.includes('red') || color.includes('deep-orange')) return '#e11d48';
    if (color.includes('amber') || color.includes('orange')) return '#d97706';
    if (color.includes('teal') || color.includes('cyan')) return '#0d9488';
    if (color.includes('green') || color.includes('lime')) return '#16a34a';
    if (color.includes('blue-grey') || color.includes('brown')) return '#475569';
    return '#0284c7';
  }
  if (color.includes('deep-purple') || color.includes('purple')) return '#c084fc';
  if (color.includes('indigo')) return '#818cf8';
  if (color.includes('pink')) return '#f472b6';
  if (color.includes('red') || color.includes('deep-orange')) return '#fb7185';
  if (color.includes('amber') || color.includes('orange')) return '#fbbf24';
  if (color.includes('teal') || color.includes('cyan')) return '#2dd4bf';
  if (color.includes('green') || color.includes('lime')) return '#4ade80';
  if (color.includes('blue-grey') || color.includes('brown')) return '#94a3b8';
  return '#38bdf8';
}

export function getTitleMedalStyle(
  color: string,
  forLight = false,
  lightTextColor = '#0f172a',
): Record<string, string> {
  const hex = getTitleAccentHex(color, forLight);
  if (forLight) {
    return {
      borderColor: `${hex}88`,
      background: `linear-gradient(135deg, ${hex}1f 0%, rgba(255, 255, 255, 0.92) 100%)`,
      color: lightTextColor,
    };
  }
  return {
    borderColor: `${hex}88`,
    background: `linear-gradient(135deg, ${hex}30 0%, rgba(15, 23, 42, 0.85) 100%)`,
  };
}

export function getRankMedalColor(idx: number, forLight: boolean, mutedColor: string): string {
  if (idx >= 3) return mutedColor;
  if (forLight) {
    if (idx === 0) return '#d97706';
    if (idx === 1) return '#64748b';
    return '#c2410c';
  }
  if (idx === 0) return '#fbbf24';
  if (idx === 1) return '#e2e8f0';
  return '#fb923c';
}

/** 艦娘名ガチ勢・艦娘名推し・艦型推し。他の称号とは別行に出す */
export const SHIP_FAN_TITLE_KEYS = new Set([
  '称号_単艦ガチ勢',
  '称号_艦娘推し',
  '称号_艦型推し',
]);

export function splitShipFanTitleRows(titles: readonly AdmiralTitleBadge[]): AdmiralTitleBadge[][] {
  const general: AdmiralTitleBadge[] = [];
  const fan: AdmiralTitleBadge[] = [];
  for (let i = 0; i < titles.length; i += 1) {
    const title = titles[i];
    if (SHIP_FAN_TITLE_KEYS.has(title.key)) fan.push(title);
    else general.push(title);
  }
  const rows: AdmiralTitleBadge[][] = [];
  if (general.length) rows.push(general);
  if (fan.length) rows.push(fan);
  return rows;
}

export function groupAdmiralTitles(
  titles: readonly AdmiralTitleBadge[],
): { key: string; labelKey: string; titles: AdmiralTitleBadge[] }[] {
  const general: AdmiralTitleBadge[] = [];
  const fan: AdmiralTitleBadge[] = [];
  for (let i = 0; i < titles.length; i += 1) {
    const title = titles[i];
    if (SHIP_FAN_TITLE_KEYS.has(title.key)) fan.push(title);
    else general.push(title);
  }
  const groups: { key: string; labelKey: string; titles: AdmiralTitleBadge[] }[] = [];
  if (general.length) groups.push({ key: 'general', labelKey: '称号グループ一般', titles: general });
  if (fan.length) groups.push({ key: 'fan', labelKey: '称号グループ艦娘', titles: fan });
  return groups;
}

/** 称号一覧からカード表示用のデフォルト選択ID配列（最大4件）を返す */
export function selectDefaultCardTitleIds(
  titles: readonly AdmiralTitleBadge[],
  prevSelectedIds: readonly string[],
  hasCustom: boolean,
): string[] {
  const validIds = new Set(titles.map((t) => t.id));
  if (hasCustom) {
    const kept = prevSelectedIds.filter((id) => validIds.has(id)).slice(0, 4);
    if (kept.length > 0) {
      return kept;
    }
  }
  const hasGachi = titles.some((t) => t.key === '称号_単艦ガチ勢');
  const oshiLimit = hasGachi ? 0 : 2;
  const picked: string[] = [];
  let oshiPicked = 0;
  for (let i = 0; i < titles.length && picked.length < 4; i += 1) {
    const t = titles[i];
    if (t.key === '称号_艦娘推し') {
      if (oshiPicked < oshiLimit) {
        picked.push(t.id);
        oshiPicked += 1;
      }
    } else {
      picked.push(t.id);
    }
  }
  for (let i = 0; i < titles.length && picked.length < 4; i += 1) {
    if (!picked.includes(titles[i].id)) {
      picked.push(titles[i].id);
    }
  }
  return picked;
}

/** 取得前プレビュー用の空 AnalyzeResultV2 を生成 */
export function createEmptyAnalyzeResult(): AnalyzeResultV2 {
  const dist = (): DistStatV2 => ({ avg: 0, med: 0, div: 0, max: 0, p: [] });
  return {
    v: 2,
    updatedAt: '',
    period: '180d',
    meta: {
      allKeys: 0,
      dedupedKeys: 0,
      ignoredDuplicates: 0,
      shipCount: 0,
      itemCount: 0,
      activeDays: null,
      percentiles: [],
      levelBins: [],
    },
    overall: {
      totalExp: dist(),
      improveLuck: dist(),
      improveHp: dist(),
      improveAsw: dist(),
      maruyu: dist(),
      shipTotal: dist(),
      lv99PlusCount: dist(),
      lv99Rate: dist(),
      avgLevel: dist(),
      uniqueOrigCount: dist(),
      multiOrigCount: dist(),
      marriageTotal: dist(),
      exSlotTotal: dist(),
      blueprints: dist(),
      actionReports: dist(),
      catapults: dist(),
      itemRemodelStars: dist(),
      itemMaxRemodels: dist(),
      itemUniqueCount: dist(),
      itemRemodeledUniqueCount: dist(),
      itemTotalCount: dist(),
      byShipType: [],
      byShipClass: {},
    },
    origShips: [],
    converts: [],
    ships: [],
    items: [],
    topCohort: {
      ratio: 0.2,
      thresholdExp: 0,
      shipCount: 0,
      itemCount: 0,
      origShips: {},
      items: {},
    },
  };
}

/** 統計データ送信失敗時の翻訳キーとパラメータを返す */
export function resolveSubmitErrorKey(
  status: number,
  isTimeout = false,
): { key: string; params?: Record<string, number> } {
  if (status === 429) {
    return { key: 'Database.データ送信失敗_レート制限' };
  }
  if (status === 413) {
    return { key: 'Database.データ送信失敗_サイズ超過' };
  }
  if (status === 400) {
    return { key: 'Database.データ送信失敗_データ不正' };
  }
  if (status >= 500) {
    return { key: 'Database.データ送信失敗_サーバーエラー', params: { status } };
  }
  if (status === 0) {
    if (isTimeout) {
      return { key: 'Database.データ送信失敗_タイムアウト' };
    }
    return { key: 'Database.データ送信失敗_通信エラー' };
  }
  return { key: 'Database.データ送信失敗_汎用', params: { status } };
}

export function formatMetricValue(
  val: number,
  decimals = 0,
  unit = '',
  preview = false,
): string {
  if (preview) return '';
  if (decimals > 0) {
    return `${val.toFixed(decimals)}${unit}`;
  }
  return `${Math.floor(val).toLocaleString()}${unit}`;
}

export function statNum(
  value: number,
  digits?: number,
  suffix = '',
  preview = false,
): string {
  if (preview || !Number.isFinite(value)) return '';
  const text = digits === undefined ? `${value}` : value.toFixed(digits);
  return `${text}${suffix}`;
}

/** 表示言語に応じた名前順の比較関数を返す（`cn` は簡体字として扱う） */
export function createNameComparator(locale: string): (a: string, b: string) => number {
  const collator = new Intl.Collator(locale === 'cn' ? 'zh-Hans' : locale, { sensitivity: 'accent', numeric: false });
  return (a, b) => collator.compare(a, b);
}

/** 表示中の列にない数値キーで行を並べ替える（テーブル側では無視されるため事前に適用する） */
export function sortRowsByHiddenKey<T extends object>(rows: readonly T[], key: string, desc: boolean): T[] {
  const valueOf = (row: T): number => {
    const value = (row as Record<string, unknown>)[key];
    return typeof value === 'number' ? value : 0;
  };
  return rows.slice().sort((a, b) => (desc ? valueOf(b) - valueOf(a) : valueOf(a) - valueOf(b)));
}

export function statInt(value: number, preview = false): string {
  if (preview || !Number.isFinite(value)) return '';
  return Math.floor(value).toLocaleString();
}
