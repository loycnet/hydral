import { useRowPlan, type RowPlan } from '@holders/core/react';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// The DOM part of list virtualization: it measures the visible part of a list and the heights of
// the rows it renders, and the core's `useRowPlan` decides which rows to render.

/** What `useVirtualRows` gives a list. */
export interface VirtualRows extends Pick<RowPlan, 'slots' | 'getRowTop'> {
    /** A ref callback for the element of row number `index`, which measures its height. */
    measureRow(index: number): (element: HTMLElement | null) => void;
}

/** Plans which of `count` rows to render in a list whose element `list` is (or is inside) the
 *  element that scrolls: the rows near the part that is visible in the window, and the `pinned`
 *  rows. Rows are `rowHeight` pixels tall until measured. If not `isEnabled`, every row is
 *  rendered. */
export function useVirtualRows(list: RefObject<HTMLElement | null>, count: number, rowHeight: number,
                               isEnabled: boolean, pinned: readonly number[]): VirtualRows {
    const plan = useRowPlan(count, rowHeight, isEnabled, pinned);
    const rowElements = useRef(new Map<number, HTMLElement>()).current;
    const resizeObserver = useRef<ResizeObserver | undefined>(undefined);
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
        slots: plan.slots,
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
        getRowTop: plan.getRowTop,
    };

    /** Measures the rendered rows and the visible part; the plan renders again if it changes. */
    function update(): void {
        const element = list.current;
        if (element && isEnabled) {
            for (const [index, row] of rowElements)
                plan.setRowHeight(index, row.offsetHeight);
            const { top, bottom } = measureVisiblePart(element);
            plan.setVisiblePart(top, bottom);
        }
    }
}

/** Finds the part of an element's content that is visible in its own client area and in the
 *  window, as positions from the top of its content; `bottom` is undefined if the element is not
 *  laid out. */
function measureVisiblePart(element: HTMLElement): { top: number; bottom?: number } {
    if (!element.clientHeight)
        return { top: element.scrollTop };
    const rect = element.getBoundingClientRect();
    const clientTop = rect.top + element.clientTop;
    const contentTop = clientTop - element.scrollTop;
    const top = Math.max(clientTop, 0), bottom = Math.min(clientTop + element.clientHeight, window.innerHeight);
    return { top: top - contentTop, bottom: Math.max(top, bottom) - contentTop };
}
