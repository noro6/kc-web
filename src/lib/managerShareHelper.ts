import Convert from '@/classes/convert';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type OutputHistory from '@/classes/saveData/outputHistory';

const KANTAI_SARASHI_BASE_URL = 'http://kancolle-calc.net/kanmusu_list.html';

/**
 * 艦隊晒しページ(仮) 展開用 URL を生成する（旧 FleetManager 実装と互換）
 */
export function buildKantaiSarashiUrl(
  shipStock: readonly ShipStock[],
  allShips: readonly ShipMaster[],
): string {
  if (!shipStock.length || !allShips.length) {
    return KANTAI_SARASHI_BASE_URL;
  }

  const versionByShipId = new Map<number, number>();
  const shipIdsByOriginalId = new Map<number, number[]>();
  const firsts: ShipMaster[] = [];

  for (let i = 0; i < allShips.length; i += 1) {
    const ship = allShips[i];
    versionByShipId.set(ship.id, ship.version);
    if (ship.version === 0) {
      firsts.push(ship);
    }
    const bucket = shipIdsByOriginalId.get(ship.originalId);
    if (bucket) {
      bucket.push(ship.id);
    } else {
      shipIdsByOriginalId.set(ship.originalId, [ship.id]);
    }
  }

  const stocksByShipId = new Map<number, ShipStock[]>();
  for (let i = 0; i < shipStock.length; i += 1) {
    const stock = shipStock[i];
    const bucket = stocksByShipId.get(stock.id);
    if (bucket) {
      bucket.push(stock);
    } else {
      stocksByShipId.set(stock.id, [stock]);
    }
  }

  const text: string[] = [];
  for (let i = 0; i < firsts.length; i += 1) {
    const first = firsts[i];
    const versionIds = shipIdsByOriginalId.get(first.id) ?? [];
    const levels: { lv: number; ver: number }[] = [];

    for (let j = 0; j < versionIds.length; j += 1) {
      const stocks = stocksByShipId.get(versionIds[j]);
      if (!stocks) continue;
      for (let k = 0; k < stocks.length; k += 1) {
        const stock = stocks[k];
        const ver = versionByShipId.get(stock.id);
        if (ver !== undefined) {
          levels.push({ lv: stock.level, ver: ver + 1 });
        }
      }
    }

    if (levels.length) {
      levels.sort((a, b) => b.lv - a.lv);
      const exportId = first.id === 699 ? 645 : first.id;
      text.push(`${exportId}:${levels.map((v) => `${v.lv}.${v.ver}`).join(',')}`);
    }
  }

  if (!text.length) {
    return KANTAI_SARASHI_BASE_URL;
  }

  return `${KANTAI_SARASHI_BASE_URL}?data=${Convert.encode64(`.2|${text.join('|')}`)}`;
}

/**
 * URL 発行履歴から重複のない発行年一覧を抽出する（出現順）
 */
export function extractHistoryYears(histories: readonly OutputHistory[]): number[] {
  const years: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < histories.length; i += 1) {
    const date = histories[i].createdAt;
    if (!date || typeof date !== 'string' || date.length < 4) continue;
    const rawYear = date.slice(0, 4);
    if (!/^\d{4}$/.test(rawYear)) continue;
    const year = Number(rawYear);
    if (year > 0 && !seen.has(year)) {
      seen.add(year);
      years.push(year);
    }
  }
  return years;
}

/**
 * 共有ストック閲覧 URL（?stockid=...）を組み立てる
 */
export function buildStockShareUrl(stockId: string, origin: string, pathname: string): string {
  if (!stockId) return '';
  return `${origin}${pathname}?stockid=${stockId}`;
}
