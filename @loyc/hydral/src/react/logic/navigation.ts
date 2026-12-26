import { getRovingIndex, type FlowAxis } from '../../all-purpose/keys.js';
import type { MenuCommand, MenuItem, TabItem, TabStripProps } from '../contracts/contracts.js';

// Head-neutral keyboard behavior of menus and tabs, following the WAI-ARIA menu and tabs
// patterns, and what choosing a menu item does. Keys are named as in `KeyboardEvent.key`.

/** What a key does in a menu: move the focus to an item, run an item, open an item's submenu,
 *  close this menu (and return to the parent item, in a submenu), or close every menu. */
export type MenuKeyAction = { focus: number } | { run: number } | { open: number } | 'close' | 'closeAll';

/** Options of `getMenuKeyAction`. */
export interface MenuKeyOptions {
    /** Whether text runs right to left, so that ArrowLeft opens a submenu and ArrowRight closes one. */
    isRtl?: boolean;
    /** Leaves Up/Down, Home, End and type-ahead to a head whose menus move the focus themselves,
     *  as MUI's `MenuList` does. Submenu keys still open and close submenus. */
    headMovesFocus?: boolean;
}

/** Finds what a key does in a menu whose item number `index` has the focus (-1 if none does):
 *  arrow keys, Home and End move the focus, skipping separators; a letter moves it to the next
 *  item whose label starts with that letter; Enter and Space run an item or open its submenu,
 *  and so does ArrowRight for a submenu; ArrowLeft (in a submenu) and Escape close the menu;
 *  Tab closes every menu. `isRtl` swaps Left and Right; `headMovesFocus` leaves focus navigation
 *  to the head. Returns undefined if the key does nothing. */
export function getMenuKeyAction(items: readonly MenuItem[], index: number, key: string, isSubmenu: boolean,
                                 options: MenuKeyOptions = {}): MenuKeyAction | undefined {
    const item = items[index];
    const command = item !== '-' && !item?.disabled ? item : undefined;
    const [openKey, closeKey] = options.isRtl ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    if (key === 'Enter' || key === ' ')
        return command && (command.submenu ? { open: index } : { run: index });
    if (key === openKey)
        return command?.submenu && { open: index };
    if (key === 'Escape' || key === closeKey && isSubmenu)
        return 'close';
    if (key === 'Tab')
        return 'closeAll';
    if (options.headMovesFocus)
        return undefined;
    const target = key.length === 1 ? findItemByLetter(items, index, key)
        : getRovingIndex(key, index, items.length, 'vertical', i => items[i] !== '-');
    return target === undefined ? undefined : { focus: target };
}

/** Chooses a menu command: toggles its `checked` holder if it has `set`, then calls `run`.
 *  Does nothing if the command is disabled. */
export function runMenuCommand(command: MenuCommand): void {
    if (!command.disabled) {
        if (command.checked?.set)
            command.checked.set(!command.checked.get());
        command.run?.();
    }
}

/** What a key does on tab number `index` of a TabStrip: select another tab, or close this one. */
export type TabKeyAction = { select: number } | { close: number };

/** Finds what a key does on a tab: the arrow keys of the tabs' `axis`, Home and End select another
 *  tab, and Delete closes a closable tab. Leave out `axis` for a head whose tabs move the focus
 *  themselves, as MUI's `Tabs` do. */
export function getTabKeyAction(tabs: readonly TabItem[], index: number, key: string, axis?: FlowAxis)
    : TabKeyAction | undefined {
    if (key === 'Delete')
        return tabs[index]?.closable ? { close: index } : undefined;
    const target = axis && getRovingIndex(key, index, tabs.length, axis);
    return target === undefined ? undefined : { select: target };
}

/** Closes a tab for the user: calls `onClose` and, unless it returns false, selects the tab after
 *  this one (or else before it) if this one was selected. */
export function closeTab(p: Pick<TabStripProps, 'tabs' | 'selected' | 'onClose'>, id: string): void {
    const index = p.tabs.findIndex(tab => tab.id === id), neighbor = p.tabs[index + 1] ?? p.tabs[index - 1];
    if (p.onClose && p.onClose(id) !== false && p.selected.get() === id && neighbor)
        p.selected.set(neighbor.id);
}

/** Gets the `id` of a tab or of its panel, if the TabStrip and TabPanels share an `idPrefix`. */
export function getTabId(idPrefix: string | undefined, kind: 'tab' | 'panel', index: number): string | undefined {
    return idPrefix && `${idPrefix}-${kind}-${index}`;
}

/** Finds the next item after `index`, wrapping around, whose label is a string that starts with
 *  `letter`, ignoring case. */
function findItemByLetter(items: readonly MenuItem[], index: number, letter: string): number | undefined {
    const lowerLetter = letter.toLowerCase();
    for (let n = 1; n <= items.length; n++) {
        const i = (index + n) % items.length, item = items[i];
        if (item !== '-' && typeof item.label === 'string' && item.label.trim().toLowerCase().startsWith(lowerLetter))
            return i;
    }
    return undefined;
}
