import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { holdValue } from '../../holders/holders.js';
import { arePlatformScrollBarsHidden, getScrollerAdornments, useScrollBar } from './scrolling.js';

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
