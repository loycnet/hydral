import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { holdValue } from '../../holders/holders.js';
import type { AdornmentPlacement } from '../contracts/layoutContracts.js';
import {
    arePlatformScrollBarsHidden, computeScrollBarLength, computeScrollThumb, getRevealDelta, getScrollerAdornments,
    layOutAdornments, useScrollBar, type AdornmentPosition,
} from './scrolling.js';

describe('getRevealDelta', () => {
    test('scrolls as little as shows the span, or its start if it is too long', () => {
        expect(getRevealDelta(20, 40, 0, 100)).toBe(0);
        expect(getRevealDelta(120, 140, 0, 100)).toBe(40);
        expect(getRevealDelta(-30, -10, 0, 100)).toBe(-30);
        expect(getRevealDelta(120, 300, 0, 100)).toBe(120);
        expect(getRevealDelta(50, 300, 0, 100)).toBe(50);
    });
});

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

    function box(place: AdornmentPlacement, width: number, height: number) {
        return { at: place, width, height };
    }
    function at(fromX: AdornmentPosition['fromX'], x: number, fromY: AdornmentPosition['fromY'], y: number)
        : AdornmentPosition {
        return { fromX, x, fromY, y };
    }
});

describe('T42 computeScrollThumb', () => {
    test('the thumb is as long, in proportion, as the visible part, and moves with the position', () => {
        expect(computeScrollThumb(100, { position: 300, contentSize: 1000, viewSize: 400 }))
            .toEqual({ start: 30, length: 40, perPixel: 10 });
    });

    test('the thumb has a minimum length, and fills the track when there is nothing to scroll', () => {
        expect(computeScrollThumb(100, { position: 0, contentSize: 10000, viewSize: 100 }, 20).length).toBe(20);
        expect(computeScrollThumb(100, { position: 0, contentSize: 100, viewSize: 400 }))
            .toEqual({ start: 0, length: 100, perPixel: 0 });
    });
});

describe('T45 computeScrollBarLength', () => {
    test('the thumb is 5% of the visible size, and the bar is that times the content over the view', () => {
        expect(computeScrollBarLength({ position: 0, contentSize: 1200, viewSize: 600 })).toBe(60);
    });

    test('the thumb is at most 40px', () => {
        expect(computeScrollBarLength({ position: 0, contentSize: 2000, viewSize: 1000 })).toBe(80);
    });

    test('the thumb is at least 16px; with nothing to scroll or no measurements, the bar is the thumb', () => {
        expect(computeScrollBarLength({ position: 0, contentSize: 1000, viewSize: 200 })).toBe(80);
        expect(computeScrollBarLength({ position: 0, contentSize: 600, viewSize: 800 })).toBe(40);
        expect(computeScrollBarLength({ position: 0, contentSize: 0, viewSize: 0 })).toBe(16);
    });
});

describe('T46 getScrollerAdornments', () => {
    test('"stumpy" appends a vertical and then a horizontal scroll bar, and hides the platform\'s', () => {
        const title = { at: 'top-left', content: 'Title' } as const;
        const stumpy = getScrollerAdornments({ adornments: [title], scrollBars: 'stumpy' });
        expect(stumpy.map(adornment => adornment.at)).toEqual(['top-left', 'right-bottom', 'bottom-right']);
        expect(getScrollerAdornments({ adornments: [title] })).toEqual([title]);
        const settings = [undefined, 'platform', 'none', 'stumpy'] as const;
        expect(settings.map(scrollBars => arePlatformScrollBarsHidden({ scrollBars })))
            .toEqual([false, false, true, true]);
    });
});

describe('useScrollBar', () => {
    test('Regression_2026_12_ProportionalThumb: a capped bar shrinks its thumb in proportion', () => {
        const { result } = renderHook(() => useScrollBar('x', { contentSize: 10000, viewSize: 200 }));
        expect(result.current.length).toBe(800);
        expect(result.current.getThumb(800).length).toBe(16);
        expect(result.current.getThumb(100)).toEqual({ start: 0, length: 2, perPixel: 100 });
    });

    test('Regression_2026_12_R1: arrow, page, Home and End keys scroll a scroll bar', () => {
        const value = holdValue(100);
        const { result } = renderHook(() => useScrollBar('y', { value, contentSize: 1000, viewSize: 200 }));
        const press = (key: string) => act(() => { result.current.onKey(key); });
        press('ArrowDown');
        expect(value.get()).toBe(140);
        press('PageUp');
        expect(value.get()).toBe(0);
        press('End');
        expect(value.get()).toBe(800);
        expect(result.current.onKey('ArrowLeft')).toBe(false);
    });
});
