import { describe, expect, test } from 'vitest';

import { getViewBoxMatrix } from './svgHitTesting.js';

describe('T61 getViewBoxMatrix', () => {
    const area = { x: 10, y: 20, width: 400, height: 100 };

    test('meet scales uniformly and centers; its inverse maps client points back into the viewBox', () => {
        const m = getViewBoxMatrix(area, '0 0 100 50');
        expect([m.a, m.d, m.e, m.f]).toEqual([2, 2, 10 + 100, 20]);
        expect(m.inverse().transformPoint({ x: 210, y: 70 })).toEqual({ x: 50, y: 25 });
    });

    test('alignment, slice and none follow preserveAspectRatio', () => {
        expect(getViewBoxMatrix(area, '0 0 100 50', 'xMinYMin meet').e).toBe(10);
        expect(getViewBoxMatrix(area, '0 0 100 50', 'xMaxYMax meet').e).toBe(10 + 200);
        const slice = getViewBoxMatrix(area, '0 0 100 50', 'xMidYMin slice');
        expect([slice.a, slice.f]).toEqual([4, 20]);
        const none = getViewBoxMatrix(area, '-50,-50,100,50', 'none');
        expect(none.transformPoint({ x: -50, y: -50 })).toEqual({ x: 10, y: 20 });
        expect([none.a, none.d]).toEqual([4, 2]);
    });

    test('without a viewBox, viewBox coordinates are the area\'s own pixels', () => {
        expect(getViewBoxMatrix(area).transformPoint({ x: 1, y: 2 })).toEqual({ x: 11, y: 22 });
    });
});
