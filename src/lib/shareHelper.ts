import LZString from 'lz-string';
import type CalcManager from '@/classes/calcManager';
import { DIFFICULTY_LEVEL } from '@/classes/const';
import Convert from '@/classes/convert';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type { MasterCell } from '@/classes/interfaces/master';
import type { UploadedPreset } from '@/classes/interfaces/uploadedPreset';
import type ItemMaster from '@/classes/item/itemMaster';
import PresetShare, { type PresetRecord } from '@/classes/saveData/presetShare';
import SaveData from '@/classes/saveData/saveData';

export interface SelectableFleetEntry {
  index: number;
  fleet: Fleet;
  name: string;
  supportTypeNames: string[];
}

export interface ExternalToolUrls {
  deckBuilder: string;
  jervisUrl: string;
  compassUrl: string;
}

export interface PresetUploadValidationResult {
  valid: boolean;
  nameErrorKey: string;
  memoErrorKey: string;
  userErrorKey: string;
}

/**
 * 入力文字列からデッキビルダー JSON 部分を抽出する
 * - `?predeck=...` / `predeck=...` の形式に対応
 * - 末尾に `&...` が付いている場合は先頭パラメータのみを切り出す
 * - URL エンコードされている場合はデコードを試みる
 */
export function extractDeckBuilderPayload(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';

  let payload = trimmed;
  const predeckIdx = payload.indexOf('predeck=');
  if (predeckIdx >= 0) {
    payload = payload.slice(predeckIdx + 'predeck='.length);
    const ampIdx = payload.indexOf('&');
    if (ampIdx >= 0) {
      payload = payload.slice(0, ampIdx);
    }
  }

  payload = payload.trim();
  if (payload && !payload.startsWith('{') && /%[0-9A-Fa-f]{2}/.test(payload)) {
    try {
      payload = decodeURIComponent(payload).trim();
    } catch {
      // デコード失敗時は元文字列のまま返す
    }
  }
  return payload;
}

/**
 * 共有 URL（DeckShare）用の圧縮済み編成文字列を生成する
 * 札（ar）・所持艦識別子（un）は SaveData.createURLSaveDataString() の既存仕様で除外される
 */
export function buildShareUrlManagerString(calcManager: CalcManager): string {
  const temp = new SaveData();
  temp.tempData = [calcManager];
  temp.tempIndex = 0;
  return temp.createURLSaveDataString();
}

/**
 * 他サイト（作戦室・羅針盤シミュ）連携用 URL とデッキビルダー文字列を生成する
 */
export function buildExternalToolUrls(
  calcManager: CalcManager,
  cellInfos: MasterCell[],
): ExternalToolUrls {
  const deckBuilder = Convert.createDeckBuilderToString(calcManager, cellInfos);
  const jervisUrl = deckBuilder
    ? `https://jervis.vercel.app/?predeck=${encodeURIComponent(deckBuilder)}`
    : '';

  let compassUrl = '';
  if (deckBuilder) {
    const deck = Convert.createDeckBuilder(calcManager, cellInfos);
    delete deck.a1;
    delete deck.a2;
    delete deck.a3;
    delete deck.s;
    const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(deck));
    compassUrl = `https://x-20a.github.io/compass/?pdz=${encodeURIComponent(compressed)}`;
  }

  return { deckBuilder, jervisUrl, compassUrl };
}

/**
 * CalcManager から艦娘が 1 隻以上存在する艦隊だけを選択候補として抽出する
 */
export function extractSelectableFleets(manager: CalcManager): SelectableFleetEntry[] {
  const entries: SelectableFleetEntry[] = [];
  const fleets = manager.fleetInfo.fleets;
  for (let i = 0; i < fleets.length; i += 1) {
    const fleet = fleets[i];
    if (fleet.ships.some((ship) => ship.data.id > 0)) {
      entries.push({
        index: i,
        fleet,
        name: manager.fleetInfo.fleetNames[i] ?? '',
        supportTypeNames: fleet.getSupportTypeNames(),
      });
    }
  }
  return entries;
}

/**
 * 選択したインデックスの艦隊だけで CalcManager.fleetInfo を差し替えて返す
 */
export function filterCalcManagerBySelectedFleets(
  manager: CalcManager,
  selectedIndices: readonly number[],
): CalcManager {
  const fleets: Fleet[] = [];
  const fleetNames: string[] = [];
  for (let i = 0; i < selectedIndices.length; i += 1) {
    const idx = selectedIndices[i];
    const fleet = manager.fleetInfo.fleets[idx];
    if (!fleet) continue;
    fleets.push(fleet);
    fleetNames.push(manager.fleetInfo.fleetNames[idx] ?? '');
  }
  if (fleets.length > 0) {
    manager.fleetInfo = new FleetInfo({ info: manager.fleetInfo, fleets, fleetNames });
  }
  return manager;
}

/**
 * 画面上の難易度選択値（0: 甲 〜 3: 丁）を PresetShare API 仕様の level 値へ変換する
 * - 通常海域: 0
 * - イベント海域（world > 40）: 4 - difficultyLevel（甲=4 〜 丁=1）
 */
export function presetDifficultyToApiLevel(area: number, difficultyLevel: number): number {
  return Math.floor(area / 10) > 40 ? 4 - difficultyLevel : 0;
}

/**
 * PresetShare API 仕様の level 値（イベント海域: 4=甲 〜 1=丁、通常海域: 0）を
 * 画面上の難易度選択値（DIFFICULTY_LEVEL: 0=甲 〜 3=丁）へ復元変換する
 */
export function presetApiLevelToDifficulty(area: number, apiLevel: number): number {
  if (Math.floor(area / 10) > 40 && apiLevel >= 1 && apiLevel <= 4) {
    return 4 - apiLevel;
  }
  return DIFFICULTY_LEVEL.HARD;
}

/**
 * PresetShare API レスポンスのレコード配列を画面表示用 UploadedPreset 配列へ復元変換する
 */
export function convertPresetRecordsToUploadedPresets(
  records: readonly PresetRecord[],
  items: ItemMaster[],
  ships: ShipMaster[],
  defaultEnemies: EnemyMaster[],
): UploadedPreset[] {
  const results: UploadedPreset[] = [];
  const converter = new Convert(items, ships, defaultEnemies);

  for (let i = 0; i < records.length; i += 1) {
    const row = records[i];
    try {
      const manager = row.ver === 2
        ? SaveData.loadSaveDataManagerString(
          LZString.decompressFromBase64(row.data) || '',
          items,
          ships,
          defaultEnemies,
          true,
        )
        : converter.restoreOldSaveData(row.data);
      if (!manager) continue;

      const fleet0 = manager.fleetInfo.fleets[0];
      if (!fleet0) continue;

      const fleet1 = manager.fleetInfo.isUnion ? manager.fleetInfo.fleets[1] : undefined;
      results.push({
        id: row.id,
        map: row.map,
        name: row.name,
        ships: fleet0.ships,
        ships2: fleet1 ? fleet1.ships.filter((ship) => ship.data.id > 0) : [],
        manager,
        user: row.user,
        memo: row.memo,
        level: row.level,
        createdAt: Convert.formatDate(new Date(row.createdAt), 'yyyy/MM/dd HH:mm:ss'),
        ver: row.ver,
      });
    } catch (error) {
      console.error(error);
    }
  }

  return results;
}

/**
 * みんなの編成アップロードフォームのバリデーション
 * コードポイント数で最大長をチェックし、サーバー側の制約と整合させる
 */
export function validatePresetUploadForm(params: {
  name: string;
  memo: string;
  user: string;
}): PresetUploadValidationResult {
  let nameErrorKey = '';
  if (!params.name) {
    nameErrorKey = 'SaveData.編成名は必須です。';
  } else if (Array.from(params.name).length > PresetShare.MAX_NAME_LENGTH) {
    nameErrorKey = 'SaveData.1～100文字以内で入力してください。';
  }

  let memoErrorKey = '';
  if (!params.memo) {
    memoErrorKey = 'SaveData.補足情報は必須です。';
  } else if (params.memo.length > PresetShare.MAX_MEMO_LENGTH) {
    memoErrorKey = 'Home.補足情報が長すぎるため共有できません。';
  }

  let userErrorKey = '';
  if (Array.from(params.user).length > PresetShare.MAX_USER_LENGTH) {
    userErrorKey = 'SaveData.0～20文字以内で入力してください。';
  }

  return {
    valid: !nameErrorKey && !memoErrorKey && !userErrorKey,
    nameErrorKey,
    memoErrorKey,
    userErrorKey,
  };
}
