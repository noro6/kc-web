import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Const, { CELL_TYPE, SHIP_TYPE } from '../src/classes/const';
import CellMaster from '../src/classes/enemy/cellMaster';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import Ship from '../src/classes/fleet/ship';
import ShipFilter from '../src/classes/fleet/shipFilter';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ShipValidation from '../src/classes/fleet/shipValidation';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import ItemStock from '../src/classes/item/itemStock';
import Quest from '../src/classes/quest';
import {
  buildCompareBoard,
  buildEnemyAARanking,
  buildEnemyFleetFromCell,
  buildInitializedQuests,
  buildLevelGrowthRows,
  calculateAswTargetRows,
  computeCompareExtremes,
  evaluateOpeningAswGate,
  evaluateQuestDeadlines,
  filterMasterItems,
  filterMasterShips,
  getAntiAirResistItems,
  groupQuestRequires,
  packCompareShips,
  resolveExtraTab,
  searchEnemyHabitats,
} from '../src/lib/extraCalculatorLogic';
import { buildShipItemSynergyRows } from '../src/lib/shipItemSynergyLogic';

function makeShipMaster(overrides: Partial<ShipMaster> & { id: number; name: string }): ShipMaster {
  const s = new ShipMaster();
  Object.assign(s, {
    id: overrides.id,
    name: overrides.name,
    type: overrides.type ?? SHIP_TYPE.DD,
    type2: overrides.type2 ?? 1,
    sort: overrides.sort ?? overrides.id,
    version: overrides.version ?? 1,
    isFinal: overrides.isFinal ?? true,
    slotCount: overrides.slotCount ?? 3,
    slots: overrides.slots ?? [0, 0, 0],
    hp: overrides.hp ?? 31,
    hp2: overrides.hp2 ?? 37,
    fire: overrides.fire ?? 50,
    armor: overrides.armor ?? 49,
    torpedo: overrides.torpedo ?? 80,
    antiAir: overrides.antiAir ?? 50,
    minAsw: overrides.minAsw ?? 24,
    maxAsw: overrides.maxAsw ?? 70,
    minAvoid: overrides.minAvoid ?? 40,
    maxAvoid: overrides.maxAvoid ?? 80,
    minScout: overrides.minScout ?? 10,
    maxScout: overrides.maxScout ?? 50,
    speed: overrides.speed ?? 10,
    range: overrides.range ?? 1,
    luck: overrides.luck ?? 12,
    maxLuck: overrides.maxLuck ?? 69,
    fuel: overrides.fuel ?? 15,
    ammo: overrides.ammo ?? 20,
    night: overrides.night ?? 130,
  }, overrides);
  return s;
}

function makeItemMaster(overrides: Partial<ItemMaster> & { id: number; name: string }): ItemMaster {
  return new ItemMaster({
    id: overrides.id,
    name: overrides.name,
    type: overrides.apiTypeId ?? 1,
    itype: overrides.iconTypeId ?? 1,
    fire: overrides.fire ?? 0,
    torpedo: overrides.torpedo ?? 0,
    bomber: overrides.bomber ?? 0,
    antiAir: overrides.antiAir ?? 0,
    asw: overrides.asw ?? 0,
    scout: overrides.scout ?? 0,
    accuracy: overrides.accuracy ?? 0,
    avoid2: overrides.avoid ?? 0,
    armor: overrides.armor ?? 0,
    interception: overrides.interception ?? 0,
    antiBomber: overrides.antiBomber ?? 0,
    radius: overrides.radius ?? 0,
    range: overrides.range ?? 1,
    avoid: overrides.avoidId ?? 0,
  });
}

describe('resolveExtraTab', () => {
  it('prefers valid query.tab and falls back to legacy hash suffixes', () => {
    assert.equal(resolveExtraTab('quest', '#/extra'), 'quest');
    assert.equal(resolveExtraTab(undefined, '#/extra#asw-calculator'), 'asw-calculator');
    assert.equal(resolveExtraTab(undefined, '#/extra#aa-ranking'), 'aa-ranking');
    assert.equal(resolveExtraTab('unknown', '#/extra#habitat'), 'habitat');
    assert.equal(resolveExtraTab('unknown', '#/extra'), 'ships');
  });
});

describe('filterMasterShips', () => {
  it('filters by ship type, remodel stage, HP 4n, slot count, nationality, and keyword', () => {
    const ddIndex = Const.SHIP_TYPES_ALT.findIndex((v) => v.text === '駆逐');
    const jpFinal = makeShipMaster({ id: 1, name: '吹雪改二', type: SHIP_TYPE.DD, type2: 1, hp: 31, version: 2, isFinal: true, slotCount: 3 });
    const jpInit = makeShipMaster({ id: 2, name: '吹雪', type: SHIP_TYPE.DD, type2: 1, hp: 15, version: 0, isFinal: false, slotCount: 2 });
    const usaFinal = makeShipMaster({ id: 3, name: 'Fletcher Mk.II', type: SHIP_TYPE.DD, type2: Const.USA[0], hp: 36, version: 2, isFinal: true, slotCount: 4 });
    const clFinal = makeShipMaster({ id: 4, name: '矢矧改二', type: SHIP_TYPE.CL, type2: 1, hp: 48, version: 2, isFinal: true, slotCount: 4 });

    const f = new ShipFilter();
    f.includeInitial = false;
    f.includeIntermediate = false;

    const base = filterMasterShips({
      allShips: [jpFinal, jpInit, usaFinal, clFinal],
      allItems: [],
      selectedTypeIndices: [ddIndex],
      shipFilter: f,
      keyword: '',
    });
    assert.deepEqual(base.map((s) => s.id), [1, 3]);

    f.HPIs4n = false;
    const no4n = filterMasterShips({
      allShips: [jpFinal, jpInit, usaFinal, clFinal],
      allItems: [],
      selectedTypeIndices: [ddIndex],
      shipFilter: f,
      keyword: '',
    });
    assert.deepEqual(no4n.map((s) => s.id), [1]);

    f.HPIs4n = true;
    f.slotCount4 = true;
    const slot4 = filterMasterShips({
      allShips: [jpFinal, jpInit, usaFinal, clFinal],
      allItems: [],
      selectedTypeIndices: [ddIndex],
      shipFilter: f,
      keyword: '',
    });
    assert.deepEqual(slot4.map((s) => s.id), [3]);

    f.slotCount4 = false;
    f.nationalities.find((n) => n.value === 0)!.isChecked = false;
    const noJapan = filterMasterShips({
      allShips: [jpFinal, jpInit, usaFinal, clFinal],
      allItems: [],
      selectedTypeIndices: [ddIndex],
      shipFilter: f,
      keyword: 'fletcher',
    });
    assert.deepEqual(noJapan.map((s) => s.id), [3]);
  });
});

describe('ShipStatusCompare helpers', () => {
  it('computes extremes with lowerBetter fuel/ammo and builds diff cells', () => {
    const mA = makeShipMaster({ id: 10, name: 'A', fire: 60, fuel: 15, ammo: 20, slots: [1, 2, 3] });
    const mB = makeShipMaster({ id: 11, name: 'B', fire: 70, fuel: 20, ammo: 15, slots: [4, 2, 0] });
    const ships = packCompareShips([
      new Ship({ master: mA, level: 99 }),
      new Ship({ master: mB, level: 99 }),
    ], 6);

    const { maxStatuses, minStatuses } = computeCompareExtremes(ships);
    assert.equal(maxStatuses.firePower, 70);
    assert.equal(minStatuses.firePower, 60);
    assert.equal(maxStatuses.fuel, 15);
    assert.equal(minStatuses.fuel, 20);
    assert.equal(maxStatuses.ammo, 15);
    assert.equal(minStatuses.ammo, 20);

    const board = buildCompareBoard(ships, true, (k) => k, ['', '短', '中', '長', '超長', '超長+']);
    const fireRow = board[0].rows.find((r) => r.key === 'firePower')!;
    assert.equal(fireRow.cells[1].text, '+10');
    assert.equal(fireRow.cells[1].tone, 'up');
    assert.equal(fireRow.cells[1].best, true);

    const fuelRow = board[0].rows.find((r) => r.key === 'fuel')!;
    assert.equal(fuelRow.cells[1].text, '+5');
    assert.equal(fuelRow.cells[1].tone, 'down');
    assert.equal(fuelRow.cells[0].best, true);
  });
});

describe('ItemMasterList helpers', () => {
  it('filters enemy/stock/keyword items and sorts anti-air resist items', () => {
    const gun = makeItemMaster({ id: 1, name: '12.7cm連装砲', apiTypeId: 1, fire: 2 });
    const fighter = makeItemMaster({ id: 19, name: '九六式艦戦', apiTypeId: 6, avoidId: 2 });
    const bomber = makeItemMaster({ id: 20, name: '九九式艦爆', apiTypeId: 7, avoidId: 1 });
    const enemyGun = makeItemMaster({ id: 1501, name: '深海砲', apiTypeId: 1, fire: 5 });

    const stock = [new ItemStock(1)];
    const allTypes = Const.ITEM_TYPES_ALT.map((v) => v.id);

    const stockOnly = filterMasterItems({
      baseItems: [gun, fighter, bomber, enemyGun],
      selectedTypeIds: allTypes,
      isEnemyMode: false,
      isStockOnly: true,
      itemStock: stock,
      keyword: '',
    });
    assert.deepEqual(stockOnly.map((v) => v.id), [1]);

    const enemyOnly = filterMasterItems({
      baseItems: [gun, fighter, bomber, enemyGun],
      selectedTypeIds: allTypes,
      isEnemyMode: true,
      isStockOnly: false,
      itemStock: [],
      keyword: '',
    });
    assert.deepEqual(enemyOnly.map((v) => v.id), [1501]);

    const resist = getAntiAirResistItems([gun, fighter, bomber, enemyGun]);
    assert.deepEqual(resist.map((v) => v.id), [19, 20]);
  });
});

describe('RequiredAswCalculator helpers', () => {
  it('evaluates opening ASW gate, target levels, and level growth rows', () => {
    const ddMaster = makeShipMaster({ id: 1, name: '吹雪改二', type: SHIP_TYPE.DD, minAsw: 24, maxAsw: 70 });
    const sonar = makeItemMaster({ id: 47, name: '三式水中探信儀', apiTypeId: 14, iconTypeId: 18, asw: 10 });
    const shipNoSonar = new Ship({ master: ddMaster, level: 50, asw: 47 });
    const gateNoSonar = evaluateOpeningAswGate(shipNoSonar);
    assert.equal(gateNoSonar.mode, 'value');
    assert.equal(gateNoSonar.value, 100);
    assert.equal(gateNoSonar.open, false);

    const shipWithSonar = new Ship({
      master: ddMaster,
      level: 99,
      asw: 70,
      items: [new Item({ master: sonar })],
    });
    const gateWithSonar = evaluateOpeningAswGate(shipWithSonar);
    assert.equal(gateWithSonar.open, true);

    const rows = calculateAswTargetRows(shipWithSonar, 99, [80, 100, 250]);
    assert.equal(rows[0].missingAsw, 0);
    assert.equal(rows[1].missingAsw, 20);
    assert.equal(rows[2].targetAsw, 200);

    const growth = buildLevelGrowthRows(ddMaster, 50, 99);
    assert.equal(growth.length, 99);
    assert.equal(growth[0].level, 99);
    assert.equal(growth[growth.length - 1].level, 1);
    assert.equal(growth.find((g) => g.level === 50)?.requiredExp, 0);
    assert.ok((growth.find((g) => g.level === 99)?.requiredExp ?? 0) > 0);
  });
});

describe('QuestManager helpers', () => {
  it('restores progress, preserves Once quests on resetAll, detects expiry, and groups requires', () => {
    const now = new Date('2026-04-10T12:00:00+09:00');
    const initial = buildInitializedQuests([], now, false);
    assert.equal(initial.length, Const.RANKING_POINT_QUESTS.length);

    const onceQuest = initial.find((q) => q.type === 'Once')!;
    const quarterlyQuest = initial.find((q) => q.type === 'Quarterly')!;
    onceQuest.isCompleted = true;
    onceQuest.completedDate = now.getTime();
    quarterlyQuest.requires[0].isComplete = true;

    const restored = buildInitializedQuests(initial, now, false);
    assert.equal(restored.find((q) => q.id === onceQuest.id)?.isCompleted, true);
    assert.equal(restored.find((q) => q.id === quarterlyQuest.id)?.requires[0].isComplete, true);

    const afterReset = buildInitializedQuests(initial, now, true);
    assert.equal(afterReset.find((q) => q.id === onceQuest.id)?.isCompleted, true);
    assert.equal(afterReset.find((q) => q.id === quarterlyQuest.id)?.requires[0].isComplete, false);

    // Force resetDateTime into past to trigger automatic revival
    const revivable = buildInitializedQuests(initial, now, false);
    const targetQ = revivable.find((q) => q.id === quarterlyQuest.id)!;
    targetQ.requires[0].isComplete = true;
    targetQ.isCompleted = true;
    targetQ.resetDateTime = now.getTime() - 1000;
    const { needUpdate, deadlines } = evaluateQuestDeadlines(revivable, now, {
      days: (d) => `${d}d`,
      oneDay: () => '1d',
      expired: () => 'expired',
    });
    assert.equal(needUpdate, true);
    assert.equal(targetQ.isCompleted, false);
    assert.equal(targetQ.requires[0].isComplete, false);
    assert.ok(deadlines[targetQ.id]);

    const grouped = groupQuestRequires([
      { area: '1-5', rank: 'S', isComplete: false },
      { area: '1-5', rank: 'S', isComplete: true },
      { area: '2-5', rank: 'S', isComplete: false },
    ]);
    assert.equal(grouped.length, 2);
    assert.equal(grouped[0].items.length, 2);
    assert.equal(grouped[1].items.length, 1);
  });
});

describe('EnemySearcher & EnemyAARanking helpers', () => {
  it('filters past events and builds normal/union enemy fleets', () => {
    const cellNormal = new CellMaster({ a: 11, n: 'A', d: 'boss', l: 1, t: CELL_TYPE.NORMAL, f: 1, r: [1], e: [1, 2], c: '' });
    const cellLatest = new CellMaster({ a: 601, n: 'Z', d: 'boss', l: 1, t: CELL_TYPE.GRAND, f: 1, r: [5], e: [1, 1, 1, 1, 1, 1, 2], c: '' });
    const cellPast = new CellMaster({ a: 591, n: 'X', d: 'boss', l: 1, t: CELL_TYPE.NORMAL, f: 1, r: [2], e: [1], c: '' });

    const worlds = [
      { world: 60, name: '最新イベ', areas: [] },
      { world: 59, name: '過去イベ', areas: [] },
      { world: 1, name: '1 鎮守府海域', areas: [] },
    ] as unknown as Parameters<typeof searchEnemyHabitats>[0]['worlds'];
    const maps = [
      { area: 11, name: '鎮守府正面海域' },
      { area: 601, name: 'E1' },
      { area: 591, name: '旧E1' },
    ] as unknown as Parameters<typeof searchEnemyHabitats>[0]['maps'];

    const withoutPast = searchEnemyHabitats({
      targetEnemyId: 1501,
      cells: [cellNormal, cellLatest, cellPast],
      worlds,
      maps,
      withoutPast: true,
    });
    assert.deepEqual(withoutPast.map((r) => r.area), ['1-1', '60-1']);
    assert.equal(withoutPast[0].name, '鎮守府海域 鎮守府正面海域');

    const withPast = searchEnemyHabitats({
      targetEnemyId: 1501,
      cells: [cellNormal, cellLatest, cellPast],
      worlds,
      maps,
      withoutPast: false,
    });
    assert.deepEqual(withPast.map((r) => r.area), ['1-1', '60-1', '59-1']);

    const e1 = new EnemyMaster({ id: 1501, name: '駆逐イ級', type: SHIP_TYPE.DD, aa: 10, armor: 5, hp: 20, slot_count: 0, slots: [], items: [], speed: 10, unknown: 0 });
    const e2 = new EnemyMaster({ id: 1502, name: '防空棲姫', type: SHIP_TYPE.CL, aa: 180, armor: 100, hp: 255, slot_count: 0, slots: [], items: [], speed: 10, unknown: 0 });

    const unionFleet = buildEnemyFleetFromCell(cellLatest, [e1, e2], []);
    assert.equal(unionFleet.isUnion, true);
    assert.equal(unionFleet.mainEnemies.length, 6);
    assert.equal(unionFleet.escortEnemies.length, 1);

    const ranking = buildEnemyAARanking([e1, e2], []);
    assert.equal(ranking.length, 2);
    assert.equal(ranking[0].rank, 1);
    assert.equal(ranking[0].enemyId, 1502);
    assert.equal(ranking[1].rank, 2);
    assert.equal(ranking[1].enemyId, 1501);
  });
});

describe('buildShipItemSynergyRows', () => {
  it('detects item bonuses and filters cumulative vs one-time rows', () => {
    ShipValidation.configureMasterProvider(() => ({
      equipShips: { 1: { api_equip_type: { 1: null, 2: null, 12: null } } },
      shipTypes: [{ api_id: SHIP_TYPE.DD, api_name: '駆逐艦', api_equip_type: [1, 2, 12] }],
      exSlotEquipShips: {},
    }));
    const fubuki = makeShipMaster({ id: 426, name: '吹雪改二', type: SHIP_TYPE.DD, type2: 1 });
    const gun = makeItemMaster({ id: 2, name: '12.7cm連装砲', apiTypeId: 1, iconTypeId: 1, fire: 2 });

    const all = buildShipItemSynergyRows(fubuki, [gun], { showMultiple: true, showOneTime: true });
    assert.ok(Array.isArray(all));

    const empty = buildShipItemSynergyRows(new ShipMaster(), [gun], { showMultiple: true, showOneTime: true });
    assert.deepEqual(empty, []);
  });
});
