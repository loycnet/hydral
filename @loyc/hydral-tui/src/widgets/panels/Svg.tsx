import type { DrawingHandle, SvgProps } from '@loyc/hydral/react';
import { pickAccessibilityProps, type SvgImplementations } from '@loyc/hydral/impl';
import { useImperativeHandle } from 'react';

import { Box } from '../../host/components.js';
import { replaceAutoSizes } from '../basics/measuring.js';
import { pickEvents, useWidgetStyle } from '../css/styling.js';

/** An SVG surface, which the terminal cannot draw yet (a later milestone will draw shapes with
 *  blocks or braille dots): an empty Box, styled as `Svg`, as wide and tall as the drawing's
 *  `width` and `height` in layout pixels, unless its style says otherwise. If the drawing has a
 *  `fallback`, the Box holds that instead, and gets its size from it. Its ref's queries find nothing. */
export function Svg(p: SvgProps) {
    const root = useWidgetStyle('Svg', p);
    useImperativeHandle(p.ref, () => emptyDrawing, []);
    const hasFallback = p.fallback !== undefined;
    return (
        <Box {...pickAccessibilityProps(p)} id={p.id} style={hasFallback ? root.style : replaceAutoSizes(root.style, p)}
             {...pickEvents(p)}>
            {hasFallback && root.provideToBox(p.fallback)}
        </Box>
    );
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
