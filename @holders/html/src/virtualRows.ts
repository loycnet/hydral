import { ListRowLayout, planRows, type RowSlot } from '@holders/core/react';
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, type RefObject } from 'react';

// The DOM part of list virtualization: it measures the visible part of a list and the heights of
// the rows it renders, and the core's `planRows` decides which rows to render. Rows that scroll
// out of view become gaps again, whose heights are those measured.

/** Rows within this many pixels of the visible part of a list are rendered too, so that rows
 *  appear at once when the list scrolls a little. */
const overscan = 300;

/** The height assumed for the visible part of a list that is not laid out (as in jsdom). */
const unmeasuredHeight = 600;

/** What `useVirtualRows` gives a list. */
export interface VirtualRows {
    slots: readonly RowSlot[];
    /** A ref callback for the element of row number `index`, which measures its height. */
    measureRow(index: number): (element: HTMLElement | null) => void;
    /** The position of the top of a row, measured or estimated, from the top of the first row. */
    getRowTop(index: number): number;
}

/** Plans which of `count` rows to render in a list whose element `list` is (or is inside) the
 *  element that scrolls: the rows near the part that is visible in the window, and the `pinned`
 *  rows. Rows are `rowHeight` pixels tall until measured. If not `isEnabled`, every row is
 *  rendered. */
export function useVirtualRows(list: RefObject<HTMLElement | null>, count: number, rowHeight: number,
                               isEnabled: boolean, pinned: readonly number[]): VirtualRows {
    const layout = useMemo(() => new ListRowLayout(count, rowHeight), [count, rowHeight]);
    const view = useRef({ top: 0, bottom: unmeasuredHeight });
    const rowElements = useRef(new Map<number, HTMLElement>()).current;
    const resizeObserver = useRef<ResizeObserver | undefined>(undefined);
    const [, forceUpdate] = useReducer((n: number) => n + 1, 0);
    const latestUpdate = useRef(update);
    useLayoutEffect(() => {
        latestUpdate.current = update;
        update();
    });
    useEffect(() => {
        if (isEnabled) {
            const onChange = () => latestUpdate.current();
            // Scrolling the list, or anything around it, moves its visible part
            window.addEventListener('scroll', onChange, true);
            window.addEventListener('resize', onChange);
            const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(onChange);
            resizeObserver.current = observer;
            if (list.current)
                observer?.observe(list.current);
            for (const row of rowElements.values())
                observer?.observe(row);
            return () => {
                window.removeEventListener('scroll', onChange, true);
                window.removeEventListener('resize', onChange);
                observer?.disconnect();
                resizeObserver.current = undefined;
            };
        }
    }, [isEnabled]);
    return {
        slots: isEnabled ? planRows(layout, view.current.top, view.current.bottom, overscan, pinned)
            : Array.from({ length: count }, (_, row) => ({ row })),
        measureRow: index => element => {
            const previous = rowElements.get(index);
            if (previous)
                resizeObserver.current?.unobserve(previous);
            if (element) {
                rowElements.set(index, element);
                resizeObserver.current?.observe(element);
            } else
                rowElements.delete(index);
        },
        getRowTop: index => layout.getRowTop(index),
    };

    /** Measures the rendered rows and the visible part, and renders again if the plan changes. */
    function update(): void {
        const element = list.current;
        if (element && isEnabled) {
            let isChanged = false;
            for (const [index, row] of rowElements) {
                // A row that is not laid out (or is hidden) measures 0
                if (index < layout.count && row.offsetHeight > 0)
                    isChanged = layout.setRowHeight(index, row.offsetHeight) || isChanged;
            }
            const next = measureVisiblePart(element);
            const getRange = (v: { top: number; bottom: number }) =>
                [layout.findRowAt(v.top - overscan), layout.findRowAt(v.bottom + overscan)];
            const [oldFirst, oldLast] = getRange(view.current), [first, last] = getRange(next);
            view.current = next;
            if (isChanged || first !== oldFirst || last !== oldLast)
                forceUpdate();
        }
    }
}

/** Finds the part of an element's content that is visible in its own client area and in the
 *  window, as positions from the top of its content. */
function measureVisiblePart(element: HTMLElement): { top: number; bottom: number } {
    if (!element.clientHeight)
        return { top: element.scrollTop, bottom: element.scrollTop + unmeasuredHeight };
    const rect = element.getBoundingClientRect();
    const clientTop = rect.top + element.clientTop;
    const contentTop = clientTop - element.scrollTop;
    const top = Math.max(clientTop, 0), bottom = Math.min(clientTop + element.clientHeight, window.innerHeight);
    return { top: top - contentTop, bottom: Math.max(top, bottom) - contentTop };
}
