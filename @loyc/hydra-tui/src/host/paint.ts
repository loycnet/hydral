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
// than three quarters of a cell), borders as box-drawing lines that join where they meet,
// borders that got no cells as an underline or overline, text, and outlines as braille dots.

/** Paints `node` and its descendants (but not layers) into `buffer`, inside `clip`. `background` is
 *  the terminal's background color, which colors with transparency are mixed with. */
export function paintTree(node: HostNode, buffer: CellBuffer, clip: Rect, background: number): void {
    if (node.hidden || node.style.display === 'none' || node.type === 'raw' || node.isNestedText)
        return;
    const box: Rect = { x: node.x, y: node.y, width: node.width, height: node.height };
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
    paintOutline(node, box, buffer, clip, background);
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

function paintBorders(node: HostNode, box: Rect, buffer: CellBuffer, clip: Rect, background: number): void {
    const c = node.cells;
    const has = (side: string) => (c[`border${side}Width`] ?? 0) > 0 && isBorderVisible(node, side);
    const [top, rightSide, bottom, leftSide] = (['Top', 'Right', 'Bottom', 'Left'] as const).map(has);
    const x0 = box.x, x1 = box.x + box.width - 1, y0 = box.y, y1 = box.y + box.height - 1;
    if (box.width <= 0 || box.height <= 0)
        return;
    if (top)
        drawLine(node, 'Top', x0, y0, x1, y0, leftSide, rightSide, buffer, clip, background);
    if (bottom)
        drawLine(node, 'Bottom', x0, y1, x1, y1, leftSide, rightSide, buffer, clip, background);
    if (leftSide)
        drawLine(node, 'Left', x0, y0, x0, y1, top, bottom, buffer, clip, background);
    if (rightSide)
        drawLine(node, 'Right', x1, y0, x1, y1, top, bottom, buffer, clip, background);
    // A visible border that got no cells underlines or overlines the box's edge rows
    for (const [side, attr, y] of [['Bottom', Attr.Underline, y1], ['Top', Attr.Overline, y0]] as const) {
        if (!has(side) && getBorderPixels(node, side) && isBorderVisible(node, side)) {
            const color = toRgba(node.style[`border${side}Color`] ?? node.style.color);
            buffer.addAttributes({ x: x0, y, width: box.width, height: 1 }, attr, clip,
                                 color ? blendOver(color, defaultColor, background) : defaultColor);
        }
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

/** Draws one side of a box's border from (xa, ya) to (xb, yb). Its ends join the perpendicular
 *  sides if those are drawn (`startJoins`, `endJoins`), making corners; otherwise the line runs to
 *  the box's edge. */
function drawLine(node: HostNode, side: string, xa: number, ya: number, xb: number, yb: number, startJoins: boolean,
                  endJoins: boolean, buffer: CellBuffer, clip: Rect, background: number): void {
    const style = String(node.style[`border${side}Style`]);
    const px = getBorderPixels(node, side);
    const weight = style === 'double' ? Weight.Double : px >= 3 ? Weight.Heavy : Weight.Light;
    const color = toRgba(node.style[`border${side}Color`] ?? node.style.color);
    const dash = style === 'dashed' || style === 'dotted' ? style : undefined;
    // (A side of a box one cell high or wide is a single cell, whose direction only its side tells)
    const isHorizontal = side === 'Top' || side === 'Bottom';
    const length = isHorizontal ? xb - xa : yb - ya;
    for (let i = 0; i <= length; i++) {
        const x = isHorizontal ? xa + i : xa, y = isHorizontal ? ya : ya + i;
        const before = i > 0 || !startJoins, after = i < length || !endJoins;
        // The arm toward the perpendicular side that a corner joins
        const toCorner = i === 0 && startJoins ? (isHorizontal ? (side === 'Top' ? down : up) : (side === 'Left' ? right : left))
            : i === length && endJoins ? (isHorizontal ? (side === 'Top' ? down : up) : (side === 'Left' ? right : left))
            : undefined;
        let arms = isHorizontal
            ? packArms(0, 0, before ? weight : 0, after ? weight : 0)
            : packArms(before ? weight : 0, after ? weight : 0, 0, 0);
        if (toCorner !== undefined)
            arms |= weight << toCorner;
        const corner = isCorner(node, i === 0 ? (isHorizontal ? 'Left' : 'Top') : (isHorizontal ? 'Right' : 'Bottom'), side);
        const below = buffer.get(x, y)?.bg ?? defaultColor;
        buffer.drawArms(x, y, arms, color ? blendOver(color, below, background) : defaultColor, clip,
                        toCorner !== undefined && corner, dash);
    }
}

/** Draws an outline (any style but `none`) as braille dots on blank cells at the box's edges,
 *  after its content, since there is no room outside the box: `⡇` and `⢸` at the sides, and, if the
 *  box is two or more rows tall, `⠉` at the top and `⣀` at the bottom, which make the corners
 *  `⡏⢹⣇⣸`. Cells that show braille already get the dots added; other text stays. `outlineOffset`
 *  is ignored. */
function paintOutline(node: HostNode, box: Rect, buffer: CellBuffer, clip: Rect, background: number): void {
    const s = node.style;
    if (s.outlineStyle && s.outlineStyle !== 'none' && s.outlineWidth !== 0 && box.width > 0 && box.height > 0) {
        const color = toRgba(s.outlineColor ?? s.color);
        // Each edge and its dots; the corners get the dots of both edges
        const x1 = box.x + box.width - 1, y1 = box.y + box.height - 1;
        const edges: [Rect, number][] = [[{ ...box, width: 1 }, 0x47], [{ ...box, x: x1, width: 1 }, 0xb8]];
        if (box.height > 1)
            edges.push([{ ...box, height: 1 }, 0x09], [{ ...box, y: y1, height: 1 }, 0xc0]);
        for (const [edge, dots] of edges) {
            forEachCell(edge, clip, buffer, (x, y) => buffer.drawBraille(
                x, y, dots, color ? blendOver(color, buffer.get(x, y)!.bg, background) : defaultColor, clip));
        }
    }
}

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
