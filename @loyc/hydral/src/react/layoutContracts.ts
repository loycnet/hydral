import type { ReactNode } from 'react';

import type { Holder } from '../holders.js';
import type { FlexProps, WidgetProps } from './contracts.js';

// Props of the layout widgets: Draggable, SplitPane, Scroller and its scroll bars, GroupBox,
// Expander, Separator, Grid and GridRow. Like the props in contracts.ts, each includes an empty `...Extras`
// interface that heads augment (see docs/design/widgets.md).

/** Props of a handle that changes numeric holders as the user drags it. */
export interface DraggableProps extends WidgetProps {
    children?: ReactNode;
    /** The value that dragging horizontally changes. */
    xValue?: Holder<number>;
    /** The value that dragging vertically changes. */
    yValue?: Holder<number>;
    /** The change in `xValue` per pixel dragged to the right (default 1). A function is called
     *  whenever the pointer moves, e.g. to follow a zoom level. */
    xPerPixel?: number | (() => number);
    /** The change in `yValue` per pixel dragged downward (default 1). */
    yPerPixel?: number | (() => number);
    /** If given, the values change only once it returns true, e.g. after the pointer moved a few
     *  pixels; releasing the button before then counts as a click. */
    hasMovedEnough?(deltaX: number, deltaY: number): boolean;
    /** Called when the pointer has moved enough to start dragging. */
    onStartDrag?(): void;
    /** Called when a drag ends. Cancellation (Escape, pointer cancellation or lost pointer capture)
     *  restores the values and passes true. */
    onStopDrag?(cancelled: boolean): void;
    /** Called when the button is released before the pointer moved enough to drag. */
    onClick?(): void;
    /** If given, the Draggable can have the keyboard focus, and arrow keys move it by this many
     *  pixels. */
    keyStep?: number;
}

/** Settings of one pane of a SplitPane. */
export interface SplitPaneSide extends WidgetProps {
    /** The pane's size in pixels: a holder that the caller controls, or the initial size. */
    size: Holder<number> | number;
    /** The minimum size of the left or top pane. */
    minSizeLT?: number;
    /** The minimum size of this pane (default 0). */
    minSize?: number;
    /** Adjusts a size that the user proposes by dragging or with the keyboard, before the
     *  minimum sizes and the available space limit it. */
    clampSize?(proposedSize: number): number;
}

/** Props of a SplitPane: two panes with a separator between them that the user drags (or moves
 *  with arrow keys) to resize them. Give `left`, `right` or both for panes side by side, or
 *  `top`, `bottom` or both for panes above each other. With one side's settings, that pane has
 *  a size and the other pane takes the rest of the space. With both, each pane has a preferred
 *  size: when both fit, the pane without focus takes the space left over; when they do not, the
 *  panes overlap, and the one that was last clicked or focused is drawn on top. */
export interface SplitPaneProps extends WidgetProps {
    left?: SplitPaneSide;
    top?: SplitPaneSide;
    right?: SplitPaneSide;
    bottom?: SplitPaneSide;
    /** Props forwarded to the `m.Draggable` separator. Its `keyStep`, the pixels that an arrow
     *  key moves the separator, is 10 by default. */
    inSeparator?: FullDraggableProps;
    /** When both panes have settings, the pane drawn on top if they overlap, and whose size the
     *  separator changes: 0 (left or top) or 1 (right or bottom), in a holder that the caller
     *  controls, e.g. to bring a pane forward when it opens. Clicking or focusing a pane sets it.
     *  By default, the SplitPane holds it itself, starting with 1. */
    focused?: Holder<0 | 1>;
    /** Omits the container and renders only the panes and the separator, for a parent that is
     *  already a flex container in the right direction. Ignored when both panes have settings. */
    noContainer?: boolean;
    children: [ReactNode, ReactNode];
}

/** Where an adornment goes. The first word names the edge of a Scroller's visible area that it
 *  hugs; the second names the end of that edge where its stack starts, or `center` for a stack
 *  centered on the edge. Adornments with the same place stack along the edge in the order given,
 *  so two `top-right` adornments sit side by side, and two `right-top` ones above each other. */
export type AdornmentPlace =
    | 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'
    | 'left-top' | 'left-center' | 'left-bottom' | 'right-top' | 'right-center' | 'right-bottom';

/** A widget drawn over an edge of a Scroller's visible area, such as a title bar or a scroll bar. */
export interface ScrollerAdornment {
    at: AdornmentPlace;
    content: ReactNode;
    /** Identifies the adornment among the Scroller's adornments, as a React key does; by default,
     *  its index. */
    key?: string;
}

/** Props of a scrolling area with optional widgets over its edges. */
export interface ScrollerProps extends WidgetProps {
    children?: ReactNode;
    /** `'fill'` (the default) takes all the space it can get; `'fit'` is as big as its content
     *  until space runs out, and then scrolls. */
    sizing?: 'fill' | 'fit';
    /** Which ways the content scrolls (by default, `'both'`). With `'vertical'`, the content is as
     *  wide as the visible area, so that text in it wraps there (on React Native, text wraps only
     *  then), and with `'horizontal'`, it is as tall as the visible area. */
    direction?: 'both' | 'vertical' | 'horizontal';
    /** The horizontal scroll position, in pixels. */
    scrollX?: Holder<number>;
    /** The vertical scroll position, in pixels. */
    scrollY?: Holder<number>;
    /** Widgets drawn over the edges of the visible area (see `AdornmentPlace`). Each edge gets
     *  extra scroll room as thick as the adornments on it, so that they never hide content for
     *  good: e.g. a 25px title bar at the top lets the user scroll up 25px further. An
     *  `m.HScrollBar` or `m.VScrollBar` among them does not hide the platform's scroll bars; use
     *  `scrollBars="none"` for that. */
    adornments?: readonly ScrollerAdornment[];
    /** Which scroll bars to show: the platform's (the default), none, or `'stumpy'`, which is
     *  short for `'none'` plus two adornments after `adornments`: an `m.VScrollBar` at
     *  `right-bottom`, then an `m.HScrollBar` at `bottom-right`, so the vertical one keeps the
     *  corner. */
    scrollBars?: 'platform' | 'none' | 'stumpy';
    /** Space in pixels between adornments, and between two stacks that meet at a corner
     *  (default 4). */
    gap?: number;
}

/** Props of a scroll bar (`m.HScrollBar`, `m.VScrollBar`), usually an adornment of a Scroller. */
export interface ScrollBarProps extends WidgetProps {
    /** The scroll position in pixels; by default, the enclosing Scroller's. */
    value?: Holder<number>;
    /** The length in pixels of the content; by default, the enclosing Scroller's. */
    contentSize?: number;
    /** The length in pixels of the part of the content that is visible; by default, the
     *  enclosing Scroller's. */
    viewSize?: number;
}

/** Props of a GroupBox: a frame around its children, with a title in its top edge. */
export interface GroupBoxProps extends Omit<FlexProps, 'title'> {
    /** The title, which also names the group for screen readers. */
    title?: ReactNode;
}

/** Props of an Expander: a header that the user clicks to show or hide the children. */
export interface ExpanderProps extends Omit<FlexProps, 'title'> {
    /** What the header shows. */
    title: ReactNode;
    /** Whether the children are shown: a holder that the caller controls, or whether they are
     *  shown at first (default: false). */
    open?: Holder<boolean> | boolean;
}

/** Props of a Separator: a line between widgets, across a row or a column. */
export interface SeparatorProps extends WidgetProps {}

/** Props of `c.Grid`: a container that lays out its children in columns, as a CSS grid does, and
 *  stands in for HTML's `<table>`. Each child is a cell, placed in the next columns of the current
 *  row (it spans several if its own style has `gridColumn: 'span N'`), except that a `c.GridRow`
 *  takes a row of its own. Its style's `gridTemplateColumns` gives the columns
 *  (see docs/design/widgets.md); without it, the grid has as many `auto` columns as its widest
 *  GridRow. */
export interface GridProps extends WidgetProps {
    children?: ReactNode;
    /** The columns, such as `'120px 1fr auto'`: a shorthand for `style.gridTemplateColumns`. */
    columns?: string;
    /** Whether all of the children are rows, even components, which then render `c.GridRow`s; without
     *  it, a component other than `c.GridRow` is a cell. `<table>` sets it (see `@loyc/hydral/jsx`).
     *  Rows that components render don't count toward the number of columns, so specify `columns`. */
    rowsOnly?: boolean;
}

/** Props of `c.GridRow`, a row of a `c.Grid` whose children are its cells, in the grid's columns.
 *  Its style (background, borders, padding, events) applies to the whole row; its padding and
 *  borders inset its first and last cells. Style its cells with a rule such as
 *  `'& > *': { padding: 4 }`. */
export interface GridRowProps extends WidgetProps {
    children?: ReactNode;
}

export interface DraggableExtras {}
export interface SplitPaneExtras {}
export interface ScrollerExtras {}
export interface ScrollBarExtras {}
export interface GroupBoxExtras {}
export interface ExpanderExtras {}
export interface SeparatorExtras {}
export interface GridExtras {}
export interface GridRowExtras {}

export type FullDraggableProps = DraggableProps & DraggableExtras;
export type FullSplitPaneProps = SplitPaneProps & SplitPaneExtras;
export type FullScrollerProps = ScrollerProps & ScrollerExtras;
export type FullScrollBarProps = ScrollBarProps & ScrollBarExtras;
export type FullGroupBoxProps = GroupBoxProps & GroupBoxExtras;
export type FullExpanderProps = ExpanderProps & ExpanderExtras;
export type FullSeparatorProps = SeparatorProps & SeparatorExtras;
export type FullGridProps = GridProps & GridExtras;
export type FullGridRowProps = GridRowProps & GridRowExtras;
