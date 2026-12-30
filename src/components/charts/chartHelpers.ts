export interface DoughnutSegmentItem {
  label: string;
  value: number;
  color: string;
  selected?: boolean;
}

export interface VisibleDoughnutSegment extends DoughnutSegmentItem {
  sourceIndex: number;
}

export interface SlotHistogramPoint {
  slot: number;
  ratio: number;
  rate: number;
  cumulativeRate: number;
}

/**
 * 値が正の切片のみを抽出し、クリック時に元配列の位置を復元できるよう sourceIndex を保持する
 */
export function filterVisibleDoughnutSegments(
  segments: readonly DoughnutSegmentItem[],
): VisibleDoughnutSegment[] {
  const result: VisibleDoughnutSegment[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (seg.value > 0) {
      result.push({ ...seg, sourceIndex: i });
    }
  }
  return result;
}

/**
 * 残機数ヒストグラム配列から確率分布(%)と累積確率(%)の系列を生成する
 */
export function buildSlotHistogramPoints(
  histogram: readonly number[],
  fullSlot: number,
): SlotHistogramPoint[] {
  const total = histogram.reduce((acc, v) => acc + (v || 0), 0);
  if (total <= 0) return [];

  const result: SlotHistogramPoint[] = [];
  let cumulative = 0;
  const maxSlot = Math.max(fullSlot, histogram.length - 1);
  for (let slot = 0; slot <= maxSlot; slot += 1) {
    const ratio = (histogram[slot] ?? 0) / total;
    cumulative += ratio;
    result.push({
      slot,
      ratio,
      rate: 100 * ratio,
      cumulativeRate: Math.min(100, 100 * cumulative),
    });
  }
  return result;
}

/**
 * 確率分布軸の上限値を最大値に応じて 10% 単位で伸縮する（下限 10%、上限 100%）
 */
export function calcHistogramMaxRate(points: readonly SlotHistogramPoint[]): number {
  const max = points.reduce((acc, v) => Math.max(acc, v.rate), 0);
  return Math.min(100, Math.max(10, 10 * Math.ceil(max / 10)));
}
