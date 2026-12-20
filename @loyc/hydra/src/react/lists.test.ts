import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { holdValue } from '../holders.js';
import { getListKeyTarget, getMultiChoice, getSelectRows, useListEditing } from './lists.js';

describe('T45 list keys and multiple choices', () => {
    test('getListKeyTarget moves the cursor without wrapping, and leaves keys at the ends unused', () => {
        const move = (key: string, cursor: number) => getListKeyTarget(key, cursor, 10, 4);
        expect([move('ArrowDown', 3), move('ArrowUp', 3), move('PageDown', 8), move('PageUp', 2), move('Home', 5),
                move('End', 5)]).toEqual([4, 2, 9, 0, 0, 9]);
        expect([move('ArrowUp', 0), move('ArrowDown', 9), move('PageDown', 9), move('x', 3)])
            .toEqual([undefined, undefined, undefined, undefined]);
        expect([move('ArrowDown', -1), move('ArrowUp', -1), getListKeyTarget('ArrowDown', -1, 0, 4)])
            .toEqual([0, 9, undefined]);
    });

    test('getMultiChoice stores options in their order, keeping values that are not options', () => {
        const value = holdValue(['z', 'c']);
        const choice = getMultiChoice({ value, options: ['a', 'b', 'c'] });
        expect([0, 1, 2].map(choice.isChosen)).toEqual([false, false, true]);
        choice.toggle(0);
        expect(value.get()).toEqual(['a', 'c', 'z']);
        choice.choose(i => i === 1);
        expect(value.get()).toEqual(['b', 'z']);
    });

    test('getMultiChoice and getSelectRows match object options using equals', () => {
        const byId = (a: { id: number }, b: { id: number }) => a.id === b.id;
        const options = [{ id: 1 }, { id: 2 }, { id: 3 }];
        const multiVal = holdValue([{ id: 99 }, { id: 2 }]);
        const multi = getMultiChoice({ value: multiVal, options, equals: byId });
        expect([0, 1, 2].map(multi.isChosen)).toEqual([false, true, false]);
        multi.toggle(0);
        expect(multiVal.get()).toEqual([{ id: 1 }, { id: 2 }, { id: 99 }]);
        const rows = getSelectRows({ value: holdValue({ id: 2 }), options, equals: byId }, '');
        expect(rows.map(r => [r.kind, r.value.id])).toEqual([['option', 1], ['option', 2], ['option', 3]]);
        const withNone = getSelectRows({ value: holdValue({ id: 2 }), options, equals: byId, noneLabel: '(None)' }, '');
        expect(withNone.map(r => r.kind)).toEqual(['none', 'option', 'option', 'option']);
    });
});

describe('T46 useListEditing', () => {
    const options = ['a', 'b', 'c', 'd', 'e'];

    test('in a single-choice list, moving the cursor chooses its row; Enter and clicks pick a row', () => {
        const value = holdValue('b'), picks: string[] = [];
        const { result } = renderHook(() => useListEditing<string>({ value, options, onPick: o => picks.push(o) }));
        act(() => result.current.onFocus());
        expect(result.current.cursor).toBe(1);
        act(() => { result.current.onKey('ArrowDown', {}, 3); });
        expect([value.get(), result.current.cursor, result.current.isSelected(2)]).toEqual(['c', 2, true]);
        act(() => { result.current.onKey('Enter', {}, 3); });
        act(() => result.current.onRowClick(4, {}));
        expect([value.get(), picks]).toEqual(['e', ['c', 'e']]);
    });

    test('in a multiple-choice list, Shift extends, Ctrl toggles, and Ctrl+arrow keys move the cursor alone', () => {
        const value = holdValue<string[]>([]);
        const { result } = renderHook(() => useListEditing<string>({ multiple: true, value, options }));
        const press = (key: string, modifiers = {}) => act(() => { result.current.onKey(key, modifiers, 3); });
        act(() => result.current.onRowClick(1, {}));
        act(() => result.current.onRowClick(3, { shift: true }));
        expect(value.get()).toEqual(['b', 'c', 'd']);
        act(() => result.current.onRowClick(2, { ctrl: true }));
        expect(value.get()).toEqual(['b', 'd']);
        press('ArrowDown', { ctrl: true });
        press(' ');
        expect([value.get(), result.current.cursor]).toEqual([['b'], 3]);
        press('ArrowDown', { shift: true });
        expect(value.get()).toEqual(['d', 'e']);
        press('a', { ctrl: true });
        expect(value.get()).toEqual(options);
    });

    test('toggleOnClick makes a click toggle its row', () => {
        const value = holdValue(['a']);
        const { result } = renderHook(() => useListEditing<string>({ multiple: true, value, options,
                                                                     toggleOnClick: true }));
        act(() => result.current.onRowClick(2, {}));
        expect(value.get()).toEqual(['a', 'c']);
        act(() => result.current.onRowClick(4, { ctrl: true }));
        expect(value.get()).toEqual(['e']);
    });

    test('a read-only list moves its cursor but changes nothing', () => {
        const value = holdValue('a');
        const { result } = renderHook(() => useListEditing<string>({ value, options, readOnly: true }));
        act(() => { result.current.onKey('End', {}, 3); });
        act(() => result.current.onRowClick(2, {}));
        expect([value.get(), result.current.cursor]).toEqual(['a', 2]);
    });

    test('a cursor holder lets another widget move the cursor', () => {
        const cursor = holdValue(-1);
        const { result, rerender } = renderHook(() => useListEditing<string>({ value: holdValue('a'), options,
                                                                                cursor }));
        cursor.set(9);
        rerender();
        expect(result.current.cursor).toBe(4);
    });
});
