import { deepEqual, equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import {
  buildSlotExpansionPatternBreakdowns,
  buildSlotExpansionShipRows,
  buildSlotExpansionSlotBreakdowns,
  computeMySlotExpansionSummary,
  getDistPercentileValue,
} from '../src/classes/fleet/slotExpansionStaticsHelper';
import { MasterShip } from '../src/classes/interfaces/master';
import {
  AnalyzeSlotExpansionShipV2,
  AnalyzeSlotExpansionV2,
  DistStatV2,
} from '../src/classes/saveData/userStockShare';

const PCTS = [1, 5, 10, 20, 50, 80, 90, 95, 99];

function makeDist(values: number[], avg = 2, med = 2, max = 10): DistStatV2 {
  return { avg, med, div: 1, max, p: values };
}

function createMaster(id: number, slots: number[]): ShipMaster {
  const ship: MasterShip = {
    id,
    album: id,
    type: 11,
    name: `テスト艦${id}`,
    yomi: 'てすと',
    s_count: slots.length,
    slots,
    final: 1,
    orig: id,
    ver: 1,
    range: 3,
    type2: 1,
    hp: 70,
    hp2: 71,
    max_hp: 80,
    fire: 40,
    torpedo: 0,
    anti_air: 50,
    armor: 40,
    luck: 20,
    max_luck: 80,
    min_scout: 50,
    scout: 90,
    min_asw: 0,
    asw: 0,
    min_avoid: 40,
    avoid: 80,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: 1,
    fuel: 60,
    ammo: 60,
    blueprints: 0,
    reports: 0,
    catapults: 0,
  };
  return new ShipMaster(ship);
}

function createStock(id: number, level: number, slots: number[]): ShipStock {
  const s = new ShipStock();
  s.id = id;
  s.level = level;
  s.slots = slots;
  return s;
}

describe('slotExpansionStaticsHelper', () => {
  it('getDistPercentileValue は対象パーセンタイルの値を返し、未存在時は null を返す', () => {
    const dist = makeDist([1, 1, 2, 2, 4, 6, 8, 9, 12], 4, 4, 15);
    equal(getDistPercentileValue(dist, PCTS, 80), 6);
    equal(getDistPercentileValue(dist, PCTS, 75), null);
  });

  it('computeMySlotExpansionSummary はサブ艦を含めて最多増設（同点は高Lv）とパーセンタイルを算出する', () => {
    const masterA = createMaster(101, [24, 24, 18, 12]);
    const masterB = createMaster(102, [18, 18, 12, 6]);
    const masterMap = new Map<number, ShipMaster>([
      [101, masterA],
      [102, masterB],
    ]);

    const stocks: ShipStock[] = [
      // 未増設
      createStock(102, 120, [18, 18, 12, 6]),
      // +2 増設（Lv110）
      createStock(101, 110, [26, 24, 18, 12]),
      // +2 増設（Lv150 -> 同点のため高Lvのこちらを best とする）
      createStock(101, 150, [24, 26, 18, 12]),
      // +1 増設（Lv99）
      createStock(101, 99, [25, 24, 18, 12]),
    ];

    const slotExpansion: AnalyzeSlotExpansionV2 = {
      admirals: 100,
      topAdmirals: 20,
      totalSlots: 400,
      totalShips: 200,
      totalSlotsDist: makeDist([1, 1, 2, 3, 5, 8, 12, 16, 25], 5.5, 5, 30),
      expandedShipsDist: makeDist([1, 1, 1, 2, 3, 5, 7, 9, 15], 3.2, 3, 20),
      byShipType: [],
      ships: [],
    };

    const res = computeMySlotExpansionSummary(stocks, masterMap, slotExpansion, PCTS);
    equal(res.totalAddedSlots, 5);
    equal(res.expandedShipCount, 3);
    equal(res.expandedShipTypeCount, 1);
    equal(res.totalSlotsPercentile?.percentile, 50);
    equal(res.expandedShipsPercentile?.percentile, 50);

    const sumA = res.byShipId.get(101);
    equal(sumA?.ownedCount, 3);
    equal(sumA?.expandedCount, 3);
    equal(sumA?.totalAdded, 5);
    equal(sumA?.maxAdded, 2);
    equal(sumA?.maxLevel, 150);
    deepEqual(sumA?.bestDiffs, [0, 2, 0, 0]);
    deepEqual(sumA?.bestSlots, [24, 26, 18, 12]);

    const sumB = res.byShipId.get(102);
    equal(sumB?.ownedCount, 1);
    equal(sumB?.expandedCount, 0);
    equal(sumB?.totalAdded, 0);

    // 増設未実施または slotExpansion 不在時はパーセンタイル null
    const noneRes = computeMySlotExpansionSummary(
      [createStock(102, 120, [18, 18, 12, 6])],
      masterMap,
      slotExpansion,
      PCTS,
    );
    equal(noneRes.totalSlotsPercentile, null);
    equal(noneRes.expandedShipsPercentile, null);

    const noServerRes = computeMySlotExpansionSummary(stocks, masterMap, undefined, PCTS);
    equal(noServerRes.totalSlotsPercentile, null);
    equal(noServerRes.expandedShipsPercentile, null);
  });

  it('computeMySlotExpansionSummary は未増設の最高Lv艦より後ろに同点増設の低Lv→高Lvが来ても高Lv増設艦を選ぶ', () => {
    const masterA = createMaster(101, [24, 24, 18, 12]);
    const masterMap = new Map<number, ShipMaster>([[101, masterA]]);
    const stocks: ShipStock[] = [
      // 先頭に最高Lvだが未増設
      createStock(101, 180, [24, 24, 18, 12]),
      // 2隻目: Lv100・+2
      createStock(101, 100, [26, 24, 18, 12]),
      // 3隻目: Lv150・+2（同点だが Lv150 > Lv100 なのでこちらが best）
      createStock(101, 150, [24, 26, 18, 12]),
    ];

    const res = computeMySlotExpansionSummary(stocks, masterMap, undefined, PCTS);
    const sumA = res.byShipId.get(101);
    equal(sumA?.ownedCount, 3);
    equal(sumA?.expandedCount, 2);
    equal(sumA?.maxAdded, 2);
    equal(sumA?.maxLevel, 180);
    deepEqual(sumA?.bestDiffs, [0, 2, 0, 0]);
    deepEqual(sumA?.bestSlots, [24, 26, 18, 12]);
  });

  it('buildSlotExpansionSlotBreakdowns は採用率・平均増設・採用者平均・ゼロ除算ガードを正しく計算する', () => {
    const master = createMaster(101, [24, 24, 18, 12]);
    const stat: AnalyzeSlotExpansionShipV2 = {
      i: 101,
      own: 80,
      oc: 40,
      tc: 50,
      mc: 10,
      tot: 100,
      mx: 4,
      dd: [10, 30, 5, 5],
      sc: [40, 20, 0, 10],
      ss: [60, 20, 0, 20],
      pt: [],
    };

    const rows = buildSlotExpansionSlotBreakdowns(stat, master);
    equal(rows.length, 4);
    equal(rows[0].baseSlot, 24);
    equal(rows[0].adoptedRate, 80);
    equal(rows[0].avgAddedAll, 1.2);
    equal(rows[0].avgAddedAdopted, 1.5);
    equal(rows[0].avgResultSlot, 25.2);
    equal(rows[0].shareOfShipAdded, 60);

    equal(rows[2].adoptedCount, 0);
    equal(rows[2].adoptedRate, 0);
    equal(rows[2].avgAddedAdopted, 0);
    equal(rows[2].avgResultSlot, 18);

    // ゼロ除算ガード
    const zeroStat: AnalyzeSlotExpansionShipV2 = {
      ...stat,
      tc: 0,
      tot: 0,
      sc: [0, 0, 0, 0],
      ss: [0, 0, 0, 0],
    };
    const zeroRows = buildSlotExpansionSlotBreakdowns(zeroStat, master);
    equal(zeroRows[0].adoptedRate, 0);
    equal(zeroRows[0].avgAddedAll, 0);
    equal(zeroRows[0].avgAddedAdopted, 0);
    equal(zeroRows[0].shareOfShipAdded, 0);
  });

  it('buildSlotExpansionPatternBreakdowns は差分表記・増設後搭載数・割合を整形する', () => {
    const master = createMaster(101, [24, 24, 18, 12]);
    const stat: AnalyzeSlotExpansionShipV2 = {
      i: 101,
      own: 80,
      oc: 40,
      tc: 50,
      mc: 10,
      tot: 100,
      mx: 4,
      dd: [10, 30, 5, 5],
      sc: [40, 20, 0, 10],
      ss: [60, 20, 0, 20],
      pt: [
        { d: [2, 0, 0, 0], c: 25 },
        { d: [1, 1, 0, 0], c: 10 },
      ],
    };

    const patterns = buildSlotExpansionPatternBreakdowns(stat, master);
    equal(patterns.length, 2);
    equal(patterns[0].diffText, '+2 / 0 / 0 / 0');
    equal(patterns[0].resultText, '26 / 24 / 18 / 12');
    equal(patterns[0].totalAdded, 2);
    equal(patterns[0].rate, 50);

    equal(patterns[1].diffText, '+1 / +1 / 0 / 0');
    equal(patterns[1].resultText, '25 / 25 / 18 / 12');
    equal(patterns[1].rate, 20);
  });

  it('buildSlotExpansionShipRows は各実施率と topCohort 有無、未登録 shipId スキップを扱う', () => {
    const master = createMaster(101, [24, 24, 18, 12]);
    const masterMap = new Map<number, ShipMaster>([[101, master]]);
    const slotExpansion: AnalyzeSlotExpansionV2 = {
      admirals: 100,
      topAdmirals: 20,
      totalSlots: 200,
      totalShips: 100,
      totalSlotsDist: makeDist([1, 1, 1, 2, 2, 3, 4, 5, 8], 2, 2, 10),
      expandedShipsDist: makeDist([1, 1, 1, 1, 1, 2, 2, 3, 4], 1, 1, 5),
      byShipType: [],
      ships: [
        {
          i: 101,
          own: 80,
          oc: 40,
          tc: 50,
          mc: 10,
          tot: 100,
          mx: 4,
          dd: [10, 30, 5, 5],
          sc: [40, 20, 0, 10],
          ss: [60, 20, 0, 20],
          pt: [{ d: [2, 0, 0, 0], c: 25 }],
          toc: 15,
          town: 20,
        },
        {
          i: 999,
          own: 50,
          oc: 10,
          tc: 10,
          mc: 0,
          tot: 10,
          mx: 1,
          dd: [10, 0, 0, 0],
          sc: [10],
          ss: [10],
          pt: [{ d: [1], c: 10 }],
        },
      ],
    };

    const rows = buildSlotExpansionShipRows(slotExpansion, masterMap, new Map());
    equal(rows.length, 1);
    equal(rows[0].shipId, 101);
    equal(rows[0].overallRate, 40);
    equal(rows[0].ownerRate, 50);
    equal(rows[0].topOverallRate, 75);
    equal(rows[0].topOwnerRate, 75);
    equal(rows[0].slotShare, 50);
    equal(rows[0].avgAddedPerShip, 2);
    equal(rows[0].subShipRate, 25);

    // toc / town なし
    delete slotExpansion.ships[0].toc;
    delete slotExpansion.ships[0].town;
    const rowsNoTop = buildSlotExpansionShipRows(slotExpansion, masterMap, new Map());
    equal(rowsNoTop[0].topOverallRate, null);
    equal(rowsNoTop[0].topOwnerRate, null);
  });
});
