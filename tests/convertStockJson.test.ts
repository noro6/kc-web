import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Convert from '../src/classes/convert';

describe('Convert stock JSON parsing', () => {
  it('reads item stock JSON from analytics, raw API, and svdata formats', () => {
    const analytics = JSON.stringify([
      { id: 1, lv: 0 },
      { id: 1, lv: 0 },
      { id: 2, lv: 10 },
      { id: 2, lv: 12 }, // clamped to 10
    ]);
    const fromAnalytics = Convert.readItemStockJson(analytics);
    assert.equal(fromAnalytics.length, 2);
    assert.equal(fromAnalytics[0].id, 1);
    assert.equal(fromAnalytics[0].num[0], 2);
    assert.equal(fromAnalytics[1].id, 2);
    assert.equal(fromAnalytics[1].num[10], 2);

    const rawApi = JSON.stringify([
      { api_slotitem_id: 10, api_level: 4 },
      { api_slotitem_id: 10, api_level: 4 },
    ]);
    const fromRawApi = Convert.readItemStockJson(rawApi);
    assert.equal(fromRawApi.length, 1);
    assert.equal(fromRawApi[0].id, 10);
    assert.equal(fromRawApi[0].num[4], 2);

    const svdata = `svdata=${JSON.stringify({
      api_result: 1,
      api_data: {
        api_slot_item: [
          { api_slotitem_id: 5, api_level: 6, api_locked: 1 },
          { api_slotitem_id: 6, api_level: 0, api_locked: 0 },
        ],
      },
    })}`;
    const fromSvdataAll = Convert.readItemStockJson(svdata, false);
    assert.equal(fromSvdataAll.length, 2);
    const fromSvdataLocked = Convert.readItemStockJson(svdata, true);
    assert.equal(fromSvdataLocked.length, 1);
    assert.equal(fromSvdataLocked[0].id, 5);
    assert.equal(fromSvdataLocked[0].num[6], 1);
  });

  it('rejects ship analytics payloads in Convert.readItemStockJson', () => {
    const newFormat = JSON.stringify([
      { id: 1000, ship_id: 1, lv: 99, st: [0, 0, 0, 0, 0, 0, 0], exp: [1000000, 0, 0], area: 0, ex: 0, sp: [] },
    ]);
    assert.deepEqual(Convert.readItemStockJson(newFormat), []);

    const oldFormat = JSON.stringify([
      { id: 1, lv: 50, exp: [122500, 0, 0], st: [0, 0, 0, 0, 0, 0, 0], ex: 0, area: 0 },
    ]);
    assert.deepEqual(Convert.readItemStockJson(oldFormat), []);

    const withNull = JSON.stringify([null, { id: 3, lv: 1 }]);
    const parsed = Convert.readItemStockJson(withNull);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].id, 3);
    assert.equal(parsed[0].num[1], 1);
  });

  it('detects low-level and unlocked ship payloads with readShipStockJson(value, false, 1)', () => {
    const lv1Analytics = JSON.stringify([
      { id: 1000, ship_id: 1, lv: 1, st: [0, 0, 0, 0, 0, 0, 0], exp: [0, 100, 0], area: 0, ex: 0, sp: [] },
    ]);
    assert.equal(Convert.readShipStockJson(lv1Analytics, false, 10).length, 0);
    assert.equal(Convert.readShipStockJson(lv1Analytics, false, 1).length, 1);

    const unlockedSvdata = `svdata=${JSON.stringify({
      api_result: 1,
      api_data: {
        api_ship: [
          {
            api_id: 1000,
            api_ship_id: 1,
            api_lv: 1,
            api_exp: [0, 100, 0],
            api_kyouka: [0, 0, 0, 0, 0, 0, 0],
            api_slot_ex: 0,
            api_sally_area: 0,
            api_sp_effect_items: [],
            api_locked: 0,
          },
        ],
      },
    })}`;
    assert.equal(Convert.readShipStockJson(unlockedSvdata, true, 1).length, 0);
    assert.equal(Convert.readShipStockJson(unlockedSvdata, false, 1).length, 1);
  });
});
