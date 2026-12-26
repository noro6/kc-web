import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { replaceUnsupportedColors } from '../src/lib/captureElement';

describe('replaceUnsupportedColors', () => {
  const replace = (value: string) => replaceUnsupportedColors(value, () => 'X');

  it('replaces modern color functions inside compound values', () => {
    assert.equal(replace('oklch(0.7 0.1 200 / 0.5)'), 'X');
    assert.equal(replace('oklab(0.7 0.1 0.2) 0px 1px 2px 0px, rgba(0, 0, 0, 0.1) 0px 0px 1px'), 'X 0px 1px 2px 0px, rgba(0, 0, 0, 0.1) 0px 0px 1px');
    assert.equal(replace('linear-gradient(90deg, color(srgb 1 0 0), lab(50 0 0))'), 'linear-gradient(90deg, X, X)');
  });

  it('replaces color-mix including nested color functions as a whole', () => {
    assert.equal(replace('color-mix(in oklab, oklch(0.7 0.1 200) 45%, transparent)'), 'X');
    assert.equal(replace('color-mix(in srgb, rgba(0, 235, 95, 0.14) 55%, transparent)'), 'X');
  });

  it('keeps supported values untouched', () => {
    assert.equal(replace('rgb(1, 2, 3)'), 'rgb(1, 2, 3)');
    assert.equal(replace('none'), 'none');
  });
});
