import { formatColorCode } from '@loyc/hydral';
import type { DrawingHit } from '@loyc/hydral/react';
import { makeMatrix, toLocal, type Bounds, type Point } from '@loyc/hydral/impl';

import { toColor } from '../ansi/colors.js';
import type { HostNode } from './nodes.js';

// Turns the shapes of an `m.Svg`, which are host nodes, into SVG text for the rasterizer: as they are
// for the picture, or in one color each for hit testing (see drawing.ts). It leaves out text.

export type { Bounds, Point };

/** The SVG element that a host node of a drawing stands for: `svg`, or one inside it. */
export interface SvgElement {
    tag: string;
    attributes: Attributes;
    /** What `DrawingHandle` calls the shape, if its queries can find it. */
    type?: DrawingHit['type'];
}

/** Attributes by their names in JSX. Values other than strings and numbers are ignored. */
export type Attributes = Readonly<Record<string, unknown>>;

/** Converts a point from the coordinates inside an element to those of the drawing's content box, in
 *  layout pixels. */
export type PointConverter = (point: Point) => Point;

/** What an element gets from those around it. */
interface Context {
    /** A point that the picture shows, in the coordinates of the element; undefined inside definitions. */
    visible: Point | undefined;
    fill?: unknown;
    stroke?: unknown;
    strokeWidth?: unknown;
}

/** Gets SVG text that draws the shapes of a drawing, or '' if there are none. `visible` is a point of the
 *  viewBox that the picture shows. */
export function serializeShapes(surface: HostNode, visible: Point | undefined): string {
    const shapes = serializeChildren(surface, { visible }, formatAttribute);
    return shapes && writeElement('g', getPaint(surface), shapes, formatAttribute, visible);
}

/** Gets SVG text that defines what paints refer to, without drawing it. */
export function definePaints(surface: HostNode): string {
    return `<g display="none">${serializeChildren(surface, { visible: undefined }, formatAttribute)}</g>`;
}

function serializeChildren(node: HostNode, context: Context, format: Formatter): string {
    return getElements(node).map(child => {
        const { tag, attributes, type } = child.props.svg!, { fill = context.fill, stroke = context.stroke, color } = attributes;
        if (tag === 'text')
            return '';
        // resvg gives an inherited `currentColor` the color of the element that has the attribute, not
        // that of the shape, so repeat it on elements with a color
        const paints = color === undefined ? undefined
            : Object.fromEntries(Object.entries({ fill, stroke }).filter(([, paint]) => paint === 'currentColor'));
        const isDrawn = tag === 'g' || tag === 'use' || !!type;
        const visible = isDrawn && context.visible ? toLocal(context.visible, attributes.transform?.toString()) : undefined;
        return writeElement(tag, { ...attributes, ...paints }, serializeChildren(child, { visible, fill, stroke }, format),
                            format, visible);
    }).join('');
}

/** Gets SVG text that draws the shapes that a pointer can hit, except text, each in the color that
 *  `getColor` gives, or not if that is undefined. Lines are at least `MinHitWidth` wide. `scale` is the
 *  size of a unit of the viewBox in layout pixels, and `visible` as in `serializeShapes`. */
export function serializeForHits(surface: HostNode, visible: Point, scale: number,
                                 getColor: (shape: HostNode) => number | undefined): string {
    const shapes = visit(surface, getPaint(surface), { visible, fill: 'black', strokeWidth: 1 }, scale);
    // Clips and `s.Use` refer to other elements
    const definitions = /href="|url\(/.test(shapes) ? serializeChildren(surface, { visible: undefined }, formatForHits) : '';
    return `<g display="none">${definitions}</g>${shapes}`;

    function visit(node: HostNode, { id: _, ...attributes }: Attributes, context: Context, scale: number): string {
        const color = getColor(node), { tag, type } = node.props.svg!, { visible } = context;
        const { fill = context.fill, stroke = context.stroke, strokeWidth = context.strokeWidth } = attributes;
        if (isGroupOrSurface(node)) {
            const inner = getElements(node).filter(canHit).map(child => {
                const own = child.props.svg!.attributes, transform = own.transform?.toString();
                return visit(child, own, { visible: visible && toLocal(visible, transform), fill, stroke, strokeWidth },
                             scale * getScale(transform));
            }).join('');
            return inner && writeElement('g', attributes, inner, formatForHits, visible);
        }
        const width = Number(strokeWidth) > 0 && scale > 0 ? Math.max(Number(strokeWidth), MinHitWidth / scale) : strokeWidth;
        const paint = type === 'Image' ? { fill: 'black', stroke: 'none' } : { fill, stroke, strokeWidth: width };
        return color === undefined ? '' : writeElement(type === 'Image' ? 'rect' : tag, { ...attributes, ...paint }, '',
            formatForHits, visible, ` color="${formatColorCode(color)}"`);
    }
}

/** The least width of a line, in layout pixels, for hit testing. Without smoothing, a line thinner than
 *  a pixel of the hit picture would have gaps. */
const MinHitWidth = 3;

/** A shape that a pointer can hit. */
export interface Shape {
    node: HostNode;
    /** Undefined for an `s.Use`, which pointer events reach but queries do not. */
    type: DrawingHit['type'] | undefined;
    id: string | undefined;
}

/** Lists the shapes in a drawing or a group that a pointer can hit, in paint order, except text. */
export function listShapes(node: HostNode): Shape[] {
    return getElements(node).filter(canHit).flatMap(child =>
        isGroupOrSurface(child) ? listShapes(child) : { node: child, type: child.props.svg!.type, id: child.props.id });
}

/** Whether a pointer can hit an element or, if it is a group, those in it. */
function canHit({ props: { svg } }: HostNode): boolean {
    const { tag, type, attributes } = svg!;
    return attributes.pointerEvents !== 'none' && (tag === 'g' || tag === 'use' || (!!type && type !== 'Text'));
}

function isGroupOrSurface({ props: { svg } }: HostNode): boolean {
    return svg!.tag === 'g' || svg!.tag === 'svg';
}

/** Gets the SVG elements in a node, except hidden ones. */
export function getElements(node: HostNode): HostNode[] {
    return node.children.filter(child => child.type === 'shape' && !child.hidden);
}

/** Gets the attributes of the surface that its shapes inherit. */
export function getPaint(surface: HostNode): Attributes {
    const { viewBox: _, preserveAspectRatio: _p, ...paint } = surface.props.svg!.attributes;
    return paint;
}

/** Writes an element. resvg draws one with an opacity, a clip or a mask in a layer as big as what is in
 *  it, and crashes if none of that is in the picture. So such an element gets a group with an
 *  invisible dot at `visible`, a point of the picture in the element's coordinates. */
function writeElement(tag: string, attributes: Attributes, inner: string, format: Formatter, visible: Point | undefined,
                      suffix = ''): string {
    const { transform, clipPath, mask, opacity, ...rest } = attributes;
    const layer = formatAttributes({ clipPath, mask, opacity }, format);
    const write = (own: Attributes) => `<${tag}${formatAttributes(own, format)}${suffix}>${inner}</${tag}>`;
    return !layer || !visible ? write(attributes)
        : `<g${formatAttributes({ transform }, format)}${layer}>`
            + `<rect x="${visible.x}" y="${visible.y}" width=".001" height=".001" fill-opacity="0"/>${write(rest)}</g>`;
}

/** Returns undefined for attributes to leave out. */
type Formatter = (name: string, value: string | number) => string | number | undefined;

/** Formats attributes, each with a space before it. */
export function formatAttributes(attributes: Attributes, format: Formatter = formatAttribute): string {
    return Object.entries(attributes).map(([name, value]) => {
        const isPlain = (typeof value === 'string' || typeof value === 'number') && attributeName.test(name);
        const formatted = isPlain ? format(name, value) : undefined;
        const svgName = keepsCase.test(name) ? name : name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
        return formatted === undefined ? '' : ` ${svgName}="${escapeXml(String(formatted))}"`;
    }).join('');
}

const attributeName = /^[a-z][a-z\d]*$/i;
/** The names that SVG writes as JSX does. Others, such as `strokeWidth`, have hyphens. */
const keepsCase = /^(viewBox|preserveAspectRatio|startOffset|\w+(Units|Transform))$/;

/** Rewrites the colors that the head can parse, as resvg does not know all of CSS's notations. */
function formatAttribute(name: string, value: string | number): string | number | undefined {
    const color = /^(fill|stroke|color|stopColor)$/.test(name) ? toColor(value) : undefined;
    return name === 'opacity' && Number(value) === 1 ? undefined : color === undefined ? value : formatColorCode(color);
}

/** Keeps the geometry of elements, and paints in `currentColor`, whatever their colors and opacity. */
function formatForHits(name: string, value: string | number): string | number | undefined {
    return name === 'fill' || name === 'stroke' ? value === 'none' ? value : 'currentColor'
        : /^(color|mask|opacity|fillOpacity|strokeOpacity)$/.test(name) ? undefined : value;
}

export function escapeXml(text: string): string {
    // XML does not allow most control characters, even escaped
    return text.replace(/[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '')
        .replace(/[&<>"\t\n\r]/g, ch => `&#${ch.charCodeAt(0)};`);
}

/** Makes the converter for the inside of an element with the attribute `transform`. */
export function applyTransform(convert: PointConverter, transform: string | undefined): PointConverter {
    const matrix = transform === undefined ? undefined : getMatrix(transform);
    return matrix ? point => convert(matrix.transformPoint(point)) : convert;
}

/** Gets how much a `transform` enlarges lengths: the average, if it stretches. */
function getScale(transform: string | undefined): number {
    const { a, b, c, d } = transform === undefined ? identity : getMatrix(transform);
    return Math.sqrt(Math.abs(a * d - b * c)) || 0;
}

const identity = makeMatrix(1, 0, 0, 1, 0, 0);

/** Gets the matrix of a `transform`: all zeros or NaN if it makes everything vanish. */
function getMatrix(transform: string) {
    // `toLocal` converts the other way, so invert what it does
    const [o, x, y] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }].map(point => toLocal(point, transform));
    return o && x && y ? makeMatrix(x.x - o.x, x.y - o.y, y.x - o.x, y.y - o.y, o.x, o.y).inverse()
        : makeMatrix(0, 0, 0, 0, 0, 0);
}
