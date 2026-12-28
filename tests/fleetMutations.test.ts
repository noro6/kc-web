import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import Const from '../src/classes/const';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipValidation from '../src/classes/fleet/shipValidation';
import type { MasterShip } from '../src/classes/interfaces/master';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import ItemPreset from '../src/classes/item/itemPreset';
import {
  canConvertShip,
  convertShipVersion,
  createShipTray,
  expandItemPresetToShip,
  replaceShipInFleet,
  swapFleetsInFleetInfo,
  swapShipsInFleetInfo,
  type ViewShip,
} from '../src/composables/fleetMutations';

const emptyProvider = () => ({ equipShips: {}, shipTypes: [], exSlotEquipShips: {} });

function makeShipMaster(partial: Partial<MasterShip>): ShipMaster {
  return new ShipMaster({
    id: 1,
    album: 1,
    type: 2,
    name: 'Ship',
    yomi: 'しっぷ',
    s_count: (partial.slots ?? []).length,
    slots: [],
    final: 1,
    orig: partial.id ?? 1,
    ver: 1,
    range: 1,
    type2: 1,
    hp: 30,
    hp2: 35,
    max_hp: 40,
    fire: 50,
    torpedo: 50,
    anti_air: 50,
    armor: 50,
    luck: 10,
    max_luck: 50,
    min_scout: 10,
    scout: 30,
    min_asw: 20,
    asw: 60,
    min_avoid: 30,
    avoid: 70,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: 1,
    fuel: 15,
    ammo: 20,
    blueprints: 0,
    reports: 0,
    catapults: 0,
    ...partial,
  });
}

describe('fleetMutations', () => {
  afterEach(() => {
    ShipValidation.configureMasterProvider(emptyProvider);
  });

  it('creates an empty 16-slot tray ship', () => {
    const tray = createShipTray();
    assert.equal(tray.isTray, true);
    assert.equal(tray.isActive, false);
    assert.equal(tray.items.length, 16);
  });

  it('replaces a ship in fleet, carries valid items, and appends an empty slot up to 6', () => {
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1] }],
      equipShips: {},
      exSlotEquipShips: {},
    }));
    const gun = new ItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1 });
    const oldMaster = makeShipMaster({ id: 10, name: 'Old', type: 2, slots: [0, 0, 0], s_count: 3 });
    const newMaster = makeShipMaster({ id: 11, name: 'New', type: 2, slots: [1, 1, 1], s_count: 3, asw: 80, min_asw: 40 });
    const fleet = new Fleet({ ships: [new Ship({ master: oldMaster, items: [new Item({ master: gun })] }), new Ship()] });
    const viewShip: ViewShip = {
      ship: newMaster,
      count: 1,
      area: 0,
      level: 99,
      hp: 30,
      luck: 15,
      asw: 4,
      slots: [1, 1, 1],
      expandedSlotTotal: 0,
      expandedSlotDiffs: [0, 0, 0],
      expanded: false,
      sortValue: 0,
      uniqueId: 0,
      isBookmarked: false,
      spEffectItemId: 0,
      batchListIndex: -1,
    };

    const next = replaceShipInFleet(fleet, 1, viewShip);
    assert.equal(next.ships.length, 3);
    assert.equal(next.ships[1].data.id, 11);
    assert.equal(next.ships[1].slots[0], 1);
    assert.equal(next.ships[1].asw, 84);
  });

  it('converts ship version and preserves improvement deltas', () => {
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [{ api_id: 11, api_name: '正規空母', api_equip_type: [6] }],
      equipShips: {},
      exSlotEquipShips: {},
    }));
    const v1 = makeShipMaster({ id: 461, orig: 461, ver: 1, final: 1, name: '翔鶴改二', type: 11, hp: 78, hp2: 88, luck: 12, slots: [27, 27, 27, 12], s_count: 4 });
    const v2 = makeShipMaster({ id: 466, orig: 461, ver: 2, final: 1, name: '翔鶴改二甲', type: 11, hp: 82, hp2: 92, luck: 14, slots: [34, 21, 12, 9], s_count: 4 });
    const ship = new Ship({ master: v1, level: 99, hp: 80, luck: 17 });

    assert.equal(canConvertShip(ship, [v1, v2]), true);
    const converted = convertShipVersion(ship, [v1, v2]);
    assert.ok(converted);
    assert.equal(converted.data.id, 466);
    assert.equal(converted.hp, 84);
    assert.equal(converted.luck, 19);
  });

  it('expands item preset with Nisshin + Type 2 Flying Boat slot=1 rule and assumedId force', () => {
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [{ api_id: 16, api_name: '水上機母艦', api_equip_type: [41, 1] }],
      equipShips: {},
      exSlotEquipShips: {},
    }));
    const nisshin = makeShipMaster({ id: 586, name: '日進甲', type: 16, type2: 90, slots: [12, 12, 6, 4], s_count: 4 });
    const flyingBoat = new ItemMaster({ id: 138, name: '二式大艇', type: 41, itype: 33 });
    const gun = new ItemMaster({ id: 2, name: '主砲', type: 1, itype: 1 });
    const ship = new Ship({ master: nisshin });
    const preset = new ItemPreset();
    preset.items = [
      { id: 138, remodel: 0 },
      { id: 0, remodel: 0, assumedId: 2 },
    ];
    preset.exItem = { id: 0, remodel: 0 };

    const normal = expandItemPresetToShip(ship, preset, [flyingBoat, gun], [{ id: 41, level: 100 }], false);
    assert.equal(normal.items[0].data.id, 138);
    assert.equal(normal.items[0].fullSlot, 1);
    assert.equal(normal.items[0].level, 100);
    assert.equal(normal.items[1].data.id, 0);

    const forced = expandItemPresetToShip(ship, preset, [flyingBoat, gun], [], true);
    assert.equal(forced.items[1].data.id, 2);
  });

  it('passes item remodel to ShipValidation.isValidItem when expanding preset', () => {
    const receivedRemodels: (number | undefined)[] = [];
    const gun = new ItemMaster({ id: 2, name: '主砲', type: 1, itype: 1 });
    const ship = new Ship({ master: makeShipMaster({ id: 10, type: 2, slots: [0, 0], s_count: 2 }) });
    const preset = new ItemPreset();
    preset.items = [{ id: 2, remodel: 7 }];
    preset.exItem = { id: 0, remodel: 0 };

    // Override via equipShips rule that only allows remodel >= 5
    ShipValidation.configureMasterProvider(() => ({
      shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1] }],
      equipShips: {},
      exSlotEquipShips: {},
    }));
    const orig = ShipValidation.isValidItem;
    ShipValidation.isValidItem = (s, item, slotIndex, remodel) => {
      receivedRemodels.push(remodel);
      return orig.call(ShipValidation, s, item, slotIndex, remodel);
    };
    try {
      expandItemPresetToShip(ship, preset, [gun], [], false);
      assert.ok(receivedRemodels.includes(7));
    } finally {
      ShipValidation.isValidItem = orig;
    }
  });

  it('swaps ships atomically and swaps fleets with names', () => {
    const m1 = makeShipMaster({ id: 1, name: 'A', type: 2 });
    const m2 = makeShipMaster({ id: 2, name: 'B', type: 2 });
    const f0 = new Fleet({ ships: [new Ship({ master: m1 }), new Ship({ master: m2 })] });
    const f1 = new Fleet({ ships: [new Ship(), new Ship()] });
    const info = new FleetInfo({ fleets: [f0, f1], fleetNames: ['主力', '第二'] });

    const afterShipSwap = swapShipsInFleetInfo(info, 0, 0, 0, 1);
    assert.equal(afterShipSwap.fleets[0].ships[0].data.id, 2);
    assert.equal(afterShipSwap.fleets[0].ships[1].data.id, 1);

    const afterFleetSwap = swapFleetsInFleetInfo(afterShipSwap, 0, 1, false);
    assert.equal(afterFleetSwap.fleetNames[0], '第二');
    assert.equal(afterFleetSwap.fleetNames[1], '主力');
    assert.equal(afterFleetSwap.fleets[1].ships[0].data.id, 2);
    assert.ok(Const.EXPAND_SLOT_INDEX === 99);
  });

  it('returns zero smoke trigger rates when no active non-empty ships exist', () => {
    const gun = new ItemMaster({ id: 2, name: '12.7cm', type: 1, itype: 1 });
    const trayWithItem = createShipTray().putItem(new Item({ master: gun }), 0, []);
    const inactiveShip = new Ship({ master: makeShipMaster({ id: 10, name: 'A', type: 2 }), isActive: false });

    assert.deepEqual(Fleet.getSmokeTriggerRate([]), [0, 0, 0]);
    assert.deepEqual(Fleet.getSmokeTriggerRate2([]), [0, 0, 0]);
    assert.deepEqual(Fleet.getSmokeTriggerRate([trayWithItem]), [0, 0, 0]);
    assert.deepEqual(Fleet.getSmokeTriggerRate2([trayWithItem]), [0, 0, 0]);
    assert.deepEqual(Fleet.getSmokeTriggerRate([inactiveShip]), [0, 0, 0]);
    assert.deepEqual(Fleet.getSmokeTriggerRate2([inactiveShip]), [0, 0, 0]);
  });
});
