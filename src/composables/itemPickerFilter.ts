import cloneDeep from 'lodash/cloneDeep';
import Airbase from '@/classes/airbase/airbase';
import type CalcManager from '@/classes/calcManager';
import Const, { CELL_TYPE } from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import Ship from '@/classes/fleet/ship';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item from '@/classes/item/item';
import ItemBonus, { type ItemBonusStatus } from '@/classes/item/ItemBonus';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';
import { isItemStatusFilterKey } from '@/classes/siteSetting';

export interface ItemPickerHeaderItem {
  text: string;
  key: string;
}

export const ITEM_PICKER_HEADER_ITEMS: ItemPickerHeaderItem[] = [
  { text: '火力', key: 'actualFire' },
  { text: '砲戦火力', key: 'dayBattleFirePower' },
  { text: '雷装', key: 'actualTorpedo' },
  { text: '夜戦火力', key: 'nightBattleFirePower' },
  { text: '爆装', key: 'actualBomber' },
  { text: '対空', key: 'antiAir' },
  { text: '出撃対空', key: 'actualAntiAir' },
  { text: '防空対空', key: 'actualDefenseAntiAir' },
  { text: '装甲', key: 'actualArmor' },
  { text: '対潜', key: 'actualAsw' },
  { text: '回避', key: 'actualAvoid' },
  { text: '索敵', key: 'actualScout' },
  { text: '命中', key: 'actualAccuracy' },
  { text: '対爆', key: 'antiBomber' },
  { text: '加重対空', key: 'antiAirWeight' },
  { text: '艦隊防空', key: 'antiAirBonus' },
  { text: '半径', key: 'radius' },
  { text: 'コスト', key: 'cost' },
  { text: 'TP', key: 'tp' },
  { text: 'TP2', key: 'tp2' },
  { text: '射撃回避', key: 'avoidId' },
  { text: '射程', key: 'actualRange' },
];

const EXTRA_STATUS_LABELS: Record<string, string> = {
  name: '装備名称',
  id: '図鑑ID',
  armor: '装甲',
  airPower: '制空',
  defenseAirPower: '防空制空',
};

/** ステータスキーに対応する表示名の翻訳キーを返却する */
export function getPickerStatusLabelKey(key: string): string {
  const text = ITEM_PICKER_HEADER_ITEMS.find((v) => v.key === key)?.text ?? EXTRA_STATUS_LABELS[key];
  return text ? `Common.${text}` : key;
}

export interface ItemPickerSortState {
  sortKey: string;
  isDesc: boolean;
}

/** 列見出しクリック時の並び順（降順 → 昇順 → 解除） */
export function getToggledSortState(current: ItemPickerSortState, key: string): ItemPickerSortState {
  if (current.sortKey !== key) return { sortKey: key, isDesc: true };
  return current.isDesc ? { sortKey: key, isDesc: false } : { sortKey: '', isDesc: false };
}

/** 並べ替えパネルで項目を選んだときの並び順（図鑑 ID・コストは小さい順から） */
export function getSelectedSortState(current: ItemPickerSortState, key: string): ItemPickerSortState {
  if (current.sortKey === key) return { sortKey: key, isDesc: current.isDesc };
  return { sortKey: key, isDesc: key !== 'id' && key !== 'cost' };
}

export const ITEM_PICKER_STATUS_BONUS_KEYS: Record<string, (keyof ItemBonusStatus)[]> = {
  actualFire: ['firePower'],
  actualTorpedo: ['torpedo'],
  nightBattleFirePower: ['firePower', 'torpedo'],
  actualBomber: ['bomber'],
  actualArmor: ['armor'],
  actualAsw: ['asw'],
  actualAvoid: ['avoid'],
  actualAccuracy: ['accuracy'],
  actualScout: ['scout'],
};

export const ITEM_PICKER_RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

const ACTUAL_STATUS_KEYS = new Set([
  'tp',
  'tp2',
  'airPower',
  'defenseAirPower',
  'antiAirWeight',
  'antiAirBonus',
  'nightBattleFirePower',
]);

export const ITEM_PICKER_TEXT_STATUS_KEYS = new Set(['name', 'id', 'actualRange', 'avoidId']);

export interface ItemPickerTypeDef {
  id: number;
  text: string;
  viewStatus: string[];
  types: number[];
}

export interface ItemPickerEntry {
  item: Item;
  count: number;
  allCount: number;
  remodel: number;
  sumBonus: number;
  bonus: ItemBonusStatus;
  text: string[];
  dayBattleFirePower: number;
  aircraftDayBattleFirePower: number;
  batchListIndexes: number[];
  disabled: boolean;
  lackRemodel: boolean;
}

export type ItemPickerBonusTone = 'none' | 'positive' | 'negative';
export type ItemPickerBonusTier = -1 | 0 | 1 | 2 | 3;

export function getPickerBonusTone(
  entry: Pick<ItemPickerEntry, 'sumBonus' | 'bonus'>,
  isCheckedOnly: boolean,
): ItemPickerBonusTone {
  if (isCheckedOnly) return 'none';
  if (entry.sumBonus < 0) return 'negative';
  if (entry.sumBonus > 0) return 'positive';
  if (Object.values(entry.bonus).some((v) => typeof v === 'number' && v !== 0)) return 'positive';
  return 'none';
}

export function getPickerBonusTier(
  entry: Pick<ItemPickerEntry, 'sumBonus' | 'bonus'>,
  isCheckedOnly: boolean,
): ItemPickerBonusTier {
  const tone = getPickerBonusTone(entry, isCheckedOnly);
  if (tone === 'none') return 0;
  if (entry.sumBonus < 0) return -1;
  if (entry.sumBonus <= 2) return 1;
  if (entry.sumBonus <= 5) return 2;
  return 3;
}

/** 防空かつ重爆の基地装備一覧で、ロケット戦闘機を強調するか */
export function shouldHighlightHighAirRaidRockets(
  isDefense: boolean,
  airRaidCellType: number,
  isAirbaseMode: boolean,
): boolean {
  return isAirbaseMode && isDefense && airRaidCellType === CELL_TYPE.HIGH_AIR_RAID;
}

export function isHighAirRaidRocketHighlight(
  entry: Pick<ItemPickerEntry, 'item'>,
  highlightHighAirRaidRockets: boolean,
): boolean {
  return highlightHighAirRaidRockets && entry.item.data.isRocket;
}

/** 一覧の行・セルが共通で参照する表示条件 */
export interface ItemPickerViewContext {
  viewStatus: string[];
  sortKey: string;
  barKey: string;
  barMaxValue: number;
  isStockOnly: boolean;
  isEnemyMode: boolean;
  isAirbaseMode: boolean;
  isShipMode: boolean;
  isAircraftMode: boolean;
  isBatchMode: boolean;
  batchMax: number;
  isCheckedOnly: boolean;
  sortExcludeSynergyStatus: boolean;
  highlightHighAirRaidRockets: boolean;
  needTrans: boolean;
  tooltipDisabled: boolean;
  tooltipDelay: number;
}

export interface ItemPickerGroup {
  typeId: number;
  typeName: string;
  items: ItemPickerEntry[];
}

export interface ItemPickerFilterState {
  type: number;
  keyword: string;
  isEnemyMode: boolean;
  isStockOnly: boolean;
  filterStatus: string;
  filterStatusValue: number;
  affectingRangeState: number; // 0: all, 1: yes, 2: no
  landBaseAttackState: number; // 0: all, 1: yes, 2: no
  onlyNightAircraft: boolean;
  onlyAAResistAircraft: boolean;
  isSpecialOnly: boolean;
  includeSonar: boolean;
  includeDepthCharge: boolean;
  includeDepthChargeLauncher: boolean;
  includeTorpedo: boolean;
  includeSPTorpedo: boolean;
  includeSVTorpedo: boolean;
  sortExcludeRemodelStatus: boolean;
  sortExcludeSynergyStatus: boolean;
  sortKey: string;
  isDesc: boolean;
  isCheckedOnly: boolean;
}

export function createDefaultFilterState(): ItemPickerFilterState {
  return {
    type: 0,
    keyword: '',
    isEnemyMode: false,
    isStockOnly: false,
    filterStatus: 'radius',
    filterStatusValue: 0,
    affectingRangeState: 0,
    landBaseAttackState: 0,
    onlyNightAircraft: false,
    onlyAAResistAircraft: false,
    isSpecialOnly: false,
    includeSonar: true,
    includeDepthCharge: true,
    includeDepthChargeLauncher: true,
    includeTorpedo: true,
    includeSPTorpedo: true,
    includeSVTorpedo: true,
    sortExcludeRemodelStatus: false,
    sortExcludeSynergyStatus: false,
    sortKey: '',
    isDesc: false,
    isCheckedOnly: false,
  };
}

export function getContextualBonuses(master: ItemMaster, isAirbaseMode: boolean) {
  const bonuses = master.bonuses || [];
  return isAirbaseMode
    ? bonuses.filter((b) => !b.isOnlyShip)
    : bonuses.filter((b) => !b.isOnlyAB);
}

export function collectUsedItemsFromCalcManager(manager: CalcManager): Item[] {
  const allItems: Item[] = [];
  for (let i = 0; i < manager.fleetInfo.fleets.length; i += 1) {
    const { ships } = manager.fleetInfo.fleets[i];
    for (let j = 0; j < ships.length; j += 1) {
      if (ships[j].isActive) {
        for (let k = 0; k < ships[j].items.length; k += 1) {
          if (ships[j].items[k].data.id > 0) allItems.push(ships[j].items[k]);
        }
        if (ships[j].exItem.data.id > 0) allItems.push(ships[j].exItem);
      }
    }
  }
  const { airbases } = manager.airbaseInfo;
  for (let i = 0; i < airbases.length; i += 1) {
    for (let k = 0; k < airbases[i].items.length; k += 1) {
      if (airbases[i].items[k].data.id > 0) allItems.push(airbases[i].items[k]);
    }
  }
  return allItems;
}

export function getBaseItemMasters(
  allMasters: ItemMaster[],
  parent: Ship | Airbase | Enemy,
  slotIndex: number,
  catalogMode = false,
  isBatchMode = false,
): ItemMaster[] {
  const sorted = allMasters.slice().sort((a, b) => a.apiTypeId - b.apiTypeId);
  const isExpand = slotIndex === Const.EXPAND_SLOT_INDEX;

  if (parent instanceof Ship && parent.data.id) {
    if (isBatchMode) {
      return sorted.filter((item) => (
        ShipValidation.isValidItem(parent.data, item, -1, 10)
        || ShipValidation.isValidItem(parent.data, item, Const.EXPAND_SLOT_INDEX, 10)
      ));
    }
    return sorted.filter((item) => ShipValidation.isValidItem(parent.data, item, slotIndex, 10));
  }

  let types: number[] = [];
  if (parent instanceof Ship) {
    for (let i = 1; i <= 60; i += 1) {
      if (!catalogMode && Const.AB_PLANE_TYPES.includes(i)) continue;
      types.push(i);
    }
  } else if (parent instanceof Airbase) {
    types = Const.PLANE_TYPES.concat();
  } else if (parent instanceof Enemy) {
    const enemyApiTypes = new Set(sorted.filter((v) => v.isEnemyItem).map((v) => v.apiTypeId));
    types = Const.ITEM_API_TYPE.map((v) => v.id).filter((id) => enemyApiTypes.has(id));
  }

  if (isExpand) {
    types = types.filter((v) => Const.EXPANDED_ITEM_TYPE.includes(v));
  }

  const allowed = new Set(types);
  return sorted.filter((v) => allowed.has(v.apiTypeId));
}

export function getEnabledItemTypes(baseItems: ItemMaster[]): ItemPickerTypeDef[] {
  const apis = new Set(baseItems.map((v) => v.apiTypeId));
  return Const.ITEM_TYPES_ALT.filter((def) => def.types.some((api) => apis.has(api))).map((def) => ({
    id: def.id,
    text: def.text,
    viewStatus: def.viewStatus.slice(),
    types: def.types.slice(),
  }));
}

export function resolveInitialType(
  parent: Ship | Airbase | Enemy,
  enabledTypes: ItemPickerTypeDef[],
  currentType: number,
): number {
  if (parent instanceof Ship && parent.data.id) {
    if (enabledTypes.length && currentType !== -1 && !enabledTypes.some((v) => v.id === currentType)) {
      return enabledTypes[0].id;
    }
    return currentType;
  }
  if (parent instanceof Ship) {
    return currentType <= 0 ? 1 : currentType;
  }
  if (parent instanceof Airbase) {
    if (currentType !== -1 && !enabledTypes.some((v) => v.id === currentType)) {
      return 47;
    }
    return currentType;
  }
  if (parent instanceof Enemy) {
    if (enabledTypes.length && !enabledTypes.some((v) => v.id === currentType)) {
      return enabledTypes[0].id;
    }
    return currentType;
  }
  return -1;
}

export function resolveViewStatusColumns(params: {
  typeId: number;
  isAirbaseMode: boolean;
  isShipMode: boolean;
  sortKey: string;
  isMobile: boolean;
  isMultiLine: boolean;
}): string[] {
  const { typeId, isAirbaseMode, isShipMode, sortKey, isMobile, isMultiLine } = params;
  let cols: string[];

  const def = Const.ITEM_TYPES_ALT.find((v) => v.id === typeId);
  if (typeId !== -1 && def) {
    cols = def.viewStatus.slice();
    if (!isAirbaseMode) {
      const rIdx = cols.indexOf('radius');
      if (rIdx >= 0) cols[rIdx] = 'dayBattleFirePower';
      const cIdx = cols.indexOf('cost');
      if (cIdx >= 0) cols[cIdx] = 'actualAvoid';
    } else {
      const nIdx = cols.indexOf('nightBattleFirePower');
      if (nIdx >= 0) cols[nIdx] = 'antiAir';
    }
  } else if (isShipMode) {
    cols = ['dayBattleFirePower', 'nightBattleFirePower', 'actualAccuracy', 'antiAir', 'actualScout', 'actualAsw'];
  } else if (isAirbaseMode) {
    cols = ['actualTorpedo', 'actualBomber', 'actualAntiAir', 'radius', 'airPower', 'defenseAirPower'];
  } else {
    cols = ['actualFire', 'actualAntiAir', 'actualAccuracy', 'actualScout', 'actualAvoid', 'armor'];
  }

  if (isMobile) {
    cols = cols.slice(0, 4);
  }

  if ((!isMultiLine || isMobile) && sortKey && sortKey !== 'name' && sortKey !== 'id' && !cols.includes(sortKey)) {
    cols[cols.length - 1] = sortKey;
  }

  return cols;
}

export interface BuildItemPickerParams {
  baseItems: ItemMaster[];
  parent: Ship | Airbase | Enemy;
  slotIndex: number;
  slot: number;
  state: ItemPickerFilterState;
  blacklistItemIds: number[];
  displayBonusKey: string;
  planeInitialLevels: { id: number; level: number }[];
  itemStock: ItemStock[];
  usedItems: Item[];
  isBatchMode: boolean;
  batchMax: number;
  batchList: ItemPickerEntry[];
  isMobile: boolean;
  isMultiLine: boolean;
  translateItemName?: (name: string) => string;
}

export function isAircraftCarrierShip(parent: Ship | Airbase | Enemy): boolean {
  return parent instanceof Ship && (parent.data.isCV || [352, 717, 1008].includes(parent.data.id));
}

export function getPickerNumericStatus(
  entry: ItemPickerEntry,
  key: string,
  isAircraftMode: boolean,
): number {
  if (key === 'dayBattleFirePower') {
    return isAircraftMode ? entry.aircraftDayBattleFirePower : entry.dayBattleFirePower;
  }
  if (key === 'antiAirBonus') {
    return entry.item.antiAirBonus / 100;
  }
  const itemRecord = entry.item as unknown as Record<string, number>;
  const dataRecord = entry.item.data as unknown as Record<string, number>;
  if (key && (key.includes('actual') || ACTUAL_STATUS_KEYS.has(key))) {
    return Number(itemRecord[key]) || 0;
  }
  return Number(dataRecord[key]) || 0;
}

export function formatPickerStatus(
  entry: ItemPickerEntry,
  key: string,
  isAircraftMode: boolean,
  t: (k: string) => string,
): string {
  if (key === 'actualRange') {
    const label = ITEM_PICKER_RANGE_TEXT[entry.item.actualRange];
    return label ? t(`Common.${label}`) : '';
  }
  if (key === 'avoidId') {
    const avoid = Const.AVOID_TYPE[entry.item.data.avoidId];
    return avoid?.text ? t(`Common.回避性能.${avoid.text}`) : '';
  }
  const value = getPickerNumericStatus(entry, key, isAircraftMode);
  return value ? String(Math.floor(10 * value) / 10) : '';
}

export function getPickerStatusBonus(entry: ItemPickerEntry, key: string): number {
  const keys = ITEM_PICKER_STATUS_BONUS_KEYS[key];
  if (!keys || !entry.bonus) return 0;
  return keys.reduce((sum, k) => sum + (entry.bonus[k] ?? 0), 0);
}

export function buildItemPickerEntries(params: BuildItemPickerParams): {
  entries: ItemPickerEntry[];
  viewStatus: string[];
} {
  const {
    baseItems,
    parent,
    slotIndex,
    slot,
    state,
    blacklistItemIds,
    displayBonusKey,
    planeInitialLevels,
    itemStock,
    usedItems,
    isBatchMode,
    batchMax,
    batchList,
    isMobile,
    isMultiLine,
    translateItemName,
  } = params;

  const isAirbaseMode = parent instanceof Airbase;
  const isShipMode = parent instanceof Ship;
  const isAircraftMode = isAircraftCarrierShip(parent);
  const word = state.keyword.trim().toUpperCase();
  const disabledDetailFilter = Boolean(word) || (isBatchMode && state.isCheckedOnly);
  const isBatchListMax = isBatchMode && batchList.length >= batchMax;
  const currentBatchIndex = parent instanceof Ship && batchList.length === batchMax - 1
    ? Const.EXPAND_SLOT_INDEX
    : batchList.length;

  let result = baseItems.slice();

  if (blacklistItemIds.length) {
    const blocked = new Set(blacklistItemIds);
    result = result.filter((v) => !blocked.has(v.id));
  }

  if (word) {
    const numWord = Number(word);
    result = result.filter((v) => {
      if (v.id === numWord) return true;
      if (v.name.toUpperCase().includes(word)) return true;
      if (translateItemName && translateItemName(v.name).toUpperCase().includes(word)) return true;
      return false;
    });
  }

  if (!disabledDetailFilter) {
    result = state.isEnemyMode
      ? result.filter((v) => v.isEnemyItem)
      : result.filter((v) => !v.isEnemyItem);

    if (state.type === 7) {
      if (state.landBaseAttackState === 1) {
        result = result.filter((v) => Const.ENABLED_LAND_BASE_ATTACK.includes(v.id));
      } else if (state.landBaseAttackState === 2) {
        result = result.filter((v) => !Const.ENABLED_LAND_BASE_ATTACK.includes(v.id));
      }
    }

    if (state.type === 14 || state.type === 40) {
      if (!state.includeSonar) result = result.filter((v) => v.apiTypeId !== 14 && v.apiTypeId !== 40);
      if (!state.includeDepthCharge) result = result.filter((v) => v.iconTypeId !== 1700);
      if (!state.includeDepthChargeLauncher) result = result.filter((v) => v.iconTypeId !== 17);
    }

    if (state.type === 5) {
      if (!state.includeTorpedo) result = result.filter((v) => v.apiTypeId !== 5);
      if (!state.includeSPTorpedo) result = result.filter((v) => v.apiTypeId !== 22);
      if (!state.includeSVTorpedo) result = result.filter((v) => v.apiTypeId !== 32);
    }

    const enabledNight = state.type === -1 || state.type === 6 || state.type === 7 || state.type === 8;
    if (enabledNight && state.onlyNightAircraft) {
      result = result.filter((v) => v.isNightAircraftItem);
    }

    const enabledAAResist = Const.ATTACKERS.includes(state.type) || state.type === -1 || state.type === 1100;
    if (enabledAAResist && state.onlyAAResistAircraft) {
      result = result.filter((v) => v.avoidId);
    }

    if (state.isSpecialOnly && displayBonusKey) {
      result = result.filter((v) => getContextualBonuses(v, isAirbaseMode).some((x) => x.key === displayBonusKey));
    }

    if (state.type !== -1) {
      const def = Const.ITEM_TYPES_ALT.find((v) => v.id === state.type);
      if (def) {
        const typeSet = new Set(def.types);
        result = result.filter((v) => typeSet.has(v.apiTypeId));
      }
    }
  }

  // 在庫展開
  let remainingUsed = usedItems.slice();
  const withoutRemodel = state.sortExcludeRemodelStatus && state.isStockOnly;
  const withoutSynergy = state.sortExcludeSynergyStatus;
  let entries: ItemPickerEntry[] = [];

  if (!state.isEnemyMode && state.isStockOnly) {
    const stockMap = new Map<number, ItemStock>();
    for (let i = 0; i < itemStock.length; i += 1) {
      stockMap.set(itemStock[i].id, itemStock[i]);
    }

    for (let i = 0; i < result.length; i += 1) {
      const master = result[i];
      const stockData = stockMap.get(master.id);
      if (!stockData) continue;

      const iniLevel = planeInitialLevels.find((v) => v.id === master.apiTypeId);
      const level = iniLevel ? iniLevel.level : 0;
      const bonusTexts = displayBonusKey
        ? Array.from(new Set(
          getContextualBonuses(master, isAirbaseMode)
            .filter((v) => v.key === displayBonusKey)
            .flatMap((v) => v.text),
        ))
        : [];

      for (let remodel = 10; remodel >= 0; remodel -= 1) {
        let count = stockData.num[remodel];
        if (!count) continue;

        const item = new Item({
          master,
          slot,
          remodel,
          level,
          ignoreRemodelBonus: withoutRemodel,
        });

        let usedCount = 0;
        const nextUsed: Item[] = [];
        for (let u = 0; u < remainingUsed.length; u += 1) {
          if (remainingUsed[u].data.id === master.id && remainingUsed[u].remodel === remodel) {
            usedCount += 1;
          } else {
            nextUsed.push(remainingUsed[u]);
          }
        }
        remainingUsed = nextUsed;
        count -= usedCount;

        const allCount = count;
        const batchListIndexes: number[] = [];
        if (isBatchMode) {
          for (let j = 0; j < batchList.length; j += 1) {
            if (batchList[j].item.data.id === master.id && batchList[j].remodel === remodel) {
              batchListIndexes.push(j);
            }
          }
          count -= batchListIndexes.length;
        }

        let disabled = false;
        let lackRemodel = false;
        if (parent instanceof Ship) {
          if (isBatchMode) {
            disabled = isBatchListMax || !ShipValidation.isValidItem(parent.data, master, currentBatchIndex, remodel);
          } else if (!ShipValidation.isValidItem(parent.data, master, slotIndex, remodel)) {
            if (slotIndex === Const.EXPAND_SLOT_INDEX && ShipValidation.isValidItem(parent.data, master, slotIndex, 10)) {
              lackRemodel = true;
            } else {
              continue;
            }
          }
        }

        entries.push({
          item,
          count: Math.max(count, 0),
          allCount: Math.max(allCount, 0),
          remodel,
          sumBonus: 0,
          bonus: {},
          text: bonusTexts,
          dayBattleFirePower: item.dayBattleFirePower,
          aircraftDayBattleFirePower: item.aircraftDayBattleFirePower,
          batchListIndexes,
          disabled,
          lackRemodel,
        });
      }
    }
  } else {
    for (let i = 0; i < result.length; i += 1) {
      const master = result[i];
      const iniLevel = planeInitialLevels.find((v) => v.id === master.apiTypeId);
      const level = iniLevel ? iniLevel.level : 0;
      const bonusTexts = displayBonusKey
        ? Array.from(new Set(
          getContextualBonuses(master, isAirbaseMode)
            .filter((v) => v.key === displayBonusKey)
            .flatMap((v) => v.text),
        ))
        : [];
      const item = new Item({ master, slot, level });

      const batchListIndexes: number[] = [];
      if (isBatchMode) {
        for (let j = 0; j < batchList.length; j += 1) {
          if (batchList[j].item.data.id === master.id && batchList[j].remodel === 0) {
            batchListIndexes.push(j);
          }
        }
      }

      let disabled = false;
      let lackRemodel = false;
      if (parent instanceof Ship) {
        if (isBatchMode) {
          disabled = isBatchListMax || !ShipValidation.isValidItem(parent.data, master, currentBatchIndex, 0);
        } else if (!ShipValidation.isValidItem(parent.data, master, slotIndex, 0)) {
          if (slotIndex === Const.EXPAND_SLOT_INDEX && ShipValidation.isValidItem(parent.data, master, slotIndex, 10)) {
            lackRemodel = true;
          } else {
            continue;
          }
        }
      }

      entries.push({
        item,
        count: 1,
        allCount: 99,
        remodel: 0,
        sumBonus: 0,
        bonus: {},
        text: bonusTexts,
        dayBattleFirePower: item.dayBattleFirePower,
        aircraftDayBattleFirePower: item.aircraftDayBattleFirePower,
        batchListIndexes,
        disabled,
        lackRemodel,
      });
    }
  }

  if (isBatchMode && state.isCheckedOnly) {
    entries = entries.filter((v) => v.batchListIndexes.length > 0);
  }

  // 艦娘時：装備シナジーボーナス差分＆射程変化フィルタ
  if (parent instanceof Ship) {
    let targetShip = parent;
    if (isBatchMode && batchList.length) {
      const tempNewItems = parent.items.map((_, index) => {
        const picked = batchList[index];
        return picked?.item.data.id ? new Item({ item: picked.item }) : new Item();
      });
      const exPicked = batchList[parent.data.slotCount];
      targetShip = new Ship({
        ship: parent,
        items: tempNewItems,
        exItem: exPicked ? exPicked.item : new Item(),
      });
    }

    const baseItemsArr = targetShip.items.concat(targetShip.exItem);
    let targetSlot = isBatchMode ? currentBatchIndex : slotIndex;
    if (targetSlot === Const.EXPAND_SLOT_INDEX) {
      targetSlot = baseItemsArr.length - 1;
    }

    const emptyItems = cloneDeep(baseItemsArr);
    emptyItems[targetSlot] = new Item();
    const emptyBonus = Ship.getItemBonus(targetShip.data, emptyItems);
    const totalEmptyBonus = ItemBonus.getTotalBonus(emptyBonus);

    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const testItems = cloneDeep(baseItemsArr);
      testItems[targetSlot] = entry.item;
      const bonuses = Ship.getItemBonus(targetShip.data, testItems);
      if (bonuses.length > emptyBonus.length) {
        const totalBonus = ItemBonus.getTotalBonus(bonuses);
        let sumBonus = 0;
        const applyDiff = (key: keyof ItemBonusStatus) => {
          if (totalBonus[key] !== undefined) {
            const diff = (totalBonus[key] ?? 0) - (totalEmptyBonus[key] ?? 0);
            totalBonus[key] = diff;
            sumBonus += diff;
          }
        };
        applyDiff('firePower');
        applyDiff('torpedo');
        applyDiff('antiAir');
        applyDiff('armor');
        applyDiff('asw');
        applyDiff('avoid');
        applyDiff('accuracy');
        applyDiff('range');
        applyDiff('bomber');
        applyDiff('scout');

        entry.sumBonus = sumBonus;
        entry.bonus = totalBonus;

        if (!withoutSynergy) {
          entry.item.actualFire += totalBonus.firePower ?? 0;
          entry.item.actualTorpedo += totalBonus.torpedo ?? 0;
          entry.item.actualAsw += totalBonus.asw ?? 0;
          entry.item.actualArmor += totalBonus.armor ?? 0;
          entry.item.actualAccuracy += totalBonus.accuracy ?? 0;
          entry.item.actualScout += totalBonus.scout ?? 0;
          entry.item.actualAvoid += totalBonus.avoid ?? 0;
          entry.item.actualRange += totalBonus.range ?? 0;
          entry.item.nightBattleFirePower += (totalBonus.firePower ?? 0) + (totalBonus.torpedo ?? 0);

          if (entry.item.data.isPlane && !entry.item.data.isSPPlane) {
            entry.dayBattleFirePower += totalBonus.firePower ?? 0;
            entry.aircraftDayBattleFirePower += ((totalBonus.firePower ?? 0) + (totalBonus.torpedo ?? 0) + (totalBonus.bomber ?? 0)) * 1.5;
          } else {
            entry.dayBattleFirePower += totalBonus.firePower ?? 0;
            entry.aircraftDayBattleFirePower += totalBonus.firePower ?? 0;
          }
        }
      }
    }

    if (!disabledDetailFilter) {
      const currentRange = targetShip.displayStatus.range;
      if (state.affectingRangeState === 1) {
        entries = entries.filter((v) => v.bonus.range || currentRange < v.item.data.range);
      } else if (state.affectingRangeState === 2) {
        entries = entries.filter((v) => !v.bonus.range && currentRange >= v.item.data.range);
      }
    }
  }

  // ステータス数値フィルタ
  if (!disabledDetailFilter && state.filterStatus && state.filterStatusValue > 0 && isItemStatusFilterKey(state.filterStatus)) {
    const filterValue = state.filterStatusValue;
    if (state.filterStatus === 'dayBattleFirePower') {
      entries = entries.filter((v) => (
        isAircraftMode ? v.aircraftDayBattleFirePower : v.dayBattleFirePower
      ) >= filterValue);
    } else {
      let filterKey = state.filterStatus;
      if (withoutRemodel && filterKey.startsWith('actual')) {
        filterKey = filterKey.replace('actual', '');
        filterKey = filterKey[0].toLowerCase() + filterKey.slice(1);
      }
      const isActualFilterKey = filterKey.includes('actual') || ACTUAL_STATUS_KEYS.has(filterKey);
      const isCost = state.filterStatus === 'cost';
      entries = entries.filter((v) => {
        if (state.filterStatus === 'antiAirBonus') {
          return v.item.antiAirBonus / 100 >= filterValue;
        }
        if (isActualFilterKey) {
          return (Number((v.item as unknown as Record<string, number>)[filterKey]) || 0) >= filterValue;
        }
        const dataVal = Number((v.item.data as unknown as Record<string, number>)[filterKey]) || 0;
        return isCost ? dataVal <= filterValue : dataVal >= filterValue;
      });
    }
  }

  // ソート
  if (state.isCheckedOnly) {
    entries.sort((a, b) => (a.batchListIndexes[0] ?? 0) - (b.batchListIndexes[0] ?? 0));
  } else if (state.sortKey) {
    const key = state.sortKey;
    const desc = state.isDesc ? 1 : -1;
    if (key === 'name') {
      entries.sort((a, b) => {
        const sa = String(a.item.data.name).replace(/(\d+)/g, (m) => m.padStart(10, '0'));
        const sb = String(b.item.data.name).replace(/(\d+)/g, (m) => m.padStart(10, '0'));
        if (sa < sb) return desc;
        if (sa > sb) return -desc;
        return 0;
      });
    } else {
      entries.sort((a, b) => (
        desc * (getPickerNumericStatus(b, key, isAircraftMode) - getPickerNumericStatus(a, key, isAircraftMode))
      ));
    }
  }

  const viewStatus = resolveViewStatusColumns({
    typeId: state.type,
    isAirbaseMode,
    isShipMode,
    sortKey: state.sortKey,
    isMobile,
    isMultiLine,
  });

  return { entries, viewStatus };
}

export function groupEntriesByApiType(entries: ItemPickerEntry[]): ItemPickerGroup[] {
  const depthChargeLauncher = { id: 1700, name: '爆雷投射機', sortKey: [] as string[] };
  const types = Const.ITEM_API_TYPE.concat();
  types.splice(22, 0, depthChargeLauncher);

  const groups: ItemPickerGroup[] = [];
  for (let i = 0; i < types.length; i += 1) {
    const type = types[i];
    let items: ItemPickerEntry[];
    if (type.id === 15) {
      items = entries.filter((v) => v.item.data.isStrictDepthCharge);
    } else if (type.id === depthChargeLauncher.id) {
      items = entries.filter((v) => v.item.data.apiTypeId === 15 && !v.item.data.isStrictDepthCharge);
    } else {
      items = entries.filter((v) => v.item.data.apiTypeId === type.id);
    }
    if (items.length) {
      groups.push({ typeId: type.id, typeName: type.name, items });
    }
  }
  return groups;
}
