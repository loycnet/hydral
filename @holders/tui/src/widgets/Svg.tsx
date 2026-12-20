import {
    pickAccessibilityProps, pickWidgetEvents, type DrawingHandle, type SvgImplementations, type SvgProps,
} from '@holders/core/react';
import { useImperativeHandle } from 'react';

import { Box } from '../host/components.js';
import { replaceAutoSizes } from './measuring.js';
import { useWidgetStyle } from './styling.js';

/** An SVG surface, which the terminal cannot draw yet (a later milestone will draw shapes with
 *  blocks or braille dots): an empty Box, styled as `Svg`, as wide and tall as the drawing's
 *  `width` and `height` in layout pixels, unless its style says otherwise. Its ref's queries find
 *  nothing. */
export function Svg(p: SvgProps) {
    const root = useWidgetStyle('Svg', p);
    useImperativeHandle(p.ref, () => emptyDrawing, []);
    return <Box {...pickAccessibilityProps(p)} id={p.id} style={replaceAutoSizes(root.style, p)}
                {...pickWidgetEvents(p)}/>;
}

const emptyDrawing: DrawingHandle = {
    hitTest: () => undefined,
    hitTestAll: () => [],
    contains: () => false,
    getScreenCTM: () => null,
};

const drawNothing = () => null;

/** The SVG children of `m.Svg`, which draw nothing for now. */
export const tuiSvg: SvgImplementations = {
    G: drawNothing, Path: drawNothing, Circle: drawNothing, Rect: drawNothing, Ellipse: drawNothing, Line: drawNothing,
    Polyline: drawNothing, Polygon: drawNothing, Text: drawNothing, TSpan: drawNothing, TextPath: drawNothing,
    Image: drawNothing, Defs: drawNothing, Symbol: drawNothing, Use: drawNothing, ClipPath: drawNothing,
    Mask: drawNothing, Pattern: drawNothing, LinearGradient: drawNothing, RadialGradient: drawNothing,
    Stop: drawNothing,
};
