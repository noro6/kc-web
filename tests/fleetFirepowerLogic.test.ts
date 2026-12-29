import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AIR_STATE, FLEET_TYPE, SHIP_TYPE } from '../src/classes/const';
import AirCalcResult from '../src/classes/airCalcResult';
import AerialFirePowerCalculator from '../src/classes/aerialCombat/powerCalculator';
import Enemy from '../src/classes/enemy/enemy';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  calculateAirstrikeSupport,
  calculateAswSupport,
  collectBattleSubmarineIds,
  compareAirStateSnapshots,
  extractFinalAirState,
  floor2,
  formatDamageRange,
  getAirstrikeSummaryPowers,
  getAirstrikeSupportSlotPreview,
  getArmorRange,
  getAswSupportSlotPreview,
  getDamageRangeForPower,
  getItemBattleHistogram,
  getItemSlotPresets,
  resolveFleetDetailShipLocation,
  summarizeSlotHistogram,
} from '../src/composables/fleetFirepowerLogic';

function makePlane(
  id: number,
  params: { type?: number; torpedo?: number; bomber?: number; asw?: number; slot?: number; remodel?: number } = {},
): Item {
  const master = new ItemMaster({
    id,
    name: `plane${id}`,
    type: params.type ?? 8, // 8: 艦攻
    itype: 37,
    torpedo: params.torpedo ?? 0,
    bomber: params.bomber ?? 0,
    asw: params.asw ?? 0,
  });
  return new Item({ master, slot: params.slot ?? 18, remodel: params.remodel ?? 0 });
}

function makeCarrier(item: Item): Ship {
  const master = new ShipMaster();
  Object.assign(master, { id: 545, name: 'Saratoga', type: 11, fire: 60, slots: [18, 18, 18, 18] });
  return new Ship({ master, level: 99, items: [item] });
}

function makeEnemy(id: number, hp: number, armor: number, type: number = SHIP_TYPE.DD): Enemy {
  const master = new EnemyMaster();
  Object.assign(master, { id, name: `enemy${id}`, type, hp, armor });
  return new Enemy(master, []);
}

describe('fleetFirepowerLogic', () => {
  it('formats damage ranges and armor ranges accurately', () => {
    assert.equal(floor2(12.349), 12.34);
    assert.equal(floor2(0), 0);
    assert.deepEqual(getArmorRange(100), { min: 70, max: 129.4 });

    assert.equal(formatDamageRange(0, 0, '割合'), '割合');
    assert.equal(formatDamageRange(0, 0, '割合', { maxZeroEmpty: true }), '');
    assert.equal(formatDamageRange(0, 25, '割合'), '割合 ~ 25');
    assert.equal(formatDamageRange(0, 25, '割合', { minZeroAsZero: true }), '0 ~ 25');
    assert.equal(formatDamageRange(10, 25, '割合'), '10 ~ 25');

    assert.equal(getDamageRangeForPower(0, 50, 1, '割合'), '-');
    assert.equal(getDamageRangeForPower(20, 50, 1, '割合'), '割合');
    assert.equal(getDamageRangeForPower(60, 50, 1, '割合'), '割合 ~ 25');
    assert.equal(getDamageRangeForPower(100, 50, 1, '割合'), '35 ~ 65');
  });

  it('computes airstrike summary powers for torpedo and dive bombers', () => {
    const torpedo = makePlane(16, { type: 8, torpedo: 12, slot: 18 });
    const carrier = makeCarrier(torpedo);
    const powers = getAirstrikeSummaryPowers({
      attacker: carrier,
      item: torpedo,
      isUnion: false,
      fleetType: FLEET_TYPE.SINGLE,
      isCritical: false,
      contactBonus: 1,
      rikuteiBonus: 1,
      manualAfterCapBonus: 1,
      ammoRate: 1,
    }, 18);

    assert.equal(powers.length, 2);
    assert.equal(powers[0].typeMultiplier, 0.8);
    assert.equal(powers[1].typeMultiplier, 1.5);
    assert.ok(powers[1].finalPower > powers[0].finalPower);

    const zeroSlot = getAirstrikeSummaryPowers({
      attacker: carrier,
      item: torpedo,
      isUnion: false,
      fleetType: FLEET_TYPE.SINGLE,
      isCritical: false,
      contactBonus: 1,
      rikuteiBonus: 1,
      manualAfterCapBonus: 1,
      ammoRate: 1,
    }, 0);
    assert.deepEqual(zeroSlot, []);
  });

  it('calculates airstrike support with multipliers, critical, empty multipliers, and submarines', () => {
    const torpedo = makePlane(16, { type: 8, torpedo: 12, slot: 18 });
    const dd = makeEnemy(1501, 20, 5, SHIP_TYPE.DD);
    const ss = makeEnemy(1530, 20, 5, SHIP_TYPE.SS);

    const both = calculateAirstrikeSupport({
      item: torpedo,
      slot: 18,
      isCritical: false,
      multipliers: [0.8, 1.5],
      enemies: [dd, ss],
    });
    assert.equal(both.terms.length, 2);
    assert.equal(both.rows.length, 2);
    assert.equal(both.rows[0].disabledAsw, false);
    assert.equal(both.rows[1].disabledAsw, true);

    const single = calculateAirstrikeSupport({
      item: torpedo,
      slot: 18,
      isCritical: true,
      multipliers: [1.5],
      enemies: [dd],
    });
    assert.equal(single.terms.length, 1);
    assert.ok(single.terms[0].finalPower > both.terms[1].finalPower);

    const none = calculateAirstrikeSupport({
      item: torpedo,
      slot: 18,
      isCritical: false,
      multipliers: [],
      enemies: [dd],
    });
    assert.equal(none.rows.length, 0);

    const bomber = makePlane(24, { type: 7, bomber: 10, slot: 18 });
    const bomberRes = calculateAirstrikeSupport({
      item: bomber,
      slot: 18,
      isCritical: false,
      multipliers: [1],
      enemies: [dd],
    });
    assert.equal(bomberRes.terms.length, 1);
    assert.equal(bomberRes.terms[0].isTorpedo, false);

    assert.ok(getAirstrikeSupportSlotPreview(torpedo, false).includes(' / '));
    assert.equal(getAirstrikeSupportSlotPreview(makePlane(55, { type: 6, slot: 18 }), false), '');

    // 非攻撃機（艦戦）・魚雷（isAttacker: false）・搭載数 0 の攻撃機は偽の火力を返さないこと
    const fighter = makePlane(55, { type: 6, slot: 18 });
    const shipTorpedo = makePlane(15, { type: 5, torpedo: 12, slot: 18 });
    for (const [candidate, slot] of [
      [fighter, 18],
      [shipTorpedo, 18],
      [torpedo, 0],
    ] as const) {
      const emptyRes = calculateAirstrikeSupport({
        item: candidate,
        slot,
        isCritical: false,
        multipliers: [1],
        enemies: [dd, ss],
      });
      assert.deepEqual(emptyRes.powerTexts, []);
      assert.deepEqual(emptyRes.terms, []);
      assert.equal(emptyRes.rows.length, 2);
      assert.equal(emptyRes.rows[0].disabledAsw, false);
      assert.equal(emptyRes.rows[0].emptyPower, true);
      assert.equal(emptyRes.rows[1].disabledAsw, true);
      assert.equal(emptyRes.rows[1].emptyPower, true);
    }

    const emptyNoMult = calculateAirstrikeSupport({
      item: fighter,
      slot: 18,
      isCritical: false,
      multipliers: [],
      enemies: [dd],
    });
    assert.deepEqual(emptyNoMult.powerTexts, []);
    assert.deepEqual(emptyNoMult.terms, []);
    assert.equal(emptyNoMult.rows.length, 0);
  });

  it('calculates ASW support with armor debuff, critical, and sorting', () => {
    const aswPlane = makePlane(69, { type: 25, asw: 8, slot: 18 }); // オートジャイロ系
    const ssWeak = makeEnemy(1530, 20, 5, SHIP_TYPE.SS);
    const ssMidA = makeEnemy(1531, 40, 10, SHIP_TYPE.SS);
    const ssMidB = makeEnemy(1532, 30, 10, SHIP_TYPE.SS);

    const res = calculateAswSupport({
      asw: 8,
      slot: 18,
      armorDeBuff: -3,
      isCritical: false,
      enemies: [ssMidB, ssWeak, ssMidA],
      sortByArmor: true,
    });

    assert.equal(res.powers.length, 3);
    assert.deepEqual(res.powers.map((p) => p.varianceMultiplier), [1.2, 1.5, 2]);
    // armor 昇順 -> 同値なら hp 降順
    assert.deepEqual(res.rows.map((r) => r.enemy.data.id), [1530, 1531, 1532]);
    assert.equal(res.rows[0].effectiveArmor, 2);

    const crit = calculateAswSupport({
      asw: 8,
      slot: 18,
      armorDeBuff: 0,
      isCritical: true,
      enemies: [ssWeak],
      sortByArmor: false,
    });
    assert.ok(crit.powers[0].power > res.powers[0].power);
    assert.equal(crit.rows[0].effectiveArmor, 5);

    assert.ok(getAswSupportSlotPreview(aswPlane, false).includes(' ~ '));
    assert.equal(getAswSupportSlotPreview(makePlane(55, { type: 6, asw: 8, slot: 18 }), false), '');

    // 搭載数 0 または 対潜 0 は偽の火力を返さず並び順を維持する
    for (const [zeroAsw, zeroSlot] of [
      [8, 0],
      [0, 18],
    ] as const) {
      const emptyAsw = calculateAswSupport({
        asw: zeroAsw,
        slot: zeroSlot,
        armorDeBuff: -3,
        isCritical: false,
        enemies: [ssMidB, ssWeak, ssMidA],
        sortByArmor: true,
      });
      assert.equal(emptyAsw.basePower, 0);
      assert.equal(emptyAsw.postCapPower, 0);
      assert.deepEqual(emptyAsw.powers, []);
      assert.deepEqual(emptyAsw.powerTexts, []);
      assert.deepEqual(emptyAsw.rows.map((r) => r.enemy.data.id), [1530, 1531, 1532]);
      assert.ok(emptyAsw.rows.every((r) => r.emptyPower));
      assert.equal(emptyAsw.rows[0].effectiveArmor, 2);
    }
  });

  it('collects unique submarine ids from battle fleets', () => {
    const fleet1 = new EnemyFleet({
      enemies: [makeEnemy(1501, 20, 5, SHIP_TYPE.DD), makeEnemy(1530, 20, 5, SHIP_TYPE.SS)],
    });
    const fleet2 = new EnemyFleet({
      enemies: [makeEnemy(1530, 20, 5, SHIP_TYPE.SS), makeEnemy(1535, 30, 10, SHIP_TYPE.SSV), makeEnemy(0, 0, 0, SHIP_TYPE.SS)],
    });

    const ids = collectBattleSubmarineIds([fleet1, fleet2]);
    assert.deepEqual([...ids].sort((a, b) => a - b), [1530, 1535]);
  });

  it('summarizes histograms and resolves per-battle slot presets with safe fallback', () => {
    assert.equal(summarizeSlotHistogram([]), null);
    assert.equal(summarizeSlotHistogram([0, 0, 0]), null);
    // slot 10 が 2 回、slot 14 が 1 回、slot 18 が 1 回 -> avg = (20+14+18)/4 = 13
    assert.deepEqual(summarizeSlotHistogram([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 1]), {
      min: 10,
      max: 18,
      avg: 13,
    });

    const plane = makePlane(16, { type: 8, torpedo: 12, slot: 18 });
    const h0 = new Array<number>(19).fill(0);
    h0[15] = 2;
    h0[18] = 2;
    const h1 = new Array<number>(19).fill(0);
    h1[8] = 1;
    h1[12] = 3;
    plane.battleSlotHistograms = [h0, h1];
    plane.slotHistogram = h1;

    assert.deepEqual(getItemBattleHistogram(plane, 0), h0);
    assert.deepEqual(getItemBattleHistogram(plane, 1), h1);
    assert.deepEqual(getItemBattleHistogram(plane, 2), []);
    assert.deepEqual(getItemBattleHistogram(plane), h1);

    assert.deepEqual(getItemSlotPresets(plane, 0), { full: 18, max: 18, avg: 17, min: 15 });
    assert.deepEqual(getItemSlotPresets(plane, 1), { full: 18, max: 12, avg: 11, min: 8 });
    // 未存在 battleIndex では最終戦闘の slotHistogram にフォールバックせず fullSlot を返す
    assert.deepEqual(getItemSlotPresets(plane, 2), { full: 18, max: 18, avg: 18, min: 18 });

    const emptyPlane = makePlane(16, { type: 8, torpedo: 12, slot: 18 });
    assert.deepEqual(getItemSlotPresets(emptyPlane), { full: 18, max: 18, avg: 18, min: 18 });
  });

  it('matches calculator output for support breakdowns and uses fullSlot for support preview', () => {
    const torpedo = makePlane(16, { type: 8, torpedo: 12, slot: 18 });
    const args = {
      item: torpedo,
      slot: 18,
      defense: new Enemy(),
      isAirbaseMode: false,
      isCritical: true,
      isUnion: false,
      fleetType: FLEET_TYPE.SINGLE,
      criticalBonus: 1,
      contactBonus: 1,
      unionBonus: 1,
      rikuteiBonus: 1,
      manualAfterCapBonus: 1,
      multipliers: [0.8, 1.5],
    };
    const directAir = AerialFirePowerCalculator.getAirstrikeSupportPower(torpedo, 18, args, false, 1);
    const resAir = calculateAirstrikeSupport({
      item: torpedo,
      slot: 18,
      isCritical: true,
      multipliers: [0.8, 1.5],
      enemies: [],
    });
    assert.deepEqual(resAir.terms.map((t) => t.finalPower), directAir.map((p) => p.power));

    const directAsw = AerialFirePowerCalculator.getAswSupportFirePowers(8, 18, true);
    const resAsw = calculateAswSupport({
      asw: 8,
      slot: 18,
      armorDeBuff: 0,
      isCritical: true,
      enemies: [],
      sortByArmor: false,
    });
    assert.deepEqual(resAsw.powers.map((p) => p.power), directAsw.map((p) => p.power));
    assert.deepEqual(resAsw.powers.map((p) => p.rate), directAsw.map((p) => p.rate));

    // item.slot が撃墜後で減っていても fullSlot でプレビューすること
    const depleted = makePlane(16, { type: 8, torpedo: 12, slot: 18 });
    depleted.slot = 3;
    assert.equal(
      getAirstrikeSupportSlotPreview(depleted, false),
      getAirstrikeSupportSlotPreview(torpedo, false),
    );
    depleted.slot = 0;
    assert.equal(
      getAirstrikeSupportSlotPreview(depleted, false),
      getAirstrikeSupportSlotPreview(torpedo, false),
    );
  });

  it('extracts and compares final air state snapshots and resolves union ship locations', () => {
    const noneRes = new AirCalcResult();
    assert.equal(extractFinalAirState(undefined, { isSupport: false, battleIndex: 0 }), null);
    assert.equal(extractFinalAirState(noneRes, { isSupport: false, battleIndex: 0 }), null);

    const asRes = new AirCalcResult();
    asRes.airState = { value: AIR_STATE.YUSEI, text: '優勢', color: '' };
    asRes.rates = [10, 82, 8, 0, 0, 0];
    asRes.avgAirPower = 312.4;
    const before = extractFinalAirState(asRes, { isSupport: false, battleIndex: 2 });
    assert.deepEqual(before, {
      stateValue: AIR_STATE.YUSEI,
      stateText: '優勢',
      rate: 82,
      airPower: 312,
      isSupport: false,
      battleIndex: 2,
    });

    const apRes = new AirCalcResult();
    apRes.airState = { value: AIR_STATE.KINKO, text: '均衡', color: '' };
    apRes.rates = [0, 20, 75, 5, 0, 0];
    apRes.avgAirPower = 240.2;
    const afterWorsened = extractFinalAirState(apRes, { isSupport: false, battleIndex: 2 });
    const worsened = compareAirStateSnapshots(before, afterWorsened);
    assert.equal(worsened?.stateChanged, true);
    assert.equal(worsened?.worsened, true);
    assert.equal(worsened?.improved, false);
    assert.equal(worsened?.airPowerDiff, -72);
    assert.equal(worsened?.rateDiff, -7);

    const aspRes = new AirCalcResult();
    aspRes.airState = { value: AIR_STATE.KAKUHO, text: '確保', color: '' };
    aspRes.rates = [99.6, 0.4, 0, 0, 0, 0];
    aspRes.avgAirPower = 480;
    const afterImproved = extractFinalAirState(aspRes, { isSupport: false, battleIndex: 2 });
    const improved = compareAirStateSnapshots(before, afterImproved);
    assert.equal(improved?.stateChanged, true);
    assert.equal(improved?.worsened, false);
    assert.equal(improved?.improved, true);

    const sameRank = compareAirStateSnapshots(before, { ...before!, airPower: 300, rate: 75 });
    assert.equal(sameRank?.stateChanged, false);
    assert.equal(sameRank?.worsened, false);
    assert.equal(sameRank?.improved, false);
    assert.equal(sameRank?.airPowerDiff, -12);
    assert.equal(sameRank?.rateDiff, -7);

    // 支援制空
    const emptySup = new AirCalcResult();
    assert.equal(extractFinalAirState(emptySup, { isSupport: true, supportAirPower: 100, battleIndex: 1 }), null);
    const supRes = new AirCalcResult();
    supRes.supportRates = [5, 70, 25, 0, 0, 0];
    supRes.avgEnemySupportAirPower = 120;
    assert.deepEqual(extractFinalAirState(supRes, { isSupport: true, supportAirPower: 185.6, battleIndex: 1 }), {
      stateValue: AIR_STATE.YUSEI,
      stateText: '優勢',
      rate: 70,
      airPower: 186,
      isSupport: true,
      battleIndex: 1,
    });

    // 座標解決
    assert.equal(resolveFleetDetailShipLocation({ kind: 'fleet', fleetIndex: 2 }, -1, 6), null);
    assert.deepEqual(resolveFleetDetailShipLocation({ kind: 'fleet', fleetIndex: 2 }, 3, 6), {
      realFleetIndex: 2,
      realShipIndex: 3,
    });
    assert.deepEqual(resolveFleetDetailShipLocation({ kind: 'union' }, 5, 6), {
      realFleetIndex: 0,
      realShipIndex: 5,
    });
    assert.deepEqual(resolveFleetDetailShipLocation({ kind: 'union' }, 6, 6), {
      realFleetIndex: 1,
      realShipIndex: 0,
    });
    assert.deepEqual(resolveFleetDetailShipLocation({ kind: 'union' }, 11, 6), {
      realFleetIndex: 1,
      realShipIndex: 5,
    });
  });
});
