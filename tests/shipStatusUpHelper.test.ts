import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import {
  buildShipGrowthDetail,
  buildStatusUpResult,
  calcRequiredExp,
  findRequiredLevel,
  findRequiredLuck,
  getStepSortValue,
  resolveCalcMode,
  supportsAswModMode,
  supportsLuckMode,
} from '../src/lib/shipStatusUpHelper';

function makeShip(partial: Partial<{
  id: number;
  name: string;
  yomi: string;
  type: number;
  final: number;
  min_asw: number;
  asw: number;
  min_avoid: number;
  avoid: number;
  min_scout: number;
  scout: number;
  luck: number;
  max_luck: number;
  sort: number;
}>): ShipMaster {
  return new ShipMaster({
    id: partial.id ?? 1,
    album: partial.id ?? 1,
    name: partial.name ?? 'Destroyer',
    yomi: partial.yomi ?? 'クチク',
    type: partial.type ?? 2,
    type2: 12,
    s_count: 3,
    ver: 2,
    final: partial.final ?? 1,
    range: 1,
    hp: 30,
    hp2: 36,
    max_hp: 40,
    fire: 50,
    torpedo: 80,
    anti_air: 50,
    armor: 50,
    luck: partial.luck ?? 20,
    max_luck: partial.max_luck ?? 79,
    min_scout: partial.min_scout ?? 10,
    scout: partial.scout ?? 40,
    min_asw: partial.min_asw ?? 30,
    asw: partial.asw ?? 90,
    min_avoid: partial.min_avoid ?? 40,
    avoid: partial.avoid ?? 90,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: partial.sort ?? partial.id ?? 1,
    slots: [0, 0, 0],
    orig: partial.id ?? 1,
    fuel: 15,
    ammo: 20,
    blueprints: 0,
    reports: 0,
    catapults: 0,
    can_rem: 0,
    imp: [],
    s_imp: [],
  } as unknown as ConstructorParameters<typeof ShipMaster>[0]);
}

function makeStock(partial: Partial<ShipStock>): ShipStock {
  const s = new ShipStock();
  s.id = partial.id ?? 1;
  s.uniqueId = partial.uniqueId ?? 1;
  s.level = partial.level ?? 80;
  s.exp = partial.exp ?? 383000;
  s.improvement = partial.improvement ?? {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 0,
  };
  return s;
}

describe('shipStatusUpHelper', () => {
  it('detects supported calc modes correctly', () => {
    assert.equal(supportsLuckMode('asw'), false);
    assert.equal(supportsLuckMode('LoS'), false);
    assert.equal(supportsLuckMode('avoid'), false);
    assert.equal(supportsLuckMode('acc'), true);
    assert.equal(supportsLuckMode('avoidTerm'), true);
    assert.equal(supportsLuckMode('ci'), true);

    assert.equal(supportsAswModMode('asw'), true);
    assert.equal(supportsAswModMode('LoS'), false);
    assert.equal(supportsAswModMode('ci'), false);

    assert.equal(resolveCalcMode('asw', 'luck'), 'lv');
    assert.equal(resolveCalcMode('asw', 'aswMod'), 'aswMod');
    assert.equal(resolveCalcMode('avoidTerm', 'luck'), 'luck');
    assert.equal(resolveCalcMode('avoidTerm', 'aswMod'), 'lv');
  });

  it('guards calcRequiredExp against stale/underflowed exp values', () => {
    // Lv.80 border is 383000, Lv.81 border is 397000
    assert.equal(calcRequiredExp(80, 0, 81), 397000 - 383000);
    assert.equal(calcRequiredExp(80, 390000, 81), 7000);
    assert.equal(calcRequiredExp(80, 999999, 81), 0);
    assert.equal(calcRequiredExp(80, 383000, 80), 0);
    assert.equal(calcRequiredExp(80, 383000, 999), -1);
  });

  it('computes ASW lv mode, aswMod mode, and simulatedAddAsw with +9 cap', () => {
    const ship = makeShip({ id: 1, min_asw: 30, asw: 90 });
    const stock = makeStock({
      id: 1,
      uniqueId: 1,
      level: 80,
      exp: 383000,
      improvement: { fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 5 },
    });

    const lvRes = buildStatusUpResult({
      allShips: [ship],
      shipStock: [stock],
      targetKey: 'asw',
      manualTarget: 85,
      calcMode: 'lv',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    assert.equal(lvRes.rows.length, 1);
    const lvRow = lvRes.rows[0];
    assert.equal(lvRow.remainingAswMod, 4);
    assert.equal(lvRow.appliedAddAsw, 0);
    assert.equal(lvRow.step1.status, 'reachable');
    assert.ok(lvRow.step1.required > 80);
    assert.ok(lvRow.step1.exp > 0);

    // Simulated +9 should be clamped to remaining 4
    const simRes = buildStatusUpResult({
      allShips: [ship],
      shipStock: [stock],
      targetKey: 'asw',
      manualTarget: 85,
      calcMode: 'lv',
      simulatedAddAsw: 9,
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    assert.equal(simRes.rows[0].appliedAddAsw, 4);
    assert.equal(simRes.rows[0].actualTarget, lvRow.target);
    assert.equal(simRes.rows[0].target, lvRow.target + 4);
    assert.ok(simRes.rows[0].manualStep.status === 'achieved' || simRes.rows[0].manualStep.required <= lvRow.manualStep.required);

    // aswMod mode
    const modRes = buildStatusUpResult({
      allShips: [ship],
      shipStock: [stock],
      targetKey: 'asw',
      manualTarget: 85,
      calcMode: 'aswMod',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    const modRow = modRes.rows[0];
    assert.equal(modRow.diffBase, 5);
    assert.equal(modRow.step1.required, 6);
    assert.equal(modRow.step1.diff, 1);
    assert.equal(modRow.step1.exp, -1);

    // ASW 0 ship in aswMod mode is unreachable
    const bb = makeShip({ id: 2, type: 9, min_asw: 0, asw: 0 });
    const bbRes = buildStatusUpResult({
      allShips: [bb],
      shipStock: [makeStock({ id: 2, uniqueId: 2, level: 80 })],
      targetKey: 'asw',
      manualTarget: 10,
      calcMode: 'aswMod',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    assert.equal(bbRes.rows.length, 1); // included when targetRange min is 0
    assert.equal(bbRes.rows[0].step1.status, 'unreachable');
    assert.equal(bbRes.rows[0].manualStep.status, 'unreachable');
  });

  it('computes avoidTerm accurately in both lv and luck modes', () => {
    const ship = makeShip({ id: 1, min_avoid: 40, avoid: 90, luck: 20, max_luck: 89 });
    const stock = makeStock({ id: 1, uniqueId: 1, level: 70, exp: 265000 });

    const lvRes = buildStatusUpResult({
      allShips: [ship],
      shipStock: [stock],
      targetKey: 'avoidTerm',
      manualTarget: 70,
      calcMode: 'lv',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 100],
    });
    const row = lvRes.rows[0];
    const expectedCurrent = Ship.getAvoidValue(Ship.getStatusFromLevel(70, 90, 40), 20);
    assert.equal(row.target, expectedCurrent);
    if (row.step1.status === 'reachable') {
      const atReq = Ship.getAvoidValue(Ship.getStatusFromLevel(row.step1.required, 90, 40), 20);
      const beforeReq = Ship.getAvoidValue(Ship.getStatusFromLevel(row.step1.required - 1, 90, 40), 20);
      assert.ok(atReq >= row.target + 1);
      assert.ok(beforeReq < row.target + 1);
    }

    const luckRes = buildStatusUpResult({
      allShips: [ship],
      shipStock: [stock],
      targetKey: 'avoidTerm',
      manualTarget: row.target + 1,
      calcMode: 'luck',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 100],
    });
    const lRow = luckRes.rows[0];
    if (lRow.step1.status === 'reachable') {
      const atLuck = Ship.getAvoidValue(Ship.getStatusFromLevel(70, 90, 40), lRow.step1.required);
      const beforeLuck = Ship.getAvoidValue(Ship.getStatusFromLevel(70, 90, 40), lRow.step1.required - 1);
      assert.ok(atLuck >= lRow.target + 1);
      assert.ok(beforeLuck < lRow.target + 1);
    }
  });

  it('handles accuracy binary-search inverse edge cases (already exceeded by level)', () => {
    const ship = makeShip({ id: 1, luck: 50, max_luck: 99 });
    const stock = makeStock({ id: 1, uniqueId: 1, level: 99, exp: 1000000 });
    const curAcc = Ship.getAccuracyValue(99, 50);

    // Target already below 2*sqrt(99) (~19.9) should be achieved, never unreachable/negative
    const res = buildStatusUpResult({
      allShips: [ship],
      shipStock: [stock],
      targetKey: 'acc',
      manualTarget: 15,
      calcMode: 'luck',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 50],
    });
    assert.equal(res.rows[0].manualStep.status, 'achieved');
    assert.equal(res.rows[0].manualStep.diff, 0);

    // Exact boundary check for next accuracy milestone
    const reqLuck = findRequiredLuck('acc', ship, curAcc + 1, 99);
    assert.ok(reqLuck > 50);
    assert.ok(Ship.getAccuracyValue(99, reqLuck) >= curAcc + 1);
    assert.ok(Ship.getAccuracyValue(99, reqLuck - 1) < curAcc + 1);

    const reqLv = findRequiredLevel('acc', ship, curAcc + 1, 50, 0, Const.MAX_LEVEL);
    assert.ok(reqLv > 99);
    assert.ok(Ship.getAccuracyValue(reqLv, 50) >= curAcc + 1);
    assert.ok(Ship.getAccuracyValue(reqLv - 1, 50) < curAcc + 1);
  });

  it('finds the first avoidTerm level at or above the current level despite the drop at avoid 45', () => {
    const luck = 50;
    const ship = makeShip({ min_avoid: 40, avoid: 90, luck });
    const valueAt = (level: number) => Ship.getAvoidValue(
      Ship.getStatusFromLevel(level, ship.maxAvoid, ship.minAvoid),
      luck,
    );
    // 前提: 素回避 44 → 45 で回避項が下がる
    assert.ok(valueAt(10) < valueAt(9));

    for (let current = 1; current <= 60; current += 1) {
      for (let delta = 1; delta <= 3; delta += 1) {
        const target = valueAt(current) + delta;
        let expected = 0;
        for (let level = current; level <= Const.MAX_LEVEL; level += 1) {
          if (valueAt(level) >= target) {
            expected = level;
            break;
          }
        }
        assert.equal(
          findRequiredLevel('avoidTerm', ship, target, luck, 0, Const.MAX_LEVEL, current),
          expected,
        );
      }
    }
  });

  it('computes summary counts, statusFilter, and getStepSortValue properly', () => {
    const achievedShip = makeShip({ id: 1, min_asw: 40, asw: 100, sort: 1 });
    const reachableShip = makeShip({ id: 2, min_asw: 30, asw: 90, sort: 2 });
    const unreachableShip = makeShip({ id: 3, type: 9, min_asw: 0, asw: 0, sort: 3 });

    const stocks = [
      makeStock({ id: 1, uniqueId: 1, level: 99, exp: 1000000 }),
      makeStock({ id: 2, uniqueId: 2, level: 80, exp: 383000 }),
      makeStock({ id: 3, uniqueId: 3, level: 99, exp: 1000000 }),
    ];

    const baseParams = {
      allShips: [achievedShip, reachableShip, unreachableShip],
      shipStock: stocks,
      targetKey: 'asw' as const,
      manualTarget: 85,
      calcMode: 'lv' as const,
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL] as [number, number],
      luckRange: [1, 200] as [number, number],
      targetRange: [0, 150] as [number, number],
    };

    const allRes = buildStatusUpResult({ ...baseParams, statusFilter: 'all' });
    assert.equal(allRes.summary.total, 3);
    assert.equal(allRes.summary.achieved, 1);
    assert.equal(allRes.summary.reachable, 1);
    assert.equal(allRes.summary.unreachable, 1);

    const reachRes = buildStatusUpResult({ ...baseParams, statusFilter: 'reachable' });
    assert.deepEqual(reachRes.rows.map((r) => r.master.id), [2]);

    const achRes = buildStatusUpResult({ ...baseParams, statusFilter: 'achieved' });
    assert.deepEqual(achRes.rows.map((r) => r.master.id), [1]);

    const unreachRes = buildStatusUpResult({ ...baseParams, statusFilter: 'unreachable' });
    assert.deepEqual(unreachRes.rows.map((r) => r.master.id), [3]);

    // Sort helper returns undefined for non-reachable steps
    assert.equal(getStepSortValue(achRes.rows[0].manualStep, 'diff', true), undefined);
    assert.equal(getStepSortValue(unreachRes.rows[0].manualStep, 'exp', true), undefined);
    const rStep = reachRes.rows[0].manualStep;
    assert.equal(getStepSortValue(rStep, 'exp', true), rStep.exp);
    assert.equal(getStepSortValue(rStep, 'targetValue', true), rStep.required);
    assert.ok((getStepSortValue(rStep, 'diff', true) ?? 0) >= rStep.diff);
  });

  it('builds growth detail milestones and mod matrices for ASW and luck targets', () => {
    const aswShip = makeShip({ id: 1, min_asw: 30, asw: 90 });
    const aswStock = makeStock({
      id: 1,
      uniqueId: 1,
      level: 70,
      exp: 265000,
      improvement: { fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 2 },
    });
    const aswRes = buildStatusUpResult({
      allShips: [aswShip],
      shipStock: [aswStock],
      targetKey: 'asw',
      manualTarget: 92,
      calcMode: 'lv',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    const aswDetail = buildShipGrowthDetail({
      row: aswRes.rows[0],
      targetKey: 'asw',
      calcMode: 'lv',
      manualTarget: 92,
    });
    assert.equal(aswDetail.modMatrixKind, 'aswMod');
    // remaining mod = 9 - 2 = 7, so 0..7 => 8 rows
    assert.equal(aswDetail.modMatrix.length, 8);
    assert.ok(aswDetail.milestones.length >= 1);
    assert.ok(aswDetail.milestones.some((m) => m.isManualMatch && m.targetValue === 92));

    const ciShip = makeShip({ id: 2, luck: 20, max_luck: 89 });
    const ciStock = makeStock({ id: 2, uniqueId: 2, level: 99, exp: 1000000 });
    const ciRes = buildStatusUpResult({
      allShips: [ciShip],
      shipStock: [ciStock],
      targetKey: 'ci',
      manualTarget: 55,
      calcMode: 'lv',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 100],
    });
    const ciDetail = buildShipGrowthDetail({
      row: ciRes.rows[0],
      targetKey: 'ci',
      calcMode: 'lv',
      manualTarget: 55,
    });
    assert.equal(ciDetail.modMatrixKind, 'luck');
    assert.ok(ciDetail.modMatrix.length >= 2 && ciDetail.modMatrix.length <= 12);
    assert.equal(ciDetail.modMatrix[0].addAmount, 0);
  });

  it('supports multi-keyword search and multiple selectedTypeIndices', () => {
    const s1 = makeShip({ id: 1, name: '時雨', yomi: 'シグレ', type: 2, sort: 1 });
    const s2 = makeShip({ id: 2, name: '雪風', yomi: 'ユキカゼ', type: 2, sort: 2 });
    const s3 = makeShip({ id: 3, name: '長門', yomi: 'ナガト', type: 9, sort: 3 });

    const searchRes = buildStatusUpResult({
      allShips: [s1, s2, s3],
      shipStock: [
        makeStock({ id: 1, uniqueId: 1 }),
        makeStock({ id: 2, uniqueId: 2 }),
        makeStock({ id: 3, uniqueId: 3 }),
      ],
      targetKey: 'asw',
      manualTarget: 85,
      calcMode: 'lv',
      keyword: 'しぐれ ながと',
      selectedTypeIndices: [],
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    assert.deepEqual(searchRes.rows.map((r) => r.master.id), [1, 3]);

    const bbIdx = Const.SHIP_TYPES_ALT2.findIndex((t) => t.types.includes(9));
    const typeRes = buildStatusUpResult({
      allShips: [s1, s2, s3],
      shipStock: [
        makeStock({ id: 1, uniqueId: 1 }),
        makeStock({ id: 2, uniqueId: 2 }),
        makeStock({ id: 3, uniqueId: 3 }),
      ],
      targetKey: 'avoid',
      manualTarget: 80,
      calcMode: 'lv',
      keyword: '',
      selectedTypeIndices: [bbIdx],
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 180],
    });
    assert.deepEqual(typeRes.rows.map((r) => r.master.id), [3]);
  });

  it('excludes only Lv.99 ships and updates summary counts when excludeLevel99 is true', () => {
    const s1 = makeShip({ id: 1, sort: 1 });
    const s2 = makeShip({ id: 2, sort: 2 });
    const s3 = makeShip({ id: 3, sort: 3 });

    const stocks = [
      makeStock({ id: 1, uniqueId: 1, level: 98, exp: 851500 }),
      makeStock({ id: 2, uniqueId: 2, level: 99, exp: 1000000 }),
      makeStock({ id: 3, uniqueId: 3, level: 100, exp: 1000000 }),
    ];

    const res = buildStatusUpResult({
      allShips: [s1, s2, s3],
      shipStock: stocks,
      targetKey: 'asw',
      manualTarget: 85,
      calcMode: 'lv',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      excludeLevel99: true,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    assert.deepEqual(res.rows.map((r) => r.stock.level), [98, 100]);
    assert.equal(res.summary.total, 2);
  });

  it('ignores targetValue sortBasis outside lv mode and returns mode-aware min/max in growth detail', () => {
    assert.equal(
      getStepSortValue({ targetValue: 50, required: 48, diff: 12, exp: -1, status: 'reachable' }, 'targetValue', false),
      12,
    );
    assert.equal(
      getStepSortValue({ targetValue: 50, required: 48, diff: 12, exp: -1, status: 'reachable' }, 'targetValue', true),
      48,
    );

    const s1 = makeShip({ id: 1, min_asw: 40, asw: 80, luck: 15, max_luck: 65 });
    const stock = makeStock({
      id: 1,
      uniqueId: 1,
      level: 99,
      improvement: { fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 5, hp: 0, asw: 2 },
    });

    const lvRes = buildStatusUpResult({
      allShips: [s1],
      shipStock: [stock],
      targetKey: 'asw',
      manualTarget: 90,
      calcMode: 'lv',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    const lvDetail = buildShipGrowthDetail({
      row: lvRes.rows[0],
      targetKey: 'asw',
      calcMode: 'lv',
      manualTarget: 90,
    });
    assert.equal(lvDetail.valueAtMin, 42);
    assert.equal(lvDetail.modeMaxValue, lvDetail.valueAtMax);

    const aswModRes = buildStatusUpResult({
      allShips: [s1],
      shipStock: [stock],
      targetKey: 'asw',
      manualTarget: 85,
      calcMode: 'aswMod',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 150],
    });
    const aswModDetail = buildShipGrowthDetail({
      row: aswModRes.rows[0],
      targetKey: 'asw',
      calcMode: 'aswMod',
      manualTarget: 85,
    });
    assert.equal(aswModDetail.valueAtMin, 80);
    assert.equal(aswModDetail.modeMaxValue, 89);

    const luckRes = buildStatusUpResult({
      allShips: [s1],
      shipStock: [stock],
      targetKey: 'ci',
      manualTarget: 55,
      calcMode: 'luck',
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [0, 100],
    });
    const luckDetail = buildShipGrowthDetail({
      row: luckRes.rows[0],
      targetKey: 'ci',
      calcMode: 'luck',
      manualTarget: 55,
    });
    assert.ok(luckDetail.valueAtMin <= luckDetail.currentValue);
    assert.ok(luckDetail.modeMaxValue >= luckDetail.currentValue);
  });
});
