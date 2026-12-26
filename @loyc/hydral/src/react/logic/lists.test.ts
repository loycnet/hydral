import { act, renderHook } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { logEdits } from '../../../../../test-kit/editLog.js';
import { holdValue } from '../../holders/holders.js';
import {
    getListKeyTarget, getMultiChoice, getSelectRows, useListEditing, useSelectSearch, type SelectRow,
} from './lists.js';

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
        const choice = getMultiChoice({ value, list: ['a', 'b', 'c'] });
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
        const multi = getMultiChoice({ value: multiVal, list: options, equals: byId });
        expect([0, 1, 2].map(multi.isChosen)).toEqual([false, true, false]);
        multi.toggle(0);
        expect(multiVal.get()).toEqual([{ id: 1 }, { id: 2 }, { id: 99 }]);
        const rows = getSelectRows({ value: holdValue({ id: 2 }), list: options, equals: byId }, '');
        expect(rows.map(r => [r.kind, r.value.id])).toEqual([['option', 1], ['option', 2], ['option', 3]]);
        const withNone = getSelectRows({ value: holdValue({ id: 2 }), list: options, equals: byId,
                                         noneValue: { id: 0 } },
            '');
        expect(withNone.map(r => r.kind)).toEqual(['none', 'option', 'option', 'option']);
    });

    test('Regression_2026_12_NoneOptionStoresAcceptedValue (checked by tsc)', () => {
        const options = ['a'], text = holdValue(''), maybeText = holdValue<string | undefined>('');
        const getFirstRows = (...rowLists: SelectRow<string | undefined>[][]) => rowLists.map(rows => rows[0]);
        // @ts-expect-error: without noneValue, the option would store undefined in a Holder<string>
        getSelectRows({ value: text, list: options, noneLabel: '(None)' }, '');
        // @ts-expect-error: T comes from value and options, not from noneValue
        getSelectRows({ value: text, list: options, noneLabel: '(None)', noneValue: undefined }, '');
        expect(getFirstRows(
            // TypeScript cannot tell an undefined noneValue from a missing one, so it adds no option
            getSelectRows({ value: text, list: options, noneValue: undefined }, ''),
            getSelectRows({ value: maybeText, list: options, noneLabel: '(None)' }, ''),
            getSelectRows({ value: text, list: options, noneLabel: '(None)', noneValue: '' }, ''),
            getSelectRows({ value: text, list: options, noneValue: '' }, ''),
            getSelectRows({ value: text, list: options }, ''),
        )).toEqual([
            { kind: 'option', value: 'a', index: 0 },
            { kind: 'none', value: undefined, index: -1 },
            { kind: 'none', value: '', index: -1 },
            { kind: 'none', value: '', index: -1 },
            { kind: 'option', value: 'a', index: 0 },
        ]);
    });
});

describe('T46 useListEditing', () => {
    const options = ['a', 'b', 'c', 'd', 'e'];

    test('in a single-choice list, moving the cursor chooses its row; Enter and clicks pick a row', () => {
        const value = holdValue('b'), picks: string[] = [];
        const { result } = renderHook(() => useListEditing<string>({ value, list: options,
                                                                     onPick: o => picks.push(o) }));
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
        const { result } = renderHook(() => useListEditing<string>({ selection: value, list: options }));
        const press = (key: string, modifiers = {}) => act(() => { result.current.onKey(key, modifiers, 3); });
        act(() => result.current.onRowClick(1, {}));
        act(() => result.current.onRowClick(3, { shiftKey: true }));
        expect(value.get()).toEqual(['b', 'c', 'd']);
        act(() => result.current.onRowClick(2, { ctrlKey: true }));
        expect(value.get()).toEqual(['b', 'd']);
        press('ArrowDown', { ctrlKey: true });
        press(' ');
        expect([value.get(), result.current.cursor]).toEqual([['b'], 3]);
        press('ArrowDown', { shiftKey: true });
        expect(value.get()).toEqual(['d', 'e']);
        press('a', { ctrlKey: true });
        expect(value.get()).toEqual(options);
    });

    test('selMode="invertCtrl" makes a click toggle its row and Ctrl+click choose one row', () => {
        const value = holdValue(['a']);
        const { result } = renderHook(() => useListEditing<string>({ selection: value, list: options,
                                                                     selMode: 'invertCtrl' }));
        act(() => result.current.onRowClick(2, {}));
        expect(value.get()).toEqual(['a', 'c']);
        act(() => result.current.onRowClick(4, { ctrlKey: true }));
        expect(value.get()).toEqual(['e']);
    });

    test('a read-only list moves its cursor but changes nothing', () => {
        const value = holdValue('a');
        const { result } = renderHook(() => useListEditing<string>({ value, list: options, readOnly: true }));
        act(() => { result.current.onKey('End', {}, 3); });
        act(() => result.current.onRowClick(2, {}));
        expect([value.get(), result.current.cursor]).toEqual(['a', 2]);
    });

    test('T106 with selMode="single", a click or a key chooses one option of a selection, and drops the others', () => {
        const selection = holdValue(['a', 'b', 'unlisted']);
        const { result, rerender } = renderHook(
            (selMode: 'single' | 'multi') => useListEditing<string>({ selection, selMode, list: options }),
            { initialProps: 'single' as 'single' | 'multi' });
        act(() => result.current.onRowClick(1, {}));
        expect([selection.get(), result.current.isMultiple]).toEqual([['b'], false]);
        act(() => result.current.onRowClick(3, { ctrlKey: true }));
        act(() => { result.current.onKey('ArrowUp', { shiftKey: true }, 3); });
        expect([selection.get(), result.current.isSelected(2)]).toEqual([['c'], true]);
        rerender('multi');
        act(() => result.current.onRowClick(3, { ctrlKey: true }));
        expect([selection.get(), result.current.isMultiple]).toEqual([['c', 'd'], true]);
    });

    test('selMode="none" leaves the holder unchanged while moving the cursor and calling onPick', () => {
        const value = holdValue('a'), picks: string[] = [];
        const { result } = renderHook(() => useListEditing<string>({
            value, list: options, selMode: 'none', onPick: o => picks.push(o),
        }));
        act(() => result.current.onRowClick(2, {}));
        act(() => { result.current.onKey('ArrowDown', {}, 3); });
        act(() => { result.current.onKey('Enter', {}, 3); });
        expect([value.get(), result.current.cursor, picks]).toEqual(['a', 3, ['c', 'd']]);
    });

    test('T107 a list without a holder selects nothing, but calls onPick unless it is read-only', () => {
        const picks: unknown[] = [], pickables = [undefined, 'a'], onPick = (o?: string) => picks.push(o);
        const { result, rerender } = renderHook(readOnly => useListEditing({ list: pickables, onPick, readOnly }),
                                                { initialProps: false });
        act(() => result.current.onRowClick(1, {}));
        act(() => { result.current.onKey('ArrowUp', {}, 3); });
        expect([picks, result.current.cursor]).toEqual([['a'], 0]);
        expect([0, 1].map(result.current.isSelected)).toEqual([false, false]);
        rerender(true);
        act(() => result.current.onRowClick(1, {}));
        expect(picks).toEqual(['a']);
    });

    test('T111 a "(None)" row is number -1, before the options, whose numbers stay the same', () => {
        const value = holdValue<string | undefined>('b'), picks: unknown[] = [];
        const { result } = renderHook(() => useListEditing<string | undefined>({
            value, list: options, noneLabel: '(Any)', onPick: (...args) => picks.push(args) }));
        const press = (key: string) => act(() => { result.current.onKey(key, {}, 3); });
        const getState = () => [value.get(), result.current.cursor, result.current.hasCursor];
        expect(getState()).toEqual(['b', -2, false]);
        act(() => result.current.onFocus());
        press('ArrowUp');
        expect(getState()).toEqual(['a', 0, true]);
        press('ArrowUp');
        expect(getState()).toEqual([undefined, -1, true]);
        expect([-1, 0].map(result.current.isSelected)).toEqual([true, false]);
        expect([-1, 0].map(result.current.getRowLabel)).toEqual(['(Any)', 'a']);
        press('Enter');
        press('End');
        press('Home');
        act(() => result.current.onRowClick(1, {}));
        act(() => result.current.onRowClick(-1, {}));
        expect([...getState(), picks]).toEqual([undefined, -1, true, [[undefined, -1], ['b', 1], [undefined, -1]]]);
    });

    test('T114 the cursor starts on a chosen "(None)" row even if an option has the same value', () => {
        const { result } = renderHook(() => useListEditing({ value: holdValue(''), list: ['a', ''], noneValue: '' }));
        act(() => result.current.onFocus());
        expect([result.current.findChosenRow(), result.current.cursor]).toEqual([-1, -1]);
    });

    test('a cursor holder lets another widget move the cursor', () => {
        const cursor = holdValue(-1);
        const { result, rerender } = renderHook(() => useListEditing<string>({ value: holdValue('a'), list: options,
                                                                                cursor }));
        cursor.set(9);
        rerender();
        expect(result.current.cursor).toBe(4);
    });
});

describe('T82 previewing in lists', () => {
    const options = ['a', 'b', 'c'];

    test('moving the cursor of a single-choice list previews its row, which Enter stores', () => {
        const { log, ...edits } = logEdits('a');
        const { result } = renderHook(() => useListEditing<string>({ ...edits, list: options }));
        act(() => result.current.onFocus());
        act(() => { result.current.onKey('ArrowDown', {}, 3); });
        expect([edits.value.get(), result.current.cursor, log]).toEqual(['a', 1, [['b', false]]]);
        act(() => { result.current.onKey('Enter', {}, 3); });
        expect([edits.value.get(), log.slice(1)]).toEqual(['b', [['b', true], ['set', 'b']]]);
    });

    test('moving the cursor of a multiple-choice list stores its row, as without preview', () => {
        const { log, value, preview } = logEdits<readonly string[]>([]);
        const { result } = renderHook(() => useListEditing<string>({ selection: value, preview, list: options }));
        act(() => { result.current.onKey('ArrowDown', {}, 3); });
        expect(log).toEqual([[['a'], true], ['set', ['a']]]);
    });

    test('Regression_2026_12_PreviewSameChoice: confirming the stored row still confirms its preview', () => {
        const { log, ...edits } = logEdits('a');
        const { result } = renderHook(() => useListEditing<string>({ ...edits, list: options }));
        act(() => result.current.onFocus());
        act(() => { result.current.onKey('ArrowDown', {}, 3); });
        act(() => { result.current.onKey('ArrowUp', {}, 3); });
        act(() => { result.current.onKey('Enter', {}, 3); });
        expect(log).toEqual([['b', false], ['a', false], ['a', true], ['set', 'a']]);
    });

    test('a Select previews the row of its cursor, and the stored value if the list closes without a choice',
         () => {
        const { log, ...edits } = logEdits('a');
        const choose = vi.fn();
        const closed = renderHook(() => useSelectSearch({ ...edits, list: options, choose }, ''));
        act(() => closed.result.current.cursor.set(2));
        act(() => closed.result.current.query.set('b'));
        closed.unmount();
        expect(log).toEqual([['c', false], ['b', false], ['a', false]]);
        const chosen = renderHook(() => useSelectSearch({ ...edits, list: options, choose }, ''));
        act(() => chosen.result.current.highlight.set(chosen.result.current.rows[1]));
        act(() => chosen.result.current.choose(chosen.result.current.rows[1]));
        chosen.unmount();
        expect([log.slice(3), choose.mock.calls])
            .toEqual([[['b', false]], [[{ kind: 'option', value: 'b', index: 1 }]]]);
    });

    test('Regression_2026_12_PreviewReadOnlySelect: read-only and disabled Selects do not preview rows', () => {
        for (const locked of [{ readOnly: true }, { disabled: true }]) {
            const { log, ...edits } = logEdits('a');
            const { result, unmount } = renderHook(() => useSelectSearch({
                ...edits, ...locked, list: options, choose: vi.fn(),
            }, ''));
            act(() => result.current.cursor.set(1));
            unmount();
            expect(log).toEqual([]);
        }
    });

    test('Regression_2026_12_PreviewInitialSelect: opening a filtered list previews its highlighted row', () => {
        for (const reactStrictMode of [false, true]) {
            const { log, ...edits } = logEdits('a');
            const { result, unmount } = renderHook(() => useSelectSearch({
                ...edits, list: options, choose: vi.fn(),
            }, 'b'), { reactStrictMode });
            expect(result.current.highlight.get()?.value).toBe('b');
            expect(log[log.length - 1]).toEqual(['b', false]);
            unmount();
            expect(log[log.length - 1]).toEqual(['a', false]);
        }
    });
});
