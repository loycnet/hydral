import { describe, expect, test } from 'vitest';

import { hold, holdAllProps, holdProp, holdProps, holdValue, type Holder, type HolderGet } from './holders.js';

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

    test('Holder is assignable to HolderGet and forbids detached set() calls at compile time', () => {
        const held: Holder<number> = holdValue(3);
        const readOrWrite: HolderGet<number> = held;
        readOrWrite.set?.(4);
        expect(held.get()).toBe(4);
        const detachedSet = held.set;
        // @ts-expect-error Holder.set requires its holder as `this`
        const callDetached = () => detachedSet(5);
        expect(callDetached).toThrow();
    });

    test('Regression_2026_12_HoldReturnsCallableGet', () => {
        expect(hold(5).get()).toBe(5);
    });

    test('T22: holders made from properties are named after them, with an optional prefix', () => {
        const model = { pumpSize: 3, pipeLength: 10 };
        expect(holdProp(model, 'pumpSize').name).toBe('pumpSize');
        const held = holdProps(model, ['pumpSize', 'pipeLength'], { prefix: 'hydraulics.' });
        expect([held.pumpSize.name, held.pipeLength.name]).toEqual(['hydraulics.pumpSize', 'hydraulics.pipeLength']);
        expect(holdAllProps(model, { prefix: 'h.' }).pipeLength.name).toBe('h.pipeLength');
    });

    test('T22: HoldOptions works like the positional arguments', () => {
        const model = { x: 1 }, changes: number[] = [];
        const held = holdProp(model, 'x', { onChanging: newValue => { changes.push(newValue); }, delayedWrite: true });
        held.set(2);
        expect([changes, model.x]).toEqual([[2], 2]);
    });
});
