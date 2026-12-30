import { deepEqual, equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import Airbase from '../src/classes/airbase/airbase';
import AirbaseInfo from '../src/classes/airbase/airbaseInfo';
import CalcManager from '../src/classes/calcManager';
import { AB_MODE, FLEET_TYPE } from '../src/classes/const';
import Fleet from '../src/classes/fleet/fleet';
import FleetInfo from '../src/classes/fleet/fleetInfo';
import Ship from '../src/classes/fleet/ship';
import ShipMaster from '../src/classes/fleet/shipMaster';
import Item from '../src/classes/item/item';
import ItemMaster from '../src/classes/item/itemMaster';
import type { MasterMap, MasterWorld } from '../src/classes/interfaces/master';
import type { UploadedPreset } from '../src/classes/interfaces/uploadedPreset';
import {
  buildPresetWorldTabs,
  extractPresetSummary,
  findPresetMapOption,
  formatAreaCode,
  presetApiLevelToDifficultyKey,
} from '../src/lib/presetListHelper';

function createMasters() {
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

  const fighter = new ItemMaster({
    id: 21,
    type: 6,
    itype: 6,
    name: '零式艦戦52型',
    antiAir: 6,
    canRemodel: 1,
    radius: 6,
    cost: 5,
  });

  return { akagi, fighter };
}

describe('presetListHelper', () => {
  describe('formatAreaCode', () => {
    it('通常海域を 1-1 / 7-5 形式で整形する', () => {
      equal(formatAreaCode(11), '1-1');
      equal(formatAreaCode(75), '7-5');
    });

    it('イベント海域を E-x 形式で整形する', () => {
      equal(formatAreaCode(481), 'E-1');
      equal(formatAreaCode(566), 'E-6');
    });
  });

  describe('buildPresetWorldTabs / findPresetMapOption', () => {
    const worlds: MasterWorld[] = [
      { world: 1, name: '鎮守府海域' },
      { world: 2, name: '南西諸島海域' },
      { world: 60, name: 'イベント海域' },
    ];
    const maps: MasterMap[] = [
      { area: 11, name: '鎮守府正面海域', boss: ['C'], has_detail: 1, has_air_raid: 0 },
      { area: 12, name: '南西諸島沖', boss: ['E'], has_detail: 1, has_air_raid: 0 },
      { area: 601, name: '第一作戦', boss: ['Z'], has_detail: 1, has_air_raid: 1 },
    ];

    it('マップが存在しないワールドを除外し、海域コードを付与する', () => {
      const tabs = buildPresetWorldTabs(worlds, maps);
      equal(tabs.length, 2);
      equal(tabs[0].code, '1');
      equal(tabs[0].isEvent, false);
      deepEqual(tabs[0].maps.map((m) => m.code), ['1-1', '1-2']);
      equal(tabs[1].code, 'E');
      equal(tabs[1].isEvent, true);
      equal(tabs[1].maps[0].code, 'E-1');
    });

    it('指定海域コードのオプションを検索できる', () => {
      const tabs = buildPresetWorldTabs(worlds, maps);
      equal(findPresetMapOption(tabs, 12)?.name, '南西諸島沖');
      equal(findPresetMapOption(tabs, 601)?.code, 'E-1');
      equal(findPresetMapOption(tabs, 999), undefined);
    });
  });

  describe('presetApiLevelToDifficultyKey', () => {
    it('API の難易度値を翻訳キーへ変換する', () => {
      equal(presetApiLevelToDifficultyKey(4), 'Difficulty.甲');
      equal(presetApiLevelToDifficultyKey(3), 'Difficulty.乙');
      equal(presetApiLevelToDifficultyKey(2), 'Difficulty.丙');
      equal(presetApiLevelToDifficultyKey(1), 'Difficulty.丁');
      equal(presetApiLevelToDifficultyKey(0), '');
    });
  });

  describe('extractPresetSummary', () => {
    it('通常艦隊のサマリーと非長文メモを抽出する', () => {
      const { akagi, fighter } = createMasters();
      const ship = new Ship({
        master: akagi,
        items: [new Item({ master: fighter, slot: 20, level: 120, remodel: 10 })],
        isActive: true,
      });
      const inactiveShip = new Ship({
        master: akagi,
        isActive: false,
      });
      const fleet0 = new Fleet({ ships: [ship, inactiveShip] });
      const manager = new CalcManager();
      manager.fleetInfo = new FleetInfo({ fleets: [fleet0], isUnion: false, fleetType: FLEET_TYPE.SINGLE });

      const preset: UploadedPreset = {
        id: 'p1',
        map: 11,
        name: '1-1テスト',
        ships: fleet0.ships,
        ships2: [],
        manager,
        user: '提督',
        memo: '短いメモ',
        level: 0,
        createdAt: '2026/01/10 12:00:00',
        ver: 2,
      };

      const summary = extractPresetSummary(preset);
      equal(summary.isUnion, false);
      equal(summary.fleetTypeKey, 'Fleet.通常艦隊');
      equal(summary.shipCount, 1);
      equal(summary.fleet1Ships.length, 1);
      equal(summary.fleet2Ships.length, 0);
      equal(summary.airPower, fleet0.fullAirPower);
      equal(summary.fleetSpeed, fleet0.fleetSpeed);
      equal(summary.activeAirbases.length, 0);
      equal(summary.difficultyTextKey, '');
      equal(summary.hasLongMemo, false);
    });

    it('連合艦隊・イベント難易度・基地航空隊・長文メモを抽出する', () => {
      const { akagi, fighter } = createMasters();
      const mainShip = new Ship({
        master: akagi,
        items: [new Item({ master: fighter, slot: 20, level: 120, remodel: 0 })],
        isActive: true,
      });
      const escortShip = new Ship({
        master: akagi,
        items: [new Item({ master: fighter, slot: 10, level: 120, remodel: 0 })],
        isActive: true,
      });
      const fleet0 = new Fleet({ ships: [mainShip], isUnion: true });
      const fleet1 = new Fleet({ ships: [escortShip], isUnion: true });
      const manager = new CalcManager();
      manager.fleetInfo = new FleetInfo({
        fleets: [fleet0, fleet1],
        isUnion: true,
        fleetType: FLEET_TYPE.CTF,
      });
      manager.airbaseInfo = new AirbaseInfo({
        airbases: [
          new Airbase({ mode: AB_MODE.BATTLE, items: [new Item({ master: fighter, slot: 18 })] }),
          new Airbase({ mode: AB_MODE.WAIT, items: [new Item({ master: fighter, slot: 18 })] }),
          new Airbase({ mode: AB_MODE.DEFENSE, items: [new Item({ master: fighter, slot: 18 })] }),
        ],
      });

      const preset: UploadedPreset = {
        id: 'p2',
        map: 601,
        name: 'E-1甲テスト',
        ships: fleet0.ships,
        ships2: fleet1.ships,
        manager,
        user: '提督',
        memo: '1行目\n2行目\n3行目\n4行目\n5行目',
        level: 4,
        createdAt: '2026/01/10 12:00:00',
        ver: 2,
      };

      const summary = extractPresetSummary(preset);
      equal(summary.isUnion, true);
      equal(summary.fleetTypeKey, 'Fleet.空母機動部隊');
      equal(summary.shipCount, 2);
      equal(summary.fleet1Ships.length, 1);
      equal(summary.fleet2Ships.length, 1);
      equal(summary.difficultyTextKey, 'Difficulty.甲');
      equal(summary.activeAirbases.length, 2);
      equal(summary.activeAirbases[0].index, 1);
      equal(summary.activeAirbases[0].isDefense, false);
      equal(summary.activeAirbases[1].index, 3);
      equal(summary.activeAirbases[1].isDefense, true);
      deepEqual(summary.activeAirbases[0].itemIconIds, [fighter.iconTypeId]);
      equal(summary.hasLongMemo, true);
    });
  });
});
