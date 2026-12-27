import { deepEqual, equal, ok } from 'node:assert/strict';
import { describe, it } from 'node:test';
import Airbase from '../src/classes/airbase/airbase';
import AirbaseInfo from '../src/classes/airbase/airbaseInfo';
import Const, { AB_MODE, CELL_TYPE, FORMATION } from '../src/classes/const';
import BattleInfo from '../src/classes/enemy/battleInfo';
import Enemy from '../src/classes/enemy/enemy';
import EnemyFleet from '../src/classes/enemy/enemyFleet';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import type { MasterMap } from '../src/classes/interfaces/master';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  adjustEnemyFleetFormationForUnion,
  buildBattleRouteInfo,
  changeEnemyFleetCellType,
  clampAirbaseTargetsForBattleCount,
  formatBattleRoute,
  formatEnemyDisplayName,
  getEnemyCellIconPath,
  isBossCell,
  isOnlyOnceBossBattle,
  removeEnemyFromFleet,
  replaceEnemyInFleet,
  replaceEnemyMasterInBattleInfo,
  toggleEnemyDisabledStage2,
} from '../src/composables/enemyMutations';

function makeEnemyMaster(id: number, name: string, items: number[] = [], slots: number[] = []): EnemyMaster {
  return new EnemyMaster({
    id,
    name,
    type: 2,
    hp: 30,
    aa: 10,
    armor: 15,
    slot_count: items.length,
    speed: 10,
    slots,
    items,
    unknown: 0,
  });
}

describe('enemyMutations', () => {
  it('clampAirbaseTargetsForBattleCount が戦闘回数超過ターゲットを丸める', () => {
    const ab1 = new Airbase({ mode: AB_MODE.BATTLE, battleTarget: [0, 4] });
    const ab2 = new Airbase({ mode: AB_MODE.BATTLE, battleTarget: [2, 3] });
    const info = new AirbaseInfo({ airbases: [ab1, ab2, new Airbase()], difficultyLevel: 2, isDefense: true });

    const clamped = clampAirbaseTargetsForBattleCount(info, 2);
    equal(clamped.difficultyLevel, 2);
    equal(clamped.isDefense, true);
    deepEqual(clamped.airbases[0].battleTarget, [0, 1]);
    deepEqual(clamped.airbases[1].battleTarget, [1, 1]);
    equal(clamped.calculated, true);
  });

  it('adjustEnemyFleetFormationForUnion が連合時のみ陣形を変換する', () => {
    const fDiamond = new EnemyFleet({ mainFleetFormation: FORMATION.DIAMOND });
    const fAhead = new EnemyFleet({ mainFleetFormation: FORMATION.LINE_AHEAD });
    const fAbreast = new EnemyFleet({ mainFleetFormation: FORMATION.LINE_ABREAST });

    equal(adjustEnemyFleetFormationForUnion(fDiamond, false).mainFleetFormation, FORMATION.DIAMOND);
    equal(adjustEnemyFleetFormationForUnion(fDiamond, true).mainFleetFormation, FORMATION.FORMATION3);
    equal(adjustEnemyFleetFormationForUnion(fAhead, true).mainFleetFormation, FORMATION.FORMATION4);
    equal(adjustEnemyFleetFormationForUnion(fAbreast, true).mainFleetFormation, FORMATION.FORMATION1);
  });

  it('changeEnemyFleetCellType が連合と通常の間で 6/12 隻を自動切替する', () => {
    const normal = new EnemyFleet({ cellType: CELL_TYPE.NORMAL });
    equal(normal.enemies.length, 6);

    const union = changeEnemyFleetCellType(normal, CELL_TYPE.GRAND);
    equal(union.isUnion, true);
    equal(union.enemies.length, 12);
    equal(union.enemies[6].isEscort, true);

    const reverted = changeEnemyFleetCellType(union, CELL_TYPE.NORMAL);
    equal(reverted.isUnion, false);
    equal(reverted.enemies.length, 6);
  });

  it('replaceEnemyInFleet / removeEnemyFromFleet / toggleEnemyDisabledStage2 が非破壊に更新する', () => {
    const gun = new ItemMaster({ id: 1501, name: 'Enemy Gun', type: 1, itype: 1 });
    const em = makeEnemyMaster(1501, '駆逐イ級', [1501], [0]);
    const fleet = new EnemyFleet({ cellType: CELL_TYPE.GRAND });

    const withEnemy = replaceEnemyInFleet(fleet, 6, em, [gun]);
    equal(withEnemy.enemies[6].data.id, 1501);
    equal(withEnemy.enemies[6].isEscort, true);
    equal(fleet.enemies[6]?.data.id ?? 0, 0);

    const toggled = toggleEnemyDisabledStage2(withEnemy, 6);
    equal(toggled.enemies[6].disabledMainAerialPhase, true);
    equal(withEnemy.enemies[6].disabledMainAerialPhase, false);

    const removed = removeEnemyFromFleet(toggled, 6);
    equal(removed.enemies[6].data.id, 0);
    equal(removed.enemies[6].isEscort, true);
  });

  it('replaceEnemyMasterInBattleInfo が通常戦闘と空襲編成の双方を置換しフラグを引き継ぐ', () => {
    const plane = new ItemMaster({ id: 1506, name: 'Abyssal Fighter', type: 6, itype: 6, antiAir: 5 });
    const orig = makeEnemyMaster(1525, '空母ヲ級', [], []);
    const updatedMaster = makeEnemyMaster(1525, '空母ヲ級', [1506], [18]);

    const e1 = Enemy.createEnemyFromMaster(orig, false, [plane]);
    e1.disabledMainAerialPhase = true;
    const e2 = Enemy.createEnemyFromMaster(orig, false, [plane]);

    const info = new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet({ enemies: [e1] })],
      airRaidFleet: new EnemyFleet({ enemies: [e2] }),
    });

    const res = replaceEnemyMasterInBattleInfo(info, updatedMaster, [plane]);
    equal(res.updated, true);
    equal(res.battleInfo.fleets[0].enemies[0].items[0].data.id, 1506);
    equal(res.battleInfo.fleets[0].enemies[0].disabledMainAerialPhase, true);
    equal(res.battleInfo.airRaidFleet.enemies[0].items[0].data.id, 1506);

    const noChange = replaceEnemyMasterInBattleInfo(info, makeEnemyMaster(9999, 'X'), [plane]);
    equal(noChange.updated, false);
  });

  it('formatBattleRoute と isOnlyOnceBossBattle の判定が旧仕様と一致する', () => {
    const em = makeEnemyMaster(1501, '駆逐イ級');
    const enemy = Enemy.createEnemyFromMaster(em, false, []);
    const maps: MasterMap[] = [{ area: 11, name: '鎮守府正面海域', boss: ['C'], has_detail: 0, has_air_raid: 0 }];

    const singleBoss = new BattleInfo({
      battleCount: 1,
      fleets: [new EnemyFleet({ enemies: [enemy], area: 11, nodeName: 'C' })],
    });
    equal(formatBattleRoute(singleBoss), '1-1 : C');
    equal(isOnlyOnceBossBattle(singleBoss, maps, false), true);
    equal(isOnlyOnceBossBattle(singleBoss, maps, true), false);

    const multi = new BattleInfo({
      battleCount: 2,
      fleets: [
        new EnemyFleet({ enemies: [enemy], area: 11, nodeName: '' }),
        new EnemyFleet({ enemies: [enemy], area: 411, nodeName: 'C' }),
      ],
    });
    equal(formatBattleRoute(multi), 'E-1 : ? → C');
    equal(isOnlyOnceBossBattle(multi, maps, false), false);
    ok(formatEnemyDisplayName('駆逐イ級', false, (k) => k) === '駆逐イ級');
  });

  it('Const.CELL_TYPES のレーダーが CELL_TYPE.RADAR で重複がない', () => {
    const radar = Const.CELL_TYPES.find((v) => v.text === 'レーダー');
    equal(radar?.value, CELL_TYPE.RADAR);
    const values = Const.CELL_TYPES.map((v) => v.value);
    equal(new Set(values).size, values.length);
  });

  it('isBossCell と getEnemyCellIconPath がマス種別とボス優先を正しく返す', () => {
    const maps: MasterMap[] = [{ area: 11, name: '鎮守府正面海域', boss: ['C'], has_detail: 0, has_air_raid: 0 }];

    equal(isBossCell(new EnemyFleet({ area: 11, nodeName: 'C' }), maps), true);
    equal(isBossCell(new EnemyFleet({ area: 11, nodeName: 'B' }), maps), false);
    equal(isBossCell(new EnemyFleet({ area: 12, nodeName: 'C' }), maps), false);
    equal(isBossCell(new EnemyFleet({ area: 0, nodeName: 'C' }), maps), false);

    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.NORMAL }), maps), 'img/util/cells/NORMAL.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.GRAND }), maps), 'img/util/cells/NORMAL.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.AIR_RAID }), maps), 'img/util/cells/AIR_RAID.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.HIGH_AIR_RAID }), maps), 'img/util/cells/AIR_RAID.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.SUPER_HIGH_AIR_RAID }), maps), 'img/util/cells/AIR_RAID.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.NIGHT }), maps), 'img/util/cells/NIGHT.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.AERIAL_COMBAT }), maps), 'img/util/cells/AERIAL_COMBAT.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.AIR_SUPPORTED_ASW }), maps), 'img/util/cells/AIR_SUPPORTED_ASW.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ cellType: CELL_TYPE.RADAR }), maps), 'img/util/cells/RADAR.png');

    // ボス優先（通常・連合・その他）
    equal(getEnemyCellIconPath(new EnemyFleet({ area: 11, nodeName: 'C', cellType: CELL_TYPE.NORMAL }), maps), 'img/util/cells/BOSS.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ area: 11, nodeName: 'C', cellType: CELL_TYPE.GRAND }), maps), 'img/util/cells/BOSS.png');
    equal(getEnemyCellIconPath(new EnemyFleet({ area: 11, nodeName: 'C', cellType: CELL_TYPE.AIR_RAID }), maps), 'img/util/cells/BOSS.png');

    // 防空モード
    equal(getEnemyCellIconPath(new EnemyFleet({ area: 11, nodeName: 'C', cellType: CELL_TYPE.NORMAL }), maps, true), 'img/util/cells/AIR_RAID.png');
  });

  it('buildBattleRouteInfo が空で null、9戦構成（?・ボス含む）で期待通りの情報を返す', () => {
    const maps: MasterMap[] = [{ area: 571, name: 'E-1', boss: ['Z'], has_detail: 0, has_air_raid: 0 }];
    const emptyInfo = new BattleInfo({ battleCount: 1, fleets: [new EnemyFleet()] });
    equal(buildBattleRouteInfo(emptyInfo, maps), null);

    const routeInfo = buildBattleRouteInfo(new BattleInfo({
      battleCount: 9,
      fleets: [
        new EnemyFleet({ area: 571, nodeName: 'A', cellType: CELL_TYPE.NORMAL }),
        new EnemyFleet({ area: 571, nodeName: 'B', cellType: CELL_TYPE.AIR_RAID }),
        new EnemyFleet({ area: 571, nodeName: '', cellType: CELL_TYPE.AIR_SUPPORTED_ASW }),
        new EnemyFleet({ area: 571, nodeName: 'D', cellType: CELL_TYPE.NIGHT }),
        new EnemyFleet({ area: 571, nodeName: 'E', cellType: CELL_TYPE.AERIAL_COMBAT }),
        new EnemyFleet({ area: 571, nodeName: 'F', cellType: CELL_TYPE.RADAR }),
        new EnemyFleet({ area: 571, nodeName: 'G', cellType: CELL_TYPE.HIGH_AIR_RAID }),
        new EnemyFleet({ area: 571, nodeName: 'H', cellType: CELL_TYPE.GRAND }),
        new EnemyFleet({ area: 571, nodeName: 'Z', cellType: CELL_TYPE.GRAND }),
      ],
    }), maps);

    ok(routeInfo !== null);
    equal(routeInfo.mapLabel, 'E-1');
    equal(routeInfo.nodes.length, 9);
    deepEqual(routeInfo.nodes.map((n) => n.nodeName), ['A', 'B', '?', 'D', 'E', 'F', 'G', 'H', 'Z']);
    deepEqual(routeInfo.nodes.map((n) => n.iconPath), [
      'img/util/cells/NORMAL.png',
      'img/util/cells/AIR_RAID.png',
      'img/util/cells/AIR_SUPPORTED_ASW.png',
      'img/util/cells/NIGHT.png',
      'img/util/cells/AERIAL_COMBAT.png',
      'img/util/cells/RADAR.png',
      'img/util/cells/AIR_RAID.png',
      'img/util/cells/NORMAL.png',
      'img/util/cells/BOSS.png',
    ]);
    deepEqual(routeInfo.nodes.map((n) => n.isBoss), [false, false, false, false, false, false, false, false, true]);
  });
});
