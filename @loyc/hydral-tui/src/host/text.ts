import { isVisibleColor, toColor } from '../ansi/colors.js';
import { Attr } from '../cells/buffer.js';
import { getTextWidth } from '../cells/width.js';
import { splitAtWidth } from '../cells/wrapping.js';
import type { HostNode, HostStyle } from './nodes.js';

// Text in the host tree: an outermost <Text> holds strings and nested <Text>s (spans), which flow
// together as one paragraph. Newlines break lines; otherwise lines wrap between words, and a word
// longer than a line breaks between characters. Spaces are kept as written. A <Box> in a text is an
// item of the paragraph that does not break, as `inline-block` is in CSS: it is laid out by itself
// and wraps as a word does, and the text beside it is in the same row as its last row. One with
// `position: 'absolute'` takes no room in the paragraph; the box around the paragraph lays it out.

/** How a run of text looks. */
export interface TextRunStyle {
    color: number | undefined;
    background: number | undefined;
    attrs: number;
    underlineColor: number | undefined;
    /** The opacity of the spans that the text is in (the paragraph's own applies to its whole box). */
    opacity: number;
    /** The URL of a hyperlink (see `HostProps.href`). */
    link: string | undefined;
}

/** A string of a paragraph, or a box in it (whose `text` is ''), with its style and the text node
 *  that it is in (for hit testing). */
export interface TextPiece {
    text: string;
    node: HostNode;
    style: TextRunStyle;
    box?: InlineBox;
}

/** A box in a paragraph, with its size in cells, including its margins. */
export interface InlineBox {
    node: HostNode;
    width: number;
    height: number;
}

/** A piece's text placed on a line, `x` cells from the line's start. */
export interface PlacedText {
    text: string;
    x: number;
    width: number;
    piece: TextPiece;
    /** Whether an ellipsis excludes this box from the line. */
    isTruncated?: boolean;
}

export interface TextLine {
    parts: PlacedText[];
    width: number;
    /** The height in rows: 1, or that of its tallest box. */
    height: number;
}

/** Gets the strings and boxes of a paragraph with their styles, in order, measuring the boxes with
 *  `measureBox`. Nested text takes its parent's text style where its own does not say otherwise. */
export function collectTextPieces(paragraph: HostNode, measureBox: (box: HostNode) => InlineBox): TextPiece[] {
    const pieces: TextPiece[] = [];
    collect(paragraph, getRunStyle(paragraph, undefined));
    return pieces;

    function collect(node: HostNode, style: TextRunStyle) {
        for (const child of node.children) {
            if (child.hidden)
                continue;
            if (child.type === 'raw') {
                if (child.text)
                    pieces.push({ text: child.text, node, style });
            } else if (isShownBox(child)) {
                if (!isAbsolute(child))
                    pieces.push({ text: '', node, style, box: measureBox(child) });
            } else if (child.type === 'text' && child.style.display !== 'none')
                collect(child, getRunStyle(child, style));
        }
    }
}

/** Gets the boxes that flow in a paragraph, also those in its spans. */
export function getInlineBoxes(text: HostNode): HostNode[] {
    return getShownBoxes(text).filter(box => !isAbsolute(box));
}

/** Gets the nodes that a box lays out: its children, except layers, and the absolute boxes in its
 *  paragraphs. Painting follows the text hierarchy so paragraph effects still apply. */
export function getBoxChildren(box: HostNode): HostNode[] {
    return box.children.filter(child => child.type !== 'raw' && !child.props.layer).flatMap(child =>
        child.type === 'text' ? [child, ...getShownBoxes(child).filter(isAbsolute)] : [child]);
}

/** Gets the boxes in a text and in its spans, except layers and hidden ones. */
export function getShownBoxes(text: HostNode): HostNode[] {
    if (text.hidden || text.style.display === 'none')
        return [];
    return text.children.flatMap(child => isShownBox(child) ? [child]
        : child.type === 'text' ? getShownBoxes(child) : []);
}

function isShownBox(child: HostNode): boolean {
    return child.type === 'box' && !child.props.layer && !child.hidden && child.style.display !== 'none';
}

function isAbsolute(box: HostNode): boolean {
    return box.style.position === 'absolute';
}

const textProperties = ['color', 'fontWeight', 'fontStyle', 'textDecorationLine', 'textDecorationColor', 'textAlign',
                        'whiteSpace', 'textOverflow', 'transition'];

/** Picks the text properties of a box's style, for bare text inside the box. */
export function pickTextStyle(style: HostStyle): HostStyle {
    return Object.fromEntries(textProperties.filter(name => style[name] !== undefined)
        .map(name => [name, style[name]]));
}

/** Gets the run style of a text node from its style and `href`; properties it leaves undefined come
 *  from `parent`. */
export function getRunStyle(node: HostNode, parent: TextRunStyle | undefined): TextRunStyle {
    const style = node.style;
    const weight = style.fontWeight, fontStyle = style.fontStyle, decoration = style.textDecorationLine;
    let attrs = parent?.attrs ?? 0;
    if (weight !== undefined)
        attrs = Number(weight) >= 600 || weight === 'bold' ? attrs | Attr.Bold : attrs & ~Attr.Bold;
    if (fontStyle !== undefined)
        attrs = fontStyle === 'italic' || fontStyle === 'oblique' ? attrs | Attr.Italic : attrs & ~Attr.Italic;
    if (decoration !== undefined) {
        const text = String(decoration);
        attrs &= ~(Attr.Underline | Attr.Strike | Attr.Overline);
        attrs |= (text.includes('underline') ? Attr.Underline : 0) | (text.includes('line-through') ? Attr.Strike : 0)
            | (text.includes('overline') ? Attr.Overline : 0);
    }
    return {
        color: toColor(style.color) ?? parent?.color,
        // A nested span paints its own background; the paragraph's is painted as its box's
        background: parent && isVisibleColor(style.backgroundColor) ? toColor(style.backgroundColor) : undefined,
        attrs,
        underlineColor: toColor(style.textDecorationColor) ?? parent?.underlineColor,
        opacity: parent ? getNodeOpacity(node) : 1,
        link: node.props.href ?? parent?.link,
    };
}

/** Gets a node's `opacity`, from 0 (invisible) to 1, times that of the spans that it is in, which are
 *  not painted as nodes. */
export function getNodeOpacity(node: HostNode): number {
    return Number(node.style.opacity ?? 1) * (node.parent?.isNestedText ? getNodeOpacity(node.parent) : 1);
}

/** Lays out a paragraph's pieces in lines at most `maxWidth` cells wide (unless `noWrap`, which
 *  breaks lines only at newlines). With `ellipsis`, a line too long ends in "…". */
export function layoutText(pieces: readonly TextPiece[], maxWidth: number, noWrap = false, ellipsis = false)
    : TextLine[] {
    const lines: TextLine[] = [];
    if (!pieces.length)
        return lines;
    let line = makeLine(), softBreak = false;
    for (const piece of pieces) {
        if (piece.box) {
            const { width, height } = piece.box;
            if (!noWrap && line.width > 0 && line.width + width > maxWidth)
                newLine(true);
            add('', piece, width);
            line.height = Math.max(line.height, height);
        }
        for (const token of piece.text.match(/\n|[ \t]+|[^ \t\n]+/g) ?? []) {
            if (token === '\n') {
                newLine(false);
                continue;
            }
            const isSpace = token[0] === ' ' || token[0] === '\t';
            if (isSpace && softBreak && line.width === 0)
                continue; // a wrapped line does not start with the spaces it wrapped at
            let text = token, width = getTextWidth(text);
            if (!noWrap && !isSpace && line.width + width > maxWidth) {
                if (line.width > 0)
                    newLine(true);
                while (width > maxWidth && maxWidth > 0) {
                    const [head, rest] = splitAtWidth(text, maxWidth);
                    add(head, piece);
                    newLine(true);
                    text = rest;
                    width = getTextWidth(rest);
                }
            }
            add(text, piece);
        }
    }
    lines.push(trimEnd(line));
    return ellipsis ? lines.map(l => truncate(l, maxWidth)) : lines;

    function add(text: string, piece: TextPiece, width = getTextWidth(text)) {
        if (!text && !piece.box)
            return;
        const last = line.parts[line.parts.length - 1];
        if (last && last.piece === piece) {
            last.text += text;
            last.width += width;
        } else
            line.parts.push({ text, x: line.width, width, piece });
        line.width += width;
    }
    function newLine(soft: boolean) {
        lines.push(trimEnd(line));
        line = makeLine();
        softBreak = soft;
    }
}

function makeLine(): TextLine {
    return { parts: [], width: 0, height: 1 };
}

/** Gets the width of the widest line. */
export function getLinesWidth(lines: readonly TextLine[]): number {
    return lines.reduce((max, line) => Math.max(max, line.width), 0);
}

/** Gets the horizontal offset used to paint and hit test an aligned line in its content box. */
export function getTextLineOffset(line: TextLine, width: number, align: HostStyle['textAlign']): number {
    return align === 'center' ? Math.floor((width - line.width) / 2)
        : align === 'right' || align === 'end' ? width - line.width : 0;
}

/** Removes the spaces at a line's end, which a wrapped line ends with. */
function trimEnd(line: TextLine): TextLine {
    for (let last = line.parts[line.parts.length - 1]; last && /[ \t]$/.test(last.text);
         last = line.parts[line.parts.length - 1]) {
        const trimmed = last.text.replace(/[ \t]+$/, '');
        line.width -= last.width - getTextWidth(trimmed);
        if (trimmed) {
            last.width = getTextWidth(trimmed);
            last.text = trimmed;
            break;
        }
        line.parts.pop();
    }
    return line;
}

/** Shortens a line to `maxWidth` cells, ending it with "…", and marks excluded boxes. */
function truncate(line: TextLine, maxWidth: number): TextLine {
    if (line.width <= maxWidth || maxWidth <= 0)
        return line;
    const parts: PlacedText[] = [];
    let width = 0;
    for (const [i, part] of line.parts.entries()) {
        if (width + part.width <= maxWidth - 1) {
            parts.push(part);
            width += part.width;
        } else {
            const [head] = splitAtWidth(part.text, maxWidth - 1 - width, false);
            const headWidth = getTextWidth(head);
            parts.push({ ...part, text: head + '…', width: headWidth + 1, piece: { ...part.piece, box: undefined } });
            width += headWidth + 1;
            parts.push(...line.parts.slice(i).filter(p => p.piece.box)
                .map(p => ({ ...p, x: maxWidth, isTruncated: true })));
            break;
        }
    }
    return { ...line, parts, width };
}
