import { type GridProps, type GridRowProps, reactive } from '@loyc/hydral/react';
import {
    getGridChildren, getPixels, GridContext, type GridContextValue, layOutGridCells, splitGridChildren, useGridLayout,
} from '@loyc/hydral/impl';
import { Fragment, useContext, type ComponentRef, type ReactNode, type Ref } from 'react';
import { useWindowDimensions } from 'react-native';

import { View } from '../basics/animatable.js';
import { mergeProps, useWidgetEvents } from '../hooks/events.js';
import { useWidgetStyle, type StyledPart } from '../css/styling.js';

type ViewRef = Ref<ComponentRef<typeof View>>;

/** Cells in columns, sized as a CSS grid sizes them (see `computeGridColumns`), since React Native
 *  has no CSS grid (see `useGridLayout`). Its children are GridRows, and cells, which go in rows of
 *  their own. */
export const Grid = reactive(function Grid(p: GridProps) {
    const root = useWidgetStyle('Grid', p.columns === undefined ? p
        : { ...p, style: { ...p.style, gridTemplateColumns: p.columns } });
    const events = useWidgetEvents(p);
    const { layout, content, onResize } = useGridLayout(p, root.computed, useWindowDimensions());
    return (
        <View {...mergeProps(p.nativeView, events)} nativeID={p.id} style={root.view}>
            <View ref={content as ViewRef} style={{ rowGap: layout.rowGap }}
                  onLayout={e => onResize(e.nativeEvent.layout.width)}>
                <GridContext.Provider value={layout}>
                    {p.rowsOnly ? root.provideToView(p.children)
                        : splitGridChildren(p.children).map((group, i) => Array.isArray(group)
                            ? <Fragment key={`cells:${i}`}>{renderRows(group, root, layout)}</Fragment>
                            : <Fragment key={`row:${group.key ?? i}`}>{root.provideToView(group)}</Fragment>)}
                </GridContext.Provider>
            </View>
        </View>
    );
});

/** A row of a Grid: its children are cells in the Grid's columns. Its padding and borders inset
 *  its first and last cells, and its style covers the whole row. Outside a Grid, it is a row of
 *  its children. */
export const GridRow = reactive(function GridRow(p: GridRowProps) {
    const root = useWidgetStyle('GridRow', p);
    const events = useWidgetEvents(p);
    const layout = useContext(GridContext);
    const c = root.computed;
    return (
        <View {...mergeProps(p.nativeView, events)} nativeID={p.id}
              style={layout ? [root.view, { rowGap: layout.rowGap, alignItems: 'stretch' }]
                  : [root.view, { flexDirection: 'row' }]}>
            {layout ? renderRows(getGridChildren(p.children), root, layout, {
                start: getPixels(c.paddingLeft) + c.borderLeftWidth,
                end: getPixels(c.paddingRight) + c.borderRightWidth,
            }) : root.provideToView(p.children)}
        </View>
    );
});

/** Renders cells in rows of the Grid's columns, less `insets` for the first and last columns. */
function renderRows(nodes: readonly ReactNode[], parent: StyledPart, layout: GridContextValue,
                    insets?: { start: number; end: number }) {
    return layOutGridCells(nodes, layout, insets).map((cells, i) =>
        <View key={i}
              style={{ flexDirection: 'row', columnGap: layout.columnGap, alignItems: parent.view.alignItems }}>
            {cells.map(({ key, node, style, ref }) =>
                <View key={key} style={style} ref={ref as ViewRef}>{parent.provideToView(node)}</View>)}
        </View>);
}
