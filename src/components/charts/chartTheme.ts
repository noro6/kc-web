export interface ChartThemePalette {
  textColor: string;
  mutedTextColor: string;
  gridColor: string;
  angleLineColor: string;
  backdropColor: string;
  normalBarBg: string;
  normalBarBorder: string;
  highlightBarBg: string;
  highlightBarBorder: string;
  surfaceBorderColor: string;
  histogramBarBg: string;
  histogramBarBorder: string;
  cumulativeLineColor: string;
  cumulativePointBg: string;
  contactColors: readonly string[];
  stackedColors: readonly string[];
  shipGroupColors: readonly string[];
}

const CONTACT_COLORS_LIGHT: readonly string[] = [
  'rgba(59, 130, 246, 0.85)', // x1.2
  'rgba(16, 185, 129, 0.85)', // x1.17
  'rgba(245, 158, 11, 0.85)', // x1.12
  'rgba(148, 163, 184, 0.65)', // 不発
];

const CONTACT_COLORS_DARK: readonly string[] = [
  'rgba(96, 165, 250, 0.88)', // x1.2
  'rgba(52, 211, 153, 0.85)', // x1.17
  'rgba(251, 191, 36, 0.85)', // x1.12
  'rgba(148, 163, 184, 0.5)', // 不発
];

const STACKED_COLORS_LIGHT: readonly string[] = [
  'rgba(224, 0, 0, 0.5)',
  'rgba(128, 0, 224, 0.5)',
  'rgba(0, 0, 224, 0.5)',
  'rgba(0, 128, 224, 0.5)',
  'rgba(0, 224, 224, 0.5)',
  'rgba(0, 224, 0, 0.5)',
  'rgba(224, 224, 0, 0.5)',
  'rgba(224, 128, 0, 0.5)',
  'rgba(0, 0, 0, 0.25)',
];

const STACKED_COLORS_DARK: readonly string[] = [
  'rgba(255, 80, 80, 0.5)',
  'rgba(170, 80, 255, 0.5)',
  'rgba(80, 80, 255, 0.5)',
  'rgba(80, 180, 255, 0.5)',
  'rgba(80, 255, 255, 0.5)',
  'rgba(80, 255, 80, 0.5)',
  'rgba(255, 255, 80, 0.5)',
  'rgba(255, 180, 80, 0.5)',
  'rgba(255, 255, 255, 0.25)',
];

const SHIP_GROUP_COLORS: readonly string[] = [
  'rgba(239, 83, 80, 0.78)', // 正規空母
  'rgba(255, 167, 38, 0.78)', // 軽空母
  'rgba(171, 71, 188, 0.78)', // 戦艦級
  'rgba(255, 202, 40, 0.82)', // 重巡級
  'rgba(38, 198, 218, 0.78)', // 軽巡級
  'rgba(66, 165, 245, 0.78)', // 駆逐艦
  'rgba(102, 187, 106, 0.78)', // 海防艦
  'rgba(120, 144, 156, 0.8)', // 潜水艦
  'rgba(141, 110, 99, 0.78)', // 補助艦艇
];

/**
 * Chart.js / html2canvas 互換のため oklch() を使わず rgb/rgba のみでテーマパレットを返す
 */
export function resolveChartThemePalette(isDark: boolean, forceDark = false): ChartThemePalette {
  const dark = forceDark || isDark;
  if (dark) {
    return {
      textColor: 'rgba(230, 230, 230, 0.92)',
      mutedTextColor: 'rgba(200, 200, 200, 0.78)',
      gridColor: 'rgba(255, 255, 255, 0.14)',
      angleLineColor: 'rgba(255, 255, 255, 0.16)',
      backdropColor: 'rgba(0, 0, 0, 0)',
      normalBarBg: 'rgba(66, 165, 245, 0.55)',
      normalBarBorder: 'rgba(100, 181, 246, 0.95)',
      highlightBarBg: 'rgba(255, 167, 38, 0.85)',
      highlightBarBorder: 'rgba(255, 204, 128, 1)',
      surfaceBorderColor: 'rgba(30, 32, 38, 0.92)',
      histogramBarBg: 'rgba(66, 165, 245, 0.5)',
      histogramBarBorder: 'rgba(100, 181, 246, 0.9)',
      cumulativeLineColor: 'rgba(255, 167, 38, 0.95)',
      cumulativePointBg: 'rgba(24, 26, 32, 0.95)',
      contactColors: CONTACT_COLORS_DARK,
      stackedColors: STACKED_COLORS_DARK,
      shipGroupColors: SHIP_GROUP_COLORS,
    };
  }
  return {
    textColor: 'rgba(55, 55, 55, 0.92)',
    mutedTextColor: 'rgba(90, 90, 90, 0.78)',
    gridColor: 'rgba(0, 0, 0, 0.1)',
    angleLineColor: 'rgba(0, 0, 0, 0.12)',
    backdropColor: 'rgba(255, 255, 255, 0)',
    normalBarBg: 'rgba(25, 118, 210, 0.6)',
    normalBarBorder: 'rgba(25, 118, 210, 0.95)',
    highlightBarBg: 'rgba(245, 124, 0, 0.85)',
    highlightBarBorder: 'rgba(230, 81, 0, 1)',
    surfaceBorderColor: 'rgba(255, 255, 255, 0.92)',
    histogramBarBg: 'rgba(25, 118, 210, 0.45)',
    histogramBarBorder: 'rgba(25, 118, 210, 0.85)',
    cumulativeLineColor: 'rgba(230, 81, 0, 0.92)',
    cumulativePointBg: 'rgba(255, 255, 255, 0.95)',
    contactColors: CONTACT_COLORS_LIGHT,
    stackedColors: STACKED_COLORS_LIGHT,
    shipGroupColors: SHIP_GROUP_COLORS,
  };
}
