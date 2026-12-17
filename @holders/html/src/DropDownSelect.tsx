import type { Holder } from '@holders/core';
import {
    c, e, getOptionKey, getOptionLabel, getOptionText, getSelectRows, isSearchable, m, reactive, useEditorAction,
    useField, useHeldState, type SelectProps, type SelectRow,
} from '@holders/core/react';
import { useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';

import { useDropDown } from './dropDown.js';
import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { partClass } from './styling.js';

/** A Select whose options appear in a drop-down list, under a button (part `picker`) that shows
 *  the chosen option. The list is an `e.ListBox` in a `c.Popup` with the class `h-DropDown`. If
 *  the Select is `searchable`, a search box (an `e.TextBox`) above the list lists the options that
 *  match what is typed in it, best first: ArrowDown moves the focus from it to the list, ArrowUp on
 *  the list's first row moves it back, and typing in the list types in it. Enter, Space or a click
 *  on a row chooses the row, and Escape closes the list. The list's height is capped to the room
 *  below the field, or above it if there is more room there. */
export const DropDownSelect = reactive(function DropDownSelect<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const button = useRef<HTMLButtonElement>(null);
    const dropDown = useDropDown(button);
    /** A key typed on the button, which opens the list and starts the search. */
    const [initialQuery, setInitialQuery] = useState('');
    const value = p.value.get();
    const chosen = getSelectRows(p, '').find(row => Object.is(row.value, value));
    const isOpen = dropDown.open.get();
    const listId = field.controlId + '-list';
    return (
        <m.Field {...getFieldFrameProps('Select', p, field)}>
            <button type="button" {...getControlAttributes(p, field)} ref={button} role="combobox"
                    className={`${partClass('input')} ${partClass('picker')}`} aria-haspopup="listbox"
                    aria-expanded={isOpen} aria-controls={isOpen ? listId : undefined} disabled={!field.editable}
                    autoFocus={p.autoFocus} onClick={() => isOpen ? dropDown.open.set(false) : open('')}
                    onKeyDown={onKeyDown}>
                <span className={partClass('text')}>{chosen && getSelectRowLabel(p, chosen)}</span>
                <span className={partClass('arrow')} aria-hidden="true">▾</span>
            </button>
            <c.Popup open={dropDown.open} anchor={dropDown.anchor} className="h-DropDown" style={dropDown.style}>
                <SelectList {...p} searchable={isSearchable(p)} listId={listId} initialQuery={initialQuery}
                            choose={row => {
                                editing.change(() => p.value.set?.(row.value));
                                dropDown.open.set(false);
                            }}
                            close={() => dropDown.open.set(false)}/>
            </c.Popup>
        </m.Field>
    );

    function onKeyDown(e: KeyboardEvent) {
        const isTyping = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || isTyping && isSearchable(p)) {
            e.preventDefault();
            open(isTyping ? e.key : '');
        }
    }

    function open(query: string) {
        setInitialQuery(query);
        dropDown.show();
    }
});

interface SelectListProps<T> extends SelectProps<T> {
    listId: string;
    initialQuery: string;
    choose(row: SelectRow<T>): void;
    close(): void;
}

/** The content of an open DropDownSelect: the search box, and the list of its rows. */
const SelectList = reactive(function SelectList<T>(p: SelectListProps<T>) {
    const query = useHeldState(p.initialQuery);
    const value = p.value.get();
    const rows = getSelectRows(p, query.get());
    const cursor = useHeldState(() => getCursorFor(rows));
    const cursorIndex = Math.min(cursor.get(), rows.length - 1);
    const list = useRef<HTMLDivElement>(null), search = useRef<HTMLInputElement>(null);
    // The rows are the ListBox's options; its cursor moves the highlight, which `choose` stores
    const highlight: Holder<SelectRow<T> | undefined> = {
        get: () => rows[cursorIndex],
        set: row => cursor.set(row ? rows.indexOf(row) : -1),
    };
    const searchText: Holder<string> = {
        get: query.get,
        set(text: string) {
            query.set(text);
            cursor.set(getCursorFor(getSelectRows(p, text), text));
        },
    };
    return (
        <>
            {p.searchable &&
                <e.TextBox value={searchText} label="Search" labelPlacement="none" placeholder="Search" autoFocus
                           htmlInput={{
                               ref: search, autoComplete: 'off', onKeyDown: onSearchKey, onFocus: moveCaretToEnd,
                           }}/>}
            <e.ListBox<SelectRow<T> | undefined> id={p.listId} options={rows} value={highlight} cursor={cursor}
                                                label={p.label} labelPlacement="none" autoFocus={!p.searchable}
                                                optionKey={row => row ? getSelectRowKey(p, row) : ''}
                                                optionLabel={row => row && getSelectRowLabel(p, row)}
                                                onPick={row => row && p.choose(row)}
                                                htmlList={{ ref: list, onKeyDown: onListKey }}/>
            {p.searchable && !rows.some(row => row.kind === 'option')
                && <div className={partClass('empty')}>No matches</div>}
        </>
    );

    /** Finds the row for the cursor: the first option that matches `text`, or with no text, the
     *  chosen row. */
    function getCursorFor(shownRows: SelectRow<T>[], text = p.initialQuery) {
        return text.trim() ? shownRows.findIndex(row => row.kind === 'option')
            : shownRows.findIndex(row => Object.is(row.value, value));
    }

    function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
        if (e.key === 'ArrowDown' && rows.length) {
            e.preventDefault();
            if (cursorIndex < 0)
                cursor.set(0);
            list.current?.focus();
        } else if (e.key === 'Enter' && rows[cursorIndex]) {
            e.preventDefault();
            p.choose(rows[cursorIndex]);
        } else if (e.key === 'Escape') {
            e.preventDefault(); // closes the list instead of reverting the text
            p.close();
        } else if (e.key === 'Tab') {
            p.close();
        }
    }

    function onListKey(e: KeyboardEvent<HTMLDivElement>) {
        const isTyping = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;
        if (e.key === 'ArrowUp' && cursorIndex <= 0 && search.current) {
            e.preventDefault();
            search.current.focus();
        } else if (isTyping) {
            search.current?.focus(); // the key then types in the search box
        } else if (e.key === 'Tab') {
            p.close();
        }
    }
});

/** Gets the label of a row of a Select: an option's label, "(None)" (or `noneLabel`), or the stored
 *  value that is not among the options. */
export function getSelectRowLabel<T>(p: SelectProps<T>, row: SelectRow<T>): ReactNode {
    const text = row.kind === 'none' ? p.noneLabel ?? '(None)' : String(row.value);
    return row.kind === 'option' ? getOptionLabel(p, row.value) : <span className={partClass(row.kind)}>{text}</span>;
}

/** Gets the text of a row of a Select, for a native `<option>`. */
export function getSelectRowText<T>(p: SelectProps<T>, row: SelectRow<T>): string {
    const noneLabel = p.noneLabel ?? '(None)';
    return row.kind === 'option' ? getOptionText(p, row.value) : row.kind === 'unlisted' ? String(row.value)
        : typeof noneLabel === 'string' ? noneLabel : '(None)';
}

/** Gets a key for a row of a Select, unique among its rows. */
export function getSelectRowKey<T>(p: SelectProps<T>, row: SelectRow<T>): string {
    return row.kind === 'option' ? 'option ' + getOptionKey(p, row.index) : row.kind;
}

function moveCaretToEnd(e: FocusEvent<HTMLInputElement>) {
    const end = e.currentTarget.value.length;
    e.currentTarget.setSelectionRange(end, end);
}
