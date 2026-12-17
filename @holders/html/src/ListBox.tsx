import {
    getOptionKey, getOptionLabel, m, reactive, useField, useListEditing, type Editors, type KeyModifiers,
    type ListBoxProps, type MultiListBoxProps,
} from '@holders/core/react';
import { useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react';

import { getGroupAttributes } from './Choices.js';
import { getFieldFrameProps } from './Field.js';
import { mergeRefs } from './refs.js';
import { partClass } from './styling.js';
import { useVirtualRows } from './virtualRows.js';

/** The height assumed for rows that a virtualized list has not measured yet. */
const defaultRowHeight = 24;

/** A list of options to choose one of or, if `multiple`, any number of. Its part `list` (the
 *  element with the role `listbox`, which scrolls) contains parts `option`, with the states
 *  `selected` and `cursor` (the row of the keyboard cursor), and parts `gap`, which stand in for
 *  the rows of a virtualized list that are not rendered. The list has the focus, not its rows;
 *  `aria-activedescendant` names the row of the cursor, whose id is
 *  `getListOptionId(listId, index)`. */
export const ListBox: Editors['ListBox'] = reactive(function ListBox<T>(p: ListBoxProps<T> | MultiListBoxProps<T>) {
    const editing = useListEditing(p);
    const field = useField(p, editing.error);
    const list = useRef<HTMLDivElement>(null);
    const rowHeight = p.rowHeight ?? defaultRowHeight;
    const isFocusable = p.focusable !== false;
    const cursor = editing.cursor;
    const rows = useVirtualRows(list, p.options.length, rowHeight, p.virtualize ?? p.options.length > 100,
                                cursor >= 0 ? [cursor] : []);
    const app = p.htmlList;
    const cursorId = isFocusable && cursor >= 0 ? getListOptionId(field.controlId, cursor) : undefined;
    useLayoutEffect(() => {
        if (p.autoFocus)
            list.current?.focus();
        // Like a native list, it shows its first chosen row
        showRow(p.options.findIndex((_, i) => editing.isSelected(i)));
    }, []);
    useLayoutEffect(() => showRow(cursor), [cursor]);
    return (
        <m.Field {...getFieldFrameProps('ListBox', p, field)}>
            <div role="listbox" {...app} {...getGroupAttributes(p, field)} ref={mergeRefs(list, app?.ref)}
                 className={partClass('list')} tabIndex={isFocusable ? 0 : undefined}
                 aria-multiselectable={p.multiple || undefined} aria-readonly={field.readOnly || undefined}
                 aria-disabled={field.disabled || undefined}
                 aria-activedescendant={cursorId}
                 onKeyDown={onKeyDown}
                 onFocus={e => {
                     app?.onFocus?.(e);
                     editing.onFocus();
                 }}
                 onMouseDown={e => {
                     app?.onMouseDown?.(e);
                     if (!isFocusable)
                         e.preventDefault(); // keeps the focus where it is
                 }}>
                {rows.slots.map(slot => 'row' in slot ? renderRow(slot.row)
                    : <div key={'gap ' + slot.gapBefore} className={partClass('gap')}
                           style={{ height: slot.height }}/>)}
                {!p.options.length && p.placeholder !== undefined
                    && <div className={partClass('placeholder')}>{p.placeholder}</div>}
            </div>
        </m.Field>
    );

    function renderRow(index: number) {
        const isSelected = editing.isSelected(index);
        const states = [...isSelected ? ['selected'] : [], ...index === cursor ? ['cursor'] : []];
        return (
            <div key={'option ' + getOptionKey(p, index)} id={getListOptionId(field.controlId, index)} role="option"
                 ref={rows.measureRow(index)} className={partClass('option')} aria-selected={isSelected}
                 data-state={states.join(' ') || undefined}
                 onClick={e => editing.onRowClick(index, getKeyModifiers(e))}>
                {getOptionLabel(p, p.options[index])}
            </div>
        );
    }

    /** Scrolls the list, but not the page, so that a row is visible. */
    function showRow(index: number) {
        const element = list.current, row = document.getElementById(getListOptionId(field.controlId, index));
        if (element && row) {
            const listTop = element.getBoundingClientRect().top + element.clientTop;
            const listBottom = listTop + element.clientHeight, rowRect = row.getBoundingClientRect();
            if (rowRect.top < listTop)
                element.scrollTop -= listTop - rowRect.top;
            else if (rowRect.bottom > listBottom)
                element.scrollTop += Math.min(rowRect.bottom - listBottom, rowRect.top - listTop);
        } else if (element && index >= 0) {
            element.scrollTop = rows.getRowTop(index); // a virtualized list may not render the row yet
        }
    }

    function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        app?.onKeyDown?.(e);
        if (!e.defaultPrevented && !e.altKey && editing.onKey(e.key, getKeyModifiers(e), getPageSize()))
            e.preventDefault();
    }

    function getPageSize(): number {
        const cursorRow = document.getElementById(getListOptionId(field.controlId, cursor));
        return Math.max(1, Math.floor((list.current?.clientHeight ?? 0) / (cursorRow?.offsetHeight || rowHeight)));
    }
});

/** The id of the element of option number `index` of the ListBox whose list has the id `listId`. */
export function getListOptionId(listId: string, index: number): string {
    return `${listId}-option-${index}`;
}

/** Gets the modifier keys of a mouse or keyboard event, where `ctrl` means ⌘ on a Mac (whose
 *  Ctrl+click means a right click). */
export function getKeyModifiers(e: KeyboardEvent | MouseEvent): KeyModifiers {
    return { shift: e.shiftKey, ctrl: isMac ? e.metaKey : e.ctrlKey };
}

const isMac = typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.userAgent);
