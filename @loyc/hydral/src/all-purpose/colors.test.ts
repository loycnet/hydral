// @vitest-environment node
import { describe, expect, test } from 'vitest';

import {
    ColorBlindPresets, convertColorToHsla, convertHslaToColor, formatColorCode, mixColors, packColor, parseColorCode,
} from './colors.js';

describe('T99 colors as numbers, codes and HSL', () => {
    test.each([
        ['#ff8000', 0xff8000],
        ['#FF8000', 0xff8000],
        ['#f80', 0xff8800],
        ['#ff800080', 0x7fff8000], // alpha 0x80 is transparency 0x7f
        ['#f808', 0x77ff8800],
        ['#00000000', 0xff000000],
        [' #123456 ', 0x123456],
    ])('parseColorCode(%j) is 0x%s, unsigned', (code, expected) => {
        expect(parseColorCode(code)).toBe(expected);
    });

    test.each(['red', '#12345', '#1234567', '#ggg', '123456', 'rgb(1, 2, 3)', ''])('%j is not a color code', code => {
        expect(parseColorCode(code)).toBeUndefined();
    });

    test('formatColorCode writes #rrggbb, or #rrggbbaa with alpha (255 minus transparency) if not opaque', () => {
        expect([0xff8000, 0x0000ff, 0x7fff8000, 0xff000000].map(formatColorCode))
            .toEqual(['#ff8000', '#0000ff', '#ff800080', '#00000000']);
        for (const code of ColorBlindPresets)
            expect(formatColorCode(parseColorCode(code)!)).toBe(code);
    });

    test('HSL of primary colors, grays and a transparent color', () => {
        expect([0xff0000, 0x00ff00, 0x0000ff, 0x808080, 0xffffff].map(convertColorToHsla)).toEqual([
            { h: 0, s: 1, l: 0.5, a: 1 }, { h: 120, s: 1, l: 0.5, a: 1 }, { h: 240, s: 1, l: 0.5, a: 1 },
            { h: 0, s: 0, l: 128 / 255, a: 1 }, { h: 0, s: 0, l: 1, a: 1 }]);
        expect(convertColorToHsla(0x7fff0000).a).toBeCloseTo(128 / 255);
        expect([convertHslaToColor({ h: 30, s: 1, l: 0.5, a: 1 }), convertHslaToColor({ h: -90, s: 1, l: 0.25, a: 0 })])
            .toEqual([0xff8000, 0xff400080]);
    });

    test('packColor rounds; mixColors weighs colors by their opacity, as color-mix() does', () => {
        expect([packColor(254.6, 128, 0.4), packColor(1, 2, 3, 0.5), packColor(0, 0, 0, 0)])
            .toEqual([0xff8000, 0x7f010203, 0xff000000]);
        expect([0, 0.25, 1].map(amount => mixColors(0xff0000, 0x0000ff, amount)))
            .toEqual([0xff0000, 0xbf0040, 0x0000ff]);
        expect([0.4, 0].map(amount => mixColors(0xff000000, 0x123456, amount))).toEqual([0x99123456, 0xff000000]);
    });

    test('colors survive a round trip through HSL', () => {
        for (let color = 0; color < 0x1000000; color += 0x10203)
            expect(convertHslaToColor(convertColorToHsla(color))).toBe(color);
        for (const color of [0x7f123456, 0xff000000, 0x01fedcba])
            expect(convertHslaToColor(convertColorToHsla(color))).toBe(color);
    });
});
