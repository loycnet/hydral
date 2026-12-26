import {
    c, type ContextMenuProps, type ElementMouseEvent, m, type MenuButtonProps, type MenuCommand, type MenuProps,
    type PopupAnchor, reactive, useHeldState,
} from '@loyc/hydral/react';
import {
    getMenuKeyAction, getStates, type MenuKeyAction, mergeRefs, runMenuCommand, useFocused,
} from '@loyc/hydral/impl';
import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { I18nManager, Pressable, ScrollView, type HostInstance, type KeyDownEvent } from 'react-native';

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

interface MenuListProps extends MenuProps {
    /** Closes the top menu, and so its submenus. */
    closeAll(): void;
    isSubmenu: boolean;
    /** Focuses the first item on opening (which does nothing on a touch screen). */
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
    const events = useWidgetEvents(p);
    const itemElements = useRef<Array<HostInstance | null>>([]);
    const [submenu, setSubmenu] = useState<{ index: number; autoFocus: boolean }>();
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
        <ScrollView {...events} nativeID={p.id} role="menu" style={root.view} keyboardShouldPersistTaps="handled">
            {root.provideToView(p.items.map((item, i) => item === '-'
                ? <PartView key={i} part="separator" role="separator"/>
                : <Fragment key={i}>
                    <MenuRow elementRef={element => { itemElements.current[i] = element; }} item={item}
                             isExpanded={submenu?.index === i} hasChecks={hasChecks} hasIcons={hasIcons}
                             onPress={() => onPress(item, i)}
                             onKeyDown={e => onKeyDown(e, i)}/>
                    {submenu?.index === i && item.submenu &&
                        <MenuPopup items={item.submenu} open={submenuOpen}
                                   anchor={itemElements.current[i] ?? undefined}
                                   beside closeAll={p.closeAll} isSubmenu autoFocus={submenu.autoFocus}/>}
                </Fragment>))}
        </ScrollView>
    );

    /** Runs a command, or opens or closes the submenu of an item that has one. */
    function onPress(item: MenuCommand, index: number) {
        if (item.submenu && submenu?.index === index)
            setSubmenu(undefined);
        else
            perform(item.submenu ? { open: index } : { run: index });
    }

    function onKeyDown(e: KeyDownEvent, index: number) {
        const { key, ctrlKey, altKey, metaKey } = e.nativeEvent;
        const action = ctrlKey || altKey || metaKey ? undefined
            : getMenuKeyAction(p.items, index, key, p.isSubmenu, { isRtl: I18nManager.isRTL });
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

    /** Focuses an item and closes the submenu of any other item. */
    function focusItem(index: number) {
        itemElements.current[index]?.focus();
        if (submenu?.index !== index)
            setSubmenu(undefined);
    }

    function runItem(index: number) {
        const item = p.items[index];
        if (item !== '-' && !item.disabled) {
            p.closeAll();
            runMenuCommand(item);
        }
    }
});

interface MenuRowProps {
    elementRef(element: HostInstance | null): void;
    item: MenuCommand;
    isExpanded: boolean;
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
    const row = usePart('item', getStates({
        disabled: item.disabled, checked, expanded: p.isExpanded, pressed, focus: focused,
    }));
    return (
        <Pressable ref={p.elementRef} {...pressEvents} {...focusEvents} role="menuitem" style={row.view}
                   disabled={item.disabled} aria-disabled={item.disabled}
                   aria-checked={item.checked ? !!checked : undefined}
                   aria-expanded={item.submenu ? p.isExpanded : undefined}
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
