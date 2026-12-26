import type { ThemeMode } from '@/classes/siteSetting';

export interface FileColorEntry {
  key: string;
  label: string;
  dark: string;
  light: string;
}

/**
 * 旧 Const.FILE_COLORS（全 18 色）を維持しつつ、色相の隙間を補う 6 色を加えた 24 色パレット
 * （ダーク / ライト両モードで視認性高く描画）
 */
export const FILE_COLOR_PALETTE: FileColorEntry[] = [
  // 赤〜桃〜紫
  { key: 'red lighten-1', label: 'レッド', dark: '#EF5350', light: '#E53935' },
  { key: 'rose', label: 'ローズ', dark: '#FB7185', light: '#E11D48' },
  { key: 'pink lighten-2', label: 'ピンク', dark: '#F06292', light: '#D81B60' },
  { key: 'fuchsia', label: 'マゼンタ', dark: '#E879F9', light: '#C026D3' },
  { key: 'purple lighten-2', label: 'パープル', dark: '#BA68C8', light: '#8E24AA' },
  { key: 'deep-purple lighten-1', label: 'ディープパープル', dark: '#7E57C2', light: '#5E35B1' },
  // 藍〜青〜水
  { key: 'indigo lighten-2', label: 'インディゴ', dark: '#7986CB', light: '#3949AB' },
  { key: 'blue', label: 'ブルー', dark: '#42A5F5', light: '#1E88E5' },
  { key: 'sky', label: 'スカイ', dark: '#38BDF8', light: '#0284C7' },
  { key: 'blue lighten-3', label: 'ライトブルー', dark: '#90CAF9', light: '#29B6F6' },
  { key: 'cyan', label: 'シアン', dark: '#26C6DA', light: '#00ACC1' },
  { key: 'teal lighten-1', label: 'ティール', dark: '#26A69A', light: '#00897B' },
  // 緑〜黄〜橙
  { key: 'emerald', label: 'エメラルド', dark: '#34D399', light: '#059669' },
  { key: 'green', label: 'グリーン', dark: '#4ADE80', light: '#16A34A' },
  { key: 'light-green', label: 'ライトグリーン', dark: '#9CCC65', light: '#689F38' },
  { key: 'lime', label: 'ライム', dark: '#DCE775', light: '#9E9D24' },
  { key: 'yellow lighten-1', label: 'イエロー', dark: '#FFEE58', light: '#D4A017' },
  { key: 'amber', label: 'アンバー', dark: '#FFCA28', light: '#E69B00' },
  { key: 'orange', label: 'オレンジ', dark: '#FFA726', light: '#EF6C00' },
  { key: 'deep-orange', label: 'ディープオレンジ', dark: '#FF7043', light: '#E64A19' },
  // 茶〜無彩色
  { key: 'brown lighten-1', label: 'ブラウン', dark: '#A1887F', light: '#6D4C41' },
  { key: 'blue-grey', label: 'ブルーグレー', dark: '#90A4AE', light: '#546E7A' },
  { key: 'grey', label: 'グレー', dark: '#BDBDBD', light: '#757575' },
  { key: 'white', label: 'ホワイト', dark: '#F1F5F9', light: '#334155' },
];

const FILE_COLOR_MAP = new Map<string, FileColorEntry>(
  FILE_COLOR_PALETTE.map((entry) => [entry.key, entry]),
);

/**
 * 保存された色名を現在のテーマモードに合った HEX カラーへ変換する
 */
export function resolveFileColor(
  colorName: string | undefined,
  mode: ThemeMode,
  fallbackKind: 'folder' | 'deck' = 'deck',
): string {
  const entry = (colorName ? FILE_COLOR_MAP.get(colorName) : undefined)
    ?? FILE_COLOR_MAP.get(fallbackKind === 'folder' ? 'yellow lighten-1' : 'blue lighten-3')!;
  return mode === 'light' ? entry.light : entry.dark;
}
