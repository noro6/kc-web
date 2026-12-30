import { AB_MODE, FLEET_TYPE } from '@/classes/const';
import type Ship from '@/classes/fleet/ship';
import type { MasterMap, MasterWorld } from '@/classes/interfaces/master';
import type { UploadedPreset } from '@/classes/interfaces/uploadedPreset';
import { isEventArea } from '@/composables/worldPickerLogic';

export interface PresetMapOption {
  area: number;
  code: string;
  name: string;
  world: number;
  isEvent: boolean;
}

export interface PresetWorldTab {
  world: number;
  code: string;
  name: string;
  isEvent: boolean;
  maps: PresetMapOption[];
}

export interface PresetAirbaseBadge {
  index: number;
  mode: number;
  isDefense: boolean;
  itemIconIds: number[];
}

export interface PresetSummary {
  isUnion: boolean;
  fleetTypeKey: string;
  shipCount: number;
  airPower: number;
  fleetSpeed: string;
  fleet1Ships: Ship[];
  fleet2Ships: Ship[];
  activeAirbases: PresetAirbaseBadge[];
  difficultyTextKey: string;
  hasLongMemo: boolean;
}

/**
 * 海域番号（例: 11, 75, 481）を「1-1」「7-5」「E-1」形式の文字列へ変換する
 */
export function formatAreaCode(area: number): string {
  const world = Math.floor(area / 10);
  const prefix = world > 40 ? 'E' : String(world);
  return `${prefix}-${area % 10}`;
}

/**
 * マスタのワールド・海域配列から、みんなの編成検索パネル用のタブ構造を構築する
 */
export function buildPresetWorldTabs(
  worlds: readonly MasterWorld[],
  maps: readonly MasterMap[],
): PresetWorldTab[] {
  const tabs: PresetWorldTab[] = [];
  for (let i = 0; i < worlds.length; i += 1) {
    const world = worlds[i];
    const isEvent = world.world > 40;
    const code = isEvent ? 'E' : String(world.world);
    const worldMaps = maps
      .filter((map) => Math.floor(map.area / 10) === world.world)
      .map((map) => ({
        area: map.area,
        code: formatAreaCode(map.area),
        name: map.name,
        world: world.world,
        isEvent,
      }));
    if (worldMaps.length === 0) continue;
    tabs.push({
      world: world.world,
      code,
      name: world.name,
      isEvent,
      maps: worldMaps,
    });
  }
  return tabs;
}

/**
 * ワールドタブ一覧から指定海域番号のオプションを検索する
 */
export function findPresetMapOption(
  tabs: readonly PresetWorldTab[],
  area: number,
): PresetMapOption | undefined {
  for (let i = 0; i < tabs.length; i += 1) {
    const found = tabs[i].maps.find((map) => map.area === area);
    if (found) return found;
  }
  return undefined;
}

/**
 * PresetShare API 仕様の難易度レベル値（4: 甲 〜 1: 丁）を翻訳キーへ変換する
 */
export function presetApiLevelToDifficultyKey(level: number): string {
  switch (level) {
    case 4:
      return 'Difficulty.甲';
    case 3:
      return 'Difficulty.乙';
    case 2:
      return 'Difficulty.丙';
    case 1:
      return 'Difficulty.丁';
    default:
      return '';
  }
}

/**
 * UploadedPreset からカードヘッダー・ボディ表示用のサマリー情報を抽出する
 */
export function extractPresetSummary(preset: UploadedPreset): PresetSummary {
  const fleetInfo = preset.manager.fleetInfo;
  const fleet0 = fleetInfo.fleets[0];
  const fleet1 = fleetInfo.isUnion ? fleetInfo.fleets[1] : undefined;

  const fleet1Ships = preset.ships.filter(
    (ship) => !ship.isEmpty && ship.data.id > 0 && ship.isActive,
  );
  const fleet2Ships = preset.ships2.filter(
    (ship) => !ship.isEmpty && ship.data.id > 0,
  );
  const shipCount = fleet1Ships.length + fleet2Ships.length;

  let fleetTypeKey = 'Fleet.通常艦隊';
  if (fleetInfo.fleetType === FLEET_TYPE.CTF) {
    fleetTypeKey = 'Fleet.空母機動部隊';
  } else if (fleetInfo.fleetType === FLEET_TYPE.STF) {
    fleetTypeKey = 'Fleet.水上打撃部隊';
  } else if (fleetInfo.fleetType === FLEET_TYPE.TCF) {
    fleetTypeKey = 'Fleet.輸送護衛部隊';
  }

  const airPower = fleetInfo.isUnion
    ? (fleetInfo.unionFleet?.fullAirPower ?? ((fleet0?.fullAirPower ?? 0) + (fleet1?.fullAirPower ?? 0)))
    : (fleet0?.fullAirPower ?? 0);

  const fleetSpeed = fleetInfo.isUnion
    ? (fleetInfo.unionFleet?.fleetSpeed || fleet0?.fleetSpeed || '')
    : (fleet0?.fleetSpeed || '');

  const activeAirbases: PresetAirbaseBadge[] = [];
  const airbases = preset.manager.airbaseInfo.airbases;
  for (let i = 0; i < airbases.length; i += 1) {
    const ab = airbases[i];
    if (ab.mode !== AB_MODE.BATTLE && ab.mode !== AB_MODE.DEFENSE) continue;
    const itemIconIds = ab.items
      .filter((item) => item.data.id > 0 && item.data.iconTypeId > 0)
      .map((item) => item.data.iconTypeId);
    if (itemIconIds.length === 0) continue;
    activeAirbases.push({
      index: i + 1,
      mode: ab.mode,
      isDefense: ab.mode === AB_MODE.DEFENSE,
      itemIconIds,
    });
  }

  const difficultyTextKey = isEventArea(preset.map)
    ? presetApiLevelToDifficultyKey(preset.level)
    : '';

  const hasLongMemo = preset.memo.split(/\r?\n/).length > 4 || preset.memo.length > 220;

  return {
    isUnion: fleetInfo.isUnion,
    fleetTypeKey,
    shipCount,
    airPower,
    fleetSpeed,
    fleet1Ships,
    fleet2Ships,
    activeAirbases,
    difficultyTextKey,
    hasLongMemo,
  };
}
