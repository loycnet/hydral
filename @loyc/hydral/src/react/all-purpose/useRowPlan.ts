import { useMemo, useReducer, useRef } from 'react';

import { ListRowLayout, planRows, type RowSlot } from '../../geometry/rows.js';

/** Rows within this many pixels of the visible part of a list are rendered too, so that rows
 *  appear at once when the list scrolls a little. */
const overscan = 300;

/** The height assumed for the visible part of a list that is not laid out (as in jsdom). */
const unmeasuredHeight = 600;

/** What `useRowPlan` gives a list. */
export interface RowPlan {
    /** The rows to render, with gaps for the others; every row, if virtualization is off. */
    slots: readonly RowSlot[];
    /** Records the measured height of row number `index` (-1 for the row before the list), ignoring
     *  0 (a row that is not laid out or is hidden). A virtualized list renders again if a height
     *  changes. */
    setRowHeight(index: number, height: number): void;
    /** Records the visible part of the list, from `top` to `bottom` pixels below the top of
     *  its content; omit `bottom` if the list is not laid out. A virtualized list renders again if
     *  other rows come near the visible part. */
    setVisiblePart(top: number, bottom?: number): void;
    /** The position of the top of a row, measured or estimated, from the top of the content. */
    getRowTop(index: number): number;
    /** Finds where to scroll the list (the position of the top of its visible part) to show row
     *  number `index`, scrolling as little as possible. Returns undefined if the row is visible
     *  already, or does not exist. */
    findScrollToShow(index: number): number | undefined;
}

/** Keeps the layout of a list of `count` rows, `rowHeight` pixels tall until measured, and plans
 *  which of them to render: if `isEnabled`, the rows near the visible part and the `pinned` rows,
 *  and otherwise every row. The head reports the visible part and the heights of the rows it
 *  renders; rows that scroll away become gaps again, with their measured heights. If `hasNone`,
 *  the head draws a row before the list, number -1, which `slots` leaves out. */
export function useRowPlan(count: number, rowHeight: number, isEnabled: boolean, pinned: readonly number[],
                           hasNone = false): RowPlan {
    const layout = useMemo(() => new ListRowLayout(count, rowHeight), [count, rowHeight]);
    /** The visible part, in pixels from the top of the content (which row -1 is at). */
    const view = useRef({ top: 0, bottom: unmeasuredHeight });
    const noneRow = useMemo(() => ({ height: rowHeight }), [rowHeight]);
    /** Gets the position of the top of row 0. */
    const getListTop = () => hasNone ? noneRow.height : 0;
    const [, forceUpdate] = useReducer((n: number) => n + 1, 0);
    return {
        slots: isEnabled ? planRows(layout, view.current.top - getListTop(), view.current.bottom - getListTop(),
                                    overscan, pinned)
            : Array.from({ length: count }, (_, row) => ({ row })),
        setRowHeight(index: number, height: number) {
            if (index < layout.count && height > 0 && setHeight(index, height) && isEnabled)
                forceUpdate();
        },
        setVisiblePart(top: number, bottom = top + unmeasuredHeight) {
            const [oldFirst, oldLast] = findNearRows(view.current), [first, last] = findNearRows({ top, bottom });
            view.current = { top, bottom };
            if (isEnabled && (first !== oldFirst || last !== oldLast))
                forceUpdate();
        },
        getRowTop,
        findScrollToShow(index: number) {
            const { top, bottom } = view.current;
            if (index >= (hasNone ? -1 : 0) && index < layout.count) {
                const rowTop = getRowTop(index), rowBottom = getRowTop(index + 1);
                if (rowTop < top)
                    return rowTop;
                else if (rowBottom > bottom)
                    return Math.min(rowBottom - (bottom - top), rowTop);
            }
        },
    };

    function findNearRows(part: { top: number; bottom: number }): [number, number] {
        const listTop = getListTop();
        return [layout.findRowAt(part.top - listTop - overscan), layout.findRowAt(part.bottom - listTop + overscan)];
    }

    function getRowTop(index: number): number {
        return index < 0 ? 0 : getListTop() + layout.getRowTop(index);
    }

    /** Returns whether the height changed. */
    function setHeight(index: number, height: number): boolean {
        const isNew = index < 0 ? height !== noneRow.height : layout.setRowHeight(index, height);
        if (index < 0)
            noneRow.height = height;
        return isNew;
    }
}
