import max from 'lodash/max';
import mean from 'lodash/mean';
import min from 'lodash/min';
import sum from 'lodash/sum';
import Const from '@/classes/const';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';

export type RemodelItemKind = 'blueprint' | 'actionReport' | 'catapult';

export interface ShipAnalyticsKpi {
  allShipCount: number;
  allMarriageCount: number;
  allExSlotCount: number;
  totalHPImprovement: number;
  totalASWImprovement: number;
  totalLuckImprovement: number;
  maruyuRank: number;
  totalBluePrintsPlan: number;
  totalActionReportsPlan: number;
  totalCatapultsPlan: number;
  totalBluePrints: number;
  totalActionReports: number;
  totalCatapults: number;
}

export interface ShipTypeAnalyticsRow {
  name: string;
  count: number;
  maxLevel: number;
  minLevel: number;
  midLevel: number;
  avgLevel: string;
  sumExp: number;
  avgExp: number;
  expRate: number;
  isTotal?: boolean;
}

export interface ExpRankRow {
  rank: number;
  id: number;
  name: string;
  master?: ShipMaster;
  exp: number;
  rate: string;
}

export interface ShipAnalyticsStackedDataset {
  label: string;
  data: number[];
}

export interface ShipAnalyticsResult {
  kpi: ShipAnalyticsKpi;
  summaryRows: ShipTypeAnalyticsRow[];
  expRankRows: ExpRankRow[];
  radarLabels: string[];
  radarMax: number[];
  radarMin: number[];
  radarMid: number[];
  radarAvg: number[];
  stackedLabels: string[];
  stackedDatasets: ShipAnalyticsStackedDataset[];
}

export interface RemodelPlanDetail {
  base: ShipMaster;
  next: ShipMaster;
  requireEXP: number;
  blueprints: number;
  actionReports: number;
  catapults: number;
}

export interface RemodelPlanShipRow {
  master: ShipMaster;
  stock: ShipStock;
  blueprints: number;
  actionReports: number;
  catapults: number;
  details: RemodelPlanDetail[];
}

export function getMedianValue(values: readonly number[]): number {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[half]
    : Math.floor((sorted[half - 1] + sorted[half]) / 2);
}

export function buildLevelBucketLabels(maxLevel: number = Const.MAX_LEVEL): string[] {
  const labels: string[] = [];
  const iMax = Math.floor(maxLevel / 10);
  for (let i = iMax; i > 0; i -= 1) {
    labels.push(`${i * 10}～`);
  }
  labels.push('1～');
  return labels;
}

export interface BuildShipAnalyticsParams {
  allShips: readonly ShipMaster[];
  shipStock: readonly ShipStock[];
  levelRange: readonly [number, number];
  maxLevel?: number;
  translateType?: (typeName: string) => string;
  totalLabel: string;
}

export function buildShipAnalytics(params: BuildShipAnalyticsParams): ShipAnalyticsResult {
  const {
    allShips,
    shipStock,
    levelRange,
    maxLevel = Const.MAX_LEVEL,
    translateType,
    totalLabel,
  } = params;

  const [minLv, maxLv] = levelRange;
  const masterById = new Map<number, ShipMaster>();
  const versionsByOriginalId = new Map<number, ShipMaster[]>();

  for (let i = 0; i < allShips.length; i += 1) {
    const s = allShips[i];
    masterById.set(s.id, s);
    if (s.originalId) {
      const bucket = versionsByOriginalId.get(s.originalId);
      if (bucket) {
        bucket.push(s);
      } else {
        versionsByOriginalId.set(s.originalId, [s]);
      }
    }
  }

  const types = Const.SHIP_TYPES_ALT2;
  const bucketCount = Math.floor(maxLevel / 10) + 1;

  const rawRows: {
    name: string;
    count: number;
    maxLevel: number;
    minLevel: number;
    midLevel: number;
    avgLevel: number;
    sumExp: number;
    avgExp: number;
  }[] = [];

  const radarLabels: string[] = [];
  const radarMax: number[] = [];
  const radarMin: number[] = [];
  const radarMid: number[] = [];
  const radarAvg: number[] = [];
  const stackedDatasets: ShipAnalyticsStackedDataset[] = [];

  let allExp = 0;
  let allLevels: number[] = [];
  let marriageCount = 0;
  let exSlotCount = 0;
  let totalHPImprovement = 0;
  let totalASWImprovement = 0;
  let totalLuckImprovement = 0;
  let maruyuCount = 0;
  let totalBluePrintsPlan = 0;
  let totalActionReportsPlan = 0;
  let totalCatapultsPlan = 0;
  let totalBluePrints = 0;
  let totalActionReports = 0;
  let totalCatapults = 0;

  const expRankMap = new Map<number, number>();

  for (let i = 0; i < types.length; i += 1) {
    const type = types[i];
    const typeName = translateType ? translateType(type.text) : type.text;
    radarLabels.push(typeName);

    const typeIdSet = new Set(type.types);
    const bucketData = new Array<number>(bucketCount).fill(0);

    const levels: number[] = [];
    const exps: number[] = [];

    for (let j = 0; j < shipStock.length; j += 1) {
      const stock = shipStock[j];
      if (stock.level < minLv || stock.level > maxLv) continue;
      const master = masterById.get(stock.id);
      if (!master || !typeIdSet.has(master.type)) continue;

      levels.push(stock.level);
      exps.push(stock.exp);

      marriageCount += stock.level > 99 ? 1 : 0;
      exSlotCount += stock.releaseExpand ? 1 : 0;
      totalHPImprovement += stock.improvement.hp;
      totalASWImprovement += stock.improvement.asw;
      totalLuckImprovement += stock.improvement.luck;
      maruyuCount += stock.id === 163 || stock.id === 402 ? 1 : 0;

      const bucketIdx = Math.max(0, Math.min(bucketCount - 1, bucketCount - 1 - Math.floor(stock.level / 10)));
      bucketData[bucketIdx] += 1;

      const orgId = master.originalId;
      if (orgId) {
        expRankMap.set(orgId, (expRankMap.get(orgId) ?? 0) + stock.exp);
      }

      const versions = versionsByOriginalId.get(orgId) ?? [];
      for (let k = 0; k < versions.length; k += 1) {
        const ver = versions[k];
        if (ver.version < master.version) {
          totalBluePrints += ver.blueprints;
          totalActionReports += ver.actionReports;
          totalCatapults += ver.catapults;
        } else {
          totalBluePrintsPlan += ver.blueprints;
          totalActionReportsPlan += ver.actionReports;
          totalCatapultsPlan += ver.catapults;
        }
      }
    }

    if (levels.length) {
      const sumExp = sum(exps);
      allExp += sumExp;
      allLevels = allLevels.concat(levels);
      const maxLevelVal = max(levels) ?? 0;
      const minLevelVal = min(levels) ?? 0;
      const midLevelVal = getMedianValue(levels);
      const avgLevelVal = mean(levels);
      const avgExpVal = mean(exps);

      rawRows.push({
        name: typeName,
        count: levels.length,
        maxLevel: maxLevelVal,
        minLevel: minLevelVal,
        midLevel: midLevelVal,
        avgLevel: avgLevelVal,
        sumExp,
        avgExp: avgExpVal,
      });

      radarMax.push(maxLevelVal);
      radarMin.push(minLevelVal);
      radarMid.push(midLevelVal);
      radarAvg.push(Math.floor(avgLevelVal));
    } else {
      rawRows.push({
        name: typeName,
        count: 0,
        maxLevel: 0,
        minLevel: 0,
        midLevel: 0,
        avgLevel: 0,
        sumExp: 0,
        avgExp: 0,
      });
      radarMax.push(0);
      radarMin.push(0);
      radarMid.push(0);
      radarAvg.push(0);
    }

    stackedDatasets.push({ label: typeName, data: bucketData });
  }

  const summaryRows: ShipTypeAnalyticsRow[] = rawRows.map((row) => ({
    name: row.name,
    count: row.count,
    maxLevel: row.maxLevel,
    minLevel: row.minLevel,
    midLevel: row.midLevel,
    avgLevel: row.avgLevel ? row.avgLevel.toFixed(1) : '0',
    sumExp: row.sumExp,
    avgExp: Math.floor(row.avgExp),
    expRate: allExp ? Math.floor((1000 * row.sumExp) / allExp) / 10 : 0,
  }));

  const allCount = allLevels.length;
  const allLevelSum = sum(allLevels);
  summaryRows.push({
    name: totalLabel,
    count: allCount,
    maxLevel: max(allLevels) ?? 0,
    minLevel: min(allLevels) ?? 0,
    midLevel: getMedianValue(allLevels),
    avgLevel: allCount ? (allLevelSum / allCount).toFixed(1) : '0',
    sumExp: allExp,
    avgExp: allCount ? Math.floor(allExp / allCount) : 0,
    expRate: allCount ? 100 : 0,
    isTotal: true,
  });

  const maruyuRank = Math.max(
    Math.floor(maruyuCount + (totalLuckImprovement - marriageCount * 4.5) / 1.6),
    0,
  );

  const expRankEntries = Array.from(expRankMap.entries())
    .map(([id, exp]) => ({ id, exp }))
    .sort((a, b) => (b.exp !== a.exp ? b.exp - a.exp : a.id - b.id))
    .slice(0, 50);

  const expRankRows: ExpRankRow[] = expRankEntries.map((entry, idx) => {
    const master = masterById.get(entry.id);
    return {
      rank: idx + 1,
      id: entry.id,
      name: master?.name ?? '',
      master,
      exp: entry.exp,
      rate: (allExp ? (100 * entry.exp) / allExp : 0).toFixed(2),
    };
  });

  return {
    kpi: {
      allShipCount: allCount,
      allMarriageCount: marriageCount,
      allExSlotCount: exSlotCount,
      totalHPImprovement,
      totalASWImprovement,
      totalLuckImprovement,
      maruyuRank,
      totalBluePrintsPlan,
      totalActionReportsPlan,
      totalCatapultsPlan,
      totalBluePrints,
      totalActionReports,
      totalCatapults,
    },
    summaryRows,
    expRankRows,
    radarLabels,
    radarMax,
    radarMin,
    radarMid,
    radarAvg,
    stackedLabels: buildLevelBucketLabels(maxLevel),
    stackedDatasets,
  };
}

export interface BuildRemodelItemPlanParams {
  allShips: readonly ShipMaster[];
  shipStock: readonly ShipStock[];
  levelRange: readonly [number, number];
  usedMode: boolean;
  itemKind: RemodelItemKind;
}

function matchesItemKind(ship: ShipMaster, kind: RemodelItemKind): boolean {
  if (kind === 'blueprint') return ship.blueprints > 0;
  if (kind === 'actionReport') return ship.actionReports > 0;
  return ship.catapults > 0;
}

export function buildRemodelItemPlanRows(
  params: BuildRemodelItemPlanParams,
): RemodelPlanShipRow[] {
  const { allShips, shipStock, levelRange, usedMode, itemKind } = params;
  const [minLv, maxLv] = levelRange;

  const masterById = new Map<number, ShipMaster>();
  const versionsByOriginalId = new Map<number, ShipMaster[]>();

  for (let i = 0; i < allShips.length; i += 1) {
    const s = allShips[i];
    masterById.set(s.id, s);
    if (s.originalId) {
      const bucket = versionsByOriginalId.get(s.originalId);
      if (bucket) {
        bucket.push(s);
      } else {
        versionsByOriginalId.set(s.originalId, [s]);
      }
    }
  }

  const rows: RemodelPlanShipRow[] = [];

  for (let i = 0; i < shipStock.length; i += 1) {
    const stock = shipStock[i];
    if (stock.level < minLv || stock.level > maxLv) continue;
    const master = masterById.get(stock.id);
    if (!master) continue;

    const versions = versionsByOriginalId.get(master.originalId) ?? [];
    const bases = usedMode
      ? versions.filter((v) => v.version <= master.version)
      : versions.filter((v) => v.version >= master.version);

    const row: RemodelPlanShipRow = {
      master,
      stock,
      blueprints: 0,
      actionReports: 0,
      catapults: 0,
      details: [],
    };

    for (let j = 0; j < bases.length; j += 1) {
      const ship = bases[j];
      if (usedMode) {
        const target = bases.find((v) => v.version === ship.version - 1);
        if (target && matchesItemKind(target, itemKind)) {
          row.details.push({
            base: ship,
            next: target,
            requireEXP: 0,
            blueprints: target.blueprints,
            actionReports: target.actionReports,
            catapults: target.catapults,
          });
          row.blueprints += target.blueprints;
          row.actionReports += target.actionReports;
          row.catapults += target.catapults;
        }
      } else {
        const target = bases.find((v) => v.version === ship.version + 1);
        if (target && matchesItemKind(ship, itemKind)) {
          let requireEXP = 0;
          if (stock.level < ship.nextLv) {
            const border = Const.LEVEL_BORDERS.find((v) => v.lv === ship.nextLv);
            requireEXP = border ? Math.max(0, border.req - stock.exp) : 0;
          }
          row.details.push({
            base: ship,
            next: target,
            requireEXP,
            blueprints: ship.blueprints,
            actionReports: ship.actionReports,
            catapults: ship.catapults,
          });
          row.blueprints += ship.blueprints;
          row.actionReports += ship.actionReports;
          row.catapults += ship.catapults;
        }
      }
    }

    if (row.details.length) {
      rows.push(row);
    }
  }

  rows.sort((a, b) => a.master.sort - b.master.sort);
  return rows;
}
