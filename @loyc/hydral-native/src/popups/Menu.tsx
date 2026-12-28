import {
    c, type ContextMenuProps, type ElementMouseEvent, m, type MenuButtonProps, type MenuCommand, type MenuProps,
    type PopupAnchor, reactive, useHeldState,
} from '@loyc/hydral/react';
import { getStates, type MenuListProps, mergeRefs, useFocused, useMenu } from '@loyc/hydral/impl';
import { Fragment, useRef } from 'react';
import { I18nManager, ScrollView, type HostInstance, type KeyDownEvent } from 'react-native';

import { Pressable } from '../basics/animatable.js';
import { usePressed } from '../hooks/usePressed.js';
import { getStyleExtending, PartText, PartView, usePart, useWidgetStyle } from '../css/styling.js';
import { claimTap, mergeProps, useWidgetEvents } from '../hooks/events.js';

/** A popup menu. Inside its `c.Popup` is a ScrollView (the root, with the type `Menu` and the
 *  role `menu`) whose parts are `separator` and `item` (with the states `disabled`, `checked`,
 *  `expanded`, which means that its submenu is open, `pressed` and `focus`), and inside items,
 *  `check`, `icon`, `text`, `shortcut` and `arrow`. Pressing an item with a submenu opens the
 *  submenu, another `c.Popup`, beside the item. With a hardware keyboard, the keys work as in the
 *  HTML head, and the menu focuses its first item when it opens. */
export const Menu = reactive(function Menu(p: MenuProps) {
    return <MenuPopup {...p} closeAll={() => p.open.set(false)} isSubmenu={false} autoFocus/>;
});

/** A Button that opens a menu under it. Its root counts as a `MenuButton` besides a `Button`, and
 *  has a part `arrow` after its content. */
export const MenuButton = reactive(function MenuButton(p: MenuButtonProps) {
    const open = useHeldState(false);
    const button = useRef<HostInstance>(null);
    const { items, ...buttonProps } = p;
    return (
        <>
            <m.Button {...buttonProps} style={getStyleExtending('MenuButton', p.style)}
                      onClick={() => open.set(!open.get())}
                      nativePressable={{
                          ...p.nativePressable, ref: mergeRefs(button, p.nativePressable?.ref),
                          'aria-expanded': open.get(),
                      }}>
                {p.children}
                <PartText part="arrow" aria-hidden>▾</PartText>
            </m.Button>
            <m.Menu open={open} anchor={button} items={items}/>
        </>
    );
});

/** Shows a menu at the point where the user presses its children long, which is how touch
 *  screens ask for a context menu. Its root (with the type `ContextMenu`) is a Pressable around
 *  the children that screen readers ignore; the widgets inside it still get their own presses. */
export const ContextMenu = reactive(function ContextMenu(p: ContextMenuProps) {
    const at = useHeldState<PopupAnchor>();
    const root = useWidgetStyle('ContextMenu', p);
    // The user's onContextMenu runs first and can keep the menu closed, as in the HTML head
    const events = useWidgetEvents(mergeProps(undefined, p, {
        onContextMenu: (e: ElementMouseEvent) => {
            e.preventDefault(); // no hover instead
            at.set({ x: e.pageX, y: e.pageY });
        },
    }));
    const open = {
        get: () => at.get() !== undefined,
        set(isOpen: boolean) {
            if (!isOpen)
                at.set(undefined);
        },
    };
    return (
        <Pressable {...mergeProps(p.nativePressable, events)} nativeID={p.id} style={root.view} accessible={false}
                   focusable={false}>
            {root.provideToView(p.children)}
            <m.Menu open={open} anchor={at.get()} items={p.items}/>
        </Pressable>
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
    const events = useWidgetEvents(p);
    const menu = useMenu<HostInstance>(p);
    return (
        <ScrollView {...events} nativeID={p.id} role="menu" style={root.view} keyboardShouldPersistTaps="handled">
            {root.provideToView(p.items.map((item, i) => item === '-'
                ? <PartView key={i} part="separator" role="separator"/>
                : <Fragment key={i}>
                    <MenuRow elementRef={element => menu.setElement(i, element)} item={item}
                             states={menu.getItemState(i).states} hasChecks={menu.hasChecks} hasIcons={menu.hasIcons}
                             onPress={() => menu.onTap(i)} onKeyDown={e => onKeyDown(e, i)}/>
                    {menu.getSubmenuProps(i) && <MenuPopup {...menu.getSubmenuProps(i)!}/>}
                </Fragment>))}
        </ScrollView>
    );

    function onKeyDown(e: KeyDownEvent, index: number) {
        const { key, ctrlKey, altKey, metaKey } = e.nativeEvent;
        menu.onKey({ key, ctrlKey, altKey, metaKey, preventDefault: () => e.preventDefault() }, index,
                   I18nManager.isRTL);
    }
});

interface MenuRowProps {
    elementRef(element: HostInstance | null): void;
    item: MenuCommand;
    /** `disabled`, `checked` and `expanded` (its submenu is open). */
    states: string[];
    hasChecks: boolean;
    hasIcons: boolean;
    onPress(): void;
    onKeyDown(e: KeyDownEvent): void;
}

/** An item of a menu. React Native has no role `menuitemcheckbox`, so a check item is a
 *  `menuitem` with `aria-checked`. */
const MenuRow = reactive(function MenuRow({ item, ...p }: MenuRowProps) {
    const [pressed, pressEvents] = usePressed();
    const [focused, focusEvents] = useFocused();
    const checked = item.checked?.get();
    const row = usePart('item', [...p.states, ...getStates({ pressed, focus: focused })]);
    return (
        <Pressable ref={p.elementRef} {...pressEvents} {...focusEvents} role="menuitem" style={row.view}
                   disabled={item.disabled} aria-disabled={item.disabled}
                   aria-checked={item.checked ? !!checked : undefined}
                   aria-expanded={item.submenu ? p.states.includes('expanded') : undefined}
                   onPress={claimTap(p.onPress)} onKeyDown={p.onKeyDown}>
            {row.provideToText(<>
                {p.hasChecks && <PartText part="check" aria-hidden>{checked ? '✓' : ''}</PartText>}
                {p.hasIcons && <PartView part="icon">{item.icon}</PartView>}
                <PartText part="text">{item.label}</PartText>
                {item.shortcut !== undefined && <PartText part="shortcut">{item.shortcut}</PartText>}
                {item.submenu && <PartText part="arrow" aria-hidden>›</PartText>}
            </>)}
        </Pressable>
    );
});
