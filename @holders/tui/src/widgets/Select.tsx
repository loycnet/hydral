import { t } from '@holders/core';
import {
    areOptionsEqual, c, e, getFieldFrameProps, getOptionLabel, getSelectRowKey, getSelectRows, isSearchable, m,
    mergeProps, mergeRefs, reactive, useEditorAction, useField, useSelectSearch, type SelectProps, type SelectRow,
    type WidgetKeyEvent,
} from '@holders/core/react';
import { useRef, useState, type ReactNode } from 'react';

import { dispatchEvent, getPath, makeEvent } from '../host/dispatch.js';
import type { HostNode } from '../host/nodes.js';
import { useDropDown } from './dropDown.js';
import { PartBox, PartText } from './styling.js';

/** A choice of options in a drop-down list: a focusable part `input` (on the field's background)
 *  shows the chosen option (part `text`) and ▾ (part `arrow`). Enter, Space, ArrowDown, ArrowUp or
 *  a click opens the list, an `e.ListBox` in a `c.Popup` whose style extends `DropDown`, under the
 *  field (or above it, if there is more room there), no taller than the room there. If the Select
 *  is searchable (see `isSearchable`), a search box (an `e.TextBox`) above the list lists the
 *  options that match what is typed in it, best first, and typing on the field opens the list
 *  with what was typed. ArrowDown moves the focus from the search box to the list, ArrowUp on the
 *  list's first row moves it back, and typing in the list types in the search box. Enter, Space or
 *  a click on a row chooses it, and Escape closes the list. */
export const Select = reactive(function Select<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const input = useRef<HostNode>(null);
    const dropDown = useDropDown(input);
    /** A key typed on the field, which opens the list and starts the search. */
    const [initialQuery, setInitialQuery] = useState('');
    const value = p.value.get();
    const isOpen = dropDown.open.get();
    const chosen = getSelectRows(p, '').find(row => areOptionsEqual(p, row.value, value));
    const app = p.tuiInput;
    return (
        <m.Field {...getFieldFrameProps('Select', p, field)}>
            <PartBox part="input" role="combobox" id={field.controlId} aria-label={field.labelText}
                     aria-haspopup="listbox" aria-expanded={isOpen} aria-disabled={!field.editable}
                     tabIndex={field.editable ? 0 : undefined} autoFocus={p.autoFocus}
                     {...mergeProps(app, {}, { onClick: () => isOpen ? close() : open(''), onKeyDown })}
                     ref={mergeRefs(input, app?.ref)}>
                <PartText part="text">{chosen && getSelectRowLabel(p, chosen)}</PartText>
                <PartText part="arrow" aria-hidden>▾</PartText>
            </PartBox>
            <c.Popup open={dropDown.open} anchor={dropDown.anchor} style={dropDown.style}>
                <SelectList {...p} searchable={isSearchable(p)} listId={field.controlId + '-list'}
                            initialQuery={initialQuery} close={close}
                            choose={row => {
                                editing.change(() => p.value.set?.(row.value));
                                close();
                            }}/>
            </c.Popup>
        </m.Field>
    );

    function onKeyDown(e: WidgetKeyEvent) {
        const isTyping = isTypingKey(e);
        if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key) || isTyping && isSearchable(p)) {
            e.preventDefault();
            open(isTyping ? e.key : '');
        }
    }

    function open(query: string) {
        if (field.editable) {
            setInitialQuery(query);
            dropDown.show();
        }
    }

    function close() {
        dropDown.open.set(false);
    }
});

interface SelectListProps<T> extends SelectProps<T> {
    listId: string;
    initialQuery: string;
    choose(row: SelectRow<T>): void;
    close(): void;
}

/** The content of an open Select: the search box (an `e.TextBox`, if `searchable`), the list of its
 *  rows (an `e.ListBox`), and "No matches" (part `empty`) when the search matches no option. */
const SelectList = reactive(function SelectList<T>(p: SelectListProps<T>) {
    const { query, rows, cursor, cursorIndex, highlight } = useSelectSearch(p, p.initialQuery);
    const list = useRef<HostNode>(null), search = useRef<HostNode>(null);
    return (
        <>
            {p.searchable &&
                <e.TextBox value={query} label={t('Search')} labelPlacement="none" placeholder={t('Search')} autoFocus
                           tuiInput={{ ref: search, onKeyDown: onSearchKey }}/>}
            <e.ListBox<SelectRow<T> | undefined> id={p.listId} options={rows} value={highlight} cursor={cursor}
                                                label={p.label} labelPlacement="none" autoFocus={!p.searchable}
                                                optionKey={row => row ? getSelectRowKey(p, row) : ''}
                                                optionLabel={row => row && getSelectRowLabel(p, row)}
                                                onPick={row => row && p.choose(row)}
                                                tuiList={{ ref: list, onKeyDown: onListKey }}/>
            {p.searchable && !rows.some(row => row.kind === 'option')
                && <PartText part="empty">{t('No matches')}</PartText>}
        </>
    );

    function onSearchKey(e: WidgetKeyEvent) {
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

    function onListKey(e: WidgetKeyEvent) {
        const box = search.current;
        if (e.key === 'ArrowUp' && cursorIndex <= 0 && box) {
            e.preventDefault();
            box.focus();
        } else if (isTypingKey(e) && box) {
            // The key types in the search box
            e.preventDefault();
            box.focus();
            const { key, code, repeat, shiftKey, ctrlKey, altKey, metaKey } = e;
            const fields = { key, code, repeat, shiftKey, ctrlKey, altKey, metaKey };
            dispatchEvent(getPath(box), 'KeyDown', makeEvent(box, fields));
        } else if (e.key === 'Tab') {
            p.close();
        }
    }
});

/** Gets the label of a row of a Select: an option's label, "(None)" (or `noneLabel`), or the
 *  stored value that is not among the options, in a part named after the row's kind (`none`,
 *  `unlisted`). */
function getSelectRowLabel<T>(p: SelectProps<T>, row: SelectRow<T>): ReactNode {
    return row.kind === 'option' ? getOptionLabel(p, row.value)
        : <PartText part={row.kind}>{row.kind === 'none' ? p.noneLabel ?? t('(None)') : String(row.value)}</PartText>;
}

/** Whether a key types a character (other than a space, which chooses). */
function isTypingKey(e: WidgetKeyEvent): boolean {
    return e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;
}
