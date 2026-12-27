import { deepEqual, equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CELL_TYPE, DIFFICULTY_LEVEL, FORMATION } from '../src/classes/const';
import CellMaster from '../src/classes/enemy/cellMaster';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import {
  buildCommittedNodes,
  buildCommittedNodesByEntries,
  buildEnemyFleetPatternsForCell,
  buildMapNodeMetas,
  buildMapNodes,
  buildWorldAreaGroups,
  getAreaCellOptions,
  getCellIconPathByType,
  getDifficultyRawLevel,
  isEventArea,
  resolveInitialWorldArea,
} from '../src/composables/worldPickerLogic';

describe('worldPickerLogic', () => {
  it('buildWorldAreaGroups と難易度・イベント判定が動作する', () => {
    const groups = buildWorldAreaGroups(
      [{ world: 1, name: '鎮守府海域' }, { world: 58, name: 'イベント' }],
      [
        { area: 11, name: '鎮守府正面海域', boss: ['C'], has_detail: 0, has_air_raid: 0 },
        { area: 581, name: '前段作戦', boss: ['Z'], has_detail: 1, has_air_raid: 1 },
      ],
    );
    equal(groups.length, 2);
    equal(groups[0].options[0].label, '1-1：鎮守府正面海域');
    equal(groups[1].options[0].label, 'E-1：前段作戦');
    equal(isEventArea(11), false);
    equal(isEventArea(581), true);
    equal(getDifficultyRawLevel(DIFFICULTY_LEVEL.HARD), 4);
    equal(getDifficultyRawLevel(DIFFICULTY_LEVEL.CASUAL), 1);
  });

  it('resolveInitialWorldArea が直前の海域、末尾側の入力済み海域、先頭海域の順に決める', () => {
    const worlds = [{ world: 1, name: '鎮守府海域' }];
    equal(resolveInitialWorldArea(65, [11, 0], worlds), 65);
    equal(resolveInitialWorldArea(0, [11, 54, 0], worlds), 54);
    equal(resolveInitialWorldArea(0, [0, 0], worlds), 11);
    equal(resolveInitialWorldArea(0, [], []), 11);
  });

  it('getAreaCellOptions が重複を除去し空襲を先頭へ並べる', () => {
    const cells = [
      new CellMaster({ a: 65, n: 'A', d: 'パターン1', l: 0, t: CELL_TYPE.NORMAL, f: 1, r: [1], e: [1], c: '10,20' }),
      new CellMaster({ a: 65, n: 'A', d: 'パターン2', l: 0, t: CELL_TYPE.NORMAL, f: 1, r: [1], e: [1], c: '10,20' }),
      new CellMaster({ a: 65, n: '空襲', d: '', l: 0, t: CELL_TYPE.AIR_RAID, f: 3, r: [0], e: [1], c: '30,40' }),
    ];

    const res = getAreaCellOptions(cells, 65, 4);
    equal(res.imgMapItems.length, 2);
    equal(res.cellOptions[0].label, '空襲');
    equal(res.cellOptions[1].label, 'A');
    // 元の coords は破壊されない
    equal(cells[0].coords, '10,20');

    const nodes = buildMapNodes(res.imgMapItems);
    deepEqual(nodes[0], { index: 0, nodeName: 'A', x: 20, y: 30 });
    const committed = buildCommittedNodes(nodes, ['A', '空襲', 'A']);
    equal(committed[0].label, '1,3');
    equal(committed[1].label, '2');
  });

  it('buildEnemyFleetPatternsForCell が状況に応じて味方陣形を自動設定する', () => {
    const dd = new EnemyMaster({ id: 1501, name: '駆逐イ級', type: 2, hp: 20, aa: 5, armor: 5, slot_count: 0, speed: 10, slots: [], items: [], unknown: 0 });
    const ss = new EnemyMaster({ id: 1530, name: '潜水カ級', type: 13, hp: 19, aa: 0, armor: 7, slot_count: 0, speed: 5, slots: [], items: [], unknown: 0 });
    const cells = [
      new CellMaster({ a: 581, n: 'A', d: '前哨', l: 4, t: CELL_TYPE.AIR_RAID, f: FORMATION.DIAMOND, r: [0], e: [1], c: '0,0' }),
      new CellMaster({ a: 581, n: 'B', d: '夜戦', l: 4, t: CELL_TYPE.NIGHT, f: FORMATION.LINE_AHEAD, r: [2], e: [1], c: '0,0' }),
      new CellMaster({ a: 15, n: 'C', d: '潜水', l: 0, t: CELL_TYPE.NORMAL, f: FORMATION.ECHELON, r: [3], e: [30], c: '0,0' }),
      new CellMaster({ a: 11, n: 'D', d: '通常', l: 0, t: CELL_TYPE.NORMAL, f: FORMATION.LINE_AHEAD, r: [1], e: [1], c: '0,0' }),
    ];

    const airRaid = buildEnemyFleetPatternsForCell({ allCells: cells, clickedCell: cells[0], rawLevel: 4, enemiesMaster: [dd, ss], items: [] });
    equal(airRaid.isAirRaid, true);
    equal(airRaid.fleetPatterns[0].mainFleetFormation, FORMATION.DIAMOND);

    const night = buildEnemyFleetPatternsForCell({ allCells: cells, clickedCell: cells[1], rawLevel: 4, enemiesMaster: [dd, ss], items: [] });
    equal(night.fleetPatterns[0].mainFleetFormation, FORMATION.VANGUARD);

    const sub = buildEnemyFleetPatternsForCell({ allCells: cells, clickedCell: cells[2], rawLevel: 4, enemiesMaster: [dd, ss], items: [] });
    equal(sub.fleetPatterns[0].mainFleetFormation, FORMATION.LINE_ABREAST);

    const normal = buildEnemyFleetPatternsForCell({ allCells: cells, clickedCell: cells[3], rawLevel: 4, enemiesMaster: [dd, ss], items: [] });
    equal(normal.fleetPatterns[0].mainFleetFormation, FORMATION.LINE_AHEAD);
  });

  it('buildMapNodeMetas がボス判定・アイコン・半径・座標を返す', () => {
    const cells = [
      new CellMaster({ a: 581, n: 'A', d: '', l: 4, t: CELL_TYPE.NORMAL, f: 1, r: [3], e: [1], c: '10,20' }),
      new CellMaster({ a: 581, n: 'B', d: '', l: 4, t: CELL_TYPE.AIR_RAID, f: 3, r: [4, 5], e: [1], c: '40,60' }),
      new CellMaster({ a: 581, n: 'Z', d: '', l: 4, t: CELL_TYPE.GRAND, f: 4, r: [7], e: [1], c: '100,80' }),
    ];
    const maps = [
      { area: 581, name: '前段作戦', boss: ['Z'], has_detail: 1, has_air_raid: 1 },
    ];

    const metas = buildMapNodeMetas(cells, maps);
    equal(metas.length, 3);
    deepEqual(metas[0], {
      index: 0,
      nodeName: 'A',
      x: 20,
      y: 30,
      cellType: CELL_TYPE.NORMAL,
      isBoss: false,
      radius: [3],
      iconPath: 'img/util/cells/NORMAL.png',
    });
    equal(metas[1].isBoss, false);
    equal(metas[1].iconPath, 'img/util/cells/AIR_RAID.png');
    deepEqual(metas[1].radius, [4, 5]);
    equal(metas[2].isBoss, true);
    equal(metas[2].iconPath, 'img/util/cells/BOSS.png');
    equal(getCellIconPathByType(CELL_TYPE.NIGHT, false), 'img/util/cells/NIGHT.png');
    equal(getCellIconPathByType(CELL_TYPE.NORMAL, true), 'img/util/cells/BOSS.png');
  });

  it('buildCommittedNodesByEntries が通し番号を維持して集計する', () => {
    const mapNodes = [
      { index: 0, nodeName: 'A', x: 10, y: 20 },
      { index: 1, nodeName: 'B', x: 50, y: 40 },
      { index: 2, nodeName: 'C', x: 90, y: 60 },
    ];
    const entries = [
      { nodeName: 'A', order: 1 },
      { nodeName: 'A', order: 2 },
      { nodeName: 'UNKNOWN', order: 3 },
      { nodeName: 'B', order: 4 },
      { nodeName: 'C', order: 5 },
      { nodeName: 'A', order: 6 },
    ];

    const committed = buildCommittedNodesByEntries(mapNodes, entries);
    equal(committed.length, 3);
    equal(committed[0].label, '1,2,6');
    equal(committed[1].label, '4');
    equal(committed[2].label, '5');
  });
});
