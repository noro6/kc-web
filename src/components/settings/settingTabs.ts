export type SettingTabId = 'appearance' | 'behavior' | 'calculation' | 'data';

export interface SettingTabMeta {
  id: SettingTabId;
  labelKey: string;
  descKey: string;
}

export const SETTING_TABS: readonly SettingTabMeta[] = [
  {
    id: 'appearance',
    labelKey: 'Setting.設定タブ_外観',
    descKey: 'Setting.設定タブ_外観説明',
  },
  {
    id: 'behavior',
    labelKey: 'Setting.設定タブ_操作',
    descKey: 'Setting.設定タブ_操作説明',
  },
  {
    id: 'calculation',
    labelKey: 'Setting.設定タブ_計算',
    descKey: 'Setting.設定タブ_計算説明',
  },
  {
    id: 'data',
    labelKey: 'Setting.設定タブ_データ',
    descKey: 'Setting.設定タブ_データ説明',
  },
] as const;

const SETTING_TAB_ID_SET = new Set<string>(SETTING_TABS.map((tab) => tab.id));

export function isSettingTabId(value: unknown): value is SettingTabId {
  return typeof value === 'string' && SETTING_TAB_ID_SET.has(value);
}
