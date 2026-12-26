import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeImageCaptureBox, replaceUnsupportedColors } from '../src/lib/captureElement';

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

  it('replaces multiple color-mix values inside layered linear-gradients', () => {
    const value = [
      'linear-gradient(to bottom, color-mix(in srgb, rgba(0, 235, 95, 0.14) 65%, transparent) 0%, transparent 55%)',
      'linear-gradient(to top, color-mix(in srgb, oklch(0.7 0.1 150 / 0.2) 65%, transparent) 0%, transparent 55%)',
      'linear-gradient(to right, color-mix(in srgb, rgba(0, 235, 95, 0.14) 75%, transparent) 0%, transparent 24px)',
      'linear-gradient(to left, color-mix(in srgb, rgba(0, 235, 95, 0.14) 75%, transparent) 0%, transparent 24px)',
    ].join(', ');
    assert.equal(
      replace(value),
      [
        'linear-gradient(to bottom, X 0%, transparent 55%)',
        'linear-gradient(to top, X 0%, transparent 55%)',
        'linear-gradient(to right, X 0%, transparent 24px)',
        'linear-gradient(to left, X 0%, transparent 24px)',
      ].join(', '),
    );
  });

  it('keeps supported values untouched', () => {
    assert.equal(replace('rgb(1, 2, 3)'), 'rgb(1, 2, 3)');
    assert.equal(replace('none'), 'none');
  });
});

describe('computeImageCaptureBox', () => {
  it('applies right padding for left-aligned wide image with object-fit: contain', () => {
    const box = computeImageCaptureBox({
      rectWidth: 200,
      rectHeight: 50,
      naturalWidth: 240,
      naturalHeight: 120,
      objectFit: 'contain',
      objectPosition: '0% 50%',
    });
    assert.deepEqual(box, {
      width: 200,
      height: 50,
      paddingTop: 0,
      paddingRight: 100,
      paddingBottom: 0,
      paddingLeft: 0,
    });
  });

  it('centers tall image with object-fit: contain and 50% 50% position', () => {
    const box = computeImageCaptureBox({
      rectWidth: 100,
      rectHeight: 100,
      naturalWidth: 60,
      naturalHeight: 120,
      objectFit: 'contain',
      objectPosition: '50% 50%',
    });
    assert.deepEqual(box, {
      width: 100,
      height: 100,
      paddingTop: 0,
      paddingRight: 25,
      paddingBottom: 0,
      paddingLeft: 25,
    });
  });

  it('keeps matching aspect ratio remodel image at exact rendered size with no extra padding', () => {
    const box = computeImageCaptureBox({
      rectWidth: 160,
      rectHeight: 50,
      naturalWidth: 320,
      naturalHeight: 100,
      objectFit: 'contain',
      objectPosition: '0% 50%',
    });
    assert.deepEqual(box, {
      width: 160,
      height: 50,
      paddingTop: 0,
      paddingRight: 0,
      paddingBottom: 0,
      paddingLeft: 0,
    });
  });

  it('does not upscale small image when object-fit: scale-down', () => {
    const box = computeImageCaptureBox({
      rectWidth: 100,
      rectHeight: 100,
      naturalWidth: 40,
      naturalHeight: 20,
      objectFit: 'scale-down',
      objectPosition: '50% 50%',
    });
    assert.deepEqual(box, {
      width: 100,
      height: 100,
      paddingTop: 40,
      paddingRight: 30,
      paddingBottom: 40,
      paddingLeft: 30,
    });
  });

  it('returns null when rect or natural size is zero', () => {
    assert.equal(
      computeImageCaptureBox({
        rectWidth: 100,
        rectHeight: 50,
        naturalWidth: 0,
        naturalHeight: 50,
        objectFit: 'contain',
        objectPosition: '50% 50%',
      }),
      null,
    );
    assert.equal(
      computeImageCaptureBox({
        rectWidth: 0,
        rectHeight: 50,
        naturalWidth: 100,
        naturalHeight: 50,
        objectFit: 'contain',
        objectPosition: '50% 50%',
      }),
      null,
    );
  });
});
