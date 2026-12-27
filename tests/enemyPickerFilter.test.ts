import { equal, ok } from 'node:assert/strict';
import { describe, it } from 'node:test';
import EnemyMaster from '../src/classes/enemy/enemyMaster';
import ItemMaster from '../src/classes/item/itemMaster';
import {
  buildEnemyPickerGroups,
  flattenEnemyGroupsToVirtualRows,
  getAvailableEnemyShipTypes,
} from '../src/composables/enemyPickerFilter';

function makeEnemy(id: number, name: string, type: number, speed = 10, items: number[] = []): EnemyMaster {
  return new EnemyMaster({
    id,
    name,
    type,
    hp: 40,
    aa: 10,
    armor: 20,
    slot_count: items.length,
    speed,
    slots: items.map(() => 0),
    items,
    unknown: 0,
  });
}

describe('enemyPickerFilter', () => {
  const defaultEnemies = [
    makeEnemy(1501, '駆逐イ級', 2),
    makeEnemy(1502, '駆逐ロ級', 2),
    makeEnemy(1505, '軽巡ホ級', 3),
    makeEnemy(1573, '港湾棲姫', 10, 0),
  ];

  it('存在する艦種タブだけを抽出する', () => {
    const tabs = getAvailableEnemyShipTypes(defaultEnemies);
    ok(tabs.length > 0);
    ok(tabs.some((t) => t.types.includes(2)));
    ok(!tabs.some((t) => t.types.includes(13)));
  });

  it('キーワード・地上施設・艦種フィルタと manualEnemies 優先が動作する', () => {
    const gun = new ItemMaster({ id: 1501, name: 'Gun', type: 1, itype: 1 });
    const manual = [makeEnemy(1501, '駆逐イ級', 2, 10, [1501])];

    const byKeyword = buildEnemyPickerGroups({
      defaultEnemies,
      manualEnemies: manual,
      items: [gun],
      keyword: '1501',
      isLandBase: false,
      selectedType: undefined,
      needTrans: false,
      translate: (k) => k,
    });
    equal(byKeyword.length, 1);
    equal(byKeyword[0].enemies[0].items[0].data.id, 1501);

    const byLandBase = buildEnemyPickerGroups({
      defaultEnemies,
      manualEnemies: manual,
      items: [gun],
      keyword: '',
      isLandBase: true,
      selectedType: undefined,
      needTrans: false,
      translate: (k) => k,
    });
    equal(byLandBase.length, 1);
    equal(byLandBase[0].enemies[0].data.id, 1573);

    const byType = buildEnemyPickerGroups({
      defaultEnemies,
      manualEnemies: manual,
      items: [gun],
      keyword: '',
      isLandBase: false,
      selectedType: { text: '駆逐艦', types: [2] },
      needTrans: false,
      translate: (k) => k,
    });
    equal(byType.length, 2);
  });

  it('flattenEnemyGroupsToVirtualRows がヘッダー行とカード行へ分割する', () => {
    const groups = buildEnemyPickerGroups({
      defaultEnemies: [
        makeEnemy(1501, '駆逐イ級 A', 2),
        makeEnemy(1502, '駆逐イ級 B', 2),
        makeEnemy(1503, '駆逐イ級 C', 2),
      ],
      manualEnemies: [],
      items: [],
      keyword: '',
      isLandBase: false,
      selectedType: { text: '駆逐艦', types: [2] },
      needTrans: false,
      translate: (k) => k,
    });

    const rows = flattenEnemyGroupsToVirtualRows(groups, 2);
    equal(rows.length, 3);
    equal(rows[0].kind, 'header');
    equal(rows[1].kind, 'cards');
    equal(rows[2].kind, 'cards');
    if (rows[1].kind === 'cards' && rows[2].kind === 'cards') {
      equal(rows[1].enemies.length, 2);
      equal(rows[2].enemies.length, 1);
    }
  });
});
