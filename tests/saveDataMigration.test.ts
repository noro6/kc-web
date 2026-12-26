import fs from 'node:fs';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseBackupText } from '../src/classes/saveData/backupHelper';
import SaveData from '../src/classes/saveData/saveData';
import {
  buildSaveDataTree,
  createInitialFolderRecords,
  flattenSaveDataTree,
  isDescendantFolder,
} from '../src/classes/saveData/saveDataRecord';

describe('saveDataRecord flatten / build', () => {
  it('深い階層・未保存タブ・外部データ・ID 重複を安全に往復変換する', () => {
    const root = new SaveData('root');
    root.isDirectory = true;
    root.isReadonly = true;

    const saved = new SaveData('saved-root');
    saved.name = '保存されたデータ';
    saved.isDirectory = true;
    saved.isReadonly = true;
    saved.isOpen = true;

    let parent = saved;
    for (let depth = 1; depth <= 5; depth += 1) {
      const folder = new SaveData(`f-${depth}`);
      folder.name = `階層${depth}`;
      folder.isDirectory = true;
      folder.order = depth * 10;
      parent.childItems.push(folder);
      parent = folder;
    }

    const deckA = new SaveData('dup-id');
    deckA.name = '編成A';
    deckA.remarks = 'メモA';
    deckA.manager = '{"a":1}';
    deckA.isActive = true;
    deckA.isMain = true;
    deckA.activeOrder = 20;
    parent.childItems.push(deckA);

    const deckB = new SaveData('dup-id');
    deckB.name = '編成B';
    deckB.manager = '{"b":2}';
    deckB.isActive = true;
    deckB.activeOrder = 10;
    parent.childItems.push(deckB);

    const unsavedDeck = new SaveData('unsaved-1');
    unsavedDeck.name = '一時編成';
    unsavedDeck.isExternal = true;
    unsavedDeck.manager = '{"u":3}';

    root.childItems.push(saved, unsavedDeck);

    const flat = flattenSaveDataTree(root);
    equal(flat.folders.length, 6);
    equal(flat.decks.length, 3);

    // ID 重複が解消されている
    equal(new Set(flat.decks.map((d) => d.id)).size, 3);

    // ルート直下ファイルは isUnsaved=true, isExternal=true を維持
    const flatUnsaved = flat.decks.find((d) => d.id === 'unsaved-1');
    ok(flatUnsaved);
    equal(flatUnsaved.folderId, null);
    equal(flatUnsaved.isUnsaved, true);
    equal(flatUnsaved.isExternal, true);

    // activeOrder 順にソートされている
    equal(flat.uiState.mainDeckId, 'dup-id');
    equal(flat.uiState.activeDeckIds.length, 3);

    const rebuilt = buildSaveDataTree(flat.folders, flat.decks, flat.uiState);
    const flatAgain = flattenSaveDataTree(rebuilt);
    equal(flatAgain.folders.length, flat.folders.length);
    equal(flatAgain.decks.length, flat.decks.length);
    deepEqual(
      flatAgain.decks.map((d) => ({ name: d.name, manager: d.manager, isUnsaved: d.isUnsaved, isExternal: d.isExternal })),
      flat.decks.map((d) => ({ name: d.name, manager: d.manager, isUnsaved: d.isUnsaved, isExternal: d.isExternal })),
    );
  });

  it('isDescendantFolder で自身・子孫への循環移動を検出する', () => {
    const folders = createInitialFolderRecords(1000);
    const rootId = folders[0].id;
    const childId = folders[1].id;
    const grandChildId = 'grand-child';
    folders.push({
      id: grandChildId,
      parentId: childId,
      name: '孫フォルダ',
      color: 'yellow lighten-1',
      order: 0,
      isReadonly: false,
      editedDate: 1000,
    });

    equal(isDescendantFolder(folders, rootId, rootId), true);
    equal(isDescendantFolder(folders, childId, rootId), true);
    equal(isDescendantFolder(folders, grandChildId, rootId), true);
    equal(isDescendantFolder(folders, rootId, childId), false);
    equal(isDescendantFolder(folders, null, rootId), false);
  });

  it('実バックアップファイル（存在する場合）を欠落なく往復変換できる', () => {
    const backupPath = 'docs/tasks/seiku-simulator-backup_20261226';
    if (!fs.existsSync(backupPath)) {
      return;
    }

    const raw = fs.readFileSync(backupPath, 'utf8');
    const parsed = parseBackupText(raw);
    ok(parsed.savedata);

    const normalized = SaveData.getInstance(parsed.savedata);
    const flat = flattenSaveDataTree(normalized);
    const rebuilt = buildSaveDataTree(flat.folders, flat.decks, flat.uiState);
    const flatAgain = flattenSaveDataTree(rebuilt);

    equal(flatAgain.folders.length, flat.folders.length);
    equal(flatAgain.decks.length, flat.decks.length);

    const originalManagers = flat.decks.map((d) => `${d.id}:${d.manager}`).sort();
    const rebuiltManagers = flatAgain.decks.map((d) => `${d.id}:${d.manager}`).sort();
    deepEqual(rebuiltManagers, originalManagers);

    const origExternalCount = flat.decks.filter((d) => d.isExternal).length;
    const rebuiltExternalCount = flatAgain.decks.filter((d) => d.isExternal).length;
    equal(rebuiltExternalCount, origExternalCount);
    ok(flat.folders.length >= 40);
    ok(flat.decks.length >= 400);
  });
});
