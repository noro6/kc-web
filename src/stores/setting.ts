import { ref } from 'vue';
import { defineStore } from 'pinia';
import SiteSetting, {
  DEFAULT_SIMULATION_COUNT,
  isDensityMode,
  isThemeColor,
  isThemeMode,
  restoreFavoriteShipId,
  toLegacyTheme,
  type AirCalcLayout,
  type DensityMode,
  type ShipBannerStyle,
  type SiteTheme,
  type ThemeColor,
  type ThemeMode,
} from '@/classes/siteSetting';
import TabSync from '@/classes/tabSync';
import { applyAppLocale, type SupportedLocale } from '@/i18n';
import { getKcWebDatabase, toPlainRecord, type SettingDbLike } from '@/lib/database';

const STORAGE_COLOR_KEY = 'kc-web-v3-theme-color';
const STORAGE_MODE_KEY = 'kc-web-v3-theme-mode';
const STORAGE_DENSITY_KEY = 'kc-web-v3-density';

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function readCachedAppearance(): { color: ThemeColor; mode: ThemeMode; density: DensityMode } {
  let color: ThemeColor = 'neutral';
  let mode: ThemeMode = 'dark';
  let density: DensityMode = 'compact';

  if (typeof localStorage === 'undefined') {
    return { color, mode, density };
  }

  try {
    const savedColor = localStorage.getItem(STORAGE_COLOR_KEY);
    if (isThemeColor(savedColor)) color = savedColor;

    const savedMode = localStorage.getItem(STORAGE_MODE_KEY);
    if (isThemeMode(savedMode)) mode = savedMode;

    const savedDensity = localStorage.getItem(STORAGE_DENSITY_KEY);
    if (isDensityMode(savedDensity)) density = savedDensity;
  } catch {
    // ignore storage errors
  }

  return { color, mode, density };
}

function applySettingEffects(next: SiteSetting): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.themeColor = next.themeColor;
    root.dataset.themeMode = next.themeMode;
    root.dataset.density = next.densityMode;
    root.dataset.itemUiBorder = next.itemUI.border ? 'true' : 'false';
    root.dataset.itemUiBold = next.itemUI.bold ? 'true' : 'false';
    root.dataset.itemUiRadius = next.itemUI.radius ? 'true' : 'false';
  }

  applyAppLocale(next.locale);

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_COLOR_KEY, next.themeColor);
      localStorage.setItem(STORAGE_MODE_KEY, next.themeMode);
      localStorage.setItem(STORAGE_DENSITY_KEY, next.densityMode);
    } catch {
      // ignore storage errors
    }
  }
}

function normalizeSetting(raw: SiteSetting): SiteSetting {
  const normalized = new SiteSetting(raw);
  normalized.id = 'setting';
  normalized.simulationCount = clampNumber(
    normalized.simulationCount,
    100,
    100000,
    DEFAULT_SIMULATION_COUNT,
  );
  normalized.popUpCount = clampNumber(normalized.popUpCount, 10, 10000, 400);
  normalized.admiralLevel = clampNumber(normalized.admiralLevel, 1, 120, 120);
  normalized.themeDetail = toLegacyTheme(normalized.themeColor, normalized.themeMode);
  return normalized;
}

export const useSettingStore = defineStore('setting', () => {
  const cached = readCachedAppearance();
  const initial = new SiteSetting();
  initial.themeColor = cached.color;
  initial.themeMode = cached.mode;
  initial.densityMode = cached.density;

  const setting = ref<SiteSetting>(initial);
  const settingLoadCompleted = ref(false);
  const disabledDatabase = ref(false);

  // 起動直後の FOUC 防止のためキャッシュ値を DOM へ即時反映
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.themeColor = initial.themeColor;
    root.dataset.themeMode = initial.themeMode;
    root.dataset.density = initial.densityMode;
    root.dataset.itemUiBorder = initial.itemUI.border ? 'true' : 'false';
    root.dataset.itemUiBold = initial.itemUI.bold ? 'true' : 'false';
    root.dataset.itemUiRadius = initial.itemUI.radius ? 'true' : 'false';
  }

  function setDisabledDatabase(value: boolean): void {
    disabledDatabase.value = value;
  }

  async function loadSetting(db?: SettingDbLike): Promise<void> {
    settingLoadCompleted.value = false;
    try {
      const targetDb = db ?? getKcWebDatabase();
      const loaded = await targetDb.setting.get('setting');
      if (loaded) {
        const restored = normalizeSetting(loaded);
        if (!loaded.simulationCountMigratedTo10k) {
          if (restored.simulationCount <= DEFAULT_SIMULATION_COUNT) {
            restored.simulationCount = DEFAULT_SIMULATION_COUNT;
          }
          restored.simulationCountMigratedTo10k = true;
          await targetDb.setting.put(toPlainRecord(restored));
        }
        setting.value = restored;
        applySettingEffects(restored);
      } else {
        const created = new SiteSetting();
        created.id = 'setting';
        await targetDb.setting.put(toPlainRecord(created));
        setting.value = created;
        applySettingEffects(created);
      }
    } catch (error) {
      console.error(error);
      disabledDatabase.value = true;
      const fallback = new SiteSetting();
      setting.value = fallback;
      applySettingEffects(fallback);
    } finally {
      settingLoadCompleted.value = true;
    }
  }

  async function updateSetting(
    next: SiteSetting,
    db?: SettingDbLike,
    notifyTabSync = true,
  ): Promise<void> {
    const normalized = normalizeSetting(next);
    normalized.simulationCountMigratedTo10k = true;
    setting.value = normalized;
    applySettingEffects(normalized);

    if (!disabledDatabase.value) {
      try {
        const targetDb = db ?? getKcWebDatabase();
        await targetDb.setting.put(toPlainRecord(normalized));
        if (notifyTabSync) {
          TabSync.notify('setting');
        }
      } catch (error) {
        console.error(error);
        disabledDatabase.value = true;
      }
    }
  }

  async function patchSetting(
    patch: Partial<SiteSetting>,
    db?: SettingDbLike,
    notifyTabSync = true,
  ): Promise<void> {
    const merged = { ...toPlainRecord(setting.value), ...patch } as SiteSetting;
    await updateSetting(merged, db, notifyTabSync);
  }

  async function setTheme(color: ThemeColor, mode: ThemeMode, db?: SettingDbLike): Promise<void> {
    await patchSetting(
      {
        themeColor: color,
        themeMode: mode,
        themeDetail: toLegacyTheme(color, mode),
      },
      db,
    );
  }

  async function setThemeColor(color: ThemeColor, db?: SettingDbLike): Promise<void> {
    await setTheme(color, setting.value.themeMode, db);
  }

  async function setThemeMode(mode: ThemeMode, db?: SettingDbLike): Promise<void> {
    await setTheme(setting.value.themeColor, mode, db);
  }

  async function toggleThemeMode(db?: SettingDbLike): Promise<void> {
    const nextMode: ThemeMode = setting.value.themeMode === 'dark' ? 'light' : 'dark';
    await setThemeMode(nextMode, db);
  }

  async function applyLegacyTheme(theme: SiteTheme, db?: SettingDbLike): Promise<void> {
    const mapped = new SiteSetting({ themeDetail: theme } as SiteSetting);
    await setTheme(mapped.themeColor, mapped.themeMode, db);
  }

  async function setDensity(density: DensityMode, db?: SettingDbLike): Promise<void> {
    await patchSetting({ densityMode: density }, db);
  }

  async function toggleDensity(db?: SettingDbLike): Promise<void> {
    const next: DensityMode = setting.value.densityMode === 'compact' ? 'comfortable' : 'compact';
    await setDensity(next, db);
  }

  async function setLocale(locale: SupportedLocale, db?: SettingDbLike): Promise<void> {
    await patchSetting({ locale }, db);
  }

  async function setShipBannerStyle(style: ShipBannerStyle, db?: SettingDbLike): Promise<void> {
    await patchSetting({ shipBannerStyle: style }, db);
  }

  async function setAirCalcLayout(layout: AirCalcLayout, db?: SettingDbLike): Promise<void> {
    await patchSetting({ airCalcLayout: layout }, db);
  }

  async function setFavoriteShipId(shipId: number, db?: SettingDbLike): Promise<void> {
    await patchSetting({ favoriteShipId: restoreFavoriteShipId(shipId) }, db);
  }

  async function setShowFavoriteShipBackground(show: boolean, db?: SettingDbLike): Promise<void> {
    await patchSetting({ showFavoriteShipBackground: Boolean(show) }, db);
  }

  async function reloadFromTabSync(db?: SettingDbLike): Promise<void> {
    if (disabledDatabase.value) return;
    try {
      const targetDb = db ?? getKcWebDatabase();
      const loaded = await targetDb.setting.get('setting');
      if (loaded) {
        const restored = normalizeSetting(loaded);
        setting.value = restored;
        applySettingEffects(restored);
      }
    } catch (error) {
      console.error(error);
    }
  }

  return {
    setting,
    settingLoadCompleted,
    disabledDatabase,
    setDisabledDatabase,
    loadSetting,
    updateSetting,
    patchSetting,
    setTheme,
    setThemeColor,
    setThemeMode,
    toggleThemeMode,
    applyLegacyTheme,
    setDensity,
    toggleDensity,
    setLocale,
    setShipBannerStyle,
    setAirCalcLayout,
    setFavoriteShipId,
    setShowFavoriteShipBackground,
    reloadFromTabSync,
  };
});
