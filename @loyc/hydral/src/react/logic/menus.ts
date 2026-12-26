import { useLayoutEffect, useRef, useState } from 'react';

import type { Measurable, PopupAnchor } from '../../all-purpose/geometry.js';
import { getStates } from '../../all-purpose/states.js';
import type { ElementEvent, KeyPress } from '../all-purpose/events.js';
import type { MenuCommand, MenuProps } from '../contracts/contracts.js';
import { getMenuKeyAction, runMenuCommand, type MenuKeyAction, type MenuKeyOptions } from './navigation.js';

/** Props of the items of an open menu (see `useMenu`). */
export interface MenuListProps extends MenuProps {
    /** Closes the top menu, and so its submenus. */
    closeAll(): void;
    isSubmenu: boolean;
    /** Focuses the first item on opening; hover opens submenus with this false, keeping the focus
     *  on the parent's item. */
    autoFocus: boolean;
}

/** What `useMenu` gives the items of an open menu. `i` is an index in the menu's `items`. */
export interface MenuLogic<E> {
    /** Whether any item is a check item, so that every item should leave room for a check. */
    hasChecks: boolean;
    /** Whether any item has an icon, so that every item should leave room for one. */
    hasIcons: boolean;
    /** Whether command number `i` is checked, and its states: `disabled`, `checked` and `expanded`
     *  (its submenu is open). */
    getItemState(i: number): { checked: boolean; states: string[] };
    /** The role and ARIA attributes of command number `i`. */
    getItemAria(i: number): {
        role: 'menuitem' | 'menuitemcheckbox'; 'aria-disabled'?: boolean; 'aria-checked'?: boolean;
        'aria-haspopup'?: 'menu'; 'aria-expanded'?: boolean;
    };
    /** Stores the element of command number `i`, for its ref callback. */
    setElement(i: number, element: E | null): void;
    /** Handles a key on command number `i` (see `getMenuKeyAction`), preventing its default action
     *  when handled, except Tab, which still moves the focus. */
    onKey(e: KeyPress & Pick<ElementEvent, 'preventDefault'>, i: number, isRtl?: boolean): void;
    /** Closes the submenu of any other command, for when command number `i` gets the focus. */
    onFocus(i: number): void;
    /** Focuses command number `i` under the mouse, and opens its submenu without focusing it. */
    onHover(i: number): void;
    /** Runs command number `i`, or opens its submenu as `onHover` does, for a click of a mouse that
     *  hovers the item. */
    onClick(i: number): void;
    /** Runs command number `i`, or opens or closes its submenu, for a tap on a touch screen. */
    onTap(i: number): void;
    /** Gets the props of the submenu of command number `i`, if it is open. */
    getSubmenuProps(i: number): MenuListProps | undefined;
}

/** The behavior of an open menu's items, for heads that render them: focusing the first item on
 *  opening, the keys of `getMenuKeyAction`, focusing items on hover, and opening submenus. A head
 *  whose menus move the focus themselves passes `headMovesFocus` (see `getMenuKeyAction`).
 *  `getSubmenuAnchor` gets what a submenu appears beside from its item's element, if that is not
 *  the element itself. */
export function useMenu<E extends Measurable & { focus(): void }>(
    p: MenuListProps,
    options: Pick<MenuKeyOptions, 'headMovesFocus'> & { getSubmenuAnchor?(element: E): PopupAnchor } = {},
): MenuLogic<E> {
    const elements = useRef<Array<E | null>>([]);
    const [submenu, setSubmenu] = useState<{ index: number; autoFocus: boolean }>();
    const submenuOpen = {
        get: () => submenu !== undefined,
        set(isOpen: boolean) {
            if (!isOpen)
                setSubmenu(undefined);
        },
    };
    useLayoutEffect(() => {
        if (p.autoFocus)
            perform(getMenuKeyAction(p.items, -1, 'Home', p.isSubmenu));
    }, [p.autoFocus]);
    return {
        hasChecks: p.items.some(item => item !== '-' && item.checked),
        hasIcons: p.items.some(item => item !== '-' && item.icon !== undefined),
        getItemState(i) {
            const item = p.items[i] as MenuCommand, checked = !!item.checked?.get();
            return { checked, states: getStates({ disabled: item.disabled, checked, expanded: submenu?.index === i }) };
        },
        getItemAria(i) {
            const item = p.items[i] as MenuCommand;
            return {
                role: item.checked ? 'menuitemcheckbox' : 'menuitem',
                'aria-disabled': item.disabled || undefined,
                'aria-checked': item.checked ? !!item.checked.get() : undefined,
                'aria-haspopup': item.submenu ? 'menu' : undefined,
                'aria-expanded': item.submenu ? submenu?.index === i : undefined,
            };
        },
        setElement(i, element) {
            elements.current[i] = element;
        },
        onKey(e, i, isRtl) {
            const action = e.ctrlKey || e.altKey || e.metaKey ? undefined
                : getMenuKeyAction(p.items, i, e.key, p.isSubmenu, { headMovesFocus: options.headMovesFocus, isRtl });
            if (action) {
                if (action !== 'closeAll')
                    e.preventDefault(); // Tab still moves the focus
                perform(action);
            }
        },
        onFocus(i) {
            if (submenu && submenu.index !== i)
                setSubmenu(undefined);
        },
        onHover: i => focusItem(i, true),
        onClick(i) {
            if ((p.items[i] as MenuCommand).submenu)
                focusItem(i, true);
            else
                runItem(i);
        },
        onTap(i) {
            const item = p.items[i] as MenuCommand;
            if (item.submenu && submenu?.index === i)
                setSubmenu(undefined);
            else
                perform(item.submenu ? { open: i } : { run: i });
        },
        getSubmenuProps(i) {
            const item = p.items[i], element = elements.current[i];
            return submenu?.index === i && item !== '-' && item.submenu
                ? { items: item.submenu, open: submenuOpen, beside: true, closeAll: p.closeAll, isSubmenu: true,
                    anchor: element ? options.getSubmenuAnchor?.(element) ?? element : undefined,
                    autoFocus: submenu.autoFocus }
                : undefined;
        },
    };

    function perform(action: MenuKeyAction | undefined) {
        if (action === 'close')
            p.open.set(false);
        else if (action === 'closeAll')
            p.closeAll();
        else if (action && 'focus' in action)
            focusItem(action.focus);
        else if (action && 'open' in action)
            setSubmenu({ index: action.open, autoFocus: true });
        else if (action)
            runItem(action.run);
    }

    /** Focuses an item and closes the submenu of any other item; if the mouse is on the item, also
     *  opens its submenu, without focusing it. */
    function focusItem(index: number, isHovered = false) {
        const item = p.items[index];
        elements.current[index]?.focus();
        if (submenu?.index !== index) {
            const canOpen = isHovered && item !== '-' && item.submenu && !item.disabled;
            setSubmenu(canOpen ? { index, autoFocus: false } : undefined);
        }
    }

    function runItem(index: number) {
        const item = p.items[index];
        if (item !== '-' && !item.disabled) {
            p.closeAll();
            runMenuCommand(item);
        }
    }
}

/** Stops a context menu asked for inside a menu from reaching a ContextMenu around it, or the
 *  platform. */
export function stopContextMenu(e: Pick<ElementEvent, 'preventDefault' | 'stopPropagation'>): void {
    e.preventDefault();
    e.stopPropagation();
}
