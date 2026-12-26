// The head-neutral part of list virtualization: where the rows of a list are (`RowLayout`), and
// which rows to render for the part of the list that is visible (`planRows`). A head measures
// the visible part and the rendered rows' heights, and renders the plan. Rows are found by
// index or by position through sums kept in `SumTree`s, without scanning the list. Creating a
// `ListRowLayout` takes time proportional to its row count; `planRows` produces a plan for just
// the rendered rows. `RowTreeNode` (rowTree.ts) lays out the rows of a tree the same way.
// `useRowPlan` keeps a flat list's layout and plan between renders.

import { useMemo, useReducer, useRef } from 'react';

/** Where the rows of a list are, for virtualization. Positions are in pixels from the top of the
 *  first row. */
export interface RowLayout {
    readonly count: number;
    readonly totalHeight: number;
    /** Finds the row at a position: the first row for negative positions, the last row for
     *  positions past the end, and -1 if there are no rows. */
    findRowAt(position: number): number;
    /** The position of the top of row `index`, or of the end of the list if `index` is `count`. */
    getRowTop(index: number): number;
    getRowHeight(index: number): number;
}

/** A sequence of non-negative numbers whose sums it keeps, so that changing a number, summing the
 *  numbers before one, and finding the number at a given sum each take O(log n) time (it is a
 *  Fenwick tree). Creating one takes O(n) time. */
export class SumTree {
    private readonly values: Float64Array;
    /** Entry i (from 1) holds the sum of the `i & -i` values that end with value number i - 1. */
    private readonly tree: Float64Array;
    /** The largest power of two that is at most `count`, for `findIndex`. */
    private readonly topStep: number;
    private _total = 0;

    /** Makes a SumTree of the given values, or of `count` copies of `fill`. */
    constructor(values: ArrayLike<number>);
    constructor(count: number, fill?: number);
    constructor(valuesOrCount: ArrayLike<number> | number, fill = 0) {
        this.values = typeof valuesOrCount === 'number' ? new Float64Array(valuesOrCount).fill(fill)
            : Float64Array.from(valuesOrCount);
        const count = this.values.length;
        this.tree = new Float64Array(count + 1);
        for (let i = 1; i <= count; i++) {
            this.tree[i] += this.values[i - 1];
            this._total += this.values[i - 1];
            const parent = i + (i & -i);
            if (parent <= count)
                this.tree[parent] += this.tree[i];
        }
        this.topStep = count ? 2 ** Math.floor(Math.log2(count)) : 0;
    }

    get count(): number {
        return this.values.length;
    }

    get total(): number {
        return this._total;
    }

    get(index: number): number {
        return this.values[index];
    }

    set(index: number, value: number): void {
        const delta = value - this.values[index];
        if (delta) {
            this.values[index] = value;
            this._total += delta;
            for (let i = index + 1; i <= this.count; i += i & -i)
                this.tree[i] += delta;
        }
    }

    /** The sum of the values before value number `index`. */
    sumBefore(index: number): number {
        let sum = 0;
        for (let i = Math.min(index, this.count); i > 0; i -= i & -i)
            sum += this.tree[i];
        return sum;
    }

    /** Finds the value whose range, from `sumBefore(index)` to `sumBefore(index + 1)`, holds the
     *  target, skipping zeros: the first value if the target is negative, the last if the target
     *  is past the total, and -1 if there are no values. */
    findIndex(target: number): number {
        let index = 0;
        for (let step = this.topStep; step; step >>= 1) {
            if (index + step <= this.count && this.tree[index + step] <= target) {
                index += step;
                target -= this.tree[index];
            }
        }
        return Math.min(index, this.count - 1);
    }
}

/** The layout of a flat list whose rows may differ in height: each row is `estimatedHeight` tall
 *  until `setRowHeight` records its measured height. */
export class ListRowLayout implements RowLayout {
    private readonly heights: SumTree;

    constructor(count: number, estimatedHeight: number) {
        this.heights = new SumTree(count, estimatedHeight);
    }

    get count(): number {
        return this.heights.count;
    }

    get totalHeight(): number {
        return this.heights.total;
    }

    findRowAt(position: number): number {
        return this.heights.findIndex(position);
    }

    getRowTop(index: number): number {
        return this.heights.sumBefore(index);
    }

    getRowHeight(index: number): number {
        return this.heights.get(index);
    }

    /** Records the measured height of a row. Returns whether it changed. */
    setRowHeight(index: number, height: number): boolean {
        const isChanged = this.heights.get(index) !== height;
        this.heights.set(index, height);
        return isChanged;
    }
}

/** A part of a virtualized list: a row to render, or a gap that stands in for the rows before row
 *  `gapBefore` (or before the end of the list, if it is the count of rows). */
export type RowSlot = { readonly row: number } | { readonly gapBefore: number; readonly height: number };

/** Plans which rows of a list to render: the rows within `margin` pixels of the visible part,
 *  which spans the positions from `top` to `bottom`, and the `pinned` rows (such as the row with
 *  the keyboard cursor), with gaps for the other rows. With `ListRowLayout`, it takes O(r log n)
 *  time for r rendered rows of n; other layouts determine the cost of the position queries. */
export function planRows(layout: RowLayout, top: number, bottom: number, margin: number,
                         pinned: readonly number[] = []): RowSlot[] {
    const slots: RowSlot[] = [];
    const count = layout.count;
    if (count) {
        const first = layout.findRowAt(top - margin), last = layout.findRowAt(bottom + margin);
        const outside = [...new Set(pinned)].filter(row => row >= 0 && row < count && (row < first || row > last))
            .sort((a, b) => a - b);
        const visible = Array.from({ length: last - first + 1 }, (_, i) => first + i);
        let next = 0; // the first row that no slot covers yet
        for (const row of [...outside.filter(r => r < first), ...visible, ...outside.filter(r => r > last)]) {
            if (row > next)
                slots.push({ gapBefore: row, height: layout.getRowTop(row) - layout.getRowTop(next) });
            slots.push({ row });
            next = row + 1;
        }
        if (next < count)
            slots.push({ gapBefore: count, height: layout.totalHeight - layout.getRowTop(next) });
    }
    return slots;
}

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
     *  0 (a row that is not laid out or is hidden). A virtualized list renders again if a height changes. */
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
