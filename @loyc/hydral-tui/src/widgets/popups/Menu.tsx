import {
    c, type ContextMenuProps, type ElementEvent, type ElementKeyEvent, type ElementPointerEvent, m, type Measurable,
    type MenuButtonProps, type MenuCommand, type MenuProps, type PopupAnchor, reactive, useHeldState,
} from '@loyc/hydral/react';
import {
    getMenuKeyAction, type MenuKeyAction, mergeProps, mergeRefs, pickAccessibilityProps, runMenuCommand,
} from '@loyc/hydral/impl';
import { Fragment, useLayoutEffect, useRef, useState } from 'react';

import { Box } from '../../host/components.js';
import type { HostEvent } from '../../host/dispatch.js';
import { CellHeight, type HostNode } from '../../host/nodes.js';
import {
    getStates, getStyleExtending, PartBox, PartText, pickEvents, useFocused, usePart, useWidgetStyle,
} from '../css/styling.js';

/** A popup menu: inside its `c.Popup` is a Box with the type `Menu` and the role `menu`, whose
 *  parts are `separator` (a line joined to the popup's border: `├───┤`) and `item` (with the states
 *  `disabled`, `checked`, `expanded`, which means that its submenu is open, and `focus`), and
 *  inside items, `check` (✓), `icon`, `text`, `shortcut` and `arrow` (▸). The menu focuses its
 *  first item when it opens; hovering an item focuses it, which highlights it, and opens its
 *  submenu, another `c.Popup` beside the item, one row higher, so that its first item is beside the
 *  item and its border joins the menu's. The keys are the core's (`getMenuKeyAction`). */
export const Menu = reactive(function Menu(p: MenuProps) {
    return <MenuPopup {...p} closeAll={() => p.open.set(false)} isSubmenu={false} autoFocus/>;
});

/** A Button that opens a menu under it. Its root counts as a `MenuButton` besides a `Button`, and
 *  has a part `arrow` (▾) after its content. ArrowDown and ArrowUp open the menu, too. */
export const MenuButton = reactive(function MenuButton(p: MenuButtonProps) {
    const open = useHeldState(false);
    const button = useRef<HostNode>(null);
    const { items, ...buttonProps } = p;
    return (
        <>
            <m.Button {...buttonProps} style={getStyleExtending('MenuButton', p.style)}
                      onClick={() => open.set(!open.get())}
                      tuiBox={{
                          ...p.tuiBox, ref: mergeRefs(button, p.tuiBox?.ref), 'aria-haspopup': 'menu',
                          'aria-expanded': open.get(),
                          onKeyDown: e => {
                              p.tuiBox?.onKeyDown?.(e);
                              if (!e.defaultPrevented && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                                  e.preventDefault();
                                  open.set(true);
                              }
                          },
                      }}>
                {p.children}
                <PartText part="arrow" aria-hidden>▾</PartText>
            </m.Button>
            <m.Menu open={open} anchor={button} items={items}/>
        </>
    );
});

/** Shows a menu when the user asks for the context menu of its children: at the pointer for a right
 *  click or a long press, and under the focused node for keyboard shortcuts outside pointer mode.
 *  Its root (with the type `ContextMenu`) is a Box around the children, which takes part in layout. */
export const ContextMenu = reactive(function ContextMenu(p: ContextMenuProps) {
    const at = useHeldState<PopupAnchor>();
    const root = useWidgetStyle('ContextMenu', p);
    const open = {
        get: () => at.get() !== undefined,
        set(isOpen: boolean) {
            if (!isOpen)
                at.set(undefined);
        },
    };
    return (
        <Box {...pickAccessibilityProps(p)} id={p.id} style={root.style}
             {...mergeProps(p.tuiBox, { ...pickEvents(p) }, {
                 onContextMenu: (e: ElementPointerEvent & HostEvent) => {
                     e.preventDefault(); // no hover instead
                     // Keyboard shortcuts have no pressed pointer button; pointer mode does
                     at.set(e.pointerType === '' && !e.buttons ? e.target : { x: e.clientX, y: e.clientY });
                 },
             })}>
            {root.provideToBox(p.children)}
            <m.Menu open={open} anchor={at.get()} items={p.items}/>
        </Box>
    );
});

/** Props of the items of an open menu (see `useMenuItems`). */
interface MenuListProps extends MenuProps {
    /** Closes the top menu, and so its submenus. */
    closeAll(): void;
    isSubmenu: boolean;
    /** Focuses the first item on opening; hover opens submenus with this false, keeping the focus
     *  on the parent's item. */
    autoFocus: boolean;
}

function MenuPopup(p: MenuListProps) {
    return (
        <c.Popup open={p.open} anchor={p.anchor} beside={p.beside}>
            <MenuList {...p}/>
        </c.Popup>
    );
}

/** The items of an open menu, and the submenu of one of them. */
const MenuList = reactive(function MenuList(p: MenuListProps) {
    const root = useWidgetStyle('Menu', p);
    const menu = useMenuItems(p);
    return (
        <Box id={p.id} role="menu" style={root.style} onContextMenu={stopContextMenu}>
            {root.provideToBox(p.items.map((item, i) => item === '-'
                ? <PartBox key={i} part="separator" role="separator"/>
                : <Fragment key={i}>
                    <MenuRow item={item} hasChecks={menu.hasChecks} hasIcons={menu.hasIcons}
                             states={menu.getItemStates(i)} {...menu.getItemProps(i)}/>
                    {menu.getSubmenuProps(i) && <MenuPopup {...menu.getSubmenuProps(i)!}/>}
                </Fragment>))}
        </Box>
    );
});

/** An item of a menu: a focusable row of its check, icon, text, shortcut and submenu arrow. */
function MenuRow({ item, hasChecks, hasIcons, states, nodeRef, ...p }: Parameters<typeof Box>[0] & {
    item: MenuCommand; hasChecks: boolean; hasIcons: boolean; states: string[]; nodeRef(node: HostNode | null): void;
}) {
    const [focused, focusEvents] = useFocused();
    const row = usePart('item', focused ? [...states, 'focus'] : states);
    return (
        <Box {...mergeProps(p, focusEvents)} ref={nodeRef} style={row.style}>
            {row.provideToBox(<>
                {hasChecks && <PartText part="check" aria-hidden>{item.checked?.get() ? '✓' : ' '}</PartText>}
                {hasIcons && <PartBox part="icon">{item.icon}</PartBox>}
                <PartText part="text">{item.label}</PartText>
                {item.shortcut !== undefined && <PartText part="shortcut">{item.shortcut}</PartText>}
                {item.submenu && <PartText part="arrow" aria-hidden>▸</PartText>}
            </>)}
        </Box>
    );
}

/** The behavior of an open menu's items, as the HTML head's `useMenuItems`: focusing the first
 *  item on opening, the keys of `getMenuKeyAction` (except Escape, which closes the overlay opened
 *  last), focusing items on hover, and opening submenus. Give each command's row
 *  `getItemProps(i)`, and render a submenu after it with `getSubmenuProps(i)` if that is
 *  defined. */
function useMenuItems(p: MenuListProps) {
    const itemNodes = useRef<Array<HostNode | null>>([]);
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
        /** Whether any item is a check item, so that every item should leave room for a check. */
        hasChecks: p.items.some(item => item !== '-' && item.checked),
        hasIcons: p.items.some(item => item !== '-' && item.icon !== undefined),
        /** The states of command number `i`: `disabled`, `checked` and `expanded` (its submenu is
         *  open). */
        getItemStates(i: number) {
            const item = p.items[i] as MenuCommand;
            return getStates({ disabled: item.disabled, checked: item.checked?.get(), expanded: submenu?.index === i });
        },
        /** The props and handlers of the row of command number `i`. */
        getItemProps(i: number) {
            const item = p.items[i] as MenuCommand;
            return {
                nodeRef: (node: HostNode | null) => {
                    itemNodes.current[i] = node;
                },
                tabIndex: -1,
                role: item.checked ? 'menuitemcheckbox' : 'menuitem',
                'aria-disabled': item.disabled || undefined,
                'aria-checked': item.checked ? !!item.checked.get() : undefined,
                'aria-haspopup': item.submenu ? 'menu' as const : undefined,
                'aria-expanded': item.submenu ? submenu?.index === i : undefined,
                onKeyDown: (e: ElementKeyEvent) => onKeyDown(e, i),
                // Closes the submenu of another item
                onFocus: () => submenu && submenu.index !== i && setSubmenu(undefined),
                onPointerEnter: (e: ElementPointerEvent) => e.pointerType === 'mouse' && focusItem(i, true),
                onClick: () => item.submenu ? focusItem(i, true) : runItem(i),
            };
        },
        /** The props of the submenu of command number `i`, if it is open. */
        getSubmenuProps(i: number): MenuListProps | undefined {
            const item = p.items[i];
            return submenu?.index === i && item !== '-' && item.submenu
                ? { items: item.submenu, open: submenuOpen, anchor: getSubmenuAnchor(itemNodes.current[i]),
                    beside: true, closeAll: p.closeAll, isSubmenu: true, autoFocus: submenu.autoFocus }
                : undefined;
        },
    };

    function onKeyDown(e: ElementKeyEvent, index: number) {
        // The session closes the overlay opened last with Escape, even when the focus is on the
        // item of a submenu opened by hovering
        const hasModifier = e.ctrlKey || e.altKey || e.metaKey;
        const action = hasModifier || e.key === 'Escape' ? undefined
            : getMenuKeyAction(p.items, index, e.key, p.isSubmenu);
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
            setSubmenu({ index: action.open, autoFocus: true });
        else if (action)
            runItem(action.run);
    }

    /** Focuses an item and closes the submenu of any other item; if the mouse is on the item, also
     *  opens its submenu, without focusing it. */
    function focusItem(index: number, isHovered = false) {
        const item = p.items[index];
        itemNodes.current[index]?.focus();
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

/** Gets the anchor of the submenu of an item: the item, one row higher, so that the submenu's first
 *  item (under its top border) is beside the item. */
function getSubmenuAnchor(item: HostNode | null): Measurable | undefined {
    return item ? {
        getBoundingClientRect() {
            const area = item.getBoundingClientRect();
            return { ...area, y: area.y - CellHeight };
        },
    } : undefined;
}

/** Stops a context menu asked for inside a menu from reaching a ContextMenu around it. */
function stopContextMenu(e: ElementEvent) {
    e.preventDefault();
    e.stopPropagation();
}
