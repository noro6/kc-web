import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import Const from '../src/classes/const';
import cnRaw from '../src/lib/lang/TranslationsCN';
import enRaw from '../src/lib/lang/TranslationsEN';
import jpRaw from '../src/lib/lang/TranslationsJP';

type Dict = Record<string, unknown>;

function unwrapLocale(raw: unknown, key: string): Dict {
  const obj = raw as Record<string, unknown>;
  return (obj[key] ?? obj.default ?? obj) as Dict;
}

const jp = unwrapLocale(jpRaw, 'ja');
const en = unwrapLocale(enRaw, 'en');
const cn = unwrapLocale(cnRaw, 'cn');

function hasKey(dict: Dict, dotKey: string): boolean {
  const parts = dotKey.split('.');
  let cur: unknown = dict;
  for (let i = 0; i < parts.length; i += 1) {
    if (cur === null || typeof cur !== 'object' || !(parts[i] in cur)) {
      return false;
    }
    cur = (cur as Record<string, unknown>)[parts[i]];
  }
  return typeof cur === 'string';
}

function collectSourceFiles(dir: string, acc: string[] = []): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (let i = 0; i < entries.length; i += 1) {
    const ent = entries[i];
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'lang') continue;
      collectSourceFiles(full, acc);
    } else if (full.endsWith('.vue') || full.endsWith('.ts')) {
      acc.push(full);
    }
  }
  return acc;
}

describe('i18n keys', () => {
  it('defines every static t("ns.key") reference in JP, EN, and CN', () => {
    const files = collectSourceFiles('src');
    const regex = /\b(?:\$t|t)\(\s*['"]([^'"]+)['"]/g;
    const missing: string[] = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const text = fs.readFileSync(file, 'utf8');
      let match: RegExpExecArray | null = regex.exec(text);
      while (match !== null) {
        const key = match[1];
        if (key.includes('.')) {
          const okJ = hasKey(jp, key);
          const okE = hasKey(en, key);
          const okC = hasKey(cn, key);
          if (!okJ || !okE || !okC) {
            missing.push(`${file} :: ${key} (JP=${okJ}, EN=${okE}, CN=${okC})`);
          }
        }
        match = regex.exec(text);
      }
      regex.lastIndex = 0;
    }

    assert.deepEqual(missing, []);
  });

  it('defines all dynamic Const-derived translation keys in JP, EN, and CN', () => {
    const keys = [
      ...Const.FORMATIONS.map((x) => `Common.${x.text}`),
      ...Const.CELL_TYPES.map((x) => `Common.${x.text}`),
      ...Const.DIFFICULTY_LEVELS.map((x) => `Difficulty.${x.text}`),
      ...Const.AVOID_TYPE.filter((x) => x.text).map((x) => `Common.回避性能.${x.text}`),
      ...Const.ITEM_TYPES_ALT.map((x) => `EType.${x.text}`),
      ...Const.ITEM_API_TYPE.map((x) => `EType.${x.name}`),
      ...['短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'].map((x) => `Common.${x}`),
      ...['制空権確保', '航空優勢', '航空劣勢', '確保', '優勢', '拮抗', '劣勢', '喪失', 'なし'].map((x) => `Common.${x}`),
      ...['x12触接', 'x117触接', 'x112触接', '触接不発'].map((x) => `Result.${x}`),
      ...['指定なし', 'あり', 'なし'].map((x) => `ItemList.${x}`),
    ];

    const missing = keys.filter((k) => !hasKey(jp, k) || !hasKey(en, k) || !hasKey(cn, k));
    assert.deepEqual(missing, []);
  });
});
