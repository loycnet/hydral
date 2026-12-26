import { describe, expect, test } from 'vitest';

import { formatNumber } from './numbers.js';

describe('formatNumber', () => {
    test('rounds to decimals and groups digits on request', () => {
        expect(formatNumber(12345.678, { decimals: 1, grouping: true, locale: 'en-US' })).toBe('12,345.7');
        expect(formatNumber(12345.678, { decimals: 1.6, locale: 'de-DE' })).toBe('12345,68');
        expect(formatNumber(12345, { decimals: -2, locale: 'en-US' })).toBe('12300');
    });
});
