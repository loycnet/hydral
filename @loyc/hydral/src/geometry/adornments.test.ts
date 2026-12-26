import { describe, expect, test } from 'vitest';

import { getAdornmentStyle, layOutAdornments, type AdornmentPlacement, type AdornmentPosition } from './adornments.js';

describe('T41 layOutAdornments', () => {
    test('adornments in the same place stack along their edge with a gap', () => {
        const layout = layOutAdornments([box('top-right', 30, 20), box('top-right', 50, 10)], 4);
        expect(layout.positions).toEqual([at('right', 0, 'top', 0), at('right', 34, 'top', 0)]);
        expect(layout.insets).toEqual({ top: 20, right: 0, bottom: 0, left: 0 });
    });

    test('adornments on the left and right edges stack vertically', () => {
        const layout = layOutAdornments([box('left-bottom', 10, 40), box('left-bottom', 12, 30)], 2);
        expect(layout.positions).toEqual([at('left', 0, 'bottom', 0), at('left', 0, 'bottom', 42)]);
        expect(layout.insets.left).toBe(12);
    });

    test('a centered stack is centered on its edge', () => {
        const layout = layOutAdornments([box('bottom-center', 40, 10), box('bottom-center', 20, 10)], 10);
        expect(layout.positions).toEqual([at('center', -35, 'bottom', 0), at('center', 15, 'bottom', 0)]);
    });

    test('of two stacks that start at the same corner, the later one starts past the earlier one', () => {
        // The diagram scenario: a horizontal scroll bar at the bottom right, then a vertical one
        const layout = layOutAdornments([box('top-left', 200, 25), box('bottom-right', 100, 12),
                                         box('right-bottom', 12, 100)], 4);
        expect(layout.positions).toEqual([at('left', 0, 'top', 0), at('right', 0, 'bottom', 0),
                                          at('right', 0, 'bottom', 16)]);
        expect(layout.insets).toEqual({ top: 25, right: 12, bottom: 12, left: 0 });
        // Listing the vertical scroll bar first gives it the corner
        const swapped = layOutAdornments([box('right-bottom', 12, 100), box('bottom-right', 100, 12)], 4);
        expect(swapped.positions).toEqual([at('right', 0, 'bottom', 0), at('right', 16, 'bottom', 0)]);
    });

    test('getAdornmentStyle keeps an adornment clear of scroll bars and inside the viewport', () => {
        const view = { width: 200, height: 100 }, bars = { width: 10, height: 20 };
        expect(getAdornmentStyle('bottom-right', at('right', 16, 'bottom', 0), view, bars))
            .toEqual({ flexDirection: 'row', maxWidth: 184, maxHeight: 100, right: 26, bottom: 20 });
        expect(getAdornmentStyle('left-center', at('left', 0, 'center', -15), view))
            .toEqual({ flexDirection: 'column', maxWidth: 200, maxHeight: 100, left: 0, top: 35 });
    });

    function box(place: AdornmentPlacement, width: number, height: number) {
        return { at: place, width, height };
    }
    function at(fromX: AdornmentPosition['fromX'], x: number, fromY: AdornmentPosition['fromY'], y: number)
        : AdornmentPosition {
        return { fromX, x, fromY, y };
    }
});
