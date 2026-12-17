import { useRef, type ReactNode } from 'react';

import type { Message } from '../validation.js';
import type {
    ChoiceEditorProps, ListBoxProps, MultiChoiceEditorProps, MultiListBoxProps, SelectProps,
} from './contracts.js';
import { getOptionLabel, useEditorAction } from './editing.js';
import { useHeldStateIfNotGivenBy } from './hooks.js';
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
    const chosen = new Set(value);
    const isChosen = (index: number) => chosen.has(p.options[index]);
    return {
        isChosen,
        getLabel: option => getOptionLabel(p, option),
        toggle: index => choose(i => i === index ? !isChosen(i) : isChosen(i)),
        choose,
    };

    function choose(accepts: (index: number) => boolean): void {
        const listed = new Set(p.options);
        p.value.set?.([...p.options.filter((_, i) => accepts(i)), ...value.filter(v => !listed.has(v))]);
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
    const hasNone = p.noneLabel !== undefined || 'noneValue' in p;
    const indexes = findMatches(query, p.options.map((_, i) => i), i => getOptionText(p, p.options[i]));
    const isListed = hasNone && Object.is(value, p.noneValue) || p.options.some(option => Object.is(option, value));
    return [
        // Without `noneValue`, the "(None)" option stores undefined, which `noneLabel` accepts
        ...hasNone ? [{ kind: 'none' as const, value: p.noneValue as T, index: -1 }] : [],
        ...indexes.map(index => ({ kind: 'option' as const, value: p.options[index], index })),
        ...isListed || value == null || value === '' ? [] : [{ kind: 'unlisted' as const, value, index: -1 }],
    ];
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

/** The behavior of a list box. In a single-choice list, moving the cursor chooses its row. In a
 *  multiple-choice list, a click or moving the cursor chooses one row only; Ctrl+click (or a
 *  click, if `toggleOnClick`) and Space toggle a row; Shift+click and Shift with arrow keys choose
 *  the rows from the last row chosen otherwise; Ctrl with arrow keys moves the cursor alone; and
 *  Ctrl+A chooses every row. Clicking a row without Shift or Ctrl, Enter, and Space in a
 *  single-choice list call `onPick`. Read-only lists change nothing but the cursor. */
export function useListEditing<T>(p: ListBoxProps<T> | MultiListBoxProps<T>): ListEditing {
    const action = useEditorAction(p);
    const cursorHolder = useHeldStateIfNotGivenBy(p.cursor, -1);
    /** The row from which Shift extends the choice. */
    const anchor = useRef(-1);
    const count = p.options.length;
    const cursor = Math.min(cursorHolder.get(), count - 1);
    const multi = p.multiple ? getMultiChoice(p) : undefined;
    const value = p.multiple ? undefined : p.value.get();
    const isSelected = (index: number) => multi ? multi.isChosen(index) : Object.is(p.options[index], value);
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
                choose(target, !multi ? 'only' : modifiers.ctrl ? 'keep' : modifiers.shift ? 'extend' : 'only', false);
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
                    else if (!p.multiple && !Object.is(p.options[index], value))
                        p.value.set?.(p.options[index]);
                }
                if (pick)
                    p.onPick?.(p.options[index], index);
            });
        }
    }
}
