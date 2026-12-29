import { getOpacity } from '@loyc/hydral';

import { toColor } from '../ansi/colors.js';
import { intersect, isInside, type Rect } from '../cells/buffer.js';
import { MaskSize } from '../cells/characters.js';
import {
    CellHeight, CellWidth, DisplayList, type CharacterStyle, type Entry, type Picture, type PixelSize, type Stroke,
} from '../cells/displayList.js';
import { getGraphemeWidth, splitGraphemes } from '../cells/width.js';
import type { Drawing } from './drawing.js';
import { getPlacedLines } from './layout.js';
import type { HostNode } from './nodes.js';
import { getBorderPixels, getContentlessSize, hasBackground, isBorderVisible } from './quantize.js';
import { getNodeOpacity, getShownBoxes } from './text.js';

// Collects what a laid-out host tree draws, as the entries of a display list, in paint order
// (docs/design/tui-head.md, S4.2 and S4.7). Layout places boxes at whole cells; this module decides
// where in its cell each line lies (see `getLineInset`) and where in a cell a background starts.

/** Adds what `node` and its descendants (but not layers) draw to `list`, inside `clip` (in cells).
 *  Pictures get `pixelsPerCell`. */
export function collectTree(node: HostNode, list: DisplayList, clip: Rect, pixelsPerCell = MaskSize): void {
    collectGroup(list, 1, pixelsPerCell, c => collectNode(node, c, clip, clip));
}

interface Collector {
    list: DisplayList;
    /** The outlines to draw after everything else. */
    outlines: Outline[];
    pixelsPerCell: PixelSize;
}

interface Outline {
    /** The rectangle, in cells, on whose edges it lies: the cells around its box. */
    ring: Rect;
    stroke: Stroke;
    radii: readonly number[];
    clip: Rect;
    /** What its box sits on (see `DisplayList.findSurface`). */
    surface: Entry | undefined;
}

/** Collects entries, then the outlines among them, and adds them to `list` with an opacity. */
function collectGroup(list: DisplayList, opacity: number, pixelsPerCell: PixelSize, collect: (c: Collector) => void)
    : void {
    if (opacity > 0) {
        const c: Collector = {
            list: opacity < 1 ? new DisplayList(list.width, list.height, list) : list, outlines: [],
            pixelsPerCell,
        };
        collect(c);
        for (const outline of c.outlines)
            addOutline(outline, c.list);
        if (opacity < 1)
            list.addGroup(c.list, opacity);
    }
}

/** `outlineClip` is `clip` without the borders of the node's ancestors, which no outline covers. */
function collectNode(node: HostNode, c: Collector, clip: Rect, outlineClip: Rect): void {
    if (node.hidden || node.isTextOverflowHidden || node.style.display === 'none'
        || !node.isLaidOut || node.isNestedText)
        return;
    const opacity = getNodeOpacity(node);
    if (opacity < 1)
        collectGroup(c.list, opacity, c.pixelsPerCell, group => collectNodeCore(node, group, clip, outlineClip));
    else
        collectNodeCore(node, c, clip, outlineClip);
}

function collectNodeCore(node: HostNode, c: Collector, clip: Rect, outlineClip: Rect): void {
    const { list } = c, box: Rect = { x: node.x, y: node.y, width: node.width, height: node.height };
    // Look before the box adds its background, at the nearest visible cell if its origin is off screen
    const surface = list.findSurface(Math.max(clip.x, Math.min(box.x, clip.x + clip.width - 1)),
                                     Math.max(clip.y, Math.min(box.y, clip.y + clip.height - 1)));
    if (box.width > 0 && box.height > 0 && !addSeparator(node, box, list, clip)) {
        const strokes = getBorderStrokes(node);
        addBackground(node, box, strokes, list, clip);
        addRing(list, box, strokes, getRadii(node), clip);
    }
    if (node.type === 'text')
        addText(node, c, clip);
    if (node.drawing)
        addDrawing(node, node.drawing, c, clip);
    const inner = node.isClipping ? intersect(clip, insetBox(node, box, true)) : clip;
    const hasBorder = sides.some(side => node.cells[`border${side}Width`] > 0);
    const outlineInner = intersect(inner, hasBorder ? intersect(outlineClip, insetBox(node, box, false))
        : outlineClip);
    for (const child of getPaintedChildren(node))
        collectNode(child, c, inner, outlineInner);
    const outline = getOutline(node, box);
    if (outline)
        c.outlines.push({ ...outline, radii: getRadii(node), clip: outlineClip, surface });
}

/** The sides of a box, in the order of `BorderEntry.sides`: those with an even index are horizontal
 *  lines. */
const sides = ['Top', 'Right', 'Bottom', 'Left'];

/** Adds a box's background. Where the box has a line, or padding thinner than three quarters of a
 *  cell, the background covers only the part of the cell inside it. */
function addBackground(node: HostNode, box: Rect, strokes: Strokes, list: DisplayList, clip: Rect): void {
    if (hasBackground(node)) {
        const insets = strokes.map((stroke, side) => {
            const padding = node.style['padding' + sides[side]], size = getCellSize(side);
            const isThin = node.cells['padding' + sides[side]] > 0 && !node.cells[`border${sides[side]}Width`]
                && typeof padding === 'number' && padding < size * 0.75;
            return stroke && stroke.style !== 'tight' ? getLineInset(stroke, side) : isThin ? size / 2 : 0;
        });
        addFill(insetToPixels(box, insets), toColor(node.style.backgroundColor)!, list, clip);
    }
}

function addFill(rect: Rect, color: number, list: DisplayList, clip: Rect): void {
    if (rect.width > 0 && rect.height > 0) {
        const x = Math.floor(rect.x / CellWidth), y = Math.floor(rect.y / CellHeight);
        const right = Math.ceil((rect.x + rect.width) / CellWidth);
        const bottom = Math.ceil((rect.y + rect.height) / CellHeight);
        list.add({ kind: 'fill', rect, color }, intersect(clip, { x, y, width: right - x, height: bottom - y }));
    }
}

/** Adds a box without content that is thinner than half a cell but got a cell (a separator) as a
 *  line in its background color. An end that lies on a border stops at the border's line, so that
 *  they join as `├` instead of crossing. Returns false for other boxes. */
function addSeparator(node: HostNode, box: Rect, list: DisplayList, clip: Rect): boolean {
    const height = getContentlessSize(node, 'height'), width = getContentlessSize(node, 'width');
    const isRow = node.cells.contentheight !== undefined && height !== undefined && height < CellHeight / 2;
    const isColumn = node.cells.contentwidth !== undefined && width !== undefined && width < CellWidth / 2;
    if (!hasBackground(node) || node.drawing || (!isRow && !isColumn))
        return false;
    const stroke = makeStroke('solid', (isRow ? height : width)!, toColor(node.style.backgroundColor));
    const joinBorder = (x: number, y: number) => list.hasJoinableLine(x, y) ? stroke : undefined;
    const start = joinBorder(box.x, box.y), end = joinBorder(box.x + box.width - 1, box.y + box.height - 1);
    const rect = getRingRect(box, isRow ? [stroke, end, undefined, start] : [start, undefined, end, stroke]);
    list.add({ kind: 'border', rect, radii: [], sides: isRow ? [stroke] : [undefined, undefined, undefined, stroke] },
             intersect(box, clip));
    return true;
}

function addText(node: HostNode, { list, pixelsPerCell }: Collector, clip: Rect): void {
    const textClip = intersect(clip, node.getContentBox());
    for (const { parts, x: lineX, y } of getPlacedLines(node)) {
        for (const { text, x: partX, width, piece: { style } } of isRowVisible(y) ? parts : []) {
            const x = lineX + partX;
            collectGroup(list, style.opacity, pixelsPerCell, group => {
                if (style.background !== undefined)
                    addFill(toPixels({ x, y, width, height: 1 }), style.background, group.list, textClip);
                addCharacters(text, x, y, style, group.list, textClip);
            });
        }
    }

    function isRowVisible(y: number) {
        return y >= textClip.y && y < textClip.y + textClip.height;
    }
}

/** Adds the characters of a text that starts at the cell (x, y). */
function addCharacters(text: string, x: number, y: number, style: CharacterStyle, list: DisplayList, clip: Rect)
    : void {
    for (const grapheme of splitGraphemes(text)) {
        const cells: Rect = { x, y, width: getGraphemeWidth(grapheme), height: 1 };
        const isWhole = isInside(x, y, clip) && isInside(x + cells.width - 1, y, clip);
        if (cells.width > 0 && isWhole)
            list.add({ kind: 'character', text: grapheme, x: x * CellWidth, width: cells.width * CellWidth, style }, cells);
        x += cells.width;
    }
}

/** Adds a drawing's picture, to the cells where it is not transparent, and then its text. */
function addDrawing(node: HostNode, drawing: Drawing, { list, pixelsPerCell }: Collector, clip: Rect): void {
    const { x, y, width, height } = node.getContentBox(), area = intersect(clip, { x, y, width, height });
    if (area.width > 0 && area.height > 0) {
        const picture = drawing.getPicture(pixelsPerCell), entry: Entry | undefined = picture && { kind: 'picture', x, y, picture };
        for (let cy = area.y; entry && cy < area.y + area.height; cy++) {
            for (let cx = area.x; cx < area.x + area.width; cx++) {
                if (isPartVisible(entry.picture, cx - x, cy - y, pixelsPerCell))
                    list.add(entry, { x: cx, y: cy, width: 1, height: 1 });
            }
        }
        for (const label of drawing.getLabels())
            addCharacters(label.text, x + label.x, y + label.y, label.style, list, area);
    }
}

/** Whether a picture shows anything in the cell at column `x` and row `y` of it. */
function isPartVisible({ pixels, width }: Picture, x: number, y: number, pixelsPerCell: PixelSize): boolean {
    for (let py = y * pixelsPerCell.height; py < (y + 1) * pixelsPerCell.height; py++) {
        for (let px = x * pixelsPerCell.width; px < (x + 1) * pixelsPerCell.width; px++) {
            if (pixels[(py * width + px) * 4 + 3] > 0)
                return true;
        }
    }
    return false;
}

/** Adds the sides of an outline that have room: a side needs all of its cells inside the clip and
 *  clear (see `DisplayList.isClear`), and a corner also needs both of its sides. A translucent `tight`
 *  outline, such as the frame of a button without the focus, also leaves the cells of borders alone,
 *  since it cannot join them. */
function addOutline({ ring, stroke, radii, clip, surface }: Outline, list: DisplayList): void {
    const canMeetLines = stroke.style !== 'tight' || getOpacity(stroke.color ?? 0) === 1;
    const hasRoom = ({ x, y }: RingCell) => isInside(x, y, clip) && list.isClear(x, y, surface)
        && (canMeetLines || !list.hasJoinableLine(x, y));
    const cells = getRingCells(ring);
    const strokes = sides.map((_, side) =>
        cells.every(cell => cell.sides.length > 1 || cell.sides[0] !== side || hasRoom(cell)) ? stroke : undefined);
    addRing(list, ring, strokes, radii, clip, cell => cell.sides.every(side => strokes[side]) && hasRoom(cell));
}

/** Adds lines on the cells at the edges of `ring`, at the sides that have a stroke. `tight` lines
 *  leave the corners where they meet other lines blank. `canDraw`, if given, says on which of the
 *  cells to draw. */
function addRing(list: DisplayList, ring: Rect, strokes: Strokes, radii: readonly number[], clip: Rect,
                 canDraw?: (cell: RingCell) => boolean): void {
    for (const isTight of [false, true]) {
        const own = strokes.map(stroke => stroke && (stroke.style === 'tight') === isTight ? stroke : undefined);
        if (own.some(stroke => stroke)) {
            const entry: Entry = { kind: 'border', rect: getRingRect(ring, own), sides: own, radii };
            for (const cell of getRingCells(ring, clip)) {
                const isCorner = [0, 1].every(axis => cell.sides.some(side => side % 2 === axis && strokes[side]));
                if (cell.sides.some(side => own[side]) && !(isTight && isCorner) && (!canDraw || canDraw(cell)))
                    list.add(entry, { x: cell.x, y: cell.y, width: 1, height: 1 });
            }
        }
    }
}

/** The lines at the top, right, bottom and left of a ring, where it has them. */
type Strokes = readonly (Stroke | undefined)[];

/** A cell at the edges of a ring, with the indexes of the sides that it lies on: two at a corner. */
interface RingCell {
    x: number;
    y: number;
    sides: number[];
}

/** Gets the cells of a ring that are inside `clip`. */
function getRingCells(ring: Rect, clip = ring): RingCell[] {
    const cells: RingCell[] = [], right = ring.x + ring.width - 1, bottom = ring.y + ring.height - 1;
    const area = intersect(ring, clip);
    for (let y = area.y; y < area.y + area.height; y++) {
        const isEdge = y === ring.y || y === bottom, step = isEdge ? 1 : Math.max(1, ring.width - 1);
        for (let x = isEdge ? area.x : ring.x; x < area.x + area.width; x += step) {
            const isOn = [y === ring.y, x === right, y === bottom, x === ring.x];
            if (x >= area.x)
                cells.push({ x, y, sides: [0, 1, 2, 3].filter(side => isOn[side]) });
        }
    }
    return cells;
}

/** Gets the rectangle, in pixels, at the outer edges of a ring's lines. */
function getRingRect(ring: Rect, strokes: Strokes): Rect {
    return insetToPixels(ring, [0, 1, 2, 3].map(side => strokes[side] ? getLineInset(strokes[side], side) : 0));
}

/** Gets the room between a line and the edge of its cell that faces out of the box. A `tight` line is
 *  at the opposite edge, so that it hugs what it surrounds. Others are near the middle, where they
 *  join: a thin or double one in the middle of a pixel of the plain backend, since it would look
 *  thicker and fainter if it straddled two, and a thicker one in the exact middle. */
function getLineInset({ style, width }: Stroke, side: number): number {
    const size = getCellSize(side);
    if (style === 'tight')
        return size - width;
    const pixel = side % 2 ? CellWidth / MaskSize.width : CellHeight / MaskSize.height;
    const shift = style === 'double' || width < HeavyWidth ? pixel / 2 : 0;
    return size / 2 - width / 2 + (side === 0 || side === 3 ? shift : -shift);
}

/** The width in pixels from which a line is heavy (`━`). */
const HeavyWidth = 3;
/** The width in pixels of the thinnest double line that the plain backend can show. */
const MinDoubleWidth = 7.5;

function makeStroke(style: string, width: number, color: number | undefined): Stroke {
    return { style, width: style === 'double' ? Math.max(width, MinDoubleWidth) : width, color };
}

function getBorderStrokes(node: HostNode): Strokes {
    return sides.map(side => node.cells[`border${side}Width`] > 0 && isBorderVisible(node, side)
        ? makeStroke(String(node.style[`border${side}Style`]), getBorderPixels(node, side),
                     toColor(node.style[`border${side}Color`] ?? node.style.color)) : undefined);
}

/** Gets the lines and the ring of a node's outline, if it has one: in the cells around its box, or
 *  `outlineOffset` further out, or in, rounded to whole cells. */
function getOutline(node: HostNode, box: Rect): Pick<Outline, 'ring' | 'stroke'> | undefined {
    const s = node.style, width = s.outlineWidth, style = s.outlineStyle;
    const offset = typeof s.outlineOffset === 'number' ? s.outlineOffset : 0;
    const dx = 1 + Math.round(offset / CellWidth), dy = 1 + Math.round(offset / CellHeight);
    const ring = { x: box.x - dx, y: box.y - dy, width: box.width + 2 * dx, height: box.height + 2 * dy };
    const color = toColor(s.outlineColor ?? s.color);
    return style && style !== 'none' && typeof width === 'number' && width > 0 && ring.width > 1 && ring.height > 1
        ? { ring, stroke: makeStroke(style === 'auto' ? 'solid' : String(style), width, color) } : undefined;
}

/** Gets the radii of a node's corners, in the order of `BorderEntry.radii`. Every rounded corner gets
 *  the same radius, half a cell, for which there are characters (`╭`). */
function getRadii(node: HostNode): number[] {
    return ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(corner =>
        parseFloat(String(node.style[`border${corner}Radius`] ?? 0)) > 0 ? CellWidth / 2 : 0);
}

/** Gets the size of a cell across the lines at a side (an index in `sides`). */
function getCellSize(side: number): number {
    return side % 2 ? CellWidth : CellHeight;
}

/** Converts a rectangle from cells to pixels, and moves its sides inward by `insets`, in pixels. */
function insetToPixels(cells: Rect, [top, right, bottom, left]: readonly number[]): Rect {
    const { x, y, width, height } = toPixels(cells);
    return { x: x + left, y: y + top, width: width - left - right, height: height - top - bottom };
}

function toPixels(cells: Rect): Rect {
    return { x: cells.x * CellWidth, y: cells.y * CellHeight, width: cells.width * CellWidth,
             height: cells.height * CellHeight };
}

/** Gets a box without its borders and, if `withPadding`, its padding: its padding box or content box. */
function insetBox(node: HostNode, box: Rect, withPadding: boolean): Rect {
    const c = node.cells;
    const get = (side: string) => (c[`border${side}Width`] ?? 0) + (withPadding ? c['padding' + side] ?? 0 : 0);
    const l = get('Left'), t = get('Top');
    return { x: box.x + l, y: box.y + t, width: Math.max(0, box.width - l - get('Right')),
             height: Math.max(0, box.height - t - get('Bottom')) };
}

/** Gets the nodes painted inside a node, in paint order. Absolute boxes stay in their paragraph
 *  for painting and hit testing, so its opacity, clipping and pointer events apply to them. */
export function getPaintedChildren(node: HostNode): HostNode[] {
    return sortByZIndex(node.type === 'text' ? getShownBoxes(node)
        : node.children.filter(child => child.isLaidOut && !child.props.layer));
}

/** Orders children by `zIndex`, keeping tree order among equals. */
export function sortByZIndex(children: HostNode[]): HostNode[] {
    return children.some(c => typeof c.style.zIndex === 'number')
        ? children.map((child, i) => ({ child, i, z: typeof child.style.zIndex === 'number' ? child.style.zIndex : 0 }))
            .sort((a, b) => a.z - b.z || a.i - b.i).map(e => e.child)
        : children;
}
