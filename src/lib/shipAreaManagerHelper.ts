import Const from '@/classes/const';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type { ViewShip } from '@/composables/shipPickerFilter';
import { toKatakana } from './shipManagerFilter';

export interface AreaGroupShip {
  data: ShipMaster;
  hp: number;
  level: number;
  luck: number;
  impHP: number;
  impASW: number;
  impLuck: number;
  expand: boolean;
  unique: number;
}

export interface AreaTypeHeader {
  text: string;
  types: number[];
  ships: AreaGroupShip[];
}

export interface AreaShipGroup {
  area: number;
  headers: AreaTypeHeader[];
}

export function buildAreaShipGroups(
  allShips: readonly ShipMaster[],
  stocks: readonly ShipStock[],
  maxArea: number,
  searchWord = '',
  translateShipName?: (ship: ShipMaster) => string,
): AreaShipGroup[] {
  const groups: AreaShipGroup[] = [];
  for (let i = 0; i < maxArea; i += 1) {
    const headers: AreaTypeHeader[] = Const.SHIP_TYPES_ALT.map((t) => ({
      text: t.text,
      types: t.types,
      ships: [],
    }));
    groups.push({ area: i + 1, headers });
  }

  const masterById = new Map<number, ShipMaster>();
  for (let i = 0; i < allShips.length; i += 1) {
    masterById.set(allShips[i].id, allShips[i]);
  }

  const keyword = searchWord.trim().toUpperCase();
  const kana = keyword ? toKatakana(keyword) : '';

  for (let i = 0; i < stocks.length; i += 1) {
    const stock = stocks[i];
    if (stock.area <= 0 || stock.area > maxArea) continue;
    const master = masterById.get(stock.id);
    if (!master) continue;

    if (keyword) {
      const matchName = master.name.toUpperCase().includes(keyword);
      const matchYomi = master.yomi.includes(keyword) || master.yomi.includes(kana);
      const matchTrans = translateShipName
        ? translateShipName(master).toUpperCase().includes(keyword)
        : false;
      if (!matchName && !matchYomi && !matchTrans) continue;
    }

    const group = groups[stock.area - 1];
    const header = group?.headers.find((v) => v.types.includes(master.type));
    if (!header) continue;

    header.ships.push({
      data: master,
      hp: (stock.level > 99 ? master.hp2 : master.hp) + stock.improvement.hp,
      level: stock.level,
      luck: master.luck + stock.improvement.luck,
      expand: stock.releaseExpand,
      impHP: stock.improvement.hp,
      impASW: stock.improvement.asw,
      impLuck: stock.improvement.luck,
      unique: stock.uniqueId,
    });
  }

  for (let i = 0; i < groups.length; i += 1) {
    const nonEmpty = groups[i].headers.filter((h) => h.ships.length > 0);
    for (let j = 0; j < nonEmpty.length; j += 1) {
      nonEmpty[j].ships.sort((a, b) => {
        if (a.level !== b.level) return b.level - a.level;
        return a.data.sort - b.data.sort;
      });
    }
    groups[i].headers = nonEmpty;
  }

  return groups;
}

export function findStockIndexForAreaAssign(
  stocks: readonly ShipStock[],
  ship: ViewShip,
): number {
  if (ship.uniqueId) {
    return stocks.findIndex((v) => v.uniqueId === ship.uniqueId);
  }

  const improvement = {
    hp: ship.hp - (ship.level > 99 ? ship.ship.hp2 : ship.ship.hp),
    asw: ship.asw,
    luck: ship.luck - ship.ship.luck,
  };
  const masterSlots = ship.ship.slots;
  const isMasterSlots =
    ship.slots.length === masterSlots.length
    && ship.slots.every((slot, idx) => slot === masterSlots[idx]);

  const candidates = stocks
    .map((stock, idx) => ({ stock, idx }))
    .filter(({ stock }) => (
      stock.id === ship.ship.id
      && stock.level === ship.level
      && stock.area === ship.area
      && stock.releaseExpand === ship.expanded
      && stock.improvement.hp === improvement.hp
      && stock.improvement.asw === improvement.asw
      && stock.improvement.luck === improvement.luck
      && (
        (Array.isArray(stock.slots)
          && stock.slots.length === ship.slots.length
          && stock.slots.every((slot, idx) => slot === ship.slots[idx]))
        || ((!stock.slots || !stock.slots.length) && isMasterSlots)
      )
    ));

  if (!candidates.length) return -1;
  candidates.sort((a, b) => a.stock.area - b.stock.area);
  return candidates[0].idx;
}

export function findStockIndexForAreaRemove(
  stocks: readonly ShipStock[],
  area: number,
  ship: AreaGroupShip,
): number {
  if (ship.unique) {
    return stocks.findIndex((v) => v.uniqueId === ship.unique && v.area === area);
  }
  return stocks.findIndex(
    (v) => v.id === ship.data.id
      && v.level === ship.level
      && v.area === area
      && v.releaseExpand === ship.expand
      && v.improvement.hp === ship.impHP
      && v.improvement.asw === ship.impASW
      && v.improvement.luck === ship.impLuck,
  );
}
