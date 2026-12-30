import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import {
  buildStatusUpRows,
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
    min_scout: 10,
    scout: 40,
    min_asw: partial.min_asw ?? 30,
    asw: partial.asw ?? 90,
    min_avoid: 40,
    avoid: 90,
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
  s.exp = partial.exp ?? 364000;
  s.improvement = partial.improvement ?? {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 0,
  };
  return s;
}

describe('shipStatusUpHelper', () => {
  it('detects luck mode support correctly', () => {
    assert.equal(supportsLuckMode('asw'), false);
    assert.equal(supportsLuckMode('LoS'), false);
    assert.equal(supportsLuckMode('avoid'), false);
    assert.equal(supportsLuckMode('acc'), true);
    assert.equal(supportsLuckMode('ci'), true);
  });

  it('computes ASW level-up milestones and supports EXP mode', () => {
    const ship = makeShip({ id: 1, name: 'TestDD', yomi: 'テスト', type: 2, min_asw: 30, asw: 90 });
    const stock = makeStock({ id: 1, uniqueId: 1, level: 80, exp: 364000 });

    const lvRows = buildStatusUpRows({
      allShips: [ship],
      shipStock: [stock],
      targetKey: 'asw',
      manualTarget: 85,
      typeIndex: 5,
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      luckMode: false,
      showEXP: false,
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [1, 150],
    });

    assert.equal(lvRows.length, 1);
    assert.ok(lvRows[0].target1 > lvRows[0].stock.level);
    assert.ok(lvRows[0].nextExp > 0);

    const expRows = buildStatusUpRows({
      allShips: [ship],
      shipStock: [stock],
      targetKey: 'asw',
      manualTarget: 85,
      typeIndex: 5,
      keyword: '',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      luckMode: false,
      showEXP: true,
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [1, 150],
    });
    assert.equal(expRows.length, 1);
    assert.equal(expRows[0].target1, lvRows[0].nextExp);
  });

  it('supports multi-keyword search and luck mode for CI', () => {
    const s1 = makeShip({ id: 1, name: '時雨', yomi: 'シグレ', luck: 50, max_luck: 99, sort: 1 });
    const s2 = makeShip({ id: 2, name: '雪風', yomi: 'ユキカゼ', luck: 60, max_luck: 99, sort: 2 });
    const s3 = makeShip({ id: 3, name: '吹雪', yomi: 'フブキ', luck: 12, max_luck: 60, sort: 3 });

    const rows = buildStatusUpRows({
      allShips: [s1, s2, s3],
      shipStock: [
        makeStock({ id: 1, uniqueId: 1, level: 99 }),
        makeStock({ id: 2, uniqueId: 2, level: 99 }),
        makeStock({ id: 3, uniqueId: 3, level: 99 }),
      ],
      targetKey: 'ci',
      manualTarget: 40,
      typeIndex: 5,
      keyword: 'しぐれ ゆきかぜ',
      isFinalOnly: true,
      enabledOnly: false,
      onlyBookmarked: false,
      bookmarkedShipIds: [],
      luckMode: true,
      showEXP: false,
      levelRange: [1, Const.MAX_LEVEL],
      luckRange: [1, 200],
      targetRange: [1, 100],
    });

    assert.equal(rows.length, 2);
    assert.equal(rows[0].master.id, 1);
    assert.equal(rows[1].master.id, 2);
    assert.equal(rows[0].diffBase, 50);
    assert.ok(rows[0].target1 > 50);
  });
});
