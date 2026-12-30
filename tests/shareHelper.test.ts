import { deepEqual, equal, ok } from 'node:assert/strict';
import { describe, it } from 'node:test';
import LZString from 'lz-string';
import CalcManager from '../src/classes/calcManager';
import { DIFFICULTY_LEVEL } from '../src/classes/const';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import type { PresetRecord } from '../src/classes/saveData/presetShare';
import SaveData from '../src/classes/saveData/saveData';
import {
  buildExternalToolUrls,
  buildShareUrlManagerString,
  convertPresetRecordsToUploadedPresets,
  extractDeckBuilderPayload,
  extractSelectableFleets,
  filterCalcManagerBySelectedFleets,
  presetApiLevelToDifficulty,
  presetDifficultyToApiLevel,
  validatePresetUploadForm,
} from '../src/lib/shareHelper';

function createFixtureMasters() {
  const akagi = new ShipMaster({
    id: 83,
    album: 6,
    type: 11,
    name: '赤城',
    yomi: 'あかぎ',
    s_count: 4,
    slots: [20, 20, 32, 10],
    final: 1,
    orig: 83,
    ver: 1,
    range: 1,
    type2: 14,
    hp: 69,
    hp2: 77,
    max_hp: 77,
    fire: 49,
    torpedo: 0,
    anti_air: 69,
    armor: 69,
    luck: 12,
    max_luck: 60,
    min_scout: 44,
    scout: 79,
    min_asw: 0,
    asw: 0,
    min_avoid: 28,
    avoid: 60,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: 6,
    fuel: 60,
    ammo: 55,
    blueprints: 0,
    reports: 0,
    catapults: 0,
  });

  const kaga = new ShipMaster({
    id: 84,
    album: 7,
    type: 11,
    name: '加賀',
    yomi: 'かが',
    s_count: 4,
    slots: [20, 20, 46, 12],
    final: 1,
    orig: 84,
    ver: 1,
    range: 1,
    type2: 14,
    hp: 69,
    hp2: 79,
    max_hp: 79,
    fire: 49,
    torpedo: 0,
    anti_air: 69,
    armor: 69,
    luck: 12,
    max_luck: 60,
    min_scout: 44,
    scout: 79,
    min_asw: 0,
    asw: 0,
    min_avoid: 28,
    avoid: 60,
    speed: 10,
    before: 0,
    next_lv: 0,
    sort: 7,
    fuel: 60,
    ammo: 55,
    blueprints: 0,
    reports: 0,
    catapults: 0,
  });

  const zero52 = new ItemMaster({
    id: 21,
    type: 6,
    itype: 6,
    name: '零式艦戦52型',
    antiAir: 6,
    canRemodel: 1,
    radius: 6,
    cost: 5,
  });

  const enemy = new EnemyMaster({
    id: 1512,
    type: 11,
    slot_count: 3,
    name: '空母ヲ級',
    slots: [27, 27, 27, 0],
    items: [21, 21, 21],
    hp: 85,
    aa: 30,
    armor: 55,
    speed: 10,
    unknown: 0,
  });

  return { ships: [akagi, kaga], items: [zero52], enemies: [enemy] };
}

function createSampleManager(withMultiFleet = false): CalcManager {
  const { ships, items } = createFixtureMasters();
  const akagi = new Ship({
    master: ships[0],
    items: [new Item({ master: items[0], remodel: 10, level: 120, slot: 20 })],
    level: 99,
    area: 3,
    uniqueId: 12345,
  });
  const fleet1 = new Fleet({ ships: [akagi] });
  const fleets = [fleet1];
  const fleetNames = ['主力艦隊'];

  if (withMultiFleet) {
    const kaga = new Ship({
      master: ships[1],
      items: [new Item({ master: items[0], slot: 20 })],
      level: 80,
    });
    fleets.push(new Fleet({ ships: [kaga] }));
    fleetNames.push('決戦支援');
  }

  const manager = new CalcManager();
  manager.fleetInfo = new FleetInfo({ fleets, fleetNames, admiralLevel: 120 });
  return manager;
}

describe('shareHelper', () => {
  it('extractDeckBuilderPayload が生 JSON・predeck=・エンコード済み文字列を抽出できる', () => {
    const rawJson = '{"version":4,"hqlv":120,"f1":{"s1":{"id":"83","lv":99}}}';
    equal(extractDeckBuilderPayload(rawJson), rawJson);
    equal(extractDeckBuilderPayload(`  ${rawJson}  `), rawJson);
    equal(
      extractDeckBuilderPayload(`https://noro6.github.io/kc-web?predeck=${encodeURIComponent(rawJson)}&foo=bar`),
      rawJson,
    );
    equal(extractDeckBuilderPayload(`predeck=${rawJson}`), rawJson);
    equal(extractDeckBuilderPayload(''), '');
  });

  it('buildShareUrlManagerString は札 (ar) と所持艦識別子 (un) を除外して圧縮する', () => {
    const manager = createSampleManager();
    const encoded = buildShareUrlManagerString(manager);
    ok(encoded.length > 0);

    const decoded = LZString.decompressFromEncodedURIComponent(encoded);
    ok(decoded);
    const parsed = JSON.parse(decoded) as {
      fleetInfo: { fleets: Array<{ ships: Array<{ i: number; ar?: number; un?: number }> }> };
    };
    const ship0 = parsed.fleetInfo.fleets[0].ships[0];
    equal(ship0.i, 83);
    equal(ship0.ar, undefined);
    equal(ship0.un, undefined);
  });

  it('buildExternalToolUrls は作戦室・羅針盤シミュ URL とデッキビルダー文字列を生成する', () => {
    const manager = createSampleManager();
    const urls = buildExternalToolUrls(manager, []);
    const deckJson = JSON.parse(urls.deckBuilder) as { f1?: { s1?: { id?: number | string } } };
    equal(String(deckJson.f1?.s1?.id), '83');
    ok(urls.jervisUrl.startsWith('https://jervis.vercel.app/?predeck='));
    ok(urls.compassUrl.startsWith('https://x-20a.github.io/compass/?pdz='));

    const pdz = decodeURIComponent(urls.compassUrl.split('?pdz=')[1]);
    const decompressed = LZString.decompressFromEncodedURIComponent(pdz);
    ok(decompressed);
    const compassJson = JSON.parse(decompressed) as Record<string, unknown>;
    equal(compassJson.a1, undefined);
    equal(compassJson.a2, undefined);
    equal(compassJson.a3, undefined);
    equal(compassJson.s, undefined);
    ok(compassJson.f1);
  });

  it('extractSelectableFleets と filterCalcManagerBySelectedFleets が有効艦隊のみ抽出・絞り込みできる', () => {
    const manager = createSampleManager(true);
    manager.fleetInfo.fleets.push(new Fleet({ ships: [new Ship()] }));
    manager.fleetInfo.fleetNames.push('空艦隊');

    const selectable = extractSelectableFleets(manager);
    equal(selectable.length, 2);
    deepEqual(selectable.map((e) => e.index), [0, 1]);
    deepEqual(selectable.map((e) => e.name), ['主力艦隊', '決戦支援']);

    filterCalcManagerBySelectedFleets(manager, [1]);
    // FleetInfo は最低 4 艦隊に正規化されるため、先頭が選択艦隊、残りは空艦隊
    equal(manager.fleetInfo.fleets.length, 4);
    equal(manager.fleetInfo.fleets[0].ships[0].data.id, 84);
    equal(manager.fleetInfo.fleets[1].ships.some((s) => s.data.id > 0), false);
    deepEqual(manager.fleetInfo.fleetNames, ['決戦支援', '', '', '']);
  });

  it('presetDifficultyToApiLevel が通常海域は 0、イベント海域は 4〜1 を返す', () => {
    equal(presetDifficultyToApiLevel(11, DIFFICULTY_LEVEL.HARD), 0);
    equal(presetDifficultyToApiLevel(55, DIFFICULTY_LEVEL.EASY), 0);
    equal(presetDifficultyToApiLevel(601, DIFFICULTY_LEVEL.HARD), 4);
    equal(presetDifficultyToApiLevel(601, DIFFICULTY_LEVEL.MEDIUM), 3);
    equal(presetDifficultyToApiLevel(601, DIFFICULTY_LEVEL.EASY), 2);
    equal(presetDifficultyToApiLevel(601, DIFFICULTY_LEVEL.CASUAL), 1);
  });

  it('presetApiLevelToDifficulty が API の level 値を画面難易度に復元変換する', () => {
    equal(presetApiLevelToDifficulty(601, 4), DIFFICULTY_LEVEL.HARD);
    equal(presetApiLevelToDifficulty(601, 3), DIFFICULTY_LEVEL.MEDIUM);
    equal(presetApiLevelToDifficulty(601, 2), DIFFICULTY_LEVEL.EASY);
    equal(presetApiLevelToDifficulty(601, 1), DIFFICULTY_LEVEL.CASUAL);
    equal(presetApiLevelToDifficulty(601, 0), DIFFICULTY_LEVEL.HARD);
    equal(presetApiLevelToDifficulty(601, 5), DIFFICULTY_LEVEL.HARD);
    equal(presetApiLevelToDifficulty(11, 3), DIFFICULTY_LEVEL.HARD);
    equal(presetApiLevelToDifficulty(11, 0), DIFFICULTY_LEVEL.HARD);
  });

  it('convertPresetRecordsToUploadedPresets は ver=2 を復元し壊れたレコードをスキップする', () => {
    const { ships, items, enemies } = createFixtureMasters();
    const manager = createSampleManager();
    const temp = new SaveData();
    temp.tempData = [manager];
    temp.tempIndex = 0;
    temp.saveManagerData();

    const records: PresetRecord[] = [
      {
        id: 'ok-1',
        map: 11,
        level: 0,
        name: 'テスト編成',
        data: LZString.compressToBase64(temp.manager),
        memo: 'メモ本文',
        user: '提督A',
        ver: 2,
        createdAt: Date.UTC(2026, 0, 15, 3, 4, 5),
      },
      {
        id: 'broken-1',
        map: 11,
        level: 0,
        name: '破損',
        data: 'not-valid-base64!!!',
        memo: '',
        user: '',
        ver: 2,
        createdAt: Date.UTC(2026, 0, 15, 3, 4, 5),
      },
    ];

    const converted = convertPresetRecordsToUploadedPresets(records, items, ships, enemies);
    equal(converted.length, 1);
    equal(converted[0].id, 'ok-1');
    equal(converted[0].name, 'テスト編成');
    equal(converted[0].memo, 'メモ本文');
    equal(converted[0].user, '提督A');
    equal(converted[0].ships[0].data.id, 83);
    // clearUniqueId=true により uniqueId が引き継がれない
    equal(converted[0].ships[0].uniqueId, 0);
  });

  it('validatePresetUploadForm が必須チェックとコードポイント上限を検証する', () => {
    equal(validatePresetUploadForm({ name: '', memo: 'ok', user: '' }).nameErrorKey, 'SaveData.編成名は必須です。');
    equal(validatePresetUploadForm({ name: 'a'.repeat(101), memo: 'ok', user: '' }).nameErrorKey, 'SaveData.1～100文字以内で入力してください。');
    equal(validatePresetUploadForm({ name: 'ok', memo: '', user: '' }).memoErrorKey, 'SaveData.補足情報は必須です。');
    equal(validatePresetUploadForm({ name: 'ok', memo: 'a'.repeat(10001), user: '' }).memoErrorKey, 'Home.補足情報が長すぎるため共有できません。');
    equal(validatePresetUploadForm({ name: 'ok', memo: 'ok', user: 'u'.repeat(21) }).userErrorKey, 'SaveData.0～20文字以内で入力してください。');

    const emoji20 = '🚢'.repeat(20);
    const valid = validatePresetUploadForm({ name: '編成名', memo: '補足', user: emoji20 });
    equal(valid.valid, true);
  });
});
