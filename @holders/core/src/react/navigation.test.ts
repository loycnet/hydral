import { describe, expect, test } from 'vitest';

import { holdValue } from '../holders.js';
import type { MenuItem } from './contracts.js';
import { getMenuKeyAction, getRovingIndex, getTabKeyAction, runMenuCommand } from './navigation.js';

describe('T31 getRovingIndex', () => {
    test('arrow keys of the orientation move one step, wrapping around', () => {
        expect(getRovingIndex('ArrowDown', 2, 3, true)).toBe(0);
        expect(getRovingIndex('ArrowUp', 0, 3, true)).toBe(2);
        expect(getRovingIndex('ArrowRight', 1, 3, false)).toBe(2);
        expect(getRovingIndex('ArrowRight', 1, 3, true)).toBeUndefined();
        expect(getRovingIndex('x', 1, 3, true)).toBeUndefined();
    });

    test('Home and End go to the first and last, and every key skips items that cannot be focused', () => {
        const canFocus = (i: number) => i !== 0 && i !== 3;
        expect([getRovingIndex('Home', 2, 4, true, canFocus), getRovingIndex('End', 1, 4, true, canFocus)])
            .toEqual([1, 2]);
        expect(getRovingIndex('ArrowDown', 2, 4, true, canFocus)).toBe(1);
        expect(getRovingIndex('ArrowDown', 0, 1, true, () => false)).toBeUndefined();
    });

    test('from no item (-1), the arrow keys go to the first or the last', () => {
        expect([getRovingIndex('ArrowDown', -1, 3, true), getRovingIndex('ArrowUp', -1, 3, true)]).toEqual([0, 2]);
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
        expect(getTabKeyAction(tabs, 0, 'ArrowRight', false)).toEqual({ select: 1 });
        expect(getTabKeyAction(tabs, 0, 'ArrowDown', true)).toEqual({ select: 1 });
        expect(getTabKeyAction(tabs, 1, 'Delete', false)).toEqual({ close: 1 });
        expect(getTabKeyAction(tabs, 0, 'Delete', false)).toBeUndefined();
    });
});
