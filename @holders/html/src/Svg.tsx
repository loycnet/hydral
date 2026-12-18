import {
    createWebSvgDrawing, reactive, useSvgPaint, type DrawingHandle, type SvgImplementations, type SvgProps,
} from '@holders/core/react';
import { forwardRef, useImperativeHandle, useRef } from 'react';

import { useWidgetStyle } from './styling.js';

/** Only the surface needs widget styling. Shapes are ordinary SVG elements, even in large drawings. */
export const Svg = forwardRef<DrawingHandle, SvgProps>(function Svg(props, ref) {
    return <Surface {...props} drawingRef={ref}/>;
});

// Forward the ref through reactive() on React 18, where ref is not an ordinary prop.
const Surface = reactive(function Surface(p: SvgProps & { drawingRef: SvgProps['ref'] }) {
    const { class: _, drawingRef, ...attrs } = p;
    const root = useRef<SVGSVGElement>(null);
    useImperativeHandle(drawingRef, () => createWebSvgDrawing(() => root.current), []);
    return <svg {...attrs} ref={root} {...useSvgPaint(p)} {...useWidgetStyle('Svg', p)}/>;
});

/** The SVG children installed by htmlHead. */
export const htmlSvg = {
    G: 'g', Path: 'path', Circle: 'circle', Rect: 'rect', Ellipse: 'ellipse', Line: 'line',
    Polyline: 'polyline', Polygon: 'polygon', Text: 'text', TSpan: 'tspan', TextPath: 'textPath', Image: 'image',
    Defs: 'defs', Symbol: 'symbol', Use: 'use', ClipPath: 'clipPath', Mask: 'mask', Pattern: 'pattern',
    LinearGradient: 'linearGradient', RadialGradient: 'radialGradient', Stop: 'stop',
} satisfies SvgImplementations;
