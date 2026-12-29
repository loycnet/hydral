import { getOpacity, packColor } from '@loyc/hydral';

import { Attr } from '../cells/buffer.js';
import type { CharacterStyle, PixelSize } from '../cells/displayList.js';
import { getTextWidth } from '../cells/width.js';
import { CellHeight, CellWidth, type HostNode } from './nodes.js';
import { applyTransform, getElements, getPaint, type Attributes, type PointConverter } from './svgMarkup.js';

// Turns the `s.Text`s of an `m.Svg` into runs of the terminal's own characters, since letters would be
// unreadable in the drawing's few pixels. A font's size only decides which row is nearest to the
// middle of its letters, and transforms only move text.

/** A run of text in a drawing, at a cell of the drawing's content box. */
export interface Label {
    /** The `s.Text` or `s.TSpan` that holds it. */
    node: HostNode;
    text: string;
    x: number;
    y: number;
    /** In cells. */
    width: number;
    style: CharacterStyle;
    /** Whether the pointer passes through it (`pointerEvents="none"`). */
    isIntangible: boolean;
}

/** What text gets from the elements around it. */
interface TextContext {
    attributes: Attributes;
    opacity: number;
    isIntangible: boolean;
    toBox: PointConverter;
}

/** Lays out the texts of a drawing in cells. `viewSize` is the size of its viewBox, and `findColor` gets
 *  the color of a paint. */
export function layOutLabels(surface: HostNode, toBox: PointConverter, viewSize: PixelSize,
                             findColor: (paint: string) => number | undefined): Label[] {
    const labels: Label[] = [], paint = getPaint(surface);
    visit(surface, { attributes: paint, opacity: toNumber(paint.opacity, 1), isIntangible: false, toBox });
    return labels;

    function visit(group: HostNode, context: TextContext) {
        for (const node of getElements(group)) {
            const { tag } = node.props.svg!;
            if (tag === 'g')
                visit(node, inherit(context, node));
            else if (tag === 'text')
                addText(node, inherit(context, node));
        }
    }

    /** Adds the runs of a text. Those from one absolute position to the next are a *chunk*, which
     *  `textAnchor` aligns as a whole. */
    function addText(text: HostNode, context: TextContext) {
        let chunk: Label[] = [], width = 0, x = 0, y = 0, anchor: unknown;
        collect(text, context);
        placeChunk();

        function collect(node: HostNode, context: TextContext) {
            const own = node.props.svg!.attributes, { attributes, toBox } = context;
            if (own.x !== undefined || own.y !== undefined) {
                // Without an x, the text goes on where the last chunk ended
                const end = own.x === undefined ? width : 0;
                placeChunk();
                width = end;
                x = toNumber(own.x, x, viewSize.width);
                y = toNumber(own.y, y, viewSize.height);
            }
            y += toNumber(own.dy, 0, viewSize.height);
            const dx = toBox({ x: x + toNumber(own.dx, 0, viewSize.width), y }).x - toBox({ x, y }).x;
            width += Math.round(dx / CellWidth) || 0;
            const middle = toBox({ x, y: y - toNumber(attributes.fontSize, 16) * MiddleOfLetters });
            const fill = attributes.fill?.toString() ?? 'black';
            for (const child of node.children) {
                if (child.type === 'raw' && !child.hidden) {
                    const spaced = child.text.replace(/\s+/g, ' ');
                    const run = chunk.length && !chunk[chunk.length - 1].text.endsWith(' ') ? spaced : spaced.trimStart();
                    if (run && Number.isFinite(middle.x) && fill !== 'none') {
                        anchor = chunk.length ? anchor : attributes.textAnchor;
                        chunk.push({ node, text: run, x: middle.x / CellWidth + width, y: Math.floor(middle.y / CellHeight),
                                     width: getTextWidth(run), style: getStyle(fill, context),
                                     isIntangible: context.isIntangible });
                        width += getTextWidth(run);
                    }
                } else if (child.type === 'shape' && !child.hidden && child.props.svg!.tag === 'tspan')
                    collect(child, inherit(context, child));
            }
        }

        function placeChunk() {
            const shift = anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0;
            for (const label of chunk)
                labels.push({ ...label, x: Math.round(label.x - shift) });
            chunk = [];
            width = 0;
        }
    }

    function getStyle(fill: string, { attributes, opacity }: TextContext): CharacterStyle {
        const color = findColor(/^currentColor$/i.test(fill) ? attributes.color?.toString() ?? 'black' : fill);
        const { fontWeight, fontStyle } = attributes;
        return {
            color: color === undefined ? undefined : packColor(color >> 16 & 255, color >> 8 & 255, color & 255,
                getOpacity(color) * opacity * toNumber(attributes.fillOpacity, 1)),
            attrs: (fontWeight === 'bold' || Number(fontWeight) >= 600 ? Attr.Bold : 0)
                | (fontStyle === 'italic' || fontStyle === 'oblique' ? Attr.Italic : 0),
            underlineColor: undefined, link: undefined,
        };
    }
}

/** How far above the baseline the middle of a font's capitals is, as a part of the font's size. */
const MiddleOfLetters = 0.35;

function inherit(context: TextContext, node: HostNode): TextContext {
    const { attributes } = node.props.svg!;
    const given = Object.fromEntries(Object.entries(attributes).filter(([, value]) => value !== undefined));
    return {
        attributes: { ...context.attributes, ...given },
        opacity: context.opacity * toNumber(attributes.opacity, 1),
        isIntangible: context.isIntangible || attributes.pointerEvents === 'none',
        toBox: applyTransform(context.toBox, attributes.transform?.toString()),
    };
}

/** Converts a length or an opacity to a number. A percentage is a part of `whole`. */
function toNumber(value: unknown, otherwise: number, whole = 1): number {
    const number = parseFloat(String(value));
    return Number.isNaN(number) ? otherwise : String(value).trim().endsWith('%') ? number / 100 * whole : number;
}
