import { describe, expect, test } from 'vitest';

import {
    computeGridColumns, getGridContentWidths, getGridSpan, parseGridColumns, toCssGridColumns, type GridTrack,
} from './grid.js';

const context = { fontSize: 10, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800 };
const parse = (text: string) => parseGridColumns(text, context);

describe('T77 grid columns', () => {
    test('parseGridColumns reads lengths, fr, auto, minmax and repeat', () => {
        expect(parse('120px 2em 25% 1fr auto minmax(50px, 2fr) minmax(auto, 300px) repeat(2, 1fr)')).toEqual([
            { min: { px: 120 }, max: { px: 120 } }, { min: { px: 20 }, max: { px: 20 } },
            { min: { percent: 25 }, max: { percent: 25 } }, { min: { px: 0 }, max: { fr: 1 } },
            { min: 'auto', max: 'auto' }, { min: { px: 50 }, max: { fr: 2 } }, { min: 'auto', max: { px: 300 } },
            { min: { px: 0 }, max: { fr: 1 } }, { min: { px: 0 }, max: { fr: 1 } },
        ]);
    });

    test('parseGridColumns rejects none and syntax outside the subset', () => {
        for (const text of ['none', '', 'minmax(1fr, 2fr)', 'repeat(auto-fill, 100px)', '[start] 1fr', '-5px',
                            'minmax(1px)', 'fit-content(100px)'])
            expect(parse(text)).toBeUndefined();
    });

    test('Regression_2026_12_4: invalid minmax arity and negative percentages are rejected', () => {
        for (const text of ['minmax(1px, 2px, bad)', 'minmax(1px, 2px, 3px, 4px)', '-5%',
                            'minmax(-5%, 1fr)'])
            expect(parse(text)).toBeUndefined();
    });

    test('toCssGridColumns writes fr as minmax(0, fr), as the engine computes it', () => {
        expect(toCssGridColumns('120px 1fr repeat(3, 0.5fr auto) minmax(10px, 2fr)'))
            .toBe('120px minmax(0, 1fr) repeat(3, minmax(0, 0.5fr) auto) minmax(10px, 2fr)');
    });

    test('Regression_2026_12_5: signed and exponential fr values also have a zero minimum', () => {
        expect(toCssGridColumns('+1fr 1e1fr')).toBe('minmax(0, +1fr) minmax(0, 1e1fr)');
    });

    test('getGridSpan reads span N', () => {
        expect(['span 2', ' SPAN 3 ', 'auto', 'span 0', 2, undefined].map(getGridSpan)).toEqual([2, 3, 1, 1, 1, 1]);
    });
});

describe('T78 computeGridColumns', () => {
    test('getGridContentWidths shares what a spanning cell lacks among the content columns it spans', () => {
        const cells = [{ column: 0, span: 1, width: 30 }, { column: 2, span: 1, width: 5 },
                       { column: 0, span: 3, width: 100 }, { column: 0, span: 1, width: 20 }];
        // 100 - 30 - 10% of 200 - 5 - 2 gaps of 5 = 35 lacking, shared by the auto columns 0 and 2
        expect(getGridContentWidths(cells, parse('auto 10% minmax(auto, 100px)')!, 200, 5).map(Math.round))
            .toEqual([48, 20, 23]);
        // A cell that spans an fr column adds nothing
        expect(getGridContentWidths([{ column: 0, span: 2, width: 500 }], parse('auto 1fr')!, 200, 0)).toEqual([0, 0]);
    });

    const compute = (text: string, width: number, contentWidths?: number[], gap = 0) =>
        computeGridColumns(parse(text) as GridTrack[], width, gap, contentWidths).map(Math.round);

    test('fixed columns keep their sizes, and fr columns share the rest after gaps', () => {
        expect(compute('100px 1fr 2fr', 410, [], 5)).toEqual([100, 100, 200]);
        expect(compute('50% 1fr', 400)).toEqual([200, 200]);
    });

    test('fr columns shrink to 0 rather than to their content, but not below a minmax minimum', () => {
        expect(compute('300px 1fr', 200)).toEqual([300, 0]);
        expect(compute('minmax(150px, 1fr) 1fr', 200)).toEqual([150, 50]);
    });

    test('fr adding up to less than 1 leaves space empty, as in CSS', () => {
        expect(compute('0.5fr', 200)).toEqual([100]);
    });

    test('Regression_2026_12_6: auto columns stretch into space left by fractional fr columns', () => {
        expect(compute('auto 0.5fr', 300, [100])).toEqual([200, 100]);
        expect(compute('auto 0fr', 300, [100])).toEqual([300, 0]);
    });

    test('auto columns get their content width when it fits, and share the leftover equally without fr', () => {
        expect(compute('auto auto', 300, [50, 100])).toEqual([125, 175]);
        expect(compute('auto 1fr', 300, [50])).toEqual([50, 250]);
    });

    test('when space is short, narrow auto columns keep their width and wide ones share the rest', () => {
        expect(compute('auto auto auto', 300, [40, 500, 900])).toEqual([40, 130, 130]);
        expect(compute('minmax(auto, 100px) auto', 150, [300, 300])).toEqual([75, 75]);
    });
});
