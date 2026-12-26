import { type GridProps, type GridRowProps, reactive } from '@loyc/hydral/react';
import {
    getGridChildren, getPixels, GridContext, type GridContextValue, layOutGridCells, mergeProps,
    pickAccessibilityProps, splitGridChildren, useGridLayout,
} from '@loyc/hydral/impl';
import { Fragment, useContext, type ReactNode, type Ref } from 'react';

import { Box } from '../../host/components.js';
import { CellHeight, CellWidth, type HostNode } from '../../host/nodes.js';
import { useTuiSession } from '../../host/session.js';
import { pickEvents, useWidgetStyle, type StyledPart } from '../css/styling.js';

/** Cells in columns, sized as a CSS grid sizes them (see `useGridLayout`), in whole characters. Its
 *  children are GridRows, and cells, which go in rows of their own. */
export const Grid = reactive(function Grid(p: GridProps) {
    const root = useWidgetStyle('Grid', p.columns === undefined ? p
        : { ...p, style: { ...p.style, gridTemplateColumns: p.columns } });
    const { columns, rows } = useTuiSession();
    const { layout, content, onResize } = useGridLayout(p, root.computed,
        { width: columns * CellWidth, height: rows * CellHeight }, CellWidth);
    return (
        <Box {...mergeProps(p.tuiBox, { ...pickEvents(p) })} {...pickAccessibilityProps(p)} id={p.id}
             style={root.style}>
            <Box ref={content as Ref<HostNode>} style={{ rowGap: layout.rowGap }}
                 onLayout={({ width }) => onResize(width)}>
                <GridContext.Provider value={layout}>
                    {p.rowsOnly ? root.provideToBox(p.children)
                        : splitGridChildren(p.children).map((group, i) => Array.isArray(group)
                            ? <Fragment key={`cells:${i}`}>{renderRows(group, root, layout)}</Fragment>
                            : <Fragment key={`row:${group.key ?? i}`}>{root.provideToBox(group)}</Fragment>)}
                </GridContext.Provider>
            </Box>
        </Box>
    );
});

/** A row of a Grid: its children are cells in the Grid's columns. Its padding and borders inset
 *  its first and last cells, and its style covers the whole row. Outside a Grid, it is a row of
 *  its children. */
export const GridRow = reactive(function GridRow(p: GridRowProps) {
    const root = useWidgetStyle('GridRow', p);
    const layout = useContext(GridContext);
    return (
        <Box {...mergeProps(p.tuiBox, { ...pickEvents(p) })} {...pickAccessibilityProps(p)} id={p.id}
             style={layout ? { ...root.style, rowGap: layout.rowGap, alignItems: 'stretch' }
                 : { ...root.style, flexDirection: 'row' }}>
            {layout ? renderRows(getGridChildren(p.children), root, layout,
                                 { start: getInset(root, 'Left'), end: getInset(root, 'Right') })
                : root.provideToBox(p.children)}
        </Box>
    );
});

/** Renders cells in rows of the Grid's columns, less `insets` for the first and last columns. */
function renderRows(nodes: readonly ReactNode[], parent: StyledPart, layout: GridContextValue,
                    insets?: { start: number; end: number }) {
    return layOutGridCells(nodes, layout, insets).map((cells, i) =>
        <Box key={i}
             style={{ flexDirection: 'row', columnGap: layout.columnGap, alignItems: parent.style.alignItems }}>
            {cells.map(({ key, node, style, ref }) =>
                <Box key={key} style={style} ref={ref as Ref<HostNode>}>{parent.provideToBox(node)}</Box>)}
        </Box>);
}

/** Gets the width of a row's padding and border on one side, in whole characters, rounded as the
 *  quantizer rounds them: together, and a border always has one. The quantizer also adds what it
 *  rounded off around the row, which this cannot know before layout, so if both a Grid and one of
 *  its rows have a few pixels of padding, that row's columns can be a character off. */
function getInset({ computed: c }: StyledPart, side: 'Left' | 'Right'): number {
    const border = c[`border${side}Width`];
    return Math.max(border && 1, Math.round((getPixels(c[`padding${side}`]) + border) / CellWidth)) * CellWidth;
}
