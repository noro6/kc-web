import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import isRestrictedByShipSlotEquipRule from '../src/classes/fleet/shipSlotEquipRestriction';
import ShipValidation from '../src/classes/fleet/shipValidation';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ItemMaster from '../src/classes/item/itemMaster';

describe('ship slot equip restrictions', () => {
  it('伊勢改二/日向改二の3-5スロットは主砲系を禁止する', () => {
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 553,
        slotNumber: 3,
        itemApiTypeId: 2,
        itemId: 1,
      }),
      true,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 554,
        slotNumber: 5,
        itemApiTypeId: 3,
        itemId: 1,
      }),
      true,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 553,
        slotNumber: 2,
        itemApiTypeId: 2,
        itemId: 1,
      }),
      false,
    );
  });

  it('夕張改二系の4/5スロット制限を艦ごとに判定する', () => {
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 622,
        slotNumber: 4,
        itemApiTypeId: 5,
        itemId: 1,
      }),
      true,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 623,
        slotNumber: 4,
        itemApiTypeId: 22,
        itemId: 1,
      }),
      true,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 624,
        slotNumber: 4,
        itemApiTypeId: 22,
        itemId: 1,
      }),
      false,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 622,
        slotNumber: 5,
        itemApiTypeId: 13,
        itemId: 1,
      }),
      true,
    );
  });

  it('能代/矢矧系の魚雷制限を判定する', () => {
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 662,
        slotNumber: 4,
        itemApiTypeId: 22,
        itemId: 1,
      }),
      true,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 668,
        slotNumber: 4,
        itemApiTypeId: 22,
        itemId: 1,
      }),
      false,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 668,
        slotNumber: 4,
        itemApiTypeId: 5,
        itemId: 1,
      }),
      true,
    );
  });

  it('防空駆逐/改三系の4スロット制限を判定する', () => {
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 963,
        slotNumber: 4,
        itemApiTypeId: 13,
        itemId: 1,
      }),
      true,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 961,
        slotNumber: 4,
        itemApiTypeId: 13,
        itemId: 1,
      }),
      false,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 1035,
        slotNumber: 4,
        itemApiTypeId: 1,
        itemId: 1,
      }),
      true,
    );
  });

  it('改二補シリーズの4スロットは機銃/戦闘糧食のみ許可する', () => {
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 743,
        slotNumber: 4,
        itemApiTypeId: 21,
        itemId: 1,
      }),
      false,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 744,
        slotNumber: 4,
        itemApiTypeId: 43,
        itemId: 1,
      }),
      false,
    );
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 745,
        slotNumber: 4,
        itemApiTypeId: 1,
        itemId: 1,
      }),
      true,
    );
  });

  it('装備ID指定の制限も判定できる', () => {
    equal(
      isRestrictedByShipSlotEquipRule({
        shipId: 1,
        slotNumber: 1,
        itemApiTypeId: 99,
        itemId: 10,
        restrictions: [
          {
            shipIds: [1],
            slots: [1],
            deny: { itemIds: [10] },
            note: 'test',
          },
        ],
      }),
      true,
    );
  });
});

describe('ShipValidation master provider DI', () => {
  it('未設定時は安全に false へフォールバックし、注入後は装備可否を判定する', () => {
    const prev = ShipValidation.getMasterProvider();
    try {
      ShipValidation.configureMasterProvider(() => ({
        equipShips: {},
        shipTypes: [],
        exSlotEquipShips: {},
      }));
      const ship = new ShipMaster({
        id: 9999,
        album: 0,
        type: 2,
        name: 'テスト駆逐艦',
        yomi: 'てすと',
        s_count: 3,
        slots: [0, 0, 0],
        final: 1,
        orig: 9999,
        ver: 0,
        range: 1,
        type2: 1,
        hp: 30,
        hp2: 30,
        max_hp: 35,
        fire: 50,
        torpedo: 80,
        anti_air: 50,
        armor: 50,
        luck: 10,
        max_luck: 50,
        min_scout: 10,
        scout: 40,
        min_asw: 20,
        asw: 60,
        min_avoid: 40,
        avoid: 80,
        speed: 10,
        before: 0,
        next_lv: 0,
        sort: 0,
        fuel: 15,
        ammo: 20,
        blueprints: 0,
        reports: 0,
        catapults: 0,
      });
      const gun = new ItemMaster({
        id: 9999,
        type: 1,
        itype: 1,
        name: 'テスト小口径主砲',
      });
      equal(ShipValidation.isValidItem(ship, gun, 0), false);

      ShipValidation.configureMasterProvider(() => ({
        equipShips: {},
        shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1] }],
        exSlotEquipShips: {},
      }));
      equal(ShipValidation.isValidItem(ship, gun, 0), true);

      // 個別艦娘定義が艦種定義より優先される
      ShipValidation.configureMasterProvider(() => ({
        equipShips: {
          9999: { api_equip_type: { 1: [9998] } },
        },
        shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1] }],
        exSlotEquipShips: {},
      }));
      equal(ShipValidation.isValidItem(ship, gun, 0), false);
    } finally {
      ShipValidation.configureMasterProvider(prev);
    }
  });
});
