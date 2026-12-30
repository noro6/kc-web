import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import type { ViewShip } from '../src/composables/shipPickerFilter';
import {
  buildAreaShipGroups,
  findStockIndexForAreaAssign,
  findStockIndexForAreaRemove,
} from '../src/lib/shipAreaManagerHelper';

function makeShip(partial: Partial<{ id: number; name: string; yomi: string; type: number; sort: number }>): ShipMaster {
  return new ShipMaster({
    id: partial.id ?? 1,
    album: partial.id ?? 1,
    name: partial.name ?? 'Ship',
    yomi: partial.yomi ?? 'シップ',
    type: partial.type ?? 2,
    type2: 12,
    s_count: 3,
    ver: 1,
    final: 1,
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
  s.area = partial.area ?? 0;
  s.releaseExpand = partial.releaseExpand ?? false;
  s.improvement = partial.improvement ?? {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 0,
  };
  s.slots = partial.slots ?? [];
  return s;
}

describe('shipAreaManagerHelper', () => {
  it('groups ships by area and ship type sorted by level desc, supporting keyword filter', () => {
    const s1 = makeShip({ id: 1, name: '吹雪', yomi: 'フブキ', type: 2, sort: 1 });
    const s2 = makeShip({ id: 2, name: '白雪', yomi: 'シラユキ', type: 2, sort: 2 });
    const stocks = [
      makeStock({ id: 1, uniqueId: 10, level: 70, area: 1 }),
      makeStock({ id: 2, uniqueId: 11, level: 95, area: 1 }),
      makeStock({ id: 1, uniqueId: 12, level: 50, area: 0 }),
    ];

    const groups = buildAreaShipGroups([s1, s2], stocks, 3);
    assert.equal(groups.length, 3);
    assert.equal(groups[0].headers.length, 1);
    assert.deepEqual(groups[0].headers[0].ships.map((s) => s.unique), [11, 10]);
    assert.equal(groups[1].headers.length, 0);

    const filtered = buildAreaShipGroups([s1, s2], stocks, 3, 'ふぶき');
    assert.equal(filtered[0].headers[0].ships.length, 1);
    assert.equal(filtered[0].headers[0].ships[0].unique, 10);
  });

  it('prefers uniqueId when finding stock index for assign and remove', () => {
    const master = makeShip({ id: 1 });
    const stocks = [
      makeStock({ id: 1, uniqueId: 101, level: 90, area: 1 }),
      makeStock({ id: 1, uniqueId: 102, level: 90, area: 2 }),
    ];

    const viewShip = {
      uniqueId: 102,
      ship: master,
      level: 90,
      hp: 30,
      asw: 0,
      luck: 12,
      area: 2,
      expanded: false,
      slots: [0, 0, 0],
    } as unknown as ViewShip;

    assert.equal(findStockIndexForAreaAssign(stocks, viewShip), 1);

    const removeIdx = findStockIndexForAreaRemove(stocks, 1, {
      data: master,
      hp: 30,
      level: 90,
      luck: 12,
      impHP: 0,
      impASW: 0,
      impLuck: 0,
      expand: false,
      unique: 101,
    });
    assert.equal(removeIdx, 0);
  });
});
