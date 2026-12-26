import { describe, expect, test } from 'vitest';

import { clamp, formatNumber } from './numbers.js';

describe('formatNumber', () => {
    test('rounds to decimals and groups digits on request', () => {
        expect(formatNumber(12345.678, { decimals: 1, grouping: true, locale: 'en-US' })).toBe('12,345.7');
        expect(formatNumber(12345.678, { decimals: 1.6, locale: 'de-DE' })).toBe('12345,68');
        expect(formatNumber(12345, { decimals: -2, locale: 'en-US' })).toBe('12300');
    });
});

test('clamp limits a number to a range, whose minimum wins if it is more than the maximum', () => {
    expect([clamp(5, 0, 3), clamp(-1, 0, 3), clamp(2, 0, 3), clamp(5, 0, -1)]).toEqual([3, 0, 2, 0]);
});
