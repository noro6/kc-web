import AntiAirCutIn from '@/classes/aerialCombat/antiAirCutIn';
import ShootDownInfo, { type ShootDownStatus } from '@/classes/aerialCombat/shootDownInfo';
import Const, { CELL_TYPE, SHIP_TYPE } from '@/classes/const';
import type CellMaster from '@/classes/enemy/cellMaster';
import Enemy from '@/classes/enemy/enemy';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import Ship from '@/classes/fleet/ship';
import type ShipFilter from '@/classes/fleet/shipFilter';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipValidation from '@/classes/fleet/shipValidation';
import type { MasterMap, MasterWorld } from '@/classes/interfaces/master';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';
import Quest, { type QuestRequireBattle } from '@/classes/quest';

export const EXTRA_TAB_IDS = [
  'ships',
  'items',
  'asw-calculator',
  'quest',
  'habitat',
  'aa-ranking',
] as const;

export type ExtraTabId = (typeof EXTRA_TAB_IDS)[number];

export function isExtraTabId(value: unknown): value is ExtraTabId {
  return typeof value === 'string' && (EXTRA_TAB_IDS as readonly string[]).includes(value);
}

/**
 * `/extra` の初期タブを解決する（query.tab 優先、旧ハッシュ末尾互換）
 */
export function resolveExtraTab(queryTab: unknown, locationHash: string): ExtraTabId {
  if (isExtraTabId(queryTab)) return queryTab;
  const normalizedHash = locationHash || '';
  for (let i = 0; i < EXTRA_TAB_IDS.length; i += 1) {
    const id = EXTRA_TAB_IDS[i];
    if (normalizedHash.endsWith(id)) return id;
  }
  return 'ships';
}

export interface NumericStatRange {
  max: number;
  min: number;
  maxCount: number;
  minCount: number;
}

export function buildNumericStatRanges<T>(
  rows: readonly T[],
  keys: readonly (keyof T & string)[],
): Record<string, NumericStatRange> {
  const ranges: Record<string, NumericStatRange> = {};
  for (let k = 0; k < keys.length; k += 1) {
    const key = keys[k];
    let maxValue = 0;
    let minValue = Number.POSITIVE_INFINITY;
    let maxCount = 0;
    let minCount = 0;
    for (let i = 0; i < rows.length; i += 1) {
      const value = Number(rows[i][key]) || 0;
      if (value > maxValue) {
        maxValue = value;
        maxCount = 1;
      } else if (value === maxValue) {
        maxCount += 1;
      }
      if (value < minValue) {
        minValue = value;
        minCount = 1;
      } else if (value === minValue) {
        minCount += 1;
      }
    }
    ranges[key] = {
      max: maxValue,
      min: Number.isFinite(minValue) ? minValue : 0,
      maxCount,
      minCount,
    };
  }
  return ranges;
}

export function isPeakStat(
  range: NumericStatRange | undefined,
  value: number,
  lowerBetter = false,
  requirePositive = false,
): boolean {
  if (!range || range.max === range.min) return false;
  if (requirePositive && value <= 0) return false;
  if (lowerBetter) return value === range.min && range.minCount <= 4;
  return value === range.max && range.maxCount <= 4;
}

export function calcStatMeterPercent(range: NumericStatRange | undefined, value: number): number {
  const peak = range ? range.max : 0;
  if (!peak || value <= 0) return 0;
  return Math.min(100, Math.round((value / peak) * 100));
}

// ============================================================
// ShipMasterList
// ============================================================

export interface ShipMasterVisibleFilters {
  midgetSubmarine: boolean;
  spBomber: boolean;
  fighter: boolean;
  armor: boolean;
  commander: boolean;
}

export function getShipMasterVisibleFilters(
  selectedTypeIndices: readonly number[],
  totalTypeCount: number,
): ShipMasterVisibleFilters {
  const isAll = selectedTypeIndices.length === totalTypeCount;
  if (isAll) {
    return {
      midgetSubmarine: true,
      spBomber: true,
      fighter: true,
      armor: true,
      commander: true,
    };
  }

  const types = Const.SHIP_TYPES_ALT
    .filter((_, i) => selectedTypeIndices.includes(i))
    .flatMap((v) => v.types);

  return {
    midgetSubmarine: types.some((type) => ([SHIP_TYPE.CL, SHIP_TYPE.CAV, SHIP_TYPE.AV] as number[]).includes(type)),
    spBomber: types.some((type) => ([SHIP_TYPE.CL, SHIP_TYPE.CA, SHIP_TYPE.FBB, SHIP_TYPE.BB, SHIP_TYPE.BBB] as number[]).includes(type)),
    fighter: types.some((type) => ([SHIP_TYPE.CL, SHIP_TYPE.CA, SHIP_TYPE.FBB, SHIP_TYPE.BB, SHIP_TYPE.BBB] as number[]).includes(type)),
    armor: types.some((type) => ([SHIP_TYPE.DD, SHIP_TYPE.CL, SHIP_TYPE.AO_2] as number[]).includes(type)),
    commander: types.some((type) => ([SHIP_TYPE.DD, SHIP_TYPE.AO_2] as number[]).includes(type)),
  };
}

export interface FilterMasterShipsParams {
  allShips: readonly ShipMaster[];
  allItems: readonly ItemMaster[];
  selectedTypeIndices: readonly number[];
  shipFilter: ShipFilter;
  keyword: string;
  getShipDisplayName?: (ship: ShipMaster) => string;
}

export function filterMasterShips(params: FilterMasterShipsParams): ShipMaster[] {
  const { allShips, allItems, selectedTypeIndices, shipFilter, keyword, getShipDisplayName } = params;
  const visible = getShipMasterVisibleFilters(selectedTypeIndices, Const.SHIP_TYPES_ALT.length);

  const types = Const.SHIP_TYPES_ALT
    .filter((_, i) => selectedTypeIndices.includes(i))
    .flatMap((v) => v.types);

  let forbiddenNationalities: number[] = [];
  const notSelectedNationalFilters = shipFilter.nationalities
    .filter((v) => !v.isChecked)
    .map((v) => v.filter);
  for (let i = 0; i < notSelectedNationalFilters.length; i += 1) {
    forbiddenNationalities = forbiddenNationalities.concat(notSelectedNationalFilters[i]);
  }
  const withoutJapan = shipFilter.nationalities
    .filter((v) => !v.isChecked)
    .map((v) => v.value)
    .includes(0);

  let ships: ShipMaster[] = [];
  for (let i = 0; i < allShips.length; i += 1) {
    const ship = allShips[i];
    if (!types.includes(ship.type)) continue;

    const isInitial = ship.version === 0;
    const isIntermediate = ship.version > 0 && !ship.isFinal;
    const isFinal = ship.version > 0 && ship.isFinal;
    if (
      (!shipFilter.includeInitial && isInitial)
      || (!shipFilter.includeIntermediate && isIntermediate)
      || (!shipFilter.includeFinal && isFinal)
    ) {
      continue;
    }

    if (shipFilter.slotCount5 && ship.slotCount < 5) continue;
    if (shipFilter.slotCount4 && ship.slotCount < 4) continue;
    if (shipFilter.slotCount3 && ship.slotCount < 3) continue;
    if (shipFilter.slotCount2 && ship.slotCount < 2) continue;

    if (
      (!shipFilter.HPIs4n && ship.hp % 4 === 0)
      || (!shipFilter.HPIs4n1 && ship.hp % 4 === 3)
      || (!shipFilter.HPIs4n2 && ship.hp % 4 === 2)
      || (!shipFilter.HPIs4n3 && ship.hp % 4 === 1)
    ) {
      continue;
    }

    if (forbiddenNationalities.includes(ship.type2) || (withoutJapan && Const.JPN.includes(ship.type2))) continue;
    if (!shipFilter.includeFast && ship.speed === 10) continue;
    if (!shipFilter.includeSlow && ship.speed === 5) continue;
    if (!shipFilter.includeRange1 && ship.range === 1) continue;
    if (!shipFilter.includeRange2 && ship.range === 2) continue;
    if (!shipFilter.includeRange3 && ship.range === 3) continue;
    if (!shipFilter.includeRange4 && ship.range === 4) continue;

    ships.push(ship);
  }

  const filterByItem = (argShips: ShipMaster[], itemIds: number[], isNg = false, isEx = false): ShipMaster[] => {
    const items = allItems.filter((v) => itemIds.includes(v.id));
    if (!items.length) return argShips;
    const slot = isEx ? Const.EXPAND_SLOT_INDEX : -1;
    if (isNg) return argShips.filter((v) => v.slotCount && items.every((item) => !ShipValidation.isValidItem(v, item, slot, 10)));
    return argShips.filter((v) => v.slotCount && items.some((item) => ShipValidation.isValidItem(v, item, slot, 10)));
  };

  if (shipFilter.landingCraftOK) ships = filterByItem(ships, [68]);
  else if (shipFilter.landingCraftNG) ships = filterByItem(ships, [68], true);

  if (shipFilter.tankOK) ships = filterByItem(ships, [167]);
  else if (shipFilter.tankNG) ships = filterByItem(ships, [167], true);

  if (visible.commander) {
    if (shipFilter.commanderOK) ships = filterByItem(ships, [107]);
    else if (shipFilter.commanderNG) ships = filterByItem(ships, [107], true);
  }
  if (visible.armor) {
    if (shipFilter.armorOK) ships = filterByItem(ships, [72, 73]);
    else if (shipFilter.armorNG) ships = filterByItem(ships, [72, 73], true);
  }
  if (visible.spBomber) {
    if (shipFilter.spBomberOK) ships = filterByItem(ships, [194, 367]);
    else if (shipFilter.spBomberNG) ships = filterByItem(ships, [194, 367], true);
  }
  if (visible.fighter) {
    if (shipFilter.fighterOK) ships = filterByItem(ships, [19, 165]);
    else if (shipFilter.fighterNG) ships = filterByItem(ships, [19, 165], true);
  }
  if (shipFilter.midgetSubmarineOK && visible.midgetSubmarine) {
    ships = filterByItem(ships, [41]);
  }
  if (shipFilter.largeSearchlightOK) {
    ships = filterByItem(ships, [140]);
  }

  if (shipFilter.canEquip13RadarOnly) ships = filterByItem(ships, [27, 106], false, true);
  if (shipFilter.canEquip22RadarOnly) ships = filterByItem(ships, [28, 517], false, true);
  if (shipFilter.canEquipMastRadarOnly) ships = filterByItem(ships, [506], false, true);
  if (shipFilter.canEquipRadarOnly) ships = filterByItem(ships, [30, 124, 142, 410, 460, 527, 528], false, true);
  if (shipFilter.canEquipExSmallGunOnly) ships = filterByItem(ships, [379], false, true);
  if (shipFilter.canEquipExSubGunOnly) ships = filterByItem(ships, [220, 275, 524], false, true);
  if (shipFilter.canEquipExCommanderOnly) ships = filterByItem(ships, [107, 272, 413], false, true);
  if (shipFilter.canEquipExTankOnly) ships = filterByItem(ships, [167, 525, 526], false, true);
  if (shipFilter.canEquipExArmorOnly) ships = filterByItem(ships, [72, 73, 268], false, true);
  if (shipFilter.canEquipExDepthChargeOnly) ships = filterByItem(ships, [226, 227], false, true);

  ships.sort((a, b) => a.sort - b.sort);

  const kw = keyword.trim().toLowerCase();
  if (!kw) return ships;
  return ships.filter((ship) => {
    const display = getShipDisplayName ? getShipDisplayName(ship) : ship.name;
    return `${ship.id} ${ship.name} ${display}`.toLowerCase().includes(kw);
  });
}

// ============================================================
// ShipStatusCompare
// ============================================================

export interface CompareDisplayStatus {
  hp: number;
  firePower: number;
  armor: number;
  torpedo: number;
  night: number;
  antiAir: number;
  asw: number;
  LoS: number;
  avoid: number;
  luck: number;
  fuel: number;
  ammo: number;
  slot1: number;
  slot2: number;
  slot3: number;
  slot4: number;
  slot5: number;
}

export interface CompareCell {
  text: string;
  bar: number;
  best: boolean;
  worst: boolean;
  mid: boolean;
  tone: '' | 'up' | 'down' | 'flat';
}

export interface NumberCompareRow {
  key: keyof CompareDisplayStatus;
  label: string;
  kind: 'number';
  lowerBetter?: boolean;
  value: (ship: Ship) => number;
  missing?: (ship: Ship) => boolean;
}

export interface TextCompareRow {
  key: string;
  label: string;
  kind: 'text';
  value: (ship: Ship) => string;
}

export type CompareRow = NumberCompareRow | TextCompareRow;

export interface CompareSection {
  label: string;
  rows: {
    key: string;
    label: string;
    kind: 'number' | 'text';
    lowerBetter: boolean;
    cells: CompareCell[];
  }[];
}

export function createEmptyCompareStatus(): CompareDisplayStatus {
  return {
    hp: 0,
    firePower: 0,
    armor: 0,
    torpedo: 0,
    night: 0,
    antiAir: 0,
    asw: 0,
    LoS: 0,
    avoid: 0,
    luck: 0,
    fuel: 0,
    ammo: 0,
    slot1: 0,
    slot2: 0,
    slot3: 0,
    slot4: 0,
    slot5: 0,
  };
}

export function packCompareShips(ships: readonly Ship[], size = 6): Ship[] {
  const filled = ships.filter((ship) => !ship.isEmpty).slice(0, size);
  while (filled.length < size) filled.push(new Ship());
  return filled;
}

export function computeCompareExtremes(ships: readonly Ship[]): {
  maxStatuses: CompareDisplayStatus;
  minStatuses: CompareDisplayStatus;
} {
  const maxStatuses = createEmptyCompareStatus();
  const minStatuses = createEmptyCompareStatus();
  const targets = ships.filter((v) => !v.isEmpty);
  if (!targets.length) {
    return { maxStatuses, minStatuses };
  }

  const maxOf = (vals: number[]) => Math.max(...vals);
  const minOf = (vals: number[]) => Math.min(...vals);

  maxStatuses.hp = maxOf(targets.map((v) => v.displayStatus.HP));
  maxStatuses.firePower = maxOf(targets.map((v) => v.displayStatus.firePower));
  maxStatuses.armor = maxOf(targets.map((v) => v.displayStatus.armor));
  maxStatuses.torpedo = maxOf(targets.map((v) => v.displayStatus.torpedo));
  maxStatuses.night = maxOf(targets.map((v) => v.nightBattleFirePower));
  maxStatuses.antiAir = maxOf(targets.map((v) => v.displayStatus.antiAir));
  maxStatuses.asw = maxOf(targets.map((v) => v.displayStatus.asw));
  maxStatuses.LoS = maxOf(targets.map((v) => v.displayStatus.LoS));
  maxStatuses.avoid = maxOf(targets.map((v) => v.displayStatus.avoid));
  maxStatuses.luck = maxOf(targets.map((v) => v.displayStatus.luck));
  // 燃料・弾薬は少ない方が良い
  maxStatuses.fuel = minOf(targets.map((v) => v.fuel));
  maxStatuses.ammo = minOf(targets.map((v) => v.ammo));
  maxStatuses.slot1 = maxOf(targets.map((v) => v.slots[0] ?? 0));
  maxStatuses.slot2 = maxOf(targets.map((v) => v.slots[1] ?? 0));
  maxStatuses.slot3 = maxOf(targets.map((v) => v.slots[2] ?? 0));
  maxStatuses.slot4 = maxOf(targets.map((v) => v.slots[3] ?? 0));
  maxStatuses.slot5 = maxOf(targets.map((v) => v.slots[4] ?? 0));

  minStatuses.hp = minOf(targets.map((v) => v.displayStatus.HP));
  minStatuses.firePower = minOf(targets.map((v) => v.displayStatus.firePower));
  minStatuses.armor = minOf(targets.map((v) => v.displayStatus.armor));
  minStatuses.torpedo = minOf(targets.map((v) => v.displayStatus.torpedo));
  minStatuses.night = minOf(targets.map((v) => v.nightBattleFirePower));
  minStatuses.antiAir = minOf(targets.map((v) => v.displayStatus.antiAir));
  minStatuses.asw = minOf(targets.map((v) => v.displayStatus.asw));
  minStatuses.LoS = minOf(targets.map((v) => v.displayStatus.LoS));
  minStatuses.avoid = minOf(targets.map((v) => v.displayStatus.avoid));
  minStatuses.luck = minOf(targets.map((v) => v.displayStatus.luck));
  minStatuses.fuel = maxOf(targets.map((v) => v.fuel));
  minStatuses.ammo = maxOf(targets.map((v) => v.ammo));
  minStatuses.slot1 = minOf(targets.map((v) => v.slots[0] ?? 0));
  minStatuses.slot2 = minOf(targets.map((v) => v.slots[1] ?? 0));
  minStatuses.slot3 = minOf(targets.map((v) => v.slots[2] ?? 0));
  minStatuses.slot4 = minOf(targets.map((v) => v.slots[3] ?? 0));
  minStatuses.slot5 = minOf(targets.map((v) => v.slots[4] ?? 0));

  return { maxStatuses, minStatuses };
}

function formatCompareDiff(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `${value}`;
  return '±0';
}

export function formatSpeedLabel(value: number, t: (key: string) => string): string {
  if (value <= 5) return t('Fleet.低速');
  if (value <= 10) return t('Fleet.高速');
  if (value <= 15) return t('Fleet.高速+');
  return t('Fleet.最速');
}

export function decorateCompareCell(
  row: CompareRow,
  ship: Ship,
  index: number,
  ships: readonly Ship[],
  maxStatuses: CompareDisplayStatus,
  minStatuses: CompareDisplayStatus,
  isDiffMode: boolean,
): CompareCell {
  if (ship.isEmpty) {
    return { text: '-', bar: 0, best: false, worst: false, mid: false, tone: '' };
  }
  if (row.kind === 'text') {
    return { text: row.value(ship), bar: 0, best: false, worst: false, mid: false, tone: '' };
  }
  const missing = row.missing ? row.missing(ship) : false;
  const value = missing ? 0 : row.value(ship);
  const bestValue = maxStatuses[row.key];
  const worstValue = minStatuses[row.key];
  const base = ships[0];
  const filledCount = ships.filter((v) => !v.isEmpty).length;
  const useDiff = isDiffMode && index > 0 && base && !base.isEmpty;
  if (missing && !useDiff) {
    return { text: '-', bar: 0, best: false, worst: false, mid: false, tone: '' };
  }
  const clearGap = filledCount >= 2 && !missing && bestValue !== worstValue;
  const slotPeak = Math.max(
    maxStatuses.slot1,
    maxStatuses.slot2,
    maxStatuses.slot3,
    maxStatuses.slot4,
    maxStatuses.slot5,
  );
  let peak = bestValue;
  if (String(row.key).startsWith('slot')) peak = slotPeak;
  else if (row.lowerBetter) peak = worstValue;
  const bar = filledCount >= 2 && !missing && peak > 0 ? Math.round((value / peak) * 100) : 0;
  let text = `${value}`;
  let tone: CompareCell['tone'] = '';
  if (useDiff) {
    const baseMissing = row.missing ? row.missing(base) : false;
    const baseValue = baseMissing ? 0 : row.value(base);
    const delta = value - baseValue;
    text = formatCompareDiff(delta);
    if (delta === 0) tone = 'flat';
    else if (clearGap && delta > 0) tone = row.lowerBetter ? 'down' : 'up';
    else if (clearGap && delta < 0) tone = row.lowerBetter ? 'up' : 'down';
  }
  const best = clearGap && value === bestValue;
  const worst = clearGap && value === worstValue;
  return {
    text,
    bar,
    best,
    worst,
    mid: clearGap && !best && !worst,
    tone,
  };
}

export function buildCompareBoard(
  ships: readonly Ship[],
  isDiffMode: boolean,
  t: (key: string) => string,
  rangeText: readonly string[],
): CompareSection[] {
  const { maxStatuses, minStatuses } = computeCompareExtremes(ships);
  const numberRow = (
    key: keyof CompareDisplayStatus,
    label: string,
    value: (ship: Ship) => number,
    options?: { lowerBetter?: boolean; missing?: (ship: Ship) => boolean },
  ): NumberCompareRow => ({
    key,
    label,
    kind: 'number',
    lowerBetter: options?.lowerBetter,
    value,
    missing: options?.missing,
  });

  const slots: CompareRow[] = [1, 2, 3, 4, 5].map((slot) => numberRow(
    `slot${slot}` as keyof CompareDisplayStatus,
    `${t('Fleet.搭載')}${slot}`,
    (ship) => ship.slots[slot - 1] ?? 0,
    { missing: (ship) => !(ship.slots[slot - 1] >= 0) },
  ));

  const sections: { label: string; rows: CompareRow[] }[] = [
    {
      label: t('Fleet.ステータス'),
      rows: [
        numberRow('hp', t('Common.耐久'), (ship) => ship.displayStatus.HP),
        numberRow('firePower', t('Common.火力'), (ship) => ship.displayStatus.firePower),
        numberRow('armor', t('Common.装甲'), (ship) => ship.displayStatus.armor),
        numberRow('torpedo', t('Common.雷装'), (ship) => ship.displayStatus.torpedo),
        numberRow('night', t('Common.夜戦火力'), (ship) => ship.nightBattleFirePower),
        numberRow('antiAir', t('Common.対空'), (ship) => ship.displayStatus.antiAir),
        numberRow('asw', t('Common.対潜'), (ship) => ship.displayStatus.asw),
        numberRow('LoS', t('Common.索敵'), (ship) => ship.displayStatus.LoS),
        numberRow('avoid', t('Common.回避'), (ship) => ship.displayStatus.avoid),
        numberRow('luck', t('Common.運'), (ship) => ship.displayStatus.luck),
        {
          key: 'range',
          label: t('Common.射程'),
          kind: 'text',
          value: (ship) => (ship.data.range ? t(`Common.${rangeText[ship.displayStatus.range]}`) : '-'),
        },
        {
          key: 'speed',
          label: t('Common.速力'),
          kind: 'text',
          value: (ship) => formatSpeedLabel(ship.speed, t),
        },
        numberRow('fuel', t('Common.燃料'), (ship) => ship.fuel, { lowerBetter: true }),
        numberRow('ammo', t('Common.弾薬'), (ship) => ship.ammo, { lowerBetter: true }),
      ],
    },
    {
      label: t('Fleet.搭載数'),
      rows: slots,
    },
  ];

  const filled = ships.filter((ship) => !ship.isEmpty);
  return sections
    .map((section) => ({
      label: section.label,
      rows: section.rows
        .filter((row) => {
          if (row.kind !== 'number' || !row.missing) return true;
          const { missing } = row;
          return filled.some((ship) => !missing(ship));
        })
        .map((row) => ({
          key: row.key,
          label: row.label,
          kind: row.kind,
          lowerBetter: row.kind === 'number' && !!row.lowerBetter,
          cells: ships.map((ship, index) => decorateCompareCell(
            row,
            ship,
            index,
            ships,
            maxStatuses,
            minStatuses,
            isDiffMode,
          )),
        })),
    }))
    .filter((section) => section.rows.length > 0);
}

// ============================================================
// ItemMasterList
// ============================================================

export interface FilterMasterItemsParams {
  baseItems: readonly ItemMaster[];
  selectedTypeIds: readonly number[];
  isEnemyMode: boolean;
  isStockOnly: boolean;
  itemStock: readonly ItemStock[];
  keyword: string;
  getItemDisplayName?: (item: ItemMaster) => string;
}

export function filterMasterItems(params: FilterMasterItemsParams): ItemMaster[] {
  const {
    baseItems,
    selectedTypeIds,
    isEnemyMode,
    isStockOnly,
    itemStock,
    keyword,
    getItemDisplayName,
  } = params;

  const allowedApiTypes = Const.ITEM_TYPES_ALT
    .filter((v) => selectedTypeIds.includes(v.id))
    .flatMap((v) => v.types);
  const stockIdSet = isStockOnly ? new Set(itemStock.map((v) => v.id)) : null;

  const items: ItemMaster[] = [];
  for (let i = 0; i < baseItems.length; i += 1) {
    const item = baseItems[i];
    if (!allowedApiTypes.includes(item.apiTypeId)) continue;
    if ((!isEnemyMode && item.isEnemyItem) || (isEnemyMode && !item.isEnemyItem)) continue;
    if (stockIdSet && !stockIdSet.has(item.id)) continue;
    items.push(item);
  }

  items.sort((a, b) => a.id - b.id);

  const kw = keyword.trim().toLowerCase();
  if (!kw) return items;
  return items.filter((item) => {
    const display = getItemDisplayName ? getItemDisplayName(item) : item.name;
    return `${item.id} ${item.name} ${display}`.toLowerCase().includes(kw);
  });
}

export function getAntiAirResistItems(allItems: readonly ItemMaster[]): ItemMaster[] {
  return allItems
    .filter((v) => v.avoidId > 0)
    .slice()
    .sort((a, b) => {
      if (a.apiTypeId === b.apiTypeId) {
        return a.avoidId - b.avoidId;
      }
      return a.apiTypeId - b.apiTypeId;
    });
}

// ============================================================
// RequiredAswCalculator
// ============================================================

export interface OpeningAswGate {
  value: number | null;
  open: boolean;
  mode: 'always' | 'value' | 'gear' | 'none';
}

export function evaluateOpeningAswGate(ship: Ship): OpeningAswGate {
  const { data } = ship;
  if (!data.id) return { value: null, open: false, mode: 'none' };
  if (data.minAsw >= 50 && !data.isCV && !data.isBB) {
    return { value: null, open: true, mode: 'always' };
  }

  const items = ship.items.concat(ship.exItem);
  const hasSonar = items.some((v) => v.data.apiTypeId === 14 || v.data.apiTypeId === 40);
  const { type } = data;

  if (type === SHIP_TYPE.DE) {
    const lines: number[] = [];
    if (ship.itemAsw >= 4) lines.push(75);
    if (hasSonar) lines.push(60);
    if (lines.length) return { value: Math.min(...lines), open: true, mode: 'value' };
    return { value: null, open: false, mode: 'gear' };
  }

  if (data.id === 717) {
    const hasAttacker = items.some((v) => v.data.isAttacker);
    const hasAswAttack = items.some((v) => (v.data.isAttacker && v.data.asw >= 1) || v.data.isAswPlane);
    if (hasAttacker && hasSonar && hasAswAttack) return { value: 100, open: true, mode: 'value' };
    if (!hasAttacker && hasSonar) return { value: 100, open: true, mode: 'value' };
    return { value: 100, open: false, mode: 'value' };
  }

  if (
    type === SHIP_TYPE.DD
    || type === SHIP_TYPE.CL
    || type === SHIP_TYPE.CLT
    || type === SHIP_TYPE.CT
    || type === SHIP_TYPE.AO
    || type === SHIP_TYPE.AO_2
  ) {
    return { value: 100, open: hasSonar, mode: 'value' };
  }

  if ((data.type2 === 76 && data.name.indexOf('改') >= 0) || data.id === 646) {
    return { value: null, open: ship.enabledTSBK, mode: 'gear' };
  }

  if (type === SHIP_TYPE.CVL) {
    if (data.id === 508 || data.id === 509) return { value: null, open: false, mode: 'none' };
    const hasAswPlane = items.some((v) => v.fullSlot && v.data.isAswPlane);
    const hasEmptyAswPlane = items.some((v) => v.fullSlot === 0 && v.data.isAswPlane);
    const hasAswAttacker = items.some((v) => v.data.isAttacker && v.data.asw >= 1);
    const hasStrongAttacker = items.some((v) => v.data.apiTypeId === 8 && v.data.asw >= 7);
    const hasLoadedAttacker = items.some((v) => v.data.isAttacker && v.data.asw && v.fullSlot);
    const planeRoute = hasAswPlane || hasStrongAttacker || (hasEmptyAswPlane && hasLoadedAttacker);
    const lines: number[] = [];
    if (hasSonar && (hasAswPlane || hasAswAttacker)) lines.push(100);
    if (planeRoute) lines.push(65);
    if (hasSonar && planeRoute) lines.push(50);
    if (lines.length) return { value: Math.min(...lines), open: true, mode: 'value' };
    return { value: null, open: false, mode: 'gear' };
  }

  if (data.id === 554) return { value: null, open: ship.enabledTSBK, mode: 'gear' };

  if (data.id === 411 || data.id === 412) {
    const ready = hasSonar && items.some((v) => v.data.apiTypeId === 11 || v.data.apiTypeId === 15 || v.data.isAswPlane);
    return { value: 100, open: ready, mode: 'value' };
  }

  if (type === SHIP_TYPE.BBV || type === SHIP_TYPE.LHA) {
    const ready = hasSonar && items.some((v) => (v.data.isAttacker && v.data.asw >= 1) || v.data.isAswPlane);
    return { value: 100, open: ready, mode: 'value' };
  }

  return { value: null, open: false, mode: 'none' };
}

export interface AswTargetRow {
  targetAsw: number;
  missingAsw: number;
  requiredLevel: number;
  requiredExp: number;
}

export function calculateAswTargetRows(
  ship: Ship,
  level: number,
  targetValues: readonly number[],
): AswTargetRow[] {
  const minAsw = ship.data.minAsw;
  const maxAsw = ship.data.maxAsw;
  const aswWithoutStatus = ship.displayStatus.asw - Ship.getStatusFromLevel(level, maxAsw, minAsw);
  const levelInfo = Const.LEVEL_BORDERS.find((v) => v.lv === level);

  return targetValues.map((raw) => {
    const num = Number.isFinite(raw) ? raw : 0;
    const targetAsw = Math.max(Math.min(Math.round(num), 200), 0);
    const missingAsw = Math.max(targetAsw - ship.displayStatus.asw, 0);
    let requiredLevel = 0;
    let requiredExp = 0;

    if (targetAsw && ship.data.id && targetAsw >= minAsw) {
      requiredLevel = Ship.getRequiredLevel(targetAsw - aswWithoutStatus, maxAsw, minAsw);
      if (requiredLevel > level) {
        const targetLevelInfo = Const.LEVEL_BORDERS.find((v) => v.lv === requiredLevel);
        if (targetLevelInfo) {
          requiredExp = targetLevelInfo.req - (levelInfo ? levelInfo.req : 0);
        }
      }
    }

    return {
      targetAsw,
      missingAsw,
      requiredLevel,
      requiredExp,
    };
  });
}

export interface LevelGrowthRow {
  level: number;
  requiredExp: number;
  asw: number;
  scout: number;
  avoid: number;
  aswUp: boolean;
  scoutUp: boolean;
  avoidUp: boolean;
}

export function buildLevelGrowthRows(
  shipMaster: ShipMaster,
  currentLevel: number,
  maxLevel: number = Const.MAX_LEVEL,
): LevelGrowthRow[] {
  const levelInfo = Const.LEVEL_BORDERS.find((v) => v.lv === currentLevel);
  const rows: LevelGrowthRow[] = [];

  for (let lv = maxLevel; lv > 0; lv -= 1) {
    const asw = Ship.getStatusFromLevel(lv, shipMaster.maxAsw, shipMaster.minAsw);
    const scout = Ship.getStatusFromLevel(lv, shipMaster.maxScout, shipMaster.minScout);
    const avoid = Ship.getStatusFromLevel(lv, shipMaster.maxAvoid, shipMaster.minAvoid);

    const prevAsw = lv > 1 ? Ship.getStatusFromLevel(lv - 1, shipMaster.maxAsw, shipMaster.minAsw) : asw;
    const prevScout = lv > 1 ? Ship.getStatusFromLevel(lv - 1, shipMaster.maxScout, shipMaster.minScout) : scout;
    const prevAvoid = lv > 1 ? Ship.getStatusFromLevel(lv - 1, shipMaster.maxAvoid, shipMaster.minAvoid) : avoid;

    let requiredExp = 0;
    if (currentLevel < lv && levelInfo) {
      const targetLevelInfo = Const.LEVEL_BORDERS.find((v) => v.lv === lv);
      requiredExp = targetLevelInfo ? targetLevelInfo.req - levelInfo.req : 0;
    }

    rows.push({
      level: lv,
      requiredExp,
      asw,
      scout,
      avoid,
      aswUp: lv > 1 && asw !== prevAsw,
      scoutUp: lv > 1 && scout !== prevScout,
      avoidUp: lv > 1 && avoid !== prevAvoid,
    });
  }

  return rows;
}

// ============================================================
// QuestManager
// ============================================================

export interface QuestDeadlineView {
  text: string;
  kind: 'ok' | 'soon' | 'expired';
}

export interface QuestDeadlineFormatters {
  days: (days: number) => string;
  oneDay: () => string;
  expired: () => string;
}

export interface QuestRequireGroup {
  area: string;
  rank: string;
  items: QuestRequireBattle[];
}

export function groupQuestRequires(requires: readonly QuestRequireBattle[]): QuestRequireGroup[] {
  const groups: QuestRequireGroup[] = [];
  for (let i = 0; i < requires.length; i += 1) {
    const req = requires[i];
    const last = groups[groups.length - 1];
    if (last && last.area === req.area && last.rank === req.rank) {
      last.items.push(req);
    } else {
      groups.push({ area: req.area, rank: req.rank, items: [req] });
    }
  }
  return groups;
}

export function buildInitializedQuests(
  savedQuests: readonly Quest[],
  now: Date,
  resetAll = false,
): Quest[] {
  const quests: Quest[] = [];

  for (let i = 0; i < Const.RANKING_POINT_QUESTS.length; i += 1) {
    const master = Const.RANKING_POINT_QUESTS[i];
    const quest = new Quest();
    quest.id = master.id;
    quest.name = master.name;
    quest.type = master.type as 'Once' | 'Quarterly' | 'Yearly';
    quest.fuel = master.fuel;
    quest.ammo = master.ammo;
    quest.steel = master.steel;
    quest.bauxite = master.bauxite;
    quest.rankingPoint = master.rankingPoint;
    quest.resetMonth = master.resetMonth ?? 6;
    quest.requires = master.requires.map((r) => ({
      area: r.area,
      rank: r.rank,
      isComplete: false,
    }));

    // 全リセット時でも単発(Once)は復元を試行
    if (!resetAll || quest.type === 'Once') {
      const savedQuest = savedQuests.find((v) => v.id === quest.id);
      if (savedQuest) {
        quest.isCompleted = !!savedQuest.isCompleted;
        const savedRequires = Array.isArray(savedQuest.requires) ? savedQuest.requires : [];
        for (let j = 0; j < savedRequires.length; j += 1) {
          const savedReq = savedRequires[j];
          if (quest.requires[j]) {
            quest.requires[j].isComplete = !!savedReq.isComplete;
          } else {
            quest.requires.push({
              area: savedReq.area,
              rank: savedReq.rank,
              isComplete: !!savedReq.isComplete,
            });
          }
        }
        if (quest.isCompleted) {
          quest.completedDate = savedQuest.completedDate ?? 0;
        }
        quest.closingDateTime = savedQuest.closingDateTime ?? 0;
        quest.resetDateTime = savedQuest.resetDateTime ?? 0;
      }
    }

    const closingDateTime = Quest.getClosingDateTime(quest, now);
    const resetDateTime = Quest.getResetDateTime(quest, now);
    if (!quest.closingDateTime || closingDateTime !== quest.closingDateTime) {
      quest.closingDateTime = closingDateTime;
    }

    if (quest.type !== 'Once' && (!quest.resetDateTime || resetDateTime !== quest.resetDateTime)) {
      quest.requires = master.requires.map((r) => ({
        area: r.area,
        rank: r.rank,
        isComplete: false,
      }));
      quest.isCompleted = false;
      quest.completedDate = 0;
      quest.resetDateTime = resetDateTime;
    }

    quests.push(quest);
  }

  return quests;
}

export function evaluateQuestDeadlines(
  quests: Quest[],
  now: Date,
  formatters: QuestDeadlineFormatters,
): { deadlines: Record<string, QuestDeadlineView>; needUpdate: boolean } {
  const todayTime = now.getTime();
  let needUpdate = false;
  const deadlines: Record<string, QuestDeadlineView> = {};

  for (let i = 0; i < quests.length; i += 1) {
    const quest = quests[i];

    if (quest.resetDateTime && todayTime > quest.resetDateTime) {
      quest.isCompleted = false;
      quest.completedDate = 0;
      for (let j = 0; j < quest.requires.length; j += 1) {
        quest.requires[j].isComplete = false;
      }
      quest.closingDateTime = Quest.getClosingDateTime(quest, now);
      quest.resetDateTime = Quest.getResetDateTime(quest, now);
      needUpdate = true;
    }

    const diff = quest.closingDateTime - todayTime;
    const remainingDay = Math.floor(diff / 86400000);

    let text: string;
    if (remainingDay > 1) {
      text = formatters.days(remainingDay);
    } else if (remainingDay > 0) {
      text = formatters.oneDay();
    } else if (remainingDay === 0) {
      const calcHour = Math.floor(diff / 1000 / 60 / 60);
      const calcMin = Math.floor(diff / 1000 / 60) % 60;
      const calcSec = Math.floor(diff / 1000) % 60;
      const hour = String(calcHour).padStart(2, '0');
      const min = String(calcMin).padStart(2, '0');
      const sec = String(calcSec).padStart(2, '0');
      text = `${hour}:${min}:${sec}`;
    } else {
      text = formatters.expired();
    }

    let kind: QuestDeadlineView['kind'] = 'ok';
    if (remainingDay < 0) kind = 'expired';
    else if (remainingDay <= 1) kind = 'soon';
    deadlines[quest.id] = { text, kind };
  }

  return { deadlines, needUpdate };
}

export function serializeQuestsForCheck(quests: readonly Quest[]): string {
  return JSON.stringify(
    quests.map((q) => ({
      id: q.id,
      isCompleted: !!q.isCompleted,
      completedDate: q.completedDate ?? 0,
      closingDateTime: q.closingDateTime ?? 0,
      resetDateTime: q.resetDateTime ?? 0,
      requires: (q.requires ?? []).map((r) => !!r.isComplete),
    })),
  );
}

// ============================================================
// EnemySearcher
// ============================================================

export interface HabitatCellResult {
  area: string;
  name: string;
  detail: string;
  radius: number;
  level: number;
  node: string;
  type: number;
  data: CellMaster;
}

export interface SearchEnemyHabitatsParams {
  targetEnemyId: number;
  cells: readonly CellMaster[];
  worlds: readonly MasterWorld[];
  maps: readonly MasterMap[];
  withoutPast: boolean;
  translateDetail?: (detail: string) => string;
}

export function searchEnemyHabitats(params: SearchEnemyHabitatsParams): HabitatCellResult[] {
  const { targetEnemyId, cells, worlds, maps, withoutPast, translateDetail } = params;
  const rawEnemyId = targetEnemyId - 1500;
  if (rawEnemyId <= 0) return [];

  const hits: HabitatCellResult[] = [];
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];
    if (!cell.enemies.includes(rawEnemyId)) continue;

    const worldId = Math.floor(cell.area / 10);
    // 過去イベ除外（最新イベントでない場合はスキップ）
    if (worldId > 10 && withoutPast && worlds.findIndex((v) => v.world === worldId) > 0) {
      continue;
    }

    const world = worlds.find((v) => v.world === worldId);
    const area = maps.find((v) => v.area === cell.area);
    let name = '';
    if (world && area) {
      name = worldId < 10 ? `${world.name.substring(2)} ${area.name}` : `${world.name} ${area.name}`;
    }

    const mapNo = cell.area % 10;
    hits.push({
      area: `${worldId}-${mapNo}`,
      name,
      detail: cell.detail ? (translateDetail ? translateDetail(cell.detail) : cell.detail) : '',
      level: cell.level,
      radius: cell.radius ? cell.radius[0] : 0,
      type: cell.cellType,
      node: cell.node,
      data: cell,
    });
  }

  return hits;
}

export function buildEnemyFleetFromCell(
  cell: CellMaster,
  enemyMasters: readonly EnemyMaster[],
  itemMasters: readonly ItemMaster[],
): EnemyFleet {
  const isUnion = cell.cellType === CELL_TYPE.GRAND;
  const enemies: Enemy[] = [];
  for (let i = 0; i < cell.enemies.length; i += 1) {
    const id = cell.enemies[i] + 1500;
    enemies.push(
      Enemy.createEnemyFromMasterId(id, isUnion && i >= 6, enemyMasters as EnemyMaster[], itemMasters as ItemMaster[]),
    );
  }
  return new EnemyFleet({
    enemies,
    formation: cell.formation,
    cellType: cell.cellType,
    radius: cell.radius,
    area: cell.area,
  });
}

// ============================================================
// EnemyAARanking
// ============================================================

export interface EnemyAARankingRow {
  rank: number;
  enemy: Enemy;
  shoot: ShootDownStatus;
  enemyId: number;
  name: string;
  antiAir: number;
  antiAirWeight: number;
  rateDown: number;
  fixDown: number;
  canCutIn: boolean;
}

export function buildEnemyAARanking(
  enemyMasters: readonly EnemyMaster[],
  itemMasters: readonly ItemMaster[],
): EnemyAARankingRow[] {
  const list: { enemy: Enemy; shoot: ShootDownStatus }[] = [];
  const formation = Const.FORMATIONS[0];
  const emptyCutIn = new AntiAirCutIn();

  for (let i = 0; i < enemyMasters.length; i += 1) {
    const enemy = Enemy.createEnemyFromMasterId(
      enemyMasters[i].id,
      false,
      enemyMasters as EnemyMaster[],
      itemMasters as ItemMaster[],
    );
    const shootDownInfo = ShootDownInfo.getStage2([enemy], true, false, formation, emptyCutIn);
    list.push({ enemy, shoot: shootDownInfo[0] });
  }

  list.sort((a, b) => {
    if (a.shoot.fixDownList[0] !== b.shoot.fixDownList[0]) {
      return b.shoot.fixDownList[0] - a.shoot.fixDownList[0];
    }
    if (a.shoot.rateDownList[0] !== b.shoot.rateDownList[0]) {
      return b.shoot.rateDownList[0] - a.shoot.rateDownList[0];
    }
    return b.enemy.data.antiAir - a.enemy.data.antiAir;
  });

  return list.map((entry, idx) => ({
    rank: idx + 1,
    enemy: entry.enemy,
    shoot: entry.shoot,
    enemyId: entry.enemy.data.id,
    name: entry.enemy.data.name,
    antiAir: entry.enemy.data.antiAir,
    antiAirWeight: entry.shoot.antiAirWeightList[0] ?? 0,
    rateDown: entry.shoot.rateDownList[0] ?? 0,
    fixDown: entry.shoot.fixDownList[0] ?? 0,
    canCutIn: entry.enemy.antiAirCutIn.length > 0,
  }));
}
