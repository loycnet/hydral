import { describe, expect, test } from 'vitest';

import { getProgress } from './progress.js';

describe('T90 getProgress', () => {
    test('gives the fraction done and the progressbar attributes, with max 1 by default', () => {
        expect(getProgress({ value: 0.25 })).toEqual({
            fraction: 0.25,
            attributes: { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 1, 'aria-valuenow': 0.25 },
        });
        expect(getProgress({ value: 30, max: 120 }).fraction).toBe(0.25);
    });

    test('clamps the value to [0, max], and treats NaN and a max of 0 as nothing done', () => {
        const getNowAndFraction = (value: number, max?: number) => {
            const progress = getProgress({ value, max });
            return [progress.attributes['aria-valuenow'], progress.fraction];
        };
        expect(getNowAndFraction(150, 100)).toEqual([100, 1]);
        expect(getNowAndFraction(-3, 100)).toEqual([0, 0]);
        expect(getNowAndFraction(NaN)).toEqual([0, 0]);
        expect(getNowAndFraction(5, 0)).toEqual([0, 0]);
    });
});
