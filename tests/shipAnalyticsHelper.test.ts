import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import {
  buildRemodelItemPlanRows,
  buildShipAnalytics,
  getMedianValue,
} from '../src/lib/shipAnalyticsHelper';

function makeShip(partial: Partial<{
  id: number;
  name: string;
  type: number;
  ver: number;
  orig: number;
  next_lv: number;
  sort: number;
  blueprints: number;
  reports: number;
  catapults: number;
}>): ShipMaster {
  return new ShipMaster({
    id: partial.id ?? 1,
    album: partial.id ?? 1,
    name: partial.name ?? 'Ship',
    yomi: 'シップ',
    type: partial.type ?? 2,
    type2: 12,
    s_count: 3,
    ver: partial.ver ?? 0,
    final: 0,
    range: 1,
    hp: 30,
    hp2: 36,
    max_hp: 40,
    fire: 50,
    torpedo: 80,
    anti_air: 50,
    armor: 50,
    luck: 12,
    max_luck: 59,
    min_scout: 10,
    scout: 40,
    min_asw: 20,
    asw: 70,
    min_avoid: 40,
    avoid: 90,
    speed: 10,
    before: 0,
    next_lv: partial.next_lv ?? 50,
    sort: partial.sort ?? partial.id ?? 1,
    slots: [0, 0, 0],
    orig: partial.orig ?? partial.id ?? 1,
    fuel: 15,
    ammo: 20,
    blueprints: partial.blueprints ?? 0,
    reports: partial.reports ?? 0,
    catapults: partial.catapults ?? 0,
    can_rem: 0,
    imp: [],
    s_imp: [],
  } as unknown as ConstructorParameters<typeof ShipMaster>[0]);
}

function makeStock(partial: Partial<ShipStock>): ShipStock {
  const s = new ShipStock();
  s.id = partial.id ?? 1;
  s.uniqueId = partial.uniqueId ?? 1;
  s.level = partial.level ?? 1;
  s.exp = partial.exp ?? 0;
  s.releaseExpand = partial.releaseExpand ?? false;
  s.improvement = partial.improvement ?? {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 0,
  };
  return s;
}

describe('shipAnalyticsHelper', () => {
  it('calculates median for odd, even, and empty arrays', () => {
    assert.equal(getMedianValue([]), 0);
    assert.equal(getMedianValue([10, 50, 20]), 20);
    assert.equal(getMedianValue([10, 20, 30, 40]), 25);
  });

  it('computes KPIs, maruyu rank, summary rows, EXP ranking, and remodel item counts', () => {
    const v0 = makeShip({ id: 10, orig: 10, ver: 0, name: 'TestBase', type: 2, next_lv: 30, blueprints: 1 });
    const v1 = makeShip({ id: 11, orig: 10, ver: 1, name: 'TestKai', type: 2, next_lv: 70, blueprints: 2, reports: 1, catapults: 1 });
    const v2 = makeShip({ id: 12, orig: 10, ver: 2, name: 'TestK2', type: 2, next_lv: 0 });
    const maruyu = makeShip({ id: 163, orig: 163, ver: 0, name: 'Maruyu', type: 13 });

    const stocks = [
      makeStock({
        id: 11,
        uniqueId: 1,
        level: 105,
        exp: 1200000,
        releaseExpand: true,
        improvement: { fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 20, hp: 2, asw: 5 },
      }),
      makeStock({ id: 163, uniqueId: 2, level: 20, exp: 19000 }),
    ];

    const res = buildShipAnalytics({
      allShips: [v0, v1, v2, maruyu],
      shipStock: stocks,
      levelRange: [1, Const.MAX_LEVEL],
      totalLabel: '合計',
    });

    assert.equal(res.kpi.allShipCount, 2);
    assert.equal(res.kpi.allMarriageCount, 1);
    assert.equal(res.kpi.allExSlotCount, 1);
    assert.equal(res.kpi.totalHPImprovement, 2);
    assert.equal(res.kpi.totalASWImprovement, 5);
    assert.equal(res.kpi.totalLuckImprovement, 20);
    // maruyuCount(1) + floor((20 - 4.5) / 1.6) = 1 + 9 = 10
    assert.equal(res.kpi.maruyuRank, 10);
    // Consumed from v0 (< v1): 1 blueprint
    assert.equal(res.kpi.totalBluePrints, 1);
    // Planned from v1..v2 (>= v1): 2 bp, 1 report, 1 catapult
    assert.equal(res.kpi.totalBluePrintsPlan, 2);
    assert.equal(res.kpi.totalActionReportsPlan, 1);
    assert.equal(res.kpi.totalCatapultsPlan, 1);

    const totalRow = res.summaryRows.find((r) => r.isTotal);
    assert.ok(totalRow);
    assert.equal(totalRow.count, 2);
    assert.equal(totalRow.minLevel, 20);
    assert.equal(totalRow.expRate, 100);

    assert.equal(res.expRankRows[0].id, 10);
    assert.equal(res.expRankRows[0].rank, 1);
    assert.equal(res.expRankRows[0].master?.id, 10);
    assert.equal(res.stackedLabels[res.stackedLabels.length - 1], '1～');
  });

  it('builds remodel plan rows for both needed and consumed modes', () => {
    const v0 = makeShip({ id: 10, orig: 10, ver: 0, name: 'TestBase', next_lv: 30, blueprints: 1 });
    const v1 = makeShip({ id: 11, orig: 10, ver: 1, name: 'TestKai', next_lv: 70, blueprints: 2 });
    const v2 = makeShip({ id: 12, orig: 10, ver: 2, name: 'TestK2', next_lv: 0 });
    const stock = makeStock({ id: 11, uniqueId: 1, level: 50, exp: 122500 });

    const planned = buildRemodelItemPlanRows({
      allShips: [v0, v1, v2],
      shipStock: [stock],
      levelRange: [1, Const.MAX_LEVEL],
      usedMode: false,
      itemKind: 'blueprint',
    });
    assert.equal(planned.length, 1);
    assert.equal(planned[0].blueprints, 2);
    assert.ok(planned[0].details[0].requireEXP > 0);

    const consumed = buildRemodelItemPlanRows({
      allShips: [v0, v1, v2],
      shipStock: [stock],
      levelRange: [1, Const.MAX_LEVEL],
      usedMode: true,
      itemKind: 'blueprint',
    });
    assert.equal(consumed.length, 1);
    assert.equal(consumed[0].blueprints, 1);
    assert.equal(consumed[0].details[0].requireEXP, 0);
  });
});
