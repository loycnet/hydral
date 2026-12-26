import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { Holder } from '../../holders/holders.js';
import type { Optionalize } from '../../all-purpose/types.js';
import { t } from '../../language/translation.js';
import type { Message } from '../../all-purpose/validation.js';
import type {
    ChoiceEditorProps, ComboBoxProps, EditorProps, ListBoxProps, MultiChoiceEditorProps, SelectProps,
} from '../contracts/contracts.js';
import {
    areOptionsEqual, getNoneLabel, getOptionKey, getOptionLabel, hasNoneOption, setEditorValue, stringifyValue,
    useEditorAction, type ChoiceRow, type TextEditLogic,
} from './editing.js';
import type { ElementEvent, KeyPress, ModifierKeys } from '../all-purpose/events.js';
import { getPopupListTarget, useFieldPopup, usePopupContent, type FieldPopupLogic } from './fieldPopups.js';
import { useHeldState, useHeldStateIfMissing } from '../all-purpose/hooks.js';
import { findMatches } from '../all-purpose/search.js';
import { getNodeText } from '../all-purpose/text.js';

// Head-neutral behavior of lists and of editors that choose any number of options.

/** Helpers for editors that choose any number of options. */
export interface MultiChoiceLogic<T> {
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
export function getMultiChoice<T>(p: MultiChoiceEditorProps<T>): MultiChoiceLogic<T> {
    const value = p.value.get();
    const hasValue = makeOptionLookup(value, p.equals);
    const isChosen = (index: number) => hasValue(p.list[index]);
    return {
        isChosen,
        getLabel: option => getOptionLabel(p, option),
        toggle: index => choose(i => i === index ? !isChosen(i) : isChosen(i)),
        choose,
    };

    function choose(accepts: (index: number) => boolean): void {
        const isListed = makeOptionLookup(p.list, p.equals);
        setEditorValue(p, [...p.list.filter((_, i) => accepts(i)),
                           ...value.filter(v => !isListed(v))]);
    }
}

/** Gets the options to show, each of which toggles itself. */
export function getMultiChoiceRows<T>(p: MultiChoiceEditorProps<T>, choice: MultiChoiceLogic<T>): ChoiceRow[] {
    return p.list.map((option, i) =>
        ({ key: getOptionKey(p, i), label: choice.getLabel(option), choose: () => choice.toggle(i) }));
}

/** Gets the text of an option, for searching or for widgets that show only text: the text of its
 *  label (see `getNodeText`), or the option as a string if a non-string label has no text. */
export function getOptionText<T>(p: Pick<ChoiceEditorProps<T>, 'getLabel'>, option: T): string {
    const label = getOptionLabel(p, option);
    return label === '' ? '' : getNodeText(label) || String(option);
}

/** A row of a Select's list: the "(None)" option, an option, or the stored value when it is not
 *  among the options (nor the "(None)" option's value). */
export interface SelectRow<T> {
    kind: 'none' | 'option' | 'unlisted';
    /** What choosing the row stores. */
    value: T;
    /** The index of the option in `list`, or -1 if the row is not an option. */
    index: number;
}

/** Whether a Select shows a search box: if `searchable`, or by default, if it has more than 20
 *  options. */
export function isSearchable<T>(p: SelectProps<T>): boolean {
    return p.searchable ?? p.list.length > 20;
}

/** Lists the rows of a Select: the "(None)" option, if it has one; the options that match
 *  `query`, best first (all of them, if it is blank); and the stored value, unless it is among the
 *  options or is null, undefined or ''. Showing that value keeps it from being hidden or lost. */
export function getSelectRows<T>(p: SelectProps<T>, query: string): SelectRow<T>[] {
    const value = p.value.get();
    const hasNone = hasNoneOption(p);
    const indexes = findMatches(query, p.list.map((_, i) => i), i => getOptionText(p, p.list[i]));
    const isListed = hasNone && areOptionsEqual(p, value, p.noneValue as T)
        || p.list.some(option => areOptionsEqual(p, option, value));
    return [
        // Without `noneValue`, the "(None)" option stores undefined, which `NoneOptionProps`
        // allows only if T includes undefined
        ...hasNone ? [{ kind: 'none' as const, value: p.noneValue as T, index: -1 }] : [],
        ...indexes.map(index => ({ kind: 'option' as const, value: p.list[index], index })),
        ...isListed || value == null || value === '' ? [] : [{ kind: 'unlisted' as const, value, index: -1 }],
    ];
}

/** Gets a key for a row of a Select, unique among its rows. */
export function getSelectRowKey<T>(p: SelectProps<T>, row: SelectRow<T>): string {
    return row.kind === 'option' ? 'option ' + getOptionKey(p, row.index) : row.kind;
}

/** What `useSelectSearch` gives the open list of a Select. */
export interface SelectSearchLogic<T> {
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
    /** Handles a key that the Select passes to its open list (see `usePopupContent`): ArrowDown,
     *  ArrowUp, PageDown and PageUp move the cursor, and Enter chooses its row. In a searchable
     *  Select, typed characters and Backspace edit the search text; otherwise Space chooses. */
    onKey(key: string): boolean;
    /** For the `onKeyDown` of the search box, which a click can focus: Escape (instead of reverting
     *  the text) and Tab close the list with `close()`, and `onKey` gets other keys, apart from
     *  typed characters and Backspace, which edit the box's text. */
    onSearchBoxKey(e: KeyPress & Pick<ElementEvent, 'preventDefault'>, close: () => void): void;
}

/** Keeps the search text and the keyboard cursor of the open list of a Select, starting with
 *  `initialQuery`. The cursor starts on the chosen row, or, for a nonblank query, on the first
 *  matching option. Highlighting another value previews it (see `EditorProps.preview`),
 *  and if the list then closes (unmounts) without a choice, it previews the stored value. */
export function useSelectSearch<T>(p: SelectProps<T> & { choose(row: SelectRow<T>): void }, initialQuery: string)
    : SelectSearchLogic<T> {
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
    const search: SelectSearchLogic<T> = {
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
        choose,
        onKey(key: string) {
            const target = getPopupListTarget(key, cursorIndex, rows.length);
            const query = typed.get(), isSearch = isSearchable(p);
            let isUsed = true;
            if (target !== undefined)
                moveCursor(target, rows);
            else if ((key === 'Enter' || key === ' ' && !isSearch) && rows[cursorIndex])
                choose(rows[cursorIndex]);
            else if (isSearch && (key.length === 1 || key === 'Backspace' && query))
                search.query.set(key === 'Backspace' ? query.slice(0, -1) : query + key);
            else
                isUsed = false;
            return isUsed;
        },
        onSearchBoxKey(e, close) {
            const isPlain = !e.ctrlKey && !e.altKey && !e.metaKey;
            const isClosing = e.key === 'Escape' && isPlain
                || e.key === 'ArrowUp' && e.altKey && !e.ctrlKey && !e.metaKey;
            if (isClosing || e.key === 'Tab') {
                if (isClosing)
                    e.preventDefault();
                close();
            } else if (isPlain && e.key.length > 1 && e.key !== 'Backspace' && search.onKey(e.key)) {
                e.preventDefault();
            }
        },
    };
    return search;

    function choose(row: SelectRow<T>) {
        previewed.current = undefined;
        p.choose(row);
    }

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

/** Finds the row that a key moves the keyboard cursor to in a list whose rows are numbered from
 *  `first` (-1 if a "(None)" row precedes row 0) to `count - 1`, from row `cursor` (or from none,
 *  if it is less than `first`): ArrowDown and ArrowUp move one row, PageDown and PageUp
 *  `pageSize` rows, and Home and End to the first and last rows. Returns undefined for other keys,
 *  and for keys that would move the cursor past either end, so that a widget around the list can
 *  use them. */
export function getListKeyTarget(key: string, cursor: number, count: number, pageSize: number, first = 0)
    : number | undefined {
    const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : key === 'PageDown' ? pageSize
        : key === 'PageUp' ? -pageSize : 0;
    let target: number | undefined;
    if (count > first) {
        if (key === 'Home' || key === 'End')
            target = key === 'Home' ? first : count - 1;
        else if (step && cursor < first)
            target = step > 0 ? first : count - 1;
        else if (step)
            target = Math.max(first, Math.min(count - 1, cursor + step));
    }
    return target === cursor ? undefined : target;
}

/** Gets the id of option number `index` in a ListBox or PresetColors with `id` `listId`, for a
 *  widget that names the option in its `aria-activedescendant`. */
export function getListOptionId(listId: string, index: number): string {
    return `${listId}-option-${index}`;
}

/** What `useSelectPopup` gives a Select whose list drops down. */
export interface SelectPopupLogic {
    /** The list's popup (see `useFieldPopup`); its content calls `usePopupContent` with the
     *  `onKey` of `useSelectSearch`. */
    popup: FieldPopupLogic;
    /** The search text that the list starts with: the key typed on the field that opened it. */
    initialQuery: string;
    /** Opens the list (if the Select is editable), or closes it, as a click on the field does. */
    toggle(): void;
    /** For the field's `onKeyDown`: `popup.onKeyDown`, and while the list is closed, Enter, Space
     *  and ArrowUp open it too, and in a searchable Select, typing opens it with what was typed. */
    onKeyDown: FieldPopupLogic['onKeyDown'];
}

/** Keeps the drop-down list of a Select, which opens with `dropDown.show()` and shows while
 *  `dropDown.open` holds true. The field keeps the focus (see `useFieldPopup`). */
export function useSelectPopup<T>(p: SelectProps<T>, dropDown: { open: Holder<boolean>; show(): void },
                                  isEditable: boolean): SelectPopupLogic {
    const [initialQuery, setInitialQuery] = useState('');
    const popup = useFieldPopup({ open: dropDown.open, show: () => open('') }, isEditable, 'listbox');
    return {
        popup,
        initialQuery,
        toggle: () => dropDown.open.get() ? dropDown.open.set(false) : open(''),
        onKeyDown(e) {
            popup.onKeyDown(e);
            const isTyping = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;
            const isOpening = ['Enter', ' ', 'ArrowUp'].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey;
            if (!e.defaultPrevented && !dropDown.open.get() && (isOpening || isTyping && isSearchable(p))) {
                e.preventDefault();
                open(isTyping ? e.key : '');
            }
        },
    };

    function open(query: string) {
        if (isEditable) {
            setInitialQuery(query);
            dropDown.show();
        }
    }
}

/** Modifier keys held during a list click or key press. `ctrlKey` means ⌘ on a Mac. */
export type ListClickModifiers = Optionalize<Pick<ModifierKeys, 'shiftKey' | 'ctrlKey'>, 'shiftKey' | 'ctrlKey'>;

/** What `useListEditing` gives a list box. */
export interface ListEditLogic {
    /** The row of the keyboard cursor: the index of an option or -1 for the "(None)" row. See
     *  `hasCursor`. */
    cursor: number;
    /** Whether the keyboard cursor is on a row. */
    hasCursor: boolean;
    /** Whether the list has a "(None)" row, which heads render before the options, as row -1. */
    hasNone: boolean;
    /** Whether the user can choose several options. */
    isMultiple: boolean;
    /** An error thrown by the holder's `set` or by `onPick`. */
    error: Message | undefined;
    isSelected(index: number): boolean;
    /** Finds the first chosen row, which a list shows at first. Returns -1 if there is none. */
    findChosenRow(): number;
    getRowLabel(index: number): ReactNode;
    /** Gets a key for a row, unique among the rows. */
    getRowKey(index: number): string;
    /** Handles a key, named as in `KeyboardEvent.key`; `pageSize` is the number of rows that
     *  PageDown and PageUp move. Returns true if the key was used, in which case the head should
     *  prevent its default action. */
    onKey(key: string, modifiers: ListClickModifiers, pageSize: number): boolean;
    onRowClick(index: number, modifiers: ListClickModifiers): void;
    /** Puts the cursor on the first chosen row (or the first row) if it is on no row. Heads call it
     *  when the list gets the focus. */
    onFocus(): void;
}

/** How a click or a key changes the chosen rows of a multiple-choice list: it chooses one row
 *  only, the rows from the anchor to that row, toggles that row, or keeps the choice. */
type Choosing = 'only' | 'extend' | 'toggle' | 'keep';

/** The behavior of a list box. Its rows are numbered as the options are; a "(None)" row (see
 *  `NoneOptionProps`) is number -1. In a single-choice list, moving the cursor chooses its row, or with
 *  `preview`, previews it (see `EditorProps.preview`) until Enter, Space or a click chooses it.
 *  In a multiple-choice list, a click or moving the cursor chooses one row only; Ctrl+click (or a
 *  click, if `selMode` is `'invertCtrl'`) and Space toggle a row; Shift+click and Shift with arrow keys choose
 *  the rows from the last row chosen otherwise; Ctrl with arrow keys moves the cursor alone; and
 *  Ctrl+A chooses every row. Clicking a row without Shift or Ctrl, Enter, and Space in a
 *  single-choice list call `onPick`. Read-only lists change nothing but the cursor. */
export function useListEditing<T>(p: ListBoxProps<T>): ListEditLogic {
    const editor = { ...p, value: p.selection ?? p.value ?? noChoice } as EditorProps<T | readonly T[]>;
    const action = useEditorAction(editor);
    const cursorHolder = useHeldStateIfMissing(p.cursor, -2);
    /** The row from which Shift extends the choice. */
    const anchor = useRef(-1);
    const count = p.list.length, hasNone = hasNoneOption(p), first = hasNone ? -1 : 0;
    const cursor = Math.min(cursorHolder.get(), count - 1), hasCursor = cursor >= first;
    // `NoneOptionProps` requires a `noneValue` if T excludes undefined
    const getOption = (index: number) => index < 0 ? p.noneValue as T : p.list[index];
    const selection = p.selection && getMultiChoice({ ...p, value: p.selection });
    const selMode = p.selMode ?? (p.selection ? 'multi' : p.value ? 'single' : 'none');
    const isNoSelect = selMode === 'none';
    /** Undefined in a single-choice or pick-only list. */
    const multi = selMode === 'multi' || selMode === 'invertCtrl' ? selection : undefined;
    const value = p.value?.get();
    const isSelected = (index: number) => selection ? selection.isChosen(index)
        : !!p.value && areOptionsEqual<T | undefined>(p, getOption(index), value);
    /** Gets what a single-choice list stores to choose a row. */
    const getStoredValue = (index: number) => selection ? [getOption(index)] : getOption(index);
    return {
        cursor,
        hasCursor,
        hasNone,
        isMultiple: !!multi,
        error: action.error,
        isSelected,
        findChosenRow,
        getRowLabel: index => index < 0 ? getNoneLabel(p) : getOptionLabel(p, p.list[index]),
        getRowKey: index => index < 0 ? 'none' : 'option ' + getOptionKey(p, index),
        onKey(key: string, modifiers: ListClickModifiers, pageSize: number) {
            const target = getListKeyTarget(key, cursor, count, pageSize, first);
            const isSelectAll = !!multi && !!modifiers.ctrlKey && key.toLowerCase() === 'a';
            const isChoosingKey = (key === ' ' || key === 'Enter') && hasCursor;
            if (target !== undefined) {
                cursorHolder.set(target);
                if (!isNoSelect) {
                    if (!multi && p.preview)
                        action.preview(getStoredValue(target));
                    else
                        choose(target, !multi ? 'only' : modifiers.ctrlKey ? 'keep' : modifiers.shiftKey ? 'extend'
                            : 'only', false);
                }
            } else if (isChoosingKey) {
                const isSpace = key === ' ';
                choose(cursor, isNoSelect ? 'keep' : !multi ? 'only' : isSpace ? 'toggle' : 'keep',
                       isNoSelect || !isSpace || !multi);
            } else if (isSelectAll) {
                action.change(() => multi.choose(() => true));
            }
            return target !== undefined || isChoosingKey || isSelectAll;
        },
        onRowClick(index: number, modifiers: ListClickModifiers) {
            cursorHolder.set(index);
            const isToggling = !!modifiers.ctrlKey !== (selMode === 'invertCtrl');
            const choosing = isNoSelect ? 'keep' : modifiers.shiftKey ? 'extend' : isToggling ? 'toggle' : 'only';
            choose(index, choosing, !modifiers.shiftKey && !modifiers.ctrlKey);
        },
        onFocus() {
            if (!hasCursor && count > first)
                cursorHolder.set(Math.max(first, findChosenRow()));
        },
    };

    function findChosenRow(): number {
        return hasNone && isSelected(-1) ? -1 : p.list.findIndex((_, i) => isSelected(i));
    }

    /** Changes the chosen rows as a click on row `index` (or a move to it) does, then calls
     *  `onPick` if `pick`. */
    function choose(index: number, choosing: Choosing, pick: boolean): void {
        if (choosing !== 'keep' || pick) {
            action.change(() => {
                if (!isNoSelect) {
                    if (multi && choosing === 'extend') {
                        const from = anchor.current >= 0 ? anchor.current : Math.max(cursor, 0);
                        multi.choose(i => i >= Math.min(from, index) && i <= Math.max(from, index));
                    } else if (choosing !== 'keep') {
                        anchor.current = index;
                        if (multi && choosing === 'toggle')
                            multi.toggle(index);
                        else if (multi)
                            multi.choose(i => i === index);
                        // A `selection` may hold other values too, which this replaces
                        else if (p.preview || selection || !isSelected(index))
                            setEditorValue(editor, getStoredValue(index));
                    }
                }
                if (pick)
                    p.onPick?.(getOption(index), index);
            });
        }
    }
}

/** The holder of a list that only shows its options. It has `set` so that the list is not
 *  read-only, and so calls `onPick`. */
const noChoice = { get: () => undefined, set() {} };

/** What `useComboBoxList` gives a ComboBox. */
export interface ComboBoxListLogic<T> {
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
    /** The list's popup (see `useFieldPopup`): while the list is closed, ArrowDown lists every
     *  option; while it is open, ArrowDown, ArrowUp, PageDown and PageUp move the cursor (up from
     *  the first suggestion, back to the typed text), Enter stores the suggestion of the cursor,
     *  and Escape closes the list. Give the text box `popup.onKeyDown` before its own key
     *  handling, so that Escape closes the list before it reverts the text. */
    popup: FieldPopupLogic;
    /** Lists the options that match `text`, which the user typed, opening the list if the
     *  ComboBox is editable. */
    onType(text: string): void;
    /** Lists every option, with the cursor on the value. */
    showAll(): void;
    /** Stores an option, as the user picked it, and closes the list. */
    pick(option: T): void;
}

/** Keeps the list of suggestions of a ComboBox, which opens in `dropDown`; `editing` and
 *  `isEditable` are the ComboBox's text editing and `FieldLogic.editable`. */
export function useComboBoxList<T>(p: ComboBoxProps<T>, editing: Pick<TextEditLogic<T>, 'store'>, isEditable: boolean,
                                   dropDown: { open: Holder<boolean>; show(): void }): ComboBoxListLogic<T> {
    /** The text typed since the list opened, which suggestions must match; undefined lists all. */
    const query = useHeldState<string | undefined>(undefined);
    const cursor = useHeldState(-1);
    const typed = query.get();
    const suggestions = typed === undefined ? p.list
        : findMatches(typed, p.list, option => stringifyValue(p, option));
    const cursorIndex = Math.min(cursor.get(), suggestions.length - 1);
    const isOpen = dropDown.open.get() && suggestions.length > 0;
    const popup = useFieldPopup({ open: { get: () => isOpen, set: dropDown.open.set }, show: () => list.showAll() },
                                isEditable, 'listbox');
    usePopupContent(popup, key => {
        const target = getPopupListTarget(key, cursorIndex, suggestions.length);
        if (target !== undefined)
            // Moving up from the first suggestion returns to the typed text
            cursor.set(target === cursorIndex && (key === 'ArrowUp' || key === 'PageUp') ? -1 : target);
        else if (key === 'Enter' && cursorIndex >= 0)
            list.pick(suggestions[cursorIndex]);
        return target !== undefined || key === 'Enter' && cursorIndex >= 0;
    });
    const list: ComboBoxListLogic<T> = {
        suggestions,
        cursor,
        cursorIndex,
        highlight: {
            get: () => cursorIndex >= 0 ? suggestions[cursorIndex] : p.value.get(),
            set: option => cursor.set(suggestions.findIndex(s => areOptionsEqual(p, s, option))),
        },
        isOpen,
        popup,
        onType(text: string) {
            query.set(text);
            cursor.set(-1);
            if (!dropDown.open.get() && isEditable)
                dropDown.show();
        },
        showAll() {
            query.set(undefined);
            cursor.set(p.list.findIndex(option => areOptionsEqual(p, option, p.value.get())));
            dropDown.show();
        },
        pick(option: T) {
            editing.store(option);
            dropDown.open.set(false);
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
