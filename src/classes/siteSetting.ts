import { v4 as uuidv4 } from 'uuid';
import ShipFilter from './fleet/shipFilter';

export type SiteTheme = 'light' | 'ice' | 'pink' | 'green' | 'dark' | 'deep-sea' | '';

export type ThemeColor = 'neutral' | 'blue' | 'red' | 'green' | 'yellow';
export type ThemeMode = 'light' | 'dark';
export type DensityMode = 'comfortable' | 'compact';
export type ShipBannerStyle = 'remodel' | 'banner';
export type AirCalcLayout = 'modern' | 'legacy';

const VALID_THEME_COLORS = new Set<ThemeColor>(['neutral', 'blue', 'red', 'green', 'yellow']);
const VALID_THEME_MODES = new Set<ThemeMode>(['light', 'dark']);
const VALID_DENSITY_MODES = new Set<DensityMode>(['comfortable', 'compact']);
const VALID_SHIP_BANNER_STYLES = new Set<ShipBannerStyle>(['remodel', 'banner']);
const VALID_AIR_CALC_LAYOUTS = new Set<AirCalcLayout>(['modern', 'legacy']);

export function isThemeColor(value: unknown): value is ThemeColor {
  return typeof value === 'string' && VALID_THEME_COLORS.has(value as ThemeColor);
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && VALID_THEME_MODES.has(value as ThemeMode);
}

export function isDensityMode(value: unknown): value is DensityMode {
  return typeof value === 'string' && VALID_DENSITY_MODES.has(value as DensityMode);
}

export function isShipBannerStyle(value: unknown): value is ShipBannerStyle {
  return typeof value === 'string' && VALID_SHIP_BANNER_STYLES.has(value as ShipBannerStyle);
}

export function isAirCalcLayout(value: unknown): value is AirCalcLayout {
  return typeof value === 'string' && VALID_AIR_CALC_LAYOUTS.has(value as AirCalcLayout);
}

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

/** 新 10 テーマの (color, mode) から旧 SiteTheme への互換値を生成する */
export function toLegacyTheme(color: ThemeColor, mode: ThemeMode): SiteTheme {
  if (color === 'neutral') {
    return mode === 'light' ? 'light' : 'dark';
  }
  if (color === 'blue') {
    return mode === 'light' ? 'ice' : 'deep-sea';
  }
  if (color === 'red' && mode === 'light') {
    return 'pink';
  }
  if (color === 'green' && mode === 'light') {
    return 'green';
  }
  return mode === 'dark' ? 'dark' : 'light';
}

/** 装備UI設定 */
export interface itemUISetting {
  border: boolean;
  bold: boolean;
  radius: boolean;
}

/** 装備一覧で保存したステータス条件（例: 半径 8以上） */
export type ItemStatusFilterPreset = {
  id: string;
  key: string;
  value: number;
};

export const ITEM_STATUS_FILTER_PRESET_LIMIT = 12;

/** 好きな艦娘（推し艦・秘書艦）の保存済み ID を正規化する（0 = 未設定） */
export function restoreFavoriteShipId(value: unknown): number {
  const num = Math.floor(Number(value));
  if (!Number.isFinite(num) || num <= 0 || num > 100000) return 0;
  return num;
}

/** 統計カードに載せる自慢装備。最大3件 */
export const CARD_PROUD_ITEM_LIMIT = 3;

export interface CardProudItemPick {
  id: number;
  remodel: number;
}

/** 札管理：カスタム札名・メモの最大文字数 */
export const AREA_TAG_NAME_MAX_LENGTH = 40;
export const AREA_TAG_MEMO_MAX_LENGTH = 200;

export interface AreaTagMemo {
  area: number;
  name: string;
  memo: string;
}

/** 保存済みの札カスタム名・メモを正規化する */
export function restoreAreaTagMemos(value: unknown): AreaTagMemo[] {
  if (!Array.isArray(value)) return [];
  const seenAreas = new Set<number>();
  const result: AreaTagMemo[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const row = value[i] as { area?: unknown; name?: unknown; memo?: unknown } | null | undefined;
    if (!row || typeof row !== 'object') continue;
    const areaNum = Number(row.area);
    if (!Number.isInteger(areaNum) || areaNum < 1 || areaNum > 99) continue;
    if (seenAreas.has(areaNum)) continue;
    const name = typeof row.name === 'string'
      ? row.name.trim().slice(0, AREA_TAG_NAME_MAX_LENGTH)
      : '';
    const memo = typeof row.memo === 'string'
      ? row.memo.trim().slice(0, AREA_TAG_MEMO_MAX_LENGTH)
      : '';
    if (!name && !memo) continue;
    seenAreas.add(areaNum);
    result.push({ area: areaNum, name, memo });
  }
  result.sort((a, b) => a.area - b.area);
  return result;
}

/**
 * 未読バッジの対象 id。
 * 次に別機能を見てほしいときは、この文字列を新しい値に変える。
 * 保存済みの seenFeatureNoticeId と違う利用者にだけ赤点が出る。
 */
export const FEATURE_NOTICE_ID = 'fleet-statics-renewal';

/** 制空計算シミュレーション回数のデフォルト値 */
export const DEFAULT_SIMULATION_COUNT = 10000;

/** 装備一覧のステータスフィルタで選べるキー。未知のキーはどの装備とも一致せず一覧が空になる */
const ITEM_STATUS_FILTER_KEYS = new Set([
  'actualFire',
  'dayBattleFirePower',
  'actualTorpedo',
  'nightBattleFirePower',
  'actualBomber',
  'antiAir',
  'actualAntiAir',
  'actualDefenseAntiAir',
  'actualArmor',
  'actualAsw',
  'actualAvoid',
  'actualScout',
  'actualAccuracy',
  'antiBomber',
  'antiAirWeight',
  'antiAirBonus',
  'radius',
  'cost',
  'tp',
  'tp2',
  'avoidId',
  'actualRange',
]);

export function isItemStatusFilterKey(key: string): boolean {
  return ITEM_STATUS_FILTER_KEYS.has(key);
}

/** 保存済みの自慢装備を、装備IDと改修値だけに整える */
export function restoreCardProudItems(value: unknown): CardProudItemPick[] {
  if (!Array.isArray(value)) return [];
  const picks: CardProudItemPick[] = [];
  for (let i = 0; i < value.length && picks.length < CARD_PROUD_ITEM_LIMIT; i += 1) {
    const row = value[i] as { id?: unknown; remodel?: unknown };
    const id = row ? Math.floor(Number(row.id)) : 0;
    const remodel = row ? Math.floor(Number(row.remodel)) : 0;
    if (!Number.isFinite(id) || id <= 0 || id > 1500) continue;
    if (!Number.isFinite(remodel) || remodel < 0 || remodel > 10) continue;
    if (picks.some((v) => v.id === id)) continue;
    picks.push({ id, remodel });
  }
  return picks;
}

function restoreItemStatusFilters(value: unknown): ItemStatusFilterPreset[] {
  if (!Array.isArray(value)) return [];
  const presets: ItemStatusFilterPreset[] = [];
  for (let i = 0; i < value.length && presets.length < ITEM_STATUS_FILTER_PRESET_LIMIT; i += 1) {
    const row = value[i] as { id?: unknown; key?: unknown; value?: unknown };
    const key = row && typeof row.key === 'string' ? row.key : '';
    const num = row ? Math.floor(Number(row.value)) : 0;
    if (!isItemStatusFilterKey(key) || !Number.isFinite(num) || num <= 0 || num > 30) continue;
    if (presets.some((v) => v.key === key && v.value === num)) continue;
    presets.push({
      id: row.id ? String(row.id) : `preset-${i}-${key}-${num}`,
      key,
      value: num,
    });
  }
  return presets;
}

export default class SiteSetting {
  public id: string;

  /** タブを閉じる際に確認ダイアログを出す */
  public confirmCloseTab: boolean;

  /** サイトテーマ */
  public themeDetail: SiteTheme;

  /** v3 テーマ配色（5 系統） */
  public themeColor: ThemeColor;

  /** v3 テーマ明暗モード（2 種） */
  public themeMode: ThemeMode;

  /** v3 UI 表示密度 */
  public densityMode: DensityMode;

  /** v3 艦娘バナー表示スタイル */
  public shipBannerStyle: ShipBannerStyle;

  /** v3 メインシミュレータレイアウト */
  public airCalcLayout: AirCalcLayout;

  /** サイドバー固定表示 */
  public fixedDrawer: boolean;

  /** 初期熟練度リスト */
  public planeInitialLevels: { id: number, level: number }[];

  /** 装備一覧 表示形式 複数列かどうか */
  public isMultiLineForItemList: boolean;

  /** 艦娘一覧 表示形式 複数列かどうか */
  public isMultiLineForShipList: boolean;

  /** 装備一覧 所持装備のみ表示かどうか */
  public isStockOnlyForItemList: boolean;

  /** 装備一覧 在籍艦娘のみ表示かどうか */
  public isStockOnlyForShipList: boolean;

  /** 在籍艦娘一覧 表示モード */
  public viewTableMode: boolean;

  /** 基地最小化 */
  public isMinimizedAirbase: boolean;

  /** 自艦隊最小化 */
  public isMinimizedFleet: boolean;

  /** 敵艦隊最小化 */
  public isMinimizedEnemy: boolean;

  /** 計算結果最小化 */
  public isMinimizedResult: boolean;

  /** 補足情報最小化 */
  public isMinimizedDescription: boolean;

  /** コンテンツ順序 id準拠 */
  public contentOrder: string[];

  /** シミュ回数 */
  public simulationCount: number;

  /** v6 移行時に 10,000 回以下だった設定を 10,000 回へ 1 回限り補正済みか */
  public simulationCountMigratedTo10k: boolean;

  /** 司令部レベル */
  public admiralLevel: number;

  /** アップロード名 */
  public userName: string;

  /** 装備所持数 総所持数カウント */
  public visibleItemStockAllCount: boolean;

  /** 艦隊画面 最大列数を2にするかどうか */
  public isShipView2Line: boolean;

  /** 艦隊画面 12隻表示にするかどうか */
  public isShow12Ships: boolean;

  /** 装備所持数 総所持数カウント */
  public visibleAirCalcMenuButton: boolean;

  /** 装備表示UI */
  public itemUI: itemUISetting;

  /** 装備詳細ポップアップoff */
  public disabledItemTooltip: boolean;

  /** 装備詳細ポップアップoff */
  public disabledShipTooltip: boolean;

  /** デッキビルダーからの取込時、全て取り込む */
  public importAllDeck: boolean;

  /** デッキビルダーからの取込時、艦隊名も取り込む */
  public importFleetName: boolean;

  /** 言語 */
  public locale: 'ja' | 'en' | 'cn';

  /** 艦娘 装備名を翻訳しないフラグ */
  public nameIsNotTranslate: boolean;

  /** フィルタ保存値 */
  public savedItemListFilter: { parent: 'ship' | 'airbase', key: string, value: number }[];

  /** 装備一覧 ステータス条件のプリセット */
  public savedItemStatusFilters: ItemStatusFilterPreset[];

  /** 艦娘一覧 検索条件保存値 */
  public savedShipListFilter: ShipFilter;

  /** 艦娘一覧 検索条件保存値 */
  public savedShipListSortKey: string;

  /** 艦隊分析コード ロック済み(艦娘)を含むかどうかの記憶 */
  public isIncludeUnLockShip: boolean;

  /** 艦隊分析コード ロック済み(艦娘)を含むかどうかの記憶 */
  public isIncludeUnLockItem: boolean;

  /** ブラックリスト装備 */
  public blacklistItemIds: number[];

  /** 特効表示キー */
  public displayBonusKey: string;

  /** 装備マウスホバー時詳細情報カウント */
  public popUpCount: number;

  /** 編成データのオートセーブ */
  public enabledAutoSave: boolean;

  /** 対潜値計算機の目標対潜値 */
  public requiredAswTargets: number[];

  /** 全滅率インジケーター表示 */
  public showDeathRateIndicator: boolean;

  /** 全滅率インジケーター図形表示 */
  public isGraphicModeDeathRateIndicator: boolean;

  /** 海域マップ画面HP表示 */
  public showHPandArmor: boolean;

  /** お気に入り艦娘id一覧 */
  public bookmarkedShipIds: number[];

  /** 好きな艦娘（推し艦・秘書艦）id（0 = 未設定、bookmarkedShipIds とは独立） */
  public favoriteShipId: number;

  /** 好きな艦娘を画面背景に透かし表示するか */
  public showFavoriteShipBackground: boolean;

  /** 画像保存形式 */
  public imageType: 'png' | 'jpg';

  /** ネタバレ防止ON */
  public isAvoidSpoiler: boolean;

  /** 装備選択時に比較画面を出すかどうか */
  public showItemCompareDialog: boolean;

  /** 艦娘を1隻配置したときに自動搭載ダイアログを開く */
  public autoEquipOnPlace: boolean;

  /** 艦娘取り込下限レベル */
  public importShipMinLevel: number;

  /** ユーザー識別id */
  public userId: string;

  /** データ利用を許可 */
  public allowDataUse: boolean;

  /** 最後にバックアップを作成した日時 */
  public lastBackupCreatedAt: number;

  /** 最後にバックアップ通知を表示した日時 */
  public lastBackupPromptAt: number;

  /** このブラウザで最初にサイトを開いた日時。0 は機能追加前からの利用者 */
  public firstVisitedAt: number;

  /** 最後に既読にした機能通知 id。空文字は未読 */
  public seenFeatureNoticeId: string;

  /** 最後に統計データ(艦隊・装備データ)を送信した日時 */
  public lastStaticsSubmittedAt: number;

  /** 統計カードに出す自慢装備。装備IDと改修値 */
  public cardProudItems: CardProudItemPick[];

  /** 札管理：各札のカスタム名・メモ */
  public areaTagMemos: AreaTagMemo[];

  constructor(setting?: SiteSetting) {
    if (setting) {
      this.id = setting.id || 'setting';
      this.confirmCloseTab = !!setting.confirmCloseTab;
      this.fixedDrawer = !!setting.fixedDrawer;
      this.isMultiLineForItemList = !!setting.isMultiLineForItemList;
      this.isMultiLineForShipList = !!setting.isMultiLineForShipList;
      this.isStockOnlyForItemList = !!setting.isStockOnlyForItemList;
      this.isStockOnlyForShipList = !!setting.isStockOnlyForShipList;
      this.viewTableMode = !!setting.viewTableMode;
      this.isMinimizedAirbase = !!setting.isMinimizedAirbase;
      this.isMinimizedFleet = !!setting.isMinimizedFleet;
      this.isMinimizedEnemy = !!setting.isMinimizedEnemy;
      this.isMinimizedResult = !!setting.isMinimizedResult;
      this.isMinimizedDescription = !!setting.isMinimizedDescription;
      this.simulationCount = setting.simulationCount ? setting.simulationCount : DEFAULT_SIMULATION_COUNT;
      this.simulationCountMigratedTo10k = Boolean(setting.simulationCountMigratedTo10k);
      this.admiralLevel = setting.admiralLevel ? setting.admiralLevel : 120;
      this.userName = setting.userName ? setting.userName : '';
      this.themeDetail = setting.themeDetail ? setting.themeDetail : 'dark';
      const mappedTheme = mapLegacyTheme(this.themeDetail);
      this.themeColor = isThemeColor(setting.themeColor) ? setting.themeColor : mappedTheme.color;
      this.themeMode = isThemeMode(setting.themeMode) ? setting.themeMode : mappedTheme.mode;
      this.densityMode = isDensityMode(setting.densityMode) ? setting.densityMode : 'compact';
      this.shipBannerStyle = isShipBannerStyle(setting.shipBannerStyle) ? setting.shipBannerStyle : 'remodel';
      this.airCalcLayout = isAirCalcLayout(setting.airCalcLayout) ? setting.airCalcLayout : 'modern';
      this.visibleItemStockAllCount = !!setting.visibleItemStockAllCount;
      this.isShipView2Line = !!setting.isShipView2Line;
      this.isShow12Ships = setting.isShow12Ships ?? true;
      this.visibleAirCalcMenuButton = !!setting.visibleAirCalcMenuButton;
      this.itemUI = setting.itemUI ? setting.itemUI : { border: false, bold: true, radius: true };
      this.disabledItemTooltip = !!setting.disabledItemTooltip;
      this.disabledShipTooltip = !!setting.disabledShipTooltip;
      this.importAllDeck = !!setting.importAllDeck;
      this.importFleetName = setting.importFleetName ?? true;
      // 言語設定 (古いデータ/不正値は ja にフォールバック)
      this.locale = setting.locale === 'ja' || setting.locale === 'en' || setting.locale === 'cn' ? setting.locale : 'ja';
      this.nameIsNotTranslate = !!setting.nameIsNotTranslate;
      this.savedItemListFilter = setting.savedItemListFilter ? setting.savedItemListFilter : [{ parent: 'ship', key: 'actualFire', value: 0 }, { parent: 'airbase', key: 'radius', value: 0 }];
      this.savedItemStatusFilters = restoreItemStatusFilters(setting.savedItemStatusFilters);
      this.savedShipListFilter = ShipFilter.restore(setting.savedShipListFilter);
      this.savedShipListSortKey = setting.savedShipListSortKey ?? '';
      // this.displayBonusKey = setting.displayBonusKey ? setting.displayBonusKey : 'Saury';
      this.displayBonusKey = '';
      this.blacklistItemIds = setting.blacklistItemIds ? setting.blacklistItemIds : [337];
      this.isIncludeUnLockShip = !!setting.isIncludeUnLockShip;
      this.isIncludeUnLockItem = !!setting.isIncludeUnLockItem;
      this.popUpCount = setting.popUpCount ?? 400;
      this.enabledAutoSave = !!setting.enabledAutoSave;
      this.requiredAswTargets = setting.requiredAswTargets ? setting.requiredAswTargets : [];
      this.showDeathRateIndicator = setting.showDeathRateIndicator ?? true;
      this.isGraphicModeDeathRateIndicator = !!setting.isGraphicModeDeathRateIndicator;
      this.showHPandArmor = !!setting.showHPandArmor;
      this.bookmarkedShipIds = setting.bookmarkedShipIds ? setting.bookmarkedShipIds : [];
      this.favoriteShipId = restoreFavoriteShipId(setting.favoriteShipId);
      this.showFavoriteShipBackground = setting.showFavoriteShipBackground ?? true;
      this.imageType = setting.imageType ?? 'png';
      this.isAvoidSpoiler = setting.isAvoidSpoiler ?? true;
      this.showItemCompareDialog = setting.showItemCompareDialog ?? true;
      this.autoEquipOnPlace = !!setting.autoEquipOnPlace;
      this.importShipMinLevel = setting.importShipMinLevel ?? 1;
      this.lastBackupCreatedAt = setting.lastBackupCreatedAt ?? 0;
      this.lastBackupPromptAt = setting.lastBackupPromptAt ?? 0;
      this.firstVisitedAt = setting.firstVisitedAt ?? 0;
      this.seenFeatureNoticeId = setting.seenFeatureNoticeId ?? '';
      this.lastStaticsSubmittedAt = setting.lastStaticsSubmittedAt ?? 0;
      this.cardProudItems = restoreCardProudItems(setting.cardProudItems);
      this.areaTagMemos = restoreAreaTagMemos(setting.areaTagMemos);

      if (!setting.planeInitialLevels || !setting.planeInitialLevels.length) {
        this.planeInitialLevels = [
          { id: 6, level: 100 },
          { id: 7, level: 0 },
          { id: 8, level: 0 },
          { id: 9, level: 100 },
          { id: 57, level: 0 },
          { id: 56, level: 100 },
          { id: 10, level: 100 },
          { id: 11, level: 0 },
          { id: 45, level: 100 },
          { id: 41, level: 100 },
          { id: 47, level: 0 },
          { id: 53, level: 0 },
          { id: 48, level: 100 },
          { id: 49, level: 100 },
          { id: 25, level: 0 },
          { id: 26, level: 0 },
        ];
      } else {
        this.planeInitialLevels = setting.planeInitialLevels;

        // 熟練度追加分
        if (!this.planeInitialLevels.find((v) => v.id === 25)) {
          this.planeInitialLevels.push({ id: 25, level: 0 });
        }
        if (!this.planeInitialLevels.find((v) => v.id === 26)) {
          this.planeInitialLevels.push({ id: 26, level: 0 });
        }
        if (!this.planeInitialLevels.find((v) => v.id === 56)) {
          this.planeInitialLevels.push({ id: 56, level: 100 });
        }
      }
      this.contentOrder = setting.contentOrder ? setting.contentOrder : [];
      this.userId = setting.userId ? setting.userId : uuidv4();
      this.allowDataUse = setting.allowDataUse ?? true;
    } else {
      this.id = 'setting';
      this.confirmCloseTab = true;
      this.fixedDrawer = false;
      this.isMultiLineForItemList = false;
      this.isMultiLineForShipList = true;
      this.isStockOnlyForItemList = false;
      this.isStockOnlyForShipList = false;
      this.viewTableMode = true;
      this.isMinimizedAirbase = false;
      this.isMinimizedFleet = false;
      this.isMinimizedEnemy = false;
      this.isMinimizedResult = false;
      this.isMinimizedDescription = false;
      this.simulationCount = DEFAULT_SIMULATION_COUNT;
      this.simulationCountMigratedTo10k = true;
      this.admiralLevel = 120;
      this.userName = '';
      this.themeDetail = 'dark';
      this.themeColor = 'neutral';
      this.themeMode = 'dark';
      this.densityMode = 'compact';
      this.shipBannerStyle = 'remodel';
      this.airCalcLayout = 'modern';
      this.visibleItemStockAllCount = false;
      this.isShipView2Line = false;
      this.isShow12Ships = true;
      this.visibleAirCalcMenuButton = false;
      this.itemUI = { border: false, bold: true, radius: true };
      this.disabledItemTooltip = false;
      this.disabledShipTooltip = false;
      this.importAllDeck = false;
      this.importFleetName = true;
      this.locale = 'ja';
      this.nameIsNotTranslate = false;
      this.savedItemListFilter = [{ parent: 'ship', key: 'actualFire', value: 0 }, { parent: 'airbase', key: 'radius', value: 0 }];
      this.savedItemStatusFilters = [];
      this.savedShipListFilter = new ShipFilter();
      this.savedShipListSortKey = '';

      this.planeInitialLevels = [
        { id: 6, level: 100 },
        { id: 7, level: 0 },
        { id: 8, level: 0 },
        { id: 9, level: 100 },
        { id: 57, level: 0 },
        { id: 56, level: 100 },
        { id: 10, level: 100 },
        { id: 11, level: 0 },
        { id: 45, level: 100 },
        { id: 41, level: 100 },
        { id: 47, level: 0 },
        { id: 53, level: 0 },
        { id: 48, level: 100 },
        { id: 49, level: 100 },
        { id: 25, level: 0 },
        { id: 26, level: 0 },
      ];
      this.contentOrder = [];
      this.displayBonusKey = 'Saury';
      // this.displayBonusKey = '';
      this.blacklistItemIds = [337];
      this.isIncludeUnLockShip = true;
      this.isIncludeUnLockItem = false;
      this.popUpCount = 400;
      this.enabledAutoSave = false;
      this.requiredAswTargets = [];
      this.showDeathRateIndicator = true;
      this.isGraphicModeDeathRateIndicator = false;
      this.showHPandArmor = false;
      this.bookmarkedShipIds = [];
      this.favoriteShipId = 0;
      this.showFavoriteShipBackground = true;
      this.imageType = 'png';
      this.isAvoidSpoiler = true;
      this.showItemCompareDialog = true;
      this.autoEquipOnPlace = false;
      this.importShipMinLevel = 1;
      this.userId = uuidv4();
      this.allowDataUse = true;
      this.lastBackupCreatedAt = 0;
      this.lastBackupPromptAt = 0;
      this.firstVisitedAt = Date.now();
      this.seenFeatureNoticeId = FEATURE_NOTICE_ID;
      this.lastStaticsSubmittedAt = 0;
      this.cardProudItems = [];
      this.areaTagMemos = [];
    }
  }
}
