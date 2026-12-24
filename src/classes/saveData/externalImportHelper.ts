import Convert from '../convert';
import CalcManager from '../calcManager';
import FleetInfo from '../fleet/fleetInfo';
import ShipStock from '../fleet/shipStock';
import ItemStock from '../item/itemStock';
import Airbase from '../airbase/airbase';
import AirbaseInfo from '../airbase/airbaseInfo';
import { AB_MODE } from '../const';

export interface ParsedUrlParams {
  data?: string;
  d?: string;
  predeck?: string;
  stockid?: string;
  [key: string]: string | undefined;
}

export interface ParsedUrlFragments {
  predeck?: string;
  ships?: ShipStock[];
  items?: ItemStock[];
  saveData?: string;
}

/**
 * URL クエリ文字列 (?a=b&c=d) をデコード済みオブジェクトへ変換する
 */
export function parseUrlParams(search: string): ParsedUrlParams {
  if (!search) {
    return {};
  }
  const retVal: ParsedUrlParams = {};
  const array = search.slice(1).split('&');
  for (let i = 0; i < array.length; i += 1) {
    const str = array[i];
    const set = str.split('=');
    try {
      retVal[set[0]] = set[1] !== undefined ? decodeURIComponent(set[1]) : '';
    } catch (error) {
      // 不正なパーセントエンコーディングのパラメータは安全にスキップする
      console.error(error);
    }
  }
  return retVal;
}

/**
 * URL フラグメント (#...import:...) から編成・艦娘・装備データを抽出する
 */
export function parseUrlFragments(hash: string): { hasImport: boolean; fragments: ParsedUrlFragments } {
  if (!hash) {
    return { hasImport: false, fragments: {} };
  }
  const sp = hash.split('import:');
  if (!sp || sp.length < 2) {
    return { hasImport: false, fragments: {} };
  }

  const fragments: ParsedUrlFragments = {};
  let json: { ships?: unknown; items?: unknown; predeck?: unknown; saveData?: unknown };
  try {
    const dataString = decodeURIComponent(sp[1]);
    json = JSON.parse(dataString) as { ships?: unknown; items?: unknown; predeck?: unknown; saveData?: unknown };
  } catch (error) {
    // 読み込んだデータが何かおかしい
    console.error(error);
    return { hasImport: true, fragments };
  }

  try {
    fragments.saveData = json.saveData ? `${json.saveData}` : '';
  } catch (e) {
    console.error(e);
  }
  try {
    fragments.predeck = JSON.stringify(json.predeck);
  } catch (e) {
    console.error(e);
  }
  try {
    fragments.ships = Convert.readShipStockJson(json.ships ? JSON.stringify(json.ships) : '');
  } catch (e) {
    console.error(e);
  }
  try {
    fragments.items = Convert.readItemStockJson(json.items ? JSON.stringify(json.items) : '');
  } catch (e) {
    console.error(e);
  }

  return { hasImport: true, fragments };
}

/**
 * 取込予定の在籍艦娘データで既存札の上書き確認が必要かを判定する
 */
export function shouldConfirmAreaOverwrite(current: readonly ShipStock[], incoming: readonly ShipStock[]): boolean {
  // 旧版かどうかチェック => uniqueIdが仕事しているなら札置き換え判定が出せる (今までは連番を振ってきたので、ユニークidの最大と登録隻数が一致しているかで判定できる)
  if (
    current.length > 0
    && current[current.length - 1].uniqueId !== current.length
    && incoming.length > 0
    && incoming[incoming.length - 1].uniqueId !== incoming.length
  ) {
    return incoming.some((w) => current.some((v) => v.uniqueId === w.uniqueId && v.area !== w.area));
  }
  return false;
}

/**
 * 取込予定の在籍艦娘データへ既存データの札情報を引き継ぐ
 */
export function mergeShipStockWithoutArea(current: readonly ShipStock[], incoming: ShipStock[]): ShipStock[] {
  for (let i = 0; i < incoming.length; i += 1) {
    const stock = incoming[i];
    // 過去の(現在登録されている)札を取得
    const old = current.find((v) => v.uniqueId === stock.uniqueId);
    if (old) {
      stock.area = old.area;
    }
  }
  return incoming;
}

/**
 * デッキビルダー等から復元された CalcManager に現在の編集状態の不足情報を補完して返す
 */
export function mergeImportedCalcManager(
  manager: CalcManager,
  currentManager: CalcManager | undefined,
  importFleetName: boolean,
): CalcManager {
  if (currentManager) {
    if (!manager.battleInfo.fleets.some((v) => v.enemies.some((i) => i.data.id > 0))) {
      // 敵情報が空のデータなら元の情報を使う
      manager.battleInfo = currentManager.battleInfo;
    }
    if (!manager.airbaseInfo.airbases.some((v) => v.items.some((i) => i.data.id > 0))) {
      // 基地が空のデータなら元の情報を使う
      manager.airbaseInfo = currentManager.airbaseInfo;
    } else if (currentManager.airbaseInfo.airbases.some((v) => v.mode === AB_MODE.BATTLE)) {
      // 元の基地データのうち出撃情報がある場合、派遣先を流用
      /** 今現在開いているデータの基地 */
      const base = currentManager.airbaseInfo.airbases;
      /** デッキビルダーから復元された基地データ */
      const newBase = manager.airbaseInfo.airbases;
      const airbases: Airbase[] = [];
      for (let i = 0; i < base.length; i += 1) {
        const oldBase = base[i];
        if (oldBase.mode === AB_MODE.BATTLE && newBase[i] && newBase[i].mode === AB_MODE.BATTLE) {
          // 派遣先だけ置き換え
          airbases.push(new Airbase({ airbase: newBase[i], battleTarget: oldBase.battleTarget }));
        } else {
          airbases.push(newBase[i]);
        }
      }
      manager.airbaseInfo = new AirbaseInfo({ info: manager.airbaseInfo, airbases });
    }
    if (!manager.fleetInfo.fleets.some((v) => v.ships.some((s) => s.data.id > 0))) {
      // 編成が空のデータなら元の情報を使う
      manager.fleetInfo = currentManager.fleetInfo;
    } else {
      // 元の艦隊をなるべく消したくないのでいろいろやる
      /** 今現在開いているデータの艦隊 */
      const baseFleets = currentManager.fleetInfo.fleets;
      /** デッキビルダーから復元された艦隊データ */
      const newFleets = manager.fleetInfo.fleets;
      for (let i = 0; i < baseFleets.length; i += 1) {
        if (newFleets.length < i + 1) {
          // デッキビルダーは第5艦隊以降はないためおおむねそれを復元するための処理
          newFleets.push(baseFleets[i]);
        }
      }

      // デッキビルダーに名前があればそれを使い、なければ今のタブ名を残す（設定OFFなら今のタブ名を残す）
      const fleetNames = FleetInfo.resolveImportedFleetNames(
        newFleets.length,
        manager.fleetInfo.fleetNames,
        currentManager.fleetInfo.fleetNames,
        importFleetName,
      );
      manager.fleetInfo.fleetNames.splice(0, manager.fleetInfo.fleetNames.length, ...fleetNames);

      // 今開いているデータが連合かどうか
      if (currentManager.fleetInfo.isUnion) {
        manager.fleetInfo = new FleetInfo({ info: manager.fleetInfo, isUnion: true, fleetType: currentManager.fleetInfo.fleetType });
      }
    }
  } else if (!importFleetName) {
    const fleetNames = FleetInfo.resolveImportedFleetNames(
      manager.fleetInfo.fleets.length,
      manager.fleetInfo.fleetNames,
      undefined,
      false,
    );
    manager.fleetInfo = new FleetInfo({ info: manager.fleetInfo, fleetNames });
  }
  return manager;
}
