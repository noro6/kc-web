import { deepEqual, equal, match } from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveChartThemePalette } from '../src/components/charts/chartTheme';

const RGB_PATTERN = /^rgba?\(/;

function assertAllRgb(palette: ReturnType<typeof resolveChartThemePalette>): void {
  const scalarColors = [
    palette.textColor,
    palette.mutedTextColor,
    palette.gridColor,
    palette.angleLineColor,
    palette.backdropColor,
    palette.normalBarBg,
    palette.normalBarBorder,
    palette.highlightBarBg,
    palette.highlightBarBorder,
    palette.surfaceBorderColor,
    palette.histogramBarBg,
    palette.histogramBarBorder,
    palette.cumulativeLineColor,
    palette.cumulativePointBg,
  ];

  for (const color of scalarColors) {
    match(color, RGB_PATTERN);
    equal(color.includes('oklch'), false);
  }
  equal(palette.contactColors.length, 4);
  for (const color of palette.contactColors) {
    match(color, RGB_PATTERN);
    equal(color.includes('oklch'), false);
  }
  equal(palette.stackedColors.length, 9);
  for (const color of palette.stackedColors) {
    match(color, RGB_PATTERN);
    equal(color.includes('oklch'), false);
  }
  equal(palette.shipGroupColors.length, 9);
  for (const color of palette.shipGroupColors) {
    match(color, RGB_PATTERN);
    equal(color.includes('oklch'), false);
  }
}

describe('resolveChartThemePalette', () => {
  it('light / dark / forceDark の全色が rgb/rgba 形式で oklch を含まないこと', () => {
    const light = resolveChartThemePalette(false);
    const dark = resolveChartThemePalette(true);
    const forced = resolveChartThemePalette(false, true);

    assertAllRgb(light);
    assertAllRgb(dark);
    assertAllRgb(forced);
  });

  it('forceDark が true のときは light 入力でも dark パレットを返すこと', () => {
    const dark = resolveChartThemePalette(true);
    const forced = resolveChartThemePalette(false, true);
    deepEqual(forced, dark);
  });
});
