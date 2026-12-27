import { equal } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseIntegerInput, parseNumberInput } from '../src/lib/numberInput';

describe('parseIntegerInput', () => {
  it('空欄や途中入力は未確定として null を返す', () => {
    equal(parseIntegerInput('', { min: 1, max: 120 }), null);
    equal(parseIntegerInput('  ', { min: 1, max: 120 }), null);
    equal(parseIntegerInput('-', { min: 1, max: 120 }), null);
  });

  it('範囲外の値は上下限へ補正し、小数は切り捨てる', () => {
    equal(parseIntegerInput('0', { min: 1, max: 120 }), 1);
    equal(parseIntegerInput('999', { min: 1, max: 120 }), 120);
    equal(parseIntegerInput('75.9', { min: 1, max: 120 }), 75);
    equal(parseIntegerInput('0', { min: 0, max: 150 }), 0);
  });

  it('soft のときは上下限で補正せず、負数だけ 0 にする', () => {
    equal(parseIntegerInput('8', { min: 80, max: 84, soft: true }), 8);
    equal(parseIntegerInput('130', { min: 80, max: 84, soft: true }), 130);
    equal(parseIntegerInput('-3', { soft: true }), 0);
  });
});

describe('parseNumberInput', () => {
  it('小数入力時の途中入力（"." / "-." / "-"）は null を返す', () => {
    equal(parseNumberInput('', { integer: false }), null);
    equal(parseNumberInput('-', { integer: false }), null);
    equal(parseNumberInput('.', { integer: false }), null);
    equal(parseNumberInput('-.', { integer: false }), null);
  });

  it('integer: false のときは小数を保持し上下限で補正する', () => {
    equal(parseNumberInput('1.25', { min: 0, max: 2, integer: false }), 1.25);
    equal(parseNumberInput('-1.5', { min: -99, max: 0, integer: false }), -1.5);
    equal(parseNumberInput('3.5', { min: 0, max: 2, integer: false }), 2);
    equal(parseNumberInput('-120', { min: -99, max: 0, integer: false }), -99);
  });

  it('soft かつ integer: false のときは負の小数をそのまま返す', () => {
    equal(parseNumberInput('-0.5', { soft: true, integer: false }), -0.5);
  });
});
