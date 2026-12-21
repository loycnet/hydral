import { useEffect, useRef, type ReactNode } from 'react';

import type { Holder } from '../holders.js';
import type { Message } from '../validation.js';
import type {
    ChoiceEditorProps, ComboBoxProps, ListBoxProps, MultiChoiceEditorProps, MultiListBoxProps, SelectProps,
} from './contracts.js';
import {
    areOptionsEqual, getOptionKey, getOptionLabel, setEditorValue, stringifyValue, useEditorAction, type TextEditing,
} from './editing.js';
import { useHeldState, useHeldStateIfNotGivenBy } from './hooks.js';
import { findMatches } from './search.js';
import { getNodeText } from './text.js';

// Head-neutral behavior of lists and of editors that choose any number of options.

/** Helpers for editors that choose any number of options. */
export interface MultiChoice<T> {
    /** Whether option number `index` is chosen. */
    isChosen(index: number): boolean;
    getLabel(option: T): ReactNode;
    /** Chooses option number `index` if it is not chosen, and otherwise unchooses it. */
    toggle(index: number): void;
    /** Stores the options whose indexes `isChosen` accepts, followed by the values that are not
     *  among the options. */
    choose(isChosen: (index: number) => boolean): void;
}

/** Finds the chosen options, and provides ways to choose others. */
export function getMultiChoice<T>(p: MultiChoiceEditorProps<T>): MultiChoice<T> {
    const value = p.value.get();
    const hasValue = makeOptionLookup(value, p.equals);
    const isChosen = (index: number) => hasValue(p.options[index]);
    return {
        isChosen,
        getLabel: option => getOptionLabel(p, option),
        toggle: index => choose(i => i === index ? !isChosen(i) : isChosen(i)),
        choose,
    };

    function choose(accepts: (index: number) => boolean): void {
        const isListed = makeOptionLookup(p.options, p.equals);
        setEditorValue<readonly T[]>(p, [...p.options.filter((_, i) => accepts(i)),
                                         ...value.filter(v => !isListed(v))]);
    }
}

/** Gets the text of an option, for searching or for widgets that show only text: the text of its
 *  label (see `getNodeText`), or the option as a string if a non-string label has no text. */
export function getOptionText<T>(p: Pick<ChoiceEditorProps<T>, 'optionLabel'>, option: T): string {
    const label = getOptionLabel(p, option);
    return label === '' ? '' : getNodeText(label) || String(option);
}

/** A row of a Select's list: the "(None)" option, an option, or the stored value when it is not
 *  among the options (nor the "(None)" option's value). */
export interface SelectRow<T> {
    kind: 'none' | 'option' | 'unlisted';
    /** What choosing the row stores. */
    value: T;
    /** The index of the option in `options`, or -1 if the row is not an option. */
    index: number;
}

/** Whether a Select shows a search box: if `searchable`, or by default, if it has more than 20
 *  options. */
export function isSearchable<T>(p: SelectProps<T>): boolean {
    return p.searchable ?? p.options.length > 20;
}

/** Lists the rows of a Select: the "(None)" option, if it has one; the options that match
 *  `query`, best first (all of them, if it is blank); and the stored value, unless it is among the
 *  options or is null, undefined or ''. Showing that value keeps it from being hidden or lost. */
export function getSelectRows<T>(p: SelectProps<T>, query: string): SelectRow<T>[] {
    const value = p.value.get();
    const hasNone = p.noneLabel !== undefined || p.noneValue !== undefined;
    const indexes = findMatches(query, p.options.map((_, i) => i), i => getOptionText(p, p.options[i]));
    const isListed = hasNone && areOptionsEqual(p, value, p.noneValue as T)
        || p.options.some(option => areOptionsEqual(p, option, value));
    return [
        // Without `noneValue`, the "(None)" option stores undefined, which `NoneOptionProps`
        // allows only if T includes undefined
        ...hasNone ? [{ kind: 'none' as const, value: p.noneValue as T, index: -1 }] : [],
        ...indexes.map(index => ({ kind: 'option' as const, value: p.options[index], index })),
        ...isListed || value == null || value === '' ? [] : [{ kind: 'unlisted' as const, value, index: -1 }],
    ];
}

/** Gets a key for a row of a Select, unique among its rows. */
export function getSelectRowKey<T>(p: SelectProps<T>, row: SelectRow<T>): string {
    return row.kind === 'option' ? 'option ' + getOptionKey(p, row.index) : row.kind;
}

/** What `useSelectSearch` gives the open list of a Select. */
export interface SelectSearch<T> {
    /** The search text. Setting it moves the cursor to the first matching option. */
    query: Holder<string>;
    /** The rows that match the search (see `getSelectRows`). */
    rows: SelectRow<T>[];
    /** For the `cursor` of the ListBox that shows `rows`. */
    cursor: Holder<number>;
    /** The row of the cursor, or -1. */
    cursorIndex: number;
    /** For the `value` of the ListBox that shows `rows`: the row of the cursor, which the Select
     *  stores when the user picks it. Setting it moves the cursor. */
    highlight: Holder<SelectRow<T> | undefined>;
    /** Chooses a row with `p.choose`. The list must choose rows with this function, which tells
     *  it not to preview the stored value when it closes. */
    choose(row: SelectRow<T>): void;
}

/** Keeps the search text and the keyboard cursor of the open list of a Select, starting with
 *  `initialQuery`. The cursor starts on the chosen row, or, for a nonblank query, on the first
 *  matching option. Highlighting another value previews it (see `EditorProps.preview`),
 *  and if the list then closes (unmounts) without a choice, it previews the stored value. */
export function useSelectSearch<T>(p: SelectProps<T> & { choose(row: SelectRow<T>): void }, initialQuery: string)
    : SelectSearch<T> {
    const typed = useHeldState(initialQuery);
    const action = useEditorAction(p);
    const value = p.value.get();
    const rows = getSelectRows(p, typed.get());
    const cursorState = useHeldState(() => findCursorRow(rows, initialQuery));
    const cursorIndex = Math.min(cursorState.get(), rows.length - 1);
    /** The value of the row last previewed, until the list chooses a row. */
    const previewed = useRef<{ value: T } | undefined>(undefined);
    const props = useRef(p);
    props.current = p;
    useEffect(() => {
        moveCursor(cursorIndex, rows);
        return () => {
            const q = props.current, stored = q.value.get();
            if (previewed.current && !areOptionsEqual(q, previewed.current.value, stored))
                q.preview?.(stored, false, q);
            previewed.current = undefined;
        };
    }, []);
    const cursor: Holder<number> = { get: cursorState.get, set: index => moveCursor(index, rows) };
    return {
        query: {
            get: typed.get,
            set(text: string) {
                typed.set(text);
                const shownRows = getSelectRows(p, text);
                moveCursor(findCursorRow(shownRows, text), shownRows);
            },
        },
        rows,
        cursor,
        cursorIndex,
        highlight: {
            get: () => rows[cursorIndex],
            set: row => cursor.set(row ? rows.indexOf(row) : -1),
        },
        choose(row: SelectRow<T>) {
            previewed.current = undefined;
            p.choose(row);
        },
    };

    /** Moves the cursor to row `index` of `shownRows`, previewing its value if it differs from the
     *  value previewed last (or if none was, from the stored value). */
    function moveCursor(index: number, shownRows: SelectRow<T>[]) {
        cursorState.set(index);
        const row = shownRows[index];
        const last = previewed.current ? previewed.current.value : value;
        if (row && p.preview && !areOptionsEqual(p, row.value, last))
            action.change(() => {
                previewed.current = { value: row.value };
                p.preview?.(row.value, false, p);
            });
    }

    /** Finds the row for the cursor: the first option that matches `text`, or with no text, the
     *  chosen row. */
    function findCursorRow(shownRows: SelectRow<T>[], text: string) {
        return text.trim() ? shownRows.findIndex(row => row.kind === 'option')
            : shownRows.findIndex(row => areOptionsEqual(p, row.value, value));
    }
}

/** Finds the row that a key moves the keyboard cursor to in a list of `count` rows, from row
 *  `cursor` (or from none, if it is -1): ArrowDown and ArrowUp move one row, PageDown and PageUp
 *  `pageSize` rows, and Home and End to the first and last rows. Returns undefined for other keys,
 *  and for keys that would move the cursor past either end, so that a widget around the list can
 *  use them (as a searchable Select moves the focus from the first row to its search box). */
export function getListKeyTarget(key: string, cursor: number, count: number, pageSize: number): number | undefined {
    const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : key === 'PageDown' ? pageSize
        : key === 'PageUp' ? -pageSize : 0;
    let target: number | undefined;
    if (count > 0) {
        if (key === 'Home' || key === 'End')
            target = key === 'Home' ? 0 : count - 1;
        else if (step && cursor < 0)
            target = step > 0 ? 0 : count - 1;
        else if (step)
            target = Math.max(0, Math.min(count - 1, cursor + step));
    }
    return target === cursor ? undefined : target;
}

/** Modifier keys held during a click or a key press. `ctrl` means ⌘ on a Mac. */
export interface KeyModifiers {
    shift?: boolean;
    ctrl?: boolean;
}

/** What `useListEditing` gives a list box. */
export interface ListEditing {
    /** The row of the keyboard cursor, or -1. */
    cursor: number;
    /** An error thrown by the holder's `set` or by `onPick`. */
    error: Message | undefined;
    isSelected(index: number): boolean;
    /** Handles a key, named as in `KeyboardEvent.key`; `pageSize` is the number of rows that
     *  PageDown and PageUp move. Returns true if the key was used, in which case the head should
     *  prevent its default action. */
    onKey(key: string, modifiers: KeyModifiers, pageSize: number): boolean;
    onRowClick(index: number, modifiers: KeyModifiers): void;
    /** Puts the cursor on the first chosen row (or the first row) if it is on no row. Heads call it
     *  when the list gets the focus. */
    onFocus(): void;
}

/** How a click or a key changes the chosen rows of a multiple-choice list: it chooses one row
 *  only, the rows from the anchor to that row, toggles that row, or keeps the choice. */
type Choosing = 'only' | 'extend' | 'toggle' | 'keep';

/** The behavior of a list box. In a single-choice list, moving the cursor chooses its row, or with
 *  `preview`, previews it (see `EditorProps.preview`) until Enter, Space or a click chooses it.
 *  In a multiple-choice list, a click or moving the cursor chooses one row only; Ctrl+click (or a
 *  click, if `toggleOnClick`) and Space toggle a row; Shift+click and Shift with arrow keys choose
 *  the rows from the last row chosen otherwise; Ctrl with arrow keys moves the cursor alone; and
 *  Ctrl+A chooses every row. Clicking a row without Shift or Ctrl, Enter, and Space in a
 *  single-choice list call `onPick`. Read-only lists change nothing but the cursor. */
export function useListEditing<T>(p: ListBoxProps<T> | MultiListBoxProps<T>): ListEditing {
    const action = useEditorAction<T | readonly T[]>(p);
    const cursorHolder = useHeldStateIfNotGivenBy(p.cursor, -1);
    /** The row from which Shift extends the choice. */
    const anchor = useRef(-1);
    const count = p.options.length;
    const cursor = Math.min(cursorHolder.get(), count - 1);
    const multi = p.multiple ? getMultiChoice(p) : undefined;
    const value = p.multiple ? undefined : p.value.get();
    const isSelected = (index: number) => multi ? multi.isChosen(index) : areOptionsEqual(p, p.options[index], value);
    return {
        cursor,
        error: action.error,
        isSelected,
        onKey(key: string, modifiers: KeyModifiers, pageSize: number) {
            const target = getListKeyTarget(key, cursor, count, pageSize);
            const isSelectAll = !!multi && !!modifiers.ctrl && key.toLowerCase() === 'a';
            const isChoosingKey = (key === ' ' || key === 'Enter') && cursor >= 0;
            if (target !== undefined) {
                cursorHolder.set(target);
                if (!multi && p.preview)
                    action.preview(p.options[target]);
                else
                    choose(target, !multi ? 'only' : modifiers.ctrl ? 'keep' : modifiers.shift ? 'extend' : 'only',
                           false);
            } else if (isChoosingKey) {
                const isSpace = key === ' ';
                choose(cursor, !multi ? 'only' : isSpace ? 'toggle' : 'keep', !isSpace || !multi);
            } else if (isSelectAll) {
                action.change(() => multi.choose(() => true));
            }
            return target !== undefined || isChoosingKey || isSelectAll;
        },
        onRowClick(index: number, modifiers: KeyModifiers) {
            cursorHolder.set(index);
            const isToggling = !!modifiers.ctrl !== !!p.toggleOnClick;
            const choosing = modifiers.shift ? 'extend' : isToggling ? 'toggle' : 'only';
            choose(index, choosing, !modifiers.shift && !modifiers.ctrl);
        },
        onFocus() {
            if (cursor < 0 && count)
                cursorHolder.set(Math.max(0, p.options.findIndex((_, i) => isSelected(i))));
        },
    };

    /** Changes the chosen rows as a click on row `index` (or a move to it) does, then calls
     *  `onPick` if `pick`. */
    function choose(index: number, choosing: Choosing, pick: boolean): void {
        if (choosing !== 'keep' || pick) {
            action.change(() => {
                if (multi && choosing === 'extend') {
                    const from = anchor.current >= 0 ? anchor.current : Math.max(cursor, 0);
                    multi.choose(i => i >= Math.min(from, index) && i <= Math.max(from, index));
                } else if (choosing !== 'keep') {
                    anchor.current = index;
                    if (multi && choosing === 'toggle')
                        multi.toggle(index);
                    else if (multi)
                        multi.choose(i => i === index);
                    else if (!p.multiple && (p.preview || !areOptionsEqual(p, p.options[index], value)))
                        setEditorValue(p, p.options[index]);
                }
                if (pick)
                    p.onPick?.(p.options[index], index);
            });
        }
    }
}

/** What `useComboBoxList` gives a ComboBox. */
export interface ComboBoxList<T> {
    /** The options that match the text typed since the list opened, best first, or every option
     *  after `showAll`. */
    suggestions: readonly T[];
    /** For the `cursor` of the ListBox that shows `suggestions`. */
    cursor: Holder<number>;
    /** The suggestion of the cursor, or -1. */
    cursorIndex: number;
    /** For the `value` of the ListBox that shows `suggestions`: the cursor's suggestion, or the
     *  ComboBox's value if there is no cursor. Setting it moves the cursor. */
    highlight: Holder<T>;
    /** Whether the list is shown: the drop-down is open, and some option matches. */
    isOpen: boolean;
    /** Lists the options that match `text`, which the user typed, opening the list if the
     *  ComboBox is editable. */
    onType(text: string): void;
    /** Lists every option, with the cursor on the value. */
    showAll(): void;
    /** Stores an option, as the user picked it, and closes the list. */
    pick(option: T): void;
    /** Handles a key, named as in `KeyboardEvent.key`, pressed in the text box. While the list is
     *  closed, ArrowDown, ArrowUp, PageDown and PageUp (which moves `pageSize` rows) list every
     *  option; while it is open, they move the cursor (up from the first suggestion, back to the
     *  typed text), Enter stores the suggestion of the cursor, and Escape closes the list. Returns
     *  true if the key was used, in which case the text box should not use it too. */
    onKey(key: string, pageSize: number): boolean;
}

/** Keeps the list of suggestions of a ComboBox, which opens in `dropDown`; `editing` and
 *  `isEditable` are the ComboBox's text editing and `FieldState.editable`. */
export function useComboBoxList<T>(p: ComboBoxProps<T>, editing: Pick<TextEditing<T>, 'store'>, isEditable: boolean,
                                   dropDown: { open: Holder<boolean>; show(): void }): ComboBoxList<T> {
    /** The text typed since the list opened, which suggestions must match; undefined lists all. */
    const query = useHeldState<string | undefined>(undefined);
    const cursor = useHeldState(-1);
    const typed = query.get();
    const suggestions = typed === undefined ? p.options
        : findMatches(typed, p.options, option => stringifyValue(p, option));
    const cursorIndex = Math.min(cursor.get(), suggestions.length - 1);
    const isOpen = dropDown.open.get() && suggestions.length > 0;
    const list: ComboBoxList<T> = {
        suggestions,
        cursor,
        cursorIndex,
        highlight: {
            get: () => cursorIndex >= 0 ? suggestions[cursorIndex] : p.value.get(),
            set: option => cursor.set(suggestions.findIndex(s => areOptionsEqual(p, s, option))),
        },
        isOpen,
        onType(text: string) {
            query.set(text);
            cursor.set(-1);
            if (!dropDown.open.get() && isEditable)
                dropDown.show();
        },
        showAll() {
            query.set(undefined);
            cursor.set(p.options.findIndex(option => areOptionsEqual(p, option, p.value.get())));
            dropDown.show();
        },
        pick(option: T) {
            editing.store(option);
            dropDown.open.set(false);
        },
        onKey(key: string, pageSize: number) {
            const isMove = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(key);
            let isUsed = true;
            if (isMove && !isOpen && isEditable) {
                list.showAll();
            } else if (isMove && isOpen) {
                // Moving up from the first suggestion returns to the typed text
                const target = getListKeyTarget(key, cursorIndex, suggestions.length, pageSize);
                cursor.set(target ?? (key === 'ArrowUp' || key === 'PageUp' ? -1 : cursorIndex));
            } else if (key === 'Enter' && isOpen && cursorIndex >= 0) {
                list.pick(suggestions[cursorIndex]);
            } else if (key === 'Escape' && isOpen) {
                dropDown.open.set(false);
            } else {
                isUsed = false;
            }
            return isUsed;
        },
    };
    return list;
}

function makeOptionLookup<T>(items: readonly T[], equals?: (a: T, b: T) => boolean): (item: T) => boolean {
    if (equals)
        return target => items.some(item => equals(item, target));
    const set = new Set(items);
    return target => set.has(target);
}
