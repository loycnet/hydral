import { describe, expect, test } from 'vitest';

import type { EdgeRect } from '../../all-purpose/geometry.js';
import { getDropDownRoom, getEdgeRect, placePopup } from './placing.js';

const window = { width: 400, height: 300 };
const anchor: EdgeRect = { left: 100, top: 100, right: 200, bottom: 120 };

describe('T23 popup placement', () => {
    test('getEdgeRect measures areas, measurable objects and refs to them', () => {
        const area = { x: 1, y: 2, width: 3, height: 4 };
        const expected = { left: 1, top: 2, right: 4, bottom: 6 };
        expect(getEdgeRect(area)).toEqual(expected);
        expect(getEdgeRect({ current: { getBoundingClientRect: () => area } })).toEqual(expected);
        expect(getEdgeRect(undefined)).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
    });

    test('a popup goes under its anchor, or above it if it does not fit below, inside the window', () => {
        expect(placePopup(anchor, { width: 100, height: 50 }, window)).toEqual({ left: 100, top: 124 });
        expect(placePopup(anchor, { width: 100, height: 200 }, window)).toEqual({ left: 100, top: 8 });
        expect(placePopup(anchor, { width: 350, height: 50 }, window).left).toBe(42);
        // At the window's bottom, the popup covers its anchor to stay inside the window
        expect(placePopup({ left: 0, top: 280, right: 100, bottom: 300 }, { width: 100, height: 50 }, window).top)
            .toBe(226);
        expect(placePopup({ left: 0, top: 400, right: 100, bottom: 420 }, { width: 100, height: 50 }, window).top)
            .toBe(242);
    });

    test('a popup beside its anchor goes right, else left, else under or above with a maxHeight', () => {
        const small = { width: 100, height: 50 };
        expect(placePopup(anchor, small, window, { beside: true })).toEqual({ left: 204, top: 100 });
        expect(placePopup({ ...anchor, left: 300, right: 390 }, small, window, { beside: true }))
            .toEqual({ left: 196, top: 100 });
        const wide = placePopup(anchor, { width: 300, height: 250 }, window, { beside: true });
        expect(wide).toEqual({ left: 92, top: 124, maxHeight: 168 });
    });

    test('a drop-down gets the room under its field, or above it if there is more room there', () => {
        expect(getDropDownRoom(anchor, window)).toEqual({ maxHeight: 168, minWidth: 100 });
        expect(getDropDownRoom({ ...anchor, top: 200, bottom: 220 }, window))
            .toEqual({ maxHeight: 188, minWidth: 100 });
    });
});
