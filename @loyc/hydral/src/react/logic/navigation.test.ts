import { describe, expect, test } from 'vitest';

import { holdValue } from '../../holders/holders.js';
import type { MenuItem } from '../contracts/contracts.js';
import {
    closeTab, getFlowAxis, getMenuKeyAction, getRovingIndex, getTabKeyAction, runMenuCommand,
} from './navigation.js';

describe('T31 getRovingIndex', () => {
    test('arrow keys of the orientation move one step, wrapping around', () => {
        expect(getRovingIndex('ArrowDown', 2, 3, 'vertical')).toBe(0);
        expect(getRovingIndex('ArrowUp', 0, 3, 'vertical')).toBe(2);
        expect(getRovingIndex('ArrowRight', 1, 3, 'ltr')).toBe(2);
        expect(getRovingIndex('ArrowRight', 1, 3, 'vertical')).toBeUndefined();
        expect(getRovingIndex('x', 1, 3, 'vertical')).toBeUndefined();
    });

    test('Home and End go to the first and last, and every key skips items that cannot be focused', () => {
        const canFocus = (i: number) => i !== 0 && i !== 3;
        expect([getRovingIndex('Home', 2, 4, 'vertical', canFocus), getRovingIndex('End', 1, 4, 'vertical', canFocus)])
            .toEqual([1, 2]);
        expect(getRovingIndex('ArrowDown', 2, 4, 'vertical', canFocus)).toBe(1);
        expect(getRovingIndex('ArrowDown', 0, 1, 'vertical', () => false)).toBeUndefined();
    });

    test('Bug_2026_12_A: in right-to-left text, ArrowLeft goes to the next item, ArrowRight to the previous', () => {
        expect([getRovingIndex('ArrowLeft', 1, 3, 'rtl'), getRovingIndex('ArrowRight', 1, 3, 'rtl')]).toEqual([2, 0]);
        expect([getFlowAxis(false, true), getFlowAxis(false, false), getFlowAxis(true, true)])
            .toEqual(['rtl', 'ltr', 'vertical']);
    });

    test('from no item (-1), the arrow keys go to the first or the last', () => {
        expect([getRovingIndex('ArrowDown', -1, 3, 'vertical'), getRovingIndex('ArrowUp', -1, 3, 'vertical')])
            .toEqual([0, 2]);
    });
});

describe('T32 getMenuKeyAction', () => {
    const items: MenuItem[] = [
        { label: 'Cut' }, '-', { label: 'Copy', disabled: true }, { label: 'Paste', submenu: [{ label: 'Plain' }] },
        { label: 'copy all' },
    ];

    test('arrow keys skip separators but not disabled items', () => {
        expect(getMenuKeyAction(items, 0, 'ArrowDown', false)).toEqual({ focus: 2 });
        expect(getMenuKeyAction(items, 2, 'ArrowUp', false)).toEqual({ focus: 0 });
        expect(getMenuKeyAction(items, -1, 'End', false)).toEqual({ focus: 4 });
    });

    test('Enter and Space run a command or open its submenu, except when it is disabled', () => {
        expect(getMenuKeyAction(items, 0, 'Enter', false)).toEqual({ run: 0 });
        expect(getMenuKeyAction(items, 3, ' ', false)).toEqual({ open: 3 });
        expect(getMenuKeyAction(items, 2, 'Enter', false)).toBeUndefined();
    });

    test('ArrowRight opens a submenu; ArrowLeft and Escape close a submenu; Tab closes every menu', () => {
        expect(getMenuKeyAction(items, 3, 'ArrowRight', false)).toEqual({ open: 3 });
        expect(getMenuKeyAction(items, 0, 'ArrowRight', false)).toBeUndefined();
        expect(getMenuKeyAction(items, 0, 'ArrowLeft', true)).toBe('close');
        expect(getMenuKeyAction(items, 0, 'ArrowLeft', false)).toBeUndefined();
        expect(getMenuKeyAction(items, 0, 'Escape', false)).toBe('close');
        expect(getMenuKeyAction(items, 0, 'Tab', true)).toBe('closeAll');
    });

    test('Bug_2026_12_B: in right-to-left text, ArrowLeft opens a submenu and ArrowRight closes one', () => {
        expect(getMenuKeyAction(items, 3, 'ArrowLeft', false, { isRtl: true })).toEqual({ open: 3 });
        expect(getMenuKeyAction(items, 0, 'ArrowRight', true, { isRtl: true })).toBe('close');
        expect(getMenuKeyAction(items, 0, 'ArrowLeft', true, { isRtl: true })).toBeUndefined();
    });

    test('with headMovesFocus, arrow keys, Home, End and letters are left to the head', () => {
        const options = { headMovesFocus: true };
        expect(['ArrowDown', 'Home', 'End', 'c'].map(key => getMenuKeyAction(items, 0, key, false, options)))
            .toEqual([undefined, undefined, undefined, undefined]);
        expect(getMenuKeyAction(items, 3, 'ArrowRight', false, options)).toEqual({ open: 3 });
        expect(getMenuKeyAction(items, 0, 'Enter', false, options)).toEqual({ run: 0 });
    });

    test('a letter moves to the next item whose label starts with it, ignoring case', () => {
        expect(getMenuKeyAction(items, 0, 'c', false)).toEqual({ focus: 2 });
        expect(getMenuKeyAction(items, 2, 'C', false)).toEqual({ focus: 4 });
        expect(getMenuKeyAction(items, 4, 'c', false)).toEqual({ focus: 0 });
        expect(getMenuKeyAction(items, 0, 'z', false)).toBeUndefined();
    });
});

describe('T33 runMenuCommand and getTabKeyAction', () => {
    test('running a check item toggles its holder, then calls run', () => {
        const wrap = holdValue(false), runs: boolean[] = [];
        runMenuCommand({ label: 'Wrap', checked: wrap, run: () => runs.push(wrap.get()) });
        expect(runs).toEqual([true]);
        runMenuCommand({ label: 'Wrap', checked: wrap, disabled: true, run: () => runs.push(wrap.get()) });
        expect(runs).toEqual([true]);
    });

    test('tab keys select by orientation, and Delete closes a closable tab', () => {
        const tabs = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B', closable: true }];
        expect(getTabKeyAction(tabs, 0, 'ArrowRight', 'ltr')).toEqual({ select: 1 });
        expect(getTabKeyAction(tabs, 0, 'ArrowDown', 'vertical')).toEqual({ select: 1 });
        expect(getTabKeyAction(tabs, 1, 'Delete', 'ltr')).toEqual({ close: 1 });
        expect(getTabKeyAction(tabs, 0, 'Delete', 'ltr')).toBeUndefined();
        expect(getTabKeyAction(tabs, 0, 'ArrowLeft', 'rtl')).toEqual({ select: 1 });
    });

    test('without an axis, arrow keys are left to the head, and Delete still closes a closable tab', () => {
        const tabs = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B', closable: true }];
        expect(getTabKeyAction(tabs, 0, 'ArrowRight')).toBeUndefined();
        expect(getTabKeyAction(tabs, 1, 'Delete')).toEqual({ close: 1 });
    });
});

test('closeTab selects the tab beside a selected tab that closes, unless onClose returns false', () => {
    const tabs = ['a', 'b', 'c'].map(id => ({ id, label: id }));
    const close = (selectedId: string, id: string, onClose?: () => unknown) => {
        const selected = holdValue(selectedId);
        closeTab({ tabs, selected, onClose }, id);
        return selected.get();
    };
    const accept = () => {};
    expect([close('b', 'b', accept), close('c', 'c', accept), close('a', 'b', accept)]).toEqual(['c', 'b', 'a']);
    expect([close('b', 'b', () => false), close('b', 'b')]).toEqual(['b', 'b']);
});
