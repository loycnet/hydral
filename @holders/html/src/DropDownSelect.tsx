import { t } from '@holders/core';
import {
    areOptionsEqual, c, e, getOptionLabel, getOptionText, getSelectRowKey, getSelectRows, isSearchable, m, reactive,
    useEditorAction, useField, useSelectSearch, type SelectProps, type SelectRow,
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
    const select = useDropDownSelect(p);
    return (
        <m.Field {...getFieldFrameProps('Select', p, select.field)}>
            <button type="button" {...select.pickerProps} className={`${partClass('input')} ${partClass('picker')}`}>
                <span className={partClass('text')}>{select.chosen && getSelectRowLabel(p, select.chosen)}</span>
                <span className={partClass('arrow')} aria-hidden="true">▾</span>
            </button>
            <c.Popup {...select.popupProps}>
                <SelectList {...select.listProps}/>
            </c.Popup>
        </m.Field>
    );
});

/** The behavior of a DropDownSelect, for heads that render it: give the picker (the element that
 *  shows the `chosen` row, and that has the focus) `pickerProps`, and render a `c.Popup` with
 *  `popupProps` holding a `SelectList` with `listProps`. */
export function useDropDownSelect<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const picker = useRef<HTMLElement>(null);
    const dropDown = useDropDown(picker);
    /** A key typed on the picker, which opens the list and starts the search. */
    const [initialQuery, setInitialQuery] = useState('');
    const value = p.value.get();
    const isOpen = dropDown.open.get();
    const listId = field.controlId + '-list';
    return {
        field,
        chosen: getSelectRows(p, '').find(row => areOptionsEqual(p, row.value, value)),
        pickerProps: {
            ...getControlAttributes(p, field), role: 'combobox',
            ref: (element: HTMLElement | null) => { picker.current = element; }, 'aria-haspopup': 'listbox' as const,
            'aria-expanded': isOpen, 'aria-controls': isOpen ? listId : undefined, disabled: !field.editable,
            autoFocus: p.autoFocus, onClick: () => isOpen ? dropDown.open.set(false) : open(''), onKeyDown,
        },
        popupProps: { open: dropDown.open, anchor: dropDown.anchor, className: 'h-DropDown', style: dropDown.style },
        listProps: {
            ...p, searchable: isSearchable(p), listId, initialQuery,
            choose(row: SelectRow<T>) {
                editing.change(() => p.value.set?.(row.value));
                dropDown.open.set(false);
            },
            close: () => dropDown.open.set(false),
        },
    };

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
}

/** Props of `SelectList`. */
export interface SelectListProps<T> extends SelectProps<T> {
    listId: string;
    initialQuery: string;
    choose(row: SelectRow<T>): void;
    close(): void;
}

/** The content of an open DropDownSelect: the search box (an `e.TextBox`), and the list of its rows
 *  (an `e.ListBox`), which other heads built on this one reuse with their own drop-down button. */
export const SelectList = reactive(function SelectList<T>(p: SelectListProps<T>) {
    const { query, rows, cursor, cursorIndex, highlight } = useSelectSearch(p, p.initialQuery);
    const list = useRef<HTMLDivElement>(null), search = useRef<HTMLInputElement>(null);
    return (
        <>
            {p.searchable &&
                <e.TextBox value={query} label={t('Search')} labelPlacement="none" placeholder={t('Search')} autoFocus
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
                && <div className={partClass('empty')}>{t('No matches')}</div>}
        </>
    );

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
    const text = row.kind === 'none' ? p.noneLabel ?? t('(None)') : String(row.value);
    return row.kind === 'option' ? getOptionLabel(p, row.value) : <span className={partClass(row.kind)}>{text}</span>;
}

/** Gets the text of a row of a Select, for a native `<option>`. */
export function getSelectRowText<T>(p: SelectProps<T>, row: SelectRow<T>): string {
    const noneLabel = p.noneLabel ?? t('(None)');
    return row.kind === 'option' ? getOptionText(p, row.value) : row.kind === 'unlisted' ? String(row.value)
        : typeof noneLabel === 'string' ? noneLabel : t('(None)');
}

function moveCaretToEnd(e: FocusEvent<HTMLInputElement>) {
    const end = e.currentTarget.value.length;
    e.currentTarget.setSelectionRange(end, end);
}
