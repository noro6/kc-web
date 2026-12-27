import { CELL_TYPE, FORMATION } from '@/classes/const';
import CellMaster from '@/classes/enemy/cellMaster';
import Enemy from '@/classes/enemy/enemy';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type { MasterMap, MasterWorld } from '@/classes/interfaces/master';
import type ItemMaster from '@/classes/item/itemMaster';
import type { SelectOption, SelectOptionGroup } from '@/components/ui/UiSelect.vue';

export interface WorldMapNode {
  index: number;
  nodeName: string;
  x: number;
  y: number;
}

export interface CommittedWorldMapNode extends WorldMapNode {
  label: string;
}

export interface WorldMapNodeMeta extends WorldMapNode {
  cellType: number;
  isBoss: boolean;
  radius: number[];
  iconPath: string;
}

export interface SelectedRouteEntry {
  nodeName: string;
  order: number;
}

export function isEventArea(area: number): boolean {
  return Math.floor(area / 10) > 40;
}

export function getDifficultyRawLevel(level: number): number {
  return [4, 3, 2, 1][level] ?? 4;
}

/**
 * 海域選択を開いたときの初期海域。
 * 同じ編成で直前に選んでいた海域を優先し、なければ末尾の戦闘から順に入力済みの海域を探す。
 */
export function resolveInitialWorldArea(
  rememberedArea: number,
  battleAreas: number[],
  worlds: MasterWorld[],
): number {
  if (rememberedArea > 0) return rememberedArea;
  for (let i = battleAreas.length - 1; i >= 0; i -= 1) {
    if (battleAreas[i] > 0) return battleAreas[i];
  }
  return (worlds[0]?.world ?? 1) * 10 + 1;
}

export function buildWorldAreaGroups(
  worlds: MasterWorld[],
  maps: MasterMap[],
): SelectOptionGroup[] {
  const groups: SelectOptionGroup[] = [];
  for (let i = 0; i < worlds.length; i += 1) {
    const world = worlds[i];
    const worldMaps = maps.filter((v) => Math.floor(v.area / 10) === world.world);
    if (!worldMaps.length) continue;
    const worldText = world.world > 40 ? 'E' : String(world.world);
    groups.push({
      label: world.name,
      options: worldMaps.map((map) => ({
        value: String(map.area),
        label: `${worldText}-${map.area % 10}：${map.name}`,
      })),
    });
  }
  return groups;
}

export function getAreaCellOptions(
  allCells: CellMaster[],
  area: number,
  rawLevel: number,
): { imgMapItems: CellMaster[]; cellOptions: SelectOption[] } {
  const event = isEventArea(area);
  const filtered = allCells.filter((v) => v.area === area && (event ? v.level === rawLevel : true));

  const imgMapItems: CellMaster[] = [];
  const cellOptions: SelectOption[] = [];
  const seenNodes = new Set<string>();

  for (let i = 0; i < filtered.length; i += 1) {
    const data = filtered[i];
    if (seenNodes.has(data.node)) continue;
    seenNodes.add(data.node);

    const [x, y, ex, ey] = data.coords.split(',');
    const coords = ex && ey ? data.coords : `${x},${y},${Number(x) + 20},${Number(y) + 20}`;
    imgMapItems.push(new CellMaster({
      a: data.area,
      n: data.node,
      d: data.detail,
      l: data.level,
      t: data.cellType,
      f: data.formation,
      r: data.radius,
      e: data.enemies,
      c: coords,
    }));
    cellOptions.push({
      label: data.node,
      value: String(cellOptions.length),
    });
  }

  cellOptions.sort((a, b) => {
    if (a.label === '空襲' && b.label !== '空襲') return -1;
    if (b.label === '空襲' && a.label !== '空襲') return 1;
    return 0;
  });

  return { imgMapItems, cellOptions };
}

export function buildMapNodes(imgMapItems: CellMaster[]): WorldMapNode[] {
  const nodes: WorldMapNode[] = [];
  for (let i = 0; i < imgMapItems.length; i += 1) {
    const item = imgMapItems[i];
    const [x, y] = item.coords.split(',');
    if (x && y) {
      nodes.push({
        index: i,
        nodeName: item.node,
        x: Number(x) + 10,
        y: Number(y) + 10,
      });
    }
  }
  return nodes;
}

export function getCellIconPathByType(cellType: number, isBoss: boolean): string {
  if (isBoss) {
    return 'img/util/cells/BOSS.png';
  }
  switch (cellType) {
    case CELL_TYPE.AIR_RAID:
    case CELL_TYPE.HIGH_AIR_RAID:
    case CELL_TYPE.SUPER_HIGH_AIR_RAID:
      return 'img/util/cells/AIR_RAID.png';
    case CELL_TYPE.AERIAL_COMBAT:
      return 'img/util/cells/AERIAL_COMBAT.png';
    case CELL_TYPE.AIR_SUPPORTED_ASW:
      return 'img/util/cells/AIR_SUPPORTED_ASW.png';
    case CELL_TYPE.NIGHT:
      return 'img/util/cells/NIGHT.png';
    case CELL_TYPE.RADAR:
      return 'img/util/cells/RADAR.png';
    case CELL_TYPE.NORMAL:
    case CELL_TYPE.GRAND:
    default:
      return 'img/util/cells/NORMAL.png';
  }
}

export function buildMapNodeMetas(
  imgMapItems: CellMaster[],
  maps: MasterMap[],
): WorldMapNodeMeta[] {
  const nodes: WorldMapNodeMeta[] = [];
  for (let i = 0; i < imgMapItems.length; i += 1) {
    const item = imgMapItems[i];
    const [x, y] = item.coords.split(',');
    if (x && y) {
      const isBoss = maps.some((m) => m.area === item.area && m.boss.includes(item.node));
      nodes.push({
        index: i,
        nodeName: item.node,
        x: Number(x) + 10,
        y: Number(y) + 10,
        cellType: item.cellType,
        isBoss,
        radius: item.radius.slice(),
        iconPath: getCellIconPathByType(item.cellType, isBoss),
      });
    }
  }
  return nodes;
}

export function buildCommittedNodes(
  mapNodes: WorldMapNode[],
  selectedNodeNames: string[],
): CommittedWorldMapNode[] {
  const result: CommittedWorldMapNode[] = [];
  for (let i = 0; i < mapNodes.length; i += 1) {
    const node = mapNodes[i];
    const orders: number[] = [];
    for (let j = 0; j < selectedNodeNames.length; j += 1) {
      if (selectedNodeNames[j] === node.nodeName) {
        orders.push(j + 1);
      }
    }
    if (orders.length > 0) {
      result.push({
        ...node,
        label: orders.join(','),
      });
    }
  }
  return result;
}

export function buildCommittedNodesByEntries(
  mapNodes: WorldMapNode[],
  selectedEntries: SelectedRouteEntry[],
): CommittedWorldMapNode[] {
  const result: CommittedWorldMapNode[] = [];
  for (let i = 0; i < mapNodes.length; i += 1) {
    const node = mapNodes[i];
    const orders: number[] = [];
    for (let j = 0; j < selectedEntries.length; j += 1) {
      if (selectedEntries[j].nodeName === node.nodeName) {
        orders.push(selectedEntries[j].order);
      }
    }
    if (orders.length > 0) {
      result.push({
        ...node,
        label: orders.join(','),
      });
    }
  }
  return result;
}

export interface BuildEnemyFleetPatternsParams {
  allCells: CellMaster[];
  clickedCell: CellMaster;
  rawLevel: number;
  enemiesMaster: EnemyMaster[];
  items: ItemMaster[];
}

export function buildEnemyFleetPatternsForCell(params: BuildEnemyFleetPatternsParams): {
  fleetPatterns: EnemyFleet[];
  tabNames: string[];
  isAirRaid: boolean;
} {
  const { allCells, clickedCell, rawLevel, enemiesMaster, items } = params;
  const event = isEventArea(clickedCell.area);
  const cells = allCells.filter(
    (v) => v.area === clickedCell.area
      && v.node === clickedCell.node
      && (!event || v.level === rawLevel),
  );

  const fleetPatterns: EnemyFleet[] = [];
  const tabNames: string[] = [];
  let isAirRaid = false;

  for (let j = 0; j < cells.length; j += 1) {
    const cell = cells[j];
    const isUnion = cell.cellType === CELL_TYPE.GRAND;
    const enemies = cell.enemies.map((rawId, idx) => (
      Enemy.createEnemyFromMasterId(rawId + 1500, isUnion && idx >= 6, enemiesMaster, items)
    ));

    const cellIsAirRaid = cell.cellType === CELL_TYPE.AIR_RAID
      || cell.cellType === CELL_TYPE.HIGH_AIR_RAID
      || cell.cellType === CELL_TYPE.SUPER_HIGH_AIR_RAID;
    isAirRaid = cellIsAirRaid;

    let mainFleetFormation: number = FORMATION.LINE_AHEAD;
    if (cellIsAirRaid) {
      mainFleetFormation = FORMATION.DIAMOND;
    } else if (cell.cellType === CELL_TYPE.NIGHT && cell.area > 400) {
      mainFleetFormation = FORMATION.VANGUARD;
    } else if (enemies[0]?.isSubmarine) {
      mainFleetFormation = FORMATION.LINE_ABREAST;
    }

    fleetPatterns.push(new EnemyFleet({
      enemies,
      formation: cell.formation,
      cellType: cell.cellType,
      radius: cell.radius,
      area: cell.area,
      nodeName: clickedCell.node,
      mainFleetFormation,
    }));
    tabNames.push(cell.detail);
  }

  return { fleetPatterns, tabNames, isAirRaid };
}
