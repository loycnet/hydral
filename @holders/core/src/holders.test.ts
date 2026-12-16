import { describe, expect, test } from 'vitest';

import { hold, holdProp, holdState, holdValue } from './holders.js';

describe('holders', () => {
    test('holdValue keeps what set() receives', () => {
        const held = holdValue(1);
        held.set(2);
        expect(held.get()).toBe(2);
    });

    test('holdProp reads and writes a property of its model', () => {
        const model = { name: 'Ann' };
        const held = holdProp(model, 'name');
        held.set('Bob');
        expect([held.get(), model.name]).toEqual(['Bob', 'Bob']);
    });

    test('holdState wraps a React state tuple', () => {
        const setStateArgs: Array<number | ((prev: number) => number)> = [];
        const held = holdState([3, arg => { setStateArgs.push(arg); }]);
        held.set(4);
        expect([held.get(), setStateArgs]).toEqual([3, [4]]);
    });

    test('Regression_2026_12_HoldReturnsCallableGet', () => {
        expect(hold(5).get()).toBe(5);
    });
});
