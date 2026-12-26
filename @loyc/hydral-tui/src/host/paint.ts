import { blendOver, DefaultColor, getChannels, toColor } from '../ansi/colors.js';
import { down, left, packArms, right, up, Weight } from '../cells/boxDrawing.js';
import { Attr, intersect, isInside, type CellBuffer, type Rect } from '../cells/buffer.js';
import { getPlacedLines } from './layout.js';
import { CellHeight, CellWidth, type HostNode } from './nodes.js';
import { getBorderPixels, getContentlessSize, hasBackground, isBorderVisible } from './quantize.js';
import { getNodeOpacity, getShownBoxes } from './text.js';

// Draws a laid-out host tree into a cell buffer (docs/design/tui-head.md, S4.2): backgrounds,
// padding that the quantizer gave a row or column (as a half block when the padding is thinner
// than three quarters of a cell), borders as box-drawing lines that join where they meet (or, in
// the `tight` style, eighth blocks that hug the content), borders that got no cells as an underline
// or overline, text, and outlines, which are drawn as borders are, in the cells around a box.
//
// An outline takes no room, so it wants a cell that something else may have: the painter records
// what each edge drew in each cell (a `Claim`), marks text as content, which no edge may cover,
// and draws outlines last, giving a cell that two edges want to the stronger (see `compareClaims`):
// the thicker, then the one with the higher zIndex, then the one whose side brings more pixels to
// its run, then the later in paint order. Two edges that fit in one cell share it instead: two
// box-drawing lines join, two half blocks facing each other fill the cell in their two colors, and
// two eighth blocks of one color become one character that has both (U+1FB80 for the top and
// the bottom, U+1FB7C to U+1FB7F for a side and the top or bottom; none exists for left and right).

/** Paints `node` and its descendants (but not layers) into `buffer`, inside `clip`. `background` is
 *  the terminal's background color, which colors with transparency are mixed with. */
export function paintTree(node: HostNode, buffer: CellBuffer, clip: Rect, background: number): void {
    const p: Painter = { buffer, background, claims: new Array(buffer.width * buffer.height), outlines: [], order: 0 };
    paintNode(node, p, clip, 0);
    if (p.outlines.length)
        paintOutlines(p);
}

/** The state of one `paintTree`. */
interface Painter {
    buffer: CellBuffer;
    background: number;
    /** What owns each cell (at y * width + x), if an edge or content does. */
    claims: (Claim | undefined)[];
    /** The outlines to draw after everything else. */
    outlines: Outline[];
    /** Counts boxes and outlines in paint order. */
    order: number;
}

/** A box that draws something: its zIndex (or its nearest ancestor's) and its place in paint order. */
interface Owner {
    node: HostNode;
    z: number;
    order: number;
}

/** What an edge drew in a cell, by which an outline that wants the cell is weighed against it. */
interface Claim {
    /** The box that drew it (none for content). */
    node?: HostNode;
    /** How much of the cell it covers, in eighths: 8 for a whole cell of background, 4 for a half
     *  block, 2 for a heavy or double line, 1 for a light line or an eighth block; for content
     *  (text), infinity; 0 for a translucent background, which may show text from behind it. */
    thickness: number;
    z: number;
    /** The pixels that its side brings to its run (`HostNode.edgePixels`). */
    px: number;
    order: number;
    /** Whether it is a box-drawing line, which another line joins. */
    isLine: boolean;
    /** The block drawn, if any, and its color, used to find compatible blocks to share with. */
    block?: string;
    fg?: number;
}

const textClaim: Claim = { thickness: Infinity, z: 0, px: 0, order: 0, isLine: false };

/** An outline waiting to be drawn: its ring of cells and the background its box sits on. */
interface Outline {
    owner: Owner;
    ring: Rect;
    stroke: Stroke;
    behind: number | undefined;
    clip: Rect;
    /** Which sides (top, right, bottom, left) won their cells. */
    isDrawn: boolean[];
}

function paintNode(node: HostNode, p: Painter, clip: Rect, parentZ: number): void {
    if (node.hidden || node.isTextOverflowHidden || node.style.display === 'none'
        || node.type === 'raw' || node.isNestedText)
        return;
    paintFaded(p, getNodeOpacity(node), () => paintNodeCore(node, p, clip, parentZ));
}

/** Calls `paint`, blending what it draws, as a group, with what is behind it, as CSS's `opacity`
 *  does. The outlines in the group are part of it. (See docs/design/tui-head.md, S5) */
function paintFaded(p: Painter, opacity: number, paint: () => void): void {
    if (opacity >= 1)
        paint();
    else if (opacity > 0) {
        const { buffer, outlines } = p, before = buffer.cells.map(cell => ({ ...cell }));
        p.outlines = [];
        paint();
        paintOutlines(p);
        p.outlines = outlines;
        buffer.fade(before, opacity, p.background, i => p.claims[i] === textClaim);
    }
}

function paintNodeCore(node: HostNode, p: Painter, clip: Rect, parentZ: number): void {
    const { buffer } = p;
    const box: Rect = { x: node.x, y: node.y, width: node.width, height: node.height };
    // Sample before the box paints, using the nearest unclipped cell if its origin is off screen
    const x = Math.max(0, clip.x, Math.min(box.x, buffer.width - 1, clip.x + clip.width - 1));
    const y = Math.max(0, clip.y, Math.min(box.y, buffer.height - 1, clip.y + clip.height - 1));
    const behind = buffer.get(x, y)?.bg;
    const owner: Owner = { node, z: typeof node.style.zIndex === 'number' ? node.style.zIndex : parentZ,
                           order: p.order++ };
    paintBackground(owner, box, p, clip);
    paintBorders(owner, box, p, clip);
    if (node.type === 'text')
        paintText(node, p, clip);
    const inner = node.isClipping ? intersect(clip, insetBox(node, box, true)) : clip;
    for (const child of getPaintedChildren(node))
        paintNode(child, p, inner, owner.z);
    queueOutline(owner, box, behind, p, clip);
}

function paintBackground(owner: Owner, box: Rect, p: Painter, clip: Rect): void {
    const { node } = owner, { buffer, background } = p;
    if (!hasBackground(node))
        return;
    const color = toColor(node.style.backgroundColor)!;
    if (paintThinLine(owner, box, color, p, clip))
        return;
    const c = node.cells, s = node.style;
    // Padding thinner than three quarters of a cell, outside which no border is drawn, shows as a
    // half block, which looks like half a cell of background
    const isHalf = (side: string, unit: number) => (c['padding' + side] ?? 0) > 0 && !c[`border${side}Width`]
        && typeof s['padding' + side] === 'number' && (s['padding' + side] as number) < unit * 0.75;
    const top = isHalf('Top', CellHeight) ? 1 : 0, bottom = isHalf('Bottom', CellHeight) ? 1 : 0;
    const leftHalf = isHalf('Left', CellWidth) ? 1 : 0, rightHalf = isHalf('Right', CellWidth) ? 1 : 0;
    const full: Rect = { x: box.x + leftHalf, y: box.y + top, width: box.width - leftHalf - rightHalf,
                         height: box.height - top - bottom };
    // Under the borders, lines drawn already stay, for this box's borders to join: those of a box
    // before, which shares a row with this box, and those of the page under a popup, if they look like
    // one line. But an opaque popup hides the part of such a line that leads into it.
    const inside = insetBox(node, full, false), content = insetBox(node, box, true);
    const isTranslucent = color >>> 24 > 0;
    forEachCell(full, clip, buffer, (x, y) => {
        const cell = buffer.get(x, y)!, bg = blendOver(color, cell.bg, background);
        const isOfPage = !getClaim(p, x, y);
        if (cell.arms && !isInside(x, y, inside) && (!isOfPage || getSidesAt(x, y, inside).some(side =>
            isBorderSimilar(node, side, cell.fg, bg, background)))) {
            if (isOfPage && !isTranslucent)
                buffer.removeArms(x, y, (nextX, nextY) => isInside(nextX, nextY, full));
            cell.bg = bg;
        } else {
            buffer.cover(x, y, color, background);
            setClaim(p, x, y, !isInside(x, y, content) ? makeClaim(owner, getSidesAt(x, y, content)[0], 8)
                : isTranslucent ? makeClaim(owner, undefined, 0) : undefined);
        }
    });
    const halves: [boolean, Rect, string, string][] = [
        [top > 0, { x: full.x, y: box.y, width: full.width, height: 1 }, '▄', 'Top'],
        [bottom > 0, { x: full.x, y: box.y + box.height - 1, width: full.width, height: 1 }, '▀', 'Bottom'],
        [leftHalf > 0, { x: box.x, y: full.y, width: 1, height: full.height }, '▐', 'Left'],
        [rightHalf > 0, { x: box.x + box.width - 1, y: full.y, width: 1, height: full.height }, '▌', 'Right'],
    ];
    for (const [isShown, rect, ch, side] of halves) {
        if (isShown && box.height > top + bottom) {
            forEachCell(rect, clip, buffer, (x, y) => {
                const cell = buffer.get(x, y)!, old = getClaim(p, x, y);
                const fg = blendOver(color, cell.bg, background);
                // The half that faces this one, of a box that shares the cell (see quantize.ts),
                // keeps its half, and this one takes the other
                const sharesCell = old?.block === facingBlocks[ch];
                if (sharesCell)
                    cell.bg = fg;
                else
                    buffer.drawBlock(x, y, ch, fg, clip);
                // A shared cell's foreground may still belong to the earlier box.
                setClaim(p, x, y, { ...makeClaim(owner, side, sharesCell || old?.thickness === 8 ? 8 : 4),
                                    block: cell.ch, fg: cell.fg });
            });
        }
    }
}

/** Checks whether the border on a side of `node`, drawn on `bg`, looks like it continues a line of
 *  the color `fg`. (The color of a line behind a dialog's backdrop is too different.) */
function isBorderSimilar(node: HostNode, side: string, fg: number, bg: number, background: number): boolean {
    const color = blendOver(getBorderColor(node, side), bg, background);
    if (!isBorderVisible(node, side) || node.style[`border${side}Style`] === 'tight')
        return false;
    if (fg === DefaultColor || color === DefaultColor)
        return fg === color;
    const channels = getChannels(color);
    return getChannels(fg).every((channel, i) => Math.abs(channel - channels[i]) <= 32);
}

/** The block that faces each half block from the other side of its cell. */
const facingBlocks: Record<string, string> = { '▄': '▀', '▀': '▄', '▐': '▌', '▌': '▐' };
/** The characters made of two eighth blocks, by the two blocks. */
const eighthPairs: Record<string, string> = {
    '▁▔': '\u{1FB80}', '▏▁': '\u{1FB7C}', '▏▔': '\u{1FB7D}', '▕▔': '\u{1FB7E}', '▕▁': '\u{1FB7F}',
};

const sides = ['Top', 'Right', 'Bottom', 'Left'];

function paintBorders(owner: Owner, box: Rect, p: Painter, clip: Rect): void {
    const { node } = owner;
    if (box.width <= 0 || box.height <= 0)
        return;
    const c = node.cells;
    const has = (side: string) => (c[`border${side}Width`] ?? 0) > 0 && isBorderVisible(node, side);
    drawRing(owner, box, sides.map(side => has(side) ? {
        style: String(node.style[`border${side}Style`]), px: getBorderPixels(node, side),
        color: getBorderColor(node, side),
    } : undefined), p, clip);
    // A visible border that got no cells underlines or overlines the box's edge rows
    const edgeRows = [['Bottom', Attr.Underline, box.y + box.height - 1], ['Top', Attr.Overline, box.y]] as const;
    for (const [side, attr, y] of edgeRows) {
        if (!has(side) && getBorderPixels(node, side) && isBorderVisible(node, side)) {
            p.buffer.addAttributes({ x: box.x, y, width: box.width, height: 1 }, attr, clip,
                                   blendOver(getBorderColor(node, side), DefaultColor, p.background));
        }
    }
}

function getBorderColor(node: HostNode, side: string): number | undefined {
    return toColor(node.style[`border${side}Color`] ?? node.style.color);
}

/** Queues a node's outline, if it has one, for `paintOutlines`: a ring of lines like a border's in
 *  the cells around the box (`outlineOffset` moves it out, or in, by whole cells). `behind` is the
 *  background that the box sits on. */
function queueOutline(owner: Owner, box: Rect, behind: number | undefined, p: Painter, clip: Rect): void {
    const s = owner.node.style, px = s.outlineWidth;
    const offset = typeof s.outlineOffset === 'number' ? s.outlineOffset : 0;
    const dx = 1 + Math.round(offset / CellWidth), dy = 1 + Math.round(offset / CellHeight);
    const ring = { x: box.x - dx, y: box.y - dy, width: box.width + 2 * dx, height: box.height + 2 * dy };
    if (s.outlineStyle && s.outlineStyle !== 'none' && typeof px === 'number' && px > 0
        && ring.width > 1 && ring.height > 1) {
        const stroke = { style: s.outlineStyle === 'auto' ? 'solid' : String(s.outlineStyle), px,
                         color: toColor(s.outlineColor ?? s.color) };
        p.outlines.push({ owner: { ...owner, order: p.order++ }, ring, stroke, behind, clip,
                          isDrawn: [false, false, false, false] });
    }
}

/** Draws the queued outlines, after everything else. A side of an outline is drawn only where it
 *  can take all of its cells: cells on the screen, unclipped, and either blank, showing the
 *  background that its box sits on, or drawn by edges that it beats or shares the cell with (see
 *  `canTake`); a corner only where both of its sides are drawn. Sides are weighed strongest first,
 *  so that one that loses a cell to a stronger one is left out entirely. */
function paintOutlines(p: Painter): void {
    // Reserve winning sides in `taken` before drawing them. `p.claims` continues to describe what
    // is already in the buffer, so `drawLine` can combine the blocks as it draws them.
    const taken = [...p.claims];
    const candidates = p.outlines.flatMap(outline => getRingSides(outline.ring).map((rect, i) => ({
        outline, i, rect, claim: makeClaim(outline.owner, sides[i], getThickness(outline.stroke)),
    })));
    for (const { outline, i, rect, claim } of candidates.sort((a, b) => compareClaims(b.claim, a.claim))) {
        const side = sides[i];
        outline.isDrawn[i] = true;
        for (const [x, y] of getCellPositions(rect)) {
            if (!canTake(p, taken, x, y, outline, side, claim)) {
                outline.isDrawn[i] = false;
                break;
            }
        }
        if (outline.isDrawn[i]) {
            for (const [x, y] of getCellPositions(rect)) {
                const at = y * p.buffer.width + x;
                taken[at] = combineEighthClaims(taken[at], makeLineClaim(outline.owner, outline.stroke, side, p, x, y));
            }
        }
    }
    for (const outline of p.outlines) {
        const { ring, stroke, isDrawn, owner } = outline;
        const x1 = ring.x + ring.width - 1, y1 = ring.y + ring.height - 1;
        const strokes = isDrawn.map(drawn => drawn ? stroke : undefined);
        const corners = [[ring.x, ring.y, 0, 3], [x1, ring.y, 0, 1], [x1, y1, 2, 1], [ring.x, y1, 2, 3]] as const;
        const claim = makeClaim(owner, 'Top', getThickness(stroke));
        const blockedCorners = corners.filter(([x, y, a, b]) =>
            !isDrawn[a] || !isDrawn[b] || !canTake(p, taken, x, y, outline, sides[a], claim));
        const canDraw = (x: number, y: number) => !blockedCorners.some(([cx, cy]) => cx === x && cy === y);
        drawRing(owner, ring, strokes, p, outline.clip, canDraw);
    }
}

/** Checks whether an outline's side can take the cell at (x, y), using `claims` indexed as
 *  `Painter.claims`. A cell that no edge has drawn in must be blank and show the background behind
 *  the outline's box. An edge's cell must belong to a weaker edge, or one that shares the cell:
 *  a box-drawing line that this one joins, or an eighth block of the same color. Its box's
 *  ancestors keep their edges (a popup's border around its buttons): those lie outside the box on
 *  its side of the run, and keep their cells when the run is too short for all, as borders do (Q2).
 *  But what shows through an ancestor's translucent background yields to the outline. */
function canTake(p: Painter, claims: readonly (Claim | undefined)[], x: number, y: number, outline: Outline,
                 side: string, claim: Claim): boolean {
    const cell = p.buffer.get(x, y);
    if (!cell || !isInside(x, y, outline.clip))
        return false;
    const old = claims[y * p.buffer.width + x];
    if (!old)
        return cell.ch === ' ' && cell.bg === outline.behind;
    const isInOwner = !!old.node && isAncestor(old.node, outline.owner.node);
    if (isInOwner || !old.thickness)
        return isInOwner && !old.thickness;
    const isTight = outline.stroke.style === 'tight';
    return (old.isLine && !isTight) || compareClaims(claim, old) > 0
        || (isTight && !!getEighthPair(old, tightLines[side], getStrokeColor(outline.stroke, p, x, y)));
}

/** Gets the cells of each side of a ring, between its corners: top, right, bottom and left. */
function getRingSides(ring: Rect): Rect[] {
    const x1 = ring.x + ring.width - 1, y1 = ring.y + ring.height - 1;
    return [{ x: ring.x + 1, y: ring.y, width: ring.width - 2, height: 1 },
            { x: x1, y: ring.y + 1, width: 1, height: ring.height - 2 },
            { x: ring.x + 1, y: y1, width: ring.width - 2, height: 1 },
            { x: ring.x, y: ring.y + 1, width: 1, height: ring.height - 2 }];
}

/** One side of a ring of lines (a border or an outline): its style, width in pixels and color. */
interface Stroke {
    style: string;
    px: number;
    color: number | undefined;
}

/** Draws a ring of lines on the cells at the edges of `box`: the strokes of its top, right, bottom
 *  and left sides, where given. Box-drawing sides join at the corners (rounded where the node's
 *  border is). `tight` sides are eighth blocks on each cell's inside edge, so that they hug what
 *  the ring surrounds (a border's content, an outline's box), and leave the corners blank.
 *  `canDraw`, if given, says which cells it may draw on. */
function drawRing(owner: Owner, box: Rect, strokes: (Stroke | undefined)[], p: Painter, clip: Rect,
                  canDraw?: (x: number, y: number) => boolean) {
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
            drawLine(owner, stroke, side, xa, ya, xb, yb, start, end, p, clip, canDraw);
    }
}

/** Draws a box without content that is thinner than half a cell but got a cell (a separator) as a
 *  line in its background color, which joins borders it touches. An end that lies on a line drawn
 *  already (a border that the separator overlaps with negative margins) joins it as a T, as `├` or
 *  `┤`, without crossing it. Returns false for other boxes. */
function paintThinLine(owner: Owner, box: Rect, color: number, p: Painter, clip: Rect) {
    const { node } = owner, { buffer } = p;
    const height = getContentlessSize(node, 'height'), width = getContentlessSize(node, 'width');
    const isRow = node.cells.contentheight !== undefined && height !== undefined && height < CellHeight / 2;
    const isColumn = node.cells.contentwidth !== undefined && width !== undefined && width < CellWidth / 2;
    if (!isRow && !isColumn)
        return false;
    const weight = (isRow ? height : width) as number >= 3 ? Weight.Heavy : Weight.Light;
    const [first, last] = isRow ? [box.x, box.x + box.width - 1] : [box.y, box.y + box.height - 1];
    forEachCell(box, clip, buffer, (x, y) => {
        const cell = buffer.get(x, y)!, at = isRow ? x : y;
        const before = cell.arms && at === first ? 0 : weight, after = cell.arms && at === last ? 0 : weight;
        buffer.drawArms(x, y, isRow ? packArms(0, 0, before, after) : packArms(before, after, 0, 0),
                        blendOver(color, cell.bg, p.background), clip);
        claimLine(p, x, y, { ...makeClaim(owner, undefined, weight), isLine: true });
    });
    return true;
}

/** Draws one side of a ring from (xa, ya) to (xb, yb), whose ends meet the perpendicular sides
 *  `start` and `end`, if those are drawn: box-drawing lines join them, making corners, and tight
 *  lines stop short of them; otherwise the line runs to the ring's edge. */
function drawLine(owner: Owner, stroke: Stroke, side: string, xa: number, ya: number, xb: number, yb: number,
                  start: Stroke | undefined, end: Stroke | undefined, p: Painter, clip: Rect,
                  canDraw?: (x: number, y: number) => boolean): void {
    const { node } = owner, { buffer } = p, style = stroke.style;
    const weight = getWeight(stroke);
    const dash = style === 'dashed' || style === 'dotted' ? style : undefined;
    const joins = (other: Stroke | undefined) => !!other && other.style !== 'tight' && style !== 'tight';
    const startJoins = joins(start), endJoins = joins(end);
    // (A side of a box one cell high or wide is a single cell, whose direction only its side tells)
    const isHorizontal = side === 'Top' || side === 'Bottom';
    const inward = isHorizontal ? (side === 'Top' ? down : up) : (side === 'Left' ? right : left);
    const length = isHorizontal ? xb - xa : yb - ya;
    for (let i = 0; i <= length; i++) {
        const x = isHorizontal ? xa + i : xa, y = isHorizontal ? ya : ya + i;
        if (!isInside(x, y, clip) || !buffer.get(x, y) || (canDraw && !canDraw(x, y)))
            continue;
        const fg = getStrokeColor(stroke, p, x, y), claim = makeLineClaim(owner, stroke, side, p, x, y);
        if (style === 'tight') {
            if (!(i === 0 && start) && !(i === length && end)) {
                // Two eighth blocks of one color share the cell, where a character shows both
                const combined = combineEighthClaims(getClaim(p, x, y), claim);
                buffer.drawBlock(x, y, combined.block ?? tightLines[side], fg, clip);
                setClaim(p, x, y, combined);
            }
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
        claimLine(p, x, y, claim);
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

function paintText(node: HostNode, p: Painter, clip: Rect): void {
    const { buffer, background } = p;
    const content = insetBox(node, { x: node.x, y: node.y, width: node.width, height: node.height }, true);
    const textClip = intersect(clip, content);
    for (const { parts, x: lineX, y } of getPlacedLines(node)) {
        for (const part of parts) {
            const style = part.piece.style, { background: color } = style, x = lineX + part.x;
            paintFaded(p, style.opacity, () => {
                if (color !== undefined)
                    forEachCell({ x, y, width: part.width, height: 1 }, textClip, buffer,
                                (cx, cy) => buffer.cover(cx, cy, color, background));
                const cellBg = buffer.get(Math.max(0, x), y)?.bg ?? DefaultColor;
                buffer.writeText(x, y, part.text, {
                    fg: blendOver(style.color, cellBg, background),
                    attrs: style.attrs,
                    underline: blendOver(style.underlineColor, cellBg, background),
                    link: style.link,
                }, textClip, cx => setClaim(p, cx, y, textClaim));
            });
        }
    }
}

/** Makes the claim of something that `owner` draws on its side `side` (if any), `thickness` eighths
 *  of a cell thick. */
function makeClaim(owner: Owner, side: string | undefined, thickness: number): Claim {
    return { node: owner.node, thickness, z: owner.z, px: side ? owner.node.edgePixels[side] ?? 0 : 0,
             order: owner.order, isLine: false };
}

/** Makes the claim of a side of a ring at (x, y). */
function makeLineClaim(owner: Owner, stroke: Stroke, side: string, p: Painter, x: number, y: number): Claim {
    const isTight = stroke.style === 'tight', claim = makeClaim(owner, side, getThickness(stroke));
    return isTight ? { ...claim, block: tightLines[side], fg: getStrokeColor(stroke, p, x, y) }
        : { ...claim, isLine: true };
}

/** Combines compatible eighth blocks, keeping the stronger owner and the combined shape so that
 *  a third edge cannot displace either block without beating the stronger claim. */
function combineEighthClaims(old: Claim | undefined, claim: Claim): Claim {
    const block = claim.block && claim.fg !== undefined ? getEighthPair(old, claim.block, claim.fg) : undefined;
    return block ? { ...(old && compareClaims(old, claim) > 0 ? old : claim), block, fg: claim.fg } : claim;
}

/** Gets the character that shows both the eighth block of a cell's claim and `block`, if both are
 *  in the color `fg` and such a character exists. */
function getEighthPair(claim: Claim | undefined, block: string, fg: number): string | undefined {
    return claim?.block && claim.fg === fg ? eighthPairs[claim.block + block] ?? eighthPairs[block + claim.block]
        : undefined;
}

/** Compares claims on a cell (positive if `a` is stronger): the thicker wins, then the higher
 *  zIndex, then the one whose side brings more pixels to its run, then the later in paint order. */
function compareClaims(a: Claim, b: Claim): number {
    return a.thickness - b.thickness || a.z - b.z || a.px - b.px || a.order - b.order;
}

/** Records a line's claim on a cell, where lines join: the stronger of the two claims stays. */
function claimLine(p: Painter, x: number, y: number, claim: Claim): void {
    const old = getClaim(p, x, y);
    if (!old?.isLine || compareClaims(claim, old) > 0)
        setClaim(p, x, y, claim);
}

function getClaim(p: Painter, x: number, y: number): Claim | undefined {
    return p.buffer.get(x, y) && p.claims[y * p.buffer.width + x];
}

function setClaim(p: Painter, x: number, y: number, claim: Claim | undefined): void {
    if (p.buffer.get(x, y))
        p.claims[y * p.buffer.width + x] = claim;
}

/** Gets how thick a line looks, in eighths of a cell: an eighth block or a light line 1, a heavy or
 *  double line 2. */
function getThickness(stroke: Stroke): number {
    return stroke.style === 'tight' || getWeight(stroke) === Weight.Light ? 1 : 2;
}

function getWeight(stroke: Stroke): Weight {
    return stroke.style === 'double' ? Weight.Double : stroke.px >= 3 ? Weight.Heavy : Weight.Light;
}

/** Gets the color of a line over the cell at (x, y). */
function getStrokeColor(stroke: Stroke, p: Painter, x: number, y: number): number {
    return blendOver(stroke.color, p.buffer.get(x, y)?.bg ?? DefaultColor, p.background);
}

/** Gets the sides of a box's content box (or padding box) that the cell at (x, y) lies on: none
 *  inside it, and two at a corner. */
function getSidesAt(x: number, y: number, content: Rect): string[] {
    const isOn = [y < content.y, y >= content.y + content.height, x < content.x, x >= content.x + content.width];
    return ['Top', 'Bottom', 'Left', 'Right'].filter((_, i) => isOn[i]);
}

function isAncestor(node: HostNode, of: HostNode): boolean {
    for (let n = of.parent; n; n = n.parent) {
        if (n === node)
            return true;
    }
    return false;
}

/** Yields positions lazily, so a clipped outline stops checking at its first unavailable cell. */
function* getCellPositions(rect: Rect): Generator<[number, number]> {
    for (let y = rect.y; y < rect.y + rect.height; y++) {
        for (let x = rect.x; x < rect.x + rect.width; x++)
            yield [x, y];
    }
}

/** Gets a box without its borders and, if `withPadding`, its padding: its padding box or content box. */
function insetBox(node: HostNode, box: Rect, withPadding: boolean): Rect {
    const c = node.cells;
    const get = (side: string) => (c[`border${side}Width`] ?? 0) + (withPadding ? c['padding' + side] ?? 0 : 0);
    const l = get('Left'), t = get('Top');
    return { x: box.x + l, y: box.y + t, width: Math.max(0, box.width - l - get('Right')),
             height: Math.max(0, box.height - t - get('Bottom')) };
}

function forEachCell(rect: Rect, clip: Rect, buffer: CellBuffer, action: (x: number, y: number) => void): void {
    const r = intersect(intersect(rect, clip), { x: 0, y: 0, width: buffer.width, height: buffer.height });
    for (let y = r.y; y < r.y + r.height; y++) {
        for (let x = r.x; x < r.x + r.width; x++)
            action(x, y);
    }
}

/** Gets the nodes painted inside a node, in paint order. Absolute boxes stay in their paragraph
 *  for painting and hit testing, so its opacity, clipping and pointer events apply to them. */
export function getPaintedChildren(node: HostNode): HostNode[] {
    return sortByZIndex(node.type === 'text' ? getShownBoxes(node)
        : node.children.filter(child => child.type !== 'raw' && !child.props.layer));
}

/** Orders children by `zIndex`, keeping tree order among equals. */
export function sortByZIndex(children: HostNode[]): HostNode[] {
    return children.some(c => typeof c.style.zIndex === 'number')
        ? children.map((child, i) => ({ child, i, z: typeof child.style.zIndex === 'number' ? child.style.zIndex : 0 }))
            .sort((a, b) => a.z - b.z || a.i - b.i).map(e => e.child)
        : children;
}
