import clone from 'lodash/clone';
import AirCalcResult from '@/classes/airCalcResult';
import type AirbaseInfo from '@/classes/airbase/airbaseInfo';
import type CalcManager from '@/classes/calcManager';
import { AB_MODE, AIR_STATE, CELL_TYPE } from '@/classes/const';
import type BattleInfo from '@/classes/enemy/battleInfo';
import type Fleet from '@/classes/fleet/fleet';
import type FleetInfo from '@/classes/fleet/fleetInfo';
import type Item from '@/classes/item/item';

function resetItemResult(item: Item): void {
  item.slotHistogram = [];
  item.battleSlotHistograms = [];
  item.slotResult = 0;
  item.minSlot = 0;
  item.maxSlot = 0;
  item.deathRate = 0;
  item.slotHistories = [];
}

function resetFleetResults(fleet: Fleet): void {
  fleet.results = [new AirCalcResult()];
  fleet.mainResult = new AirCalcResult();
  for (let i = 0; i < fleet.ships.length; i += 1) {
    const ship = fleet.ships[i];
    ship.allPlaneDeathRate = 0;
    for (let j = 0; j < ship.items.length; j += 1) {
      resetItemResult(ship.items[j]);
    }
    resetItemResult(ship.exItem);
  }
}

/**
 * CalcManager 内の計算結果フィールドをすべて初期状態へリセットする
 */
export function resetCalcManagerResults(target: CalcManager): void {
  target.airbaseInfo.superHighAirRaidResults = [
    new AirCalcResult(),
    new AirCalcResult(),
    new AirCalcResult(),
  ];
  for (let i = 0; i < target.airbaseInfo.airbases.length; i += 1) {
    const ab = target.airbaseInfo.airbases[i];
    ab.resultWave1 = new AirCalcResult();
    ab.resultWave2 = new AirCalcResult();
    ab.totalSupplyFuel = 0;
    ab.totalSupplyBauxite = 0;
    ab.totalUsedSteel = 0;
    for (let j = 0; j < ab.items.length; j += 1) {
      resetItemResult(ab.items[j]);
    }
  }

  for (let i = 0; i < target.fleetInfo.fleets.length; i += 1) {
    resetFleetResults(target.fleetInfo.fleets[i]);
  }
  if (target.fleetInfo.unionFleet) {
    resetFleetResults(target.fleetInfo.unionFleet);
  }

  for (let b = 0; b < target.battleInfo.fleets.length; b += 1) {
    const enemyFleet = target.battleInfo.fleets[b];
    for (let ei = 0; ei < enemyFleet.enemies.length; ei += 1) {
      const enemy = enemyFleet.enemies[ei];
      enemy.allPlaneDeathRate = 0;
      for (let j = 0; j < enemy.items.length; j += 1) {
        resetItemResult(enemy.items[j]);
      }
    }
  }
}

/**
 * AirCalcResult の全プロパティを別参照へ複製する
 */
export function cloneAirCalcResult(source: AirCalcResult): AirCalcResult {
  const next = new AirCalcResult();
  next.airState = { ...source.airState };
  next.airStateText = source.airStateText;
  next.airStateBarWidth = source.airStateBarWidth;
  next.mainAirStateBarWidth = source.mainAirStateBarWidth ?? source.airStateBarWidth;
  next.rates = source.rates.slice();
  next.supportRates = source.supportRates.slice();
  next.loopSumAirPower = source.loopSumAirPower;
  next.loopSumEscortAirPower = source.loopSumEscortAirPower ?? 0;
  next.loopSumEnemyAirPower = source.loopSumEnemyAirPower;
  next.loopSumEnemySupportAirPower = source.loopSumEnemySupportAirPower;
  next.avgAirPower = source.avgAirPower;
  next.avgEscortAirPower = source.avgEscortAirPower ?? 0;
  next.avgEnemyAirPower = source.avgEnemyAirPower;
  next.avgEnemySupportAirPower = source.avgEnemySupportAirPower;
  next.avgDownSlot = source.avgDownSlot;
  next.avgUsedSteels = source.avgUsedSteels;
  next.isUnknownEnemyAirPower = source.isUnknownEnemyAirPower;
  return next;
}

export function hasAirCalcResult(result: AirCalcResult | undefined): boolean {
  return Boolean(result && result.airState.value !== AIR_STATE.NONE);
}

export function hasSupportCalcResult(result: AirCalcResult | undefined): boolean {
  return Boolean(result && (result.avgEnemySupportAirPower > 0 || result.supportRates.some((v) => v > 0)));
}

/**
 * 再計算完了前の表示崩れ・0落ちを防ぐため、直前の機体計算結果を新インスタンスへ引き継ぐ
 */
export function carryOverItemResult(
  prev: Item,
  next: Item,
  options?: { includeHistories?: boolean },
): void {
  if (prev === next) return;
  if (!prev.data.isPlane || !next.data.isPlane || prev.fullSlot <= 0 || prev.fullSlot !== next.fullSlot) {
    return;
  }
  if (next.slotHistogram.length === 0 && prev.slotHistogram.length > 0) {
    next.slotHistogram = prev.slotHistogram.slice();
    next.slotResult = prev.slotResult;
    next.minSlot = prev.minSlot;
    next.maxSlot = prev.maxSlot;
    next.deathRate = prev.deathRate;
  }
  if (options?.includeHistories) {
    if (next.slotHistories.length === 0 && prev.slotHistories.length > 0) {
      next.slotHistories = prev.slotHistories.slice();
    }
    if (next.battleSlotHistograms.length === 0 && prev.battleSlotHistograms.length > 0) {
      next.battleSlotHistograms = prev.battleSlotHistograms.map((h) => h.slice());
    }
  }
}

/**
 * 再計算完了前に基地航空隊のゲージ・残機数分布が 0 落ちしないよう直前結果を引き継ぐ。
 * 防空↔出撃および通常防空/重爆↔超重爆の切替時は prev を書き換えずに空の計算結果へリセットした AirbaseInfo を返す。
 */
export function carryOverAirbaseResults(
  prev: AirbaseInfo,
  next: AirbaseInfo,
  options?: { prevAirRaidCellType?: number; nextAirRaidCellType?: number },
): AirbaseInfo {
  if (prev === next) return next;

  const prevIsSuper = options?.prevAirRaidCellType === CELL_TYPE.SUPER_HIGH_AIR_RAID;
  const nextIsSuper = options?.nextAirRaidCellType === CELL_TYPE.SUPER_HIGH_AIR_RAID;
  const airRaidKindChanged = options?.prevAirRaidCellType !== undefined
    && options?.nextAirRaidCellType !== undefined
    && prevIsSuper !== nextIsSuper;

  if (prev.isDefense !== next.isDefense || airRaidKindChanged) {
    const airbases = next.airbases.map((ab) => Object.assign(clone(ab), {
      resultWave1: new AirCalcResult(),
      resultWave2: new AirCalcResult(),
    }));
    const superHighAirRaidResults = [new AirCalcResult(), new AirCalcResult(), new AirCalcResult()];
    return Object.assign(clone(next), { airbases, superHighAirRaidResults });
  }

  if (next.isDefense) {
    if (prev.superHighAirRaidResults.some(hasAirCalcResult) && !next.superHighAirRaidResults.some(hasAirCalcResult)) {
      next.superHighAirRaidResults = prev.superHighAirRaidResults.map(cloneAirCalcResult);
    }
    const len = Math.min(prev.airbases.length, next.airbases.length);
    for (let i = 0; i < len; i += 1) {
      const prevAb = prev.airbases[i];
      const nextAb = next.airbases[i];
      if (prevAb === nextAb) continue;
      if (!hasAirCalcResult(nextAb.resultWave1) && hasAirCalcResult(prevAb.resultWave1)) {
        nextAb.resultWave1 = cloneAirCalcResult(prevAb.resultWave1);
      }
      if (!hasAirCalcResult(nextAb.resultWave2) && hasAirCalcResult(prevAb.resultWave2)) {
        nextAb.resultWave2 = cloneAirCalcResult(prevAb.resultWave2);
      }
    }
    return next;
  }

  const len = Math.min(prev.airbases.length, next.airbases.length);
  for (let i = 0; i < len; i += 1) {
    const prevAb = prev.airbases[i];
    const nextAb = next.airbases[i];
    if (prevAb === nextAb) continue;
    if (prevAb.mode !== AB_MODE.BATTLE || nextAb.mode !== AB_MODE.BATTLE || !nextAb.items.some((v) => v.data.id > 0)) {
      continue;
    }
    if (!hasAirCalcResult(nextAb.resultWave1) && hasAirCalcResult(prevAb.resultWave1)) {
      nextAb.resultWave1 = cloneAirCalcResult(prevAb.resultWave1);
    }
    if (!hasAirCalcResult(nextAb.resultWave2) && hasAirCalcResult(prevAb.resultWave2)) {
      nextAb.resultWave2 = cloneAirCalcResult(prevAb.resultWave2);
    }
    if (nextAb.totalSupplyFuel === 0 && nextAb.totalSupplyBauxite === 0 && nextAb.totalUsedSteel === 0) {
      nextAb.totalSupplyFuel = prevAb.totalSupplyFuel;
      nextAb.totalSupplyBauxite = prevAb.totalSupplyBauxite;
      nextAb.totalUsedSteel = prevAb.totalUsedSteel;
    }
    const itemLen = Math.min(prevAb.items.length, nextAb.items.length);
    for (let j = 0; j < itemLen; j += 1) {
      carryOverItemResult(prevAb.items[j], nextAb.items[j]);
    }
  }
  return next;
}

function copyMainFleetResults(
  src: Fleet,
  dst: Fleet,
  mainBattle: number,
  battleCount?: number,
): void {
  if (src === dst) return;

  const srcHasAnyResult = src.results.some((r) => hasAirCalcResult(r) || hasSupportCalcResult(r));
  const dstHasAnyResult = dst.results.some((r) => hasAirCalcResult(r) || hasSupportCalcResult(r));
  if (!dstHasAnyResult && srcHasAnyResult) {
    const sliced = battleCount !== undefined ? src.results.slice(0, battleCount) : src.results;
    dst.results = sliced.map(cloneAirCalcResult);
  }

  if (!hasAirCalcResult(dst.mainResult)) {
    const candidate = hasAirCalcResult(dst.results[mainBattle])
      ? dst.results[mainBattle]
      : (hasAirCalcResult(src.mainResult) ? src.mainResult : undefined);
    if (candidate) {
      dst.mainResult = cloneAirCalcResult(candidate);
    }
  }

  const shipLen = Math.min(src.ships.length, dst.ships.length);
  for (let si = 0; si < shipLen; si += 1) {
    const prevShip = src.ships[si];
    const nextShip = dst.ships[si];
    if (
      prevShip === nextShip
      || !prevShip.isActive
      || prevShip.isEmpty
      || !nextShip.isActive
      || nextShip.isEmpty
      || prevShip.data.id <= 0
      || prevShip.data.id !== nextShip.data.id
    ) {
      continue;
    }
    if (nextShip.allPlaneDeathRate === 0 && prevShip.allPlaneDeathRate > 0) {
      nextShip.allPlaneDeathRate = prevShip.allPlaneDeathRate;
    }
    const itemLen = Math.min(prevShip.items.length, nextShip.items.length);
    for (let j = 0; j < itemLen; j += 1) {
      carryOverItemResult(prevShip.items[j], nextShip.items[j], { includeHistories: true });
    }
  }
}

function copySupportResultsOnly(src: Fleet, dst: Fleet, battleCount?: number): void {
  if (src === dst) return;
  if (dst.results.some(hasSupportCalcResult) || !src.results.some(hasSupportCalcResult)) {
    return;
  }
  const limit = battleCount !== undefined ? Math.min(src.results.length, battleCount) : src.results.length;
  const nextResults: AirCalcResult[] = [];
  for (let b = 0; b < limit; b += 1) {
    const res = new AirCalcResult();
    res.supportRates = src.results[b].supportRates.slice();
    res.avgEnemySupportAirPower = src.results[b].avgEnemySupportAirPower;
    nextResults.push(res);
  }
  dst.results = nextResults;
}

/**
 * 再計算完了前に計算対象艦隊のゲージ・残機数推移および非メイン艦隊の支援結果が 0 落ちしないよう直前結果を引き継ぐ。
 * 非メイン艦隊には制空結果や艦娘・装備結果を持ち込まない。
 */
export function carryOverFleetResults(
  prev: FleetInfo,
  next: FleetInfo,
  mainBattle: number,
  battleCount?: number,
): void {
  if (prev === next) return;

  const sameCalculationScope = prev.mainFleetIndex === next.mainFleetIndex
    || (prev.mainFleetIndex <= 1 && next.mainFleetIndex <= 1 && (prev.isUnion || next.isUnion));
  if (sameCalculationScope) {
    copyMainFleetResults(prev.mainFleet, next.mainFleet, mainBattle, battleCount);
  }

  const fleetLen = Math.min(prev.fleets.length, next.fleets.length);
  for (let i = 0; i < fleetLen; i += 1) {
    if (sameCalculationScope && next.fleets[i] === next.mainFleet) {
      continue;
    }
    copySupportResultsOnly(prev.fleets[i], next.fleets[i], battleCount);
  }
}

/**
 * 再計算完了前に敵艦の残機数・棒立ち率が 0 落ちしないよう直前結果を引き継ぐ
 */
export function carryOverBattleResults(prev: BattleInfo, next: BattleInfo): void {
  if (prev === next) return;

  const battleLen = Math.min(prev.fleets.length, next.fleets.length);
  for (let b = 0; b < battleLen; b += 1) {
    const prevFleet = prev.fleets[b];
    const nextFleet = next.fleets[b];
    if (prevFleet === nextFleet) continue;

    const enemyLen = Math.min(prevFleet.enemies.length, nextFleet.enemies.length);
    for (let ei = 0; ei < enemyLen; ei += 1) {
      const prevEnemy = prevFleet.enemies[ei];
      const nextEnemy = nextFleet.enemies[ei];
      if (prevEnemy === nextEnemy || prevEnemy.data.id <= 0 || prevEnemy.data.id !== nextEnemy.data.id) {
        continue;
      }
      if (nextEnemy.allPlaneDeathRate === 0 && prevEnemy.allPlaneDeathRate > 0) {
        nextEnemy.allPlaneDeathRate = prevEnemy.allPlaneDeathRate;
      }
      const itemLen = Math.min(prevEnemy.items.length, nextEnemy.items.length);
      for (let j = 0; j < itemLen; j += 1) {
        carryOverItemResult(prevEnemy.items[j], nextEnemy.items[j]);
      }
    }
  }
}

/**
 * 同一編成の Undo / Redo 時に履歴側の古い結果を破棄し、現在の画面結果を引き継ぐ
 */
export function carryOverCalcManagerResults(prev: CalcManager, next: CalcManager): void {
  resetCalcManagerResults(next);
  next.airbaseInfo = carryOverAirbaseResults(prev.airbaseInfo, next.airbaseInfo, {
    prevAirRaidCellType: prev.battleInfo.airRaidFleet.cellType,
    nextAirRaidCellType: next.battleInfo.airRaidFleet.cellType,
  });
  carryOverFleetResults(prev.fleetInfo, next.fleetInfo, next.mainBattle, next.battleInfo.fleets.length);
  carryOverBattleResults(prev.battleInfo, next.battleInfo);
}
