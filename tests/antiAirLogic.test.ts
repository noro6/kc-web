import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import AntiAirCutIn from '../src/classes/aerialCombat/antiAirCutIn';
import ShootDownInfo from '../src/classes/aerialCombat/shootDownInfo';
import Const, { CELL_TYPE } from '../src/classes/const';
import Enemy from '../src/classes/enemy/enemy';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import Fleet from '../src/classes/fleet/fleet';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  buildAntiAirCutInBreakdown,
  buildAntiAirCutInOptions,
  calculateStage2Table,
} from '../src/composables/antiAirLogic';

function makeShip(antiAir: number, items: Item[] = [], shipType = 2, isEscort = false): Ship {
  const master = new ShipMaster();
  Object.assign(master, {
    id: 1,
    name: 'TestAA',
    type: shipType,
    type2: 1,
    antiAir,
    slotCount: 4,
    slots: [0, 0, 0, 0],
  });
  return new Ship({ master, level: 99, items, isEscort });
}

function makeItem(
  id: number,
  apiTypeId: number,
  iconTypeId: number,
  antiAir = 0,
  isSpecial = false,
  remodel = 0,
): Item {
  const master = new ItemMaster();
  Object.assign(master, {
    id,
    name: `Item-${id}`,
    apiTypeId,
    iconTypeId,
    antiAir,
    isSpecial,
  });
  return new Item({ master, remodel });
}

function makeGenericCutInShip(antiAir = 80): Ship {
  // 汎用対空CI (5種): 特殊高角砲2 + 対空電探1 (apiTypeId=1: 小口径主砲, iconTypeId=16: 高角砲, isSpecial=true)
  const kokaku1 = makeItem(1001, 1, 16, 10, true);
  const kokaku2 = makeItem(1002, 1, 16, 10, true);
  const aaRadar = makeItem(1003, 12, 11, 5);
  return makeShip(antiAir, [kokaku1, kokaku2, aaRadar]);
}

describe('antiAirLogic', () => {
  it('returns none option when fleet has no anti-air cut-ins', () => {
    const fleet = new Fleet({ ships: [makeShip(80)] });
    const opts = buildAntiAirCutInOptions(fleet, '不発');
    assert.equal(opts.length, 1);
    assert.equal(opts[0].value, 0);
    assert.equal(opts[0].rate, 100);
    assert.ok(opts[0].color);
  });

  it('calculates stage2 table and clamps manual avoid multipliers', () => {
    const ship = makeShip(80);
    const fleet = new Fleet({ ships: [ship] });
    const result = calculateStage2Table({
      fleet,
      ships: [ship],
      formationValue: Const.FORMATIONS[0].value,
      avoidValue: Const.MANUAL_AVOID,
      adj1: 5,
      adj2: -3,
      attackerSlot: 18,
      cutInId: 0,
      isEnemyFormula: false,
      isAirRaid: false,
      isEnemyUnion: false,
    });
    assert.equal(result.adj1, 2);
    assert.equal(result.adj2, 2);
    assert.equal(result.rows.length, 1);
    assert.ok(result.rows[0].antiAirWeight >= 0);
    assert.ok(Number(result.fleetAntiAir) >= 0);
  });

  it('builds cut-in breakdown ending with the miss row summing to 100%', () => {
    const ship = makeShip(80);
    const fleet = new Fleet({ ships: [ship] });
    const breakdown = buildAntiAirCutInBreakdown(fleet, [ship], '不発');
    assert.ok(breakdown.rows.length >= 1);
    const last = breakdown.rows[breakdown.rows.length - 1];
    assert.equal(last.cutInId, 0);
    assert.equal(last.shipIndex, -1);
    assert.equal(last.data, null);
    assert.equal(last.rate, 100);
    assert.equal(breakdown.totalCutInRate, 0);
    assert.equal(breakdown.hasCutIn, false);
  });

  it('computes 4-pattern shootdowns, expected value, annihilation rate, and fleet averages', () => {
    const ship1 = makeShip(80);
    const ship2 = makeShip(120);
    const fleet = new Fleet({ ships: [ship1, ship2] });
    const attackerSlot = 12;
    const result = calculateStage2Table({
      fleet,
      ships: [ship1, ship2],
      formationValue: Const.FORMATIONS[0].value,
      avoidValue: 0,
      adj1: 1,
      adj2: 1,
      attackerSlot,
      cutInId: 0,
      isEnemyFormula: false,
      isAirRaid: false,
      isEnemyUnion: false,
    });

    for (const row of result.rows) {
      assert.equal(row.patterns.bothFail, row.min);
      assert.equal(row.patterns.fixOnly, row.fix + row.min);
      assert.equal(row.patterns.rateOnly, row.rateDown + row.min);
      assert.equal(row.patterns.bothSuccess, row.rateDown + row.fix + row.min);
      assert.equal(row.sum, row.patterns.bothSuccess);
      const patternAvg = (
        row.patterns.bothFail
        + row.patterns.fixOnly
        + row.patterns.rateOnly
        + row.patterns.bothSuccess
      ) / 4;
      assert.equal(row.expected, patternAvg);
      const wipeCount = [
        row.patterns.bothFail,
        row.patterns.fixOnly,
        row.patterns.rateOnly,
        row.patterns.bothSuccess,
      ].filter((v) => v >= attackerSlot).length;
      assert.equal(row.annihilationRate, wipeCount * 25);
    }

    assert.equal(result.summary.shipCount, 2);
    assert.equal(
      result.summary.avgExpected,
      (result.rows[0].expected + result.rows[1].expected) / 2,
    );
    assert.equal(
      result.summary.annihilationRate,
      (result.rows[0].annihilationRate + result.rows[1].annihilationRate) / 2,
    );
    assert.equal(
      result.summary.canAnnihilateCount,
      result.rows.filter((r) => r.sum >= attackerSlot).length,
    );
    assert.equal(
      result.summary.maxSum,
      Math.max(result.rows[0].sum, result.rows[1].sum),
    );
  });

  it('returns zero annihilation rate and count when attackerSlot is 0', () => {
    const ship = makeShip(80);
    const fleet = new Fleet({ ships: [ship] });
    const result = calculateStage2Table({
      fleet,
      ships: [ship],
      formationValue: Const.FORMATIONS[0].value,
      avoidValue: 0,
      adj1: 1,
      adj2: 1,
      attackerSlot: 0,
      cutInId: 0,
      isEnemyFormula: false,
      isAirRaid: false,
      isEnemyUnion: false,
    });
    assert.equal(result.rows[0].annihilationRate, 0);
    assert.equal(result.summary.annihilationRate, 0);
    assert.equal(result.summary.canAnnihilateCount, 0);
  });

  it('builds priority-ordered cut-in breakdown for CI-capable fleets', () => {
    const ciShip = makeGenericCutInShip(85);
    const normalShip = makeShip(60);
    const fleet = new Fleet({ ships: [ciShip, normalShip] });
    const opts = buildAntiAirCutInOptions(fleet, '不発');
    const breakdown = buildAntiAirCutInBreakdown(fleet, [ciShip, normalShip], '不発');

    assert.ok(ciShip.antiAirCutIn.length > 0, 'expected generic AA cut-in on test ship');
    assert.ok(opts.length > 1);
    assert.equal(breakdown.hasCutIn, true);
    assert.ok(breakdown.totalCutInRate > 0);
    assert.equal(breakdown.rows[0].shipIndex, 0);
    assert.ok(breakdown.rows[0].remarks.length > 0);
    assert.equal(breakdown.rows[breakdown.rows.length - 1].cutInId, 0);
  });

  it('excludes surface ships from cut-in ids and breakdown on air-supported ASW cells', () => {
    const master = new EnemyMaster();
    Object.assign(master, { id: 1501, name: 'TestEnemy', type: 2, antiAir: 50, slotCount: 3, slots: [0, 0, 0] });
    const enemy = new Enemy(master, [
      makeItem(1001, 1, 16, 10, true),
      makeItem(1002, 1, 16, 10, true),
      makeItem(1003, 12, 11, 5),
    ]);
    assert.ok(enemy.antiAirCutIn.length > 0, 'expected AA cut-in on test enemy');

    const calc = (cellType: number) => {
      const fleet = new EnemyFleet({ enemies: [enemy], cellType });
      const { rows } = calculateStage2Table({
        fleet,
        ships: [enemy],
        formationValue: Const.FORMATIONS[0].value,
        avoidValue: 0,
        adj1: 1,
        adj2: 1,
        attackerSlot: 18,
        cutInId: 0,
        isEnemyFormula: true,
        isAirRaid: false,
        isEnemyUnion: false,
      });
      return { cutInIds: rows[0].cutInIds, breakdown: buildAntiAirCutInBreakdown(fleet, [enemy], '不発') };
    };

    const normal = calc(CELL_TYPE.NORMAL);
    assert.ok(normal.cutInIds.length > 0);
    assert.equal(normal.breakdown.hasCutIn, true);

    const asw = calc(CELL_TYPE.AIR_SUPPORTED_ASW);
    assert.deepEqual(asw.cutInIds, []);
    assert.equal(asw.breakdown.hasCutIn, false);
  });

  it('matches Item anti-air weight and bonus breakdowns across all equipment categories', () => {
    const cases: Item[] = [
      makeItem(101, 1, 16, 5, false, 0),   // 高角砲 対空<=7 ★0
      makeItem(102, 1, 16, 5, false, 10),  // 高角砲 対空<=7 ★10
      makeItem(103, 1, 16, 10, true, 10),  // 高角砲 対空>7 ★10
      makeItem(104, 36, 30, 6, false, 10), // 高射装置 対空<=7 ★10
      makeItem(105, 36, 30, 9, false, 10), // 高射装置 対空>7 ★10
      makeItem(106, 21, 15, 6, false, 10), // 機銃 対空<=7 ★10
      makeItem(107, 21, 15, 10, true, 10), // 機銃 対空>7 ★10
      makeItem(108, 12, 11, 4, false, 10), // 小型電探 ★10
      makeItem(109, 13, 11, 8, false, 10), // 大型電探 ★10
      makeItem(110, 18, 12, 5, false, 0),  // 三式弾
      makeItem(9, 3, 3, 5, false, 0),      // 46cm三連装砲
      makeItem(111, 2, 2, 4, false, 0),    // その他
    ];

    for (const item of cases) {
      const weight = item.getAntiAirWeightBreakdown();
      const bonus = item.getAntiAirBonusBreakdown();
      assert.equal(weight.total, item.antiAirWeight, `weight mismatch for id=${item.data.id}`);
      assert.equal(bonus.total100, item.antiAirBonus, `bonus100 mismatch for id=${item.data.id}`);
      assert.equal(bonus.total, item.antiAirBonus / 100, `bonus mismatch for id=${item.data.id}`);
    }
  });

  it('matches ShootDownInfo.getStage2FormulaTerms with getStage2 across scenarios', () => {
    const mainShip = makeShip(85, [
      makeItem(201, 1, 16, 10, true, 10),
      makeItem(202, 12, 11, 5, false, 4),
    ], 2, false);
    const escortShip = makeShip(70, [
      makeItem(203, 21, 15, 9, true, 10),
    ], 2, true);
    const ships = [mainShip, escortShip];
    const formation = Const.FORMATIONS[2]; // 輪形陣
    const noCi = new AntiAirCutIn();
    const withCi = new AntiAirCutIn(1, 1.7, 3, 5, 0.65);
    const manualAvoid = { text: '', value: 0, c1: 0.5, c2: 0.7, c3: 0.4, c4: 0.5 };

    const scenarios = [
      { isEnemy: false, isUnion: false, isAirRaid: false, cutIn: noCi, avoid: Const.AVOID_TYPE[0] },
      { isEnemy: false, isUnion: true, isAirRaid: false, cutIn: withCi, avoid: Const.AVOID_TYPE[2] },
      { isEnemy: false, isUnion: true, isAirRaid: true, cutIn: withCi, avoid: manualAvoid },
      { isEnemy: true, isUnion: false, isAirRaid: false, cutIn: noCi, avoid: Const.AVOID_TYPE[1] },
      { isEnemy: true, isUnion: true, isAirRaid: false, cutIn: withCi, avoid: manualAvoid },
    ];

    for (const s of scenarios) {
      const stage2 = ShootDownInfo.getStage2(
        ships,
        s.isEnemy,
        s.isUnion,
        formation,
        s.cutIn,
        s.isAirRaid,
        s.avoid,
      );
      const last = stage2[stage2.length - 1];
      const terms = ShootDownInfo.getStage2FormulaTerms(
        ships,
        s.isEnemy,
        s.isUnion,
        formation,
        s.cutIn,
        s.isAirRaid,
        s.avoid,
      );

      assert.equal(terms.length, ships.length);
      for (let i = 0; i < ships.length; i += 1) {
        assert.equal(terms[i].antiAirWeight, last.antiAirWeightList[i]);
        assert.equal(terms[i].rateDown, last.rateDownList[i]);
        assert.equal(terms[i].fixDown, last.fixDownList[i]);
        assert.equal(terms[i].minimumDown, last.minimumDownList[i]);
      }
    }
  });

  it('attaches formula terms and item breakdown including exItem to Stage2TableRow', () => {
    const master = new ShipMaster();
    Object.assign(master, {
      id: 1,
      name: 'TestAA',
      type: 2,
      type2: 1,
      antiAir: 80,
      slotCount: 4,
      slots: [0, 0, 0, 0],
    });
    const exItem = makeItem(303, 21, 15, 9, true, 10);
    const ship = new Ship({
      master,
      level: 99,
      items: [
        makeItem(301, 1, 16, 10, true, 10),
        makeItem(302, 12, 11, 5, false, 0),
      ],
      exItem,
    });
    const fleet = new Fleet({ ships: [ship] });
    const result = calculateStage2Table({
      fleet,
      ships: [ship],
      formationValue: Const.FORMATIONS[0].value,
      avoidValue: 0,
      adj1: 1,
      adj2: 1,
      attackerSlot: 18,
      cutInId: 0,
      isEnemyFormula: false,
      isAirRaid: false,
      isEnemyUnion: false,
    });

    const row = result.rows[0];
    assert.equal(row.itemFormulas.length, 3);
    assert.equal(row.itemFormulas[2].isExSlot, true);
    const weightSum = row.itemFormulas.reduce((acc, item) => acc + item.weight.total, 0);
    assert.ok(Math.abs(weightSum - row.formula.sumAntiAirWeight) < 1e-9);
    assert.equal(row.shipAntiAirBonus, ship.antiAirBonus);
  });

  it('matches Fleet and EnemyFleet getFleetAntiAirFormula with getFleetAntiAir across conditions', () => {
    const ship1 = makeShip(80, [makeItem(401, 1, 16, 10, true, 10)]);
    const ship2 = makeShip(60, [makeItem(402, 18, 12, 5, false, 0)]);
    const fleet = new Fleet({ ships: [ship1, ship2] });

    const enemyMaster = new EnemyMaster();
    Object.assign(enemyMaster, { id: 1501, name: 'TestEnemy', type: 2, antiAir: 50, slotCount: 2, slots: [0, 0] });
    const enemy = new Enemy(enemyMaster, [makeItem(403, 1, 16, 8, true, 0)]);
    const enemyFleet = new EnemyFleet({ enemies: [enemy] });

    const formations = [Const.FORMATIONS[0], Const.FORMATIONS[2]];
    const avoids = [Const.AVOID_TYPE[0], Const.AVOID_TYPE[2], Const.AVOID_TYPE[5]];

    for (const formation of formations) {
      for (const avoid of avoids) {
        const fFormula = fleet.getFleetAntiAirFormula(formation, avoid);
        assert.equal(fFormula.result, fleet.getFleetAntiAir(formation, avoid));
        const fSum = Math.floor(fFormula.shipContributions.reduce((acc, c) => acc + c.total, 0));
        assert.equal(fFormula.sumAntiAirBonus, fSum);

        const eFormula = enemyFleet.getFleetAntiAirFormula(formation, avoid);
        assert.equal(eFormula.result, enemyFleet.getFleetAntiAir(formation, avoid));
        const eSum = Math.floor(eFormula.shipContributions.reduce((acc, c) => acc + c.total, 0));
        assert.equal(eFormula.sumAntiAirBonus, eSum);
      }
    }

    const stage2 = calculateStage2Table({
      fleet,
      ships: [ship1, ship2],
      formationValue: Const.FORMATIONS[2].value,
      avoidValue: Const.AVOID_TYPE[2].value,
      adj1: 1,
      adj2: 1,
      attackerSlot: 18,
      cutInId: 0,
      isEnemyFormula: false,
      isAirRaid: false,
      isEnemyUnion: false,
    });
    assert.equal(stage2.fleetAntiAirBreakdown.formula.result.toFixed(2), stage2.fleetAntiAir);
    const contribSum = Math.floor(stage2.fleetAntiAirBreakdown.ships.reduce((acc, s) => acc + s.total, 0));
    assert.equal(contribSum, stage2.fleetAntiAirBreakdown.formula.sumAntiAirBonus);
  });
});
