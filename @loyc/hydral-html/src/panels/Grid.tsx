import { toCssGridColumns } from '@loyc/hydral/css';
import { type GridProps, type GridRowProps, reactive } from '@loyc/hydral/react';
import { countGridColumns } from '@loyc/hydral/impl';

import { gridCss } from '../css/defaultCss.js';
import { installCss, mergeProps, useWidgetStyle } from '../css/styling.js';

/** A CSS grid. Without `columns` or `style.gridTemplateColumns`, it gives itself as many `auto`
 *  columns as its widest GridRow has cells, through `--h-grid-columns`, which the default style
 *  sheet's `gridTemplateColumns` reads, so that style sheets can still set the columns. */
export const Grid = reactive(function Grid(p: GridProps) {
    const columns = p.columns ?? p.style?.gridTemplateColumns;
    const count = columns === undefined ? countGridColumns(p.children) : 0;
    // An inline style goes to the browser as it is, so 1fr must become minmax(0, 1fr) here
    const style = columns !== undefined ? { ...p.style, gridTemplateColumns: toCssGridColumns(String(columns)) }
        : { ...p.style, '--h-grid-columns': `repeat(${Math.max(1, count)}, auto)` };
    installCss(gridCss);
    const root = useWidgetStyle('Grid', { ...p, style });
    return <div {...mergeProps(p.htmlDiv, root)} id={p.id}>{p.children}</div>;
});

/** A row of a Grid: a subgrid that spans the grid's columns, so its cells line up with them and
 *  its background covers the gaps between them. */
export const GridRow = reactive(function GridRow(p: GridRowProps) {
    return <div {...mergeProps(p.htmlDiv, useWidgetStyle('GridRow', p))} id={p.id}>{p.children}</div>;
});
