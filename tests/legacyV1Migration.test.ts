import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import LZString from 'lz-string';
import ShipMaster from '../src/classes/fleet/shipMaster';
import ItemStock from '../src/classes/item/itemStock';
import SaveData from '../src/classes/saveData/saveData';
import { flattenSubtreeUnderParent } from '../src/classes/saveData/saveDataRecord';
import {
  convertLegacyV1Presets,
  convertLegacyV1Stocks,
  parseLegacyV1Presets,
  parseLegacyV1Setting,
  parseLegacyV1Stocks,
} from '../src/lib/legacyV1Migration';

describe('legacyV1Migration parsers', () => {
  it('parseLegacyV1Presets: 非空配列のみ返し、空・破損 JSON・非配列は null を返す', () => {
    assert.equal(parseLegacyV1Presets(null), null);
    assert.equal(parseLegacyV1Presets(''), null);
    assert.equal(parseLegacyV1Presets('[]'), null);
    assert.equal(parseLegacyV1Presets('{"a":1}'), null);
    assert.equal(parseLegacyV1Presets('{broken'), null);
    assert.deepEqual(parseLegacyV1Presets('[["1","編成A",""]]'), [['1', '編成A', '']]);
    assert.deepEqual(parseLegacyV1Presets('[null,"bad",{"a":1},["1","編成B",""]]'), [['1', '編成B', '']]);
    assert.equal(parseLegacyV1Presets('[null,"bad",123]'), null);
  });

  it('parseLegacyV1Setting: オブジェクトのみ返し、不正値は undefined を返す', () => {
    assert.equal(parseLegacyV1Setting(null), undefined);
    assert.equal(parseLegacyV1Setting('[]'), undefined);
    assert.equal(parseLegacyV1Setting('{broken'), undefined);
    assert.deepEqual(
      parseLegacyV1Setting('{"presetFolders":[{"id":1,"name":"5-5"}]}'),
      { presetFolders: [{ id: 1, name: '5-5' }] },
    );
  });

  it('parseLegacyV1Stocks: 片側破損でも有効な側を維持し、両方空は hasAnyStock=false', () => {
    assert.equal(parseLegacyV1Stocks(null, null).hasAnyStock, false);
    assert.equal(parseLegacyV1Stocks('[]', '[]').hasAnyStock, false);
    assert.equal(parseLegacyV1Stocks('{broken', '[]').hasAnyStock, false);

    const partial = parseLegacyV1Stocks('{broken', '[{"id":1,"num":[1,0,0,0,0,0,0,0,0,0,0]}]');
    assert.equal(partial.hasAnyStock, true);
    assert.equal(partial.shipStocks.length, 0);
    assert.equal(partial.itemStocks.length, 1);

    const malformedEntries = parseLegacyV1Stocks(
      '[null,{"id":1},{"id":273,"details":[{"id":273,"lv":99,"exp":0,"st":[],"ex":0,"area":0}]}]',
      '[null,123,[],{"id":128,"num":[0,0,0,0,0,0,0,0,0,0,1]}]',
    );
    assert.equal(malformedEntries.hasAnyStock, true);
    assert.equal(malformedEntries.shipStocks.length, 1);
    assert.equal(malformedEntries.itemStocks.length, 1);

    const shipMaster = new ShipMaster({
      id: 541,
      album: 273,
      name: '長門改二',
    } as ConstructorParameters<typeof ShipMaster>[0]);
    const converted = convertLegacyV1Stocks({
      shipStocks: malformedEntries.shipStocks,
      itemStocks: malformedEntries.itemStocks,
      ships: [shipMaster],
    });
    assert.equal(converted.restoredShips.length, 1);
    assert.equal(converted.restoredItems.length, 1);
  });
});

describe('legacyV1Migration converters & flattenSubtreeUnderParent', () => {
  it('旧プリセットを変換し、既存 ID と衝突しない新規 ID でサブツリー追記できる', () => {
    // LZStringMod はキー文字 '+' を '_' に置換した独自アルファベットで展開するため互換エンコードする
    const rawCompressed = LZString.compressToEncodedURIComponent(
      JSON.stringify([[[], [1, 1, 1], [0, 0, 0, 0, 0, 0]], [], [], 0, 0, [], 120]),
    );
    const encoded = rawCompressed.replace(/\+/g, '_');
    const converted = convertLegacyV1Presets({
      presets: [['1', '旧編成1', encoded, 'メモ1', '2023-05-01T00:00:00Z', '10']],
      setting: { presetFolders: [{ id: 10, name: 'イベント' }] } as unknown as { presetFolders: [] },
      items: [],
      ships: [],
      defaultEnemies: [],
    });
    assert.ok(converted);
    converted.name = '引き継ぎデータ';

    const existingId = converted.id;
    const flat = flattenSubtreeUnderParent(converted, 'saved-root', new Set([existingId]), 50);
    assert.notEqual(flat.rootFolderId, existingId);
    assert.equal(flat.folders.length, 2);
    assert.equal(flat.decks.length, 1);
    assert.equal(flat.folders[0].parentId, 'saved-root');
    assert.equal(flat.folders[0].order, 50);
    assert.equal(flat.folders[0].name, '引き継ぎデータ');
    assert.equal(flat.folders[0].isReadonly, false);
    assert.equal(flat.decks[0].name, '旧編成1');
    assert.equal(flat.decks[0].remarks, 'メモ1');
    assert.equal(flat.decks[0].isUnsaved, false);
    assert.equal(flat.decks[0].isExternal, false);
  });

  it('旧在籍艦娘・所持装備データを現行配列へ変換する', () => {
    const shipMaster = new ShipMaster({
      id: 541,
      album: 273,
      name: '長門改二',
    } as ConstructorParameters<typeof ShipMaster>[0]);

    const item = new ItemStock(128);
    item.num = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2];

    const { restoredShips, restoredItems } = convertLegacyV1Stocks({
      shipStocks: [
        {
          id: 273,
          details: [{ id: 273, lv: 120, exp: 2000000, st: [1, 0, 0, 0, 5, 2, 0], ex: 1, area: 3 }],
        },
        {
          id: 99999,
          details: [{ id: 99999, lv: 1, exp: 0, st: [], ex: 0, area: 0 }],
        },
      ],
      itemStocks: [item, { id: 10, num: [1, 2] } as unknown as ItemStock],
      ships: [shipMaster],
    });

    assert.equal(restoredShips.length, 1);
    assert.equal(restoredShips[0].id, 541);
    assert.equal(restoredShips[0].level, 120);
    assert.equal(restoredShips[0].area, 3);
    assert.equal(restoredShips[0].releaseExpand, true);
    assert.equal(restoredShips[0].improvement.luck, 5);
    assert.equal(restoredShips[0].improvement.hp, 2);

    assert.equal(restoredItems.length, 1);
    assert.equal(restoredItems[0].id, 128);
    assert.equal(restoredItems[0].num[10], 2);
  });

  it('flattenSubtreeUnderParent は既存子ノードの ID もすべてユニーク化する', () => {
    const root = new SaveData('dup-root');
    root.isDirectory = true;
    root.name = 'インポート';
    const child = new SaveData('dup-deck');
    child.name = '重複ID編成';
    child.manager = '{}';
    root.childItems.push(child);

    const flat = flattenSubtreeUnderParent(root, 'parent', new Set(['dup-root', 'dup-deck']));
    assert.notEqual(flat.folders[0].id, 'dup-root');
    assert.notEqual(flat.decks[0].id, 'dup-deck');
  });
});
