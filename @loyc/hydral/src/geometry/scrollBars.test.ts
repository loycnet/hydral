import { describe, expect, test } from 'vitest';

import { computeScrollBarLength, computeScrollThumb, getRevealDelta } from './scrollBars.js';

describe('getRevealDelta', () => {
    test('scrolls as little as shows the span, or its start if it is too long', () => {
        expect(getRevealDelta(20, 40, 0, 100)).toBe(0);
        expect(getRevealDelta(120, 140, 0, 100)).toBe(40);
        expect(getRevealDelta(-30, -10, 0, 100)).toBe(-30);
        expect(getRevealDelta(120, 300, 0, 100)).toBe(120);
        expect(getRevealDelta(50, 300, 0, 100)).toBe(50);
    });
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
