import type { ListBoxProps } from '@loyc/hydral/react';
import { getListOptionId, type ListClickModifiers, mergeRefs, useField, useListEditing } from '@loyc/hydral/impl';
import { useLayoutEffect, useRef, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react';

import { getGroupAttributes } from './editorAttributes.js';
import { useVirtualRows } from './useVirtualRows.js';

/** The behavior of a ListBox, for heads that render it: give the element that scrolls `listProps`,
 *  render row -1 if `hasNone`, then `rows.slots` (rows, and gaps that stand in for rows that are
 *  not rendered), and give each row's element `getRowProps(index)`, whose `states` are `selected`
 *  and `cursor`. Rows are `rowHeight` pixels tall until measured, unless `p.rowHeight` says
 *  otherwise. */
export function useListBox<T>(p: ListBoxProps<T>, rowHeight: number) {
    const editing = useListEditing(p);
    const field = useField(p, editing.error);
    const list = useRef<HTMLElement>(null);
    rowHeight = p.rowHeight ?? rowHeight;
    const isFocusable = p.focusable !== false;
    const cursor = editing.cursor;
    const rows = useVirtualRows(list, p.list.length, rowHeight, p.virtualize ?? p.list.length > 100,
                                cursor >= 0 ? [cursor] : [], editing.hasNone);
    const app = p.htmlList;
    const cursorId = isFocusable && editing.hasCursor ? getListOptionId(field.controlId, cursor) : undefined;
    useLayoutEffect(() => {
        if (p.autoFocus)
            list.current?.focus();
        // Like a native list, it shows its first chosen row
        showRow(editing.findChosenRow());
    }, []);
    useLayoutEffect(() => showRow(cursor), [cursor]);
    return {
        field,
        hasNone: editing.hasNone,
        getRowLabel: editing.getRowLabel,
        rows,
        listProps: {
            role: 'listbox',
            ...app,
            ...getGroupAttributes(p, field),
            ref: mergeRefs(list, app?.ref),
            tabIndex: isFocusable ? 0 : undefined,
            'aria-multiselectable': editing.isMultiple || undefined,
            'aria-readonly': field.readOnly || undefined,
            'aria-disabled': field.disabled || undefined,
            'aria-activedescendant': cursorId,
            onKeyDown,
            onFocus: (e: FocusEvent<HTMLDivElement>) => {
                app?.onFocus?.(e);
                editing.onFocus();
            },
            onMouseDown: (e: MouseEvent<HTMLDivElement>) => {
                app?.onMouseDown?.(e);
                if (!isFocusable)
                    e.preventDefault(); // keeps the focus where it is
            },
        },
        getRowProps(index: number) {
            const isSelected = editing.isSelected(index);
            return {
                key: editing.getRowKey(index),
                id: getListOptionId(field.controlId, index),
                role: 'option',
                ref: rows.measureRow(index),
                'aria-selected': isSelected,
                states: [...isSelected ? ['selected'] : [], ...index === cursor ? ['cursor'] : []],
                onClick: (e: MouseEvent) => editing.onRowClick(index, getKeyModifiers(e)),
            };
        },
    };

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
}

/** Gets the modifier keys of a mouse or keyboard event, where `ctrl` means ⌘ on a Mac (whose
 *  Ctrl+click means a right click). */
export function getKeyModifiers(e: KeyboardEvent | MouseEvent): ListClickModifiers {
    return { shiftKey: e.shiftKey, ctrlKey: isMac ? e.metaKey : e.ctrlKey };
}

const isMac = typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.userAgent);
