import type { MenuCommand, MenuItem, TabInfo } from './contracts.js';

// Head-neutral keyboard behavior of menus and tabs, following the WAI-ARIA menu and tabs
// patterns, and what choosing a menu item does. Keys are named as in `KeyboardEvent.key`.

/** What a key does in a menu: move the focus to an item, run an item, open an item's submenu,
 *  close this menu (and return to the parent item, in a submenu), or close every menu. */
export type MenuKeyAction = { focus: number } | { run: number } | { open: number } | 'close' | 'closeAll';

/** Finds what a key does in a menu whose item number `index` has the focus (-1 if none does):
 *  arrow keys, Home and End move the focus, skipping separators; a letter moves it to the next
 *  item whose label starts with that letter; Enter and Space run an item or open its submenu,
 *  and so does ArrowRight for a submenu; ArrowLeft (in a submenu) and Escape close the menu;
 *  Tab closes every menu. Returns undefined if the key does nothing. */
export function getMenuKeyAction(items: readonly MenuItem[], index: number, key: string, isSubmenu: boolean)
    : MenuKeyAction | undefined {
    const item = items[index];
    const command = item !== '-' && !item?.disabled ? item : undefined;
    if (key === 'Enter' || key === ' ')
        return command && (command.submenu ? { open: index } : { run: index });
    if (key === 'ArrowRight')
        return command?.submenu && { open: index };
    if (key === 'Escape' || key === 'ArrowLeft' && isSubmenu)
        return 'close';
    if (key === 'Tab')
        return 'closeAll';
    const target = key.length === 1 ? findItemByLetter(items, index, key)
        : getRovingIndex(key, index, items.length, true, i => items[i] !== '-');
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

/** Finds what a key does on a tab: arrow keys (Left and Right, or Up and Down if `vertical`),
 *  Home and End select another tab, and Delete closes a closable tab. */
export function getTabKeyAction(tabs: readonly TabInfo[], index: number, key: string, vertical: boolean)
    : TabKeyAction | undefined {
    if (key === 'Delete')
        return tabs[index]?.closable ? { close: index } : undefined;
    const target = getRovingIndex(key, index, tabs.length, vertical);
    return target === undefined ? undefined : { select: target };
}

/** Gets the `id` of a tab or of its panel, if the TabStrip and TabPanels share an `idPrefix`. */
export function getTabId(idPrefix: string | undefined, kind: 'tab' | 'panel', index: number): string | undefined {
    return idPrefix && `${idPrefix}-${kind}-${index}`;
}

/** Finds the index that a navigation key moves to among `count` items, of which number `index`
 *  has the focus (-1 if none does): the next or previous item for the arrow keys of the list's
 *  orientation, wrapping around, the first for Home and the last for End, skipping items for
 *  which `canFocus` is false. Returns undefined for other keys, or if no item can be focused. */
export function getRovingIndex(key: string, index: number, count: number, vertical: boolean,
                               canFocus: (i: number) => boolean = () => true): number | undefined {
    const step = key === (vertical ? 'ArrowDown' : 'ArrowRight') ? 1
        : key === (vertical ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0;
    let start: number | undefined, delta = step;
    if (step)
        start = index < 0 ? (step > 0 ? 0 : count - 1) : index + step;
    else if (key === 'Home')
        [start, delta] = [0, 1];
    else if (key === 'End')
        [start, delta] = [count - 1, -1];
    if (start !== undefined) {
        for (let n = 0; n < count; n++) {
            const i = ((start + n * delta) % count + count) % count;
            if (canFocus(i))
                return i;
        }
    }
    return undefined;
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
