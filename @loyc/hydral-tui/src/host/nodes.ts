import type { ComputedValue } from '@loyc/hydral/css';
import type { Insets, PointOrRect } from '@loyc/hydral';
import type {
    ElementAccessibilityProps, ElementEventProps, Measurable, PointerCaptureTarget,
} from '@loyc/hydral/react';
import type { ReactNode, Ref } from 'react';
import type { Node as YogaNode } from 'yoga-layout/load';

import { CellHeight, CellWidth } from '../cells/displayList.js';
import type { Drawing } from './drawing.js';
import type { SvgElement } from './svgMarkup.js';
import type { TextLine } from './text.js';

export { CellHeight, CellWidth };

// The nodes of the terminal head's host tree: what React creates for <Box>, <Text>, <Surface> and
// <Shape>, as React DOM creates DOM elements. Each box and outermost text has a Yoga node for layout; layout leaves each
// node's position and size on the screen, in cells. Refs to them offer a little of the DOM's API
// (`focus()`, `getBoundingClientRect()`, pointer capture), in layout pixels.

/** A style for a host node: computed styles from the style engine (lengths in pixels, colors as
 *  numbers 0xTTRRGGBB), or hand-written values (also CSS colors as strings). */
export type HostStyle = { readonly [property: string]: ComputedValue | undefined };

/** The props of the host components. */
export interface HostProps extends ElementEventProps, ElementAccessibilityProps {
    style?: HostStyle;
    id?: string;
    children?: ReactNode;
    ref?: Ref<HostNode>;
    /** As in the DOM: positive values come first in ascending order, then 0 in tree order;
     *  -1 lets only code and clicks focus the node. */
    tabIndex?: number;
    autoFocus?: boolean;
    /** Receives keys when nothing has focus; the nearest such node to the page or top modal's
     *  root wins. Scroller marks its viewport so arrows scroll before Tab reaches a widget. */
    defaultKeyTarget?: boolean;
    /** Draws the box above the page (by `zIndex`, then mount order), positioned by its style's
     *  `left` and `top` on the screen: 'popup', or 'modal', which also darkens what is below it and
     *  keeps the Tab key's focus inside it. */
    layer?: 'popup' | 'modal';
    /** Where the terminal's cursor shows while this node has the focus: a cell of its content box,
     *  counted from 0. */
    caret?: { x: number; y: number };
    /** Scrolls the content by this many layout pixels (rounded to whole cells), with
     *  `overflow: 'hidden'` hiding what goes outside the box. */
    scrollTop?: number;
    scrollLeft?: number;
    /** The room, in layout pixels (whole cells), that pointer mode reserves at each edge when an
     *  arrow scrolls a stop into view. Scroller sets this on its viewport to its CSS scroll padding
     *  plus the room occupied by adornments. */
    scrollPadding?: Insets;
    /** Called with text pasted while this node or a descendant has the focus. */
    onPaste?(text: string): void;
    /** Makes a Text (and the text nested in it) a hyperlink to this URL (OSC 8), which terminals
     *  that support it open on a click (Ctrl+click in some) while mouse reporting is off (F12). */
    href?: string;
    /** Makes the node a stop of pointer mode, which its arrow keys jump to (see `pickEvents`), as
     *  focusable nodes are; false keeps it and the focusable nodes inside it from being stops. */
    pointerTarget?: boolean;
    /** For a Surface or a Shape: the SVG element that it stands for. */
    svg?: SvgElement;
    /** Called after layout when the node's area on the screen changed, in layout pixels. */
    onLayout?(area: Required<PointOrRect>): void;
}

/** What a host node needs of the session it belongs to. */
export interface NodeOwner {
    /** The node with the focus, if any. */
    readonly focused: HostNode | undefined;
    focus(node: HostNode): void;
    blur(node: HostNode): void;
    capturePointer(node: HostNode, pointerId: number): void;
    releasePointer(node: HostNode, pointerId: number): void;
    hasPointerCapture(node: HostNode, pointerId: number): boolean;
    /** Sends a click to a node and its ancestors, as `HTMLElement.click()` does. */
    click(node: HostNode): void;
    /** Called when React changes a node's style, with the style it had. */
    onStyleChanged(node: HostNode, oldStyle: HostStyle): void;
    /** Called after React changes the host tree, before layout effects run. */
    afterCommit(): void;
    /** Paints again soon. */
    scheduleFrame(): void;
}

/** A `shape` is an element inside a drawing, which layout ignores. */
export type HostType = 'root' | 'box' | 'text' | 'raw' | 'shape';

const emptyStyle: HostStyle = {};

export class HostNode implements Measurable, PointerCaptureTarget {
    parent: HostNode | undefined;
    readonly children: HostNode[] = [];
    /** Set on the root node only. */
    owner: NodeOwner | undefined;
    yoga: YogaNode | undefined;
    /** The Yoga nodes of the children, in Yoga's order. */
    yogaChildren: YogaNode[] = [];
    /** Position and size on the screen, in cells, after layout and scrolling. */
    x = 0;
    y = 0;
    width = 0;
    height = 0;
    /** Lengths in cells that the quantizer chose: `marginTop`, `borderTopWidth`, `paddingTop`,
     *  `gapTop` (space before the node from its container's gap)... */
    cells: Record<string, number> = {};
    /** The lines of an outermost text, as laid out for `lines.width` cells. */
    lines: { width: number; lines: TextLine[] } | undefined;
    /** What a Surface shows: the shapes in it. */
    drawing: Drawing | undefined;
    hidden = false;
    /** Whether this inline box was excluded by its paragraph's ellipsis during layout. */
    isTextOverflowHidden = false;
    /** The style to show instead of `props.style` while the node is in transition to that. */
    transitionStyle: HostStyle | undefined;
    /** The area reported to `onLayout` last. */
    reportedArea: string | undefined;

    /** `isBareText` marks the text node that the reconciler puts around a string whose parent is a
     *  box, and styles as the box's text. */
    constructor(readonly type: HostType, public props: HostProps, public text = '', readonly isBareText = false) {}

    get style(): HostStyle {
        return this.transitionStyle ?? this.props.style ?? emptyStyle;
    }

    /** Whether this text node is inside another text (a span of a paragraph). */
    get isNestedText(): boolean {
        return this.type === 'text' && this.parent?.type === 'text';
    }

    /** Whether the node hides what the boxes in it draw outside it: with `overflow`, or in a text
     *  that ends lines in "…", which hides the boxes that do not fit. */
    get isClipping(): boolean {
        const { overflow, textOverflow } = this.style;
        return (overflow !== undefined && overflow !== 'visible')
            || (this.type === 'text' && textOverflow === 'ellipsis');
    }

    getOwner(): NodeOwner | undefined {
        let node: HostNode = this;
        while (node.parent)
            node = node.parent;
        return node.owner;
    }

    /** Whether layout gives the node a place on the screen: it is not a string, nor in a drawing. */
    get isLaidOut(): boolean {
        return this.type !== 'raw' && this.type !== 'shape';
    }

    /** Gets the drawing that this node is in or shows, if any. */
    getDrawing(): Drawing | undefined {
        return this.isLaidOut ? this.drawing : this.parent?.getDrawing();
    }

    /** The node's area in layout pixels, as in the DOM. Nested text reports its paragraph's area, and a
     *  shape the area where it shows (empty if it does not). */
    getBoundingClientRect() {
        const node = this.type === 'raw' || this.isNestedText ? this.getParagraph() : this;
        const { x, y, width, height } = this.type === 'shape'
            ? this.getDrawing()?.getArea(this) ?? { x: 0, y: 0, width: 0, height: 0 }
            : { x: node.x * CellWidth, y: node.y * CellHeight, width: node.width * CellWidth,
                height: node.height * CellHeight };
        return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height };
    }

    /** The outermost text around a nested text or a string, or the node itself. */
    getParagraph(): HostNode {
        let node: HostNode = this;
        while (node.parent && (node.type === 'raw' || node.isNestedText))
            node = node.parent;
        return node;
    }

    focus(): void {
        this.getOwner()?.focus(this);
    }

    /** Whether this node has the focus (as `document.activeElement === element`). */
    isFocused(): boolean {
        return this.getOwner()?.focused === this;
    }

    blur(): void {
        this.getOwner()?.blur(this);
    }

    /** Clicks the node, as a press of Enter or Space on a button does (`HTMLElement.click()`). */
    click(): void {
        this.getOwner()?.click(this);
    }

    contains(other: HostNode | null | undefined): boolean {
        for (let node = other; node; node = node.parent) {
            if (node === this)
                return true;
        }
        return false;
    }

    setPointerCapture(pointerId: number): void {
        this.getOwner()?.capturePointer(this, pointerId);
    }

    releasePointerCapture(pointerId: number): void {
        this.getOwner()?.releasePointer(this, pointerId);
    }

    hasPointerCapture(pointerId: number): boolean {
        return this.getOwner()?.hasPointerCapture(this, pointerId) ?? false;
    }

    /** Whether the node and its ancestors are shown: not hidden by display, Suspense or an ellipsis. */
    isShown(): boolean {
        for (let node: HostNode | undefined = this; node; node = node.parent) {
            if (node.hidden || node.isTextOverflowHidden || node.style.display === 'none')
                return false;
        }
        return true;
    }

    /** The node's content box on the screen, in cells: inside its borders and padding. */
    getContentBox() {
        const c = this.cells;
        const left = (c.borderLeftWidth ?? 0) + (c.paddingLeft ?? 0), top = (c.borderTopWidth ?? 0) + (c.paddingTop ?? 0);
        return {
            x: this.x + left, y: this.y + top,
            width: Math.max(0, this.width - left - (c.borderRightWidth ?? 0) - (c.paddingRight ?? 0)),
            height: Math.max(0, this.height - top - (c.borderBottomWidth ?? 0) - (c.paddingBottom ?? 0)),
        };
    }
}
