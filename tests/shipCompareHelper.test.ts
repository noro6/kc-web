import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import ShipStockDiff from '../src/classes/fleet/shipStockDiff';
import {
  buildShipCompareDiffRows,
  buildShipCompareSummary,
  buildShipImportDiffRows,
  formatSignedDiff,
} from '../src/lib/shipCompareHelper';

function makeShip(partial: Partial<{
  id: number;
  name: string;
  type: number;
  sort: number;
  luck: number;
  hp: number;
  hp2: number;
  slots: number[];
}>): ShipMaster {
  return new ShipMaster({
    id: partial.id ?? 1,
    album: partial.id ?? 1,
    name: partial.name ?? 'Ship',
    yomi: 'シップ',
    type: partial.type ?? 2,
    type2: 12,
    s_count: (partial.slots ?? [2, 2, 2]).length,
    ver: 1,
    final: 1,
    range: 1,
    hp: partial.hp ?? 30,
    hp2: partial.hp2 ?? 36,
    max_hp: 40,
    fire: 50,
    torpedo: 80,
    anti_air: 50,
    armor: 50,
    luck: partial.luck ?? 12,
    max_luck: 59,
    min_scout: 10,
    scout: 40,
    min_asw: 20,
    asw: 70,
    min_avoid: 40,
    avoid: 90,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: partial.sort ?? partial.id ?? 1,
    slots: partial.slots ?? [2, 2, 2],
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
  s.level = partial.level ?? 50;
  s.exp = partial.exp ?? 100000;
  s.releaseExpand = partial.releaseExpand ?? false;
  s.improvement = partial.improvement ?? {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 0,
  };
  s.slots = partial.slots ?? [];
  return s;
}

describe('shipCompareHelper', () => {
  it('compares summary EXP and side-by-side rows', () => {
    const dd = makeShip({ id: 1, type: 2 });
    const own = [makeStock({ id: 1, uniqueId: 1, level: 99, exp: 1000000 })];
    const temp = [makeStock({ id: 1, uniqueId: 2, level: 80, exp: 400000 })];

    const summary = buildShipCompareSummary([dd], own, temp);
    const total = summary.find((r) => r.isTotal);
    assert.ok(total);
    assert.equal(total.sub, 600000);
    assert.equal(total.isWin, true);
    assert.equal(total.isLose, false);

    const diffRows = buildShipCompareDiffRows([dd], own, temp, [2]);
    assert.equal(diffRows.length, 1);
    assert.equal(diffRows[0].isMore, true);
    assert.equal(diffRows[0].isLess, false);
    assert.equal(diffRows[0].hasAnyDiff, true);

    const sameTemp = [makeStock({ id: 1, uniqueId: 3, level: 99, exp: 1000000 })];
    const sameRows = buildShipCompareDiffRows([dd], own, sameTemp, [2]);
    assert.equal(sameRows[0].hasAnyDiff, false);
  });

  it('builds import diff logs including slot expansion and falls back to EXP mode when empty', () => {
    const ship = makeShip({ id: 1, name: 'TestShip', luck: 10, slots: [18, 12, 6] });
    const oldStock = makeStock({ id: 1, uniqueId: 10, level: 99, exp: 1000000, slots: [18, 12, 6] });
    const curStock = makeStock({
      id: 1,
      uniqueId: 10,
      level: 100,
      exp: 1000001,
      releaseExpand: true,
      slots: [20, 12, 6],
    });
    const diff = new ShipStockDiff();
    diff.diffs.push(oldStock);

    const res = buildShipImportDiffRows({
      allShips: [ship],
      currentStock: [curStock],
      diff,
      showNewcomers: true,
      showDiffs: true,
      showExpulsions: true,
      showExpMode: false,
      translateShipName: (s) => s.name,
      labels: { luckImp: '運改修', hpImp: '耐久改修', aswImp: '対潜改修' },
    });

    assert.equal(res.effectiveExpMode, false);
    assert.equal(res.rows.length, 1);
    assert.deepEqual(res.counts, { newcomers: 0, diffs: 1, expulsions: 0 });
    const titles = res.rows[0].logs.map((l) => l.title);
    assert.ok(titles.includes('Lv'));
    assert.ok(titles.includes('ケッコン'));
    assert.ok(titles.includes('補強増設'));
    assert.ok(titles.includes('搭載数拡張'));
    assert.equal(formatSignedDiff(5), '+ 5');
    assert.equal(formatSignedDiff(-5), '-5');

    // EXP-only diff triggers automatic EXP mode fallback
    const oldExpOnly = makeStock({ id: 1, uniqueId: 11, level: 50, exp: 122500 });
    const curExpOnly = makeStock({ id: 1, uniqueId: 11, level: 50, exp: 125000 });
    const oldExpOnly2 = makeStock({ id: 1, uniqueId: 12, level: 50, exp: 122500 });
    const curExpOnly2 = makeStock({ id: 1, uniqueId: 12, level: 50, exp: 132500 });
    const diffExpOnly = new ShipStockDiff();
    diffExpOnly.diffs.push(oldExpOnly, oldExpOnly2);

    const fallback = buildShipImportDiffRows({
      allShips: [ship],
      currentStock: [curExpOnly, curExpOnly2],
      diff: diffExpOnly,
      showNewcomers: true,
      showDiffs: true,
      showExpulsions: true,
      showExpMode: false,
      translateShipName: (s) => s.name,
      labels: { luckImp: '運改修', hpImp: '耐久改修', aswImp: '対潜改修' },
    });

    assert.equal(fallback.effectiveExpMode, true);
    assert.equal(fallback.noDiff, true);
    assert.equal(fallback.totalDiffExp, 12500);
    // Higher EXP gain comes first (descending)
    assert.equal(fallback.rows[0].logs[0].diff, 10000);
    assert.equal(fallback.rows[1].logs[0].diff, 2500);

    // Turning off empty category chips keeps automatic EXP fallback active
    const fallbackFiltered = buildShipImportDiffRows({
      allShips: [ship],
      currentStock: [curExpOnly, curExpOnly2],
      diff: diffExpOnly,
      showNewcomers: false,
      showDiffs: true,
      showExpulsions: false,
      showExpMode: false,
      translateShipName: (s) => s.name,
      labels: { luckImp: '運改修', hpImp: '耐久改修', aswImp: '対潜改修' },
    });
    assert.equal(fallbackFiltered.effectiveExpMode, true);
    assert.equal(fallbackFiltered.noDiff, true);
    assert.equal(fallbackFiltered.rows.length, 2);
    assert.equal(fallbackFiltered.counts.diffs, 2);
    assert.equal(Const.MAX_LEVEL > 0, true);
  });
});
