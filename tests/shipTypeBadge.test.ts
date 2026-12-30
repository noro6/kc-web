import { equal, notEqual, ok } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SHIP_TYPE } from '../src/classes/const';
import { getShipTypeBadge } from '../src/components/fleet/shipTypeBadge';
import TranslationsJP from '../src/lib/lang/TranslationsJP';
import TranslationsEN from '../src/lib/lang/TranslationsEN';
import TranslationsCN from '../src/lib/lang/TranslationsCN';

describe('shipTypeBadge', () => {
  const allTypes = Object.values(SHIP_TYPE);
  const stypeJP = TranslationsJP.ja.SType as Record<string, string>;
  const stypeEN = TranslationsEN.en.SType as Record<string, string>;
  const stypeCN = TranslationsCN.cn.SType as Record<string, string>;

  it('全艦種に個別のバッジ情報があり「その他」を使わない', () => {
    for (const type of allTypes) {
      const badge = getShipTypeBadge(type);
      ok(badge !== null, `SHIP_TYPE=${type} が未定義`);
      notEqual(badge.labelKey, 'その他', `SHIP_TYPE=${type} が「その他」になっている`);
      ok(badge.badgeClass.length > 0, `SHIP_TYPE=${type} の badgeClass が空`);
    }
  });

  it('補助艦艇などを個別艦種名で返す', () => {
    equal(getShipTypeBadge(SHIP_TYPE.AO)?.labelKey, '補給');
    equal(getShipTypeBadge(SHIP_TYPE.AO_2)?.labelKey, '補給');
    equal(getShipTypeBadge(SHIP_TYPE.LHA)?.labelKey, '揚陸');
    equal(getShipTypeBadge(SHIP_TYPE.AR)?.labelKey, '工作');
    equal(getShipTypeBadge(SHIP_TYPE.AS)?.labelKey, '潜母');
    equal(getShipTypeBadge(SHIP_TYPE.AV)?.labelKey, '水母');
    equal(getShipTypeBadge(SHIP_TYPE.SSV)?.labelKey, '航潜');
  });

  it('全 labelKey が JP/EN/CN の SType 辞書に存在する', () => {
    for (const type of allTypes) {
      const badge = getShipTypeBadge(type);
      ok(badge !== null);
      ok(badge.labelKey in stypeJP, `JP SType に ${badge.labelKey} が未定義`);
      ok(badge.labelKey in stypeEN, `EN SType に ${badge.labelKey} が未定義`);
      ok(badge.labelKey in stypeCN, `CN SType に ${badge.labelKey} が未定義`);
    }
  });

  it('未定義の艦種コードや 0 は null を返す', () => {
    equal(getShipTypeBadge(0), null);
    equal(getShipTypeBadge(-1), null);
    equal(getShipTypeBadge(999), null);
  });
});
