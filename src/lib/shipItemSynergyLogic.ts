import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import type ShipMaster from '@/classes/fleet/shipMaster';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item from '@/classes/item/item';
import ItemBonus, { type Bonus, type Bonuses, type ItemBonusStatus } from '@/classes/item/ItemBonus';
import ItemMaster from '@/classes/item/itemMaster';

export const SYNERGY_STATUS_KEYS = [
  'firePower',
  'torpedo',
  'antiAir',
  'armor',
  'asw',
  'scout',
  'avoid',
  'accuracy',
  'bomber',
  'range',
] as const;

export type SynergyStatusKey = (typeof SYNERGY_STATUS_KEYS)[number];
export type SynergyStatusValues = Record<SynergyStatusKey, number>;

export interface SynergyBonusDetail {
  /** 重複排除用。累積可否 + 装備構成 */
  key: string;
  /** この構成を作る元になったボーナス */
  raw: Bonus;
  /** 累積可なら対象装備1つあたり、累積不可なら1隻あたりの上昇値 */
  bonus: SynergyStatusValues;
  remodel: number;
  /** 対象装備の必要搭載数 */
  count: number;
  hasCond: boolean;
  /** 対象装備自身のみを要求する requiresId は count で表示済みなので出さない */
  showRequiresId: boolean;
}

export interface SynergyBonusRow {
  master: ItemMaster;
  bonuses: SynergyBonusDetail[];
  show: ItemBonusStatus;
  wiki: string;
}

/** ダミー装備。id は実在しない値にして、装備id指定の装備ボーナスに引っかからないようにする */
function createDummyItem(
  id: number,
  type: number,
  itype: number,
  status: { antiAir?: number; scout?: number; accuracy?: number } = {},
): Item {
  return new Item({
    master: new ItemMaster({
      id,
      type,
      itype,
      name: 'ダミー装備',
      ...status,
    }),
  });
}

/** ダミー電探。種別は小型電探 */
function createDummyRadar(
  id: number,
  status: { antiAir?: number; scout?: number; accuracy?: number },
): Item {
  return createDummyItem(id, 12, 11, status);
}

/** ボーナスのグループが指定装備を対象としているか。Ship.getActiveItemBonuses と同じく types を優先する */
function isBonusGroupOf(group: Bonuses, item: ItemMaster): boolean {
  if (group.types) return group.types.includes(item.apiTypeId);
  return !!group.ids && group.ids.includes(item.id);
}

function canEquipOnShip(ship: ShipMaster, item: ItemMaster, remodel = 0): boolean {
  return (
    ShipValidation.isValidItem(ship, item)
    || ShipValidation.isValidItem(ship, item, Const.EXPAND_SLOT_INDEX, remodel)
  );
}

/**
 * 指定ボーナスが発動する最小構成を組み、その構成で対象装備が生むボーナスを算出する。
 * 判定は Ship.getActiveItemBonuses に任せ、対象装備を外した構成との差分を取る。
 */
function createBonusDetail(
  ship: ShipMaster,
  item: ItemMaster,
  bonus: Bonus,
  shipItems: readonly ItemMaster[],
): SynergyBonusDetail | null {
  let remodel = bonus.remodel ?? 0;
  let count = bonus.num ?? 1;
  const others: Item[] = [];

  const addRequiredIds = (ids: number[], num = 1, level = 0): boolean => {
    if (ids.includes(item.id)) {
      count = Math.max(count, num);
      remodel = Math.max(remodel, level);
      return true;
    }
    const master = shipItems.find((v) => ids.includes(v.id) && canEquipOnShip(ship, v, level));
    if (!master) return false;
    for (let i = 0; i < num; i += 1) {
      others.push(new Item({ master, remodel: level }));
    }
    return true;
  };

  if (bonus.requiresId && !addRequiredIds(bonus.requiresId, bonus.requiresIdNum, bonus.requiresIdLevel)) {
    return null;
  }
  if (bonus.requiresId2 && !addRequiredIds(bonus.requiresId2, 1, bonus.requiresIdLevel2)) {
    return null;
  }
  if (bonus.requiresEquipList) {
    for (let i = 0; i < bonus.requiresEquipList.length; i += 1) {
      const group = bonus.requiresEquipList[i];
      if (!addRequiredIds(group.requiresId, group.requiresIdNum, group.requiresIdLevel)) {
        return null;
      }
    }
  }

  // 改修できない装備の改修値条件は出さない
  if (remodel && !item.canRemodel) return null;
  if (item.id === 366 && remodel > 4) return null;

  const { requiresType } = bonus;
  if (requiresType && !requiresType.includes(item.apiTypeId)) {
    const master = shipItems.find((v) => requiresType.includes(v.apiTypeId) && canEquipOnShip(ship, v));
    if (!master) return null;
    others.push(createDummyItem(999996, master.apiTypeId, master.iconTypeId));
  }

  const subjects: Item[] = [];
  for (let i = 0; i < count; i += 1) {
    subjects.push(new Item({ master: item, remodel }));
  }

  const loaded = subjects.concat(others);
  if (bonus.requiresAR && !loaded.some((v) => v.data.isAntiAirRadar)) {
    others.push(createDummyRadar(999997, { antiAir: 2 }));
  }
  if (bonus.requiresSR && !loaded.some((v) => v.data.isSurfaceRadar)) {
    others.push(createDummyRadar(999998, { scout: 5 }));
  }
  if (bonus.requiresAccR && !loaded.some((v) => v.data.isAccuracyRadar)) {
    others.push(createDummyRadar(999999, { accuracy: 8 }));
  }

  if (subjects.length + others.length > ship.slotCount + 1) {
    return null;
  }

  const actives = Ship.getActiveItemBonuses(ship, subjects.concat(others));
  if (!actives.some((v) => v.bonus === bonus)) {
    return null;
  }
  const baseActives = Ship.getActiveItemBonuses(ship, others);

  const isOneTime = !!bonus.num;
  const total = Object.fromEntries(SYNERGY_STATUS_KEYS.map((key) => [key, 0])) as SynergyStatusValues;
  for (let i = 0; i < actives.length; i += 1) {
    const active = actives[i];
    if (!!active.bonus.num === isOneTime && isBonusGroupOf(active.group, item)) {
      const baseActive = baseActives.find((v) => v.bonus === active.bonus);
      const times = active.sources.length - (baseActive ? baseActive.sources.length : 0);
      SYNERGY_STATUS_KEYS.forEach((key) => {
        total[key] += (active.bonus.bonus[key] ?? 0) * times;
      });
    }
  }
  if (!isOneTime && count > 1) {
    SYNERGY_STATUS_KEYS.forEach((key) => {
      total[key] /= count;
    });
  }
  if (SYNERGY_STATUS_KEYS.every((key) => !total[key])) {
    return null;
  }

  const othersKey = others.map((v) => `${v.data.id}:${v.remodel}`).sort().join(',');
  return {
    key: `${isOneTime ? 1 : 0}|${remodel}x${count}|${othersKey}`,
    raw: bonus,
    bonus: total,
    remodel,
    count,
    hasCond: count > 1 || remodel > 0 || !!(
      bonus.requiresId
      || bonus.requiresId2
      || bonus.requiresEquipList
      || bonus.requiresType
      || bonus.requiresSR
      || bonus.requiresAR
      || bonus.requiresAccR
    ),
    showRequiresId: !!bonus.requiresId && !(bonus.requiresId.length === 1 && bonus.requiresId[0] === item.id),
  };
}

export interface BuildSynergyOptions {
  showMultiple: boolean;
  showOneTime: boolean;
}

export function buildShipItemSynergyRows(
  ship: ShipMaster,
  allItems: readonly ItemMaster[],
  options: BuildSynergyOptions,
): SynergyBonusRow[] {
  if (!ship.id) return [];

  const shipItems = allItems.filter((v) => !v.isEnemyItem);
  const groups = ItemBonus.bonusData.filter((v) => v.bonuses && v.bonuses.some((w) => Ship.bonusShipMatches(w, ship)));

  const rows: SynergyBonusRow[] = [];
  for (let i = 0; i < shipItems.length; i += 1) {
    const item = shipItems[i];
    if (!canEquipOnShip(ship, item, 10)) continue;

    let details: SynergyBonusDetail[] = [];
    const fitGroups = groups.filter((v) => isBonusGroupOf(v, item));
    for (let j = 0; j < fitGroups.length; j += 1) {
      const { bonuses } = fitGroups[j];
      for (let k = 0; k < bonuses.length; k += 1) {
        if (Ship.bonusShipMatches(bonuses[k], ship)) {
          const detail = createBonusDetail(ship, item, bonuses[k], shipItems);
          if (detail && !details.some((v) => v.key === detail.key)) {
            details.push(detail);
          }
        }
      }
    }

    if (!options.showMultiple) {
      details = details.filter((v) => v.raw.num);
    }
    if (!options.showOneTime) {
      details = details.filter((v) => !v.raw.num);
    }
    if (!details.length) continue;

    details.sort((a, b) => {
      if (a.raw.num && !b.raw.num) return -1;
      if (!a.raw.num && b.raw.num) return 1;
      if (a.count !== b.count) return a.count - b.count;
      if (a.hasCond && !b.hasCond) return 1;
      if (!a.hasCond && b.hasCond) return -1;
      if (a.showRequiresId && !b.showRequiresId) return 1;
      if (!a.showRequiresId && b.showRequiresId) return -1;
      return a.remodel - b.remodel;
    });

    const show: ItemBonusStatus = {};
    SYNERGY_STATUS_KEYS.forEach((key) => {
      show[key] = details.some((v) => v.bonus[key]) ? 1 : 0;
    });

    rows.push({
      master: item,
      bonuses: details,
      show,
      wiki: ItemMaster.getWikiURL(item),
    });
  }

  return rows;
}
