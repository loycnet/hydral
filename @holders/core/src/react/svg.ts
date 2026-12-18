import type { JSXElementConstructor, ReactElement, ReactNode, Ref } from 'react';

import type { WidgetProps } from './contracts.js';
import type { SvgGradient } from './svgGradients.js';
import type { DrawingHandle } from './svgHitTesting.js';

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

/** A click or tap. Coordinates are relative to the document or native root, in layout pixels. */
export interface SvgClickEvent {
    readonly pageX: number;
    readonly pageY: number;
    /** Skip the remaining handlers on enclosing groups and the surface. */
    stopPropagation(): void;
}

/** The pointer capture operations on the shape, group or surface handling the event. */
export interface DrawingPointerTarget {
    setPointerCapture(pointerId: number): void;
    releasePointerCapture(pointerId: number): void;
    hasPointerCapture(pointerId: number): boolean;
}

/** A browser pointer or a touch tracked by the Native responder. */
export interface DrawingPointerEvent extends SvgClickEvent {
    readonly pointerId: number;
    readonly pointerType: string;
    /** The browser's button index (0 for the primary button); native touch events omit it. */
    readonly button?: number;
    readonly currentTarget: DrawingPointerTarget;
}

/** Pointer handlers bubble from the hit shape or the element holding capture. */
export interface DrawingEvents {
    onPointerDown?(event: DrawingPointerEvent): void;
    onPointerMove?(event: DrawingPointerEvent): void;
    onPointerUp?(event: DrawingPointerEvent): void;
    onPointerCancel?(event: DrawingPointerEvent): void;
    /** Called on click or tap, starting at the hit element and bubbling up to the surface. */
    onClick?(event: SvgClickEvent): void;
}

interface Paint extends DrawingEvents {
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
export interface SvgProps extends WidgetProps, Children, ViewBox, Size, Paint {
    /** Queries the mounted drawing at a point in its viewBox. */
    ref?: Ref<DrawingHandle>;
    'aria-label'?: string;
    'aria-hidden'?: boolean;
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
