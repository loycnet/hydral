import { createContext, isValidElement, useLayoutEffect, useRef, useState, type Key, type ReactNode } from 'react';

import { computeGridColumns, getGridContentWidths, parseGridColumns, type GridTrack } from '../../css/grid.js';
import type { ComputedStyle } from '../../css/types.js';
import type { Size } from '../../all-purpose/geometry.js';
import type { Measurable } from '../contracts/contracts.js';
import { countGridColumns, placeGridCells, type GridCell } from './grid.js';
import type { GridProps } from '../contracts/layoutContracts.js';

// Column sizing for the `c.Grid` of heads without CSS grids, which lay out each row as a flex row of
// cells. An `auto` column needs the width of its content: Grid renders the cells of such columns
// without a width, reads their widths in a layout effect, and renders again with the columns'
// widths. Those heads commit a layout effect's update before they paint, so the first pass is never
// seen. That happens whenever the Grid renders, but not when a cell renders by itself, after which
// its column keeps its width.

/** What a Grid tells its rows. */
export interface GridContextValue {
    /** The columns' widths, or undefined while the Grid measures the content of its columns. */
    readonly widths?: readonly number[];
    readonly columnCount: number;
    readonly columnGap: number;
    readonly rowGap: number;
    /** Whether each column's size depends on its content. */
    readonly sizedByContent: readonly boolean[];
    /** Where cells in columns sized by content put their elements while the Grid measures. */
    readonly measured: MeasuredCell[];
}

interface MeasuredCell {
    readonly element: Measurable;
    readonly column: number;
    readonly span: number;
    readonly inset: number;
}

interface GridSizes {
    /** The width of the Grid's content. */
    readonly width: number;
    /** The width of each column's content (see `getGridContentWidths`). */
    readonly contentWidths: readonly number[];
}

/** The layout of the Grid around a GridRow. */
export const GridContext = createContext<GridContextValue | undefined>(undefined);

/** Sizes the columns of a Grid whose computed style is `style`. The head gives the element around
 *  the Grid's rows the ref `content`, calls `onResize` when that element's width changes, and
 *  provides `layout` to the rows through `GridContext`. Widths are multiples of `unit`, if given. */
export function useGridLayout(p: GridProps, style: ComputedStyle, viewport: Size, unit?: number) {
    const tracks = parseGridColumns(style.gridTemplateColumns, {
        fontSize: style.fontSize, rootFontSize: 16, viewportWidth: viewport.width, viewportHeight: viewport.height,
    }) ?? Array<GridTrack>(Math.max(1, countGridColumns(p.children))).fill({ min: 'auto', max: 'auto' });
    const sizedByContent = tracks.map(track => track.min === 'auto' || track.max === 'auto');
    const content = useRef<Measurable>(null);
    const measured: MeasuredCell[] = [];
    const [sizes, setSizes] = useState<GridSizes>();
    // The sizes that the last committed render showed. A render with other sizes is the one that
    // follows a measurement; any other render measures again if content sizes columns.
    const shown = useRef<GridSizes>(undefined);
    const measuring = !sizes || sizedByContent.includes(true) && sizes === shown.current;
    const columnGap = getPixels(style.columnGap), gap = unit ? Math.round(columnGap / unit) * unit : columnGap;
    const widths = sizes && !measuring ? computeGridColumns(tracks, sizes.width, gap, sizes.contentWidths) : undefined;
    const layout: GridContextValue = {
        widths: widths && unit ? roundWidths(widths, unit) : widths,
        columnCount: tracks.length, columnGap: gap, rowGap: getPixels(style.rowGap), sizedByContent, measured,
    };
    useLayoutEffect(() => {
        if (measuring) {
            const cells = measured.map(({ element, column, span, inset }) =>
                ({ column, span, width: getWidth(element) + inset }));
            const width = getWidth(content.current);
            setSizes({ width, contentWidths: getGridContentWidths(cells, tracks, width, gap) });
        } else {
            shown.current = sizes;
        }
    });
    return { layout, content, onResize };

    // When only the Grid's width changes, its columns' content keeps its widths
    function onResize(width: number) {
        if (sizes && Math.abs(width - sizes.width) > 0.5)
            setSizes({ ...sizes, width });
    }
}

/** A cell and the box that the head puts it in. */
export interface GridCellBox {
    readonly key: Key;
    readonly node: ReactNode;
    readonly style: { readonly width?: number; readonly zIndex: number; readonly flexShrink: 0;
                      readonly alignSelf?: 'flex-start' };
    readonly ref: (element: Measurable | null) => void;
}

/** Places cells in rows of the Grid's columns, in boxes as wide as the columns they span, less
 *  `insets` for the first and last columns. Cells are drawn over the cells after them, so that those
 *  of a pinned column can cover the others (a cell that a component renders cannot tell its box its
 *  `zIndex`). */
export function layOutGridCells(nodes: readonly ReactNode[], layout: GridContextValue, insets = { start: 0, end: 0 })
    : GridCellBox[][] {
    const { widths, columnCount, columnGap, sizedByContent, measured } = layout;
    return placeGridCells(nodes, columnCount).map(cells => cells.map(cell => ({
        key: isValidElement(cell.node) && cell.node.key !== null ? cell.node.key : cell.column,
        node: cell.node,
        style: { zIndex: columnCount - cell.column, flexShrink: 0,
                 // While measuring, cells take their content's width (up to the Grid's width)
                 ...widths ? { width: getCellWidth(cell, widths) } : { alignSelf: 'flex-start' } },
        ref: element => {
            if (element && !widths && sizedByContent.slice(cell.column, cell.column + cell.span).includes(true))
                measured.push({ element, ...cell, inset: getCellInset(cell) });
        },
    })));

    function getCellWidth(cell: GridCell, widths: readonly number[]) {
        const spanned = widths.slice(cell.column, cell.column + cell.span);
        const width = spanned.reduce((sum, w) => sum + w, 0) + columnGap * (spanned.length - 1);
        return Math.max(0, width - getCellInset(cell));
    }
    function getCellInset(cell: GridCell) {
        return (cell.column === 0 ? insets.start : 0)
            + (cell.column + cell.span === columnCount ? insets.end : 0);
    }
}

/** Gets a computed length in pixels, or 0 if it is a percentage or a keyword such as `normal`. */
export function getPixels(length: unknown): number {
    return typeof length === 'number' ? length : 0;
}

function getWidth(element: Measurable | null): number {
    return element?.getBoundingClientRect().width ?? 0;
}

/** Rounds widths to multiples of `unit`, so that each column's edge is the multiple nearest to where
 *  it was. */
function roundWidths(widths: readonly number[], unit: number): number[] {
    let edge = 0, rounded = 0;
    return widths.map(width => {
        const start = rounded;
        edge += width;
        rounded = Math.round(edge / unit) * unit;
        return rounded - start;
    });
}
