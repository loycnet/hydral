import {
    getFieldFrameProps, getOptionKey, getOptionLabel, m, mergeProps, mergeRefs, reactive, useField, useListEditing,
    useRowPlan, type Editors, type KeyModifiers, type ListBoxProps, type ModifierKeys, type MultiListBoxProps,
    type WidgetKeyEvent, type WidgetMouseEvent, type WidgetPointerEvent, type WidgetWheelEvent,
} from '@holders/core/react';
import { useLayoutEffect, useRef, useState } from 'react';

import { cellHeight, type HostNode } from '../host/nodes.js';
import { getStates, PartBox, PartText } from './styling.js';

/** A list of options to choose one of or, if `multiple`, any number of. Its Field's frame holds the
 *  part `list` (focusable, with the role `listbox`), which shows as many rows as fit (its style's
 *  `maxHeight`) and scrolls the rest: parts `option`, one line each, with the states `selected` and
 *  `cursor` (the row of the keyboard cursor), and parts `gap`, which stand in for the rows of a
 *  virtualized list that are not rendered. The list has the focus, not its rows;
 *  `aria-activedescendant` names the row of the cursor, whose id is `<list's id>-option-<index>`.
 *  The keys are the core's (`useListEditing`); the list scrolls to keep the cursor's row in view,
 *  and the wheel scrolls it. With more than 100 options (or `virtualize`), it renders only the rows
 *  near its visible part (see `useRowPlan`). */
export const ListBox: Editors['ListBox'] = reactive(function ListBox<T>(p: ListBoxProps<T> | MultiListBoxProps<T>) {
    const editing = useListEditing(p);
    const field = useField(p, editing.error);
    const list = useRef<HostNode>(null);
    /** The scroll position and the height of the visible part, in layout pixels. */
    const [view, setView] = useState({ top: 0, height: 0 });
    const isShown = useRef(false);
    const count = p.options.length, cursor = editing.cursor;
    const isVirtual = p.virtualize ?? count > 100;
    const rows = useRowPlan(count, p.rowHeight ?? cellHeight, isVirtual, cursor >= 0 ? [cursor] : []);
    // The list never scrolls past its last row, even when rows go away (as a search narrows them)
    const maxTop = Math.max(0, rows.getRowTop(count) - view.height);
    const top = Math.min(view.top, maxTop);
    const isFocusable = p.focusable !== false;
    const app = p.tuiList;
    useLayoutEffect(() => {
        rows.setVisiblePart(top, view.height ? top + view.height : undefined);
        if (view.height && !isShown.current) {
            isShown.current = true;
            // Like a native list, it shows its first chosen row, or the cursor's
            showRow(cursor >= 0 ? cursor : p.options.findIndex((_, i) => editing.isSelected(i)));
        }
    }, [top, view.height]);
    useLayoutEffect(() => showRow(cursor), [cursor]);
    return (
        <m.Field {...getFieldFrameProps('ListBox', p, field)}>
            <PartBox part="list" role="listbox" id={field.controlId} aria-label={field.labelText}
                     aria-multiselectable={p.multiple || undefined} aria-readonly={field.readOnly || undefined}
                     aria-disabled={field.disabled || undefined}
                     aria-activedescendant={isFocusable && cursor >= 0 ? getRowId(cursor) : undefined}
                     tabIndex={isFocusable && !field.disabled ? 0 : undefined} autoFocus={p.autoFocus && isFocusable}
                     {...mergeProps(app, {}, {
                         onKeyDown(e: WidgetKeyEvent) {
                             const pageSize = Math.max(1, Math.floor(view.height / cellHeight));
                             if (!e.altKey && editing.onKey(e.key, getModifiers(e), pageSize))
                                 e.preventDefault();
                         },
                         onFocus: () => editing.onFocus(),
                         onPointerDown(e: WidgetPointerEvent) {
                             if (!isFocusable)
                                 e.preventDefault(); // keeps the focus where it is
                         },
                         onWheel(e: WidgetWheelEvent) {
                             const next = Math.max(0, Math.min(maxTop, top + e.deltaY));
                             if (next !== top) {
                                 e.stopPropagation();
                                 setView({ ...view, top: next });
                             }
                         },
                     })}
                     ref={mergeRefs(list, app?.ref)} scrollTop={top}
                     onLayout={area => {
                         app?.onLayout?.(area);
                         setView(old => area.height === old.height ? old : { ...old, height: area.height });
                     }}>
                {rows.slots.map(slot => 'row' in slot ? renderRow(slot.row)
                    : <PartBox key={'gap ' + slot.gapBefore} part="gap" style={{ height: slot.height }}/>)}
                {!count && p.placeholder !== undefined && <PartText part="placeholder">{p.placeholder}</PartText>}
            </PartBox>
        </m.Field>
    );

    function renderRow(index: number) {
        const isSelected = editing.isSelected(index);
        return (
            <PartBox key={'option ' + getOptionKey(p, index)} id={getRowId(index)} part="option" role="option"
                     aria-selected={isSelected}
                     states={getStates({ selected: isSelected, cursor: index === cursor })}
                     onClick={(e: WidgetMouseEvent) => editing.onRowClick(index, getModifiers(e))}
                     onLayout={isVirtual ? area => rows.setRowHeight(index, area.height) : undefined}>
                {getOptionLabel(p, p.options[index])}
            </PartBox>
        );
    }

    function getRowId(index: number) {
        return `${field.controlId}-option-${index}`;
    }

    /** Scrolls the list as little as it can to show a row. */
    function showRow(index: number) {
        const y = rows.findScrollToShow(index);
        if (y !== undefined)
            setView(old => ({ ...old, top: y }));
    }
});

/** Gets the modifier keys of a click or a key press, for `useListEditing`. */
function getModifiers(e: ModifierKeys): KeyModifiers {
    return { shift: e.shiftKey, ctrl: e.ctrlKey };
}
