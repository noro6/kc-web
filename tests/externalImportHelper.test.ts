import { deepEqual, equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import Airbase from '../src/classes/airbase/airbase';
import AirbaseInfo from '../src/classes/airbase/airbaseInfo';
import CalcManager from '../src/classes/calcManager';
import { AB_MODE, FLEET_TYPE } from '../src/classes/const';
import BattleInfo from '../src/classes/enemy/battleInfo';
import Enemy from '../src/classes/enemy/enemy';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import { MasterShip } from '../src/classes/interfaces/master';
import ShipStock from '../src/classes/fleet/shipStock';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  mergeImportedCalcManager,
  mergeShipStockWithoutArea,
  parseUrlFragments,
  parseUrlParams,
  shouldConfirmAreaOverwrite,
} from '../src/classes/saveData/externalImportHelper';

function makeShip(id: number): Ship {
  const master = new ShipMaster({ id } as MasterShip);
  return new Ship({ master });
}

function makeEnemy(id: number): Enemy {
  const master = new EnemyMaster();
  master.id = id;
  return new Enemy(master);
}

function makeItem(id: number): Item {
  const master = new ItemMaster();
  master.id = id;
  return new Item({ master });
}

function makeStock(uniqueId: number, area: number): ShipStock {
  const s = new ShipStock();
  s.id = 1;
  s.uniqueId = uniqueId;
  s.area = area;
  return s;
}

describe('externalImportHelper', () => {
  it('parseUrlParams は空文字と複数クエリパラメータを正しくデコードする', () => {
    deepEqual(parseUrlParams(''), {});
    deepEqual(
      parseUrlParams('?data=abc%2B1&d=xyz&predeck=%7B%7D&stockid=s1&flag'),
      {
        data: 'abc+1',
        d: 'xyz',
        predeck: '{}',
        stockid: 's1',
        flag: '',
      },
    );

    const originalError = console.error;
    console.error = () => undefined;
    try {
      deepEqual(parseUrlParams('?data=%E0%A4%A&d=valid'), { d: 'valid' });
    } finally {
      console.error = originalError;
    }
  });

  it('parseUrlFragments は import: なし・不正JSON・正常データを処理できる', () => {
    deepEqual(parseUrlFragments(''), { hasImport: false, fragments: {} });
    deepEqual(parseUrlFragments('#/aircalc'), { hasImport: false, fragments: {} });

    const originalError = console.error;
    console.error = () => undefined;
    try {
      const broken = parseUrlFragments('#/import:%7Bbroken');
      equal(broken.hasImport, true);
      deepEqual(broken.fragments, {});

      const invalidEncoded = parseUrlFragments('#/import:%E0%A4%A');
      equal(invalidEncoded.hasImport, true);
      deepEqual(invalidEncoded.fragments, {});
    } finally {
      console.error = originalError;
    }

    const payload = encodeURIComponent(JSON.stringify({
      saveData: 'saved-string',
      predeck: { version: 4 },
      ships: [{ id: 1, lv: 99, exp: [1000000, 0, 0], st: [0, 0, 0, 0, 0], area: 2 }],
      items: [{ id: 1, lv: 10 }],
    }));
    const valid = parseUrlFragments(`#/import:${payload}`);
    equal(valid.hasImport, true);
    equal(valid.fragments.saveData, 'saved-string');
    equal(valid.fragments.predeck, JSON.stringify({ version: 4 }));
    equal((valid.fragments.ships ?? []).length, 1);
    equal((valid.fragments.items ?? []).length, 1);
  });

  it('shouldConfirmAreaOverwrite は旧版連番や札変化なしを除外し、札変更時のみ true を返す', () => {
    // 空配列
    equal(shouldConfirmAreaOverwrite([], []), false);
    // 旧版連番 (uniqueId === length)
    equal(shouldConfirmAreaOverwrite([makeStock(1, 0)], [makeStock(1, 2)]), false);
    // 札変化なし
    equal(shouldConfirmAreaOverwrite([makeStock(10, 1)], [makeStock(10, 1)]), false);
    // 同一 uniqueId で札が異なる
    equal(shouldConfirmAreaOverwrite([makeStock(10, 1)], [makeStock(10, 2)]), true);
  });

  it('mergeShipStockWithoutArea は既存艦の札のみ維持し、新規艦の札はそのまま残す', () => {
    const current = [makeStock(10, 3), makeStock(20, 0)];
    const incoming = [makeStock(10, 5), makeStock(30, 7)];
    const merged = mergeShipStockWithoutArea(current, incoming);
    equal(merged[0].area, 3);
    equal(merged[1].area, 7);
  });

  it('mergeImportedCalcManager は既存編集状態の敵・基地・派遣先・第5艦隊以降・連合フラグ・艦隊名を引き継ぐ', () => {
    const current = new CalcManager();
    current.battleInfo = new BattleInfo({ fleets: [new EnemyFleet({ enemies: [makeEnemy(1501)] })] });
    current.airbaseInfo = new AirbaseInfo({
      airbases: [
        new Airbase({ items: [makeItem(1)], mode: AB_MODE.BATTLE, battleTarget: [3, 4] }),
      ],
    });
    current.fleetInfo = new FleetInfo({
      isUnion: true,
      fleetType: FLEET_TYPE.STF,
      fleets: [
        new Fleet({ ships: [makeShip(1)] }),
        new Fleet({ ships: [makeShip(2)] }),
        new Fleet({ ships: [makeShip(3)] }),
        new Fleet({ ships: [makeShip(4)] }),
        new Fleet({ ships: [makeShip(5)] }),
      ],
      fleetNames: ['旧1', '旧2', '旧3', '旧4', '旧5'],
    });

    // 1. 敵空・基地出撃あり・艦隊2つ (importFleetName = true)
    const incoming = new CalcManager();
    incoming.battleInfo = new BattleInfo({ fleets: [new EnemyFleet()] });
    incoming.airbaseInfo = new AirbaseInfo({
      airbases: [
        new Airbase({ items: [makeItem(2)], mode: AB_MODE.BATTLE, battleTarget: [1, 1] }),
      ],
    });
    incoming.fleetInfo = new FleetInfo({
      fleets: [
        new Fleet({ ships: [makeShip(101)] }),
        new Fleet({ ships: [makeShip(102)] }),
      ],
      fleetNames: ['新1', ''],
    });

    mergeImportedCalcManager(incoming, current, true);
    equal(incoming.battleInfo, current.battleInfo);
    deepEqual(incoming.airbaseInfo.airbases[0].battleTarget, [3, 4]);
    equal(incoming.fleetInfo.fleets.length, 5);
    equal(incoming.fleetInfo.fleets[4].ships[0].data.id, 5);
    equal(incoming.fleetInfo.isUnion, true);
    equal(incoming.fleetInfo.fleetType, FLEET_TYPE.STF);
    deepEqual(incoming.fleetInfo.fleetNames.slice(0, 5), ['新1', '旧2', '旧3', '旧4', '旧5']);

    // 2. 基地空・編成空なら旧状態を丸ごと維持
    const emptyIncoming = new CalcManager();
    emptyIncoming.battleInfo = new BattleInfo({ fleets: [new EnemyFleet()] });
    emptyIncoming.airbaseInfo = new AirbaseInfo({ airbases: [new Airbase()] });
    emptyIncoming.fleetInfo = new FleetInfo({ fleets: [new Fleet()] });
    mergeImportedCalcManager(emptyIncoming, current, false);
    equal(emptyIncoming.airbaseInfo, current.airbaseInfo);
    equal(emptyIncoming.fleetInfo, current.fleetInfo);

    // 3. currentManager なし + importFleetName = false なら艦隊名が空に初期化される
    const standalone = new CalcManager();
    standalone.fleetInfo = new FleetInfo({
      fleets: [new Fleet({ ships: [makeShip(201)] })],
      fleetNames: ['外部名'],
    });
    mergeImportedCalcManager(standalone, undefined, false);
    equal(standalone.fleetInfo.fleetNames[0], '');
  });
});
