import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import SiteSetting, { restoreCardProudItems } from '../src/classes/siteSetting';

describe('restoreCardProudItems', () => {
  it('不正値を除き、装備IDの重複と4件目以降を落とす', () => {
    const picks = restoreCardProudItems([
      { id: 10, remodel: 4 },
      { id: 10, remodel: 10 },
      { id: 0, remodel: 1 },
      { id: 20, remodel: 11 },
      { id: 30, remodel: -1 },
      { id: 40, remodel: 0 },
      { id: 50, remodel: 10 },
      { id: 60, remodel: 2 },
    ]);
    equal(picks.map((v) => `${v.id}:${v.remodel}`).join(','), '10:4,40:0,50:10');
  });

  it('配列以外は空配列にする', () => {
    equal(restoreCardProudItems(undefined).length, 0);
    equal(restoreCardProudItems({ id: 1, remodel: 0 }).length, 0);
  });
});

describe('SiteSetting.cardProudItems', () => {
  it('保存データが無いときは空、あるときは復元する', () => {
    const fresh = new SiteSetting();
    equal(fresh.cardProudItems.length, 0);

    const restored = new SiteSetting({
      cardProudItems: [{ id: 128, remodel: 10 }, { id: 128, remodel: 9 }],
    } as SiteSetting);
    equal(restored.cardProudItems.length, 1);
    equal(restored.cardProudItems[0].id, 128);
    equal(restored.cardProudItems[0].remodel, 10);
  });
});
