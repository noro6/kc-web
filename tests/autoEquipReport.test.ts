import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHIP_TYPE } from '../src/classes/const';
import { AUTO_EQUIP_REQUIREMENTS } from '../src/classes/fleet/autoEquip';
import { listAutoEquipChecks } from '../src/classes/fleet/autoEquipReport';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';

function requirement(id: string) {
  const found = AUTO_EQUIP_REQUIREMENTS.find((row) => row.id === id);
  if (!found) {
    throw new Error(id);
  }
  return found;
}

function shipWith(items: Item[]): Ship {
  return new Ship({
    master: new ShipMaster({
      id: 10,
      album: 1,
      type: SHIP_TYPE.DD,
      name: 'test',
      yomi: 'test',
      s_count: 3,
      slots: [0, 0, 0],
      final: 0,
      orig: 10,
      ver: 0,
      range: 1,
      type2: 99,
      hp: 30,
    } as MasterShip),
    items,
    releaseExpand: false,
  });
}

function gear(id: number, type: number): Item {
  return new Item({
    master: new ItemMaster({ id, type, name: String(id) } as MasterItem),
  });
}

describe('自動搭載の結果', () => {
  it('満たせなかった条件を、ダイアログの順で返す', () => {
    const ship = shipWith([gear(12, 12), gear(41, 22)]);
    const checks = listAutoEquipChecks(ship, {
      dayAttackId: '連撃',
      dayAttackLabelKey: 'Fleet.連撃',
      nightAttackId: '魚雷CI',
      nightAttackLabelKey: 'Fleet.魚雷CI',
      openingAsw: true,
      openingTorpedo: true,
      rocketBarrage: false,
      speed: 20,
      speedLabelKey: 'Fleet.最速',
      requirements: [requirement('radar'), requirement('lookout')],
    });
    const labels = checks.map((check) => check.labelKey);
    equal(labels.join(','), 'Fleet.連撃,Fleet.魚雷CI,Fleet.先制対潜,Fleet.先制雷撃,Fleet.最速,EType.電探,EType.見張員');
    const keys = checks.map((check) => check.key);
    equal(keys.join(','), 'day,night,openingAsw,openingTorpedo,speed,radar,lookout');
    const met = checks.filter((check) => check.met).map((check) => check.labelKey);
    equal(met.join(','), 'Fleet.先制雷撃,EType.電探');
  });

  it('届いている速力と載っている必須装備は満たしたとする', () => {
    const ship = shipWith([gear(39, 39)]);
    const checks = listAutoEquipChecks(ship, {
      dayAttackId: '',
      dayAttackLabelKey: '',
      nightAttackId: '',
      nightAttackLabelKey: '',
      openingAsw: false,
      openingTorpedo: false,
      rocketBarrage: false,
      speed: 5,
      speedLabelKey: 'Fleet.低速',
      requirements: [requirement('lookout')],
    });
    equal(checks.length, 2);
    equal(checks[0].met, true);
    equal(checks[1].met, true);
  });
});
