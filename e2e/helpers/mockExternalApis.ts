import { expect, type Page } from '@playwright/test';
import type * as Master from '@/classes/interfaces/master';

const MOCK_MASTER: Master.Master = {
  api_mst_equip_exslot_ship: {},
  api_mst_equip_ship: {},
  api_mst_stype: [
    {
      api_id: 11,
      api_name: '正規空母',
      api_equip_type: [6, 7, 8, 9],
    },
  ],
  worlds: [
    { world: 1, name: '鎮守府海域' },
    { world: 60, name: 'イベント海域' },
  ],
  maps: [
    { area: 11, name: '鎮守府正面海域', boss: ['C'], has_detail: 1, has_air_raid: 0 },
    { area: 601, name: '第一作戦', boss: ['C'], has_detail: 1, has_air_raid: 0 },
  ],
  cells: [
    { w: 1, m: 1, i: 1, n: 'C', t: 1, r: [1] },
    { w: 60, m: 1, i: 1, n: 'C', t: 1, r: [1] },
  ],
  ships: [
    {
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
    },
    {
      id: 601,
      album: 301,
      type: 6,
      name: '最上改二特',
      yomi: 'もがみかいににとく',
      s_count: 4,
      slots: [12, 12, 12, 12],
      final: 1,
      orig: 601,
      ver: 3,
      range: 2,
      type2: 15,
      hp: 58,
      hp2: 65,
      max_hp: 65,
      fire: 78,
      torpedo: 58,
      anti_air: 55,
      armor: 77,
      luck: 20,
      max_luck: 79,
      min_scout: 30,
      scout: 68,
      min_asw: 0,
      asw: 0,
      min_avoid: 40,
      avoid: 76,
      speed: 10,
      before: 0,
      next_lv: 0,
      sort: 301,
      fuel: 50,
      ammo: 70,
      blueprints: 0,
      reports: 0,
      catapults: 0,
    },
  ],
  items: [
    {
      id: 21,
      type: 6,
      itype: 6,
      name: '零式艦戦52型',
      antiAir: 6,
      canRemodel: 1,
      radius: 6,
      cost: 5,
    },
    {
      id: 506,
      type: 6,
      itype: 6,
      name: '深海棲艦戦',
      antiAir: 4,
    },
  ],
  enemies: [
    {
      id: 1512,
      type: 11,
      slot_count: 3,
      name: '空母ヲ級',
      slots: [27, 27, 27, 0],
      items: [506, 506, 506],
      hp: 85,
      aa: 30,
      armor: 55,
      speed: 10,
      unknown: 0,
    },
  ],
  area_count: 1,
};

const MOCK_CELLS = {
  patterns: [
    { a: 11, n: 'C', d: 'C', l: 0, t: 1, f: 1, r: [1], e: [1512], c: '' },
  ],
};

/**
 * 起動時に呼び出される外部 API を決定論的な最小レスポンスでモックする。
 */
export async function mockExternalApis(page: Page): Promise<void> {
  await page.route('https://noro6.net/kc-web-data/master.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_MASTER),
    }),
  );

  await page.route('https://noro6.net/kc-web-data/cells.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_CELLS),
    }),
  );

  await page.route('https://cdn.jsdelivr.net/gh/KC3Kai/kc3-translations**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    }),
  );

  await page.route('https://api.github.com/repos/noro6/kc-web/releases**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    }),
  );

  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/css',
      body: '',
    }),
  );

  await page.route('https://fonts.gstatic.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'font/woff2',
      body: '',
    }),
  );
}

/**
 * pageerror と console.error を収集し、テスト終了時に 0 件であることを検証する。
 */
export function attachPageErrorCollector(page: Page): {
  errors: string[];
  expectNoErrors: () => void;
} {
  const errors: string[] = [];

  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });

  return {
    errors,
    expectNoErrors: () => {
      expect(errors, `Unexpected browser errors:\n${errors.join('\n')}`).toEqual([]);
    },
  };
}
