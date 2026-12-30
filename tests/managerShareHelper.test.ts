import { deepEqual, equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import Convert from '../src/classes/convert';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import type { MasterShip } from '../src/classes/interfaces/master';
import OutputHistory from '../src/classes/saveData/outputHistory';
import {
  buildKantaiSarashiUrl,
  buildStockShareUrl,
  extractHistoryYears,
} from '../src/lib/managerShareHelper';

function makeMaster(id: number, orig: number, ver: number): ShipMaster {
  return new ShipMaster({ id, orig, ver } as MasterShip);
}

function makeStock(id: number, level: number): ShipStock {
  const s = new ShipStock();
  s.id = id;
  s.level = level;
  return s;
}

describe('buildKantaiSarashiUrl', () => {
  it('空配列のときはベース URL を返すこと', () => {
    equal(buildKantaiSarashiUrl([], []), 'http://kancolle-calc.net/kanmusu_list.html');
  });

  it('通常艦と id=699->645 特例をレベル降順でエンコードすること', () => {
    const masters = [
      makeMaster(1, 1, 0),
      makeMaster(2, 1, 1),
      makeMaster(699, 699, 0),
      makeMaster(700, 699, 1),
    ];
    const stocks = [
      makeStock(1, 40),
      makeStock(2, 99),
      makeStock(699, 80),
      makeStock(700, 120),
    ];

    const url = buildKantaiSarashiUrl(stocks, masters);
    const expected = `http://kancolle-calc.net/kanmusu_list.html?data=${Convert.encode64('.2|1:99.2,40.1|645:120.2,80.1')}`;
    equal(url, expected);
  });
});

describe('extractHistoryYears', () => {
  it('重複を除いて出現順に 4 桁年を抽出すること', () => {
    const h1 = new OutputHistory();
    h1.createdAt = '2024/01/15 10:00:00';
    const h2 = new OutputHistory();
    h2.createdAt = '2025/03/02 11:00:00';
    const h3 = new OutputHistory();
    h3.createdAt = '2024/12/31 23:59:59';
    const h4 = new OutputHistory();
    h4.createdAt = '';
    const h5 = new OutputHistory();
    h5.createdAt = 'invalid';

    deepEqual(extractHistoryYears([h1, h2, h3, h4, h5]), [2024, 2025]);
  });
});

describe('buildStockShareUrl', () => {
  it('stockId から共有閲覧 URL を組み立てること', () => {
    equal(buildStockShareUrl('', 'https://noro6.net', '/kc-web/'), '');
    equal(
      buildStockShareUrl('abc123', 'https://noro6.net', '/kc-web/'),
      'https://noro6.net/kc-web/?stockid=abc123',
    );
  });
});
