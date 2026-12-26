import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { holdValue } from '../../holders/holders.js';
import type { MenuItem } from '../contracts/contracts.js';
import { useMenu } from './menus.js';
import type { MenuKeyOptions } from './navigation.js';

describe('T117 useMenu', () => {
    test('focuses the first item, opens submenus by key, hover and tap, and closes them when the focus leaves', () => {
        const { menu, log, press } = renderMenu();
        expect(log).toEqual(['focus 0']);
        act(() => menu.current.onHover(2));
        expect([menu.current.getSubmenuProps(2)?.autoFocus, menu.current.getItemState(2).states])
            .toEqual([false, ['expanded']]);
        act(() => menu.current.onFocus(0));
        expect(menu.current.getSubmenuProps(2)).toBeUndefined();
        press('ArrowRight', 2);
        expect(menu.current.getSubmenuProps(2)).toMatchObject({ isSubmenu: true, autoFocus: true, anchor: { x: 2 } });
        act(() => menu.current.onTap(2));
        expect(menu.current.getSubmenuProps(2)).toBeUndefined();
        act(() => menu.current.onTap(2));
        expect(menu.current.getSubmenuProps(2)?.autoFocus).toBe(true);
    });

    test('running a command closes every menu first; disabled commands and keys with Ctrl do nothing', () => {
        const { menu, log, press } = renderMenu();
        log.length = 0;
        act(() => menu.current.onClick(3));
        press('Enter', 0, true);
        expect(log).toEqual([]);
        press('Enter', 0);
        act(() => menu.current.onClick(0));
        expect(log).toEqual(['prevent', 'closeAll', 'run', 'closeAll', 'run']);
    });

    test('Tab closes every menu but keeps its default action, which moves the focus', () => {
        const { menu, log, press } = renderMenu();
        press('Tab', 0);
        expect(log).toEqual(['focus 0', 'closeAll']);
    });

    test('Regression_2026_12_MenuReplacement: tapping a command that replaced an open submenu runs it', () => {
        const { menu, items, log, press, rerender } = renderMenu();
        press('ArrowRight', 2);
        items[2] = { label: 'Paste', run: () => log.push('run replacement') };
        rerender();
        log.length = 0;
        act(() => menu.current.onTap(2));
        expect(log).toEqual(['closeAll', 'run replacement']);
    });

    test('RTL swaps submenu keys, while Escape closes the current menu', () => {
        const { menu, open, press } = renderMenu({}, true);
        press('ArrowLeft', 2, false, true);
        expect(menu.current.getSubmenuProps(2)?.autoFocus).toBe(true);
        press('ArrowRight', 0, false, true);
        expect(open.get()).toBe(false);
        open.set(true);
        press('Escape', 2);
        expect(open.get()).toBe(false);
    });

    test('a head that moves the focus keeps navigation keys, but uses the shared submenu keys', () => {
        const { menu, log, press } = renderMenu({ headMovesFocus: true });
        log.length = 0;
        press('ArrowDown', 0);
        press('Home', 2);
        press('p', 0);
        expect(log).toEqual([]);
        press('ArrowRight', 2);
        expect(log).toEqual(['prevent']);
        expect(menu.current.getSubmenuProps(2)?.autoFocus).toBe(true);
    });

    test('check holders and submenu state supply the item states and ARIA attributes', () => {
        const { menu, checked } = renderMenu();
        expect(menu.current.getItemAria(0)).toMatchObject({ role: 'menuitemcheckbox', 'aria-checked': false });
        expect(menu.current.getItemAria(3)['aria-disabled']).toBe(true);
        expect(menu.current.getItemAria(2)).toMatchObject({ 'aria-haspopup': 'menu', 'aria-expanded': false });
        act(() => menu.current.onClick(0));
        expect(checked.get()).toBe(true);
        expect(menu.current.getItemState(0)).toEqual({ checked: true, states: ['checked'] });
        expect(menu.current.getItemAria(0)['aria-checked']).toBe(true);
        act(() => menu.current.onHover(2));
        expect(menu.current.getItemAria(2)['aria-expanded']).toBe(true);
    });

    function renderMenu(options: Pick<MenuKeyOptions, 'headMovesFocus'> = {}, isSubmenu = false) {
        const log: string[] = [];
        const open = holdValue(true), checked = holdValue(false);
        const items: MenuItem[] = [{ label: 'Cut', checked, run: () => log.push('run') }, '-',
                                   { label: 'Paste', submenu: [{ label: 'Plain' }] },
                                   { label: 'Undo', disabled: true, run: () => log.push('run disabled') }];
        const { result, rerender } = renderHook(() => {
            const menu = useMenu({ items, open, closeAll: () => log.push('closeAll'),
                                   isSubmenu, autoFocus: true },
                                 { ...options, getSubmenuAnchor: element => element.getBoundingClientRect() });
            items.forEach((_, i) => menu.setElement(i, {
                focus: () => log.push('focus ' + i), getBoundingClientRect: () => ({ x: i, y: 0 }),
            }));
            return menu;
        });
        return { menu: result, items, log, open, checked, press, rerender };

        function press(key: string, i: number, ctrlKey = false, isRtl = false) {
            act(() => result.current.onKey({ key, ctrlKey, preventDefault: () => log.push('prevent') }, i, isRtl));
        }
    }
});
