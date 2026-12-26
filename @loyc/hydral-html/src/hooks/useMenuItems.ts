import type { MenuCommand, MenuProps } from '@loyc/hydral/react';
import { getMenuKeyAction, type MenuKeyAction, type MenuKeyOptions, runMenuCommand } from '@loyc/hydral/impl';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';

import { isRtl } from '../basics/measuring.js';

/** Props of the items of an open menu (see `useMenuItems`). */
export interface MenuListProps extends MenuProps {
    /** Closes the top menu, and so its submenus. */
    closeAll(): void;
    isSubmenu: boolean;
    /** Focuses the first item on opening; hover opens submenus with this false to keep parent focus. */
    autoFocus: boolean;
}

/** The behavior of an open menu's items, for heads that render them: focusing the first item on
 *  opening, the keys of `getMenuKeyAction`, focusing items on hover, and opening submenus. Give
 *  each command's element `getItemProps(i)`, and render a submenu after it with
 *  `getSubmenuProps(i)` if that is defined. A head whose menus move the focus themselves passes
 *  `headMovesFocus` (see `getMenuKeyAction`). */
export function useMenuItems(p: MenuListProps, options: Pick<MenuKeyOptions, 'headMovesFocus'> = {}) {
    const itemElements = useRef<Array<HTMLElement | null>>([]);
    const [submenu, setSubmenu] = useState<{ index: number; anchor?: Element; autoFocus: boolean }>();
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
        /** Whether any item is a check item, so that every item should leave room for a check. */
        hasChecks: p.items.some(item => item !== '-' && item.checked),
        hasIcons: p.items.some(item => item !== '-' && item.icon !== undefined),
        /** Whether command number `i` is checked and its states: `disabled`, `checked` and
         *  `expanded` (its submenu is open). */
        getItemState(i: number) {
            const item = p.items[i] as MenuCommand;
            const checked = !!item.checked?.get();
            const states = [...item.disabled ? ['disabled'] : [], ...checked ? ['checked'] : [],
                            ...submenu?.index === i ? ['expanded'] : []];
            return { checked, states };
        },
        /** The attributes and handlers of the element of command number `i`. */
        getItemProps(i: number) {
            const item = p.items[i] as MenuCommand;
            const isExpanded = submenu?.index === i;
            return {
                ref: (element: HTMLElement | null) => { itemElements.current[i] = element; },
                tabIndex: -1,
                role: item.checked ? 'menuitemcheckbox' : 'menuitem',
                'aria-disabled': item.disabled || undefined,
                'aria-checked': item.checked ? !!item.checked.get() : undefined,
                'aria-haspopup': item.submenu ? 'menu' as const : undefined,
                'aria-expanded': item.submenu ? isExpanded : undefined,
                onKeyDown: (e: KeyboardEvent) => onKeyDown(e, i),
                // Closes the submenu of another item, also when the head moved the focus
                onFocus: () => submenu && submenu.index !== i && setSubmenu(undefined),
                onMouseEnter: () => focusItem(i, true),
                onClick: () => item.submenu ? focusItem(i, true) : runItem(i),
            };
        },
        /** The props of the submenu of command number `i`, if it is open. */
        getSubmenuProps(i: number): MenuListProps | undefined {
            const item = p.items[i];
            return submenu?.index === i && item !== '-' && item.submenu
                ? { items: item.submenu, open: submenuOpen, anchor: submenu.anchor, beside: true,
                    closeAll: p.closeAll, isSubmenu: true, autoFocus: submenu.autoFocus }
                : undefined;
        },
    };

    function onKeyDown(e: KeyboardEvent, index: number) {
        // The overlay stack handles Escape even when focus is in the parent of a hovered submenu.
        const hasModifier = e.ctrlKey || e.altKey || e.metaKey;
        const action = hasModifier || e.key === 'Escape' ? undefined
            : getMenuKeyAction(p.items, index, e.key, p.isSubmenu, { ...options, isRtl: isRtl(e.currentTarget) });
        if (action) {
            if (action !== 'closeAll')
                e.preventDefault(); // Tab still moves the focus
            perform(action);
        }
    }

    function perform(action: MenuKeyAction | undefined) {
        if (action === 'close')
            p.open.set(false);
        else if (action === 'closeAll')
            p.closeAll();
        else if (action && 'focus' in action)
            focusItem(action.focus);
        else if (action && 'open' in action)
            setSubmenu({ index: action.open, anchor: itemElements.current[action.open] ?? undefined, autoFocus: true });
        else if (action)
            runItem(action.run);
    }

    /** Focuses an item and closes the submenu of any other item; if the mouse is on the item,
     *  also opens its submenu, without focusing it. */
    function focusItem(index: number, isHovered = false) {
        const item = p.items[index];
        itemElements.current[index]?.focus();
        if (submenu?.index !== index) {
            const canOpen = isHovered && item !== '-' && item.submenu && !item.disabled;
            setSubmenu(canOpen ? { index, anchor: itemElements.current[index] ?? undefined, autoFocus: false }
                       : undefined);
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

/** Stops a context menu inside a menu from reaching a ContextMenu around it, or the browser. */
export function stopContextMenu(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
}
