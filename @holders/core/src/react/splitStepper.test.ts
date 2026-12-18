import { describe, expect, test } from 'vitest';

import { getStepAt } from './splitStepper.js';

describe('T55 the split stepper', () => {
    test('getStepAt steps up above the diagonal from the lower left to the upper right corner, down below it', () => {
        expect([getStepAt(1, 1, 30, 20), getStepAt(25, 1, 30, 20), getStepAt(1, 19, 30, 20)]).toEqual([1, 1, 1]);
        expect([getStepAt(29, 19, 30, 20), getStepAt(16, 11, 30, 20)]).toEqual([-1, -1]);
        // Non-square sizes: the diagonal of a 66×44 stepper passes through (33, 22)
        expect([getStepAt(32, 21, 66, 44), getStepAt(34, 23, 66, 44)]).toEqual([1, -1]);
    });
});
