import { describe, expect, test } from 'vitest';

import { formatNumber, parseTypedNumber } from './numbers.js';

describe('T15 parseTypedNumber', () => {
    test.each<[string, string, number | undefined]>([
        ['en-US', '1,234.5', 1234.5],
        ['en-US', '−3', -3],
        ['en-US', ' 1 234 567 ', 1234567],
        ['en-US', "1'000", 1000],
        ['en-US', '.5', 0.5],
        ['en-US', '2e3', 2000],
        ['en-US', '', undefined],
        ['de-DE', '1.234,5', 1234.5],
        ['de-DE', '1,5', 1.5],
        ['fr-FR', '1,5', 1.5],
        ['fr-FR', '1.5', 1.5],
    ])('%s: "%s" is %s', (locale, text, expected) => {
        expect(parseTypedNumber(text, locale)).toBe(expected);
    });

    test.each([['en-US', '1,5'], ['en-US', '1,2345'], ['de-DE', '1.5'], ['en-US', '12abc'], ['en-US', '1.2.3']])(
        '%s: "%s" is refused', (locale, text) => {
            expect(parseTypedNumber(text, locale)).toBeInstanceOf(Error);
        });
});

describe('formatNumber', () => {
    test('rounds to decimals and groups digits on request', () => {
        expect(formatNumber(12345.678, { decimals: 1, grouping: true, locale: 'en-US' })).toBe('12,345.7');
        expect(formatNumber(12345.678, { decimals: 1.6, locale: 'de-DE' })).toBe('12345,68');
        expect(formatNumber(12345, { decimals: -2, locale: 'en-US' })).toBe('12300');
    });
});
