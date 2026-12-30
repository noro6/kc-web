import { deepEqual, equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildSlotHistogramPoints,
  calcHistogramMaxRate,
  filterVisibleDoughnutSegments,
} from '../src/components/charts/chartHelpers';

describe('filterVisibleDoughnutSegments', () => {
  it('value <= 0 の要素を除外し、元配列の sourceIndex を保持すること', () => {
    const visible = filterVisibleDoughnutSegments([
      { label: 'A', value: 0, color: '#111' },
      { label: 'B', value: 25.5, color: '#222', selected: true },
      { label: 'C', value: -1, color: '#333' },
      { label: 'D', value: 74.5, color: '#444' },
    ]);

    deepEqual(visible, [
      { label: 'B', value: 25.5, color: '#222', selected: true, sourceIndex: 1 },
      { label: 'D', value: 74.5, color: '#444', sourceIndex: 3 },
    ]);
  });

  it('全要素が 0 以下のときは空配列を返すこと', () => {
    const visible = filterVisibleDoughnutSegments([
      { label: 'A', value: 0, color: '#111' },
      { label: 'B', value: 0, color: '#222' },
    ]);

    deepEqual(visible, []);
  });
});

describe('buildSlotHistogramPoints', () => {
  it('空配列または合計 0 のときは空配列を返すこと', () => {
    deepEqual(buildSlotHistogramPoints([], 18), []);
    deepEqual(buildSlotHistogramPoints([0, 0, 0], 2), []);
  });

  it('確率分布と累積確率（100% 上限）を正しく計算すること', () => {
    const points = buildSlotHistogramPoints([1, 2, 1], 2);

    deepEqual(points, [
      { slot: 0, ratio: 0.25, rate: 25, cumulativeRate: 25 },
      { slot: 1, ratio: 0.5, rate: 50, cumulativeRate: 75 },
      { slot: 2, ratio: 0.25, rate: 25, cumulativeRate: 100 },
    ]);
  });

  it('fullSlot より長い配列・短い配列の両方をカバーすること', () => {
    const shorter = buildSlotHistogramPoints([1, 1], 3);
    equal(shorter.length, 4);
    equal(shorter[3].slot, 3);
    equal(shorter[3].rate, 0);
    equal(shorter[3].cumulativeRate, 100);

    const longer = buildSlotHistogramPoints([0, 1, 0, 1], 1);
    equal(longer.length, 4);
    equal(longer[3].slot, 3);
    equal(longer[3].rate, 50);
    equal(longer[3].cumulativeRate, 100);
  });

  it('浮動小数誤差で累積確率が 100 を超えても 100 にクランプすること', () => {
    // 1/9 を 9 回加算すると IEEE 754 では 100.00000000000003 になる
    const points = buildSlotHistogramPoints(Array(9).fill(1), 8);
    equal(points[8].cumulativeRate, 100);
  });
});

describe('calcHistogramMaxRate', () => {
  it('最大値に応じて 10% 刻みで伸縮し、10〜100 の範囲に収まること', () => {
    equal(calcHistogramMaxRate([]), 10);
    equal(calcHistogramMaxRate([{ slot: 0, ratio: 0.03, rate: 3, cumulativeRate: 3 }]), 10);
    equal(calcHistogramMaxRate([{ slot: 0, ratio: 0.2, rate: 20, cumulativeRate: 20 }]), 20);
    equal(calcHistogramMaxRate([{ slot: 0, ratio: 0.21, rate: 21, cumulativeRate: 21 }]), 30);
    equal(calcHistogramMaxRate([{ slot: 0, ratio: 1, rate: 100, cumulativeRate: 100 }]), 100);
    equal(calcHistogramMaxRate([{ slot: 0, ratio: 1.2, rate: 120, cumulativeRate: 100 }]), 100);
  });
});
