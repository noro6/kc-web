import {
  SHIP_SLOT_EQUIP_RESTRICTIONS,
  ShipSlotEquipRestriction,
} from '../constants/ships';

type ShipSlotEquipRestrictionArgs = {
  shipId: number;
  slotNumber: number;
  itemApiTypeId: number;
  itemId: number;
  restrictions?: ShipSlotEquipRestriction[];
};

const DEFAULT_RESTRICTIONS_BY_SHIP_ID = new Map<number, ShipSlotEquipRestriction[]>();
for (let i = 0; i < SHIP_SLOT_EQUIP_RESTRICTIONS.length; i += 1) {
  const rule = SHIP_SLOT_EQUIP_RESTRICTIONS[i];
  for (let j = 0; j < rule.shipIds.length; j += 1) {
    const shipId = rule.shipIds[j];
    const list = DEFAULT_RESTRICTIONS_BY_SHIP_ID.get(shipId);
    if (list) {
      list.push(rule);
    } else {
      DEFAULT_RESTRICTIONS_BY_SHIP_ID.set(shipId, [rule]);
    }
  }
}

function isIncluded(values: number[] | undefined, value: number): boolean {
  return values?.includes(value) ?? false;
}

function isDeniedByRule(rule: ShipSlotEquipRestriction, itemApiTypeId: number, itemId: number): boolean {
  if (isIncluded(rule.deny?.apiTypeIds, itemApiTypeId) || isIncluded(rule.deny?.itemIds, itemId)) {
    return true;
  }

  if (rule.allowOnly) {
    return !(
      isIncluded(rule.allowOnly.apiTypeIds, itemApiTypeId)
      || isIncluded(rule.allowOnly.itemIds, itemId)
    );
  }

  return false;
}

export default function isRestrictedByShipSlotEquipRule({
  shipId,
  slotNumber,
  itemApiTypeId,
  itemId,
  restrictions = SHIP_SLOT_EQUIP_RESTRICTIONS,
}: ShipSlotEquipRestrictionArgs): boolean {
  if (restrictions === SHIP_SLOT_EQUIP_RESTRICTIONS) {
    const rules = DEFAULT_RESTRICTIONS_BY_SHIP_ID.get(shipId);
    if (!rules) {
      return false;
    }
    for (let i = 0; i < rules.length; i += 1) {
      const rule = rules[i];
      if (rule.slots.includes(slotNumber) && isDeniedByRule(rule, itemApiTypeId, itemId)) {
        return true;
      }
    }
    return false;
  }

  for (let i = 0; i < restrictions.length; i += 1) {
    const rule = restrictions[i];
    if (
      rule.shipIds.includes(shipId)
      && rule.slots.includes(slotNumber)
      && isDeniedByRule(rule, itemApiTypeId, itemId)
    ) {
      return true;
    }
  }
  return false;
}
