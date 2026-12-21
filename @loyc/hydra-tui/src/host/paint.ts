import type { Rgba } from '@loyc/hydra/css';

import { blendOver, defaultColor, toRgba } from '../ansi/colors.js';
import { down, left, packArms, right, up, Weight } from '../cells/boxDrawing.js';
import { Attr, intersect, isInside, type CellBuffer, type Rect } from '../cells/buffer.js';
import { getTextLines } from './layout.js';
import { cellHeight, cellWidth, type HostNode } from './nodes.js';
import { getBorderPixels, getContentlessSize, hasBackground, isBorderVisible } from './quantize.js';
import { getTextLineOffset } from './text.js';

// Draws a laid-out host tree into a cell buffer (docs/design/tui-head.md, S4.2): backgrounds,
// padding that the quantizer gave a row or column (as a half block when the padding is thinner
// than three quarters of a cell), borders as box-drawing lines that join where they meet (or, in
// the `tight` style, eighth blocks that hug the content), borders that got no cells as an underline
// or overline, text, and outlines, which are drawn as borders are, in the cells around a box.

/** Paints `node` and its descendants (but not layers) into `buffer`, inside `clip`. `background` is
 *  the terminal's background color, which colors with transparency are mixed with. */
export function paintTree(node: HostNode, buffer: CellBuffer, clip: Rect, background: number): void {
    if (node.hidden || node.style.display === 'none' || node.type === 'raw' || node.isNestedText)
        return;
    const box: Rect = { x: node.x, y: node.y, width: node.width, height: node.height };
    // Sample before the box paints, using the nearest unclipped cell if its origin is off screen
    const x = Math.max(0, clip.x, Math.min(box.x, buffer.width - 1, clip.x + clip.width - 1));
    const y = Math.max(0, clip.y, Math.min(box.y, buffer.height - 1, clip.y + clip.height - 1));
    const behind = buffer.get(x, y)?.bg;
    paintBackground(node, box, buffer, clip, background);
    paintBorders(node, box, buffer, clip, background);
    if (node.type === 'text')
        paintText(node, buffer, clip, background);
    else {
        const inner = node.style.overflow && node.style.overflow !== 'visible'
            ? intersect(clip, insetBox(node, box, true)) : clip;
        const children = node.children.filter(c => !c.props.layer);
        for (const child of sortByZIndex(children))
            paintTree(child, buffer, inner, background);
    }
    paintOutline(node, box, behind, buffer, clip, background);
}

function paintBackground(node: HostNode, box: Rect, buffer: CellBuffer, clip: Rect, background: number): void {
    if (!hasBackground(node))
        return;
    const color = toRgba(node.style.backgroundColor)!;
    if (paintThinLine(node, box, color, buffer, clip, background))
        return;
    const c = node.cells, s = node.style;
    // Padding thinner than three quarters of a cell, outside which no border is drawn, shows as a
    // half block, which looks like half a cell of background
    const isHalf = (side: string, unit: number) => (c['padding' + side] ?? 0) > 0 && !c[`border${side}Width`]
        && typeof s['padding' + side] === 'number' && (s['padding' + side] as number) < unit * 0.75;
    const top = isHalf('Top', cellHeight) ? 1 : 0, bottom = isHalf('Bottom', cellHeight) ? 1 : 0;
    const leftHalf = isHalf('Left', cellWidth) ? 1 : 0, rightHalf = isHalf('Right', cellWidth) ? 1 : 0;
    const full: Rect = { x: box.x + leftHalf, y: box.y + top, width: box.width - leftHalf - rightHalf,
                         height: box.height - top - bottom };
    // Under the borders, lines drawn already stay (the borders of a box before, sharing a row with
    // this box's, which they join)
    const inside = insetBox(node, full, false);
    forEachCell(full, clip, buffer, (x, y) => {
        const cell = buffer.get(x, y)!;
        const bg = blendOver(color, cell.bg, background);
        if (cell.arms && !isInside(x, y, inside))
            cell.bg = bg;
        else
            buffer.fill({ x, y, width: 1, height: 1 }, bg, clip);
    });
    const halves: [boolean, Rect, string][] = [
        [top > 0, { x: full.x, y: box.y, width: full.width, height: 1 }, '▄'],
        [bottom > 0, { x: full.x, y: box.y + box.height - 1, width: full.width, height: 1 }, '▀'],
        [leftHalf > 0, { x: box.x, y: full.y, width: 1, height: full.height }, '▐'],
        [rightHalf > 0, { x: box.x + box.width - 1, y: full.y, width: 1, height: full.height }, '▌'],
    ];
    for (const [isShown, rect, ch] of halves) {
        if (isShown && box.height > top + bottom) {
            forEachCell(rect, clip, buffer, (x, y) => {
                const below = buffer.get(x, y)!.bg;
                buffer.drawBlock(x, y, ch, blendOver(color, below, background), clip);
            });
        }
    }
}

const sides = ['Top', 'Right', 'Bottom', 'Left'];

function paintBorders(node: HostNode, box: Rect, buffer: CellBuffer, clip: Rect, background: number): void {
    if (box.width <= 0 || box.height <= 0)
        return;
    const c = node.cells;
    const has = (side: string) => (c[`border${side}Width`] ?? 0) > 0 && isBorderVisible(node, side);
    drawRing(node, box, sides.map(side => has(side) ? {
        style: String(node.style[`border${side}Style`]), px: getBorderPixels(node, side),
        color: toRgba(node.style[`border${side}Color`] ?? node.style.color),
    } : undefined), buffer, clip, background);
    // A visible border that got no cells underlines or overlines the box's edge rows
    const edgeRows = [['Bottom', Attr.Underline, box.y + box.height - 1], ['Top', Attr.Overline, box.y]] as const;
    for (const [side, attr, y] of edgeRows) {
        if (!has(side) && getBorderPixels(node, side) && isBorderVisible(node, side)) {
            const color = toRgba(node.style[`border${side}Color`] ?? node.style.color);
            buffer.addAttributes({ x: box.x, y, width: box.width, height: 1 }, attr, clip,
                                 color ? blendOver(color, defaultColor, background) : defaultColor);
        }
    }
}

/** Draws an outline, which takes no room, as a ring of lines like a border's in the cells around the
 *  box (`outlineOffset` moves it out, or in, by whole cells), after the box's content, where there
 *  is room: on cells that are blank and show `behind`, the background that the box sits on. A side
 *  without room is left out, and so is a corner unless both of its sides are drawn. */
function paintOutline(node: HostNode, box: Rect, behind: number | undefined, buffer: CellBuffer, clip: Rect,
                      background: number): void {
    const s = node.style, px = s.outlineWidth, offset = typeof s.outlineOffset === 'number' ? s.outlineOffset : 0;
    const dx = 1 + Math.round(offset / cellWidth), dy = 1 + Math.round(offset / cellHeight);
    const ring = { x: box.x - dx, y: box.y - dy, width: box.width + 2 * dx, height: box.height + 2 * dy };
    if (s.outlineStyle && s.outlineStyle !== 'none' && typeof px === 'number' && px > 0
        && ring.width > 1 && ring.height > 1) {
        const stroke = { style: s.outlineStyle === 'auto' ? 'solid' : String(s.outlineStyle), px,
                         color: toRgba(s.outlineColor ?? s.color) };
        const x1 = ring.x + ring.width - 1, y1 = ring.y + ring.height - 1;
        // Each side's cells between the corners
        const edges = [{ x: ring.x + 1, y: ring.y, width: ring.width - 2, height: 1 },
                       { x: x1, y: ring.y + 1, width: 1, height: ring.height - 2 },
                       { x: ring.x + 1, y: y1, width: ring.width - 2, height: 1 },
                       { x: ring.x, y: ring.y + 1, width: 1, height: ring.height - 2 }];
        const strokes = edges.map(edge => isFree(edge) ? stroke : undefined);
        const [top, right, bottom, left] = strokes;
        const corners = [[ring.x, ring.y, top && left], [x1, ring.y, top && right], [x1, y1, bottom && right],
                         [ring.x, y1, bottom && left]] as const;
        const blockedCorners = corners.filter(([x, y, sides]) => !sides || !isFree({ x, y, width: 1, height: 1 }));
        const canDraw = (x: number, y: number) => !blockedCorners.some(([cx, cy]) => cx === x && cy === y);
        drawRing(node, ring, strokes, buffer, clip, background, canDraw);
    }

    function isFree(rect: Rect): boolean {
        for (let y = rect.y; y < rect.y + rect.height; y++) {
            for (let x = rect.x; x < rect.x + rect.width; x++) {
                const cell = buffer.get(x, y);
                if (!isInside(x, y, clip) || cell?.ch !== ' ' || cell.bg !== behind)
                    return false;
            }
        }
        return true;
    }
}

/** One side of a ring of lines (a border or an outline): its style, width in pixels and color. */
interface Stroke {
    style: string;
    px: number;
    color: Rgba | undefined;
}

/** Draws a ring of lines on the cells at the edges of `box`: the strokes of its top, right, bottom
 *  and left sides, where given. Box-drawing sides join at the corners (rounded where the node's
 *  border is). `tight` sides are eighth blocks on each cell's inside edge, so that they hug what
 *  the ring surrounds (a border's content, an outline's box), and leave the corners blank.
 *  `canDraw`, if given, says which cells it may draw on. */
function drawRing(node: HostNode, box: Rect, strokes: (Stroke | undefined)[], buffer: CellBuffer, clip: Rect,
                  background: number, canDraw?: (x: number, y: number) => boolean) {
    const [top, rightSide, bottom, leftSide] = strokes;
    const x0 = box.x, x1 = box.x + box.width - 1, y0 = box.y, y1 = box.y + box.height - 1;
    if (box.width <= 0 || box.height <= 0)
        return;
    const lines = [[top, 'Top', x0, y0, x1, y0, leftSide, rightSide],
                   [bottom, 'Bottom', x0, y1, x1, y1, leftSide, rightSide],
                   [leftSide, 'Left', x0, y0, x0, y1, top, bottom],
                   [rightSide, 'Right', x1, y0, x1, y1, top, bottom]] as const;
    for (const [stroke, side, xa, ya, xb, yb, start, end] of lines) {
        if (stroke)
            drawLine(node, stroke, side, xa, ya, xb, yb, start, end, buffer, clip, background, canDraw);
    }
}

/** Draws a box without content that is thinner than half a cell but got a cell (a separator) as a
 *  line in its background color, which joins borders it touches. An end that lies on a line drawn
 *  already (a border that the separator overlaps with negative margins) joins it as a T, as `├` or
 *  `┤`, without crossing it. Returns false for other boxes. */
function paintThinLine(node: HostNode, box: Rect, color: Rgba, buffer: CellBuffer, clip: Rect, background: number) {
    const height = getContentlessSize(node, 'height'), width = getContentlessSize(node, 'width');
    const isRow = node.cells.contentheight !== undefined && height !== undefined && height < cellHeight / 2;
    const isColumn = node.cells.contentwidth !== undefined && width !== undefined && width < cellWidth / 2;
    if (!isRow && !isColumn)
        return false;
    const weight = (isRow ? height : width) as number >= 3 ? Weight.Heavy : Weight.Light;
    const [first, last] = isRow ? [box.x, box.x + box.width - 1] : [box.y, box.y + box.height - 1];
    forEachCell(box, clip, buffer, (x, y) => {
        const cell = buffer.get(x, y)!, at = isRow ? x : y;
        const before = cell.arms && at === first ? 0 : weight, after = cell.arms && at === last ? 0 : weight;
        buffer.drawArms(x, y, isRow ? packArms(0, 0, before, after) : packArms(before, after, 0, 0),
                        blendOver(color, cell.bg, background), clip);
    });
    return true;
}

/** Draws one side of a ring from (xa, ya) to (xb, yb), whose ends meet the perpendicular sides
 *  `start` and `end`, if those are drawn: box-drawing lines join them, making corners, and tight
 *  lines stop short of them; otherwise the line runs to the ring's edge. */
function drawLine(node: HostNode, stroke: Stroke, side: string, xa: number, ya: number, xb: number, yb: number,
                  start: Stroke | undefined, end: Stroke | undefined, buffer: CellBuffer, clip: Rect,
                  background: number, canDraw?: (x: number, y: number) => boolean): void {
    const { style, px, color } = stroke;
    const weight = style === 'double' ? Weight.Double : px >= 3 ? Weight.Heavy : Weight.Light;
    const dash = style === 'dashed' || style === 'dotted' ? style : undefined;
    const joins = (other: Stroke | undefined) => !!other && other.style !== 'tight' && style !== 'tight';
    const startJoins = joins(start), endJoins = joins(end);
    // (A side of a box one cell high or wide is a single cell, whose direction only its side tells)
    const isHorizontal = side === 'Top' || side === 'Bottom';
    const inward = isHorizontal ? (side === 'Top' ? down : up) : (side === 'Left' ? right : left);
    const length = isHorizontal ? xb - xa : yb - ya;
    for (let i = 0; i <= length; i++) {
        const x = isHorizontal ? xa + i : xa, y = isHorizontal ? ya : ya + i;
        if (canDraw && !canDraw(x, y))
            continue;
        const fg = color ? blendOver(color, buffer.get(x, y)?.bg ?? defaultColor, background) : defaultColor;
        if (style === 'tight') {
            if (!(i === 0 && start) && !(i === length && end))
                buffer.drawBlock(x, y, tightLines[side], fg, clip);
            continue;
        }
        const before = i > 0 || !startJoins, after = i < length || !endJoins;
        // The arm toward the perpendicular side that a corner joins
        const toCorner = (i === 0 && startJoins) || (i === length && endJoins) ? inward : undefined;
        let arms = isHorizontal
            ? packArms(0, 0, before ? weight : 0, after ? weight : 0)
            : packArms(before ? weight : 0, after ? weight : 0, 0, 0);
        if (toCorner !== undefined)
            arms |= weight << toCorner;
        const other = i === 0 ? (isHorizontal ? 'Left' : 'Top') : (isHorizontal ? 'Right' : 'Bottom');
        const corner = isCorner(node, other, side);
        buffer.drawArms(x, y, arms, fg, clip, toCorner !== undefined && corner, dash);
    }
}

/** The eighth block of a tight line on each side of a ring: on the cell's edge that faces the inside. */
const tightLines: Record<string, string> = { Top: '▁', Bottom: '▔', Left: '▕', Right: '▏' };

/** Whether the corner where `side` meets `other` is rounded. */
function isCorner(node: HostNode, other: string, side: string): boolean {
    const vertical = side === 'Top' || side === 'Bottom' ? side : other;
    const horizontal = side === 'Left' || side === 'Right' ? side : other;
    const radius = node.style[`border${vertical}${horizontal}Radius`];
    return typeof radius === 'number' ? radius > 0 : typeof radius === 'string' && parseFloat(radius) > 0;
}

function paintText(node: HostNode, buffer: CellBuffer, clip: Rect, background: number): void {
    const content = insetBox(node, { x: node.x, y: node.y, width: node.width, height: node.height }, true);
    const lines = getTextLines(node, content.width);
    const textClip = intersect(clip, content);
    lines.forEach((line, row) => {
        const y = content.y + row;
        const offset = getTextLineOffset(line, content.width, node.style.textAlign);
        for (const part of line.parts) {
            const style = part.piece.style;
            const x = content.x + offset + part.x;
            if (style.background) {
                const bg = style.background;
                fillBlended(buffer, { x, y, width: part.width, height: 1 }, bg, textClip, background);
            }
            const cellBg = buffer.get(Math.max(0, x), y)?.bg ?? defaultColor;
            buffer.writeText(x, y, part.text, {
                fg: style.color ? blendOver(style.color, cellBg, background) : defaultColor,
                attrs: style.attrs,
                underline: style.underlineColor ? blendOver(style.underlineColor, cellBg, background) : defaultColor,
                link: style.link,
            }, textClip);
        }
    });
}

/** Gets a box without its borders and, if `withPadding`, its padding: its padding box or content box. */
function insetBox(node: HostNode, box: Rect, withPadding: boolean): Rect {
    const c = node.cells;
    const get = (side: string) => (c[`border${side}Width`] ?? 0) + (withPadding ? c['padding' + side] ?? 0 : 0);
    const l = get('Left'), t = get('Top');
    return { x: box.x + l, y: box.y + t, width: Math.max(0, box.width - l - get('Right')),
             height: Math.max(0, box.height - t - get('Bottom')) };
}

function fillBlended(buffer: CellBuffer, rect: Rect, color: Rgba, clip: Rect, background: number): void {
    if (color.a >= 1)
        buffer.fill(rect, blendOver(color, defaultColor, background), clip);
    else
        forEachCell(rect, clip, buffer, (x, y) => {
            const below = buffer.get(x, y)!.bg;
            buffer.fill({ x, y, width: 1, height: 1 }, blendOver(color, below, background), clip);
        });
}

function forEachCell(rect: Rect, clip: Rect, buffer: CellBuffer, action: (x: number, y: number) => void): void {
    const r = intersect(intersect(rect, clip), { x: 0, y: 0, width: buffer.width, height: buffer.height });
    for (let y = r.y; y < r.y + r.height; y++) {
        for (let x = r.x; x < r.x + r.width; x++)
            action(x, y);
    }
}

/** Orders children by `zIndex`, keeping tree order among equals. */
export function sortByZIndex(children: HostNode[]): HostNode[] {
    return children.some(c => typeof c.style.zIndex === 'number')
        ? children.map((child, i) => ({ child, i, z: typeof child.style.zIndex === 'number' ? child.style.zIndex : 0 }))
            .sort((a, b) => a.z - b.z || a.i - b.i).map(e => e.child)
        : children;
}
