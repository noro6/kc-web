import AirCalcResult from '../airCalcResult';
import Airbase from '../airbase/airbase';
import type CalcManager from '../calcManager';
import Calculator from '../calculator';
import CommonCalc from '../commonCalc';
import Const, { AB_MODE, AIR_STATE, CELL_TYPE } from '../const';
import type EnemyFleet from '../enemy/enemyFleet';
import type Fleet from '../fleet/fleet';
import type Ship from '../fleet/ship';
import Item from '../item/item';
import AntiAirCutIn from './antiAirCutIn';
import ShootDownInfo from './shootDownInfo';
import type { ShootDownStatus } from './shootDownInfo';

export interface SimItemMasterDTO {
  id: number;
  isJet: boolean;
  isHeavyJet: boolean;
  isFighter: boolean;
  isRecon: boolean;
  isAttacker: boolean;
  isAswPlane: boolean;
  isAswBomber1: boolean;
  isAswBomber2: boolean;
  isABAttacker: boolean;
  avoidId: number;
  cost: number;
}

export interface SimItemDTO {
  slot: number;
  fullSlot: number;
  airPower: number;
  fullAirPower: number;
  defenseAirPower: number;
  fullDefenseAirPower: number;
  calculatedAirPower: number[];
  calculatedDefenseAirPower: number[];
  needRecord: boolean;
  isEscortItem: boolean;
  disabledItem: boolean;
  parentIndex: number;
  slotHistories: number[];
  slotResult: number;
  deathRate: number;
  minSlot: number;
  maxSlot: number;
  dist: number[];
  data: SimItemMasterDTO;
}

export interface SimAirbaseDTO {
  airbaseIndex: number;
  mode: number;
  battleTarget: number[];
  hasJet: boolean;
  isSeparate: boolean;
  reconCorr: number;
  reconCorrDefense: number;
  airPower: number;
  fullAirPower: number;
  items: SimItemDTO[];
  resultWave1: AirCalcResult;
  resultWave2: AirCalcResult;
  totalSupplyFuel: number;
  totalSupplyBauxite: number;
  totalUsedSteel: number;
}

export interface SimEnemyPlaneDTO {
  enemyIndex: number;
  item: SimItemDTO;
}

export interface SimEnemyFleetDTO {
  airPower: number;
  fullAirPower: number;
  airbaseAirPower: number;
  fullAirbaseAirPower: number;
  isUnion: boolean;
  hasPlane: boolean;
  isAirRaidCell: boolean;
  isAerialCombatCell: boolean;
  isSkipAerialCombatCell: boolean;
  isSurfaceCell: boolean;
  isAllSubmarine: boolean;
  isAswSupportCell: boolean;
  existUnknownEnemy: boolean;
  needSupply: boolean;
  noCutInStage2: ShootDownStatus[];
  mainPhaseNoCutInStage2: ShootDownStatus[];
  mainPhaseShootDownList: ShootDownInfo[];
  friendlyShootDownTableIndex: number;
  enemyCount: number;
  activeEnemyOriginalIndices: number[];
  allPlanes: SimEnemyPlaneDTO[];
}

export interface SimSupportFleetDTO {
  hasPlane: boolean;
  supportAirPower: number;
  enabledAswSupport: boolean;
  supportAswAirPower: number;
}

export interface SimMainFleetDTO {
  airPower: number;
  escortAirPower: number;
  isUnion: boolean;
  hasJet: boolean;
  hasPlane: boolean;
  hasMainPlane: boolean;
  shootDownTables: ShootDownInfo[][];
  shipCount: number;
  allPlanes: SimItemDTO[];
}

export interface NormalSimulationInput {
  mode: 'normal';
  maxCount: number;
  mainBattle: number;
  airbases: SimAirbaseDTO[];
  mainFleet: SimMainFleetDTO;
  supportFleets: SimSupportFleetDTO[];
  battles: SimEnemyFleetDTO[];
}

export interface DefenseSimulationInput {
  mode: 'defense';
  maxCount: number;
  cellType: number;
  defenseAirPower: number;
  highDefenseAirPower: number;
  enemyAirbaseAirPower: number;
  airbaseCount: number;
}

export interface SuperAirRaidSimulationInput {
  mode: 'superAirRaid';
  maxCount: number;
  airbaseCount: number;
  superHighDefenseAirPower: number;
  fullSuperHighDefenseAirPower: number;
  superHighAirRaidCoefficient: number;
  airbases: SimAirbaseDTO[];
  enemyAirbaseAirPower: number;
}

export type SimulationInput =
  | NormalSimulationInput
  | DefenseSimulationInput
  | SuperAirRaidSimulationInput;

export interface SimItemOutput {
  slotHistories?: number[];
  slotResult?: number;
  minSlot?: number;
  maxSlot?: number;
  deathRate: number;
  slotHistogram: number[];
  battleSlotHistograms?: number[][];
  dist?: number[];
}

export interface SimAirbaseOutput {
  airbaseIndex: number;
  resultWave1: AirCalcResult;
  resultWave2: AirCalcResult;
  totalSupplyFuel: number;
  totalSupplyBauxite: number;
  totalUsedSteel: number;
  items: SimItemOutput[];
}

export interface NormalSimulationOutput {
  mode: 'normal';
  maxCount: number;
  mainBattle: number;
  durationMs: number;
  airbases: SimAirbaseOutput[];
  fleetResults: AirCalcResult[];
  avgDownSlot: number;
  avgUsedSteels: number;
  fleetItems: SimItemOutput[];
  shipAllPlaneDeathRates: number[];
  battleEnemies: {
    items: SimItemOutput[];
    allPlaneDeathRates: number[];
  }[];
  supportFleets: {
    supportRates: number[];
    avgEnemySupportAirPower: number;
  }[][];
}

export interface DefenseSimulationOutput {
  mode: 'defense';
  maxCount: number;
  durationMs: number;
  clearSuperHighResults: boolean;
  result: AirCalcResult;
}

export interface SuperAirRaidSimulationOutput {
  mode: 'superAirRaid';
  maxCount: number;
  durationMs: number;
  results: AirCalcResult[];
}

export type SimulationOutput =
  | NormalSimulationOutput
  | DefenseSimulationOutput
  | SuperAirRaidSimulationOutput;

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function cloneResult(result?: AirCalcResult): AirCalcResult {
  const next = new AirCalcResult();
  if (result) {
    next.airState = { ...result.airState };
    next.airStateText = result.airStateText;
    next.airStateBarWidth = result.airStateBarWidth;
    next.mainAirStateBarWidth = result.mainAirStateBarWidth ?? result.airStateBarWidth;
    next.rates = result.rates.slice();
    next.supportRates = result.supportRates.slice();
    next.loopSumAirPower = result.loopSumAirPower;
    next.loopSumEscortAirPower = result.loopSumEscortAirPower ?? 0;
    next.loopSumEnemyAirPower = result.loopSumEnemyAirPower;
    next.loopSumEnemySupportAirPower = result.loopSumEnemySupportAirPower;
    next.avgAirPower = result.avgAirPower;
    next.avgEscortAirPower = result.avgEscortAirPower ?? 0;
    next.avgEnemyAirPower = result.avgEnemyAirPower;
    next.avgEnemySupportAirPower = result.avgEnemySupportAirPower;
    next.avgDownSlot = result.avgDownSlot;
    next.avgUsedSteels = result.avgUsedSteels;
    next.isUnknownEnemyAirPower = result.isUnknownEnemyAirPower;
  }
  return next;
}

function cloneShootDownStatusList(list: readonly ShootDownStatus[]): ShootDownStatus[] {
  return list.map((status) => ({
    antiAirWeightList: status.antiAirWeightList.slice(),
    rateDownList: status.rateDownList.slice(),
    fixDownList: status.fixDownList.slice(),
    minimumDownList: status.minimumDownList.slice(),
  }));
}

function cloneShootDownInfoList(list: readonly ShootDownInfo[]): ShootDownInfo[] {
  return list.map((info) => ({
    shootDownStatusList: cloneShootDownStatusList(info.shootDownStatusList),
    border: info.border,
    maxRange: info.maxRange,
  }));
}

function cloneItemDTO(item: Item): SimItemDTO {
  return {
    slot: item.slot,
    fullSlot: item.fullSlot,
    airPower: item.airPower,
    fullAirPower: item.fullAirPower,
    defenseAirPower: item.defenseAirPower,
    fullDefenseAirPower: item.fullDefenseAirPower,
    calculatedAirPower: item.getCalculatedAirPowerTable().slice(),
    calculatedDefenseAirPower: item.getCalculatedDefenseAirPowerTable().slice(),
    needRecord: item.needRecord,
    isEscortItem: item.isEscortItem,
    disabledItem: item.disabledItem,
    parentIndex: item.parentIndex,
    slotHistories: [],
    slotResult: 0,
    deathRate: 0,
    minSlot: item.fullSlot,
    maxSlot: 0,
    dist: [],
    data: {
      id: item.data.id,
      isJet: item.data.isJet,
      isHeavyJet: item.data.isHeavyJet,
      isFighter: item.data.isFighter,
      isRecon: item.data.isRecon,
      isAttacker: item.data.isAttacker,
      isAswPlane: item.data.isAswPlane,
      isAswBomber1: item.data.isAswBomber1,
      isAswBomber2: item.data.isAswBomber2,
      isABAttacker: item.data.isABAttacker,
      avoidId: item.data.avoidId,
      cost: item.data.cost,
    },
  };
}

function cloneAirbaseDTO(airbase: Airbase, airbaseIndex: number): SimAirbaseDTO {
  return {
    airbaseIndex,
    mode: airbase.mode,
    battleTarget: airbase.battleTarget.slice(),
    hasJet: airbase.hasJet,
    isSeparate: airbase.isSeparate,
    reconCorr: airbase.reconCorr,
    reconCorrDefense: airbase.reconCorrDefense,
    airPower: airbase.airPower,
    fullAirPower: airbase.fullAirPower,
    items: airbase.items.map(cloneItemDTO),
    resultWave1: new AirCalcResult(),
    resultWave2: new AirCalcResult(),
    totalSupplyFuel: 0,
    totalSupplyBauxite: 0,
    totalUsedSteel: 0,
  };
}

function createHistogram(fullSlot: number): number[] {
  const len = Math.max(0, Math.floor(fullSlot)) + 1;
  return new Array<number>(len).fill(0);
}

function recordHistogram(hist: number[], slot: number): void {
  const maxIdx = hist.length - 1;
  const clamped = slot <= 0 ? 0 : (slot >= maxIdx ? maxIdx : slot);
  hist[clamped] += 1;
}

function roundDeathRate(rawCount: number, maxCount: number): number {
  const rate = (100 * rawCount) / maxCount;
  return rate >= 1 ? Math.round(rate) : Math.ceil(10 * rate) / 10;
}

function buildFriendlyShootDownList(
  fleet: Fleet,
  enabledShips: Ship[],
  formationValue: number,
  isUnion: boolean,
  isAirRaid: boolean,
): ShootDownInfo[] {
  if (formationValue === fleet.formation) {
    if (isAirRaid) {
      return cloneShootDownInfoList(isUnion ? fleet.unionShootDownListAirRaid : fleet.shootDownListAirRaid);
    }
    return cloneShootDownInfoList(isUnion ? fleet.unionShootDownList : fleet.shootDownList);
  }

  const formation = Const.FORMATIONS.find((v) => v.value === formationValue);
  const table: ShootDownInfo[] = [];
  let sum = 1;
  let border = 0;
  for (let i = 0; i < fleet.allAntiAirCutIn.length; i += 1) {
    const cutIn = fleet.allAntiAirCutIn[i];
    const rate = sum * cutIn.rate;
    sum -= rate;
    border += rate;
    table.push(new ShootDownInfo(enabledShips, false, isUnion, cutIn, border, formation, isAirRaid));
  }
  table.push(new ShootDownInfo(enabledShips, false, isUnion, new AntiAirCutIn(), 1, formation, isAirRaid));
  return table;
}

/**
 * CalcManager から計算に必要な最小限のプレーン DTO を抽出する（Worker 転送互換）
 */
export function extractSimulationInput(manager: CalcManager, maxCount = 10000): SimulationInput {
  const count = Math.max(1, Math.floor(maxCount));
  manager.isDefense = manager.airbaseInfo.isDefense;
  manager.mainBattle = manager.mainBattle < 0 ? 0 : manager.mainBattle;

  if (manager.isDefense) {
    const enemy = manager.battleInfo.airRaidFleet;
    if (enemy.cellType === CELL_TYPE.SUPER_HIGH_AIR_RAID) {
      return {
        mode: 'superAirRaid',
        maxCount: count,
        airbaseCount: manager.airbaseInfo.airbases.length,
        superHighDefenseAirPower: manager.airbaseInfo.superHighDefenseAirPower,
        fullSuperHighDefenseAirPower: manager.airbaseInfo.fullSuperHighDefenseAirPower,
        superHighAirRaidCoefficient: manager.airbaseInfo.superHighAirRaidCoefficient,
        airbases: manager.airbaseInfo.airbases.map((ab, idx) => cloneAirbaseDTO(ab, idx)),
        enemyAirbaseAirPower: enemy.airbaseAirPower,
      };
    }
    return {
      mode: 'defense',
      maxCount: count,
      cellType: enemy.cellType,
      defenseAirPower: manager.airbaseInfo.defenseAirPower,
      highDefenseAirPower: manager.airbaseInfo.highDefenseAirPower,
      enemyAirbaseAirPower: enemy.airbaseAirPower,
      airbaseCount: manager.airbaseInfo.airbases.length,
    };
  }

  // 基地タゲの昇順化（既存 CalcManager.calculate と同一）
  for (let i = 0; i < manager.airbaseInfo.airbases.length; i += 1) {
    manager.airbaseInfo.airbases[i].battleTarget.sort((a, b) => a - b);
  }

  const airbases: SimAirbaseDTO[] = [];
  for (let i = 0; i < manager.airbaseInfo.airbases.length; i += 1) {
    const ab = manager.airbaseInfo.airbases[i];
    if (ab.mode === AB_MODE.BATTLE && ab.items.some((item) => item.data.id > 0)) {
      airbases.push(cloneAirbaseDTO(ab, i));
    }
  }

  const { fleetInfo } = manager;
  let fleet: Fleet = fleetInfo.fleets[fleetInfo.mainFleetIndex];
  if (fleetInfo.isUnion && fleetInfo.mainFleetIndex <= 1 && fleetInfo.unionFleet) {
    fleet = fleetInfo.unionFleet;
  }

  const enabledShips = fleet.ships.filter((v) => v.isActive && !v.isEmpty);
  const shootDownTables: ShootDownInfo[][] = [];
  const tableIndexMap = new Map<string, number>();

  const battles: SimEnemyFleetDTO[] = manager.battleInfo.fleets.map((enemyFleet) => {
    const activeEnemyOriginalIndices: number[] = [];
    for (let i = 0; i < enemyFleet.enemies.length; i += 1) {
      if (enemyFleet.enemies[i].data.id) {
        activeEnemyOriginalIndices.push(i);
      }
    }

    let friendlyShootDownTableIndex = -1;
    if (enemyFleet.allPlanes.length > 0) {
      const isUnion = enemyFleet.isUnion || fleet.isUnion;
      const isAirRaid = enemyFleet.isAirRaidCell;
      const formationValue = enemyFleet.mainFleetFormation;
      const cacheKey = `${formationValue}_${isUnion ? 1 : 0}_${isAirRaid ? 1 : 0}`;
      const cached = tableIndexMap.get(cacheKey);
      if (cached !== undefined) {
        friendlyShootDownTableIndex = cached;
      } else {
        friendlyShootDownTableIndex = shootDownTables.length;
        shootDownTables.push(
          buildFriendlyShootDownList(fleet, enabledShips, formationValue, isUnion, isAirRaid),
        );
        tableIndexMap.set(cacheKey, friendlyShootDownTableIndex);
      }
    }

    return {
      airPower: enemyFleet.airPower,
      fullAirPower: enemyFleet.fullAirPower,
      airbaseAirPower: enemyFleet.airbaseAirPower,
      fullAirbaseAirPower: enemyFleet.fullAirbaseAirPower,
      isUnion: enemyFleet.isUnion,
      hasPlane: enemyFleet.hasPlane,
      isAirRaidCell: enemyFleet.isAirRaidCell,
      isAerialCombatCell: enemyFleet.isAerialCombatCell,
      isSkipAerialCombatCell: enemyFleet.isSkipAerialCombatCell,
      isSurfaceCell: enemyFleet.isSurfaceCell,
      isAllSubmarine: enemyFleet.isAllSubmarine,
      isAswSupportCell: enemyFleet.isAswSupportCell,
      existUnknownEnemy: enemyFleet.existUnknownEnemy,
      needSupply: false,
      noCutInStage2: cloneShootDownStatusList(enemyFleet.noCutInStage2),
      mainPhaseNoCutInStage2: cloneShootDownStatusList(enemyFleet.mainPhaseNoCutInStage2),
      mainPhaseShootDownList: cloneShootDownInfoList(enemyFleet.mainPhaseShootDownList),
      friendlyShootDownTableIndex,
      enemyCount: enemyFleet.enemies.length,
      activeEnemyOriginalIndices,
      allPlanes: enemyFleet.allPlanes.map((p) => ({
        enemyIndex: p.enemyIndex,
        item: cloneItemDTO(p.item),
      })),
    };
  });

  const maxBattleIndex = Math.max(0, battles.length - 1);
  const mainBattle = Math.min(manager.mainBattle, maxBattleIndex);

  return {
    mode: 'normal',
    maxCount: count,
    mainBattle,
    airbases,
    mainFleet: {
      airPower: fleet.airPower,
      escortAirPower: fleet.escortAirPower,
      isUnion: fleet.isUnion,
      hasJet: fleet.hasJet,
      hasPlane: fleet.hasPlane,
      hasMainPlane: fleet.hasMainPlane,
      shootDownTables,
      shipCount: fleet.ships.length,
      allPlanes: fleet.allPlanes.map(cloneItemDTO),
    },
    supportFleets: fleetInfo.fleets.map((f) => ({
      hasPlane: f.hasPlane,
      supportAirPower: f.supportAirPower,
      enabledAswSupport: f.enabledAswSupport,
      supportAswAirPower: f.supportAswAirPower,
    })),
    battles,
  };
}

function runNormalSimulation(input: NormalSimulationInput): NormalSimulationOutput {
  const start = nowMs();
  const { maxCount, mainBattle, airbases, mainFleet, supportFleets, battles } = input;
  const battleCount = battles.length;

  const fullAirPower = mainFleet.airPower;
  const fullEscortAirPower = mainFleet.escortAirPower;

  // ホットループ用ワーク構造体
  const fleetResults: AirCalcResult[] = [];
  for (let j = 0; j < battleCount; j += 1) {
    fleetResults.push(new AirCalcResult());
  }

  const supportResults: AirCalcResult[][] = supportFleets.map(() => {
    const arr: AirCalcResult[] = [];
    for (let j = 0; j < battleCount; j += 1) {
      arr.push(new AirCalcResult());
    }
    return arr;
  });

  const emptyTable: ShootDownInfo[] = [];
  const fleetRuntime = {
    ...mainFleet,
    shootDownList: emptyTable,
    unionShootDownList: emptyTable,
    shootDownListAirRaid: emptyTable,
    unionShootDownListAirRaid: emptyTable,
    results: fleetResults,
  };
  const supportRuntime = supportFleets.map((f, idx) => ({
    ...f,
    results: supportResults[idx],
  }));
  const hasSupportAir = supportFleets.some((f) => f.hasPlane);
  const battleShootDownTables: (ShootDownInfo[] | null)[] = battles.map((ef) => (
    ef.friendlyShootDownTableIndex >= 0
      ? (mainFleet.shootDownTables[ef.friendlyShootDownTableIndex] ?? null)
      : null
  ));

  // 艦載機履歴・ヒストグラム初期化
  const fleetHistograms: number[][] = new Array(mainFleet.allPlanes.length);
  for (let i = 0; i < mainFleet.allPlanes.length; i += 1) {
    const item = mainFleet.allPlanes[i];
    item.slotHistories = new Array<number>(battleCount).fill(0);
    item.slotResult = 0;
    item.deathRate = 0;
    item.minSlot = item.fullSlot;
    item.maxSlot = 0;
    fleetHistograms[i] = createHistogram(item.fullSlot);
  }
  const fleetHistogramsByBattle: number[][][] = Array.from(
    { length: battleCount },
    () => mainFleet.allPlanes.map((item) => createHistogram(item.fullSlot)),
  );

  const airbaseHistograms: number[][][] = airbases.map((ab) => {
    ab.resultWave1 = new AirCalcResult();
    ab.resultWave2 = new AirCalcResult();
    ab.totalSupplyFuel = 0;
    ab.totalSupplyBauxite = 0;
    ab.totalUsedSteel = 0;
    return ab.items.map((item) => {
      item.deathRate = 0;
      return createHistogram(item.fullSlot);
    });
  });

  // 事前インデックス化 1：自艦隊各艦の攻撃機インデックス配列
  const shipAttackerIndices: number[][] = new Array(mainFleet.shipCount);
  const shipAllPlaneDeathCounts = new Array<number>(mainFleet.shipCount).fill(0);
  for (let i = 0; i < mainFleet.shipCount; i += 1) {
    const indices: number[] = [];
    for (let j = 0; j < mainFleet.allPlanes.length; j += 1) {
      const plane = mainFleet.allPlanes[j];
      if (plane.data.isAttacker && !plane.data.isAswPlane && plane.parentIndex === i) {
        indices.push(j);
      }
    }
    shipAttackerIndices[i] = indices;
  }

  // 事前インデックス化 2：各戦闘の敵艦攻撃機インデックス配列 & 棒立ちカウント & ヒストグラム
  const enemyDeathCountsByBattle: number[][] = [];
  const enemyAttackerIndicesByBattle: { origIdx: number; planeIndices: number[] }[][] = [];
  const enemyHistogramsByBattle: number[][][] = battles.map(
    (enemyFleet) => enemyFleet.allPlanes.map((p) => createHistogram(p.item.fullSlot)),
  );

  for (let b = 0; b < battleCount; b += 1) {
    const enemyFleet = battles[b];
    for (let j = 0; j < enemyFleet.allPlanes.length; j += 1) {
      enemyFleet.allPlanes[j].item.slotResult = 0;
      enemyFleet.allPlanes[j].item.deathRate = 0;
    }
    enemyDeathCountsByBattle.push(new Array<number>(enemyFleet.enemyCount).fill(0));

    const activeList: { origIdx: number; planeIndices: number[] }[] = [];
    for (let activePos = 0; activePos < enemyFleet.activeEnemyOriginalIndices.length; activePos += 1) {
      const origIdx = enemyFleet.activeEnemyOriginalIndices[activePos];
      const planeIndices: number[] = [];
      for (let p = 0; p < enemyFleet.allPlanes.length; p += 1) {
        const ep = enemyFleet.allPlanes[p];
        if (ep.enemyIndex === activePos && ep.item.data.isAttacker) {
          planeIndices.push(p);
        }
      }
      if (planeIndices.length > 0) {
        activeList.push({ origIdx, planeIndices });
      }
    }
    enemyAttackerIndicesByBattle.push(activeList);
  }

  let sumDownSlot = 0;
  let sumUsedSteels = 0;

  // 本計算ループ（全戦闘分の敵撃墜・支援・ヒストグラムを一括計算）
  for (let count = 0; count < maxCount; count += 1) {
    for (let battle = 0; battle < battleCount; battle += 1) {
      const enemyFleet = battles[battle];
      const battleTable = battleShootDownTables[battle];

      Calculator.calculateAirbasePhase(
        airbases as unknown as Airbase[],
        enemyFleet as unknown as EnemyFleet,
        battle,
      );

      sumUsedSteels += Calculator.shootDownFleetJet(
        fleetRuntime as unknown as Fleet,
        enemyFleet as unknown as EnemyFleet,
      );

      if (battleTable) {
        fleetRuntime.shootDownList = battleTable;
        fleetRuntime.unionShootDownList = battleTable;
        fleetRuntime.shootDownListAirRaid = battleTable;
        fleetRuntime.unionShootDownListAirRaid = battleTable;
      }

      Calculator.calculateMainPhase(
        fleetRuntime as unknown as Fleet,
        enemyFleet as unknown as EnemyFleet,
        battle,
        battleTable !== null,
      );

      if (enemyFleet.isAerialCombatCell) {
        Calculator.calculateAerialCombatCellPhase(
          fleetRuntime as unknown as Fleet,
          enemyFleet as unknown as EnemyFleet,
        );
      }

      const battleFleetHistograms = fleetHistogramsByBattle[battle];
      for (let i = 0; i < mainFleet.allPlanes.length; i += 1) {
        recordHistogram(battleFleetHistograms[i], mainFleet.allPlanes[i].slot);
      }

      if (hasSupportAir) {
        Calculator.calculateAerialSupportPhase(
          supportRuntime as unknown as Fleet[],
          enemyFleet as unknown as EnemyFleet,
          battle,
        );
      }

      if (enemyFleet.needSupply) {
        const activeAttackers = enemyAttackerIndicesByBattle[battle];
        const enemyDeathCounts = enemyDeathCountsByBattle[battle];
        const allEnemyPlanes = enemyFleet.allPlanes;
        const battleHistograms = enemyHistogramsByBattle[battle];
        for (let i = 0; i < activeAttackers.length; i += 1) {
          const entry = activeAttackers[i];
          const pIndices = entry.planeIndices;
          let allDead = true;
          for (let k = 0; k < pIndices.length; k += 1) {
            if (allEnemyPlanes[pIndices[k]].item.slot) {
              allDead = false;
              break;
            }
          }
          if (allDead) {
            enemyDeathCounts[entry.origIdx] += 1;
          }
        }

        for (let i = 0; i < allEnemyPlanes.length; i += 1) {
          const item = allEnemyPlanes[i].item;
          item.slotResult += item.slot;
          item.deathRate += item.slot ? 0 : 1;
          recordHistogram(battleHistograms[i], item.slot);
          Item.supply(item as unknown as Item);
        }
        enemyFleet.airPower = enemyFleet.fullAirPower;
        enemyFleet.airbaseAirPower = enemyFleet.fullAirbaseAirPower;
        enemyFleet.needSupply = false;
      }
    }

    // 基地航空隊の補給とヒストグラム記録
    for (let i = 0; i < airbases.length; i += 1) {
      const ab = airbases[i];
      const hists = airbaseHistograms[i];
      for (let j = 0; j < ab.items.length; j += 1) {
        recordHistogram(hists[j], ab.items[j].slot);
      }
      Airbase.supply(ab as unknown as Airbase);
    }

    // 自艦隊の棒立ち判定（事前インデックス利用）
    const fleetPlanes = mainFleet.allPlanes;
    for (let i = 0; i < shipAttackerIndices.length; i += 1) {
      const pIndices = shipAttackerIndices[i];
      if (pIndices.length === 0) continue;
      let allDead = true;
      for (let k = 0; k < pIndices.length; k += 1) {
        if (fleetPlanes[pIndices[k]].slot !== 0) {
          allDead = false;
          break;
        }
      }
      if (allDead) {
        shipAllPlaneDeathCounts[i] += 1;
      }
    }

    // 自艦隊艦載機の統計記録と補給
    for (let i = 0; i < fleetPlanes.length; i += 1) {
      const item = fleetPlanes[i];
      item.slotResult += item.slot;
      item.deathRate += item.slot === 0 ? 1 : 0;
      if (item.slot < item.minSlot) item.minSlot = item.slot;
      if (item.slot > item.maxSlot) item.maxSlot = item.slot;
      sumDownSlot += item.fullSlot - item.slot;
      recordHistogram(fleetHistograms[i], item.slot);
      Item.supply(item as unknown as Item);
    }
    fleetRuntime.airPower = fullAirPower;
    fleetRuntime.escortAirPower = fullEscortAirPower;
  }

  // 基地航空隊出力整形
  const airbaseOutputs: SimAirbaseOutput[] = airbases.map((lb, i) => {
    AirCalcResult.formatResult(lb.resultWave1, maxCount);
    AirCalcResult.formatResult(lb.resultWave2, maxCount);
    return {
      airbaseIndex: lb.airbaseIndex,
      resultWave1: lb.resultWave1,
      resultWave2: lb.resultWave2,
      totalSupplyFuel: Math.round(lb.totalSupplyFuel / maxCount),
      totalSupplyBauxite: Math.round(lb.totalSupplyBauxite / maxCount),
      totalUsedSteel: Math.round(lb.totalUsedSteel / maxCount),
      items: lb.items.map((lbItem, j) => ({
        deathRate: roundDeathRate(lbItem.deathRate, maxCount),
        slotHistogram: airbaseHistograms[i][j],
        dist: lbItem.needRecord ? lbItem.dist.slice() : undefined,
      })),
    };
  });

  // 本隊出力整形
  for (let i = 0; i < battleCount; i += 1) {
    AirCalcResult.formatResult(fleetResults[i], maxCount);
    fleetResults[i].isUnknownEnemyAirPower = battles[i].existUnknownEnemy;
  }

  const fleetItemOutputs: SimItemOutput[] = mainFleet.allPlanes.map((item, i) => ({
    slotHistories: item.slotHistories.map((v) => Math.round(v / maxCount)),
    slotResult: Math.round(item.slotResult / maxCount),
    minSlot: item.minSlot,
    maxSlot: item.maxSlot,
    deathRate: roundDeathRate(item.deathRate, maxCount),
    slotHistogram: fleetHistograms[i],
    battleSlotHistograms: fleetHistogramsByBattle.map((battleHists) => battleHists[i]),
    dist: item.needRecord ? item.dist.slice() : undefined,
  }));

  const shipAllPlaneDeathRates = shipAllPlaneDeathCounts.map((c) => roundDeathRate(c, maxCount));

  // 敵出力整形（全戦闘分）
  const battleEnemies = battles.map((enemyFleet, b) => ({
    items: enemyFleet.allPlanes.map((ep, i) => ({
      slotResult: Math.round(ep.item.slotResult / maxCount),
      deathRate: (100 * ep.item.deathRate) / maxCount,
      slotHistogram: enemyHistogramsByBattle[b][i],
      dist: ep.item.needRecord ? ep.item.dist.slice() : undefined,
    })),
    allPlaneDeathRates: (enemyDeathCountsByBattle[b] ?? []).map(
      (c) => Math.floor(((1000 * c) / maxCount) / 10),
    ),
  }));

  // 支援出力整形（全艦隊×全戦闘分）
  const supportOutputs = supportResults.map((resArr) => resArr.map((res) => ({
    supportRates: res.supportRates.map((v) => (100 * v) / maxCount),
    avgEnemySupportAirPower: res.loopSumEnemySupportAirPower / maxCount,
  })));

  return {
    mode: 'normal',
    maxCount,
    mainBattle,
    durationMs: nowMs() - start,
    airbases: airbaseOutputs,
    fleetResults,
    avgDownSlot: sumDownSlot / maxCount,
    avgUsedSteels: sumUsedSteels / maxCount,
    fleetItems: fleetItemOutputs,
    shipAllPlaneDeathRates,
    battleEnemies,
    supportFleets: supportOutputs,
  };
}

function runDefenseSimulation(input: DefenseSimulationInput): DefenseSimulationOutput {
  const start = nowMs();
  const enemyAirPower = input.enemyAirbaseAirPower;
  const [b0, b1, b2, b3] = CommonCalc.getAirStatusBorder(enemyAirPower);
  const airPower = input.cellType === CELL_TYPE.HIGH_AIR_RAID
    ? input.highDefenseAirPower
    : input.defenseAirPower;

  const result = new AirCalcResult();
  result.loopSumAirPower = airPower;
  result.loopSumEnemyAirPower = enemyAirPower;

  if (enemyAirPower <= 0) {
    result.rates[0] = 1;
  } else if (airPower >= b0) {
    result.rates[AIR_STATE.KAKUHO] = 1;
  } else if (airPower >= b1) {
    result.rates[AIR_STATE.YUSEI] = 1;
  } else if (airPower >= b2) {
    result.rates[AIR_STATE.KINKO] = 1;
  } else if (airPower >= b3) {
    result.rates[AIR_STATE.RESSEI] = 1;
  } else {
    result.rates[AIR_STATE.SOSHITSU] = 1;
  }

  AirCalcResult.formatResult(result, 1);

  return {
    mode: 'defense',
    maxCount: input.maxCount,
    durationMs: nowMs() - start,
    clearSuperHighResults: input.cellType === CELL_TYPE.HIGH_AIR_RAID,
    result,
  };
}

function runSuperAirRaidSimulation(input: SuperAirRaidSimulationInput): SuperAirRaidSimulationOutput {
  const start = nowMs();
  const { maxCount } = input;
  const airbaseRuntime = {
    airbases: input.airbases,
    superHighDefenseAirPower: input.superHighDefenseAirPower,
    fullSuperHighDefenseAirPower: input.fullSuperHighDefenseAirPower,
    superHighAirRaidCoefficient: input.superHighAirRaidCoefficient,
  };
  const enemyRuntime = {
    airbaseAirPower: input.enemyAirbaseAirPower,
  };

  const wave1result = new AirCalcResult();
  const wave2result = new AirCalcResult();
  const wave3result = new AirCalcResult();

  for (let count = 0; count < maxCount; count += 1) {
    Calculator.calculateSuperAirRaid(
      airbaseRuntime as unknown as import('../airbase/airbaseInfo').default,
      enemyRuntime as unknown as EnemyFleet,
      wave1result,
    );
    Calculator.calculateSuperAirRaid(
      airbaseRuntime as unknown as import('../airbase/airbaseInfo').default,
      enemyRuntime as unknown as EnemyFleet,
      wave2result,
    );
    Calculator.calculateSuperAirRaid(
      airbaseRuntime as unknown as import('../airbase/airbaseInfo').default,
      enemyRuntime as unknown as EnemyFleet,
      wave3result,
    );

    for (let i = 0; i < airbaseRuntime.airbases.length; i += 1) {
      Airbase.supply(airbaseRuntime.airbases[i] as unknown as Airbase);
    }
    airbaseRuntime.superHighDefenseAirPower = airbaseRuntime.fullSuperHighDefenseAirPower;
  }

  AirCalcResult.formatResult(wave1result, maxCount);
  AirCalcResult.formatResult(wave2result, maxCount);
  AirCalcResult.formatResult(wave3result, maxCount);

  return {
    mode: 'superAirRaid',
    maxCount,
    durationMs: nowMs() - start,
    results: [wave1result, wave2result, wave3result],
  };
}

/**
 * 純粋なシミュレーション実行関数（Node.js / Web Worker 両対応）
 */
export function runAirCalcSimulation(input: SimulationInput): SimulationOutput {
  if (input.mode === 'defense') {
    return runDefenseSimulation(input);
  }
  if (input.mode === 'superAirRaid') {
    return runSuperAirRaidSimulation(input);
  }
  return runNormalSimulation(input);
}

/**
 * シミュレーション結果を元の CalcManager インスタンスへ書き戻す
 */
export function applySimulationOutput(manager: CalcManager, output: SimulationOutput): void {
  if (output.mode === 'defense') {
    const lb = manager.airbaseInfo;
    if (output.clearSuperHighResults) {
      lb.superHighAirRaidResults = [];
    }
    const result = cloneResult(output.result);
    for (let i = 0; i < lb.airbases.length; i += 1) {
      lb.airbases[i].resultWave1 = result;
      lb.airbases[i].resultWave2 = result;
    }
    return;
  }

  if (output.mode === 'superAirRaid') {
    manager.airbaseInfo.superHighAirRaidResults = output.results.map(cloneResult);
    return;
  }

  // 基地航空隊結果の書き戻し
  for (let i = 0; i < output.airbases.length; i += 1) {
    const abOut = output.airbases[i];
    const displayAirbase = manager.airbaseInfo.airbases[abOut.airbaseIndex];
    if (!displayAirbase) continue;

    displayAirbase.resultWave1 = cloneResult(abOut.resultWave1);
    displayAirbase.resultWave2 = cloneResult(abOut.resultWave2);
    displayAirbase.totalSupplyFuel = abOut.totalSupplyFuel;
    displayAirbase.totalSupplyBauxite = abOut.totalSupplyBauxite;
    displayAirbase.totalUsedSteel = abOut.totalUsedSteel;

    for (let j = 0; j < abOut.items.length; j += 1) {
      const item = displayAirbase.items[j];
      const itemOut = abOut.items[j];
      if (!item || !itemOut) continue;
      item.deathRate = itemOut.deathRate;
      item.slotHistogram = itemOut.slotHistogram.slice();
      if (itemOut.dist) {
        item.dist = itemOut.dist.slice();
        item.needRecord = false;
      }
    }
  }

  // 本隊結果の書き戻し
  const { mainFleet } = manager.fleetInfo;
  const formattedResults = output.fleetResults.map((res) => {
    const next = cloneResult(res);
    next.avgDownSlot = output.avgDownSlot;
    next.avgUsedSteels = output.avgUsedSteels;
    return next;
  });
  const activeBattle = formattedResults.length > 0
    ? Math.max(0, Math.min(manager.mainBattle, formattedResults.length - 1))
    : 0;
  mainFleet.results = formattedResults;
  mainFleet.mainResult = formattedResults[activeBattle] ?? new AirCalcResult();

  for (let i = 0; i < output.fleetItems.length; i += 1) {
    const mainItem = mainFleet.allPlanes[i];
    const itemOut = output.fleetItems[i];
    if (!mainItem || !itemOut) continue;
    mainItem.slotHistories = itemOut.slotHistories ? itemOut.slotHistories.slice() : [];
    mainItem.slotResult = itemOut.slotResult ?? 0;
    mainItem.minSlot = itemOut.minSlot ?? 0;
    mainItem.maxSlot = itemOut.maxSlot ?? 0;
    mainItem.deathRate = itemOut.deathRate;
    mainItem.slotHistogram = itemOut.slotHistogram.slice();
    mainItem.battleSlotHistograms = itemOut.battleSlotHistograms
      ? itemOut.battleSlotHistograms.map((h) => h.slice())
      : [];
    if (itemOut.dist) {
      mainItem.dist = itemOut.dist.slice();
      mainItem.needRecord = false;
    }
  }

  for (let i = 0; i < mainFleet.ships.length; i += 1) {
    mainFleet.ships[i].allPlaneDeathRate = output.shipAllPlaneDeathRates[i] ?? 0;
  }

  // 敵結果の書き戻し（全戦闘分）
  for (let b = 0; b < output.battleEnemies.length; b += 1) {
    const enemyFleet = manager.battleInfo.fleets[b];
    const enemyOut = output.battleEnemies[b];
    if (!enemyFleet || !enemyOut) continue;

    for (let i = 0; i < enemyOut.items.length; i += 1) {
      const enemyItem = enemyFleet.allPlanes[i]?.item;
      const itemOut = enemyOut.items[i];
      if (!enemyItem || !itemOut) continue;
      enemyItem.slotResult = itemOut.slotResult ?? 0;
      enemyItem.deathRate = itemOut.deathRate;
      enemyItem.slotHistogram = itemOut.slotHistogram.slice();
      if (itemOut.dist) {
        enemyItem.dist = itemOut.dist.slice();
        enemyItem.needRecord = false;
      }
    }

    for (let i = 0; i < enemyFleet.enemies.length; i += 1) {
      enemyFleet.enemies[i].allPlaneDeathRate = enemyOut.allPlaneDeathRates[i] ?? 0;
    }
  }

  // 支援艦隊結果の書き戻し（全艦隊×全戦闘分）
  for (let i = 0; i < output.supportFleets.length; i += 1) {
    const fleet = manager.fleetInfo.fleets[i];
    const supArr = output.supportFleets[i];
    if (!fleet || !supArr) continue;
    if (!Array.isArray(fleet.results)) {
      fleet.results = [];
    }
    while (fleet.results.length < supArr.length) {
      fleet.results.push(new AirCalcResult());
    }
    if (fleet !== mainFleet && fleet.results.length > supArr.length) {
      fleet.results.length = supArr.length;
    }
    for (let b = 0; b < supArr.length; b += 1) {
      const supOut = supArr[b];
      if (!supOut) continue;
      fleet.results[b].supportRates = supOut.supportRates.slice();
      fleet.results[b].avgEnemySupportAirPower = supOut.avgEnemySupportAirPower;
    }
  }
}
