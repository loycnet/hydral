import { afterEach, describe, expect, test } from 'vitest';

import { formatNumber, parseNumericInput } from './numbers.js';

describe('T15 parseNumericInput', () => {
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
        expect(parseNumericInput(text, locale)).toBe(expected);
    });

    test.each([['en-US', '1,5'], ['en-US', '1,2345'], ['de-DE', '1.5'], ['en-US', '12abc'], ['en-US', '1.2.3']])(
        '%s: "%s" is refused', (locale, text) => {
            expect(parseNumericInput(text, locale)).toBeInstanceOf(Error);
        });
});

describe('T15 parseNumericInput without formatToParts, as on Hermes', () => {
    const formatToParts = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, 'formatToParts')!;
    afterEach(() => Object.defineProperty(Intl.NumberFormat.prototype, 'formatToParts', formatToParts));

    // Locales that no other test uses, since separators are cached per locale
    test.each<[string, string, number]>([
        ['it-IT', '1.234,5', 1234.5],
        ['pt-BR', '0,25', 0.25],
        ['en-GB', '12,345.5', 12345.5],
    ])('%s: "%s" is %s', (locale, text, expected) => {
        Object.defineProperty(Intl.NumberFormat.prototype, 'formatToParts', { value: undefined, configurable: true });
        expect(parseNumericInput(text, locale)).toBe(expected);
    });

    test('Regression_2026_12_3: reads separators when the locale formats non-Latin digits', () => {
        Object.defineProperty(Intl.NumberFormat.prototype, 'formatToParts', { value: undefined, configurable: true });
        expect(parseNumericInput('1\u066c234\u066b5', 'ar-EG')).toBe(1234.5);
    });
});

describe('formatNumber', () => {
    test('rounds to decimals and groups digits on request', () => {
        expect(formatNumber(12345.678, { decimals: 1, grouping: true, locale: 'en-US' })).toBe('12,345.7');
        expect(formatNumber(12345.678, { decimals: 1.6, locale: 'de-DE' })).toBe('12345,68');
        expect(formatNumber(12345, { decimals: -2, locale: 'en-US' })).toBe('12300');
    });
});
