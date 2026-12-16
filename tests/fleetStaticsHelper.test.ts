import { equal, ok } from 'node:assert/strict';
import { describe, it } from 'node:test';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import ItemMaster from '../src/classes/item/itemMaster';
import ItemStock from '../src/classes/item/itemStock';
import { MasterItem, MasterShip } from '../src/classes/interfaces/master';
import { AnalyzeResultV2, DistStatV2 } from '../src/classes/saveData/userStockShare';
import {
  buildConvertDisplayRows,
  buildItemMasterMap,
  buildOrigShipGroups,
  buildShipMasterMap,
  calcDeviation,
  calcPercentileFromDist,
  computeAdmiralProfile,
  computeItemComparisons,
  computeShipComparisons,
} from '../src/classes/fleet/fleetStaticsHelper';

const PCTS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99];

function makeDist(med: number, max = med * 3): DistStatV2 {
  const p = PCTS.map((pct) => Math.round((pct / 50) * med));
  return { avg: med * 1.1, med, div: Math.max(1, med * 0.4), max, p };
}

function makeShipMaster(partial: Partial<MasterShip> & { id: number; name: string; orig: number; type: number }): ShipMaster {
  return new ShipMaster({
    album: partial.id,
    yomi: '',
    s_count: 3,
    slots: [0, 0, 0],
    final: 0,
    ver: 0,
    range: 1,
    type2: 1,
    hp: 30,
    hp2: 35,
    max_hp: 38,
    fire: 50,
    torpedo: 50,
    anti_air: 50,
    armor: 40,
    luck: 15,
    max_luck: 79,
    min_scout: 10,
    scout: 40,
    min_asw: 20,
    asw: 60,
    min_avoid: 30,
    avoid: 80,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: partial.id,
    fuel: 30,
    ammo: 30,
    blueprints: 0,
    reports: 0,
    catapults: 0,
    ...partial,
  });
}

function makeItemMaster(partial: Partial<MasterItem> & { id: number; name: string; type: number }): ItemMaster {
  return new ItemMaster({
    itype: 1,
    canRemodel: 1,
    ...partial,
  });
}

function makeSampleV2(): AnalyzeResultV2 {
  return {
    v: 2,
    updatedAt: '2026/12/15 10:00:00',
    period: 'all',
    meta: {
      allKeys: 1000,
      dedupedKeys: 800,
      ignoredDuplicates: 200,
      shipCount: 1000,
      itemCount: 1000,
      activeDays: null,
      percentiles: PCTS,
      levelBins: ['1-49', '50-69', '70-79', '80-89', '90-98', '99', '100-119', '120-139', '140-159', '160-174', '175-184', '185+'],
    },
    overall: {
      totalExp: makeDist(100_000_000, 1_000_000_000),
      improveLuck: makeDist(200, 2000),
      improveHp: makeDist(40, 300),
      improveAsw: makeDist(100, 1000),
      maruyu: makeDist(50, 800),
      shipTotal: makeDist(400, 700),
      marriageTotal: makeDist(50, 500),
      exSlotTotal: makeDist(80, 400),
      blueprints: makeDist(60, 200),
      actionReports: makeDist(25, 100),
      catapults: makeDist(10, 40),
      itemRemodelStars: makeDist(500, 5000),
      itemMaxRemodels: makeDist(30, 400),
      byShipType: [
        { idx: 0, avgCount: 20, avgLevel: 95, medLevel: 99, avgExp: 10_000_000, expShare: 15 },
        { idx: 5, avgCount: 150, avgLevel: 85, medLevel: 88, avgExp: 30_000_000, expShare: 25 },
      ],
    },
    origShips: [
      {
        o: 1,
        oc: 950,
        tc: 1500,
        cd: [600, 250, 70, 30],
        mx: 6,
        mc: 400,
        mtc: 450,
        av: 105,
        md: 99,
        dv: 25,
        lh: [10, 20, 30, 50, 100, 340, 200, 120, 50, 20, 8, 2],
        rc: 700,
        roc: 650,
        sc: 50,
        wt: 20,
        lu: 10000,
        luc: 300,
        hp: 500,
        hpc: 250,
        as: 1000,
        asc: 200,
        me1: 50_000_000,
        met: 70_000_000,
      },
      {
        o: 2,
        oc: 50,
        tc: 55,
        cd: [45, 5, 0, 0],
        mx: 2,
        mc: 10,
        mtc: 10,
        av: 70,
        md: 72,
        dv: 15,
        lh: [5, 10, 15, 10, 5, 5, 0, 0, 0, 0, 0, 0],
        rc: 10,
        roc: 10,
        sc: 0,
        wt: 0,
        lu: 100,
        luc: 5,
        hp: 10,
        hpc: 5,
        as: 0,
        asc: 0,
        me1: 5_000_000,
        met: 5_000_000,
      },
      {
        o: 3,
        oc: 900,
        tc: 920,
        cd: [880, 20, 0, 0],
        mx: 2,
        mc: 100,
        mtc: 100,
        av: 85,
        md: 88,
        dv: 0,
        lh: [0, 0, 0, 900, 0, 0, 0, 0, 0, 0, 0, 0],
        rc: 200,
        roc: 200,
        sc: 0,
        wt: 0,
        lu: 500,
        luc: 10,
        hp: 100,
        hpc: 50,
        as: 0,
        asc: 0,
        me1: 2_000_000,
        met: 2_000_000,
      },
    ],
    converts: [
      { o: 1, ids: [101, 102], owners: 800, only: [160, 440], multi: 200, byIdOwners: [360, 640], byIdTotal: [400, 700] },
    ],
    ships: [
      { i: 101, oc: 360, tc: 400, mx: 3, mc: 120, rc: 200, sc: 10, wt: 5, lu: 2000, hp: 100, as: 200, av: 100, md: 99, dv: 20, me: 20_000_000 },
      { i: 102, oc: 640, tc: 700, mx: 4, mc: 300, rc: 500, sc: 40, wt: 15, lu: 8000, hp: 400, as: 800, av: 112, md: 105, dv: 22, me: 50_000_000 },
    ],
    items: [
      { i: 10, oc: 950, tc: 4000, mx: 20, cd: [100, 200, 200, 450], rm: [500, 0, 0, 0, 0, 0, 1500, 0, 0, 0, 2000], ms: [10, 0, 0, 0, 0, 0, 6, 0, 0, 0, 8], ro: [900, 880, 700], ar: 7.25 },
      { i: 20, oc: 20, tc: 22, mx: 2, cd: [18, 2, 0, 0], rm: [10, 0, 0, 0, 0, 0, 2, 0, 0, 0, 10], ms: [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1], ro: [12, 12, 10], ar: 5.09 },
      { i: 30, oc: 800, tc: 1200, mx: 4, cd: [500, 250, 40, 10] },
    ],
    topCohort: {
      ratio: 0.2,
      thresholdExp: 200_000_000,
      shipCount: 200,
      itemCount: 200,
      origShips: {
        1: [99.5, 65.0, 92.0, 50.0, 125],
      },
      items: {
        10: [100.0, 95.0, 9.2],
        20: [8.0, 4.0, 6.0],
        30: [96.0, 0.0, 0.0],
      },
    },
  };
}

describe('fleetStaticsHelper', () => {
  it('calcDeviation は div<=0 で 0除算せず 50 を返す', () => {
    equal(calcDeviation(150, 100, 0), 50);
    equal(calcDeviation(150, 100, -5), 50);
    equal(calcDeviation(120, 100, 20), 60);
  });

  it('calcPercentileFromDist は中央値・上位境界を妥当に線形補間する', () => {
    const dist = makeDist(100, 400);
    const mid = calcPercentileFromDist(100, dist, PCTS);
    equal(mid.percentile, 50);
    equal(mid.topPercent, 50);

    const top = calcPercentileFromDist(400, dist, PCTS);
    equal(top.topPercent, 0.1);
  });

  it('computeAdmiralProfile・computeShipComparisons・computeItemComparisons・buildConvertDisplayRows が正しく集計する', () => {
    const masters = [
      makeShipMaster({ id: 1, name: '矢矧', orig: 1, type: 3, ver: 0, blueprints: 1 }),
      makeShipMaster({ id: 101, name: '矢矧改二', orig: 1, type: 3, ver: 2, final: 1 }),
      makeShipMaster({ id: 102, name: '矢矧改二乙', orig: 1, type: 3, ver: 3, final: 1 }),
      makeShipMaster({ id: 2, name: 'レア艦', orig: 2, type: 2, ver: 0, final: 1 }),
      makeShipMaster({ id: 3, name: '定番未着任艦', orig: 3, type: 2, ver: 0, final: 1 }),
    ];
    const itemMasters = [
      makeItemMaster({ id: 10, name: '定番改修主砲', type: 1, canRemodel: 1 }),
      makeItemMaster({ id: 20, name: '激レア装備', type: 1, canRemodel: 1 }),
      makeItemMaster({ id: 30, name: '未所持定番装備', type: 1, canRemodel: 0 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const itemMap = buildItemMasterMap(itemMasters);
    const origGroups = buildOrigShipGroups(masters);
    const v2 = makeSampleV2();

    // 自分の所持艦: 矢矧改二乙 Lv175 (増設・運+30・耐久+2・リボン) + レア艦 Lv60
    const s1 = new ShipStock();
    s1.id = 102;
    s1.level = 175;
    s1.exp = 10_000_000;
    s1.releaseExpand = true;
    s1.improvement = { fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 30, hp: 2, asw: 4 };
    s1.spEffectItems = [{ kind: 1, torpedo: 1, armor: 1 }];

    const s2 = new ShipStock();
    s2.id = 2;
    s2.level = 60;
    s2.exp = 200_000;

    // 自分の所持装備: 定番改修主砲(★0のみ→改修おすすめに該当) + 激レア装備(★10あり→レア&★10レア両方に該当)
    const i1 = new ItemStock(10, 0);
    const i2 = new ItemStock(20, 10);

    const profile = computeAdmiralProfile([s1, s2], [i1, i2], shipMap, origGroups, v2);
    equal(profile.metrics.length, 13);
    const bpMetric = profile.metrics.find((m) => m.key === 'blueprints');
    equal(bpMetric?.value, 1); // 矢矧 ver0 の設計図 1 が消費済み計上
    equal(profile.radarSixUser.length, 6);
    ok(profile.titles.length >= 1);

    const shipComp = computeShipComparisons([s1, s2], shipMap, v2, {
      useOrigMode: true,
      shipTypesFilter: null,
      includeInitial: true,
      includeIntermediate: true,
      includeFinal: true,
    });
    equal(shipComp.favorites[0].origId, 1);
    ok(shipComp.favorites[0].tags.includes('補強増設'));
    ok(!shipComp.favorites[0].tags.includes('Ex'));
    equal(shipComp.favorites[0].totalLevel, 175);
    equal(shipComp.favorites[0].totalLuck, 26); // 既婚のため max(0, 30 - 4.5) -> Math.round(25.5) = 26
    equal(shipComp.rareOwned[0].origId, 2); // 在籍率 5% のレア艦が1位
    equal(shipComp.missingPopular[0].origId, 3); // 未着任の定番艦 (90%)

    const itemComp = computeItemComparisons([i1, i2], itemMap, v2, false);
    equal(itemComp.rareOwned[0].data.id, 20);
    equal(itemComp.rareMaxStar[0].data.id, 20);
    equal(itemComp.missingPopular[0].data.id, 30);
    equal(itemComp.underRemodeled[0].data.id, 10); // ★0 < 7.25 - 1.2

    const convRows = buildConvertDisplayRows(v2, shipMap);
    equal(convRows.length, 1);
    equal(convRows[0].multiRate, 25); // 200 / 800 = 25%
    equal(convRows[0].segments.length, 3); // 101のみ, 102のみ, 複数形態所持
  });

  it('新6指標と新称号ロジック（単婚・未課金Lv99精鋭・最上位経験値・海防艦・全艦着任）が正しく動作する', () => {
    const masters = [
      makeShipMaster({ id: 1, name: '単婚艦', orig: 1, type: 3, ver: 0, final: 1 }),
      makeShipMaster({ id: 2, name: '量産艦', orig: 2, type: 2, ver: 0, final: 1 }),
      makeShipMaster({ id: 3, name: '未着任テスト艦', orig: 3, type: 2, ver: 0, final: 1 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);

    const makeV2WithNewKeys = (): AnalyzeResultV2 => {
      const base = makeSampleV2();
      base.overall.lv99PlusCount = makeDist(20, 100);
      base.overall.lv99Rate = makeDist(10, 80);
      base.overall.avgLevel = makeDist(50, 110);
      base.overall.uniqueOrigCount = makeDist(200, 330);
      base.overall.multiOrigCount = makeDist(15, 100);
      base.overall.itemUniqueCount = makeDist(150, 400);
      return base;
    };
    const v2 = makeV2WithNewKeys();

    // パターン1: 単婚（Lv155 1隻）＋ Lv99 45隻 + 低Lv 30隻 → 未課金ながら百戦錬磨の提督＋一途な提督＋Lv99止め精鋭が共存
    const fleetSingle: ShipStock[] = [];
    const marriedShip = new ShipStock();
    marriedShip.id = 1;
    marriedShip.level = 155;
    marriedShip.exp = 5_000_000;
    fleetSingle.push(marriedShip);
    for (let k = 0; k < 45; k += 1) {
      const s = new ShipStock();
      s.id = 2;
      s.level = 99;
      s.exp = 1_000_000;
      fleetSingle.push(s);
    }
    for (let k = 0; k < 30; k += 1) {
      const s = new ShipStock();
      s.id = 3;
      s.level = 85;
      s.exp = 450_000;
      fleetSingle.push(s);
    }

    const pSingle = computeAdmiralProfile(fleetSingle, [], shipMap, origGroups, v2);
    equal(pSingle.metrics.length, 19);
    const avgLvRow = pSingle.metrics.find((m) => m.key === 'avgLevel');
    equal(avgLvRow?.decimals, 1);
    const lv99RateRow = pSingle.metrics.find((m) => m.key === 'lv99Rate');
    equal(lv99RateRow?.unit, '%');

    const titleKeys1 = pSingle.titles.map((t) => t.key);
    ok(titleKeys1.includes('称号_百戦錬磨の提督'));
    ok(titleKeys1.includes('称号_一途な提督'));
    ok(titleKeys1.includes('称号_Lv99止め精鋭'));
    // 上限カットなしで全該当称号（艦種偏重・全艦着任等含む）が返ること
    ok(titleKeys1.includes('称号_駆逐艦ガチ勢'));
    ok(titleKeys1.includes('称号_全艦着任の提督'));
    ok(pSingle.titles.length >= 4);
    ok(pSingle.titles.every((t) => Boolean(t.id && t.reasonKey)));

    // パターン2: 未婚（結婚0隻）＋ Lv99 45隻 + Lv80 60隻（計105隻 > 100）＋ 耐久/対潜改修最上位 → Lv99止め精鋭 + 耐久対潜改修ガチ勢
    const fleetNoRing: ShipStock[] = [];
    for (let k = 0; k < 45; k += 1) {
      const s = new ShipStock();
      s.id = 1;
      s.level = 99;
      s.exp = 1_000_000;
      s.improvement = {
        fire: 0,
        torpedo: 0,
        antiAir: 0,
        armor: 0,
        luck: 0,
        hp: 7,
        asw: 22,
      };
      fleetNoRing.push(s);
    }
    for (let k = 0; k < 60; k += 1) {
      const s = new ShipStock();
      s.id = 2;
      s.level = 80;
      s.exp = 350_000;
      fleetNoRing.push(s);
    }
    const pNoRing = computeAdmiralProfile(fleetNoRing, [], shipMap, origGroups, v2);
    const titleKeys2 = pNoRing.titles.map((t) => t.key);
    ok(titleKeys2.includes('称号_Lv99止め精鋭'));
    ok(titleKeys2.includes('称号_耐久対潜改修ガチ勢'));

    // パターン3: 結婚10隻に対し Lv99丁度 60隻（比率 6倍）で Lv99止め精鋭 が取れるが、結婚11隻（5.45倍 < 6倍）では取れないこと
    const makeRatioFleet = (marriedCount: number): ShipStock[] => {
      const fleet: ShipStock[] = [];
      for (let k = 0; k < marriedCount; k += 1) {
        const s = new ShipStock();
        s.id = 1;
        s.level = 120;
        s.exp = 2_000_000;
        fleet.push(s);
      }
      for (let k = 0; k < 60; k += 1) {
        const s = new ShipStock();
        s.id = 2;
        s.level = 99;
        s.exp = 1_000_000;
        fleet.push(s);
      }
      for (let k = 0; k < 250; k += 1) {
        const s = new ShipStock();
        s.id = 3;
        s.level = 50;
        s.exp = 100_000;
        fleet.push(s);
      }
      return fleet;
    };
    const pRatio6x = computeAdmiralProfile(makeRatioFleet(10), [], shipMap, origGroups, v2);
    ok(pRatio6x.titles.some((t) => t.key === '称号_Lv99止め精鋭'));
    const pRatioBelow6x = computeAdmiralProfile(makeRatioFleet(11), [], shipMap, origGroups, v2);
    ok(!pRatioBelow6x.titles.some((t) => t.key === '称号_Lv99止め精鋭'));

    // パターン3b: 指輪配り屋さん（Lv100放置多い）で付与され、Lv99止め精鋭は除外されること（単婚Lv100は誤爆しない）
    const makeShip = (id: number, lv: number): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      if (lv >= 100) {
        s.exp = 1_200_000;
      } else if (lv === 99) {
        s.exp = 1_000_000;
      } else {
        s.exp = 100_000;
      }
      return s;
    };
    const fleetRingDist: ShipStock[] = [
      ...Array.from({ length: 6 }, () => makeShip(1, 100)),
      ...Array.from({ length: 4 }, () => makeShip(1, 120)),
      ...Array.from({ length: 65 }, () => makeShip(2, 99)),
      ...Array.from({ length: 150 }, () => makeShip(3, 50)),
    ];
    const pRingDist = computeAdmiralProfile(fleetRingDist, [], shipMap, origGroups, v2);
    ok(pRingDist.titles.some((t) => t.key === '称号_指輪配り屋さん'));
    ok(!pRingDist.titles.some((t) => t.key === '称号_Lv99止め精鋭'));

    const fleetRingDist15: ShipStock[] = [
      ...Array.from({ length: 15 }, () => makeShip(1, 100)),
      ...Array.from({ length: 120 }, () => makeShip(1, 130)),
      ...Array.from({ length: 200 }, () => makeShip(2, 50)),
    ];
    const pRingDist15 = computeAdmiralProfile(fleetRingDist15, [], shipMap, origGroups, v2);
    ok(pRingDist15.titles.some((t) => t.key === '称号_指輪配り屋さん'));

    const fleetSingleLv100 = [makeShip(1, 100), ...Array.from({ length: 50 }, () => makeShip(2, 80))];
    const pSingleLv100 = computeAdmiralProfile(fleetSingleLv100, [], shipMap, origGroups, v2);
    ok(!pSingleLv100.titles.some((t) => t.key === '称号_指輪配り屋さん'));

    // パターン4: 全艦着任の提督は全 orig (3/3) 着任時のみ付与され、1系統欠け (2/3) では付与されないこと
    const pAllComp = computeAdmiralProfile([makeShip(1, 50), makeShip(2, 50), makeShip(3, 50)], [], shipMap, origGroups, v2);
    ok(pAllComp.titles.some((t) => t.key === '称号_全艦着任の提督'));
    const pMissingOne = computeAdmiralProfile([makeShip(1, 50), makeShip(2, 50)], [], shipMap, origGroups, v2);
    ok(!pMissingOne.titles.some((t) => t.key === '称号_全艦着任の提督'));

    // パターン5: 総EXP最上位（10億）→ 歴戦の大提督が維持されていること
    const pGrand = computeAdmiralProfile(
      fleetSingle.map((s, idx) => {
        if (idx === 0) {
          const clone = new ShipStock();
          clone.id = s.id;
          clone.level = 185;
          clone.exp = 1_000_000_000;
          return clone;
        }
        return s;
      }),
      [],
      shipMap,
      origGroups,
      v2,
    );
    ok(pGrand.titles.some((t) => t.key === '称号_歴戦の大提督'));

    // パターン6: 母港100鎮守府(50..100隻) と 一隻教(80種以上・Lv1/まるゆ重複は許容・Lv2以上通常艦重複で非付与)
    const masters90: ShipMaster[] = [];
    for (let id = 1; id <= 90; id += 1) {
      masters90.push(makeShipMaster({ id, name: `艦${id}`, orig: id, type: 2, ver: 0, final: 1 }));
    }
    masters90.push(makeShipMaster({ id: 163, name: 'まるゆ', orig: 163, type: 13, ver: 0, final: 0 }));
    masters90.push(makeShipMaster({ id: 402, name: 'まるゆ改', orig: 163, type: 13, ver: 1, final: 1 }));
    const shipMap90 = buildShipMasterMap(masters90);
    const origGroups90 = buildOrigShipGroups(masters90);

    // 80種各1隻 + まるゆLv10x2 + ID1 Lv1解体待ち1隻 + 80種内の別ID追加なしで計90隻 → 両立
    const fleetSingleCreedPort100: ShipStock[] = [
      ...Array.from({ length: 85 }, (_, idx) => makeShip(idx + 1, 80)),
      makeShip(163, 10),
      makeShip(402, 20),
      makeShip(1, 1),
      makeShip(2, 1),
      makeShip(3, 1),
    ]; // 計 90 隻 (50..100)
    const pCreedPort100 = computeAdmiralProfile(fleetSingleCreedPort100, [], shipMap90, origGroups90, v2);
    ok(pCreedPort100.titles.some((t) => t.key === '称号_母港100鎮守府'));
    ok(pCreedPort100.titles.some((t) => t.key === '称号_一隻教'));

    // Lv2以上の通常艦が重複 → 一隻教が外れる
    const fleetWithActiveDupe = [...fleetSingleCreedPort100, makeShip(10, 30)];
    const pActiveDupe = computeAdmiralProfile(fleetWithActiveDupe, [], shipMap90, origGroups90, v2);
    ok(!pActiveDupe.titles.some((t) => t.key === '称号_一隻教'));

    // 境界: 49隻・101隻は 母港100鎮守府 対象外、100隻は対象
    const pPort49 = computeAdmiralProfile(Array.from({ length: 49 }, (_, idx) => makeShip(idx + 1, 80)), [], shipMap90, origGroups90, v2);
    ok(!pPort49.titles.some((t) => t.key === '称号_母港100鎮守府'));
    const pPort100 = computeAdmiralProfile(
      [...Array.from({ length: 90 }, (_, idx) => makeShip(idx + 1, 80)), ...Array.from({ length: 10 }, () => makeShip(163, 10))],
      [],
      shipMap90,
      origGroups90,
      v2,
    );
    ok(pPort100.titles.some((t) => t.key === '称号_母港100鎮守府'));
    const pPort101 = computeAdmiralProfile(
      [...Array.from({ length: 90 }, (_, idx) => makeShip(idx + 1, 80)), ...Array.from({ length: 11 }, () => makeShip(163, 10))],
      [],
      shipMap90,
      origGroups90,
      v2,
    );
    ok(!pPort101.titles.some((t) => t.key === '称号_母港100鎮守府'));
  });

  it('expRanking は改装形態統合の合算EXP順になり、rareOwned は改修・所持数・需要加味でスコアリングされる', () => {
    const masters = [
      makeShipMaster({ id: 1, name: '矢矧', orig: 1, type: 3, ver: 0 }),
      makeShipMaster({ id: 101, name: '矢矧改', orig: 1, type: 3, ver: 1 }),
      makeShipMaster({ id: 102, name: '矢矧改二乙', orig: 1, type: 3, ver: 2, final: 1 }),
      makeShipMaster({ id: 2, name: '単艦高Lv艦', orig: 2, type: 2, ver: 0, final: 1 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const v2 = makeSampleV2();

    const makeWithExp = (id: number, level: number, exp: number): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = level;
      s.exp = exp;
      return s;
    };

    // orig 1: 800万 + 600万 = 1,400万 / orig 2: 単体1,000万 → 合算で orig 1 が1位になる
    const shipComp = computeShipComparisons(
      [makeWithExp(102, 165, 8_000_000), makeWithExp(101, 155, 6_000_000), makeWithExp(2, 175, 10_000_000)],
      shipMap,
      v2,
      {
        useOrigMode: true,
        shipTypesFilter: null,
        includeInitial: true,
        includeIntermediate: true,
        includeFinal: true,
      },
    );
    equal(shipComp.expRanking[0].origId, 1);
    equal(shipComp.expRanking[0].count, 2);
    equal(shipComp.expRanking[0].totalExp, 14_000_000);
    equal(shipComp.favorites.find((f) => f.origId === 1)?.totalLevel, 320);
    equal(shipComp.expRanking[1].origId, 2);

    // 装備: 単純低所持率かつ上位提督需要が低い★0(15%) vs 所持率18%だが★10×2個・上位提督でも人気(35%)
    const itemMasters = [
      makeItemMaster({ id: 100, name: '死蔵レア砲', type: 1, canRemodel: 0 }),
      makeItemMaster({ id: 200, name: '精鋭★10レア砲', type: 1, canRemodel: 1 }),
    ];
    const itemMap = buildItemMasterMap(itemMasters);
    const itemV2 = makeSampleV2();
    itemV2.items = [
      { i: 100, oc: 150, tc: 180, mx: 3, cd: [130, 15, 5, 0] },
      { i: 200, oc: 180, tc: 300, mx: 6, cd: [90, 60, 20, 10], rm: [50, 0, 0, 0, 0, 0, 50, 0, 0, 0, 200], ms: [2, 0, 0, 0, 0, 0, 2, 0, 0, 0, 4], ro: [250, 250, 100], ar: 6.5 },
    ];
    itemV2.topCohort.items = {
      100: [5.0, 0.0, 0.0],
      200: [35.0, 22.0, 8.2],
    };

    const stUnused = new ItemStock(100, 1);
    const stPrized = new ItemStock(200, 0);
    stPrized.num[10] = 2;

    const itemComp = computeItemComparisons([stUnused, stPrized], itemMap, itemV2, false);
    equal(itemComp.rareOwned[0].data.id, 200);
    ok(itemComp.rareOwned[0].rareScore > itemComp.rareOwned[1].rareScore);
  });

  it('艦型推し・単艦ガチ勢・国籍別(サーバー比)・資材上位5%の拡張称号が正しく判定される', () => {
    // 白露型(23)x3 orig, 島風型(22)x1 orig, 米艦(91,84,93)x3 orig, 他標準艦(6)x4 orig
    const masters: ShipMaster[] = [
      makeShipMaster({ id: 42, name: '白露', orig: 42, type: 2, type2: 23, ver: 0, blueprints: 1 }),
      makeShipMaster({ id: 142, name: '白露改二', orig: 42, type: 2, type2: 23, ver: 2, final: 1 }),
      makeShipMaster({ id: 43, name: '時雨', orig: 43, type: 2, type2: 23, ver: 0, reports: 1 }),
      makeShipMaster({ id: 143, name: '時雨改二', orig: 43, type: 2, type2: 23, ver: 2, final: 1 }),
      makeShipMaster({ id: 45, name: '春雨', orig: 45, type: 2, type2: 23, ver: 0 }),
      makeShipMaster({ id: 145, name: '春雨改二', orig: 45, type: 2, type2: 23, ver: 2, final: 1 }),
      makeShipMaster({ id: 50, name: '島風', orig: 50, type: 2, type2: 22, ver: 0, final: 1 }),
      makeShipMaster({ id: 601, name: 'Fletcher', orig: 601, type: 2, type2: 91, ver: 0, final: 1 }),
      makeShipMaster({ id: 602, name: 'Intrepid', orig: 602, type: 11, type2: 84, ver: 0, catapults: 1, final: 1 }),
      makeShipMaster({ id: 603, name: 'Colorado', orig: 603, type: 9, type2: 93, ver: 0, final: 1 }),
      makeShipMaster({ id: 701, name: '金剛', orig: 701, type: 8, type2: 6, ver: 0, final: 1 }),
      makeShipMaster({ id: 702, name: '比叡', orig: 702, type: 8, type2: 6, ver: 0, final: 1 }),
      makeShipMaster({ id: 703, name: '榛名', orig: 703, type: 8, type2: 6, ver: 0, final: 1 }),
      makeShipMaster({ id: 704, name: '霧島', orig: 704, type: 8, type2: 6, ver: 0, final: 1 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);
    const v2 = makeSampleV2();
    v2.overall.blueprints = makeDist(10, 50);
    v2.overall.actionReports = makeDist(5, 30);
    v2.overall.catapults = makeDist(2, 10);
    v2.overall.byShipClass = {
      23: 3.0,
      22: 2.0,
      91: 1.2,
      84: 1.0,
      93: 0.8,
      6: 8.0,
    };

    const mk = (id: number, lv: number, exp: number): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      s.exp = exp;
      return s;
    };

    // 合計 100M: 春雨(145)=15M (15%), 時雨(143)=12M (12%), 白露(142)=8M (8%) → 白露型計 35% vs サーバー 3%, 米艦計 25% vs 3%
    // 資材: 設計図のみ大量消費（142を30隻 = bp 30 >= 上位5%）、詳報・カタパルトは上位5%未満
    const fleet: ShipStock[] = [
      mk(145, 180, 15_000_000),
      mk(143, 170, 12_000_000),
      ...Array.from({ length: 30 }, (_, idx) => mk(142, 120, idx === 0 ? 8_000_000 : 0)),
      mk(50, 175, 11_000_000), // 単艦艦型(type2=22): 11% あるが orig 1種のみなので 艦型推し にはならない
      mk(601, 130, 10_000_000),
      mk(602, 130, 8_000_000),
      mk(603, 120, 7_000_000),
      mk(701, 120, 29_000_000),
    ];

    const prof = computeAdmiralProfile(fleet, [], shipMap, origGroups, v2);
    const singleTitle = prof.titles.find((t) => t.key === '称号_単艦ガチ勢');
    ok(singleTitle);
    // 春雨15M vs 金剛29M → 最大シェア 29% の 金剛 が選ばれること
    equal(singleTitle.param, '金剛');

    const classTitles = prof.titles.filter((t) => t.key === '称号_艦型推し');
    ok(classTitles.some((t) => t.param === '白露型'));
    ok(!classTitles.some((t) => t.param === '島風型')); // 1種艦型は除外

    ok(prof.titles.some((t) => t.key === '称号_国籍_USA'));
    ok(prof.titles.some((t) => t.key === '称号_海外艦マニア')); // 米艦25% >= 20% & >= 1.5*3%
    ok(prof.titles.some((t) => t.key === '称号_設計図を湯水のごとく'));
    ok(!prof.titles.some((t) => t.key === '称号_改装資材の石油王'));

    // 3資材すべて上位5%達成時 → 改装資材の石油王 へ統合されること
    const oilKingFleet: ShipStock[] = [
      ...Array.from({ length: 30 }, () => mk(142, 120, 1_000_000)), // bp 30
      ...Array.from({ length: 20 }, () => mk(143, 120, 1_000_000)), // rep 20
      ...Array.from({ length: 8 }, () => mk(602, 120, 1_000_000)), // cat 8 (未改造で設定した602が上位? 602自体はver0でbp0/rep0/cat1だがver0<target.verなので未計上)
    ];
    // カタパルト消費を明示的に持たせるため改二側を用意
    const oilMasters = [
      ...masters,
      makeShipMaster({ id: 1602, name: 'Intrepid改', orig: 602, type: 11, type2: 84, ver: 1, final: 1 }),
    ];
    const oilShipMap = buildShipMasterMap(oilMasters);
    const oilGroups = buildOrigShipGroups(oilMasters);
    for (let k = 0; k < 8; k += 1) {
      oilKingFleet.push(mk(1602, 120, 500_000));
    }
    const oilProf = computeAdmiralProfile(oilKingFleet, [], oilShipMap, oilGroups, v2);
    ok(oilProf.titles.some((t) => t.key === '称号_改装資材の石油王'));
    ok(!oilProf.titles.some((t) => t.key === '称号_設計図を湯水のごとく'));
    ok(!oilProf.titles.some((t) => t.key === '称号_報告書まみれの執務室'));
    ok(!oilProf.titles.some((t) => t.key === '称号_カタパルト富豪'));

    // 全称号に一意 id と reasonKey が付与され、上限カットせず 4件以上返ること
    const ids = new Set(prof.titles.map((t) => t.id));
    equal(ids.size, prof.titles.length);
    ok(prof.titles.length >= 5);
    ok(prof.titles.every((t) => Boolean(t.id && t.reasonKey)));
  });

  it('艦型推しコンプ判定は艦型平均偏差値 60 以上が境界となり、Lv99止め精鋭理由に married を含まない', () => {
    const masters: ShipMaster[] = [
      makeShipMaster({ id: 701, name: '金剛', orig: 701, type: 8, type2: 6, ver: 0, final: 1 }),
      makeShipMaster({ id: 702, name: '比叡', orig: 702, type: 8, type2: 6, ver: 0, final: 1 }),
      makeShipMaster({ id: 703, name: '榛名', orig: 703, type: 8, type2: 6, ver: 0, final: 1 }),
      makeShipMaster({ id: 704, name: '霧島', orig: 704, type: 8, type2: 6, ver: 0, final: 1 }),
      makeShipMaster({ id: 801, name: '吹雪', orig: 801, type: 2, type2: 12, ver: 0, final: 1 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);
    const mk = (id: number, lv: number, exp: number): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      s.exp = exp;
      return s;
    };

    // 金剛型は均等シェア5%(サーバー3%)でサーバー比ルート未達、かつ全員Lv99（未婚）
    // 他艦80隻相当を吹雪Lv99で用意し Lv99止め精鋭も同時に検証
    const fleet: ShipStock[] = [
      mk(701, 99, 1_000_000),
      mk(702, 99, 1_000_000),
      mk(703, 99, 1_000_000),
      mk(704, 99, 1_000_000),
      ...Array.from({ length: 80 }, () => mk(801, 99, 1_000_000)),
    ];

    const makeClassV2 = (kongoAvgLv: number): AnalyzeResultV2 => {
      const v2 = makeSampleV2();
      const baseOrig = v2.origShips[0];
      v2.overall.byShipClass = { 6: 3.0 };
      v2.origShips = [701, 702, 703, 704].map((o) => ({
        ...baseOrig,
        o,
        av: kongoAvgLv,
        md: kongoAvgLv,
        dv: 10,
      }));
      return v2;
    };

    // 平均Lv90 (Lv99の偏差値=59) → 60未満なのでコンプ称号未付与
    const profBelow = computeAdmiralProfile(fleet, [], shipMap, origGroups, makeClassV2(90));
    ok(!profBelow.titles.some((t) => t.key === '称号_艦型推し'));
    const lv99Badge = profBelow.titles.find((t) => t.key === '称号_Lv99止め精鋭');
    ok(lv99Badge);
    equal(lv99Badge.reasonParams?.count, 84);
    equal(lv99Badge.reasonParams?.married, undefined);

    // 平均Lv89 (Lv99の偏差値=60) → 60以上なのでコンプ称号付与
    const profAtThreshold = computeAdmiralProfile(fleet, [], shipMap, origGroups, makeClassV2(89));
    const classBadge = profAtThreshold.titles.find((t) => t.key === '称号_艦型推し');
    ok(classBadge);
    equal(classBadge.reasonKey, '称号理由_艦型推し_コンプ');
    equal(classBadge.param, '金剛型');
  });

  it('「{name}推し」が単艦ガチ勢の有無にかかわらず常時生成され、最高Lvタイ全艦(上限6隻)に対応する', () => {
    const masters: ShipMaster[] = [
      makeShipMaster({ id: 45, name: '春雨', orig: 45, type: 2, type2: 23, ver: 0 }),
      makeShipMaster({ id: 145, name: '春雨改二', orig: 45, type: 2, type2: 23, ver: 2, final: 1 }),
      makeShipMaster({ id: 43, name: '時雨', orig: 43, type: 2, type2: 23, ver: 0 }),
      makeShipMaster({ id: 143, name: '時雨改二', orig: 43, type: 2, type2: 23, ver: 2, final: 1 }),
    ];
    for (let id = 201; id <= 215; id += 1) {
      masters.push(makeShipMaster({ id, name: `艦${id}`, orig: id, type: 2, type2: 12, ver: 0, final: 1 }));
    }
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);
    const mk = (id: number, lv: number, exp: number): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      s.exp = exp;
      return s;
    };

    const baseV2 = makeSampleV2();
    const baseOrig = baseV2.origShips[0];
    // 春雨(45)は平均140/標準偏差20、時雨(43)は平均90/標準偏差10、他は平均90/標準偏差20
    baseV2.origShips = [
      { ...baseOrig, o: 45, av: 140, md: 140, dv: 20 },
      { ...baseOrig, o: 43, av: 90, md: 90, dv: 10 },
      ...Array.from({ length: 15 }, (_, idx) => ({ ...baseOrig, o: 201 + idx, av: 90, md: 90, dv: 20 })),
    ];

    // 1. 単艦ガチ勢(春雨 Lv188) と 同一最高Lvタイの別ケッコン艦(時雨 Lv188) → 春雨ガチ勢 + 時雨推し（春雨推しは重複生成しない）
    const coExistFleet: ShipStock[] = [
      mk(145, 188, 5_000_000), // EXP > 10%
      mk(143, 188, 2_000_000), // 同率最高Lv・EXP < 10%
      ...Array.from({ length: 15 }, (_, idx) => mk(201 + idx, 99, 1_000_000)),
    ];
    const profCoExist = computeAdmiralProfile(coExistFleet, [], shipMap, origGroups, baseV2);
    ok(profCoExist.titles.some((t) => t.key === '称号_単艦ガチ勢' && t.param === '春雨'));
    const coFavs = profCoExist.titles.filter((t) => t.key === '称号_艦娘推し');
    equal(coFavs.length, 1);
    equal(coFavs[0].param, '時雨');
    equal(coFavs[0].reasonKey, '称号理由_艦娘推し_最高Lv偏差値');

    // 単艦ガチ勢1隻のみがケッコン艦の場合、同一艦の重複 〇〇推し は出ない
    const onlyGachiFleet: ShipStock[] = [
      mk(145, 188, 3_000_000),
      ...Array.from({ length: 15 }, (_, idx) => mk(201 + idx, 99, 1_000_000)),
    ];
    const profOnlyGachi = computeAdmiralProfile(onlyGachiFleet, [], shipMap, origGroups, baseV2);
    ok(profOnlyGachi.titles.some((t) => t.key === '称号_単艦ガチ勢' && t.param === '春雨'));
    ok(!profOnlyGachi.titles.some((t) => t.key === '称号_艦娘推し'));

    // 2. 未婚のみで最高Lv・偏差値の推し条件に乗らない → ガチ勢も無いので偏愛度1位を最後に拾う
    const unmarriedFleet: ShipStock[] = Array.from({ length: 15 }, (_, idx) => mk(201 + idx, 99, 1_000_000));
    const profUnmarried = computeAdmiralProfile(unmarriedFleet, [], shipMap, origGroups, baseV2);
    ok(!profUnmarried.titles.some((t) => t.key === '称号_単艦ガチ勢'));
    const unmarriedFavs = profUnmarried.titles.filter((t) => t.key === '称号_艦娘推し');
    equal(unmarriedFavs.length, 1);
    equal(unmarriedFavs[0].param, '艦201');
    equal(unmarriedFavs[0].reasonKey, '称号理由_艦娘推し_偏愛度1位');

    // 3. 単艦ガチ勢なし・同一ケッコン艦が最高Lvかつ最高偏差値 → 1件のみ付与
    const sameBestFleet: ShipStock[] = [
      mk(143, 175, 1_200_000),
      mk(145, 160, 1_100_000),
      ...Array.from({ length: 15 }, (_, idx) => mk(201 + idx, 99, 1_000_000)),
    ];
    const profSame = computeAdmiralProfile(sameBestFleet, [], shipMap, origGroups, baseV2);
    const sameFavs = profSame.titles.filter((t) => t.key === '称号_艦娘推し');
    equal(sameFavs.length, 1);
    equal(sameFavs[0].param, '時雨');
    equal(sameFavs[0].paramShipId, 43);
    equal(sameFavs[0].reasonKey, '称号理由_艦娘推し_最高Lv偏差値');

    // 4. 単艦ガチ勢なし・最高Lv(春雨 Lv185, Dev 72.5) と 最高偏差値(時雨 Lv150, Dev 110) が別艦 → 2件付与
    const splitBestFleet: ShipStock[] = [
      mk(145, 185, 1_300_000),
      mk(143, 150, 1_100_000),
      ...Array.from({ length: 15 }, (_, idx) => mk(201 + idx, 99, 1_000_000)),
    ];
    const profSplit = computeAdmiralProfile(splitBestFleet, [], shipMap, origGroups, baseV2);
    const splitFavs = profSplit.titles.filter((t) => t.key === '称号_艦娘推し');
    equal(splitFavs.length, 2);
    equal(splitFavs[0].param, '春雨');
    equal(splitFavs[0].paramShipId, 45);
    equal(splitFavs[0].reasonKey, '称号理由_艦娘推し_最高Lv');
    equal(splitFavs[1].param, '時雨');
    equal(splitFavs[1].paramShipId, 43);
    equal(splitFavs[1].reasonKey, '称号理由_艦娘推し_最高偏差値');
    ok(splitFavs[0].id !== splitFavs[1].id);

    // 5. 大量カンスト(10隻が Lv188 タイ、各EXP < 10%) → 最高Lvタイは上限6隻に絞られ、合算EXP上位が優先されること
    const massMaxFleet: ShipStock[] = [
      ...Array.from({ length: 10 }, (_, idx) => mk(201 + idx, 188, 1_000_000 + idx * 10_000)),
      ...Array.from({ length: 5 }, (_, idx) => mk(211 + idx, 99, 1_000_000)),
    ];
    const profMassMax = computeAdmiralProfile(massMaxFleet, [], shipMap, origGroups, baseV2);
    const massFavs = profMassMax.titles.filter((t) => t.key === '称号_艦娘推し');
    equal(massFavs.length, 7);
    equal(massFavs[0].param, '艦210');
    equal(massFavs[5].param, '艦205');
    equal(massFavs[6].param, '艦201');
    equal(massFavs[6].reasonKey, '称号理由_艦娘推し_偏愛度1位');
  });

  it('偏愛度1位の推しは、ガチ勢が無く他条件で推しになっていない艦だけを最後に拾う', () => {
    const masters: ShipMaster[] = [
      makeShipMaster({ id: 45, name: '春雨', orig: 45, type: 2, type2: 23, ver: 0 }),
      makeShipMaster({ id: 145, name: '春雨改二', orig: 45, type: 2, type2: 23, ver: 2, final: 1 }),
      makeShipMaster({ id: 43, name: '時雨', orig: 43, type: 2, type2: 23, ver: 0 }),
      makeShipMaster({ id: 143, name: '時雨改二', orig: 43, type: 2, type2: 23, ver: 2, final: 1 }),
    ];
    for (let id = 201; id <= 215; id += 1) {
      masters.push(makeShipMaster({ id, name: `艦${id}`, orig: id, type: 2, type2: 12, ver: 0, final: 1 }));
    }
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);
    const mk = (id: number, lv: number, exp: number, hp = 0): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      s.exp = exp;
      s.improvement.hp = hp;
      return s;
    };

    const baseV2 = makeSampleV2();
    const baseOrig = baseV2.origShips[0];
    baseV2.origShips = [
      { ...baseOrig, o: 45, av: 140, md: 140, dv: 20 },
      { ...baseOrig, o: 43, av: 90, md: 90, dv: 10 },
      ...Array.from({ length: 15 }, (_, idx) => ({ ...baseOrig, o: 201 + idx, av: 90, md: 90, dv: 20 })),
    ];
    const fillers = Array.from({ length: 15 }, (_, idx) => mk(201 + idx, 99, 1_000_000));

    // 時雨は最高Lv推し。春雨はLvでは負けるが耐久改修で偏愛度1位 → 春雨推しを追加
    const invested = computeAdmiralProfile(
      [mk(143, 175, 1_200_000), mk(145, 130, 1_100_000, 40), ...fillers],
      [],
      shipMap,
      origGroups,
      baseV2,
    );
    ok(!invested.titles.some((t) => t.key === '称号_単艦ガチ勢'));
    const investedFavs = invested.titles.filter((t) => t.key === '称号_艦娘推し');
    equal(investedFavs.length, 2);
    equal(investedFavs[0].param, '時雨');
    equal(investedFavs[0].reasonKey, '称号理由_艦娘推し_最高Lv偏差値');
    equal(investedFavs[1].param, '春雨');
    equal(investedFavs[1].reasonKey, '称号理由_艦娘推し_偏愛度1位');

    // 春雨が単艦ガチ勢なら、偏愛度1位でも春雨推しは足さない
    const gachi = computeAdmiralProfile(
      [mk(143, 175, 1_200_000), mk(145, 130, 8_000_000, 40), ...fillers],
      [],
      shipMap,
      origGroups,
      baseV2,
    );
    ok(gachi.titles.some((t) => t.key === '称号_単艦ガチ勢' && t.param === '春雨'));
    ok(!gachi.titles.some((t) => t.key === '称号_艦娘推し' && t.param === '春雨'));
  });

  it('calcPercentileFromDist は全員同値で P50 を返し、最小・最大・中間同値区間の中央パーセンタイルを統一算出する', () => {
    // 1. 全員 0 (P1..P99=0, max=0)
    const allZero: DistStatV2 = { avg: 0, med: 0, div: 0, max: 0, p: new Array(PCTS.length).fill(0) };
    equal(calcPercentileFromDist(0, allZero, PCTS).percentile, 50);
    equal(calcPercentileFromDist(0, allZero, PCTS).topPercent, 50);
    equal(calcPercentileFromDist(1, allZero, PCTS).percentile, 99.9);
    equal(calcPercentileFromDist(-1, allZero, PCTS).percentile, 0.1);

    // 2. 全員正の同値 (P1..P99=10, max=10)
    const allTen: DistStatV2 = { avg: 10, med: 10, div: 0, max: 10, p: new Array(PCTS.length).fill(10) };
    equal(calcPercentileFromDist(10, allTen, PCTS).percentile, 50);
    equal(calcPercentileFromDist(9, allTen, PCTS).percentile, 0.1);
    equal(calcPercentileFromDist(11, allTen, PCTS).percentile, 99.9);

    // 3. 最小値付近の正値同値連続 (P1..P15 = 5, 以降上昇)
    const minFlatPts = PCTS.map((pct, idx) => (idx <= 3 ? 5 : 5 + idx * 10));
    const minFlat: DistStatV2 = { avg: 50, med: 50, div: 20, max: 300, p: minFlatPts };
    // 区間 [0, 15] の中央 = 7.5
    equal(calcPercentileFromDist(5, minFlat, PCTS).percentile, 7.5);
    // 単一点のみ最小値なら P1 自体を返す (P1=5, P5=15)
    const minSinglePts = PCTS.map((pct) => pct * 5);
    const minSingle: DistStatV2 = { avg: 250, med: 250, div: 100, max: 600, p: minSinglePts };
    equal(calcPercentileFromDist(5, minSingle, PCTS).percentile, 1);

    // 4. 最大値付近の同値連続 (P90..P99 = 100)
    // 4a. max === 100 → 区間 [90, 100] の中央 = 95
    const maxFlatPts = PCTS.map((pct, idx) => (idx >= 18 ? 100 : pct));
    const maxFlatSame: DistStatV2 = { avg: 50, med: 50, div: 20, max: 100, p: maxFlatPts };
    equal(calcPercentileFromDist(100, maxFlatSame, PCTS).percentile, 95);
    // 4b. max > 100 → 区間 [90, 99] の中央 = 94.5
    const maxFlatMore: DistStatV2 = { avg: 50, med: 50, div: 20, max: 150, p: maxFlatPts };
    equal(calcPercentileFromDist(100, maxFlatMore, PCTS).percentile, 94.5);

    // 5. 中間区間の同値連続 (P40..P60 = 50) → (40 + 60) / 2 = 50
    const midFlatPts = PCTS.map((pct) => (pct >= 40 && pct <= 60 ? 50 : pct));
    const midFlat: DistStatV2 = { avg: 50, med: 50, div: 20, max: 100, p: midFlatPts };
    equal(calcPercentileFromDist(50, midFlat, PCTS).percentile, 50);

    // 6. 非有限値ガード
    equal(calcPercentileFromDist(Number.NaN, midFlat, PCTS).percentile, 50);
  });

  it('偏愛度はリボン*25・たすき*20・増設*2.5・初期対潜1以上の対潜+8以上ボーナス(+15)で算出される', () => {
    const masters: ShipMaster[] = [
      makeShipMaster({ id: 1, name: 'リボン艦', orig: 1, type: 2, ver: 0, final: 1, min_asw: 20 }),
      makeShipMaster({ id: 2, name: 'たすき艦', orig: 2, type: 2, ver: 0, final: 1, min_asw: 20 }),
      makeShipMaster({ id: 3, name: '対潜対象艦', orig: 3, type: 2, ver: 0, final: 1, min_asw: 1 }),
      makeShipMaster({ id: 4, name: '初期対潜0艦', orig: 4, type: 2, ver: 0, final: 1, min_asw: 0 }),
      makeShipMaster({ id: 5, name: '合算8分散艦', orig: 5, type: 2, ver: 0, final: 1, min_asw: 10 }),
      makeShipMaster({ id: 6, name: '増設艦', orig: 6, type: 2, ver: 0, final: 1, min_asw: 10 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const v2 = makeSampleV2();
    const baseOrig = v2.origShips[0];
    // 全艦 Lv90 で Lv偏差値=50（lvBonus=0）・未婚（marryBonus=0）にして投資差のみ比較
    v2.origShips = masters.map((m) => ({ ...baseOrig, o: m.id, av: 90, md: 90, dv: 10 }));

    const mk = (id: number, opt?: { ex?: boolean; asw?: number; ribbon?: boolean; tasuki?: boolean }): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = 90;
      s.exp = 500_000;
      s.releaseExpand = !!opt?.ex;
      s.improvement.asw = opt?.asw ?? 0;
      if (opt?.ribbon) s.spEffectItems.push({ kind: 1 });
      if (opt?.tasuki) s.spEffectItems.push({ kind: 2 });
      return s;
    };

    const fleet: ShipStock[] = [
      mk(1, { ribbon: true }), // 25.0
      mk(2, { tasuki: true }), // 20.0
      mk(3, { asw: 8 }), // 8*1.2 + 15 = 24.6
      mk(4, { asw: 8 }), // 初期対潜0なのでボーナスなし: 8*1.2 = 9.6
      mk(5, { asw: 4 }),
      mk(5, { asw: 4 }), // 複数隻4+4=8は単体+8未満なのでボーナスなし: 8*1.2 + 7 = 16.6
      mk(6, { ex: true }), // 2.5
    ];

    const comp = computeShipComparisons(fleet, shipMap, v2, {
      useOrigMode: true,
      shipTypesFilter: null,
      includeInitial: true,
      includeIntermediate: true,
      includeFinal: true,
    });
    const scoreOf = (origId: number) => comp.favorites.find((f) => f.origId === origId)?.score;
    equal(scoreOf(1), 25);
    equal(scoreOf(2), 20);
    equal(scoreOf(3), 24.6);
    equal(scoreOf(4), 9.6);
    equal(scoreOf(5), 16.6);
    equal(scoreOf(6), 2.5);
  });

  it('上位20%基準時は★10ランキングも上位20%基準でソート・抽出され、0%とデータなし(null)が区別される', () => {
    const itemMasters = [
      makeItemMaster({ id: 1, name: '全体では希少だが上位では普及砲', type: 1, canRemodel: 1 }),
      makeItemMaster({ id: 2, name: '全体そこそこだが上位0%砲', type: 1, canRemodel: 1 }),
      makeItemMaster({ id: 3, name: '改修統計なし装備', type: 1, canRemodel: 0 }),
    ];
    const itemMap = buildItemMasterMap(itemMasters);
    const v2 = makeSampleV2();
    v2.items = [
      { i: 1, oc: 100, tc: 150, mx: 4, cd: [60, 20, 10, 10], ro: [80, 60, 10], ar: 4.0 }, // 全体★10: 1.0%, 上位20%★10: 25.0%
      { i: 2, oc: 200, tc: 250, mx: 4, cd: [150, 40, 10, 0], ro: [100, 80, 50], ar: 3.5 }, // 全体★10: 5.0%, 上位20%★10: 0.0%
      { i: 3, oc: 300, tc: 400, mx: 4, cd: [200, 80, 20, 0] }, // ro/rm/ar なし → データなし
    ];
    v2.topCohort.items = {
      1: [40.0, 25.0, 8.0],
      2: [10.0, 0.0, 2.0],
      3: [50.0, 0.0, 0.0],
    };

    const st1 = new ItemStock(1, 0);
    st1.num[10] = 1;
    const st2 = new ItemStock(2, 0);
    st2.num[10] = 1;
    const st3 = new ItemStock(3, 0);
    st3.num[10] = 1;

    const allBase = computeItemComparisons([st1, st2, st3], itemMap, v2, false);
    // 全体基準: ID1 (1.0%) < ID2 (5.0%)、ID3は統計データなしのため除外
    equal(allBase.rareMaxStar.map((r) => r.data.id).join(','), '1,2');
    equal(allBase.rareOwned.find((r) => r.data.id === 3)?.serverMaxStarRate, null);
    equal(allBase.rareOwned.find((r) => r.data.id === 3)?.topCohortMaxStarRate, null);

    const topBase = computeItemComparisons([st1, st2, st3], itemMap, v2, true);
    // 上位20%基準: ID2 (0.0%) < ID1 (25.0%)。0.0% は null でなく 0 として残り先頭に来る
    equal(topBase.rareMaxStar.map((r) => r.data.id).join(','), '2,1');
    equal(topBase.rareMaxStar[0].topCohortMaxStarRate, 0);
  });

  it('装備未登録時（空配列・全0所持）は装備改修力レーダーが null（データなし）になる', () => {
    const masters = [makeShipMaster({ id: 1, name: '吹雪', orig: 1, type: 2, ver: 0, final: 1 })];
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);
    const v2 = makeSampleV2();
    const ship = new ShipStock();
    ship.id = 1;
    ship.level = 90;
    ship.exp = 500_000;

    const emptyProfile = computeAdmiralProfile([ship], [], shipMap, origGroups, v2);
    equal(emptyProfile.hasItemData, false);
    equal(emptyProfile.radarSixUser[4], null);

    const zeroStock = new ItemStock(10);
    const zeroProfile = computeAdmiralProfile([ship], [zeroStock], shipMap, origGroups, v2);
    equal(zeroProfile.hasItemData, false);
    equal(zeroProfile.radarSixUser[4], null);

    const ownedStock = new ItemStock(10, 1);
    const ownedProfile = computeAdmiralProfile([ship], [ownedStock], shipMap, origGroups, v2);
    equal(ownedProfile.hasItemData, true);
    ok(typeof ownedProfile.radarSixUser[4] === 'number');
  });

  it('computeShipComparisons の expDeviations は艦娘単位・改装形態別両方で線形偏差値を算出する', () => {
    const masters = [
      makeShipMaster({ id: 1, name: '矢矧', orig: 1, type: 3, ver: 0 }),
      makeShipMaster({ id: 101, name: '矢矧改二', orig: 1, type: 3, ver: 2, final: 1 }),
      makeShipMaster({ id: 2, name: '時雨', orig: 2, type: 2, ver: 0, final: 1 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const v2 = makeSampleV2();
    v2.origShips = [
      { ...v2.origShips[0], o: 1, eav: 2_000_000, edv: 1_000_000 },
      { ...v2.origShips[0], o: 2, eav: 1_000_000, edv: 500_000 },
    ];
    v2.ships = [
      { ...v2.ships[0], i: 1, eav: 200_000, edv: 100_000 },
      { ...v2.ships[1], i: 101, eav: 2_000_000, edv: 500_000 },
      { ...v2.ships[0], i: 2, eav: 1_000_000, edv: 500_000 },
    ];

    const mk = (id: number, lv: number, exp: number): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      s.exp = exp;
      return s;
    };
    const fleet = [
      mk(101, 150, 2_500_000),
      mk(1, 50, 1_500_000), // orig1 合算 = 4,000,000 → (4M - 2M)/1M * 10 + 50 = 70
      mk(2, 120, 1_500_000), // orig2 合算 = 1,500,000 → (1.5M - 1M)/0.5M * 10 + 50 = 60
    ];

    const origComp = computeShipComparisons(fleet, shipMap, v2, {
      useOrigMode: true,
      shipTypesFilter: null,
      includeInitial: true,
      includeIntermediate: true,
      includeFinal: true,
    });
    equal(origComp.expDeviations.length, 2);
    equal(origComp.expDeviations[0].origId, 1);
    equal(origComp.expDeviations[0].totalExp, 4_000_000);
    equal(origComp.expDeviations[0].deviation, 70);
    equal(origComp.expDeviations[1].origId, 2);
    equal(origComp.expDeviations[1].deviation, 60);

    // 改装形態別（未改造除外で id:1 が落ち、id:101 と id:2 が残る）
    const idComp = computeShipComparisons(fleet, shipMap, v2, {
      useOrigMode: false,
      shipTypesFilter: null,
      includeInitial: false,
      includeIntermediate: true,
      includeFinal: true,
    });
    equal(idComp.expDeviations.length, 2);
    // id:101: (2.5M - 2M)/0.5M * 10 + 50 = 60, id:2: (1.5M - 1M)/0.5M * 10 + 50 = 60 → totalExp 降順で 101 が先
    equal(idComp.expDeviations[0].data.id, 101);
    equal(idComp.expDeviations[0].deviation, 60);
    equal(idComp.expDeviations[1].data.id, 2);

    // サーバー未拡張(eav/edv なし)時は空配列
    const v2WithoutExp = makeSampleV2();
    const noExpComp = computeShipComparisons(fleet, shipMap, v2WithoutExp, {
      useOrigMode: true,
      shipTypesFilter: null,
      includeInitial: true,
      includeIntermediate: true,
      includeFinal: true,
    });
    equal(noExpComp.expDeviations.length, 0);
  });

  it('Phase 3: 重婚提督（上位10%経路・比率経路・単婚ガード）と改修工廠の鬼の理由文言出し分け', () => {
    const masters = [
      makeShipMaster({ id: 1, name: '艦1', orig: 1, type: 2, ver: 0, final: 1 }),
      makeShipMaster({ id: 2, name: '艦2', orig: 2, type: 2, ver: 0, final: 1 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);

    const mk = (id: number, lv: number, exp = 100_000): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      s.exp = exp;
      return s;
    };

    // 1. ケッコン艦上位10%経路（比率25%未満: 20/100=20%、marriageTotal P90=90 に対し 100隻で上位10%以内）
    const v2TopMarriage = makeSampleV2();
    v2TopMarriage.overall.marriageTotal = makeDist(50, 200); // P90 = 90
    const fleetTopMarriage: ShipStock[] = [
      ...Array.from({ length: 100 }, () => mk(1, 120, 2_000_000)),
      ...Array.from({ length: 400 }, () => mk(2, 80, 350_000)),
    ]; // marriageTotal=100 (20% < 25%, 上位 <= 10%)
    const profTopM = computeAdmiralProfile(fleetTopMarriage, [], shipMap, origGroups, v2TopMarriage);
    const badgeTopM = profTopM.titles.find((t) => t.key === '称号_重婚提督');
    ok(badgeTopM);
    equal(badgeTopM.reasonKey, '称号理由_重婚提督_上位');
    ok(Number(badgeTopM.reasonParams?.top) <= 10);

    // 2. 比率25%以上のみ経路（marriageTotal=10, P90=90未満、10/20=50% >= 25%）
    const fleetRateMarriage: ShipStock[] = [
      ...Array.from({ length: 10 }, () => mk(1, 120, 2_000_000)),
      ...Array.from({ length: 10 }, () => mk(2, 80, 350_000)),
    ];
    const profRateM = computeAdmiralProfile(fleetRateMarriage, [], shipMap, origGroups, v2TopMarriage);
    const badgeRateM = profRateM.titles.find((t) => t.key === '称号_重婚提督');
    ok(badgeRateM);
    equal(badgeRateM.reasonKey, '称号理由_重婚提督');

    // 3. 単婚（marriageTotal=1, Lv110 < 130, 比率 1/3=33.3% >= 25%）は重婚提督に誤爆しない
    const fleetSingleLowLv = [mk(1, 110, 1_500_000), mk(2, 80), mk(2, 80)];
    const profSingleLowLv = computeAdmiralProfile(fleetSingleLowLv, [], shipMap, origGroups, v2TopMarriage);
    ok(!profSingleLowLv.titles.some((t) => t.key === '称号_重婚提督'));

    // 4. 改修工廠の鬼: ★10上位10%経路 vs 練度比+15pt単独経路 vs 装備未登録除外
    const v2Equip = makeSampleV2();
    v2Equip.overall.totalExp = makeDist(100_000_000, 1_000_000_000);
    v2Equip.overall.avgLevel = makeDist(80, 150);
    v2Equip.overall.itemMaxRemodels = makeDist(20, 200); // P90=36
    v2Equip.overall.itemRemodelStars = makeDist(200, 2000); // P50=200, P75=300, P90=360

    const lowFleet = [mk(1, 50, 100_000), mk(2, 50, 100_000)]; // totalExp/avgLv とも非常に低い (basePct < 10)
    const maxRemodelItem = new ItemStock(10, 0);
    maxRemodelItem.num[10] = 50; // ★10=50個 (上位10%以内)
    const profMaxEquip = computeAdmiralProfile(lowFleet, [maxRemodelItem], shipMap, origGroups, v2Equip);
    const badgeMaxEquip = profMaxEquip.titles.find((t) => t.key === '称号_改修工廠の鬼');
    ok(badgeMaxEquip);
    equal(badgeMaxEquip.reasonKey, '称号理由_改修工廠の鬼');

    const starOnlyItem = new ItemStock(10, 0);
    starOnlyItem.num[6] = 45; // ★合計=270 (P67.5)、★10=0個（下位）だが basePct に対して +15pt 以上
    const profStarEquip = computeAdmiralProfile(lowFleet, [starOnlyItem], shipMap, origGroups, v2Equip);
    const badgeStarEquip = profStarEquip.titles.find((t) => t.key === '称号_改修工廠の鬼');
    ok(badgeStarEquip);
    equal(badgeStarEquip.reasonKey, '称号理由_改修工廠の鬼_練度比');
    equal(badgeStarEquip.reasonParams?.stars, '270');

    // 全0所持 ItemStock のみでは 改修工廠の鬼 が付かない
    const zeroItem = new ItemStock(10);
    const profZeroEquip = computeAdmiralProfile(lowFleet, [zeroItem], shipMap, origGroups, v2Equip);
    ok(!profZeroEquip.titles.some((t) => t.key === '称号_改修工廠の鬼'));
  });

  it('Phase 3: ○○ガチ勢（5,000万EXP・積極投資救済・運重複なし・複数獲得）と○○推し重複除外', () => {
    const masters = [
      makeShipMaster({ id: 1, name: '艦1', orig: 1, type: 2, ver: 0, final: 1, luck: 15, max_luck: 69, min_asw: 20 }),
      makeShipMaster({ id: 2, name: '艦2', orig: 2, type: 2, ver: 0, final: 1, luck: 20, max_luck: 49, min_asw: 1 }),
      makeShipMaster({ id: 3, name: '艦3', orig: 3, type: 2, ver: 0, final: 1, luck: 20, max_luck: 49, min_asw: 0 }),
      makeShipMaster({ id: 4, name: '艦4', orig: 4, type: 2, ver: 0, final: 1, luck: 15, max_luck: 79, min_asw: 20 }),
      makeShipMaster({ id: 5, name: '艦5', orig: 5, type: 2, ver: 0, final: 1, luck: 15, max_luck: 79, min_asw: 20 }),
      makeShipMaster({ id: 6, name: '母艦', orig: 6, type: 2, ver: 0, final: 1 }),
    ];
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);
    const v2 = makeSampleV2();

    const mk = (
      id: number,
      lv: number,
      exp: number,
      opt?: { luck?: number; asw?: number; ribbon?: boolean; tasuki?: boolean },
    ): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      s.exp = exp;
      s.improvement.luck = opt?.luck ?? 0;
      s.improvement.asw = opt?.asw ?? 0;
      if (opt?.ribbon) s.spEffectItems.push({ kind: 1 });
      if (opt?.tasuki) s.spEffectItems.push({ kind: 2 });
      return s;
    };

    const fleet: ShipStock[] = [
      // orig 1: 累計EXP 50,000,000（艦隊全体 1,000M の 5% < 10% だが 5,000万達成）
      mk(1, 188, 50_000_000),
      // orig 2: Lv188 かつ 運上限到達(20+29=49) + 対潜+8(minAsw=1>=1) → 2条件達成で救済獲得
      mk(2, 188, 21_000_000, { luck: 29, asw: 8 }),
      // orig 3: Lv188 かつ 運上限到達(20+30=50>=49)かつ運+30(1達成のみ！) + 初期対潜0で対潜+8(対象外) → 非該当
      mk(3, 188, 21_000_000, { luck: 30, asw: 8 }),
      // orig 4: Lv187(カンスト未満) かつ リボン + たすき → 非該当
      mk(4, 187, 19_000_000, { ribbon: true, tasuki: true }),
      // orig 5: Lv188 かつ リボン + たすき → 2条件達成で救済獲得
      mk(5, 188, 20_500_000, { ribbon: true, tasuki: true }),
      // orig 6: 母艦（艦隊総EXPを1,000M以上に引き上げ、かつ各ガチ勢は10%未満にする）
      mk(6, 188, 900_000_000),
    ];

    const prof = computeAdmiralProfile(fleet, [], shipMap, origGroups, v2);
    const gachis = prof.titles.filter((t) => t.key === '称号_単艦ガチ勢');
    const gachiParams = gachis.map((t) => t.param);

    // 複数獲得＆合算EXP降順: 母艦(900M), 艦1(50M), 艦2(21M), 艦5(20.5M)
    equal(gachiParams.join(','), '母艦,艦1,艦2,艦5');
    equal(gachis[0].reasonKey, '称号理由_単艦ガチ勢');
    equal(gachis[1].reasonKey, '称号理由_単艦ガチ勢_累計EXP');
    equal(gachis[2].reasonKey, '称号理由_単艦ガチ勢_積極投資');
    equal(gachis[2].reasonDetailKeys?.join(','), '称号投資_運改修,称号投資_対潜改修');
    equal(gachis[3].reasonKey, '称号理由_単艦ガチ勢_積極投資');
    equal(gachis[3].reasonDetailKeys?.join(','), '称号投資_海色リボン,称号投資_白たすき');

    // 艦3・艦4はガチ勢にならないので Lv188 タイの艦3は 〇〇推し 側に出る（艦1/2/5/母艦は推しから除外）
    const favParams = prof.titles.filter((t) => t.key === '称号_艦娘推し').map((t) => t.param);
    ok(!favParams.includes('艦1'));
    ok(!favParams.includes('艦2'));
    ok(!favParams.includes('艦5'));
    ok(favParams.includes('艦3'));
  });

  it('Phase 3: バランス型鎮守府（独立判定）・新進気鋭の提督（推し/ガチ勢独立）・国籍別称号（上位3%・複数獲得）', () => {
    // 全9艦種グループに対応するマスタ + 米国3種・英国3種
    const typeReps = [11, 7, 8, 5, 3, 2, 1, 13, 15];
    const masters: ShipMaster[] = typeReps.map((tp, idx) => makeShipMaster({
      id: 100 + idx,
      name: `艦種${idx}`,
      orig: 100 + idx,
      type: tp,
      type2: 23,
      ver: 0,
      final: 1,
    }));
    // 米艦3種(91,84,93), 英艦3種(67,78,82)
    masters.push(
      makeShipMaster({ id: 601, name: '米1', orig: 601, type: 2, type2: 91, ver: 0, final: 1 }),
      makeShipMaster({ id: 602, name: '米2', orig: 602, type: 11, type2: 84, ver: 0, final: 1 }),
      makeShipMaster({ id: 603, name: '米3', orig: 603, type: 8, type2: 93, ver: 0, final: 1 }),
      makeShipMaster({ id: 611, name: '英1', orig: 611, type: 8, type2: 67, ver: 0, final: 1 }),
      makeShipMaster({ id: 612, name: '英2', orig: 612, type: 11, type2: 78, ver: 0, final: 1 }),
      makeShipMaster({ id: 613, name: '英3', orig: 613, type: 3, type2: 82, ver: 0, final: 1 }),
    );
    const shipMap = buildShipMasterMap(masters);
    const origGroups = buildOrigShipGroups(masters);
    const mk = (id: number, lv: number, exp: number): ShipStock => {
      const s = new ShipStock();
      s.id = id;
      s.level = lv;
      s.exp = exp;
      return s;
    };

    const serverShares = [12, 8, 14, 11, 12, 28, 4, 5, 6]; // 計 100%
    const v2 = makeSampleV2();
    v2.overall.byShipType = serverShares.map((expShare, idx) => ({
      idx,
      avgCount: 10,
      avgLevel: 85,
      medLevel: 85,
      avgExp: 10_000_000,
      expShare,
    }));
    v2.overall.byNationality = {
      USA: { exp: makeDist(1_000_000, 10_000_000), expShare: makeDist(5, 20) }, // P95=9.5, P99=9.9 -> 10M/15% は上位3%
      GBR: { exp: makeDist(5_000_000, 30_000_000), expShare: makeDist(2, 12) }, // exp P50=5M に対し 6M は上位3%未満、share 6% > P99=3.96 は上位3%
      ITA: { exp: makeDist(1_000_000, 10_000_000), expShare: makeDist(2, 12) },
      DEU: { exp: makeDist(1_000_000, 10_000_000), expShare: makeDist(2, 12) },
      FRA: { exp: makeDist(1_000_000, 10_000_000), expShare: makeDist(2, 12) },
      RUS: { exp: makeDist(1_000_000, 10_000_000), expShare: makeDist(2, 12) },
    };

    // 1. 全9艦種がサーバー平均 ±1pt 以内 (TV=1.0pt <= 8.0pt) + 米EXP上位3% + 英シェア上位3% → 他称号があってもバランス型＆複数国籍称号が取得できる
    // 総EXP 100M とし、米艦合計 10M(10%・総EXP上位3%以内), 英艦合計 6M(6%・シェア上位3%以内)
    const balancedFleet: ShipStock[] = [
      mk(100, 150, 10_000_000), // 正空10 + 英2(2M) = 12%
      mk(101, 90, 8_000_000), // 軽空 8%
      mk(102, 130, 8_000_000), // 戦艦8 + 米3(4M) + 英1(2M) = 14%
      mk(103, 90, 11_000_000), // 重巡 11%
      mk(104, 90, 10_000_000), // 軽巡10 + 英3(2M) = 12%
      mk(105, 90, 22_000_000), // 駆逐22 + 米1(6M) = 28%
      mk(106, 80, 4_000_000), // 海防 4%
      mk(107, 80, 5_000_000), // 潜水 5%
      mk(108, 80, 6_000_000), // 補助 6%
      mk(601, 80, 6_000_000), // 米 Lv50+ 1
      mk(602, 80, 0), // 米 Lv50+ 2
      mk(603, 80, 4_000_000), // 米 Lv50+ 3
      mk(611, 80, 2_000_000), // 英 Lv50+ 1
      mk(612, 80, 2_000_000), // 英 Lv50+ 2
      mk(613, 80, 2_000_000), // 英 Lv50+ 3
    ];
    const profBal = computeAdmiralProfile(balancedFleet, [], shipMap, origGroups, v2);
    ok(profBal.titles.some((t) => t.key === '称号_バランス型鎮守府'));
    const usaTitle = profBal.titles.find((t) => t.key === '称号_国籍_USA');
    const gbrTitle = profBal.titles.find((t) => t.key === '称号_国籍_GBR');
    ok(usaTitle);
    equal(usaTitle.reasonKey, '称号理由_国籍別_総EXP');
    ok(gbrTitle);
    equal(gbrTitle.reasonKey, '称号理由_国籍別_比率');

    // 2. 1艦種でも欠け(0%)があるとバランス型鎮守府にならない
    const missingTypeFleet = balancedFleet.filter((s) => s.id !== 106);
    const profNoBal = computeAdmiralProfile(missingTypeFleet, [], shipMap, origGroups, v2);
    ok(!profNoBal.titles.some((t) => t.key === '称号_バランス型鎮守府'));

    // 3. 新進気鋭の提督の独立判定: 〇〇ガチ勢 / 〇〇推しのみを取得していても他の称号が無ければ付与される
    const risingOnlyFleet: ShipStock[] = [
      mk(105, 110, 1_500_000), // 駆逐100%なので艦種偏重が出ないように、サーバー平均を同じにして偏重を消す
    ];
    const v2NoBias = makeSampleV2();
    v2NoBias.overall.byShipType = serverShares.map((_, idx) => ({
      idx,
      avgCount: 10,
      avgLevel: 85,
      medLevel: 85,
      avgExp: 10_000_000,
      expShare: idx === 5 ? 100 : 0,
    }));
    const profRising = computeAdmiralProfile(risingOnlyFleet, [], shipMap, origGroups, v2NoBias);
    ok(profRising.titles.some((t) => t.key === '称号_単艦ガチ勢'));
    ok(profRising.titles.some((t) => t.key === '称号_新進気鋭の提督'));
    // バランス型が付いた profBal には新進気鋭が付かない
    ok(!profBal.titles.some((t) => t.key === '称号_新進気鋭の提督'));
  });
});
