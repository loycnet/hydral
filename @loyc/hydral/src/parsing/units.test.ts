import { describe, expect, test } from 'vitest';

import { holdValue } from '../holders/holders.js';
import { holdWithUnit, Unit } from './units.js';

const bbl = new Unit('bbl', 6.28981, { decimals: 1 });
const day = new Unit('d', 1 / 86400);
const fahrenheit = new Unit('°F', 1.8, { offset: 32 });

describe('Unit', () => {
    test('converts linearly from the base unit, rounding to decimals', () => {
        expect(bbl.toDisplay(1)).toBe(6.3);
        expect(bbl.toDisplay(1, true)).toBe(6.28981);
        expect(fahrenheit.toDisplay(100)).toBe(212);
        expect(fahrenheit.toBase(212)).toBe(100);
    });

    test('formats with its prefix and suffix', () => {
        expect(bbl.format(1000, false, 'en-US')).toBe('6,289.8 bbl');
        expect(new Unit('', 1, { prefix: '$', decimals: 2 }).format(3.14159, false, 'en-US')).toBe('$3.14');
        expect(new Unit('%', 100).format(0.5, false, 'en-US')).toBe('50%');
    });

    test('over() and times() combine factors and adjust decimals', () => {
        const rate = bbl.over(day);
        expect(rate.suffix).toBe('bbl/d');
        expect(rate.factor).toBeCloseTo(6.28981 * 86400);
        expect(rate.decimals).toBe(0); // 1 - log10(86400) is negative, which is clamped to 0
        expect(bbl.times(new Unit('x', 0.01)).decimals).toBe(3);
    });

    test('over() and times() throw if either unit has a non-zero offset', () => {
        expect(() => fahrenheit.over(day)).toThrow(/offset/);
        expect(() => day.over(fahrenheit)).toThrow(/offset/);
        expect(() => fahrenheit.times(day)).toThrow(/offset/);
        expect(() => day.times(fahrenheit)).toThrow(/offset/);
    });

    test('holdWithUnit preserves null and undefined in both directions', () => {
        const base = holdValue<number | null | undefined>(null);
        const shown = holdWithUnit(base, fahrenheit);
        expect(shown.get()).toBeNull();
        shown.set(undefined);
        expect([base.get(), shown.get()]).toEqual([undefined, undefined]);
        shown.set(32);
        expect(base.get()).toBe(0);
        shown.set(null);
        expect(base.get()).toBeNull();
    });

    test('holdWithUnit gets and sets in the unit', () => {
        const base = holdValue(100);
        const shown = holdWithUnit(base, fahrenheit);
        expect(shown.get()).toBe(212);
        shown.set(32);
        expect(base.get()).toBe(0);
    });
});
