import { toRgba } from '../ansi/colors.js';
import { cellHeight, cellWidth, type HostNode } from './nodes.js';

// Turns the pixel lengths of margins, borders, paddings and gaps into whole cells, before Yoga
// lays out the host tree in cells (docs/design/tui-head.md, S4). Between one row (or column) of
// content and the next lies a *run* of edges: the end edges of the box before, its container's
// gap, the start edges of the box after, and the edges of any containers that the run enters or
// leaves on the way. Each run is rounded as a whole, and its cells go to the edges that most need
// to be seen:
//
// - Q1: the run's pixels round to whole cells, halves up; a run with a visible border gets at least
//   one cell, since a border that has none cannot be drawn as a line.
// - Q2: cells go first to borders (two borders on either side of a margin may share a cell, which
//   the margin then overlaps by -1, so that the painter joins them), then to boxes without content
//   that show a background (a separator), then to padding that shows a background, then to the rest
//   in proportion to their pixels.
// - Q3: where a run splits, because it enters a container whose children sit side by side, what
//   comes before the split is rounded first, and the leftover pixels carry into each branch.
// - Negative margins round on their own, so that a box can move up over a label by a whole row.
// - In a block (`display: block`), the margins between two children collapse first, as in CSS.
//
// An outline joins its box's run too, but gets no cells: its pixels (width and offset) only add to
// what its side brings to the run (`HostNode.edgePixels`), by which the painter decides who owns a
// cell that two edges want (S4.2). Two paddings that would be drawn as half blocks, with only
// margins between them, share a cell when the run is too short for both, each taking half of it.

interface Axis {
    /** 'Top' or 'Left' */
    start: string;
    end: string;
    /** Pixels per cell. */
    unit: number;
    /** The gap between children that stack along this axis. */
    gap: 'rowGap' | 'columnGap';
    size: 'height' | 'width';
    /** Whether a container's children follow each other along this axis. */
    isStacking(node: HostNode): boolean;
}

type EdgeKind = 'border' | 'solid' | 'fill' | 'plain' | 'negative' | 'outline';

interface Edge {
    node: HostNode;
    /** The `HostNode.cells` key that receives the edge's cells. */
    key: string;
    px: number;
    kind: EdgeKind;
    cells: number;
    /** The side of `node` ('Top', 'Left'...) that the edge is part of; undefined for a gap or the
     *  size of a box without content. */
    side?: string;
}

interface Run {
    edges: Edge[];
    /** Pixels left over from rounding the run before a split (Q3). */
    carry: number;
}

const vertical: Axis = {
    start: 'Top', end: 'Bottom', unit: cellHeight, gap: 'rowGap', size: 'height',
    isStacking: node => getDirection(node).startsWith('column'),
};
const horizontal: Axis = {
    start: 'Left', end: 'Right', unit: cellWidth, gap: 'columnGap', size: 'width',
    isStacking: node => getDirection(node).startsWith('row'),
};

/** Chooses the cells of every edge in the tree under `root` (including `root`'s own edges),
 *  storing them in each node's `cells`. Layers (popups) are separate trees: quantize each. */
export function quantize(root: HostNode): void {
    clearCells(root);
    for (const axis of [vertical, horizontal])
        flush(walk(root, axis, newRun(0)), axis);
}

function clearCells(node: HostNode): void {
    node.cells = {};
    node.edgePixels = {};
    for (const child of node.children) {
        if (child.type !== 'raw' && !child.props.layer)
            clearCells(child);
    }
}

/** Adds a node's edges along an axis to `run`, flushing it where content interrupts it. Returns the
 *  run that continues after the node. */
function walk(node: HostNode, axis: Axis, run: Run): Run {
    if (node.hidden || node.style.display === 'none')
        return run;
    run.edges.push(...getEdges(node, axis, true));
    if (node.type === 'text') {
        flush(run, axis);
        run = newRun(0);
    } else {
        const isClipping = node.style.overflow !== undefined && node.style.overflow !== 'visible';
        if (isClipping) {
            // What scrolls inside is separate from what is outside
            flush(run, axis);
            run = newRun(0);
        }
        run = walkChildren(node, axis, run);
        if (isClipping) {
            flush(run, axis);
            run = newRun(0);
        }
    }
    run.edges.push(...getEdges(node, axis, false));
    return run;
}

function walkChildren(node: HostNode, axis: Axis, run: Run): Run {
    const children = node.children.filter(isLaidOut);
    for (const child of children.filter(c => c.style.position === 'absolute'))
        flush(walk(child, axis, newRun(0)), axis);
    const inFlow = children.filter(c => c.style.position !== 'absolute');
    if (!inFlow.length) {
        const size = getContentlessSize(node, axis.size);
        if (size !== undefined && node.type !== 'root') {
            // A box without content, such as a separator: its size (inside its edges) is an edge
            const px = Math.max(0, size - getEdgePixels(node, axis));
            run.edges.push({ node, key: 'content' + axis.size, px, kind: hasBackground(node) ? 'solid' : 'plain', cells: 0 });
        } else {
            flush(run, axis);
            run = newRun(0);
        }
    } else if (axis.isStacking(node) || inFlow.length === 1) {
        // (A container with one child does not split the run, whichever way it runs)
        const ordered = getDirection(node).endsWith('reverse') ? [...inFlow].reverse() : inFlow;
        const isBlock = node.style.display === 'block';
        const gap = isBlock ? 0 : toPixels(node.style[axis.gap]);
        ordered.forEach((child, i) => {
            if (i > 0 && gap)
                run.edges.push({ node: child, key: 'gap' + axis.start, px: gap, kind: 'plain', cells: 0 });
            if (i > 0 && isBlock && axis === vertical)
                collapseMargins(run, child);
            run = walk(child, axis, run);
        });
    } else {
        const carry = flush(run, axis);
        for (const child of inFlow)
            flush(walk(child, axis, newRun(carry)), axis);
        run = newRun(0);
    }
    return run;
}

/** Collapses the bottom margin of the block that ends the run with the top margin of the `next`
 *  block, as CSS does: the bottom margin shrinks so that the two add up to the larger. */
function collapseMargins(run: Run, next: HostNode): void {
    const ends = run.edges.filter(e => e.kind !== 'outline');
    const last = ends[ends.length - 1], top = next.style.marginTop;
    if (last?.key === 'marginBottom' && last.px > 0 && typeof top === 'number' && top > 0)
        last.px = Math.max(0, last.px - top);
}

/** Gives the run's edges their cells (Q1, Q2); returns the pixels left over (Q3). */
function flush(run: Run, axis: Axis): number {
    const { edges } = run, unit = axis.unit;
    let total = run.carry, negativeCells = 0;
    for (const edge of edges) {
        if (edge.kind !== 'outline')
            total += edge.px;
        if (edge.kind === 'negative') {
            edge.cells = Math.round(edge.px / unit);
            negativeCells += edge.cells;
        }
    }
    const rounded = Math.floor(total / unit + 0.5);
    const borders = edges.filter(e => e.kind === 'border' || e.kind === 'solid');
    const shareable = findShareableMargins(edges, e => e.kind === 'border', e => e.kind === 'solid');
    let available = Math.max(rounded - negativeCells, borders.length - shareable.length);
    for (const edge of borders)
        edge.cells = 1;
    available -= borders.length;
    // Too few cells for every border: borders on either side of a margin share one
    for (const margin of shareable) {
        if (available >= 0)
            break;
        margin.cells = -1;
        available++;
    }
    for (const edge of borders.filter(e => e.kind === 'solid').sort(byPixels)) {
        const extra = Math.min(available, Math.max(1, Math.round(edge.px / unit)) - 1);
        edge.cells += extra;
        available -= extra;
    }
    const fills = edges.filter(e => e.kind === 'fill').sort(byPixels);
    // Too few cells for every padding with a background: two half blocks on either side of a margin
    // share one
    const wanted = fills.reduce((sum, e) => sum + getWantedCells(e, unit), 0);
    const isHalf = (e: Edge) => e.kind === 'fill' && e.px < unit * 0.75;
    const halfMargins = findShareableMargins(edges, isHalf, e => !isMargin(e) && e.kind !== 'outline',
                                             (before, after) => before.side === axis.end && after.side === axis.start);
    for (const margin of halfMargins) {
        if (available >= wanted)
            break;
        margin.cells--;
        available++;
    }
    for (const edge of fills) {
        edge.cells = Math.min(available, getWantedCells(edge, unit));
        available -= edge.cells;
    }
    giveInProportion(edges.filter(e => e.kind === 'plain' && e.cells === 0 && e.px > 0), available);
    for (const edge of edges) {
        if (edge.side)
            edge.node.edgePixels[edge.side] = (edge.node.edgePixels[edge.side] ?? 0) + edge.px;
        if (edge.kind !== 'outline')
            edge.node.cells[edge.key] = (edge.node.cells[edge.key] ?? 0) + edge.cells;
    }
    run.edges = [];
    return Math.max(-unit / 2, Math.min(unit / 2, total - rounded * unit));
}

/** Finds margins and gaps between consecutive `isSharer` edges, with no intervening `isBlocker`
 *  edge. `canShare`, if given, also checks whether the two edges can share with each other. */
function findShareableMargins(edges: readonly Edge[], isSharer: (edge: Edge) => boolean,
                              isBlocker: (edge: Edge) => boolean,
                              canShare?: (before: Edge, after: Edge) => boolean): Edge[] {
    const margins: Edge[] = [];
    let candidate: Edge | undefined, before: Edge | undefined;
    for (const edge of edges) {
        if (isSharer(edge)) {
            if (candidate && before && (!canShare || canShare(before, edge)))
                margins.push(candidate);
            candidate = undefined;
            before = edge;
        } else if (isBlocker(edge)) {
            before = undefined;
            candidate = undefined;
        } else if (before && !candidate && isMargin(edge))
            candidate = edge;
    }
    return margins;
}

function isMargin(edge: Edge): boolean {
    return edge.kind === 'plain' && /^(margin|gap)/.test(edge.key);
}

/** Gets the cells that a padding with a background wants: at least one. */
function getWantedCells(edge: Edge, unit: number): number {
    return Math.max(1, Math.round(edge.px / unit));
}

/** Shares `cells` among edges in proportion to their pixels (largest remainders first). */
function giveInProportion(edges: Edge[], cells: number): void {
    const total = edges.reduce((sum, e) => sum + e.px, 0);
    if (cells <= 0 || total <= 0)
        return;
    const shares = edges.map(e => e.px / total * cells);
    edges.forEach((e, i) => e.cells = Math.floor(shares[i]));
    let left = cells - edges.reduce((sum, e) => sum + e.cells, 0);
    const order = edges.map((_, i) => i).sort((a, b) => (shares[b] % 1) - (shares[a] % 1));
    for (const i of order) {
        if (left-- <= 0)
            break;
        edges[i].cells++;
    }
}

/** Gets a node's outline, margin, border and padding at its start (outside in) or end (inside out). */
function getEdges(node: HostNode, axis: Axis, isStart: boolean): Edge[] {
    const side = isStart ? axis.start : axis.end, s = node.style;
    const edges: Edge[] = [];
    const add = (key: string, px: number, kind: EdgeKind) => edges.push({ node, key, px, kind, cells: 0, side });
    if (s.outlineStyle && s.outlineStyle !== 'none' && typeof s.outlineWidth === 'number' && s.outlineWidth > 0)
        add('outline', s.outlineWidth + toPixels(s.outlineOffset), 'outline');
    const margin = s['margin' + side];
    if (typeof margin === 'number' && margin !== 0)
        add('margin' + side, margin, margin < 0 ? 'negative' : 'plain');
    else if (margin === undefined || margin === 0)
        add('margin' + side, 0, 'plain');
    const border = getBorderPixels(node, side);
    if (border)
        add(`border${side}Width`, border, isBorderVisible(node, side) ? 'border' : 'plain');
    const padding = s['padding' + side];
    if (typeof padding === 'number' && padding > 0)
        add('padding' + side, padding, hasBackground(node) ? 'fill' : 'plain');
    if (!isStart)
        edges.reverse();
    return edges;
}

function getEdgePixels(node: HostNode, axis: Axis): number {
    let px = 0;
    for (const side of [axis.start, axis.end])
        px += getBorderPixels(node, side) + Math.max(0, toPixels(node.style['padding' + side]));
    return px;
}

/** Gets the width of a border in pixels: 0 if its style is `none`. */
export function getBorderPixels(node: HostNode, side: string): number {
    const width = node.style[`border${side}Width`], style = node.style[`border${side}Style`];
    return typeof width === 'number' && width > 0 && style !== undefined && style !== 'none' && style !== 'hidden'
        ? width : 0;
}

/** Gets the size in pixels of a box without content along an axis: its flex basis if its container
 *  stacks its children along that axis (as `flex: '0 0 1px'` sizes a separator in a row or a
 *  column), else its width or height. */
export function getContentlessSize(node: HostNode, size: 'width' | 'height'): number | undefined {
    const axis = size === 'width' ? horizontal : vertical;
    const basis = node.style.flexBasis;
    const value = typeof basis === 'number' && node.parent && axis.isStacking(node.parent) ? basis : node.style[size];
    return typeof value === 'number' ? value : undefined;
}

export function isBorderVisible(node: HostNode, side: string): boolean {
    const color = toRgba(node.style[`border${side}Color`] ?? node.style.color);
    return !color || color.a > 0;
}

export function hasBackground(node: HostNode): boolean {
    const color = toRgba(node.style.backgroundColor);
    return !!color && color.a > 0;
}

/** Gets the way a container lays out its children: a block or the root stacks them in a column. */
export function getDirection(node: HostNode): string {
    return node.style.display === 'block' || node.type === 'root' ? 'column' : String(node.style.flexDirection ?? 'column');
}

function isLaidOut(node: HostNode): boolean {
    return node.type !== 'raw' && !node.props.layer && !node.hidden && node.style.display !== 'none';
}

function toPixels(value: unknown): number {
    return typeof value === 'number' ? value : 0;
}

function newRun(carry: number): Run {
    return { edges: [], carry };
}

function byPixels(a: Edge, b: Edge): number {
    return b.px - a.px;
}
