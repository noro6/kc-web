import sum from 'lodash/sum';
import Const, { SHIP_TYPE } from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipFilter from '@/classes/fleet/shipFilter';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import ShipValidation from '@/classes/fleet/shipValidation';
import type ItemMaster from '@/classes/item/itemMaster';
import type { ViewShip } from './fleetMutations';

export type { ViewShip };

export interface ShipPickerTypeDef {
  text: string;
  types: number[];
}

export interface ShipPickerGroup {
  typeName: string;
  ships: ViewShip[];
  needOrOver: boolean;
}

export type ShipPickerVirtualRow =
  | { kind: 'header'; title: string; needOrOver: boolean; key: string }
  | { kind: 'single'; item: ViewShip; key: string }
  | { kind: 'grid'; items: ViewShip[]; key: string };

export type ShipFilterRangeKey =
  | 'levelRange'
  | 'luckRange'
  | 'aswRange'
  | 'HPRange'
  | 'fireRange'
  | 'torpedoRange'
  | 'nightRange';

export type ShipFilterTabId = 'basic' | 'attr' | 'status';

export const SHIP_FILTER_RANGE_BOUNDS: Record<ShipFilterRangeKey, readonly [number, number]> = {
  levelRange: [1, Const.MAX_LEVEL],
  luckRange: [1, 200],
  aswRange: [0, 150],
  HPRange: [1, 120],
  fireRange: [1, 200],
  torpedoRange: [0, 150],
  nightRange: [1, 300],
};

export interface ActiveShipFilterChip {
  id: string;
  tab: ShipFilterTabId;
  /** i18n キー（ラベル本体） */
  labelKey: string;
  labelParams?: Record<string, string | number>;
  /** 補助テキスト（例: 'OK', 'NG', '80〜185', '4n-1, 4n-2'） */
  suffix?: string;
  /** トークン文字列群（翻訳して結合する補助ラベル: 改造状態・射程・速力・実装期など） */
  valueKeys?: string[];
  /** 色調 */
  tone?: 'default' | 'success' | 'danger' | 'area';
  /** お札タグ画像番号（selectedArea > 0 のとき） */
  areaNumber?: number;
  /** 選択中艦種により現在適用対象外の条件か */
  inactiveByType?: boolean;
  clear: (draft: ShipFilter, ctx: { setPhase1: (v: boolean) => void; setPhase2: (v: boolean) => void }) => void;
}

export const SHIP_PICKER_SORT_KEYS = [
  { text: 'Lv', value: 'level' },
  { text: '運', value: 'luck' },
  { text: '火力', value: 'fire' },
  { text: '雷装', value: 'torpedo' },
  { text: '夜戦火力', value: 'nightBattleFirePower' },
  { text: '対空', value: 'antiAir' },
  { text: '対潜', value: 'asw' },
  { text: '索敵', value: 'scout' },
  { text: '装甲', value: 'armor' },
  { text: '回避', value: 'avoid' },
  { text: '燃料', value: 'fuel' },
  { text: '弾薬', value: 'ammo' },
  { text: '燃料+弾薬', value: 'resource' },
  { text: '射程', value: 'range' },
  { text: '運改修', value: 'luckRemodel' },
  { text: '搭載数', value: 'slotSize' },
  { text: '読み', value: 'yomi' },
] as const;

export const SHIP_PICKER_RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

const PHASE2_EXCLUSIONS = new Set([550, 551, 552, 553, 555, 556, 557, 558, 560, 561, 565, 566, 567, 568, 605, 606, 678, 679, 680, 681, 685]);
const PHASE1_EXCLUSIONS = new Set([299, 378, 379, 381, 382, 501, 502, 506, 507, 514, 520, 522, 527, 528, 533, 534, 536, 538]);
const PHASE2_INCLUSIONS = new Set([551, 552, 553, 555, 556, 557, 558, 560, 561, 565, 566, 567, 568, 605, 606, 678, 679, 680, 681, 685]);
const AUTO_OASW_IDS = new Set([141, 478, 624, 394, 893, 681, 906, 920]);

const RANGE_CHIP_META: { key: ShipFilterRangeKey; labelKey: string }[] = [
  { key: 'levelRange', labelKey: 'Common.Lv' },
  { key: 'luckRange', labelKey: 'Common.運' },
  { key: 'aswRange', labelKey: 'Common.対潜' },
  { key: 'HPRange', labelKey: 'Common.耐久' },
  { key: 'fireRange', labelKey: 'Common.火力' },
  { key: 'torpedoRange', labelKey: 'Common.雷装' },
  { key: 'nightRange', labelKey: 'Common.夜戦火力' },
];

const EQUIP_TRI_CHIP_META: {
  id: string;
  okKey: keyof ShipFilter;
  ngKey: keyof ShipFilter;
  labelKey: string;
  visKey?: keyof VisibleShipEquipFilters;
}[] = [
  { id: 'landingCraft', okKey: 'landingCraftOK', ngKey: 'landingCraftNG', labelKey: 'UI.大発系' },
  { id: 'tank', okKey: 'tankOK', ngKey: 'tankNG', labelKey: 'UI.内火艇' },
  { id: 'spBomber', okKey: 'spBomberOK', ngKey: 'spBomberNG', labelKey: 'UI.水爆', visKey: 'spBomber' },
  { id: 'fighter', okKey: 'fighterOK', ngKey: 'fighterNG', labelKey: 'UI.水戦', visKey: 'fighter' },
  { id: 'aswPlane', okKey: 'aswPlaneOK', ngKey: 'aswPlaneNG', labelKey: 'UI.回転翼機' },
  { id: 'commander', okKey: 'commanderOK', ngKey: 'commanderNG', labelKey: 'UI.司令部', visKey: 'commander' },
  { id: 'armor', okKey: 'armorOK', ngKey: 'armorNG', labelKey: 'UI.バルジ', visKey: 'armor' },
];

const EX_EQUIP_CHIP_META: { key: keyof ShipFilter; labelKey: string }[] = [
  { key: 'canEquip13RadarOnly', labelKey: 'Fleet.13号電探系' },
  { key: 'canEquip22RadarOnly', labelKey: 'Fleet.22号電探系' },
  { key: 'canEquipMastRadarOnly', labelKey: 'Fleet.電探マスト' },
  { key: 'canEquipRadarOnly', labelKey: 'Fleet.その他電探' },
  { key: 'canEquipExSmallGunOnly', labelKey: 'EType.小口径主砲' },
  { key: 'canEquipExSubGunOnly', labelKey: 'EType.副砲' },
  { key: 'canEquipExCommanderOnly', labelKey: 'EType.司令部施設' },
  { key: 'canEquipExDepthChargeOnly', labelKey: 'EType.爆雷' },
  { key: 'canEquipExArmorOnly', labelKey: 'EType.追加装甲' },
  { key: 'canEquipExTankOnly', labelKey: 'EType.特型内火艇' },
];

export function cloneShipFilter(src: ShipFilter): ShipFilter {
  const copy = new ShipFilter();
  copy.enabled = src.enabled;
  copy.includeInitial = src.includeInitial;
  copy.includeIntermediate = src.includeIntermediate;
  copy.includeFinal = src.includeFinal;
  copy.landingCraftOK = src.landingCraftOK;
  copy.landingCraftNG = src.landingCraftNG;
  copy.tankOK = src.tankOK;
  copy.tankNG = src.tankNG;
  copy.fighterOK = src.fighterOK;
  copy.fighterNG = src.fighterNG;
  copy.spBomberOK = src.spBomberOK;
  copy.spBomberNG = src.spBomberNG;
  copy.aswPlaneOK = src.aswPlaneOK;
  copy.aswPlaneNG = src.aswPlaneNG;
  copy.midgetSubmarineOK = src.midgetSubmarineOK;
  copy.largeSearchlightOK = src.largeSearchlightOK;
  copy.escortCarrierOnly = src.escortCarrierOnly;
  copy.commanderOK = src.commanderOK;
  copy.commanderNG = src.commanderNG;
  copy.armorOK = src.armorOK;
  copy.armorNG = src.armorNG;
  copy.canEquipExSubGunOnly = src.canEquipExSubGunOnly;
  copy.canEquipExSmallGunOnly = src.canEquipExSmallGunOnly;
  copy.canEquip13RadarOnly = src.canEquip13RadarOnly;
  copy.canEquip22RadarOnly = src.canEquip22RadarOnly;
  copy.canEquipRadarOnly = src.canEquipRadarOnly;
  copy.canEquipMastRadarOnly = src.canEquipMastRadarOnly;
  copy.canEquipExCommanderOnly = src.canEquipExCommanderOnly;
  copy.canEquipExTankOnly = src.canEquipExTankOnly;
  copy.canEquipExArmorOnly = src.canEquipExArmorOnly;
  copy.canEquipExDepthChargeOnly = src.canEquipExDepthChargeOnly;
  copy.includeFast = src.includeFast;
  copy.includeSlow = src.includeSlow;
  copy.includeRange1 = src.includeRange1;
  copy.includeRange2 = src.includeRange2;
  copy.includeRange3 = src.includeRange3;
  copy.includeRange4 = src.includeRange4;
  copy.hasAreaOnly = src.hasAreaOnly;
  copy.hasNotAreaOnly = src.hasNotAreaOnly;
  copy.selectedArea = src.selectedArea;
  copy.isReleaseExSlotOnly = src.isReleaseExSlotOnly;
  copy.isNotReleaseExSlotOnly = src.isNotReleaseExSlotOnly;
  copy.isSlotExpandedOnly = src.isSlotExpandedOnly;
  copy.isNotSlotExpandedOnly = src.isNotSlotExpandedOnly;
  copy.onlyAutoOASW = src.onlyAutoOASW;
  copy.onlyBookmarked = src.onlyBookmarked;
  copy.onlyMarriage = src.onlyMarriage;
  copy.slotCount2 = src.slotCount2;
  copy.slotCount3 = src.slotCount3;
  copy.slotCount4 = src.slotCount4;
  copy.slotCount5 = src.slotCount5;
  copy.HPIs4n1 = src.HPIs4n1;
  copy.HPIs4n2 = src.HPIs4n2;
  copy.HPIs4n3 = src.HPIs4n3;
  copy.HPIs4n = src.HPIs4n;
  copy.levelRange = [src.levelRange[0], src.levelRange[1]];
  copy.luckRange = [src.luckRange[0], src.luckRange[1]];
  copy.aswRange = [src.aswRange[0], src.aswRange[1]];
  copy.HPRange = [src.HPRange[0], src.HPRange[1]];
  copy.fireRange = [src.fireRange[0], src.fireRange[1]];
  copy.torpedoRange = [src.torpedoRange[0], src.torpedoRange[1]];
  copy.nightRange = [src.nightRange[0], src.nightRange[1]];
  copy.nationalities = src.nationalities.map((n) => ({
    text: n.text,
    value: n.value,
    filter: n.filter.slice(),
    isChecked: n.isChecked,
  }));
  return copy;
}

export function clampShipFilterRange(
  key: ShipFilterRangeKey,
  low: number,
  high: number,
): [number, number] {
  const [minBound, maxBound] = SHIP_FILTER_RANGE_BOUNDS[key];
  const rawLow = Number.isFinite(low) ? Math.floor(low) : minBound;
  const rawHigh = Number.isFinite(high) ? Math.floor(high) : maxBound;
  const clampedLow = Math.max(minBound, Math.min(maxBound, rawLow));
  const clampedHigh = Math.max(minBound, Math.min(maxBound, rawHigh));
  return [Math.min(clampedLow, clampedHigh), Math.max(clampedLow, clampedHigh)];
}

export function setShipFilterSlotCount(draft: ShipFilter, minSlots: 0 | 2 | 3 | 4 | 5): void {
  draft.slotCount2 = minSlots === 2;
  draft.slotCount3 = minSlots === 3;
  draft.slotCount4 = minSlots === 4;
  draft.slotCount5 = minSlots === 5;
}

export function getShipFilterSlotCount(filter: ShipFilter): 0 | 2 | 3 | 4 | 5 {
  if (filter.slotCount5) return 5;
  if (filter.slotCount4) return 4;
  if (filter.slotCount3) return 3;
  if (filter.slotCount2) return 2;
  return 0;
}

export function getActiveShipFilterChips(params: {
  shipFilter: ShipFilter;
  phase1: boolean;
  phase2: boolean;
  isStockOnly: boolean;
  visibleFilters: VisibleShipEquipFilters;
}): ActiveShipFilterChip[] {
  const { shipFilter, phase1, phase2, isStockOnly, visibleFilters } = params;
  const chips: ActiveShipFilterChip[] = [];

  // basic: お札（在庫モード時のみ）
  if (isStockOnly) {
    if (shipFilter.hasAreaOnly) {
      if (shipFilter.selectedArea > 0) {
        chips.push({
          id: 'area',
          tab: 'basic',
          labelKey: 'UI.お札指定',
          labelParams: { area: shipFilter.selectedArea },
          tone: 'area',
          areaNumber: shipFilter.selectedArea,
          clear: (draft) => {
            draft.hasAreaOnly = false;
            draft.hasNotAreaOnly = false;
            draft.selectedArea = 0;
          },
        });
      } else {
        chips.push({
          id: 'area',
          tab: 'basic',
          labelKey: 'UI.お札あり',
          tone: 'area',
          clear: (draft) => {
            draft.hasAreaOnly = false;
            draft.hasNotAreaOnly = false;
            draft.selectedArea = 0;
          },
        });
      }
    } else if (shipFilter.hasNotAreaOnly) {
      chips.push({
        id: 'area',
        tab: 'basic',
        labelKey: 'UI.お札なし',
        tone: 'area',
        clear: (draft) => {
          draft.hasAreaOnly = false;
          draft.hasNotAreaOnly = false;
          draft.selectedArea = 0;
        },
      });
    }
  }

  // basic: 改造状態
  if (!shipFilter.includeInitial || !shipFilter.includeIntermediate || !shipFilter.includeFinal) {
    const valueKeys: string[] = [];
    if (shipFilter.includeInitial) valueKeys.push('Fleet.未改造');
    if (shipFilter.includeIntermediate) valueKeys.push('Fleet.中間改造');
    if (shipFilter.includeFinal) valueKeys.push('Fleet.最終改造');
    chips.push({
      id: 'remodel',
      tab: 'basic',
      labelKey: 'Fleet.改造状態',
      valueKeys: valueKeys.length > 0 ? valueKeys : ['UI.全解除警告'],
      tone: valueKeys.length > 0 ? 'default' : 'danger',
      clear: (draft) => {
        draft.includeInitial = true;
        draft.includeIntermediate = true;
        draft.includeFinal = true;
      },
    });
  }

  // basic: 装備搭載可否
  if (shipFilter.midgetSubmarineOK) {
    chips.push({
      id: 'midgetSubmarine',
      tab: 'basic',
      labelKey: 'Fleet.甲標的',
      suffix: 'OK',
      tone: 'success',
      inactiveByType: !visibleFilters.midgetSubmarine,
      clear: (draft) => { draft.midgetSubmarineOK = false; },
    });
  }
  if (shipFilter.largeSearchlightOK) {
    chips.push({
      id: 'largeSearchlight',
      tab: 'basic',
      labelKey: 'Fleet.大型探照灯',
      suffix: 'OK',
      tone: 'success',
      clear: (draft) => { draft.largeSearchlightOK = false; },
    });
  }

  for (let i = 0; i < EQUIP_TRI_CHIP_META.length; i += 1) {
    const meta = EQUIP_TRI_CHIP_META[i];
    const isOk = Boolean(shipFilter[meta.okKey]);
    const isNg = Boolean(shipFilter[meta.ngKey]);
    if (!isOk && !isNg) continue;
    chips.push({
      id: meta.id,
      tab: 'basic',
      labelKey: meta.labelKey,
      suffix: isOk ? 'OK' : 'NG',
      tone: isOk ? 'success' : 'danger',
      inactiveByType: meta.visKey ? !visibleFilters[meta.visKey] : false,
      clear: (draft) => {
        const rec = draft as unknown as Record<string, boolean>;
        rec[meta.okKey as string] = false;
        rec[meta.ngKey as string] = false;
      },
    });
  }

  // basic: 補強増設
  if (isStockOnly) {
    if (shipFilter.isReleaseExSlotOnly || shipFilter.isNotReleaseExSlotOnly) {
      const isOk = shipFilter.isReleaseExSlotOnly;
      chips.push({
        id: 'exSlot',
        tab: 'basic',
        labelKey: 'Fleet.開放',
        suffix: isOk ? 'OK' : 'NG',
        tone: isOk ? 'success' : 'danger',
        clear: (draft) => {
          draft.isReleaseExSlotOnly = false;
          draft.isNotReleaseExSlotOnly = false;
        },
      });
    }
    if (shipFilter.isSlotExpandedOnly || shipFilter.isNotSlotExpandedOnly) {
      const isOk = shipFilter.isSlotExpandedOnly;
      chips.push({
        id: 'slotExpanded',
        tab: 'basic',
        labelKey: 'Fleet.格納庫増設',
        suffix: isOk ? 'OK' : 'NG',
        tone: isOk ? 'success' : 'danger',
        clear: (draft) => {
          draft.isSlotExpandedOnly = false;
          draft.isNotSlotExpandedOnly = false;
        },
      });
    }
  }

  for (let i = 0; i < EX_EQUIP_CHIP_META.length; i += 1) {
    const meta = EX_EQUIP_CHIP_META[i];
    if (!shipFilter[meta.key]) continue;
    chips.push({
      id: String(meta.key),
      tab: 'basic',
      labelKey: meta.labelKey,
      clear: (draft) => {
        (draft as unknown as Record<string, boolean>)[meta.key as string] = false;
      },
    });
  }

  // basic: 装備スロット数
  const slotMin = getShipFilterSlotCount(shipFilter);
  if (slotMin > 0) {
    chips.push({
      id: 'slotCount',
      tab: 'basic',
      labelKey: 'Fleet.装備スロット数',
      suffix: `${slotMin}+`,
      clear: (draft) => { setShipFilterSlotCount(draft, 0); },
    });
  }

  // basic: その他
  if (shipFilter.escortCarrierOnly) {
    chips.push({
      id: 'escortCarrier',
      tab: 'basic',
      labelKey: 'Fleet.護衛空母',
      inactiveByType: !visibleFilters.escortCarrier,
      clear: (draft) => { draft.escortCarrierOnly = false; },
    });
  }
  if (shipFilter.onlyAutoOASW) {
    chips.push({
      id: 'autoOASW',
      tab: 'basic',
      labelKey: 'Fleet.自動先制対潜',
      clear: (draft) => { draft.onlyAutoOASW = false; },
    });
  }
  if (shipFilter.onlyBookmarked) {
    chips.push({
      id: 'bookmarked',
      tab: 'basic',
      labelKey: 'Fleet.お気に入り',
      clear: (draft) => { draft.onlyBookmarked = false; },
    });
  }
  if (isStockOnly && shipFilter.onlyMarriage) {
    chips.push({
      id: 'marriage',
      tab: 'basic',
      labelKey: 'Fleet.ケッコン艦',
      clear: (draft) => { draft.onlyMarriage = false; },
    });
  }

  // attr: 速力
  if (!shipFilter.includeFast || !shipFilter.includeSlow) {
    const valueKeys: string[] = [];
    if (shipFilter.includeFast) valueKeys.push('Fleet.高速');
    if (shipFilter.includeSlow) valueKeys.push('Fleet.低速');
    chips.push({
      id: 'speed',
      tab: 'attr',
      labelKey: 'Common.速力',
      valueKeys: valueKeys.length > 0 ? valueKeys : ['UI.全解除警告'],
      tone: valueKeys.length > 0 ? 'default' : 'danger',
      clear: (draft) => {
        draft.includeFast = true;
        draft.includeSlow = true;
      },
    });
  }

  // attr: 射程
  if (
    !shipFilter.includeRange1
    || !shipFilter.includeRange2
    || !shipFilter.includeRange3
    || !shipFilter.includeRange4
  ) {
    const valueKeys: string[] = [];
    if (shipFilter.includeRange1) valueKeys.push('Common.短');
    if (shipFilter.includeRange2) valueKeys.push('Common.中');
    if (shipFilter.includeRange3) valueKeys.push('Common.長');
    if (shipFilter.includeRange4) valueKeys.push('Common.超長');
    chips.push({
      id: 'range',
      tab: 'attr',
      labelKey: 'Common.射程',
      valueKeys: valueKeys.length > 0 ? valueKeys : ['UI.全解除警告'],
      tone: valueKeys.length > 0 ? 'default' : 'danger',
      clear: (draft) => {
        draft.includeRange1 = true;
        draft.includeRange2 = true;
        draft.includeRange3 = true;
        draft.includeRange4 = true;
      },
    });
  }

  // attr: 耐久 4n
  if (!shipFilter.HPIs4n1 || !shipFilter.HPIs4n2 || !shipFilter.HPIs4n3 || !shipFilter.HPIs4n) {
    const labels: string[] = [];
    if (shipFilter.HPIs4n1) labels.push('4n-1');
    if (shipFilter.HPIs4n2) labels.push('4n-2');
    if (shipFilter.HPIs4n3) labels.push('4n-3');
    if (shipFilter.HPIs4n) labels.push('4n');
    chips.push({
      id: 'hp4n',
      tab: 'attr',
      labelKey: 'Common.耐久',
      suffix: labels.length > 0 ? labels.join(', ') : undefined,
      valueKeys: labels.length > 0 ? undefined : ['UI.全解除警告'],
      tone: labels.length > 0 ? 'default' : 'danger',
      clear: (draft) => {
        draft.HPIs4n1 = true;
        draft.HPIs4n2 = true;
        draft.HPIs4n3 = true;
        draft.HPIs4n = true;
      },
    });
  }

  // attr: 国籍
  const totalNat = shipFilter.nationalities.length;
  const checkedNat = shipFilter.nationalities.reduce((acc, n) => acc + (n.isChecked ? 1 : 0), 0);
  if (checkedNat < totalNat) {
    chips.push({
      id: 'nationality',
      tab: 'attr',
      labelKey: 'Database.国籍',
      suffix: `${checkedNat}/${totalNat}`,
      tone: checkedNat > 0 ? 'default' : 'danger',
      clear: (draft) => {
        draft.nationalities.forEach((n) => { n.isChecked = true; });
      },
    });
  }

  // attr: 実装期
  if (!phase1 || !phase2) {
    const valueKeys: string[] = [];
    if (phase1) valueKeys.push('Fleet.第1期');
    if (phase2) valueKeys.push('Fleet.第2期');
    chips.push({
      id: 'phase',
      tab: 'attr',
      labelKey: 'Fleet.実装',
      valueKeys: valueKeys.length > 0 ? valueKeys : ['UI.全解除警告'],
      tone: valueKeys.length > 0 ? 'default' : 'danger',
      clear: (_draft, ctx) => {
        ctx.setPhase1(true);
        ctx.setPhase2(true);
      },
    });
  }

  // status: 7 種レンジ
  for (let i = 0; i < RANGE_CHIP_META.length; i += 1) {
    const meta = RANGE_CHIP_META[i];
    if (meta.key === 'levelRange' && !isStockOnly) continue;
    const [defMin, defMax] = SHIP_FILTER_RANGE_BOUNDS[meta.key];
    const [curMin, curMax] = shipFilter[meta.key];
    if (curMin === defMin && curMax === defMax) continue;

    let suffix: string;
    if (curMin !== defMin && curMax === defMax) {
      suffix = `${curMin}〜`;
    } else if (curMin === defMin && curMax !== defMax) {
      suffix = `〜${curMax}`;
    } else {
      suffix = `${curMin}〜${curMax}`;
    }
    chips.push({
      id: meta.key,
      tab: 'status',
      labelKey: meta.labelKey,
      suffix,
      clear: (draft) => {
        draft[meta.key] = [defMin, defMax];
      },
    });
  }

  return chips;
}

export function countActiveShipFiltersByTab(
  chips: ActiveShipFilterChip[],
): Record<ShipFilterTabId, number> {
  const counts: Record<ShipFilterTabId, number> = { basic: 0, attr: 0, status: 0 };
  for (let i = 0; i < chips.length; i += 1) {
    if (!chips[i].inactiveByType) {
      counts[chips[i].tab] += 1;
    }
  }
  return counts;
}

export function getEnabledShipTypes(allMasters: ShipMaster[]): ShipPickerTypeDef[] {
  const existTypes = new Set(allMasters.map((s) => s.type));
  return Const.SHIP_TYPES_ALT
    .filter((data) => data.types.some((t) => existTypes.has(t)))
    .map((data) => ({ text: data.text, types: data.types.slice() }));
}

export interface VisibleShipEquipFilters {
  midgetSubmarine: boolean;
  spBomber: boolean;
  fighter: boolean;
  armor: boolean;
  commander: boolean;
  escortCarrier: boolean;
}

export function getVisibleShipEquipFilters(
  typeIndex: number,
  types: ShipPickerTypeDef[],
): VisibleShipEquipFilters {
  if (typeIndex === -1) {
    return {
      midgetSubmarine: true,
      spBomber: true,
      fighter: true,
      armor: true,
      commander: true,
      escortCarrier: true,
    };
  }
  const selected = types[typeIndex]?.types ?? [];
  return {
    midgetSubmarine: selected.some((t) => t === SHIP_TYPE.CL || t === SHIP_TYPE.CAV || t === SHIP_TYPE.AV),
    spBomber: selected.some((t) => t === SHIP_TYPE.CL || t === SHIP_TYPE.CA || t === SHIP_TYPE.FBB || t === SHIP_TYPE.BB || t === SHIP_TYPE.BBB),
    fighter: selected.some((t) => t === SHIP_TYPE.CL || t === SHIP_TYPE.CA || t === SHIP_TYPE.FBB || t === SHIP_TYPE.BB || t === SHIP_TYPE.BBB),
    armor: selected.some((t) => t === SHIP_TYPE.DD || t === SHIP_TYPE.CL || t === SHIP_TYPE.AO_2),
    commander: selected.some((t) => t === SHIP_TYPE.DD || t === SHIP_TYPE.AO_2),
    escortCarrier: selected.some((t) => t === SHIP_TYPE.CVL || t === SHIP_TYPE.CV),
  };
}

export function isSameShipSlots(a: number[] | undefined, b: number[] | undefined): boolean {
  const left = a ?? [];
  const right = b ?? [];
  return left.length === right.length && left.every((slot, index) => slot === right[index]);
}

export function isApiIdSearchEnabled(isStockOnly: boolean, shipStock: ShipStock[]): boolean {
  return isStockOnly && shipStock.length > 0 && shipStock[shipStock.length - 1].uniqueId !== shipStock.length;
}

function resolveSortBucket(
  sortKey: string,
  sortValue: number,
  translateRange?: (label: string) => string,
): { typeName: string; needOrOver: boolean } | null {
  if (sortValue < 0) return null;

  if (sortKey === 'luckRemodel') {
    return { typeName: sortValue ? `+${sortValue}` : '0', needOrOver: false };
  }
  if (sortKey === 'level') {
    const maxLevel: number = Const.MAX_LEVEL;
    if (sortValue === maxLevel) {
      return { typeName: `${maxLevel}`, needOrOver: false };
    }
    if (sortValue === 99) {
      return { typeName: '99', needOrOver: false };
    }
    const bucket = Math.floor(sortValue / 10) * 10;
    return { typeName: `${Math.max(bucket, 1)}`, needOrOver: true };
  }
  if (sortKey === 'range') {
    const idx = Math.floor(sortValue);
    const raw = SHIP_PICKER_RANGE_TEXT[idx] ?? '';
    const label = raw && translateRange ? translateRange(raw) : raw;
    return { typeName: label, needOrOver: false };
  }
  const bucket = Math.floor(sortValue / 10) * 10;
  return { typeName: `${bucket}`, needOrOver: true };
}

export interface BuildShipPickerParams {
  allShips: ShipMaster[];
  allItems: ItemMaster[];
  types: ShipPickerTypeDef[];
  typeIndex: number;
  keyword: string;
  uniqueIdSearch: string;
  sortKey: string;
  shipFilter: ShipFilter;
  phase1: boolean;
  phase2: boolean;
  isStockOnly: boolean;
  shipStock: ShipStock[];
  usedShips: Ship[];
  bookmarks: number[];
  maxAreas: number;
  isBatchMode: boolean;
  batchList: ViewShip[];
  isCheckedOnly: boolean;
  translateShipName?: (ship: ShipMaster) => string;
  translateRange?: (label: string) => string;
}

export function buildShipPickerGroups(params: BuildShipPickerParams): ShipPickerGroup[] {
  const {
    allShips,
    allItems,
    types,
    typeIndex,
    keyword,
    uniqueIdSearch,
    sortKey,
    shipFilter,
    phase1,
    phase2,
    isStockOnly,
    shipStock,
    usedShips,
    bookmarks,
    maxAreas,
    isBatchMode,
    batchList,
    isCheckedOnly,
    translateShipName,
    translateRange,
  } = params;

  const useStock = isStockOnly && shipStock.length > 0;
  const word = keyword.trim().toUpperCase();
  const uniqueIdWord = uniqueIdSearch.trim() ? Number(uniqueIdSearch.trim()) : 0;
  const apiIdEnabled = isApiIdSearchEnabled(useStock, shipStock);
  const disabledDetailFilter = Boolean(word) || isCheckedOnly || Boolean(uniqueIdWord);
  const visible = getVisibleShipEquipFilters(typeIndex, types);

  const bmSet = new Set(bookmarks);
  const forbiddenNationalities = new Set<number>();
  let withoutJapan = false;
  for (let i = 0; i < shipFilter.nationalities.length; i += 1) {
    const nat = shipFilter.nationalities[i];
    if (!nat.isChecked) {
      if (nat.value === 0) withoutJapan = true;
      for (let j = 0; j < nat.filter.length; j += 1) {
        forbiddenNationalities.add(nat.filter[j]);
      }
    }
  }

  // 在庫モードでは最初に所持艦のマップを作り、未所持艦に対する全フィルタ計算を省く
  let stockById: Map<number, ShipStock[]> | null = null;
  let result: ShipMaster[];
  if (useStock) {
    stockById = new Map<number, ShipStock[]>();
    for (let i = 0; i < shipStock.length; i += 1) {
      const s = shipStock[i];
      const arr = stockById.get(s.id);
      if (arr) arr.push(s);
      else stockById.set(s.id, [s]);
    }
    result = allShips.filter((v) => stockById!.has(v.id));
  } else {
    result = allShips.slice();
  }

  if (word) {
    const kana = word.replace(/[\u3041-\u3096]/g, (match) => String.fromCharCode(match.charCodeAt(0) + 0x60));
    const numWord = Number(word);
    result = result.filter((v) => (
      v.id === numWord
      || v.albumId === numWord
      || v.name.toUpperCase().includes(word)
      || v.yomi.includes(word)
      || v.yomi.includes(kana)
      || (translateShipName ? translateShipName(v).toUpperCase().includes(word) : false)
    ));
  } else if (!disabledDetailFilter) {
    // 軽量なマスタ判定から先に適用する
    const selectedType = types[typeIndex];
    if (selectedType) {
      const allowed = new Set(selectedType.types);
      result = result.filter((v) => allowed.has(v.type));
    }

    if (!shipFilter.includeInitial || !shipFilter.includeIntermediate || !shipFilter.includeFinal) {
      result = result.filter((v) => {
        const isInitial = v.version === 0;
        const isIntermediate = v.version > 0 && !v.isFinal;
        const isFinal = v.version > 0 && v.isFinal;
        return (
          (shipFilter.includeInitial && isInitial)
          || (shipFilter.includeIntermediate && isIntermediate)
          || (shipFilter.includeFinal && isFinal)
        );
      });
    }

    if (!shipFilter.includeFast) result = result.filter((v) => v.speed !== 10);
    if (!shipFilter.includeSlow) result = result.filter((v) => v.speed !== 5);
    if (!shipFilter.includeRange1) result = result.filter((v) => v.range !== 1);
    if (!shipFilter.includeRange2) result = result.filter((v) => v.range !== 2);
    if (!shipFilter.includeRange3) result = result.filter((v) => v.range !== 3);
    if (!shipFilter.includeRange4) result = result.filter((v) => v.range !== 4);

    if (shipFilter.slotCount5) result = result.filter((v) => v.slotCount >= 5);
    else if (shipFilter.slotCount4) result = result.filter((v) => v.slotCount >= 4);
    else if (shipFilter.slotCount3) result = result.filter((v) => v.slotCount >= 3);
    else if (shipFilter.slotCount2) result = result.filter((v) => v.slotCount >= 2);

    if (shipFilter.escortCarrierOnly && visible.escortCarrier) {
      result = result.filter((v) => v.isCV && v.minAsw);
    }
    if (shipFilter.onlyAutoOASW) {
      result = result.filter((v) => (
        AUTO_OASW_IDS.has(v.id)
        || (v.type2 === 91 && v.id !== 941 && v.id !== 942)
        || v.type === 140
      ));
    }
    if (shipFilter.onlyBookmarked) {
      result = result.filter((v) => bmSet.has(v.id));
    }

    if (!phase1) {
      result = result.filter((v) => (v.id > 550 || PHASE1_EXCLUSIONS.has(v.id)) && !PHASE2_EXCLUSIONS.has(v.id));
    }
    if (!phase2) {
      result = result.filter((v) => (v.id <= 550 || PHASE2_INCLUSIONS.has(v.id)) && !PHASE1_EXCLUSIONS.has(v.id));
    }

    if (forbiddenNationalities.size > 0 || withoutJapan) {
      const jpnSet = withoutJapan ? new Set(Const.JPN) : null;
      result = result.filter((v) => (
        !forbiddenNationalities.has(v.type2)
        && !(jpnSet && jpnSet.has(v.type2))
      ));
    }

    const [minFire, maxFire] = shipFilter.fireRange;
    const [minTorpedo, maxTorpedo] = shipFilter.torpedoRange;
    const [minNight, maxNight] = shipFilter.nightRange;
    if (minFire > 1 || maxFire < 200 || minTorpedo > 0 || maxTorpedo < 150 || minNight > 1 || maxNight < 300) {
      result = result.filter((v) => {
        const night = v.fire + v.torpedo;
        return minFire <= v.fire && v.fire <= maxFire
          && minTorpedo <= v.torpedo && v.torpedo <= maxTorpedo
          && minNight <= night && night <= maxNight;
      });
    }

    // 装備搭載可否チェック（重い ShipValidation は絞り込まれた残余候補に対してのみ実行）
    let itemById: Map<number, ItemMaster> | null = null;
    const filterByItem = (ships: ShipMaster[], itemIds: number[], isNg = false, isEx = false): ShipMaster[] => {
      if (!ships.length) return ships;
      if (!itemById) {
        itemById = new Map<number, ItemMaster>();
        for (let i = 0; i < allItems.length; i += 1) {
          itemById.set(allItems[i].id, allItems[i]);
        }
      }
      const items: ItemMaster[] = [];
      for (let i = 0; i < itemIds.length; i += 1) {
        const found = itemById.get(itemIds[i]);
        if (found) items.push(found);
      }
      if (!items.length) return ships;
      const slot = isEx ? Const.EXPAND_SLOT_INDEX : -1;
      if (isNg) {
        return ships.filter((v) => v.slotCount && items.every((item) => !ShipValidation.isValidItem(v, item, slot, 10)));
      }
      return ships.filter((v) => v.slotCount && items.some((item) => ShipValidation.isValidItem(v, item, slot, 10)));
    };

    if (shipFilter.landingCraftOK) result = filterByItem(result, [68]);
    else if (shipFilter.landingCraftNG) result = filterByItem(result, [68], true);

    if (shipFilter.tankOK) result = filterByItem(result, [167]);
    else if (shipFilter.tankNG) result = filterByItem(result, [167], true);

    if (shipFilter.aswPlaneOK) result = filterByItem(result, [326, 491, 549]);
    else if (shipFilter.aswPlaneNG) result = filterByItem(result, [326, 491, 549], true);

    if (visible.commander) {
      if (shipFilter.commanderOK) result = filterByItem(result, [107]);
      else if (shipFilter.commanderNG) result = filterByItem(result, [107], true);
    }
    if (visible.armor) {
      if (shipFilter.armorOK) result = filterByItem(result, [72, 73]);
      else if (shipFilter.armorNG) result = filterByItem(result, [72, 73], true);
    }
    if (visible.spBomber) {
      if (shipFilter.spBomberOK) result = filterByItem(result, [194, 367]);
      else if (shipFilter.spBomberNG) result = filterByItem(result, [194, 367], true);
    }
    if (visible.fighter) {
      if (shipFilter.fighterOK) result = filterByItem(result, [19, 165]);
      else if (shipFilter.fighterNG) result = filterByItem(result, [19, 165], true);
    }
    if (shipFilter.midgetSubmarineOK && visible.midgetSubmarine) result = filterByItem(result, [41]);
    if (shipFilter.largeSearchlightOK) result = filterByItem(result, [140]);

    if (shipFilter.canEquip13RadarOnly) result = filterByItem(result, [27, 106], false, true);
    if (shipFilter.canEquip22RadarOnly) result = filterByItem(result, [28, 517], false, true);
    if (shipFilter.canEquipMastRadarOnly) result = filterByItem(result, [506], false, true);
    if (shipFilter.canEquipRadarOnly) result = filterByItem(result, [30, 124, 142, 410, 460, 527, 528], false, true);
    if (shipFilter.canEquipExSmallGunOnly) result = filterByItem(result, [379], false, true);
    if (shipFilter.canEquipExSubGunOnly) result = filterByItem(result, [220, 275, 524], false, true);
    if (shipFilter.canEquipExCommanderOnly) result = filterByItem(result, [107, 272, 413], false, true);
    if (shipFilter.canEquipExTankOnly) result = filterByItem(result, [167, 525, 526], false, true);
    if (shipFilter.canEquipExArmorOnly) result = filterByItem(result, [72, 73, 268], false, true);
    if (shipFilter.canEquipExDepthChargeOnly) result = filterByItem(result, [226, 227, 346, 569], false, true);
  }

  const [minLevel, maxLevel] = shipFilter.levelRange;
  const [minLuck, maxLuck] = shipFilter.luckRange;
  const [minAsw, maxAsw] = shipFilter.aswRange;
  const [minHP, maxHP] = shipFilter.HPRange;

  const batchIndexMap = new Map<number, number>();
  if (isBatchMode) {
    for (let i = 0; i < batchList.length; i += 1) {
      const key = useStock ? batchList[i].uniqueId : batchList[i].ship.id;
      if (!batchIndexMap.has(key)) batchIndexMap.set(key, i);
    }
  }

  const viewShips: ViewShip[] = [];

  if (useStock && stockById) {
    const usedByMasterId = new Map<number, Ship[]>();
    for (let i = 0; i < usedShips.length; i += 1) {
      const u = usedShips[i];
      const arr = usedByMasterId.get(u.data.id);
      if (arr) arr.push(u);
      else usedByMasterId.set(u.data.id, [u]);
    }

    for (let i = 0; i < result.length; i += 1) {
      const master = result[i];
      const stockData = stockById.get(master.id);
      if (!stockData?.length) continue;

      const grouped = new Map<string, ViewShip>();
      const usedCandidates = usedByMasterId.get(master.id);

      for (let j = 0; j < stockData.length; j += 1) {
        const shipData = stockData[j];
        const slots = Ship.getSlots(shipData.slots, master);
        const expandedSlotDiffs = Ship.getExpandedSlotDiffs(slots, master);
        const expandedSlotTotal = Ship.getExpandedSlotTotal(slots, master);
        const viewShip: ViewShip = {
          ship: master,
          count: 1,
          level: shipData.level,
          hp: shipData.improvement.hp + (shipData.level > 99 ? master.hp2 : master.hp),
          luck: shipData.improvement.luck + master.luck,
          asw: shipData.improvement.asw,
          slots,
          expandedSlotTotal,
          expandedSlotDiffs,
          area: shipData.area <= maxAreas ? Math.max(shipData.area, 0) : 0,
          expanded: shipData.releaseExpand,
          sortValue: 0,
          uniqueId: shipData.uniqueId,
          isBookmarked: bmSet.has(master.id),
          spEffectItemId: shipData.spEffectItems?.length ? shipData.spEffectItems[0].kind : 0,
          batchListIndex: isBatchMode ? (batchIndexMap.get(shipData.uniqueId) ?? -1) : -1,
        };

        if (uniqueIdWord && shipData.uniqueId !== uniqueIdWord && apiIdEnabled) continue;
        if (isCheckedOnly && viewShip.batchListIndex < 0) continue;

        if (!disabledDetailFilter) {
          if ((shipFilter.isReleaseExSlotOnly && !viewShip.expanded) || (shipFilter.isNotReleaseExSlotOnly && viewShip.expanded)) continue;
          if ((shipFilter.isSlotExpandedOnly && viewShip.expandedSlotTotal <= 0) || (shipFilter.isNotSlotExpandedOnly && viewShip.expandedSlotTotal > 0)) continue;
          if (viewShip.level < minLevel || viewShip.level > maxLevel) continue;
          if (viewShip.luck < minLuck || viewShip.luck > maxLuck) continue;
          if (viewShip.hp < minHP || viewShip.hp > maxHP) continue;
          if (
            (!shipFilter.HPIs4n && viewShip.hp % 4 === 0)
            || (!shipFilter.HPIs4n1 && viewShip.hp % 4 === 3)
            || (!shipFilter.HPIs4n2 && viewShip.hp % 4 === 2)
            || (!shipFilter.HPIs4n3 && viewShip.hp % 4 === 1)
          ) continue;
          if (shipFilter.onlyMarriage && viewShip.level < 100) continue;
          if (minAsw > 0 || maxAsw < 150) {
            if (!master.maxAsw && minAsw > 0) continue;
            const asw = Ship.getStatusFromLevel(viewShip.level, master.maxAsw, master.minAsw) + viewShip.asw;
            if (asw < minAsw || maxAsw < asw) continue;
          }
        }

        // お札フィルタは旧版互換でキーワード検索中も含めて有効にする
        if (shipFilter.hasAreaOnly) {
          if (!shipFilter.selectedArea && viewShip.area <= 0) continue;
          if (shipFilter.selectedArea && shipFilter.selectedArea !== viewShip.area) continue;
        } else if (shipFilter.hasNotAreaOnly && viewShip.area > 0) {
          continue;
        }

        if (usedCandidates && usedCandidates.length > 0) {
          const usedIndex = usedCandidates.findIndex((v) => (
            (v.level === viewShip.level
              && v.hp === viewShip.hp
              && v.luck === viewShip.luck
              && v.area === viewShip.area
              && v.improveAsw === viewShip.asw
              && isSameShipSlots(v.slots, viewShip.slots)
              && v.spEffectItemId === viewShip.spEffectItemId
              && v.releaseExpand === viewShip.expanded)
            || v.uniqueId === viewShip.uniqueId
          ));
          if (usedIndex >= 0) {
            viewShip.count = 0;
            usedCandidates.splice(usedIndex, 1);
          }
        }

        const groupKey = `${viewShip.level}|${viewShip.luck}|${viewShip.area}|${viewShip.hp}|${viewShip.asw}|${viewShip.expanded ? 1 : 0}|${viewShip.spEffectItemId}|${viewShip.slots.join(',')}`;
        const existing = grouped.get(groupKey);
        if (existing) {
          existing.count += viewShip.count;
        } else {
          grouped.set(groupKey, viewShip);
        }
      }

      grouped.forEach((vs) => {
        viewShips.push(vs);
      });
    }
  } else {
    for (let i = 0; i < result.length; i += 1) {
      const master = result[i];
      const batchListIndex = isBatchMode ? (batchIndexMap.get(master.id) ?? -1) : -1;
      if (isCheckedOnly && batchListIndex < 0) continue;

      if (!disabledDetailFilter) {
        if (master.luck < minLuck || master.luck > maxLuck) continue;
        if (master.hp < minHP || master.hp > maxHP) continue;
        if (
          (!shipFilter.HPIs4n && master.hp % 4 === 0)
          || (!shipFilter.HPIs4n1 && master.hp % 4 === 3)
          || (!shipFilter.HPIs4n2 && master.hp % 4 === 2)
          || (!shipFilter.HPIs4n3 && master.hp % 4 === 1)
        ) continue;
        if (minAsw > 0 || maxAsw < 150) {
          if (master.maxAsw < minAsw || maxAsw < master.maxAsw) continue;
        }
      }

      const slots = Ship.getSlots(undefined, master);
      viewShips.push({
        ship: master,
        count: 1,
        level: 99,
        hp: master.hp,
        luck: master.luck,
        area: -1,
        asw: 0,
        slots,
        expandedSlotTotal: 0,
        expandedSlotDiffs: slots.map(() => 0),
        expanded: false,
        sortValue: 0,
        uniqueId: 0,
        isBookmarked: bmSet.has(master.id),
        spEffectItemId: 0,
        batchListIndex,
      });
    }
  }

  const groups: ShipPickerGroup[] = [];
  if (!sortKey) {
    const byType2 = new Map<number, ViewShip[]>();
    for (let i = 0; i < viewShips.length; i += 1) {
      const vs = viewShips[i];
      const arr = byType2.get(vs.ship.type2);
      if (arr) arr.push(vs);
      else byType2.set(vs.ship.type2, [vs]);
    }
    const altTypes = Const.SHIP_TYPES_ALT_INFO;
    for (let i = 0; i < altTypes.length; i += 1) {
      const type = altTypes[i];
      const ships = byType2.get(type.id);
      if (ships && ships.length) {
        ships.sort((a, b) => a.ship.sort - b.ship.sort);
        groups.push({ typeName: type.name, ships, needOrOver: false });
      }
    }
    return groups;
  }

  if (sortKey === 'yomi') {
    viewShips.sort((a, b) => a.ship.yomi.localeCompare(b.ship.yomi));
    if (viewShips.length) {
      groups.push({ typeName: '', ships: viewShips, needOrOver: false });
    }
    return groups;
  }

  for (let i = 0; i < viewShips.length; i += 1) {
    const v = viewShips[i];
    if (sortKey === 'level') v.sortValue = v.level;
    else if (sortKey === 'luck') v.sortValue = v.luck;
    else if (sortKey === 'luckRemodel') v.sortValue = v.luck - v.ship.luck;
    else if (sortKey === 'slotSize') v.sortValue = sum(v.slots);
    else if (sortKey === 'scout') v.sortValue = Ship.getStatusFromLevel(v.level, v.ship.maxScout, v.ship.minScout);
    else if (sortKey === 'avoid') v.sortValue = Ship.getStatusFromLevel(v.level, v.ship.maxAvoid, v.ship.minAvoid);
    else if (sortKey === 'asw') v.sortValue = v.asw + Ship.getStatusFromLevel(v.level, v.ship.maxAsw, v.ship.minAsw);
    else if (sortKey === 'nightBattleFirePower') v.sortValue = v.ship.fire + v.ship.torpedo;
    else if (sortKey === 'fuel') v.sortValue = v.level >= 100 ? Math.max(Math.floor(v.ship.fuel * 0.85), 1) : v.ship.fuel;
    else if (sortKey === 'ammo') v.sortValue = v.level >= 100 ? Math.max(Math.floor(v.ship.ammo * 0.85), 1) : v.ship.ammo;
    else if (sortKey === 'resource') {
      const fuel = v.level >= 100 ? Math.max(Math.floor(v.ship.fuel * 0.85), 1) : v.ship.fuel;
      const ammo = v.level >= 100 ? Math.max(Math.floor(v.ship.ammo * 0.85), 1) : v.ship.ammo;
      v.sortValue = fuel + ammo;
    } else {
      v.sortValue = (v.ship as unknown as Record<string, number>)[sortKey] ?? 0;
    }
  }

  viewShips.sort((a, b) => (a.sortValue !== b.sortValue ? b.sortValue - a.sortValue : a.ship.sort - b.ship.sort));

  let currentGroup: ShipPickerGroup | null = null;
  for (let i = 0; i < viewShips.length; i += 1) {
    const v = viewShips[i];
    const bucket = resolveSortBucket(sortKey, v.sortValue, translateRange);
    if (!bucket) continue;
    if (
      !currentGroup
      || currentGroup.typeName !== bucket.typeName
      || currentGroup.needOrOver !== bucket.needOrOver
    ) {
      currentGroup = { typeName: bucket.typeName, ships: [v], needOrOver: bucket.needOrOver };
      groups.push(currentGroup);
    } else {
      currentGroup.ships.push(v);
    }
  }

  return groups;
}

export function flattenShipGroupsToVirtualRows(
  groups: ShipPickerGroup[],
  columns: number,
  multiLine: boolean,
): ShipPickerVirtualRow[] {
  const safeCols = Math.max(1, columns);
  const rows: ShipPickerVirtualRow[] = [];

  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    if (group.typeName) {
      rows.push({
        kind: 'header',
        title: group.typeName,
        needOrOver: group.needOrOver,
        key: `h-${i}-${group.typeName}`,
      });
    }
    if (!multiLine) {
      for (let j = 0; j < group.ships.length; j += 1) {
        const item = group.ships[j];
        rows.push({
          kind: 'single',
          item,
          key: `s-${i}-${j}-${item.ship.id}-${item.uniqueId}`,
        });
      }
    } else {
      for (let j = 0; j < group.ships.length; j += safeCols) {
        rows.push({
          kind: 'grid',
          items: group.ships.slice(j, j + safeCols),
          key: `g-${i}-${j}`,
        });
      }
    }
  }
  return rows;
}
