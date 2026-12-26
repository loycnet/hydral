import {
    c, type ContextMenuProps, type ElementPointerEvent, m, type Measurable, type MenuButtonProps, type MenuCommand,
    type MenuProps, type PopupAnchor, reactive, useHeldState,
} from '@loyc/hydral/react';
import {
    type MenuListProps, mergeProps, mergeRefs, pickAccessibilityProps, stopContextMenu, useMenu,
} from '@loyc/hydral/impl';
import { Fragment, useRef } from 'react';

import { Box } from '../../host/components.js';
import type { HostEvent } from '../../host/dispatch.js';
import { CellHeight, type HostNode } from '../../host/nodes.js';
import {
    getStyleExtending, PartBox, PartText, pickEvents, useFocused, usePart, useWidgetStyle,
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
    const menu = useMenu<HostNode>(p, { getSubmenuAnchor });
    return (
        <Box id={p.id} role="menu" style={root.style} onContextMenu={stopContextMenu}>
            {root.provideToBox(p.items.map((item, i) => item === '-'
                ? <PartBox key={i} part="separator" role="separator"/>
                : <Fragment key={i}>
                    <MenuRow item={item} hasChecks={menu.hasChecks} hasIcons={menu.hasIcons}
                             states={menu.getItemState(i).states} nodeRef={node => menu.setElement(i, node)}
                             tabIndex={-1} {...menu.getItemAria(i)}
                             // Escape closes the last overlay, even with focus in a hovered
                             // submenu's parent
                             onKeyDown={e => e.key !== 'Escape' && menu.onKey(e, i)}
                             onFocus={() => menu.onFocus(i)}
                             onPointerEnter={e => e.pointerType === 'mouse' && menu.onHover(i)}
                             onClick={() => menu.onClick(i)}/>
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

/** Gets the anchor of the submenu of an item: the item, one row higher, so that the submenu's first
 *  item (under its top border) is beside the item. */
function getSubmenuAnchor(item: HostNode): Measurable {
    return {
        getBoundingClientRect() {
            const area = item.getBoundingClientRect();
            return { ...area, y: area.y - CellHeight };
        },
    };
}
