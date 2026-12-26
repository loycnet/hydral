import {
    Align, Display, Edge, FlexDirection, Justify, loadYoga, MeasureMode, Overflow, PositionType, Wrap,
    type Config, type Node as YogaNode, type Yoga,
} from 'yoga-layout/load';

import { CellHeight, CellWidth, type HostNode } from './nodes.js';
import { getDirection, quantize } from './quantize.js';
import {
    collectTextPieces, getBoxChildren, getInlineBoxes, getLinesWidth, getShownBoxes, getTextLineOffset, layoutText,
    type InlineBox, type TextLine,
} from './text.js';

// Lays out a host tree with Yoga, in cells: `quantize` first turns the pixel lengths of edges into
// cells, then each box and outermost text gets a Yoga node with those cells, outermost texts measure
// their wrapped lines (laying out the boxes in them, each a Yoga tree of its own, as they do), and
// the result leaves every node's position on the screen in `x` and `y`.
// Yoga runs as WebAssembly, which loads asynchronously, once per process.

let yoga: Yoga | undefined;
let config: Config | undefined;
let loading: Promise<void> | undefined;

/** Loads Yoga, which layout needs; `renderTui` waits for it. */
export function loadLayoutEngine(): Promise<void> {
    return loading ??= loadYoga().then(loaded => {
        yoga = loaded;
        config = loaded.Config.create();
        // Round every position and size to whole cells
        config.setPointScaleFactor(1);
    });
}

/** Lays out a tree (the page or a layer) whose root is `width` by `height` cells, or as big as its
 *  content where those are undefined. `left` and `top` place the root on the screen. Returns the
 *  nodes whose area changed and that want to know (`onLayout`). */
export function layOut(root: HostNode, width: number | undefined, height: number | undefined, left = 0, top = 0)
    : HostNode[] {
    if (!yoga)
        throw new Error('@loyc/hydral-tui: layout needs Yoga; call renderTui, which loads it, before rendering');
    quantize(root);
    syncYoga(root);
    root.yoga!.calculateLayout(width, height);
    const changed: HostNode[] = [];
    place(root, left, top, changed, true);
    return changed;
}

/** Detaches a node's Yoga node from its parent's, before the node moves or leaves, and those of the
 *  absolute boxes in a text, which belong to the box around the paragraph (see `getBoxChildren`). */
export function unlinkYoga(node: HostNode): void {
    if (node.type === 'text') {
        for (const child of node.children)
            unlinkYoga(child);
    }
    const parent = node.parent?.type === 'text' ? node.parent.getParagraph().parent : node.parent;
    if (parent?.yoga && node.yoga) {
        const index = parent.yogaChildren.indexOf(node.yoga);
        if (index >= 0) {
            parent.yoga.removeChild(node.yoga);
            parent.yogaChildren.splice(index, 1);
        }
    }
}

/** Frees the Yoga nodes of a subtree that left the host tree. */
export function freeYoga(node: HostNode): void {
    unlinkYoga(node);
    forget(node);

    function forget(n: HostNode) {
        for (const child of n.children)
            forget(child);
        if (n.yoga) {
            // Its children were freed already, and detached from it by being freed
            for (const child of n.yogaChildren)
                n.yoga.removeChild(child);
            n.yoga.free();
            n.yoga = undefined;
            n.yogaChildren = [];
        }
    }
}

/** Marks an outermost text's measurements stale after its text or style changed. */
export function markTextDirty(node: HostNode): void {
    const paragraph = node.getParagraph();
    paragraph.lines = undefined;
    paragraph.yoga?.markDirty();
}

/** Gets the nodes whose Yoga nodes are children of this node's. */
function getYogaChildren(node: HostNode): HostNode[] {
    return node.type === 'text' ? [] : getBoxChildren(node);
}

function syncYoga(node: HostNode): void {
    if (!node.yoga) {
        node.yoga = yoga!.Node.create(config!);
        if (node.type === 'text')
            node.yoga.setMeasureFunc((width, widthMode) => measureText(node, width, widthMode));
    }
    applyStyle(node, node.yoga);
    if (node.type === 'text') {
        for (const box of getShownBoxes(node))
            quantize(box);
        for (const box of getInlineBoxes(node)) {
            syncYoga(box);
            // Yoga does not tell the paragraph, since the box is not its Yoga node's child
            if (box.yoga!.isDirty())
                markTextDirty(node);
        }
    }
    const children = getYogaChildren(node);
    for (const child of children)
        syncYoga(child);
    const wanted = children.map(c => c.yoga!);
    if (wanted.length !== node.yogaChildren.length || wanted.some((y, i) => y !== node.yogaChildren[i])) {
        for (const child of node.yogaChildren)
            node.yoga.removeChild(child);
        wanted.forEach((child, i) => node.yoga!.insertChild(child, i));
        node.yogaChildren = wanted;
    }
}

function measureText(node: HostNode, width: number, widthMode: MeasureMode) {
    const max = widthMode === MeasureMode.Undefined || !Number.isFinite(width) ? Infinity : Math.floor(width);
    const lines = getTextLines(node, max);
    return { width: getLinesWidth(lines), height: lines.reduce((sum, line) => sum + line.height, 0) };
}

/** Gets the lines of an outermost text laid out `width` cells wide, from the cache if it can. */
export function getTextLines(node: HostNode, width: number) {
    if (node.lines?.width === width)
        return node.lines.lines;
    const noWrap = node.style.whiteSpace === 'nowrap' || node.style.whiteSpace === 'pre';
    const lines = layoutText(collectTextPieces(node, box => layOutInlineBox(box, width)), width, noWrap,
                             noWrap && node.style.textOverflow === 'ellipsis');
    node.lines = { width, lines };
    return lines;
}

/** Gets the lines of an outermost text with their places on the screen: `x` and `y` are where a
 *  line starts, in its last row, which holds its text. */
export function* getPlacedLines(node: HostNode): Generator<TextLine & { x: number; y: number }> {
    const box = node.getContentBox();
    let y = box.y - 1;
    for (const line of getTextLines(node, box.width)) {
        y += line.height;
        yield { ...line, x: box.x + getTextLineOffset(line, box.width, node.style.textAlign), y };
    }
}

/** Lays out a box that flows in text: as wide as its content, but no wider than a line of
 *  `maxWidth` cells unless its style says so. */
function layOutInlineBox(node: HostNode, maxWidth: number): InlineBox {
    const y = node.yoga!;
    const getSize = (size: number, start: Edge, end: Edge) =>
        Math.max(0, Math.round(size + y.getComputedMargin(start) + y.getComputedMargin(end)));
    const getWidth = () => getSize(y.getComputedWidth(), Edge.Left, Edge.Right);
    y.calculateLayout(undefined, undefined);
    if (Number.isFinite(maxWidth) && (isPercent(node.style.width) || getWidth() > maxWidth))
        y.calculateLayout(maxWidth, undefined);
    return { node, width: getWidth(), height: getSize(y.getComputedHeight(), Edge.Top, Edge.Bottom) };
}

/** Sets a Yoga node's style from the host node's style, with edges in the quantizer's cells. */
function applyStyle(node: HostNode, y: YogaNode): void {
    const s = node.style, cells = node.cells;
    const isBlock = s.display === 'block';
    y.setDisplay(s.display === 'none' || node.hidden ? Display.None : Display.Flex);
    y.setFlexDirection(flexDirections[getDirection(node)] ?? FlexDirection.Column);
    y.setFlexWrap(isBlock ? Wrap.NoWrap : wraps[String(s.flexWrap)] ?? Wrap.NoWrap);
    y.setJustifyContent(isBlock ? Justify.FlexStart : justifies[String(s.justifyContent)] ?? Justify.FlexStart);
    y.setAlignItems(isBlock || node.type === 'root' ? Align.Stretch : aligns[String(s.alignItems)] ?? Align.Stretch);
    y.setAlignContent(isBlock ? Align.FlexStart : aligns[String(s.alignContent)] ?? Align.FlexStart);
    y.setAlignSelf(aligns[String(s.alignSelf)] ?? Align.Auto);
    y.setFlexGrow(toNumber(s.flexGrow, 0));
    y.setFlexShrink(toNumber(s.flexShrink, 0));
    // A box without content gets its size from the quantizer's cells, even along a flex basis
    const isContentless = cells.contentwidth !== undefined || cells.contentheight !== undefined;
    const isInRow = !!node.parent && getDirection(node.parent).startsWith('row');
    y.setFlexBasis(isContentless ? 'auto' : toLength(s.flexBasis, isInRow ? CellWidth : CellHeight, 'auto'));
    y.setPositionType(s.position === 'absolute' ? PositionType.Absolute : PositionType.Relative);
    y.setOverflow(s.overflow === 'hidden' || s.overflow === 'clip' ? Overflow.Hidden
                  : s.overflow === 'scroll' ? Overflow.Scroll : Overflow.Visible);
    y.setAspectRatio(typeof s.aspectRatio === 'number' ? s.aspectRatio * CellHeight / CellWidth : undefined);
    for (const [name, edge, unit] of sides) {
        const margin = s['margin' + name];
        const gap = cells['gap' + name] ?? 0;
        y.setMargin(edge, margin === 'auto' ? 'auto' : isPercent(margin) ? margin : (cells['margin' + name] ?? 0) + gap);
        y.setBorder(edge, cells[`border${name}Width`] ?? 0);
        const padding = s['padding' + name];
        y.setPadding(edge, isPercent(padding) ? padding : cells['padding' + name] ?? 0);
        const position = toLength(s[name.toLowerCase()], unit, undefined);
        y.setPosition(edge, position === 'auto' ? undefined : position);
    }
    for (const [name, unit, axis] of [['width', CellWidth, 'Left'], ['height', CellHeight, 'Top']] as const) {
        const content = cells['content' + name];
        if (content !== undefined) {
            // A box without content: its size is its edges and the cells the quantizer gave it
            const end = axis === 'Left' ? 'Right' : 'Bottom';
            const total = content + (cells[`border${axis}Width`] ?? 0) + (cells[`border${end}Width`] ?? 0)
                + (cells['padding' + axis] ?? 0) + (cells['padding' + end] ?? 0);
            setSize(y, name, total);
        } else
            setSize(y, name, toLength(s[name], unit, 'auto'));
        setMinSize(y, name, toLength(s['min' + capitalize(name)], unit, undefined));
        setMaxSize(y, name, s['max' + capitalize(name)] === 'none' ? undefined : toLength(s['max' + capitalize(name)], unit, undefined));
    }
}

/** Sets every node's position on the screen from Yoga's layout, offset by scrolling, and lists the
 *  nodes with `onLayout` whose area changed. The root goes exactly at (x, y). */
function place(node: HostNode, x: number, y: number, changed: HostNode[], isRoot = false): void {
    node.isTextOverflowHidden = false;
    const layout = node.yoga!;
    node.x = x + (isRoot ? 0 : layout.getComputedLeft());
    node.y = y + (isRoot ? 0 : layout.getComputedTop());
    node.width = layout.getComputedWidth();
    node.height = layout.getComputedHeight();
    if (node.props.onLayout) {
        const key = `${node.x},${node.y},${node.width},${node.height}`;
        if (key !== node.reportedArea) {
            node.reportedArea = key;
            changed.push(node);
        }
    }
    const scrollX = Math.round((node.props.scrollLeft ?? 0) / CellWidth);
    const scrollY = Math.round((node.props.scrollTop ?? 0) / CellHeight);
    for (const child of getYogaChildren(node))
        place(child, node.x - scrollX, node.y - scrollY, changed);
    if (node.type === 'text' && getInlineBoxes(node).length) {
        for (const line of getPlacedLines(node)) {
            for (const { x: partX, piece: { box }, isTruncated } of line.parts) {
                if (box) {
                    place(box.node, line.x + partX, line.y + 1 - box.height, changed);
                    box.node.isTextOverflowHidden = !!isTruncated;
                }
            }
        }
    }
}

type Length = number | 'auto' | `${number}%` | undefined;

/** Converts a style length to cells (pixels divided by `unit` and rounded), keeping percentages. */
function toLength(value: unknown, unit: number, otherwise: Length): Length {
    if (typeof value === 'number')
        return Math.round(value / unit);
    if (isPercent(value))
        return value;
    return otherwise;
}

function isPercent(value: unknown): value is `${number}%` {
    return typeof value === 'string' && value.endsWith('%');
}

function toNumber(value: unknown, otherwise: number): number {
    return typeof value === 'number' ? value : typeof value === 'string' && value !== '' && !isNaN(Number(value))
        ? Number(value) : otherwise;
}

function setSize(y: YogaNode, name: 'width' | 'height', value: Length): void {
    if (name === 'width')
        y.setWidth(value);
    else
        y.setHeight(value);
}

function setMinSize(y: YogaNode, name: 'width' | 'height', value: Length): void {
    const v = value === 'auto' ? undefined : value;
    if (name === 'width')
        y.setMinWidth(v);
    else
        y.setMinHeight(v);
}

function setMaxSize(y: YogaNode, name: 'width' | 'height', value: Length): void {
    const v = value === 'auto' ? undefined : value;
    if (name === 'width')
        y.setMaxWidth(v);
    else
        y.setMaxHeight(v);
}

function capitalize(text: string): string {
    return text[0].toUpperCase() + text.slice(1);
}

const sides = [['Top', Edge.Top, CellHeight], ['Right', Edge.Right, CellWidth], ['Bottom', Edge.Bottom, CellHeight],
               ['Left', Edge.Left, CellWidth]] as const;
const flexDirections: Record<string, FlexDirection> = {
    row: FlexDirection.Row, 'row-reverse': FlexDirection.RowReverse, column: FlexDirection.Column,
    'column-reverse': FlexDirection.ColumnReverse,
};
const wraps: Record<string, Wrap> = { nowrap: Wrap.NoWrap, wrap: Wrap.Wrap, 'wrap-reverse': Wrap.WrapReverse };
const justifies: Record<string, Justify> = {
    'flex-start': Justify.FlexStart, start: Justify.FlexStart, center: Justify.Center, 'flex-end': Justify.FlexEnd,
    end: Justify.FlexEnd, 'space-between': Justify.SpaceBetween, 'space-around': Justify.SpaceAround,
    'space-evenly': Justify.SpaceEvenly,
};
const aligns: Record<string, Align> = {
    auto: Align.Auto, 'flex-start': Align.FlexStart, start: Align.FlexStart, center: Align.Center,
    'flex-end': Align.FlexEnd, end: Align.FlexEnd, stretch: Align.Stretch, baseline: Align.Baseline,
    'space-between': Align.SpaceBetween, 'space-around': Align.SpaceAround, 'space-evenly': Align.SpaceEvenly,
};
