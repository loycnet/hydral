// Generic 2D geometry types shared across Hydral packages and heads.

/** A point or a rectangle in window or local coordinates, such as a DOMRect (used e.g. for
 *  `PopupAnchor` and `Measurable.getBoundingClientRect`). */
export interface PointOrRect {
    x: number;
    y: number;
    width?: number;
    height?: number;
}

/** A rectangle given by its four edge coordinates, such as a DOMRect (used e.g. by `placePopup`). */
export interface EdgeRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/** Space reserved along each edge of a rectangle, in pixels (used e.g. by `layOutAdornments`). */
export interface Insets {
    top: number;
    right: number;
    bottom: number;
    left: number;
}

/** A width and height, in pixels or layout units. */
export interface Size {
    width: number;
    height: number;
}

/** One of the four cardinal directions (used e.g. by `getTriangleStyle` and terminal pointer mode). */
export type Direction = 'up' | 'down' | 'left' | 'right';

/** The parts of a `DOMMatrix` that convert between 2D coordinate systems: the affine matrix
 *  [a c e; b d f; 0 0 1], which takes (x, y) to (ax + cy + e, bx + dy + f). Used e.g. by
 *  `DrawingHandle.getScreenCTM`. */
export interface Matrix2D {
    readonly a: number;
    readonly b: number;
    readonly c: number;
    readonly d: number;
    readonly e: number;
    readonly f: number;
    inverse(): Matrix2D;
    transformPoint(point: { x: number; y: number }): { x: number; y: number };
}

/** Something that measures itself, such as an HTML element. */
export interface Measurable {
    getBoundingClientRect(): PointOrRect;
}

/** What a popup appears next to: a point or rectangle, something that measures itself (such as an
 *  HTML element, which the popup then follows when the page scrolls), or a ref to either. */
export type PopupAnchor = PointOrRect | Measurable | { readonly current: PointOrRect | Measurable | null };
