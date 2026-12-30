import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipStock from '../src/classes/fleet/shipStock';
import {
  buildCommittedShipStock,
  canImproveAsw,
  computeShipEditPreview,
  getMaxHpImprovement,
  normalizeDraftOnVersionChange,
  normalizeSlotsForSave,
  resolveInitialEditVersionIndex,
} from '../src/lib/shipStockEditHelper';

function makeShip(partial: Partial<{
  id: number;
  name: string;
  ver: number;
  orig: number;
  hp: number;
  hp2: number;
  max_hp: number;
  luck: number;
  max_luck: number;
  min_asw: number;
  asw: number;
  min_avoid: number;
  avoid: number;
  min_scout: number;
  scout: number;
  slots: number[];
}>): ShipMaster {
  const slots = partial.slots ?? [18, 12, 6];
  return new ShipMaster({
    id: partial.id ?? 1,
    album: partial.id ?? 1,
    name: partial.name ?? 'TestShip',
    yomi: 'テスト',
    type: 2,
    type2: 12,
    s_count: slots.length,
    ver: partial.ver ?? 0,
    final: 1,
    range: 1,
    hp: partial.hp ?? 32,
    hp2: partial.hp2 ?? 37,
    max_hp: partial.max_hp ?? 39,
    fire: 50,
    torpedo: 80,
    anti_air: 50,
    armor: 50,
    luck: partial.luck ?? 12,
    max_luck: partial.max_luck ?? 59,
    min_scout: partial.min_scout ?? 10,
    scout: partial.scout ?? 40,
    min_asw: partial.min_asw ?? 20,
    asw: partial.asw ?? 70,
    min_avoid: partial.min_avoid ?? 40,
    avoid: partial.avoid ?? 90,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: 1,
    slots,
    orig: partial.orig ?? 1,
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
  s.uniqueId = partial.uniqueId ?? 10;
  s.level = partial.level ?? 90;
  s.exp = partial.exp ?? 550123;
  s.area = partial.area ?? 0;
  s.releaseExpand = partial.releaseExpand ?? false;
  s.improvement = partial.improvement ?? {
    fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 0, asw: 0,
  };
  s.slots = partial.slots ?? [];
  s.spEffectItems = partial.spEffectItems ?? [];
  return s;
}

describe('shipStockEditHelper', () => {
  it('computes max HP improvement dynamically for normal and married levels', () => {
    const normal = makeShip({ hp: 32, hp2: 37, max_hp: 38 });
    assert.equal(getMaxHpImprovement(normal, 99), 2);
    assert.equal(getMaxHpImprovement(normal, 100), 1);

    const capped = makeShip({ hp: 90, hp2: 96, max_hp: 96 });
    assert.equal(getMaxHpImprovement(capped, 99), 2);
    assert.equal(getMaxHpImprovement(capped, 120), 0);

    const noAsw = makeShip({ min_asw: 0, asw: 0 });
    assert.equal(canImproveAsw(noAsw), false);
    assert.equal(canImproveAsw(normal), true);
  });

  it('preserves luck improvement, clamps HP/ASW, and resets slots on remodel version change', () => {
    const base = makeShip({ id: 1, ver: 0, luck: 10, max_luck: 49, hp: 30, hp2: 35, max_hp: 37, slots: [12, 12, 0] });
    const k2 = makeShip({ id: 2, ver: 2, luck: 20, max_luck: 79, hp: 36, hp2: 40, max_hp: 40, min_asw: 0, asw: 0, slots: [18, 12, 6, 3] });

    const next = normalizeDraftOnVersionChange({
      prevMaster: base,
      nextMaster: k2,
      level: 105,
      editLuck: 25, // +15 luck improvement over base(10)
      impHp: 2,
      impAsw: 5,
      slots: [14, 12, 0],
    });

    assert.equal(next.editLuck, 35); // k2 base(20) + 15
    assert.equal(next.impHp, 0); // clamped for k2 married (40 - 40)
    assert.equal(next.impAsw, 0); // k2 cannot improve ASW
    assert.deepEqual(next.slots, [18, 12, 6, 3]);

    // Keeping same master ID preserves custom slots
    const same = normalizeDraftOnVersionChange({
      prevMaster: base,
      nextMaster: base,
      level: 90,
      editLuck: 25,
      impHp: 2,
      impAsw: 5,
      slots: [14, 12, 0],
    });
    assert.deepEqual(same.slots, [14, 12, 0]);
  });

  it('restores raw improvement inputs after passing through a lower-cap remodel version', () => {
    const base = makeShip({
      id: 1, ver: 0, orig: 1, luck: 10, max_luck: 59, hp: 30, hp2: 35, max_hp: 37, min_asw: 20, asw: 70, slots: [12, 12, 0],
    });
    const lowCap = makeShip({
      id: 2, ver: 1, orig: 1, luck: 20, max_luck: 30, hp: 36, hp2: 40, max_hp: 40, min_asw: 0, asw: 0, slots: [18, 12, 6],
    });

    const step1 = normalizeDraftOnVersionChange({
      prevMaster: base,
      nextMaster: lowCap,
      level: 105,
      editLuck: 35, // +25 luck improvement
      impHp: 2,
      impAsw: 6,
      rawImpLuck: 25,
      rawImpHp: 2,
      rawImpAsw: 6,
      slots: [12, 12, 0],
    });
    assert.equal(step1.editLuck, 30); // clamped to lowCap.maxLuck
    assert.equal(step1.impHp, 0); // clamped to 40 - 40
    assert.equal(step1.impAsw, 0); // cannot improve ASW

    const step2 = normalizeDraftOnVersionChange({
      prevMaster: lowCap,
      nextMaster: base,
      level: 105,
      editLuck: step1.editLuck,
      impHp: step1.impHp,
      impAsw: step1.impAsw,
      rawImpLuck: 25,
      rawImpHp: 2,
      rawImpAsw: 6,
      slots: step1.slots,
    });
    assert.equal(step2.editLuck, 35); // restored base(10) + 25
    assert.equal(step2.impHp, 2); // restored 2 (cap 37 - 35)
    assert.equal(step2.impAsw, 6); // restored 6
  });

  it('preserves original EXP when level is unchanged and saves empty slots when matching master', () => {
    const master = makeShip({ id: 1, hp: 32, hp2: 37, max_hp: 38, luck: 12, max_luck: 59, slots: [18, 12, 6] });
    const original = makeStock({ id: 1, level: 105, exp: 1234567 });
    const draft = makeStock({
      id: 1,
      level: 105,
      exp: 0,
      improvement: { fire: 0, torpedo: 0, antiAir: 0, armor: 0, luck: 0, hp: 2, asw: 3 },
    });

    const unchangedLv = buildCommittedShipStock({
      draft,
      originalStock: original,
      master,
      editLuck: 20,
      spEffectItemId: 1,
      slots: [18, 12, 6],
      isNew: false,
    });
    assert.equal(unchangedLv.exp, 1234567);
    assert.equal(unchangedLv.improvement.hp, 1); // clamped to 38 - 37 = 1
    assert.equal(unchangedLv.improvement.luck, 8);
    assert.deepEqual(unchangedLv.slots, []);
    assert.equal(unchangedLv.spEffectItems[0].kind, 1);
    assert.equal(unchangedLv.isManualInput, true);

    // Changing level recalculates EXP from LEVEL_BORDERS
    draft.level = 110;
    const changedLv = buildCommittedShipStock({
      draft,
      originalStock: original,
      master,
      editLuck: 20,
      spEffectItemId: 0,
      slots: [20, 12, 6],
      isNew: false,
    });
    const border110 = Const.LEVEL_BORDERS.find((v) => v.lv === 110);
    assert.equal(changedLv.exp, border110?.req ?? 0);
    assert.deepEqual(changedLv.slots, [20, 12, 6]);
    assert.deepEqual(normalizeSlotsForSave([18, 12, 6], master), []);

    // New registration always computes EXP from LEVEL_BORDERS
    const border105 = Const.LEVEL_BORDERS.find((v) => v.lv === 105);
    draft.level = 105;
    const created = buildCommittedShipStock({
      draft,
      originalStock: original,
      master,
      editLuck: 20,
      spEffectItemId: 2,
      slots: [18, 12, 6],
      isNew: true,
    });
    assert.equal(created.exp, border105?.req ?? 0);
    assert.equal(created.spEffectItems[0].kind, 2);
  });

  it('computes live preview values including 4n classification and slot expansion', () => {
    const master = makeShip({ id: 1, hp: 32, hp2: 37, max_hp: 39, luck: 12, max_luck: 59, slots: [18, 12, 6] });
    const preview = computeShipEditPreview({
      master,
      level: 99,
      luck: 22,
      impHp: 2,
      impAsw: 4,
      spEffectItemId: 2,
      slots: [20, 12, 6],
    });
    assert.equal(preview.hp, 34);
    assert.equal(preview.hpMod4.label, '4n-2');
    assert.equal(preview.impLuck, 10);
    assert.equal(preview.asw, 74);
    assert.equal(preview.expandedSlotTotal, 2);
    assert.deepEqual(preview.expandedSlotDiffs, [2, 0, 0]);
    assert.equal(preview.spFireBonus, 2);
    assert.equal(preview.spAvoidBonus, 2);
  });

  it('selects bookmarked remodel version when opening an unowned ship dialog', () => {
    const base = makeShip({ id: 10, orig: 10, ver: 0 });
    const kai = makeShip({ id: 11, orig: 10, ver: 1 });
    const kai2 = makeShip({ id: 12, orig: 10, ver: 2 });
    const versions = [base, kai, kai2];

    // Unowned with single remodeled bookmark
    assert.equal(resolveInitialEditVersionIndex(versions, 10, true, [11]), 1);
    // Unowned with multiple remodeled bookmarks picks the highest version
    assert.equal(resolveInitialEditVersionIndex(versions, 10, true, [11, 12]), 2);
    // Unowned with base form bookmarked keeps base form
    assert.equal(resolveInitialEditVersionIndex(versions, 10, true, [10, 12]), 0);
    // Unowned without matching bookmark falls back to row ship
    assert.equal(resolveInitialEditVersionIndex(versions, 10, true, [99]), 0);
    // Owned ship always keeps row ship even if another version is bookmarked
    assert.equal(resolveInitialEditVersionIndex(versions, 10, false, [12]), 0);
    // Empty versions array returns 0
    assert.equal(resolveInitialEditVersionIndex([], 10, true, [12]), 0);
  });
});
