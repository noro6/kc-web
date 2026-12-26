import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AnalyzeResultV2,
  AnalyzeSlotExpansionV2,
  DistStatV2,
  validateAnalyzeResultV2,
} from '../src/classes/saveData/userStockShare';

const PCTS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99];

function makeDist(med = 10): DistStatV2 {
  return {
    avg: med,
    med,
    div: 1,
    max: med * 2,
    p: PCTS.map((p) => p + med),
  };
}

function createValidPayload(): AnalyzeResultV2 {
  return {
    v: 2,
    updatedAt: '2026/12/16 04:00:00',
    period: '180d',
    meta: {
      allKeys: 100,
      dedupedKeys: 90,
      ignoredDuplicates: 10,
      shipCount: 90,
      itemCount: 85,
      activeDays: 180,
      percentiles: PCTS,
      levelBins: ['1-49', '50-69'],
    },
    overall: {
      totalExp: makeDist(1000),
      improveLuck: makeDist(),
      improveHp: makeDist(),
      improveAsw: makeDist(),
      maruyu: makeDist(),
      shipTotal: makeDist(),
      lv99PlusCount: makeDist(),
      lv99Rate: makeDist(),
      avgLevel: makeDist(),
      uniqueOrigCount: makeDist(),
      multiOrigCount: makeDist(),
      marriageTotal: makeDist(),
      exSlotTotal: makeDist(),
      blueprints: makeDist(),
      actionReports: makeDist(),
      catapults: makeDist(),
      itemRemodelStars: makeDist(),
      itemMaxRemodels: makeDist(),
      itemUniqueCount: makeDist(),
      itemRemodeledUniqueCount: makeDist(),
      itemTotalCount: makeDist(),
      byShipType: [
        { idx: 0, avgCount: 10, avgLevel: 90, medLevel: 95, avgExp: 1000, expShare: 15 },
      ],
      byShipClass: { 23: 5.5 },
      byNationality: {
        USA: { exp: makeDist(500), expShare: makeDist(5) },
      },
    },
    origShips: [
      {
        o: 1,
        oc: 80,
        tc: 100,
        cd: [60, 20, 0, 0],
        mx: 2,
        mc: 10,
        mtc: 10,
        av: 90,
        md: 95,
        dv: 10,
        lh: [0, 80],
        rc: 50,
        roc: 45,
        sc: 1,
        wt: 0,
        lu: 10,
        luc: 2,
        hp: 2,
        hpc: 1,
        as: 0,
        asc: 0,
        me1: 1000,
        met: 1200,
      },
    ],
    converts: [
      {
        o: 200,
        ids: [201, 202],
        owners: 50,
        only: [20, 20],
        multi: 10,
        byIdOwners: [30, 30],
        byIdTotal: [32, 31],
      },
    ],
    ships: [
      { i: 1, oc: 80, tc: 100, mx: 2, mc: 10, rc: 50, sc: 1, wt: 0, lu: 10, hp: 2, as: 0, av: 90, md: 95, dv: 10, me: 1000 },
    ],
    items: [
      { i: 10, oc: 80, tc: 200, mx: 6, cd: [10, 20, 20, 30] },
    ],
    topCohort: {
      ratio: 0.2,
      thresholdExp: 5000,
      shipCount: 18,
      itemCount: 17,
      origShips: { 1: [100, 25, 50, 10, 120] },
      items: { 10: [100, 50, 4.5] },
    },
    titles: [
      { id: 'exp_grand', eligibleCount: 90, earnedCount: 3, earnedRate: 3.33 },
    ],
  };
}

describe('userStockShare validateAnalyzeResultV2', () => {
  it('正常な v2 レスポンス（新分布・titles 含む / 省略両方）を受け入れる', () => {
    const valid = createValidPayload();
    valid.origShips[0].eav = 1000;
    valid.origShips[0].edv = 250;
    valid.ships[0].eav = 900;
    valid.ships[0].edv = 200;
    equal(validateAnalyzeResultV2(valid), true);

    delete valid.titles;
    delete valid.overall.itemRemodeledUniqueCount;
    delete valid.overall.itemTotalCount;
    delete valid.overall.byNationality;
    equal(validateAnalyzeResultV2(valid), true);
  });

  it('欠損や不正型・NaN・長さ不整合を含むレスポンスを拒否する', () => {
    equal(validateAnalyzeResultV2(null), false);
    equal(validateAnalyzeResultV2({}), false);

    const badVersion = createValidPayload() as unknown as Record<string, unknown>;
    badVersion.v = 1;
    equal(validateAnalyzeResultV2(badVersion), false);

    const badPeriod = createValidPayload() as unknown as Record<string, unknown>;
    badPeriod.period = '7d';
    equal(validateAnalyzeResultV2(badPeriod), false);

    const badDistLen = createValidPayload();
    badDistLen.overall.totalExp.p = [1, 2, 3];
    equal(validateAnalyzeResultV2(badDistLen), false);

    const badNan = createValidPayload();
    badNan.overall.totalExp.avg = Number.NaN;
    equal(validateAnalyzeResultV2(badNan), false);

    const missingOverall = createValidPayload() as unknown as Record<string, unknown>;
    delete missingOverall.overall;
    equal(validateAnalyzeResultV2(missingOverall), false);

    const badOptDist = createValidPayload();
    badOptDist.overall.itemRemodeledUniqueCount = { avg: 1, med: 1, div: 0, max: 2, p: [1] };
    equal(validateAnalyzeResultV2(badOptDist), false);

    const badOrig = createValidPayload() as unknown as { origShips: Record<string, unknown>[] };
    delete badOrig.origShips[0].cd;
    equal(validateAnalyzeResultV2(badOrig), false);

    const badTitles = createValidPayload() as unknown as { titles: Record<string, unknown>[] };
    badTitles.titles[0].earnedRate = Number.NaN;
    equal(validateAnalyzeResultV2(badTitles), false);

    const badOrigExp = createValidPayload();
    badOrigExp.origShips[0].eav = Number.NaN;
    equal(validateAnalyzeResultV2(badOrigExp), false);

    const badShipExp = createValidPayload();
    badShipExp.ships[0].edv = Number.POSITIVE_INFINITY;
    equal(validateAnalyzeResultV2(badShipExp), false);
  });

  it('slotExpansion を含む正常データ（toc/town あり・なし）と省略データを受け入れる', () => {
    const withSe = createValidPayload();
    withSe.slotExpansion = {
      admirals: 40,
      topAdmirals: 10,
      totalSlots: 120,
      totalShips: 60,
      totalSlotsDist: makeDist(3),
      expandedShipsDist: makeDist(1),
      byShipType: [
        { idx: 0, oc: 30, tc: 45, tot: 90, share: 75 },
      ],
      ships: [
        {
          i: 1,
          own: 35,
          oc: 20,
          tc: 25,
          mc: 5,
          tot: 50,
          mx: 4,
          dd: [10, 10, 3, 2],
          sc: [20, 10, 0, 0],
          ss: [35, 15, 0, 0],
          pt: [
            { d: [2, 0, 0, 0], c: 12 },
            { d: [1, 1, 0, 0], c: 8 },
          ],
          toc: 8,
          town: 10,
        },
      ],
    };
    equal(validateAnalyzeResultV2(withSe), true);

    delete withSe.slotExpansion.ships[0].toc;
    delete withSe.slotExpansion.ships[0].town;
    equal(validateAnalyzeResultV2(withSe), true);

    delete withSe.slotExpansion;
    equal(validateAnalyzeResultV2(withSe), true);
  });

  it('slotExpansion の不正値を拒否する', () => {
    const makeWithSe = (): { payload: AnalyzeResultV2; slotExpansion: AnalyzeSlotExpansionV2 } => {
      const payload = createValidPayload();
      const slotExpansion: AnalyzeSlotExpansionV2 = {
        admirals: 40,
        topAdmirals: 10,
        totalSlots: 120,
        totalShips: 60,
        totalSlotsDist: makeDist(3),
        expandedShipsDist: makeDist(1),
        byShipType: [{ idx: 0, oc: 30, tc: 45, tot: 90, share: 75 }],
        ships: [
          {
            i: 1,
            own: 35,
            oc: 20,
            tc: 25,
            mc: 5,
            tot: 50,
            mx: 4,
            dd: [10, 10, 3, 2],
            sc: [20, 10, 0, 0],
            ss: [35, 15, 0, 0],
            pt: [{ d: [2, 0, 0, 0], c: 12 }],
            toc: 8,
            town: 10,
          },
        ],
      };
      payload.slotExpansion = slotExpansion;
      return { payload, slotExpansion };
    };

    const negAdmirals = makeWithSe();
    negAdmirals.slotExpansion.admirals = -1;
    equal(validateAnalyzeResultV2(negAdmirals.payload), false);

    const badDistLen = makeWithSe();
    badDistLen.slotExpansion.totalSlotsDist.p = [1, 2];
    equal(validateAnalyzeResultV2(badDistLen.payload), false);

    const badDdLen = makeWithSe();
    (badDdLen.slotExpansion.ships[0] as unknown as { dd: number[] }).dd = [10, 10, 5];
    equal(validateAnalyzeResultV2(badDdLen.payload), false);

    const mismatchSlotLen = makeWithSe();
    mismatchSlotLen.slotExpansion.ships[0].ss = [35, 15];
    equal(validateAnalyzeResultV2(mismatchSlotLen.payload), false);

    const negPattern = makeWithSe();
    negPattern.slotExpansion.ships[0].pt[0].d = [-1, 0, 0, 0];
    equal(validateAnalyzeResultV2(negPattern.payload), false);

    const nanPatternCount = makeWithSe();
    nanPatternCount.slotExpansion.ships[0].pt[0].c = Number.NaN;
    equal(validateAnalyzeResultV2(nanPatternCount.payload), false);

    const nanToc = makeWithSe();
    nanToc.slotExpansion.ships[0].toc = Number.NaN;
    equal(validateAnalyzeResultV2(nanToc.payload), false);
  });
});
