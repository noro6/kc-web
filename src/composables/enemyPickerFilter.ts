import Const from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type ItemMaster from '@/classes/item/itemMaster';
import { formatEnemyDisplayName } from './enemyMutations';

export interface EnemyTypeTab {
  text: string;
  types: number[];
}

export interface EnemyPickerGroup {
  name: string;
  enemies: Enemy[];
}

export type EnemyPickerVirtualRow =
  | { kind: 'header'; key: string; name: string }
  | { kind: 'cards'; key: string; enemies: Enemy[] };

export function getAvailableEnemyShipTypes(defaultEnemies: EnemyMaster[]): EnemyTypeTab[] {
  const existTypes = new Set<number>();
  for (let i = 0; i < defaultEnemies.length; i += 1) {
    existTypes.add(defaultEnemies[i].type);
  }
  const tabs: EnemyTypeTab[] = [];
  for (let i = 0; i < Const.SHIP_TYPES_ALT.length; i += 1) {
    const data = Const.SHIP_TYPES_ALT[i];
    if (data.types.some((v) => existTypes.has(v))) {
      tabs.push({ text: data.text, types: data.types });
    }
  }
  return tabs;
}

export interface BuildEnemyPickerGroupsParams {
  defaultEnemies: EnemyMaster[];
  manualEnemies: EnemyMaster[];
  items: ItemMaster[];
  keyword: string;
  isLandBase: boolean;
  selectedType: EnemyTypeTab | undefined;
  needTrans: boolean;
  translate: (key: string) => string;
}

export function buildEnemyPickerGroups(params: BuildEnemyPickerGroupsParams): EnemyPickerGroup[] {
  const {
    defaultEnemies,
    manualEnemies,
    items,
    keyword,
    isLandBase,
    selectedType,
    needTrans,
    translate,
  } = params;

  const trimmed = keyword.trim();
  let filtered: EnemyMaster[];

  if (trimmed) {
    const numericId = Number(trimmed);
    const lower = trimmed.toLowerCase();
    filtered = defaultEnemies.filter((v) => {
      if (Number.isFinite(numericId) && trimmed !== '' && v.id === numericId) {
        return true;
      }
      if (v.name.toLowerCase().includes(lower)) {
        return true;
      }
      if (needTrans) {
        const transName = formatEnemyDisplayName(v.name, true, translate).toLowerCase();
        if (transName.includes(lower)) return true;
      }
      return false;
    });
  } else if (isLandBase) {
    filtered = defaultEnemies.filter((v) => v.isLandBase);
  } else if (selectedType) {
    filtered = defaultEnemies.filter((v) => !v.isLandBase && selectedType.types.includes(v.type));
  } else {
    filtered = defaultEnemies.slice();
  }

  const manualMap = new Map<number, EnemyMaster>();
  for (let i = 0; i < manualEnemies.length; i += 1) {
    manualMap.set(manualEnemies[i].id, manualEnemies[i]);
  }

  const dividerOrder: string[] = [];
  const buckets = new Map<string, EnemyMaster[]>();
  for (let i = 0; i < filtered.length; i += 1) {
    const enemy = filtered[i];
    const divName = enemy.name.substring(0, 4);
    let bucket = buckets.get(divName);
    if (!bucket) {
      bucket = [];
      buckets.set(divName, bucket);
      dividerOrder.push(divName);
    }
    bucket.push(enemy);
  }

  const groups: EnemyPickerGroup[] = [];
  for (let i = 0; i < dividerOrder.length; i += 1) {
    const bucket = buckets.get(dividerOrder[i]);
    if (!bucket || bucket.length === 0) continue;
    const enemies = bucket.map((master) => {
      const resolved = manualMap.get(master.id) ?? master;
      return Enemy.createEnemyFromMaster(resolved, false, items);
    });
    const name = EnemyMaster.getSuffix(enemies[0].data.name)[0] || dividerOrder[i];
    groups.push({ name, enemies });
  }

  return groups;
}

export function flattenEnemyGroupsToVirtualRows(
  groups: EnemyPickerGroup[],
  cols: number,
): EnemyPickerVirtualRow[] {
  const safeCols = Math.max(1, Math.floor(cols));
  const rows: EnemyPickerVirtualRow[] = [];
  for (let g = 0; g < groups.length; g += 1) {
    const group = groups[g];
    rows.push({
      kind: 'header',
      key: `h-${g}-${group.name}`,
      name: group.name,
    });
    for (let i = 0; i < group.enemies.length; i += safeCols) {
      const slice = group.enemies.slice(i, i + safeCols);
      rows.push({
        kind: 'cards',
        key: `c-${g}-${i}-${slice[0]?.data.id ?? 0}`,
        enemies: slice,
      });
    }
  }
  return rows;
}
