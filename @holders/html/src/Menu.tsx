import {
    c, getMenuKeyAction, m, reactive, runMenuCommand, useHeldState, type FullContextMenuProps, type FullMenuButtonProps,
    type FullMenuProps, type MenuCommand, type MenuKeyAction, type PopupAnchor,
} from '@holders/core/react';
import { Fragment, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';

import { mergeRefs } from './refs.js';
import { joinClasses, partClass, useWidgetStyle } from './styling.js';

/** A popup menu. Inside its `c.Popup` is an element with the class `h-Menu` and the role
 *  `menu`, whose parts are `separator` and `item` (with the states `disabled`, `checked` and
 *  `expanded`, which means that its submenu is open), and inside items, `check`, `icon`,
 *  `text`, `shortcut` and `arrow`. The menu focuses its first item when it opens, and hovering
 *  an item focuses it. A submenu is another `c.Popup` inside the menu's element. */
export const Menu = reactive(function Menu(p: FullMenuProps) {
    return <MenuPopup {...p} closeAll={() => p.open.set(false)} isSubmenu={false} autoFocus/>;
});

/** A button that opens a menu under it, with the class `h-MenuButton` besides `h-Button`, and a
 *  part `arrow` after its content. ArrowDown and ArrowUp open the menu, too. */
export const MenuButton = reactive(function MenuButton(p: FullMenuButtonProps) {
    const open = useHeldState(false);
    const button = useRef<HTMLButtonElement>(null);
    const { items, ...buttonProps } = p;
    return (
        <>
            <m.Button {...buttonProps} className={joinClasses('h-MenuButton', p.className)}
                      onClick={() => open.set(!open.get())}
                      htmlButton={{
                          ...p.htmlButton, ref: mergeRefs(button, p.htmlButton?.ref),
                          'aria-haspopup': 'menu', 'aria-expanded': open.get(),
                          onKeyDown: e => {
                              p.htmlButton?.onKeyDown?.(e);
                              if (!e.defaultPrevented && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                                  e.preventDefault();
                                  open.set(true);
                              }
                          },
                      }}>
                {p.children}
                <span className={partClass('arrow')} aria-hidden="true">▾</span>
            </m.Button>
            <m.Menu open={open} anchor={button} items={items}/>
        </>
    );
});

/** Shows a menu when the user asks for the context menu of its children, with a right click or
 *  from the keyboard. Its element (with the class `h-ContextMenu`) has `display: contents`, so
 *  it does not affect the layout. */
export const ContextMenu = reactive(function ContextMenu(p: FullContextMenuProps) {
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
        <div {...p.htmlDiv} {...root} id={p.id}
             onContextMenu={e => {
                 p.htmlDiv?.onContextMenu?.(e);
                 if (!e.defaultPrevented) {
                     e.preventDefault();
                     // A context menu asked for from the keyboard has no position
                     const target = e.target instanceof Element ? e.target : undefined;
                     at.set(e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : target);
                 }
             }}>
            {p.children}
            <m.Menu open={open} anchor={at.get()} items={p.items}/>
        </div>
    );
});

interface MenuListProps extends FullMenuProps {
    /** Closes the top menu, and so its submenus. */
    closeAll(): void;
    isSubmenu: boolean;
    /** Focuses the first item on opening; hover opens submenus with this false to keep parent focus. */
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
    const itemElements = useRef<Array<HTMLDivElement | null>>([]);
    const [submenu, setSubmenu] = useState<{ index: number; anchor?: Element; autoFocus: boolean }>();
    const submenuOpen = {
        get: () => submenu !== undefined,
        set(isOpen: boolean) {
            if (!isOpen)
                setSubmenu(undefined);
        },
    };
    const hasChecks = p.items.some(item => item !== '-' && item.checked);
    const hasIcons = p.items.some(item => item !== '-' && item.icon !== undefined);
    useLayoutEffect(() => {
        if (p.autoFocus)
            perform(getMenuKeyAction(p.items, -1, 'Home', p.isSubmenu));
    }, [p.autoFocus]);
    return (
        <div {...root} id={p.id} role="menu" onContextMenu={stopContextMenu}>
            {p.items.map((item, i) => item === '-'
                ? <div key={i} role="separator" className={partClass('separator')}/>
                : <Fragment key={i}>
                    {renderItem(item, i)}
                    {submenu?.index === i && item.submenu &&
                        <MenuPopup items={item.submenu} open={submenuOpen} anchor={submenu.anchor} beside
                                   closeAll={p.closeAll} isSubmenu autoFocus={submenu.autoFocus}/>}
                </Fragment>)}
        </div>
    );

    function renderItem(item: MenuCommand, i: number) {
        const checked = item.checked?.get();
        const isExpanded = submenu?.index === i;
        const states = [...item.disabled ? ['disabled'] : [], ...checked ? ['checked'] : [],
                        ...isExpanded ? ['expanded'] : []];
        return (
            <div ref={element => { itemElements.current[i] = element; }} tabIndex={-1}
                 role={item.checked ? 'menuitemcheckbox' : 'menuitem'} className={partClass('item')}
                 data-state={states.join(' ') || undefined} aria-disabled={item.disabled || undefined}
                 aria-checked={item.checked ? !!checked : undefined} aria-haspopup={item.submenu ? 'menu' : undefined}
                 aria-expanded={item.submenu ? isExpanded : undefined}
                 onKeyDown={e => onKeyDown(e, i)} onMouseEnter={() => focusItem(i, true)}
                 onClick={() => item.submenu ? focusItem(i, true) : runItem(i)}>
                {hasChecks && <span className={partClass('check')} aria-hidden="true">{checked ? '✓' : ''}</span>}
                {hasIcons && <span className={partClass('icon')}>{item.icon}</span>}
                <span className={partClass('text')}>{item.label}</span>
                {item.shortcut !== undefined && <span className={partClass('shortcut')}>{item.shortcut}</span>}
                {item.submenu && <span className={partClass('arrow')} aria-hidden="true">›</span>}
            </div>
        );
    }

    function onKeyDown(e: KeyboardEvent, index: number) {
        // The overlay stack handles Escape even when focus is in the parent of a hovered submenu.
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
});

/** Stops a context menu inside a menu from reaching a ContextMenu around it, or the browser. */
function stopContextMenu(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
}
