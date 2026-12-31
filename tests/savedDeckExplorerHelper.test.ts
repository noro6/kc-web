import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DeckRecord, FolderRecord } from '../src/classes/saveData/saveDataRecord';
import {
  buildFolderBreadcrumbs,
  collectFolderItemCounts,
  extractDeckPreviewSummary,
  filterMovableSelection,
  matchesDeckSearch,
  sortDecks,
  sortFolders,
} from '../src/lib/savedDeckExplorerHelper';

function makeFolder(partial: Partial<FolderRecord> & { id: string; name: string }): FolderRecord {
  return {
    parentId: null,
    color: 'yellow lighten-1',
    order: 0,
    isReadonly: false,
    editedDate: 1000,
    ...partial,
  };
}

function makeDeck(partial: Partial<DeckRecord> & { id: string; name: string }): DeckRecord {
  return {
    folderId: null,
    remarks: '',
    manager: '',
    color: 'blue lighten-3',
    order: 0,
    isUnsaved: false,
    isExternal: false,
    editedDate: 1000,
    ...partial,
  };
}

describe('savedDeckExplorerHelper', () => {
  it('extractDeckPreviewSummary: 通常・連合・基地あり・不正 JSON を安全に処理する', () => {
    assert.deepEqual(extractDeckPreviewSummary(''), {
      area: 0,
      areaLabel: '',
      shipIds: [],
      shipCount: 0,
      hasAirbase: false,
      isUnion: false,
    });
    assert.equal(extractDeckPreviewSummary('{broken').shipCount, 0);

    const unionJson = JSON.stringify({
      battleInfo: { fleets: [{ area: 621 }, { area: 623 }] },
      fleetInfo: {
        isUnion: true,
        fleets: [
          { ships: [{ i: 541 }, { data: { id: 913 } }, { i: 0 }] },
          { ships: [{ i: 555 }, { i: 556 }] },
        ],
      },
      airbaseInfo: {
        airbases: [{ items: [{ i: 0 }] }, { items: [{ i: 225 }] }],
      },
    });
    const summary = extractDeckPreviewSummary(unionJson);
    assert.equal(summary.area, 623);
    assert.equal(summary.areaLabel, '#E-3');
    assert.equal(summary.isUnion, true);
    assert.equal(summary.hasAirbase, true);
    assert.equal(summary.shipCount, 4);
    assert.deepEqual(summary.shipIds, [541, 913, 555, 556]);
  });

  it('buildFolderBreadcrumbs: 階層順・存在しない ID・循環ガード', () => {
    const folders = [
      makeFolder({ id: 'root', parentId: null, name: '保存されたデータ', isReadonly: true }),
      makeFolder({ id: 'a', parentId: 'root', name: '5: 南方海域' }),
      makeFolder({ id: 'b', parentId: 'a', name: '5-5' }),
    ];
    assert.deepEqual(buildFolderBreadcrumbs(folders, 'b').map((f) => f.id), ['root', 'a', 'b']);
    assert.deepEqual(buildFolderBreadcrumbs(folders, 'missing'), []);

    const cyclic = [
      makeFolder({ id: 'x', parentId: 'y', name: 'X' }),
      makeFolder({ id: 'y', parentId: 'x', name: 'Y' }),
    ];
    const trail = buildFolderBreadcrumbs(cyclic, 'x');
    assert.equal(trail.length, 2);
  });

  it('collectFolderItemCounts: 直下件数と配下再帰合計を集計する', () => {
    const folders = [
      makeFolder({ id: 'root', parentId: null, name: 'root', isReadonly: true }),
      makeFolder({ id: 'a', parentId: 'root', name: 'A' }),
      makeFolder({ id: 'b', parentId: 'a', name: 'B' }),
    ];
    const decks = [
      makeDeck({ id: 'd1', folderId: 'root', name: 'D1' }),
      makeDeck({ id: 'd2', folderId: 'a', name: 'D2' }),
      makeDeck({ id: 'd3', folderId: 'b', name: 'D3' }),
      makeDeck({ id: 'd4', folderId: 'b', name: 'D4' }),
    ];
    const counts = collectFolderItemCounts(folders, decks);
    assert.deepEqual(counts.get('root'), { directFolders: 1, directDecks: 1, totalDecks: 4 });
    assert.deepEqual(counts.get('a'), { directFolders: 1, directDecks: 1, totalDecks: 3 });
    assert.deepEqual(counts.get('b'), { directFolders: 0, directDecks: 2, totalDecks: 2 });
  });

  it('matchesDeckSearch / sortFolders / sortDecks の並び替えと海域未設定末尾固定', () => {
    const d1 = makeDeck({ id: 'd1', name: '5-5-10', remarks: 'ボス撃破', order: 20, editedDate: 100 });
    const d2 = makeDeck({ id: 'd2', name: '5-5-2', remarks: '', order: 10, editedDate: 300 });
    const d3 = makeDeck({ id: 'd3', name: '未設定編成', remarks: '', order: 30, editedDate: 200 });
    const summaryMap = new Map([
      ['d1', { area: 55, areaLabel: '#5-5', shipIds: [], shipCount: 0, hasAirbase: false, isUnion: false }],
      ['d2', { area: 25, areaLabel: '#2-5', shipIds: [], shipCount: 0, hasAirbase: false, isUnion: false }],
      ['d3', { area: 0, areaLabel: '', shipIds: [], shipCount: 0, hasAirbase: false, isUnion: false }],
    ]);

    assert.equal(matchesDeckSearch(d1, summaryMap.get('d1')!, '#5-5'), true);
    assert.equal(matchesDeckSearch(d1, summaryMap.get('d1')!, 'ボス'), true);
    assert.equal(matchesDeckSearch(d2, summaryMap.get('d2')!, 'イベント/周回'), false);
    assert.equal(matchesDeckSearch(d2, summaryMap.get('d2')!, '周回', 'イベント/周回'), true);

    assert.deepEqual(sortDecks([d1, d2, d3], summaryMap, 'name', 'asc').map((d) => d.id), ['d2', 'd1', 'd3']);
    assert.deepEqual(sortDecks([d1, d2, d3], summaryMap, 'area', 'asc').map((d) => d.id), ['d2', 'd1', 'd3']);
    assert.deepEqual(sortDecks([d1, d2, d3], summaryMap, 'area', 'desc').map((d) => d.id), ['d1', 'd2', 'd3']);

    const f1 = makeFolder({ id: 'f1', name: '10: Z', order: 20, editedDate: 100 });
    const f2 = makeFolder({ id: 'f2', name: '2: A', order: 10, editedDate: 200 });
    assert.deepEqual(sortFolders([f1, f2], 'name', 'asc').map((f) => f.id), ['f2', 'f1']);
    assert.deepEqual(sortFolders([f1, f2], 'editedDate', 'desc').map((f) => f.id), ['f2', 'f1']);
  });

  it('filterMovableSelection: readonly・循環移動・親同時選択の冗長子要素を除外する', () => {
    const folders = [
      makeFolder({ id: 'root', parentId: null, name: 'root', isReadonly: true }),
      makeFolder({ id: 'parent', parentId: 'root', name: 'Parent' }),
      makeFolder({ id: 'child', parentId: 'parent', name: 'Child' }),
      makeFolder({ id: 'dest', parentId: 'root', name: 'Dest' }),
    ];
    const decks = [
      makeDeck({ id: 'inParent', folderId: 'parent', name: 'inParent' }),
      makeDeck({ id: 'inChild', folderId: 'child', name: 'inChild' }),
      makeDeck({ id: 'inDest', folderId: 'dest', name: 'inDest' }),
      makeDeck({ id: 'inRoot', folderId: 'root', name: 'inRoot' }),
    ];

    const res = filterMovableSelection(
      folders,
      decks,
      ['root', 'parent', 'child'],
      ['inParent', 'inChild', 'inDest', 'inRoot'],
      'dest',
    );
    assert.deepEqual(res.folderIds, ['parent']);
    assert.deepEqual(res.deckIds, ['inRoot']);

    // 自身または子孫への移動は除外
    const cyclic = filterMovableSelection(folders, decks, ['parent'], ['inRoot'], 'child');
    assert.deepEqual(cyclic.folderIds, []);
    assert.deepEqual(cyclic.deckIds, ['inRoot']);
  });
});
