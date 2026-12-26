import type { JSXElementConstructor, ReactElement, ReactNode, Ref } from 'react';

import type { Matrix2D } from '../../all-purpose/geometry.js';
import type { ElementProps } from './contracts.js';
import type { PointerHandlers } from '../all-purpose/events.js';

/** A gradient for an SVG fill or stroke, made by `linearGradient` or `radialGradient`. */
export interface SvgGradient {
    readonly type: 'LinearGradient' | 'RadialGradient';
    readonly colors: Readonly<[string, string, ...string[]]>;
}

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
    getScreenCTM(): Matrix2D | null;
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

/** SVG lengths can be numbers in user units or strings such as "50%". */
export type SvgLength = number | string;
type Units = 'userSpaceOnUse' | 'objectBoundingBox';
type Rule = 'nonzero' | 'evenodd';
type Children = { children?: ReactNode };
type Definition = Children & { id: string };
type ViewBox = { viewBox?: string; preserveAspectRatio?: string };
type Size = { width?: SvgLength; height?: SvgLength };
type Position = { x?: SvgLength; y?: SvgLength };
type Center = { cx?: SvgLength; cy?: SvgLength };
type Radii = { rx?: SvgLength; ry?: SvgLength };
type Endpoints = { x1?: SvgLength; y1?: SvgLength; x2?: SvgLength; y2?: SvgLength };

/** A color, a reference such as `url(#water)`, or an inline gradient. */
export type SvgPaint = string | SvgGradient;

interface Paint extends PointerHandlers {
    color?: string;
    fill?: SvgPaint;
    fillOpacity?: SvgLength;
    fillRule?: Rule;
    stroke?: SvgPaint;
    strokeWidth?: SvgLength;
    strokeOpacity?: SvgLength;
    strokeLinecap?: 'butt' | 'round' | 'square';
    strokeLinejoin?: 'miter' | 'round' | 'bevel';
    strokeMiterlimit?: SvgLength;
    strokeDasharray?: string | number;
    strokeDashoffset?: SvgLength;
    opacity?: SvgLength;
    pointerEvents?: 'auto' | 'none';
}

/** The drawing surface participates in widget layout and styling. Inside it, use SVG attributes. */
export interface SvgProps extends ElementProps, Children, ViewBox, Size, Paint {
    /** Queries the mounted drawing at a point in its viewBox. */
    ref?: Ref<DrawingHandle>;
    'aria-label'?: string;
    'aria-hidden'?: boolean;
    /** 0 puts the surface in the tab order, so that it gets the focus and key events, as an
     *  interactive drawing such as a color wheel needs; -1 lets code focus it. */
    tabIndex?: 0 | -1;
    /** Shown instead of the drawing by the terminal head, in which a drawing needs many characters to
     *  be readable: e.g. `▁▃▅▇` for a sparkline. */
    fallback?: ReactNode;
}

/** Attributes shared by drawable elements and groups. Use `url(#id)` for clips and masks. */
export interface SvgShapeProps extends Paint {
    id?: string;
    transform?: string;
    clipPath?: string;
    clipRule?: Rule;
    mask?: string;
    vectorEffect?: 'none' | 'non-scaling-stroke';
    /** Names the element as a part of the drawing, so that the style sheet can style it like a
     *  part of a widget, e.g. `'Svg face'` or `'& face'` in the surface's `style`. Its `color`
     *  becomes the element's `currentColor`, so paint it with `fill="currentColor"`. A group's
     *  part is the parent of the parts inside it. */
    part?: string;
    /** States of the part, e.g. `['pressed']`, for selectors such as `'& up:pressed face'`. */
    partStates?: readonly string[];
}

interface Font {
    fontFamily?: string;
    fontSize?: SvgLength;
    fontWeight?: string | number;
    fontStyle?: 'normal' | 'italic' | 'oblique';
    textAnchor?: 'start' | 'middle' | 'end';
    letterSpacing?: SvgLength;
}

type TextChild = string | number | ReactElement | TextChild[];

/** `Text` and `TSpan` accept both absolute positions (`x`, `y`) and offsets (`dx`, `dy`). */
export interface SvgTextProps extends SvgShapeProps, Position, Font {
    children?: TextChild;
    dx?: SvgLength;
    dy?: SvgLength;
    rotate?: SvgLength;
}

interface Gradient {
    id: string;
    gradientUnits?: Units;
    gradientTransform?: string;
    children: ReactElement[];
}

/** The `d` attribute holds SVG path commands such as `M0 0L10 10`. */
export interface SvgPathProps extends SvgShapeProps { d: string }
/** The center (`cx`, `cy`) defaults to the origin. */
export interface SvgCircleProps extends SvgShapeProps, Center { r: SvgLength }
/** `x` and `y` locate the upper left corner. Use `rx` and `ry` to round the corners. */
export interface SvgRectProps extends SvgShapeProps, Position, Size, Radii {}

/** Props by element name. Use the same camelCase attributes as React's inline SVG. */
export interface SvgElementProps {
    G: SvgShapeProps & Children & Font;
    Path: SvgPathProps;
    Circle: SvgCircleProps;
    Rect: SvgRectProps;
    Ellipse: SvgShapeProps & Center & Radii;
    Line: SvgShapeProps & Endpoints;
    Polyline: SvgShapeProps & { points: string };
    Polygon: SvgShapeProps & { points: string };
    Text: SvgTextProps;
    TSpan: SvgTextProps;
    TextPath: SvgShapeProps & Font & { href: string; startOffset?: SvgLength; children?: TextChild };
    Image: SvgShapeProps & Position & Size & { href: string; preserveAspectRatio?: string };
    Defs: Children;
    Symbol: Definition & ViewBox;
    Use: SvgShapeProps & Position & Size & { href: string };
    ClipPath: Definition;
    Mask: Definition & Position & Size & { maskUnits?: Units; maskContentUnits?: Units };
    Pattern: Definition & Position & Size & ViewBox & {
        patternUnits?: Units; patternContentUnits?: Units; patternTransform?: string;
    };
    LinearGradient: Gradient & Endpoints;
    RadialGradient: Gradient & Center & { r?: SvgLength; fx?: SvgLength; fy?: SvgLength };
    Stop: { offset: SvgLength; stopColor?: string; stopOpacity?: SvgLength };
}

/** Expose just the shared props in JSX. A union with a tag name would let JSX accept all DOM
 *  attributes, including browser-only handlers such as onMouseEnter. */
export type SvgElements = {
    [K in keyof SvgElementProps]: JSXElementConstructor<SvgElementProps[K]>;
};

/** The HTML head can install the SVG tags themselves, with no intervening React components. */
export type SvgImplementations = {
    [K in keyof SvgElements]: SvgElements[K] | (K extends 'TSpan' ? 'tspan' : Uncapitalize<K>);
};
