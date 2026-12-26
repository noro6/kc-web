import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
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

  it('補強増設判定と shipTypes キャッシュ差し替え追従を正しく処理する', () => {
    const prev = ShipValidation.getMasterProvider();
    try {
      const ship = new ShipMaster({
        id: 8888,
        album: 0,
        type: 2,
        name: 'テスト駆逐改',
        yomi: 'てすと',
        s_count: 3,
        slots: [0, 0, 0],
        final: 1,
        orig: 8888,
        ver: 1,
        range: 1,
        type2: 42,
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

      const byShipId = new ItemMaster({ id: 9001, type: 12, itype: 12, name: '艦娘指定電探' });
      const byStype = new ItemMaster({ id: 9002, type: 12, itype: 12, name: '艦種指定電探' });
      const byCtype = new ItemMaster({ id: 9003, type: 12, itype: 12, name: '艦型指定電探' });
      const turbine = new ItemMaster({ id: 9004, type: 17, itype: 17, name: 'タービン特例' });
      const needRemodelExpanded = new ItemMaster({ id: 9005, type: 21, itype: 21, name: '改修条件機銃' });
      const disallowedBase = new ItemMaster({ id: 9006, type: 99, itype: 99, name: '通常不許可装備' });
      const normalExpanded = new ItemMaster({ id: 9007, type: 21, itype: 21, name: '通常増設機銃' });
      const normalNonExpanded = new ItemMaster({ id: 9008, type: 1, itype: 1, name: '非増設主砲' });

      ShipValidation.configureMasterProvider(() => ({
        equipShips: {},
        shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1, 12, 17, 21] }],
        exSlotEquipShips: {
          9001: { api_ship_ids: { 8888: 1 }, api_stypes: null, api_ctypes: null },
          9002: { api_ship_ids: null, api_stypes: { 2: 1 }, api_ctypes: null },
          9003: { api_ship_ids: null, api_stypes: null, api_ctypes: { 42: 1 } },
          9004: { api_ship_ids: null, api_stypes: { 99: 1 }, api_ctypes: null },
          9005: { api_ship_ids: { 8888: 1 }, api_stypes: null, api_ctypes: null, api_req_level: 4 },
          9006: { api_ship_ids: { 8888: 1 }, api_stypes: null, api_ctypes: null },
        },
      }));

      equal(ShipValidation.isValidItem(ship, byShipId, Const.EXPAND_SLOT_INDEX), true);
      equal(ShipValidation.isValidItem(ship, byStype, Const.EXPAND_SLOT_INDEX), true);
      equal(ShipValidation.isValidItem(ship, byCtype, Const.EXPAND_SLOT_INDEX), true);
      equal(ShipValidation.isValidItem(ship, turbine, Const.EXPAND_SLOT_INDEX), true);
      // 改修値未達は EXPANDED_ITEM_TYPE(21) でもフォールバックせず false
      equal(ShipValidation.isValidItem(ship, needRemodelExpanded, Const.EXPAND_SLOT_INDEX, 3), false);
      equal(ShipValidation.isValidItem(ship, needRemodelExpanded, Const.EXPAND_SLOT_INDEX, 4), true);
      // 通常スロット不許可カテゴリは exSlot 指定があっても不可
      equal(ShipValidation.isValidItem(ship, disallowedBase, Const.EXPAND_SLOT_INDEX), false);
      // exSlot 未登録は EXPANDED_ITEM_TYPE 該当可否で判定
      equal(ShipValidation.isValidItem(ship, normalExpanded, Const.EXPAND_SLOT_INDEX), true);
      equal(ShipValidation.isValidItem(ship, normalNonExpanded, Const.EXPAND_SLOT_INDEX), false);

      // shipTypes を同じ length の別配列へ差し替えた際もキャッシュが追従する
      ShipValidation.configureMasterProvider(() => ({
        equipShips: {},
        shipTypes: [{ api_id: 2, api_name: '駆逐艦', api_equip_type: [1] }],
        exSlotEquipShips: {
          9004: { api_ship_ids: null, api_stypes: { 99: 1 }, api_ctypes: null },
        },
      }));
      equal(ShipValidation.isValidItem(ship, turbine, Const.EXPAND_SLOT_INDEX), false);
      equal(ShipValidation.isValidItem(ship, normalNonExpanded, 0), true);
    } finally {
      ShipValidation.configureMasterProvider(prev);
    }
  });
});
