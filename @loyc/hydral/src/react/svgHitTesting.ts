import type { SvgShapeProps } from './svg.js';

/** Queries a mounted drawing in viewBox coordinates, independently of pointer events. */
export interface DrawingHandle {
    /** Returns the frontmost hit, or undefined when nothing matches. */
    hitTest(x: number, y: number, options?: HitTestOptions): DrawingHit | undefined;
    /** Returns all hits from front to back. */
    hitTestAll(x: number, y: number, options?: HitTestOptions): DrawingHit[];
    /** Tests a named shape even when other shapes cover it. */
    contains(id: string, x: number, y: number): boolean;
    /** Gets the matrix that converts viewBox coordinates to client coordinates (those of pointer
     *  events), as `SVGGraphicsElement.getScreenCTM()` does; null before layout. Its inverse
     *  converts a pointer's position into the viewBox:
     *  `drawing.getScreenCTM()?.inverse().transformPoint({ x: e.clientX, y: e.clientY })`. */
    getScreenCTM(): DrawingMatrix | null;
}

/** The parts of a `DOMMatrix` that convert between coordinate systems: the affine matrix
 *  [a c e; b d f; 0 0 1], which takes (x, y) to (ax + cy + e, bx + dy + f). */
export interface DrawingMatrix {
    readonly a: number;
    readonly b: number;
    readonly c: number;
    readonly d: number;
    readonly e: number;
    readonly f: number;
    inverse(): DrawingMatrix;
    transformPoint(point: { x: number; y: number }): { x: number; y: number };
}

/** Controls which shapes participate in a point query. */
export interface HitTestOptions {
    /** Set false to skip geometry tests on shapes without an ID. Defaults to true. */
    includeUnnamed?: boolean;
}

/** Identifies a hit by the shape's registry name and optional SVG ID. */
export interface DrawingHit {
    type: 'Circle' | 'Ellipse' | 'Rect' | 'Line' | 'Path' | 'Polygon' | 'Polyline' | 'Image' | 'Text';
    id?: string;
}

type Point = { x: number; y: number };
type Bounds = Point & { width: number; height: number };
type Paint = Pick<SvgShapeProps, 'fill' | 'stroke' | 'strokeWidth'>;

/** Heads supply the mounted children in paint order and the renderer's geometry predicates.
 *  Both predicates receive the same point in the element's and its parent's coordinate systems. */
export interface SvgHitNode<T> {
    type: DrawingHit['type'] | 'G';
    props: SvgShapeProps;
    children?: ArrayLike<T>;
    /** Gets the image or label rectangle in local coordinates. A group can also supply its
     *  clipped bounds if insideClip tests the glyphs and misses spaces in the label. */
    getBBox?(): Bounds | undefined;
    contains?(local: Point, parent: Point, fill: boolean, stroke: boolean): boolean;
    insideClip?(local: Point, parent: Point): boolean;
}

/** Builds a live handle. Reading the tree on demand also sees independently updated children. */
export function createSvgDrawing<T>(getRoot: () => SvgHitNode<T> | undefined,
                                    read: (child: T) => SvgHitNode<T> | undefined,
                                    getScreenCTM: () => DrawingMatrix | null): DrawingHandle {
    return {
        hitTest: (x, y, options) => hits(x, y, options).next().value,
        hitTestAll: (x, y, options) => Array.from(hits(x, y, options)),
        contains: (id, x, y) => !!id && !hits(x, y, undefined, id).next().done,
        getScreenCTM,
    };

    function* hits(x: number, y: number, options?: HitTestOptions, id?: string): Generator<DrawingHit, undefined> {
        const root = getRoot();
        if (root && Number.isFinite(x) && Number.isFinite(y))
            yield* visit(root, { x, y }, {});

        function* visit(node: SvgHitNode<T>, parent: Point, inherited: Paint,
                        textOnly = false): Generator<DrawingHit> {
            const { type, props } = node;
            if (textOnly && type !== 'G' && type !== 'Text')
                return;
            if (type !== 'G' && (id ? props.id !== id : !props.id && options?.includeUnnamed === false))
                return;
            if (props.pointerEvents === 'none')
                return;
            const local = toLocal(parent, props.transform);
            if (!local)
                return;
            if (node.insideClip && !node.insideClip(local, parent)) {
                // Native group hit tests can miss spaces between letters. Allow the label
                // rectangle to count there without relaxing the clip for other shapes.
                if (type !== 'G' || !inBounds(local, node.getBBox?.()))
                    return;
                textOnly = true;
            }
            const { fill = inherited.fill, stroke = inherited.stroke, strokeWidth = inherited.strokeWidth } = props;
            if (type === 'G') {
                const children = node.children;
                if (!children)
                    return;
                const paint = { fill, stroke, strokeWidth };
                for (let i = children.length - 1; i >= 0; i--) {
                    const child = read(children[i]);
                    if (child)
                        yield* visit(child, local, paint, textOnly);
                }
            } else if (type === 'Image' || type === 'Text') {
                if (inBounds(local, node.getBBox?.()))
                    yield { type, id: props.id };
            } else {
                const filled = type !== 'Line' && fill !== 'none';
                const stroked = !!stroke && stroke !== 'none' && parseFloat(String(strokeWidth)) !== 0;
                if ((filled || stroked) && node.contains?.(local, parent, filled, stroked))
                    yield { type, id: props.id };
            }
        }
    }
}

// Both HTML and react-native-svg on the web expose this subset of the mounted SVG tree.
interface Element {
    localName: string;
    id: string;
    children: ArrayLike<Element>;
    ownerDocument: { defaultView: {
        getComputedStyle(element: Element): { pointerEvents: string };
    } | null };
    getAttribute(name: string): string | null;
    getBBox?(): Bounds;
    isPointInFill?(point: Point): boolean;
    isPointInStroke?(point: Point): boolean;
}

/** The SVG root can look up a clip without searching other drawings on the page. */
export interface SvgHitSurface extends Element {
    getElementById(id: string): Element | null;
    /** Browsers may return the older SVGMatrix, which has no `transformPoint()`. */
    getScreenCTM?(): Omit<DrawingMatrix, 'inverse' | 'transformPoint'> | null;
}

const tags: Record<string, SvgHitNode<Element>['type'] | undefined> = {
    svg: 'G', g: 'G', circle: 'Circle', ellipse: 'Ellipse', rect: 'Rect', line: 'Line',
    path: 'Path', polygon: 'Polygon', polyline: 'Polyline', image: 'Image', text: 'Text',
};

/** Queries SVG geometry in a browser without requiring the point to be on screen. */
export function createWebSvgDrawing(getRoot: () => SvgHitSurface | null): DrawingHandle {
    return createSvgDrawing(() => {
        const root = getRoot();
        return root ? read(root) : undefined;
    }, read, () => {
        const m = getRoot()?.getScreenCTM?.();
        return m ? makeMatrix(m.a, m.b, m.c, m.d, m.e, m.f) : null;
    });

    function read(element: Element): SvgHitNode<Element> | undefined {
        const type = tags[element.localName];
        if (type) {
            const attr = (name: string) => element.getAttribute(name) ?? undefined;
            const clip = attr('clip-path')?.match(/^url\(#(.+)\)$/)?.[1];
            return {
                type, children: type === 'G' ? element.children : undefined,
                props: {
                    id: element.id || undefined, transform: attr('transform'),
                    fill: attr('fill'), stroke: attr('stroke'), strokeWidth: attr('stroke-width'),
                    // react-native-web uses a CSS class. Defer the style lookup until after
                    // filtering by ID so named queries skip that work on unrelated shapes.
                    get pointerEvents() {
                        const value = attr('pointer-events') ??
                            element.ownerDocument.defaultView?.getComputedStyle(element).pointerEvents;
                        return value === 'none' ? 'none' as const : undefined;
                    },
                },
                insideClip: clip ? point => insideClip(clip, point) : undefined,
                getBBox: type === 'Text' || type === 'Image' ? () => element.getBBox?.() : undefined,
                contains: (point, _, fill, stroke) => !!(fill && element.isPointInFill?.(point)
                    || stroke && element.isPointInStroke?.(point)),
            };
        }
    }

    function insideClip(id: string, point: Point) {
        const clip = getRoot()?.getElementById(id);
        if (clip?.localName !== 'clipPath')
            return true;
        return Array.from(clip.children).some(shape => {
            const local = toLocal(point, shape.getAttribute('transform') ?? undefined);
            return local && shape.isPointInFill?.(local);
        });
    }
}

/** Makes the matrix that maps viewBox coordinates into `area`, the surface's box in client
 *  coordinates, as the surface's `viewBox` and `preserveAspectRatio` do (for heads without a
 *  browser's `getScreenCTM()`). Without a valid viewBox, the matrix only moves to the area. */
export function getViewBoxMatrix(area: Bounds, viewBox?: string, preserveAspectRatio = 'xMidYMid meet')
    : DrawingMatrix {
    const [minX, minY, width, height] = viewBox?.trim().split(/[\s,]+/).map(Number) ?? [];
    if (!(width > 0 && height > 0))
        return makeMatrix(1, 0, 0, 1, area.x, area.y);
    let sx = area.width / width, sy = area.height / height;
    const [align, meetOrSlice] = preserveAspectRatio.trim().split(/\s+/);
    if (align !== 'none')
        sx = sy = meetOrSlice === 'slice' ? Math.max(sx, sy) : Math.min(sx, sy);
    const alignX = align?.match(/^x(Min|Mid|Max)/)?.[1], alignY = align?.match(/Y(Min|Mid|Max)$/)?.[1];
    const tx = area.x - minX * sx + (area.width - width * sx) * fractions[alignX ?? 'Mid'];
    const ty = area.y - minY * sy + (area.height - height * sy) * fractions[alignY ?? 'Mid'];
    return makeMatrix(sx, 0, 0, sy, tx, ty);
}

const fractions: Record<string, number> = { Min: 0, Mid: 0.5, Max: 1 };

function makeMatrix(a: number, b: number, c: number, d: number, e: number, f: number): DrawingMatrix {
    return {
        a, b, c, d, e, f,
        inverse() {
            const det = a * d - b * c;
            return makeMatrix(d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det);
        },
        transformPoint: ({ x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f }),
    };
}

function inBounds({ x, y }: Point, box?: Bounds) {
    return box && box.width > 0 && box.height > 0 &&
        x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

/** Converts a parent point to local coordinates by undoing each SVG transform in list order. */
function toLocal(point: Point, transform?: string): Point | undefined {
    if (!transform)
        return point;
    let { x, y } = point;
    for (const match of transform.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
        const [a, b, c, d, e, f] = match[2].trim().split(/[\s,]+/).map(Number);
        const angle = a * Math.PI / 180;
        switch (match[1]) {
            case 'translate':
                x -= a;
                y -= b ?? 0;
                break;
            case 'scale':
                x /= a;
                y /= b ?? a;
                break;
            case 'rotate': {
                const cx = b ?? 0, cy = c ?? 0, cos = Math.cos(angle), sin = Math.sin(angle);
                const dx = x - cx, dy = y - cy;
                x = cx + dx * cos + dy * sin;
                y = cy - dx * sin + dy * cos;
                break;
            }
            case 'skewX':
                x -= y * Math.tan(angle);
                break;
            case 'skewY':
                y -= x * Math.tan(angle);
                break;
            case 'matrix': {
                const det = a * d - b * c, dx = x - e, dy = y - f;
                x = (d * dx - c * dy) / det;
                y = (a * dy - b * dx) / det;
                break;
            }
        }
    }
    if (Number.isFinite(x) && Number.isFinite(y))
        return { x, y };
}
