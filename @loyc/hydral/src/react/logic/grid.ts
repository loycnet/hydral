import { Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';

import { getGridSpan } from '../../css/grid.js';
import type { GridRowProps } from '../contracts/layoutContracts.js';
import { c } from '../framework/registry.js';

// How the children of a `c.Grid` become rows and cells, for heads that lay out grids themselves
// and for counting a grid's columns. Fragments and arrays are flattened; null, booleans and
// undefined are not cells.

/** A cell of a grid, placed in its row. */
export interface GridCell {
    readonly node: ReactNode;
    /** The first column that the cell occupies, from 0. */
    readonly column: number;
    /** The number of columns that the cell spans, from its own style's `gridColumn` or its prop
     *  `colSpan`. */
    readonly span: number;
}

/** Splits a grid's children into its `c.GridRow`s and the runs of other children between them,
 *  which are cells of the grid itself (see `placeGridCells`). */
export function splitGridChildren(children: ReactNode): Array<ReactElement<GridRowProps> | ReactNode[]> {
    const groups: Array<ReactElement<GridRowProps> | ReactNode[]> = [];
    for (const node of getGridChildren(children)) {
        const last = groups[groups.length - 1];
        if (isGridRow(node))
            groups.push(node);
        else if (Array.isArray(last))
            last.push(node);
        else
            groups.push([node]);
    }
    return groups;
}

/** Places cells in rows of `columnCount` columns, as CSS grids do: each cell goes after the
 *  previous one, or at the start of a new row if its span does not fit in the current one. */
export function placeGridCells(nodes: readonly ReactNode[], columnCount: number): GridCell[][] {
    const rows: GridCell[][] = [];
    let row: GridCell[] = [], column = 0;
    for (const node of nodes) {
        const span = Math.min(getSpanOf(node), columnCount);
        if (column + span > columnCount && row.length) {
            rows.push(row);
            row = [];
            column = 0;
        }
        row.push({ node, column, span });
        column += span;
    }
    if (row.length)
        rows.push(row);
    return rows;
}

/** Counts the columns of a grid that does not say how many it has: the number that its widest
 *  `c.GridRow` occupies, or 0 if it has no GridRows. */
export function countGridColumns(children: ReactNode): number {
    let count = 0;
    for (const group of splitGridChildren(children)) {
        if (!Array.isArray(group)) {
            const spans = getGridChildren(group.props.children).map(getSpanOf);
            count = Math.max(count, spans.reduce((sum, span) => sum + span, 0));
        }
    }
    return count;
}

/** Lists the cells (and GridRows) among children, flattening fragments and arrays and joining
 *  adjacent text, which browsers put in one cell. */
export function getGridChildren(children: ReactNode): ReactNode[] {
    const nodes: ReactNode[] = [];
    addNodes(children);
    return nodes;

    function addNodes(node: ReactNode) {
        if (Array.isArray(node)) {
            for (const child of node)
                addNodes(child);
        } else if (isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment) {
            addNodes(node.props.children);
        } else if (isText(node) && isText(nodes[nodes.length - 1])) {
            nodes[nodes.length - 1] = String(nodes[nodes.length - 1]) + String(node);
        } else if (node !== null && node !== undefined && typeof node !== 'boolean') {
            nodes.push(node);
        }
    }
}

function isText(node: ReactNode): node is string | number {
    return typeof node === 'string' || typeof node === 'number';
}

function isGridRow(node: ReactNode): node is ReactElement<GridRowProps> {
    return isValidElement(node) && node.type === c.GridRow;
}

/** Gets a cell's span. Table libraries give `colSpan` to the components that render their `<td>`s. */
function getSpanOf(node: ReactNode): number {
    if (!isValidElement<{ style?: { gridColumn?: unknown }; colSpan?: unknown }>(node))
        return 1;
    const { style, colSpan } = node.props;
    return getGridSpan(style?.gridColumn ?? `span ${String(colSpan)}`);
}
