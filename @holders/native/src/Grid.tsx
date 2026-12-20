import {
    computeGridColumns, getGridContentWidths, parseGridColumns, type GridTrack, type Length,
} from '@holders/core/css';
import {
    countGridColumns, getGridChildren, placeGridCells, reactive, splitGridChildren, type FullGridProps,
    type FullGridRowProps, type GridCell,
} from '@holders/core/react';
import {
    createContext, Fragment, isValidElement, useContext, useLayoutEffect, useRef, useState, type ComponentRef,
    type ReactNode,
} from 'react';
import { useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { mergeProps, useWidgetEvents } from './events.js';
import { useWidgetStyle, type StyledPart } from './styling.js';

// React Native has no CSS grid, so Grid sizes its columns with `computeGridColumns` and lays out
// each row as a flex row of cells with those widths. An `auto` column needs the width of its
// content: Grid renders the cells of such columns without a width, reads their widths in a layout
// effect, and renders again with the columns' widths. React Native commits a layout effect's
// update before the frame is painted, so the first pass is never seen. That happens whenever the
// Grid renders, but not when a cell renders by itself, after which its column keeps its width.

type ViewRef = ComponentRef<typeof View>;

/** What a Grid tells its rows. */
interface GridLayout {
    /** The columns' widths, or undefined while the Grid measures the content of its columns. */
    readonly widths?: readonly number[];
    readonly columnCount: number;
    readonly columnGap: number;
    readonly rowGap: number;
    /** Whether each column's size depends on its content. */
    readonly sizedByContent: readonly boolean[];
    /** Where cells in columns sized by content put their views while the Grid measures. */
    readonly measured: MeasuredCell[];
}

interface MeasuredCell {
    readonly view: ViewRef;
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

const GridContext = createContext<GridLayout | undefined>(undefined);

/** Cells in columns, sized as a CSS grid sizes them (see `computeGridColumns`). Its children are
 *  GridRows, and cells, which go in rows of their own. */
export const Grid = reactive(function Grid(p: FullGridProps) {
    const root = useWidgetStyle('Grid', p.columns === undefined ? p
        : { ...p, style: { ...p.style, gridTemplateColumns: p.columns } });
    const events = useWidgetEvents(p);
    const viewport = useWindowDimensions();
    const c = root.computed;
    const tracks = parseGridColumns(c.gridTemplateColumns, {
        fontSize: c.fontSize, rootFontSize: 16, viewportWidth: viewport.width, viewportHeight: viewport.height,
    }) ?? Array<GridTrack>(Math.max(1, countGridColumns(p.children))).fill({ min: 'auto', max: 'auto' });
    const sizedByContent = tracks.map(track => track.min === 'auto' || track.max === 'auto');
    const content = useRef<ViewRef>(null);
    const measured: MeasuredCell[] = [];
    const [sizes, setSizes] = useState<GridSizes>();
    // The sizes that the last committed render showed. A render with other sizes is the one that
    // follows a measurement; any other render measures again if content sizes columns.
    const shown = useRef<GridSizes>(undefined);
    const measuring = !sizes || sizedByContent.includes(true) && sizes === shown.current;
    const columnGap = toPixels(c.columnGap), rowGap = toPixels(c.rowGap);
    const layout: GridLayout = {
        widths: sizes && !measuring ? computeGridColumns(tracks, sizes.width, columnGap, sizes.contentWidths)
            : undefined,
        columnCount: tracks.length, columnGap, rowGap, sizedByContent, measured,
    };
    useLayoutEffect(() => {
        if (measuring) {
            const cells = measured.map(({ view, column, span, inset }) =>
                ({ column, span, width: view.getBoundingClientRect().width + inset }));
            const width = content.current?.getBoundingClientRect().width ?? 0;
            setSizes({ width, contentWidths: getGridContentWidths(cells, tracks, width, columnGap) });
        } else {
            shown.current = sizes;
        }
    });
    return (
        <View {...mergeProps(p.nativeView, events)} nativeID={p.id} style={root.view}>
            <View ref={content} style={{ rowGap }} onLayout={onLayout}>
                <GridContext.Provider value={layout}>
                    {splitGridChildren(p.children).map((group, i) => Array.isArray(group)
                        ? <Fragment key={`cells:${i}`}>{renderRows(group, root, layout)}</Fragment>
                        : <Fragment key={`row:${group.key ?? i}`}>{root.provideToView(group)}</Fragment>)}
                </GridContext.Provider>
            </View>
        </View>
    );

    // When only the Grid's width changes, its columns' content keeps its widths
    function onLayout(e: LayoutChangeEvent) {
        const width = e.nativeEvent.layout.width;
        if (sizes && Math.abs(width - sizes.width) > 0.5)
            setSizes({ ...sizes, width });
    }
});

/** A row of a Grid: its children are cells in the Grid's columns. Its padding and borders inset
 *  its first and last cells, and its style covers the whole row. Outside a Grid, it is a row of
 *  its children. */
export const GridRow = reactive(function GridRow(p: FullGridRowProps) {
    const root = useWidgetStyle('GridRow', p);
    const events = useWidgetEvents(p);
    const layout = useContext(GridContext);
    const c = root.computed;
    return (
        <View {...mergeProps(p.nativeView, events)} nativeID={p.id}
              style={layout ? [root.view, { rowGap: layout.rowGap, alignItems: 'stretch' }]
                  : [root.view, { flexDirection: 'row' }]}>
            {layout ? renderRows(getGridChildren(p.children), root, layout, {
                start: toPixels(c.paddingLeft) + c.borderLeftWidth, end: toPixels(c.paddingRight) + c.borderRightWidth,
            }) : root.provideToView(p.children)}
        </View>
    );
});

/** Renders cells in rows of the Grid's columns, in views as wide as the columns they span, less
 *  `insets` for the first and last columns. */
function renderRows(nodes: readonly ReactNode[], parent: StyledPart, layout: GridLayout,
                    insets = { start: 0, end: 0 }) {
    return placeGridCells(nodes, layout.columnCount).map((cells, i) =>
        <View key={i}
              style={{ flexDirection: 'row', columnGap: layout.columnGap, alignItems: parent.view.alignItems }}>
            {cells.map(cell =>
                <View key={isValidElement(cell.node) && cell.node.key !== null ? cell.node.key : cell.column}
                      style={layout.widths ? { width: getCellWidth(cell, layout.widths) } : measuringStyle}
                      ref={view => {
                          if (view && !layout.widths
                              && layout.sizedByContent.slice(cell.column, cell.column + cell.span).includes(true))
                              layout.measured.push({ view, ...cell, inset: getCellInset(cell) });
                      }}>
                    {parent.provideToView(cell.node)}
                </View>)}
        </View>);

    function getCellWidth(cell: GridCell, widths: readonly number[]) {
        const spanned = widths.slice(cell.column, cell.column + cell.span);
        const width = spanned.reduce((sum, w) => sum + w, 0) + layout.columnGap * (spanned.length - 1);
        return Math.max(0, width - getCellInset(cell));
    }
    function getCellInset(cell: GridCell) {
        return (cell.column === 0 ? insets.start : 0)
            + (cell.column + cell.span === layout.columnCount ? insets.end : 0);
    }
}

/** While measuring, cells take their content's width (up to the Grid's width). */
const measuringStyle = { flexShrink: 0, alignSelf: 'flex-start' } as const;

function toPixels(length: Length): number {
    return typeof length === 'number' ? length : 0;
}
