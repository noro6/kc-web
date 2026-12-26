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

  const word = keyword.trim().toUpperCase();
  const uniqueIdWord = uniqueIdSearch.trim() ? Number(uniqueIdSearch.trim()) : 0;
  const apiIdEnabled = isApiIdSearchEnabled(isStockOnly, shipStock);
  const disabledDetailFilter = Boolean(word) || isCheckedOnly || Boolean(uniqueIdWord);
  const visible = getVisibleShipEquipFilters(typeIndex, types);

  let result = allShips.slice();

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
    const selectedType = types[typeIndex];
    if (selectedType) {
      const allowed = new Set(selectedType.types);
      result = result.filter((v) => allowed.has(v.type));
    }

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

    if (!shipFilter.includeFast) result = result.filter((v) => v.speed !== 10);
    if (!shipFilter.includeSlow) result = result.filter((v) => v.speed !== 5);
    if (!shipFilter.includeRange1) result = result.filter((v) => v.range !== 1);
    if (!shipFilter.includeRange2) result = result.filter((v) => v.range !== 2);
    if (!shipFilter.includeRange3) result = result.filter((v) => v.range !== 3);
    if (!shipFilter.includeRange4) result = result.filter((v) => v.range !== 4);

    const filterByItem = (ships: ShipMaster[], itemIds: number[], isNg = false, isEx = false): ShipMaster[] => {
      const items = allItems.filter((v) => itemIds.includes(v.id));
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
      const bmSet = new Set(bookmarks);
      result = result.filter((v) => bmSet.has(v.id));
    }

    if (shipFilter.slotCount5) result = result.filter((v) => v.slotCount >= 5);
    else if (shipFilter.slotCount4) result = result.filter((v) => v.slotCount >= 4);
    else if (shipFilter.slotCount3) result = result.filter((v) => v.slotCount >= 3);
    else if (shipFilter.slotCount2) result = result.filter((v) => v.slotCount >= 2);

    if (!phase1) {
      result = result.filter((v) => (v.id > 550 || PHASE1_EXCLUSIONS.has(v.id)) && !PHASE2_EXCLUSIONS.has(v.id));
    }
    if (!phase2) {
      result = result.filter((v) => (v.id <= 550 || PHASE2_INCLUSIONS.has(v.id)) && !PHASE1_EXCLUSIONS.has(v.id));
    }

    const [minFire, maxFire] = shipFilter.fireRange;
    const [minTorpedo, maxTorpedo] = shipFilter.torpedoRange;
    const [minNight, maxNight] = shipFilter.nightRange;
    result = result.filter((v) => {
      const night = v.fire + v.torpedo;
      return minFire <= v.fire && v.fire <= maxFire
        && minTorpedo <= v.torpedo && v.torpedo <= maxTorpedo
        && minNight <= night && night <= maxNight;
    });
  }

  const [minLevel, maxLevel] = shipFilter.levelRange;
  const [minLuck, maxLuck] = shipFilter.luckRange;
  const [minAsw, maxAsw] = shipFilter.aswRange;
  const [minHP, maxHP] = shipFilter.HPRange;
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

  let remainingUsed = usedShips.slice();
  const viewShips: ViewShip[] = [];

  if (isStockOnly && shipStock.length) {
    const stockById = new Map<number, ShipStock[]>();
    for (let i = 0; i < shipStock.length; i += 1) {
      const s = shipStock[i];
      const arr = stockById.get(s.id);
      if (arr) arr.push(s);
      else stockById.set(s.id, [s]);
    }

    for (let i = 0; i < result.length; i += 1) {
      const master = result[i];
      const stockData = stockById.get(master.id);
      if (!stockData?.length) continue;

      const grouped: ViewShip[] = [];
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
          batchListIndex: isBatchMode ? batchList.findIndex((v) => v.uniqueId === shipData.uniqueId) : -1,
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
          if (forbiddenNationalities.has(master.type2) || (withoutJapan && Const.JPN.includes(master.type2))) continue;
          if (minAsw > 0 || maxAsw < 150) {
            if (!master.maxAsw && minAsw > 0) continue;
            const asw = Ship.getStatusFromLevel(viewShip.level, master.maxAsw, master.minAsw) + viewShip.asw;
            if (asw < minAsw || maxAsw < asw) continue;
          }
        }

        if (shipFilter.hasAreaOnly) {
          if (!shipFilter.selectedArea && viewShip.area <= 0) continue;
          if (shipFilter.selectedArea && shipFilter.selectedArea !== viewShip.area) continue;
        } else if (shipFilter.hasNotAreaOnly && viewShip.area > 0) {
          continue;
        }

        const usedIndex = remainingUsed.findIndex((v) => (
          (v.data.id === master.id
            && v.level === viewShip.level
            && v.hp === viewShip.hp
            && v.luck === viewShip.luck
            && v.area === viewShip.area
            && v.improveAsw === viewShip.asw
            && isSameShipSlots(v.slots, viewShip.slots)
            && v.spEffectItemId === viewShip.spEffectItemId
            && v.releaseExpand === viewShip.expanded)
          || (v.uniqueId === viewShip.uniqueId && v.data.id === master.id)
        ));
        if (usedIndex >= 0) {
          viewShip.count = 0;
          remainingUsed = remainingUsed.filter((_, idx) => idx !== usedIndex);
        }

        const existing = grouped.find((v) => (
          v.ship.id === viewShip.ship.id
          && v.level === viewShip.level
          && v.luck === viewShip.luck
          && v.area === viewShip.area
          && v.hp === viewShip.hp
          && v.asw === viewShip.asw
          && isSameShipSlots(v.slots, viewShip.slots)
          && v.expanded === viewShip.expanded
          && v.spEffectItemId === viewShip.spEffectItemId
        ));
        if (existing) {
          existing.count += viewShip.count;
        } else {
          grouped.push(viewShip);
        }
      }

      for (let g = 0; g < grouped.length; g += 1) {
        viewShips.push(grouped[g]);
      }
    }
  } else {
    for (let i = 0; i < result.length; i += 1) {
      const master = result[i];
      const batchListIndex = isBatchMode ? batchList.findIndex((v) => v.ship.id === master.id) : -1;
      if (isCheckedOnly && batchListIndex < 0) continue;

      if (!disabledDetailFilter) {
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
        if (forbiddenNationalities.has(master.type2) || (withoutJapan && Const.JPN.includes(master.type2))) continue;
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
    const altTypes = Const.SHIP_TYPES_ALT_INFO;
    for (let i = 0; i < altTypes.length; i += 1) {
      const type = altTypes[i];
      const ships = viewShips.filter((v) => v.ship.type2 === type.id);
      if (ships.length) {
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

  let maxValue = 0;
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
    if (maxValue < v.sortValue) maxValue = v.sortValue;
  }

  viewShips.sort((a, b) => (a.sortValue !== b.sortValue ? b.sortValue - a.sortValue : a.ship.sort - b.ship.sort));

  if (sortKey === 'luckRemodel') {
    for (let i = maxValue; i >= 0; i -= 1) {
      const ships = viewShips.filter((v) => v.sortValue === i);
      if (ships.length) groups.push({ typeName: i ? `+${i}` : '0', ships, needOrOver: false });
    }
  } else if (sortKey === 'level') {
    const maxLevel: number = Const.MAX_LEVEL;
    const maxLevelShips = viewShips.filter((v) => v.sortValue === maxLevel);
    if (maxLevelShips.length) {
      groups.push({ typeName: `${maxLevel}`, ships: maxLevelShips, needOrOver: false });
    }
    const maxBucket = Math.floor(maxValue / 10) * 10;
    for (let i = maxBucket; i >= 0; i -= 10) {
      if (i === 90) {
        const lv99 = viewShips.filter((v) => v.sortValue === 99 && v.sortValue !== maxLevel);
        if (lv99.length) groups.push({ typeName: '99', ships: lv99, needOrOver: false });
        const ships = viewShips.filter((v) => v.sortValue >= 90 && v.sortValue < 99 && v.sortValue !== maxLevel);
        if (ships.length) groups.push({ typeName: `${i}`, ships, needOrOver: true });
      } else {
        const ships = viewShips.filter((v) => v.sortValue >= i && v.sortValue < i + 10 && v.sortValue !== maxLevel);
        if (ships.length) groups.push({ typeName: `${Math.max(i, 1)}`, ships, needOrOver: true });
      }
    }
  } else if (sortKey === 'range') {
    for (let i = maxValue; i >= 0; i -= 1) {
      const ships = viewShips.filter((v) => v.sortValue >= i && v.sortValue < i + 1);
      if (ships.length) {
        const raw = SHIP_PICKER_RANGE_TEXT[i] ?? '';
        const label = raw && translateRange ? translateRange(raw) : raw;
        groups.push({ typeName: label, ships, needOrOver: false });
      }
    }
  } else {
    const maxBucket = Math.floor(maxValue / 10) * 10;
    for (let i = maxBucket; i >= 0; i -= 10) {
      const ships = viewShips.filter((v) => v.sortValue >= i && v.sortValue < i + 10);
      if (ships.length) groups.push({ typeName: `${i}`, ships, needOrOver: true });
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
