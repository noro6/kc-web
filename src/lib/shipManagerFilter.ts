import groupBy from 'lodash/groupBy';
import min from 'lodash/min';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import ShipStock from '@/classes/fleet/shipStock';
import ShipValidation from '@/classes/fleet/shipValidation';
import type ItemMaster from '@/classes/item/itemMaster';

export type TriStateFilter = 'all' | 'only' | 'without';

export type ShipManualColumnKey =
  | 'fire'
  | 'torpedo'
  | 'nightBattleFirePower'
  | 'antiAir'
  | 'armor'
  | 'scout'
  | 'avoid'
  | 'fuel'
  | 'ammo'
  | 'range';

export interface ShipNationalityDef {
  readonly text: string;
  readonly value: number;
  readonly filter: readonly number[];
}

export const SHIP_MANUAL_COLUMNS: readonly { text: string; value: ShipManualColumnKey }[] = [
  { text: '火力', value: 'fire' },
  { text: '雷装', value: 'torpedo' },
  { text: '夜戦火力', value: 'nightBattleFirePower' },
  { text: '対空', value: 'antiAir' },
  { text: '装甲', value: 'armor' },
  { text: '索敵', value: 'scout' },
  { text: '回避', value: 'avoid' },
  { text: '燃料', value: 'fuel' },
  { text: '弾薬', value: 'ammo' },
  { text: '射程', value: 'range' },
];

export const SHIP_NATIONALITIES: readonly ShipNationalityDef[] = [
  { text: '日本', value: 0, filter: [] },
  { text: 'アメリカ', value: 1, filter: Const.USA },
  { text: 'イタリア', value: 2, filter: Const.ITA },
  { text: 'イギリス', value: 3, filter: Const.GBR },
  { text: 'ドイツ', value: 4, filter: Const.DEU },
  { text: 'フランス', value: 5, filter: Const.FRA },
  { text: 'ソ連', value: 6, filter: Const.RUS },
  {
    text: 'その他',
    value: 7,
    filter: Const.AUS.concat(Const.SWE).concat(Const.NLD).concat(Const.NOR).concat(Const.THA),
  },
];

export interface ShipManagerFilterState {
  searchWord: string;
  onlyStock: boolean;
  onlyNoStock: boolean;
  onlyBookmarked: boolean;
  onlyMarriage: boolean;
  exSlotFilter: TriStateFilter;
  slotExpandedFilter: TriStateFilter;
  daihatsuFilter: TriStateFilter;
  tankFilter: TriStateFilter;
  includeInitial: boolean;
  includeIntermediate: boolean;
  includeFinal: boolean;
  phase1: boolean;
  phase2: boolean;
  levelRange: [number, number];
  luckRange: [number, number];
  luckImpRange: [number, number];
  aswRange: [number, number];
  aswImpRange: [number, number];
  addHP0: boolean;
  addHP1: boolean;
  addHP2: boolean;
  HPIs4n1: boolean;
  HPIs4n2: boolean;
  HPIs4n3: boolean;
  HPIs4n: boolean;
  includeFast: boolean;
  includeSlow: boolean;
  selectedTypeIndices: number[];
  selectedNationalityValues: number[];
  selectedAreas: number[];
  visibleNoArea: boolean;
}

export interface ShipRowData {
  count: number;
  ship: ShipMaster;
  stockData: ShipStock;
  level: number;
  hp: number;
  impHP: number;
  luck: number;
  impLuck: number;
  asw: number;
  impAsw: number;
  accuracy: number;
  avoid: number;
  ci: number;
  manualValue: number;
  spEffectItemId: number;
  slots: number[];
  expandedSlotTotal: number;
  expandedSlotDiffs: number[];
}

export interface AltShipRowData {
  master: ShipMaster;
  count: number;
  detail: ShipRowData[];
}

export interface AltShipTypeGroup {
  typeName: string;
  rows: AltShipRowData[][];
}

const PHASE1_SPECIAL_IDS = new Set([
  551, 552, 553, 555, 556, 557, 558, 560, 561, 565, 566, 567, 568, 605, 606, 678, 679, 680, 681, 685,
]);

const PHASE2_SPECIAL_IDS = new Set([
  299, 378, 379, 381, 382, 501, 502, 506, 507, 514, 520, 522, 527, 528, 533, 534, 536, 538,
]);

export function createDefaultShipManagerFilter(maxAreas: number): ShipManagerFilterState {
  const selectedAreas: number[] = [];
  for (let area = 1; area <= maxAreas; area += 1) {
    selectedAreas.push(area);
  }
  return {
    searchWord: '',
    onlyStock: false,
    onlyNoStock: false,
    onlyBookmarked: false,
    onlyMarriage: false,
    exSlotFilter: 'all',
    slotExpandedFilter: 'all',
    daihatsuFilter: 'all',
    tankFilter: 'all',
    includeInitial: true,
    includeIntermediate: true,
    includeFinal: true,
    phase1: true,
    phase2: true,
    levelRange: [1, Const.MAX_LEVEL],
    luckRange: [1, 200],
    luckImpRange: [0, 100],
    aswRange: [0, 200],
    aswImpRange: [0, 9],
    addHP0: true,
    addHP1: true,
    addHP2: true,
    HPIs4n1: true,
    HPIs4n2: true,
    HPIs4n3: true,
    HPIs4n: true,
    includeFast: true,
    includeSlow: true,
    selectedTypeIndices: Const.SHIP_TYPES_ALT.map((_, idx) => idx),
    selectedNationalityValues: SHIP_NATIONALITIES.map((n) => n.value),
    selectedAreas,
    visibleNoArea: true,
  };
}

export function hasActiveShipManagerFilter(
  filter: ShipManagerFilterState,
  maxAreas: number,
): boolean {
  if (filter.searchWord.trim()) return true;
  if (
    filter.onlyStock
    || filter.onlyNoStock
    || filter.onlyBookmarked
    || filter.onlyMarriage
  ) {
    return true;
  }
  if (
    filter.exSlotFilter !== 'all'
    || filter.slotExpandedFilter !== 'all'
    || filter.daihatsuFilter !== 'all'
    || filter.tankFilter !== 'all'
  ) {
    return true;
  }
  if (!filter.includeInitial || !filter.includeIntermediate || !filter.includeFinal) return true;
  if (!filter.phase1 || !filter.phase2) return true;
  if (filter.levelRange[0] !== 1 || filter.levelRange[1] !== Const.MAX_LEVEL) return true;
  if (filter.luckRange[0] !== 1 || filter.luckRange[1] !== 200) return true;
  if (filter.luckImpRange[0] !== 0 || filter.luckImpRange[1] !== 100) return true;
  if (filter.aswRange[0] !== 0 || filter.aswRange[1] !== 200) return true;
  if (filter.aswImpRange[0] !== 0 || filter.aswImpRange[1] !== 9) return true;
  if (!filter.addHP0 || !filter.addHP1 || !filter.addHP2) return true;
  if (!filter.HPIs4n1 || !filter.HPIs4n2 || !filter.HPIs4n3 || !filter.HPIs4n) return true;
  if (!filter.includeFast || !filter.includeSlow) return true;
  if (filter.selectedTypeIndices.length !== Const.SHIP_TYPES_ALT.length) return true;
  if (filter.selectedNationalityValues.length !== SHIP_NATIONALITIES.length) return true;
  if (!filter.visibleNoArea) return true;
  if (filter.selectedAreas.length !== maxAreas) return true;
  return false;
}

export function isPhase1Ship(shipId: number): boolean {
  return (shipId <= 550 || PHASE1_SPECIAL_IDS.has(shipId)) && !PHASE2_SPECIAL_IDS.has(shipId);
}

export function isPhase2Ship(shipId: number): boolean {
  return (shipId > 550 || PHASE2_SPECIAL_IDS.has(shipId))
    && shipId !== 550
    && !PHASE1_SPECIAL_IDS.has(shipId);
}

export function toKatakana(text: string): string {
  return text.replace(/[\u3041-\u3096]/g, (match) =>
    String.fromCharCode(match.charCodeAt(0) + 0x60),
  );
}

export function computeEquipableShipIds(
  allShips: readonly ShipMaster[],
  allItems: readonly ItemMaster[],
): { okDaihatsu: Set<number>; okKamisha: Set<number> } {
  const okDaihatsu = new Set<number>();
  const okKamisha = new Set<number>();
  const daihatsu = allItems.find((v) => v.id === 68);
  const tank = allItems.find((v) => v.id === 167);

  if (!daihatsu && !tank) {
    return { okDaihatsu, okKamisha };
  }

  for (let i = 0; i < allShips.length; i += 1) {
    const ship = allShips[i];
    if (daihatsu && ShipValidation.isValidItem(ship, daihatsu)) {
      okDaihatsu.add(ship.id);
    }
    if (tank && ShipValidation.isValidItem(ship, tank)) {
      okKamisha.add(ship.id);
    }
  }

  return { okDaihatsu, okKamisha };
}

export interface ShipManagerFilterChip {
  id: string;
  labelKey: string;
  valueText?: string;
  valueKey?: string;
  areaNumber?: number;
  tone?: 'accent' | 'success' | 'danger';
  clear: (filter: ShipManagerFilterState, maxAreas: number) => Partial<ShipManagerFilterState>;
}

export function computeManualColumnValue(
  row: Pick<ShipRowData, 'level' | 'ship'>,
  key: ShipManualColumnKey,
): number {
  const effectiveLevel = row.level > 0 ? row.level : 1;
  if (key === 'avoid') {
    return Ship.getStatusFromLevel(effectiveLevel, row.ship.maxAvoid, row.ship.minAvoid);
  }
  if (key === 'scout') {
    return Ship.getStatusFromLevel(effectiveLevel, row.ship.maxScout, row.ship.minScout);
  }
  if (key === 'nightBattleFirePower') {
    return row.ship.fire + row.ship.torpedo;
  }
  if (key === 'fuel') {
    return effectiveLevel >= 100 ? Math.max(Math.floor(row.ship.fuel * 0.85), 1) : row.ship.fuel;
  }
  if (key === 'ammo') {
    return effectiveLevel >= 100 ? Math.max(Math.floor(row.ship.ammo * 0.85), 1) : row.ship.ammo;
  }
  const value = (row.ship as unknown as Record<string, unknown>)[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function applyManualColumnToRows(
  rows: readonly ShipRowData[],
  manualKey: ShipManualColumnKey,
): ShipRowData[] {
  return rows.map((row) => ({
    ...row,
    manualValue: computeManualColumnValue(row, manualKey),
  }));
}

export function buildActiveShipManagerFilterChips(
  filter: ShipManagerFilterState,
  maxAreas: number,
): ShipManagerFilterChip[] {
  const chips: ShipManagerFilterChip[] = [];

  if (filter.slotExpandedFilter !== 'all') {
    chips.push({
      id: 'slotExpanded',
      labelKey: 'Fleet.格納庫増設',
      valueText: filter.slotExpandedFilter === 'only' ? 'OK' : 'NG',
      tone: filter.slotExpandedFilter === 'only' ? 'success' : 'danger',
      clear: () => ({ slotExpandedFilter: 'all' }),
    });
  }
  if (filter.daihatsuFilter !== 'all') {
    chips.push({
      id: 'daihatsu',
      labelKey: 'UI.大発系',
      valueText: filter.daihatsuFilter === 'only' ? 'OK' : 'NG',
      tone: filter.daihatsuFilter === 'only' ? 'success' : 'danger',
      clear: () => ({ daihatsuFilter: 'all' }),
    });
  }
  if (filter.tankFilter !== 'all') {
    chips.push({
      id: 'tank',
      labelKey: 'UI.内火艇',
      valueText: filter.tankFilter === 'only' ? 'OK' : 'NG',
      tone: filter.tankFilter === 'only' ? 'success' : 'danger',
      clear: () => ({ tankFilter: 'all' }),
    });
  }
  if (!filter.includeInitial || !filter.includeIntermediate || !filter.includeFinal) {
    chips.push({
      id: 'remodel',
      labelKey: 'Fleet.改造状態',
      tone: 'accent',
      clear: () => ({
        includeInitial: true,
        includeIntermediate: true,
        includeFinal: true,
      }),
    });
  }
  if (!filter.phase1 || !filter.phase2) {
    chips.push({
      id: 'phase',
      labelKey: 'Fleet.実装',
      valueText: filter.phase1 ? '1' : (filter.phase2 ? '2' : '0'),
      tone: 'accent',
      clear: () => ({ phase1: true, phase2: true }),
    });
  }
  if (!filter.includeFast || !filter.includeSlow) {
    chips.push({
      id: 'speed',
      labelKey: 'Common.速力',
      tone: 'accent',
      clear: () => ({ includeFast: true, includeSlow: true }),
    });
  }
  if (filter.levelRange[0] !== 1 || filter.levelRange[1] !== Const.MAX_LEVEL) {
    chips.push({
      id: 'levelRange',
      labelKey: 'Common.Lv',
      valueText: `${filter.levelRange[0]}–${filter.levelRange[1]}`,
      tone: 'accent',
      clear: () => ({ levelRange: [1, Const.MAX_LEVEL] }),
    });
  }
  if (filter.luckRange[0] !== 1 || filter.luckRange[1] !== 200) {
    chips.push({
      id: 'luckRange',
      labelKey: 'Common.運',
      valueText: `${filter.luckRange[0]}–${filter.luckRange[1]}`,
      tone: 'accent',
      clear: () => ({ luckRange: [1, 200] }),
    });
  }
  if (filter.aswRange[0] !== 0 || filter.aswRange[1] !== 200) {
    chips.push({
      id: 'aswRange',
      labelKey: 'Common.対潜',
      valueText: `${filter.aswRange[0]}–${filter.aswRange[1]}`,
      tone: 'accent',
      clear: () => ({ aswRange: [0, 200] }),
    });
  }
  if (filter.luckImpRange[0] !== 0 || filter.luckImpRange[1] !== 100) {
    chips.push({
      id: 'luckImpRange',
      labelKey: 'Database.運改修',
      valueText: `${filter.luckImpRange[0]}–${filter.luckImpRange[1]}`,
      tone: 'accent',
      clear: () => ({ luckImpRange: [0, 100] }),
    });
  }
  if (filter.aswImpRange[0] !== 0 || filter.aswImpRange[1] !== 9) {
    chips.push({
      id: 'aswImpRange',
      labelKey: 'Database.対潜改修',
      valueText: `${filter.aswImpRange[0]}–${filter.aswImpRange[1]}`,
      tone: 'accent',
      clear: () => ({ aswImpRange: [0, 9] }),
    });
  }
  if (!filter.addHP0 || !filter.addHP1 || !filter.addHP2) {
    const vals: string[] = [];
    if (filter.addHP0) vals.push('+0');
    if (filter.addHP1) vals.push('+1');
    if (filter.addHP2) vals.push('+2');
    chips.push({
      id: 'hpImp',
      labelKey: 'Database.耐久改修2',
      valueText: vals.join('/') || '—',
      tone: 'accent',
      clear: () => ({ addHP0: true, addHP1: true, addHP2: true }),
    });
  }
  if (!filter.HPIs4n1 || !filter.HPIs4n2 || !filter.HPIs4n3 || !filter.HPIs4n) {
    const vals: string[] = [];
    if (filter.HPIs4n1) vals.push('4n-1');
    if (filter.HPIs4n2) vals.push('4n-2');
    if (filter.HPIs4n3) vals.push('4n-3');
    if (filter.HPIs4n) vals.push('4n');
    chips.push({
      id: 'hp4n',
      labelKey: 'Common.耐久',
      valueText: vals.join('/') || '—',
      tone: 'accent',
      clear: () => ({ HPIs4n1: true, HPIs4n2: true, HPIs4n3: true, HPIs4n: true }),
    });
  }
  if (filter.selectedNationalityValues.length !== SHIP_NATIONALITIES.length) {
    chips.push({
      id: 'nationality',
      labelKey: 'Database.国籍',
      valueText: `${filter.selectedNationalityValues.length}/${SHIP_NATIONALITIES.length}`,
      tone: 'accent',
      clear: () => ({ selectedNationalityValues: SHIP_NATIONALITIES.map((n) => n.value) }),
    });
  }
  if (!filter.visibleNoArea || filter.selectedAreas.length !== maxAreas) {
    const allAreas = Array.from({ length: maxAreas }, (_, i) => i + 1);
    const singleArea = !filter.visibleNoArea && filter.selectedAreas.length === 1
      ? filter.selectedAreas[0]
      : undefined;
    if (singleArea) {
      chips.push({
        id: 'area',
        labelKey: 'Database.お札',
        areaNumber: singleArea,
        tone: 'accent',
        clear: () => ({ selectedAreas: allAreas, visibleNoArea: true }),
      });
    } else if (filter.visibleNoArea && filter.selectedAreas.length === 0) {
      chips.push({
        id: 'area',
        labelKey: 'Database.お札',
        valueKey: 'UI.札なし',
        tone: 'accent',
        clear: () => ({ selectedAreas: allAreas, visibleNoArea: true }),
      });
    } else if (!filter.visibleNoArea && filter.selectedAreas.length === maxAreas) {
      chips.push({
        id: 'area',
        labelKey: 'Database.お札',
        valueKey: 'UI.割当済',
        tone: 'accent',
        clear: () => ({ selectedAreas: allAreas, visibleNoArea: true }),
      });
    } else {
      chips.push({
        id: 'area',
        labelKey: 'Database.お札',
        valueText: `${filter.selectedAreas.length + (filter.visibleNoArea ? 1 : 0)}/${maxAreas + 1}`,
        tone: 'accent',
        clear: () => ({ selectedAreas: allAreas, visibleNoArea: true }),
      });
    }
  }

  return chips;
}

export function countDetailShipManagerFilters(
  filter: ShipManagerFilterState,
  maxAreas: number,
): number {
  return buildActiveShipManagerFilterChips(filter, maxAreas).length;
}

export interface BuildShipManagerRowsParams {
  allShips: readonly ShipMaster[];
  shipStock: readonly ShipStock[];
  filter: ShipManagerFilterState;
  manualKey: ShipManualColumnKey;
  bookmarkedShipIds: readonly number[];
  okDaihatsu: ReadonlySet<number>;
  okKamisha: ReadonlySet<number>;
  translateShipName?: (ship: ShipMaster) => string;
}

export function buildShipManagerRows(
  params: BuildShipManagerRowsParams,
): { rows: ShipRowData[]; allCount: number } {
  const {
    allShips,
    shipStock,
    filter,
    manualKey,
    bookmarkedShipIds,
    okDaihatsu,
    okKamisha,
    translateShipName,
  } = params;

  const masters = allShips.filter((v) => v.id > 0);
  const versionsByOriginalId = new Map<number, ShipMaster[]>();
  const baseShips: ShipMaster[] = [];

  for (let i = 0; i < masters.length; i += 1) {
    const ship = masters[i];
    if (ship.version === 0) {
      baseShips.push(ship);
    }
    const bucket = versionsByOriginalId.get(ship.originalId);
    if (bucket) {
      bucket.push(ship);
    } else {
      versionsByOriginalId.set(ship.originalId, [ship]);
    }
  }

  const stockByShipId = new Map<number, ShipStock[]>();
  for (let i = 0; i < shipStock.length; i += 1) {
    const s = shipStock[i];
    const bucket = stockByShipId.get(s.id);
    if (bucket) {
      bucket.push(s);
    } else {
      stockByShipId.set(s.id, [s]);
    }
  }

  const keyword = filter.searchWord.trim().toUpperCase();
  const kana = keyword ? toKatakana(keyword) : '';
  const bookmarkSet = new Set(bookmarkedShipIds);

  let rowData: ShipRowData[] = [];
  let sumCount = 0;

  for (let i = 0; i < baseShips.length; i += 1) {
    const base = baseShips[i];
    const versions = versionsByOriginalId.get(base.id) ?? [base];
    const versionMap = new Map<number, ShipMaster>();
    const stockList: ShipStock[] = [];

    for (let j = 0; j < versions.length; j += 1) {
      const v = versions[j];
      versionMap.set(v.id, v);
      const found = stockByShipId.get(v.id);
      if (found) {
        for (let k = 0; k < found.length; k += 1) {
          stockList.push(found[k]);
        }
      }
    }

    const matchesKeyword = !keyword
      || versions.some((v) => {
        if (v.name.toUpperCase().includes(keyword)) return true;
        if (v.yomi.includes(keyword) || v.yomi.includes(kana)) return true;
        if (translateShipName && translateShipName(v).toUpperCase().includes(keyword)) return true;
        return false;
      });

    if (!stockList.length) {
      sumCount += 1;
      if (!matchesKeyword || filter.onlyStock) continue;
      rowData.push({
        count: 0,
        ship: base,
        stockData: new ShipStock(),
        hp: base.hp,
        luck: base.luck,
        impHP: 0,
        impLuck: 0,
        impAsw: 0,
        level: 0,
        asw: base.minAsw,
        accuracy: -1,
        avoid: -1,
        ci: -1,
        manualValue: 0,
        spEffectItemId: 0,
        slots: Ship.getSlots(undefined, base),
        expandedSlotTotal: 0,
        expandedSlotDiffs: [],
      });
    } else {
      const pushedData: ShipRowData[] = [];
      for (let j = 0; j < stockList.length; j += 1) {
        const stockData = stockList[j];
        sumCount += 1;
        if (filter.onlyNoStock || !matchesKeyword) continue;

        const master = versionMap.get(stockData.id);
        if (!master) continue;

        const hp = stockData.improvement.hp + (stockData.level > 99 ? master.hp2 : master.hp);
        const luck = stockData.improvement.luck + master.luck;
        const avoid = Ship.getStatusFromLevel(stockData.level, master.maxAvoid, master.minAvoid);
        const slots = Ship.getSlots(stockData.slots, master);
        const expandedSlotDiffs = Ship.getExpandedSlotDiffs(slots, master);
        const expandedSlotTotal = Ship.getExpandedSlotTotal(slots, master);

        let spEffectItemId = 0;
        if (stockData.spEffectItems && stockData.spEffectItems.length) {
          spEffectItemId = stockData.spEffectItems.some((v) => v.kind === 1) ? 1 : 2;
        }

        pushedData.push({
          count: 1,
          ship: master,
          stockData,
          level: stockData.level,
          hp,
          luck,
          impHP: stockData.improvement.hp,
          impLuck: stockData.improvement.luck,
          impAsw: stockData.improvement.asw,
          asw: Ship.getStatusFromLevel(stockData.level, master.maxAsw, master.minAsw)
            + stockData.improvement.asw,
          accuracy: Ship.getAccuracyValue(stockData.level, luck),
          avoid: Ship.getAvoidValue(avoid, luck),
          ci: Ship.getCIValue(stockData.level, luck),
          manualValue: 0,
          spEffectItemId,
          slots,
          expandedSlotTotal,
          expandedSlotDiffs,
        });
      }

      pushedData.sort((a, b) => {
        if (a.ship.version === b.ship.version) {
          return b.stockData.level - a.stockData.level;
        }
        return b.ship.version - a.ship.version;
      });
      rowData = rowData.concat(pushedData);
    }
  }

  const [minLevel, maxLevel] = filter.levelRange;
  const [minLuck, maxLuck] = filter.luckRange;
  const [minLuckImp, maxLuckImp] = filter.luckImpRange;
  const [minAsw, maxAsw] = filter.aswRange;
  const [minAswImp, maxAswImp] = filter.aswImpRange;

  const allowedHpBuffs = new Set<number>();
  if (filter.addHP0) allowedHpBuffs.add(0);
  if (filter.addHP1) allowedHpBuffs.add(1);
  if (filter.addHP2) allowedHpBuffs.add(2);

  const selectedTypeSet = new Set(filter.selectedTypeIndices);
  const allowedShipTypes = new Set<number>();
  for (let i = 0; i < Const.SHIP_TYPES_ALT.length; i += 1) {
    if (!selectedTypeSet.has(i)) continue;
    const def = Const.SHIP_TYPES_ALT[i];
    for (let j = 0; j < def.types.length; j += 1) {
      allowedShipTypes.add(def.types[j]);
    }
  }

  const selectedNationalitySet = new Set(filter.selectedNationalityValues);
  const forbiddenNationalities = new Set<number>();
  for (let i = 0; i < SHIP_NATIONALITIES.length; i += 1) {
    const nat = SHIP_NATIONALITIES[i];
    if (!selectedNationalitySet.has(nat.value)) {
      for (let j = 0; j < nat.filter.length; j += 1) {
        forbiddenNationalities.add(nat.filter[j]);
      }
    }
  }
  const withoutJapan = !selectedNationalitySet.has(0);
  const selectedAreaSet = new Set(filter.selectedAreas);

  const levelFiltered = minLevel > 1 || maxLevel < Const.MAX_LEVEL;

  rowData = rowData.filter((row) => {
    const { stockData, ship, luck, hp, asw } = row;
    const isInitial = ship.version === 0;
    const isIntermediate = ship.version > 0 && !ship.isFinal;
    const isFinal = ship.version > 0 && ship.isFinal;

    if (
      (!filter.includeInitial && isInitial)
      || (!filter.includeIntermediate && isIntermediate)
      || (!filter.includeFinal && isFinal)
    ) {
      return false;
    }

    if (!filter.phase1 && isPhase1Ship(ship.id)) return false;
    if (!filter.phase2 && isPhase2Ship(ship.id)) return false;

    if (row.count === 0 && levelFiltered) return false;
    if (stockData.level < minLevel || stockData.level > maxLevel) return false;
    if (stockData.improvement.asw < minAswImp || stockData.improvement.asw > maxAswImp) return false;
    if (stockData.improvement.luck < minLuckImp || stockData.improvement.luck > maxLuckImp) return false;
    if (!allowedHpBuffs.has(stockData.improvement.hp)) return false;

    if (!allowedShipTypes.has(ship.type)) return false;
    if (forbiddenNationalities.has(ship.type2) || (withoutJapan && Const.JPN.includes(ship.type2))) {
      return false;
    }

    if (luck < minLuck || luck > maxLuck) return false;
    if (asw < minAsw || asw > maxAsw) return false;

    if (!filter.HPIs4n && hp % 4 === 0) return false;
    if (!filter.HPIs4n1 && hp % 4 === 3) return false;
    if (!filter.HPIs4n2 && hp % 4 === 2) return false;
    if (!filter.HPIs4n3 && hp % 4 === 1) return false;

    if (!filter.includeFast && ship.speed >= 10) return false;
    if (!filter.includeSlow && ship.speed < 10) return false;

    if (filter.daihatsuFilter === 'only' && !okDaihatsu.has(ship.id)) return false;
    if (filter.daihatsuFilter === 'without' && okDaihatsu.has(ship.id)) return false;

    if (filter.tankFilter === 'only' && !okKamisha.has(ship.id)) return false;
    if (filter.tankFilter === 'without' && okKamisha.has(ship.id)) return false;

    if (filter.exSlotFilter === 'only' && !stockData.releaseExpand) return false;
    if (filter.exSlotFilter === 'without' && stockData.releaseExpand) return false;

    if (filter.slotExpandedFilter === 'only' && row.expandedSlotTotal <= 0) return false;
    if (filter.slotExpandedFilter === 'without' && row.expandedSlotTotal > 0) return false;

    if (!filter.visibleNoArea && stockData.area < 1) return false;
    if (stockData.area && !selectedAreaSet.has(stockData.area)) return false;

    if (filter.onlyBookmarked) {
      if (row.count === 0) {
        const versions = versionsByOriginalId.get(ship.originalId) ?? [ship];
        if (!versions.some((v) => bookmarkSet.has(v.id))) return false;
      } else if (!bookmarkSet.has(ship.id)) {
        return false;
      }
    }
    if (filter.onlyMarriage && stockData.level < 100) return false;

    return true;
  });

  for (let i = 0; i < rowData.length; i += 1) {
    rowData[i].manualValue = computeManualColumnValue(rowData[i], manualKey);
  }

  rowData.sort((a, b) => a.ship.sort - b.ship.sort);

  return { rows: rowData, allCount: sumCount };
}

export function buildShipAnalysisBoard(rows: readonly ShipRowData[]): AltShipTypeGroup[] {
  if (!rows.length) return [];

  const viewMap = new Map<number, AltShipRowData>();
  const viewShips: AltShipRowData[] = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const existing = viewMap.get(row.ship.id);
    if (existing) {
      existing.count += row.count;
      existing.detail.push(row);
    } else {
      const entry: AltShipRowData = {
        master: row.ship,
        count: row.count,
        detail: [row],
      };
      viewMap.set(row.ship.id, entry);
      viewShips.push(entry);
    }
  }

  const altTypes = Const.SHIP_TYPES_ALT_INFO;
  const result: AltShipTypeGroup[] = [];

  for (let i = 0; i < altTypes.length; i += 1) {
    const type = altTypes[i];
    const typeShips = viewShips.filter((v) => v.master.type2 === type.id);
    if (!typeShips.length) continue;

    const grouped = groupBy(typeShips, (v) => v.master.originalId);
    const resultRows: AltShipRowData[][] = Object.keys(grouped).map((key) => {
      const sameOriginal = grouped[key].slice();
      sameOriginal.sort((a, b) => b.master.version - a.master.version);
      return sameOriginal;
    });

    resultRows.sort((a, b) => {
      const aMin = min(a.map((v) => v.master.sort));
      const bMin = min(b.map((v) => v.master.sort));
      return (aMin ?? 0) - (bMin ?? 0);
    });

    result.push({ typeName: type.name, rows: resultRows });
  }

  return result;
}
