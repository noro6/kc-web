import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import { toKatakana } from './shipManagerFilter';

export type StatusUpTargetKey = 'asw' | 'LoS' | 'avoid' | 'acc' | 'ci';

export interface StatusUpTargetDef {
  readonly text: string;
  readonly value: StatusUpTargetKey;
  readonly defaultManual: number;
  readonly rangeMax: number;
}

export const STATUS_UP_TARGETS: readonly StatusUpTargetDef[] = [
  { text: '対潜', value: 'asw', defaultManual: 85, rangeMax: 150 },
  { text: '索敵', value: 'LoS', defaultManual: 80, rangeMax: 150 },
  { text: '回避', value: 'avoid', defaultManual: 80, rangeMax: 180 },
  { text: '命中項', value: 'acc', defaultManual: 30, rangeMax: 50 },
  { text: 'CI項', value: 'ci', defaultManual: 40, rangeMax: 100 },
];

export interface StatusUpRowData {
  stock: ShipStock;
  master: ShipMaster;
  hp: number;
  luck: number;
  asw: number;
  diffBase: number;
  target: number;
  target1: number;
  target2: number;
  target3: number;
  manual: number;
  manualDiffString: string;
  nextExp: number;
  isMaximum: boolean;
}

export interface StatusUpFilterParams {
  allShips: readonly ShipMaster[];
  shipStock: readonly ShipStock[];
  targetKey: StatusUpTargetKey;
  manualTarget: number;
  typeIndex: number;
  keyword: string;
  isFinalOnly: boolean;
  enabledOnly: boolean;
  onlyBookmarked: boolean;
  bookmarkedShipIds: readonly number[];
  luckMode: boolean;
  showEXP: boolean;
  levelRange: readonly [number, number];
  luckRange: readonly [number, number];
  targetRange: readonly [number, number];
  maxLevel?: number;
  translateShipName?: (ship: ShipMaster) => string;
}

export function supportsLuckMode(targetKey: StatusUpTargetKey): boolean {
  return targetKey === 'ci' || targetKey === 'acc';
}

export function buildStatusUpRows(params: StatusUpFilterParams): StatusUpRowData[] {
  const {
    allShips,
    shipStock,
    targetKey,
    manualTarget,
    typeIndex,
    keyword,
    isFinalOnly,
    enabledOnly,
    onlyBookmarked,
    bookmarkedShipIds,
    luckMode,
    showEXP,
    levelRange,
    luckRange,
    targetRange,
    maxLevel = Const.MAX_LEVEL,
    translateShipName,
  } = params;

  const masterById = new Map<number, ShipMaster>();
  for (let i = 0; i < allShips.length; i += 1) {
    masterById.set(allShips[i].id, allShips[i]);
  }

  const typeDef = Const.SHIP_TYPES_ALT2[typeIndex];
  const viewTypeSet = new Set(typeDef ? typeDef.types : []);
  const bookmarkSet = new Set(bookmarkedShipIds);

  const isLuckMode = supportsLuckMode(targetKey) && luckMode;
  const [minLevel, maxLevelFilter] = levelRange;
  const [minLuck, maxLuck] = luckRange;
  const [minTarget, maxTarget] = targetRange;

  const trimmedKeyword = keyword.trim().toUpperCase();
  const searchWords = trimmedKeyword ? trimmedKeyword.split(/\s+/).filter(Boolean) : [];
  const manual = Math.min(Math.max(Math.round(manualTarget || 0), 1), 200);

  const rows: StatusUpRowData[] = [];

  for (let i = 0; i < shipStock.length; i += 1) {
    const stock = shipStock[i];
    const master = masterById.get(stock.id);
    if (!master) continue;

    const luck = master.luck + stock.improvement.luck;
    const hp = stock.improvement.hp + (stock.level > 99 ? master.hp2 : master.hp);
    const asw = Ship.getStatusFromLevel(stock.level, master.maxAsw, master.minAsw)
      + stock.improvement.asw;

    if (searchWords.length) {
      const translatedName = translateShipName ? translateShipName(master).toUpperCase() : '';
      const matched = searchWords.some((word) => {
        const kana = toKatakana(word);
        return (
          master.name.toUpperCase().includes(word)
          || master.yomi.includes(word)
          || master.yomi.includes(kana)
          || (translatedName ? translatedName.includes(word) : false)
        );
      });
      if (!matched) continue;
    } else {
      if (!viewTypeSet.has(master.type)) continue;
      if (isFinalOnly && !master.isFinal) continue;
      if (stock.level < minLevel || stock.level > maxLevelFilter) continue;
      if (luck < minLuck || luck > maxLuck) continue;
      if (onlyBookmarked && !bookmarkSet.has(master.id)) continue;
    }

    const row: StatusUpRowData = {
      stock,
      master,
      hp,
      luck,
      asw,
      diffBase: stock.level,
      target: 0,
      target1: 0,
      target2: 0,
      target3: 0,
      manual: 0,
      manualDiffString: '',
      nextExp: 0,
      isMaximum: false,
    };

    if (targetKey === 'asw' || targetKey === 'LoS' || targetKey === 'avoid') {
      let minVal = master.minAsw;
      let maxVal = master.maxAsw;
      if (targetKey === 'avoid') {
        minVal = master.minAvoid;
        maxVal = master.maxAvoid;
      } else if (targetKey === 'LoS') {
        minVal = master.minScout;
        maxVal = master.maxScout;
      }
      const improvement = targetKey === 'asw' ? stock.improvement.asw : 0;
      const rawValue = Ship.getStatusFromLevel(stock.level, maxVal, minVal);
      row.target = rawValue + improvement;
      row.target1 = Ship.getRequiredLevel(rawValue + 1, maxVal, minVal);
      row.target2 = Ship.getRequiredLevel(rawValue + 2, maxVal, minVal);
      row.target3 = Ship.getRequiredLevel(rawValue + 3, maxVal, minVal);
      row.manual = Ship.getRequiredLevel(manual - improvement, maxVal, minVal);
      row.isMaximum = row.target1 > maxLevel;
    } else if (isLuckMode) {
      row.diffBase = row.luck;
      if (targetKey === 'ci') {
        row.target = Ship.getCIValue(stock.level, row.luck);
        row.target1 = Ship.getRequiredLuckCI(row.target + 1, stock.level);
        row.target2 = Ship.getRequiredLuckCI(row.target + 2, stock.level);
        row.target3 = Ship.getRequiredLuckCI(row.target + 3, stock.level);
        row.manual = Ship.getRequiredLuckCI(manual, stock.level);
      } else {
        row.target = Ship.getAccuracyValue(stock.level, row.luck);
        row.target1 = Ship.getRequiredLuckAccuracy(row.target + 1, stock.level);
        row.target2 = Ship.getRequiredLuckAccuracy(row.target + 2, stock.level);
        row.target3 = Ship.getRequiredLuckAccuracy(row.target + 3, stock.level);
        row.manual = Ship.getRequiredLuckAccuracy(manual, stock.level);
      }
      row.isMaximum = row.target1 > master.maxLuck;
    } else if (targetKey === 'ci') {
      row.target = Ship.getCIValue(stock.level, row.luck);
      row.target1 = Ship.getRequiredLevelCI(row.target + 1, row.luck);
      row.target2 = Ship.getRequiredLevelCI(row.target + 2, row.luck);
      row.target3 = Ship.getRequiredLevelCI(row.target + 3, row.luck);
      row.manual = Ship.getRequiredLevelCI(manual, row.luck);
      row.isMaximum = row.target1 > maxLevel;
    } else {
      row.target = Ship.getAccuracyValue(stock.level, row.luck);
      row.target1 = Ship.getRequiredLevelAccuracy(row.target + 1, row.luck);
      row.target2 = Ship.getRequiredLevelAccuracy(row.target + 2, row.luck);
      row.target3 = Ship.getRequiredLevelAccuracy(row.target + 3, row.luck);
      row.manual = Ship.getRequiredLevelAccuracy(manual, row.luck);
      row.isMaximum = row.target1 > maxLevel;
    }

    if (row.target < minTarget || row.target > maxTarget) continue;

    if (!isLuckMode && !row.isMaximum) {
      const nextBorder = Const.LEVEL_BORDERS.find((v) => v.lv === row.target1);
      if (nextBorder) {
        row.nextExp = nextBorder.req - stock.exp;
      }
    }

    if (!isLuckMode && showEXP) {
      const b1 = Const.LEVEL_BORDERS.find((v) => v.lv === row.target1);
      row.target1 = b1 ? b1.req - stock.exp : -1;
      const b2 = Const.LEVEL_BORDERS.find((v) => v.lv === row.target2);
      row.target2 = b2 ? b2.req - stock.exp : -1;
      const b3 = Const.LEVEL_BORDERS.find((v) => v.lv === row.target3);
      row.target3 = b3 ? b3.req - stock.exp : -1;
      const bm = Const.LEVEL_BORDERS.find((v) => v.lv === row.manual);
      row.manual = bm ? bm.req - stock.exp : -1;
    }

    if (!enabledOnly || !row.isMaximum) {
      const diff = row.manual - row.diffBase;
      row.manualDiffString = diff < 0 ? `-${-diff}` : `+${diff}`;
      rows.push(row);
    }
  }

  rows.sort((a, b) => {
    if (a.master.sort !== b.master.sort) {
      return a.master.sort - b.master.sort;
    }
    return b.stock.level - a.stock.level;
  });

  return rows;
}
