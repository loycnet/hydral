import {
    c, type ContextMenuProps, m, type MenuButtonProps, type MenuCommand, type MenuProps, type PopupAnchor, reactive,
    useHeldState,
} from '@loyc/hydral/react';
import { mergeRefs } from '@loyc/hydral/impl';
import { Fragment, useRef, type MouseEvent } from 'react';

import { menuCss } from '../css/defaultCss.js';
import { installCss, joinClasses, mergeProps, partClass, useWidgetStyle } from '../css/styling.js';
import { type MenuListProps, stopContextMenu, useMenuItems } from '../hooks/useMenuItems.js';

/** A popup menu. Inside its `c.Popup` is an element with the class `h-Menu` and the role
 *  `menu`, whose parts are `separator` and `item` (with the states `disabled`, `checked` and
 *  `expanded`, which means that its submenu is open), and inside items, `check`, `icon`,
 *  `text`, `shortcut` and `arrow`. The menu focuses its first item when it opens, and hovering
 *  an item focuses it. A submenu is another `c.Popup` inside the menu's element. */
export const Menu = reactive(function Menu(p: MenuProps) {
    return <MenuPopup {...p} closeAll={() => p.open.set(false)} isSubmenu={false} autoFocus/>;
});

/** A button that opens a menu under it, with the class `h-MenuButton` besides `h-Button`, and a
 *  part `arrow` after its content. ArrowDown and ArrowUp open the menu, too. */
export const MenuButton = reactive(function MenuButton(p: MenuButtonProps) {
    installCss(menuCss);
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
export const ContextMenu = reactive(function ContextMenu(p: ContextMenuProps) {
    const at = useHeldState<PopupAnchor>();
    installCss(menuCss);
    const root = useWidgetStyle('ContextMenu', p);
    const open = {
        get: () => at.get() !== undefined,
        set(isOpen: boolean) {
            if (!isOpen)
                at.set(undefined);
        },
    };
    return (
        <div {...mergeProps(p.htmlDiv, root, {
                 onContextMenu: (e: MouseEvent) => {
                     e.preventDefault();
                     // A context menu asked for from the keyboard has no position
                     const target = e.target instanceof Element ? e.target : undefined;
                     at.set(e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : target);
                 },
             })} id={p.id}>
            {p.children}
            <m.Menu open={open} anchor={at.get()} items={p.items}/>
        </div>
    );
});

function MenuPopup(p: MenuListProps) {
    return (
        <c.Popup open={p.open} anchor={p.anchor} beside={p.beside}>
            <MenuList {...p}/>
        </c.Popup>
    );
}

/** The items of an open menu, and the submenu of one of them. */
const MenuList = reactive(function MenuList(p: MenuListProps) {
    installCss(menuCss);
    const root = useWidgetStyle('Menu', p);
    const menu = useMenuItems(p);
    return (
        <div {...mergeProps(undefined, root, { onContextMenu: stopContextMenu })} id={p.id} role="menu">
            {p.items.map((item, i) => item === '-'
                ? <div key={i} role="separator" className={partClass('separator')}/>
                : <Fragment key={i}>
                    {renderItem(item, i)}
                    {menu.getSubmenuProps(i) && <MenuPopup {...menu.getSubmenuProps(i)!}/>}
                </Fragment>)}
        </div>
    );

    function renderItem(item: MenuCommand, i: number) {
        const { checked, states } = menu.getItemState(i);
        return (
            <div {...menu.getItemProps(i)} className={partClass('item')} data-state={states.join(' ') || undefined}>
                {menu.hasChecks && <span className={partClass('check')} aria-hidden="true">{checked ? '✓' : ''}</span>}
                {menu.hasIcons && <span className={partClass('icon')}>{item.icon}</span>}
                <span className={partClass('text')}>{item.label}</span>
                {item.shortcut !== undefined && <span className={partClass('shortcut')}>{item.shortcut}</span>}
                {item.submenu && <span className={partClass('arrow')} aria-hidden="true">›</span>}
            </div>
        );
    }
});
