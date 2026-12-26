import { type RowPlan, useRowPlan } from '@loyc/hydral/impl';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// The DOM part of list virtualization: it measures the visible part of a list and the heights of
// the rows it renders, and the core's `useRowPlan` decides which rows to render.

/** What `useVirtualRows` gives a list. */
export interface VirtualRowsLogic extends Pick<RowPlan, 'slots' | 'getRowTop'> {
    /** A ref callback for the element of row number `index`, which measures its height. */
    measureRow(index: number): (element: HTMLElement | null) => void;
}

/** Plans which of `count` rows to render in a list whose element `list` is (or is inside) the
 *  element that scrolls: the rows near the part that is visible in the window, and the `pinned`
 *  rows. Rows are `rowHeight` pixels tall until measured. If not `isEnabled`, every row is
 *  rendered. If `hasNone`, the list renders a row before them, number -1. */
export function useVirtualRows(list: RefObject<HTMLElement | null>, count: number, rowHeight: number,
                               isEnabled: boolean, pinned: readonly number[], hasNone = false): VirtualRowsLogic {
    const plan = useRowPlan(count, rowHeight, isEnabled, pinned, hasNone);
    const rowElements = useRef(new Map<number, HTMLElement>()).current;
    const resizeObserver = useRef<ResizeObserver | undefined>(undefined);
    const latestUpdate = useRef(update);
    // Caps consecutive synchronous layout-effect updates per animation frame so subpixel rounding
    // or scroll-anchoring jitter on a row boundary cannot trigger "Maximum update depth exceeded".
    const syncPasses = useRef(0);
    const resetRaf = useRef<number | undefined>(undefined);
    const deferredRaf = useRef<number | undefined>(undefined);
    useLayoutEffect(() => {
        latestUpdate.current = update;
        if (syncPasses.current < 3) {
            syncPasses.current++;
            schedulePassReset();
            update();
        } else if (deferredRaf.current === undefined && typeof requestAnimationFrame !== 'undefined') {
            deferredRaf.current = requestAnimationFrame(() => {
                deferredRaf.current = undefined;
                syncPasses.current = 0;
                latestUpdate.current();
            });
        }
    });
    useEffect(() => {
        if (isEnabled) {
            const onChange = () => {
                latestUpdate.current();
            };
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
                cancelPendingFrames();
            };
        }
    }, [isEnabled]);
    useEffect(() => cancelPendingFrames, []);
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

    function schedulePassReset(): void {
        if (resetRaf.current === undefined && typeof requestAnimationFrame !== 'undefined') {
            resetRaf.current = requestAnimationFrame(() => {
                resetRaf.current = undefined;
                syncPasses.current = 0;
            });
        }
    }

    function cancelPendingFrames(): void {
        if (typeof cancelAnimationFrame !== 'undefined') {
            if (resetRaf.current !== undefined) {
                cancelAnimationFrame(resetRaf.current);
                resetRaf.current = undefined;
            }
            if (deferredRaf.current !== undefined) {
                cancelAnimationFrame(deferredRaf.current);
                deferredRaf.current = undefined;
            }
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
