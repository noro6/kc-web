import Const, { SHIP_TYPE } from '../const';
import { MasterEquipmentExSlot, MasterEquipmentShip, MasterShipType } from '../interfaces/master';
import ItemMaster from '../item/itemMaster';
import ShipMaster from './shipMaster';
import isRestrictedByShipSlotEquipRule from './shipSlotEquipRestriction';

export interface ShipValidationMasterProvider {
  equipShips: MasterEquipmentShip;
  shipTypes: MasterShipType[];
  exSlotEquipShips: MasterEquipmentExSlot;
}

const emptyMasterProvider = (): ShipValidationMasterProvider => ({
  equipShips: {},
  shipTypes: [],
  exSlotEquipShips: {},
});

const EXPANDED_ITEM_TYPE_SET = new Set<number>(Const.EXPANDED_ITEM_TYPE);

let cachedShipTypesRef: MasterShipType[] | null = null;
let cachedShipTypesLength = -1;
let cachedShipTypeEquipMap = new Map<number, Set<number>>();

function hasOwn(obj: Record<number, unknown> | null | undefined, key: number): boolean {
  return obj != null && Object.prototype.hasOwnProperty.call(obj, key);
}

function getShipTypeEquipSet(shipTypes: MasterShipType[], shipTypeId: number): Set<number> | undefined {
  if (cachedShipTypesRef !== shipTypes || cachedShipTypesLength !== shipTypes.length) {
    const nextMap = new Map<number, Set<number>>();
    for (let i = 0; i < shipTypes.length; i += 1) {
      const entry = shipTypes[i];
      nextMap.set(entry.api_id, new Set<number>(entry.api_equip_type));
    }
    cachedShipTypesRef = shipTypes;
    cachedShipTypesLength = shipTypes.length;
    cachedShipTypeEquipMap = nextMap;
  }
  return cachedShipTypeEquipMap.get(shipTypeId);
}

let masterProvider: () => ShipValidationMasterProvider = emptyMasterProvider;

/**
 * 搭載可否の情報クラス
 * @export
 * @class ShipStock
 */
export default class ShipValidation {
  /**
   * 装備可否判定で使用するマスタデータのプロバイダを設定する
   */
  public static configureMasterProvider(provider: () => ShipValidationMasterProvider): void {
    masterProvider = provider;
  }

  /**
   * 現在設定されているマスタデータプロバイダを取得する
   */
  public static getMasterProvider(): () => ShipValidationMasterProvider {
    return masterProvider;
  }

  /**
   * 引数の装備を搭載できるかどうかを返却
   * @param {ItemMaster} item
   * @return {*}  {boolean}
   * @memberof Ship
   */
  public static isValidItem(ship: ShipMaster, item: ItemMaster, slotIndex = -1, remodel = 0): boolean {
    const { equipShips, shipTypes, exSlotEquipShips } = ShipValidation.getMasterProvider()();
    // 未指定の場合はなんでもOK
    if (ship.id === 0) {
      return true;
    }

    // Ho229 艦娘搭載不可
    if (item.id === 561) {
      return false;
    }
    // 試製景雲 => 偵察機だけど装甲空母以外搭載不可
    if (item.id === 151 && ship.type !== SHIP_TYPE.CVB) {
      return false;
    }
    // 15m二重測距儀+21号電探改二系列 => 戦艦系以外搭載不可
    if ((item.id === 142 || item.id === 460) && !ship.isBB) {
      return false;
    }
    // 51cm連装砲系 => 長門型改以上か大和型のみ搭載可
    if (item.id === 128 || item.id === 281 || item.id === 465) {
      if (ship.type2 !== 37 && !(ship.type2 === 19 && ship.version > 0)) {
        return false;
      }
    }
    // 5inch連装砲(副砲配置)集中配備 => 重巡、戦艦系、正規(装甲)空母のみ搭載可
    if (item.id === 467) {
      if (ship.type !== SHIP_TYPE.CA && !ship.isBB && ship.type !== SHIP_TYPE.CV && ship.type !== SHIP_TYPE.CVB) {
        return false;
      }
    }

    /**
     * api_mst_equip_ship
     * 艦娘に対する装備可能情報（マスタ情報より優先される）
     * 例: { 1: { api_equip_type: { 1: [1, 2, 3], 2: null } } }
     * 1: 艦娘ID
     * api_equip_type: 装備可能カテゴリ
     * 1: 装備可能カテゴリID
     * [1, 2, 3]: 装備可能カテゴリIDに対応する装備IDの配列、nullの場合、このカテゴリの装備は全て装備可能
     */
    const customEquipType = equipShips[ship.id]?.api_equip_type;
    let hasType = false;
    let allowedItemIds: number[] | null = null;
    if (customEquipType) {
      hasType = hasOwn(customEquipType, item.apiTypeId);
      if (hasType) {
        allowedItemIds = customEquipType[item.apiTypeId] ?? null;
      }
    } else {
      /**
       * api_mst_stype から事前インデックス化した Set を参照
       * 通常艦種装備可能カテゴリは装備種別IDのみの定義なので個別装備制限はない
       */
      hasType = getShipTypeEquipSet(shipTypes, ship.type)?.has(item.apiTypeId) ?? false;
    }

    // 通常スロットで装備種別が許可されていない場合は補強増設を含めすべて不可
    if (!hasType) {
      return false;
    }

    // 補強増設枠かどうか
    if (slotIndex === Const.EXPAND_SLOT_INDEX) {
      /**
       * api_ship_ids: 装備IDに対応する艦娘IDのマップ、nullの場合は該当なし
       * api_stypes: 装備IDに対応する艦種ID（駆逐、海防...）のマップ、nullの場合は該当なし
       * api_ctypes: 装備IDに対応する艦型ID（白露型、Fletcher級...）のマップ、nullの場合は該当なし
       * api_req_level: 装備IDに対応する最低限必要な改修値、このキーがない場合は制限なし
       */
      const exSlot = exSlotEquipShips[item.id];
      if (exSlot) {
        // stype:99 はタービン等の特例（通常装備種別に存在する条件は上でチェック済み）
        const isOK = hasOwn(exSlot.api_ship_ids, ship.id)
          || hasOwn(exSlot.api_stypes, ship.type)
          || hasOwn(exSlot.api_ctypes, ship.type2)
          || hasOwn(exSlot.api_stypes, 99);
        if (isOK) {
          // 改修条件 => api_req_level がないか、またはちゃんと上回っているか
          return !exSlot.api_req_level || remodel >= exSlot.api_req_level;
        }
      }
      // 補強増設可能装備種別で絞る
      if (!EXPANDED_ITEM_TYPE_SET.has(item.apiTypeId)) {
        return false;
      }
    }

    // スロット番号制限チェック
    if (slotIndex >= 0) {
      if (isRestrictedByShipSlotEquipRule({
        shipId: ship.id,
        slotNumber: slotIndex + 1,
        itemApiTypeId: item.apiTypeId,
        itemId: item.id,
      })) {
        return false;
      }
    }

    // 個別装備IDリストがある場合は含まれているか、null なら問題なし
    return allowedItemIds ? allowedItemIds.includes(item.id) : true;
  }
}
