import type { Matrix2D } from '../../all-purpose/geometry.js';
import { inBounds, makeMatrix, toLocal, type Bounds, type Point } from '../../geometry/matrices.js';
import type { DrawingHandle, DrawingHit, HitTestOptions, SvgShapeProps } from '../contracts/svg.js';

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
export function makeSvgDrawing<T>(getRoot: () => SvgHitNode<T> | undefined,
                                  read: (child: T) => SvgHitNode<T> | undefined,
                                  getScreenCTM: () => Matrix2D | null): DrawingHandle {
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
    getScreenCTM?(): Omit<Matrix2D, 'inverse' | 'transformPoint'> | null;
}

const tags: Record<string, SvgHitNode<Element>['type'] | undefined> = {
    svg: 'G', g: 'G', circle: 'Circle', ellipse: 'Ellipse', rect: 'Rect', line: 'Line',
    path: 'Path', polygon: 'Polygon', polyline: 'Polyline', image: 'Image', text: 'Text',
};

/** Queries SVG geometry in a browser without requiring the point to be on screen. */
export function makeWebSvgDrawing(getRoot: () => SvgHitSurface | null): DrawingHandle {
    return makeSvgDrawing(() => {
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
