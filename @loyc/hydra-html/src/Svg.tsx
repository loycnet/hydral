import {
    createWebSvgDrawing, reactive, useSvgPaint, type DrawingHandle, type SvgImplementations,
    type SvgProps, type SvgShapeProps,
} from '@loyc/hydra/react';
import { createElement, forwardRef, useImperativeHandle, useRef, type JSXElementConstructor } from 'react';

import { addPointerFields, partClass, useWidgetStyle } from './styling.js';

/** Only the surface needs widget styling. Shapes are ordinary SVG elements, even in large drawings;
 *  a shape that names a part gets the part's class (`h-<part>`) and `data-state`, so that the
 *  style sheet colors it. */
export const Svg = forwardRef<DrawingHandle, SvgProps>(function Svg(props, ref) {
    return <Surface {...props} drawingRef={ref}/>;
});

// Forward the ref through reactive() on React 18, where ref is not an ordinary prop.
const Surface = reactive(function Surface(p: SvgProps & { drawingRef: SvgProps['ref'] }) {
    const { class: _, fallback: _f, drawingRef, ...attrs } = p;
    const root = useRef<SVGSVGElement>(null);
    useImperativeHandle(drawingRef, () => createWebSvgDrawing(() => root.current), []);
    return <svg {...addPointerFields(attrs)} ref={root} {...useSvgPaint(p)} {...useWidgetStyle('Svg', p)}/>;
});

/** The SVG children installed by htmlHead. */
export const htmlSvg: SvgImplementations = {
    G: makeShape('g'), Path: makeShape('path'), Circle: makeShape('circle'), Rect: makeShape('rect'),
    Ellipse: makeShape('ellipse'), Line: makeShape('line'), Polyline: makeShape('polyline'),
    Polygon: makeShape('polygon'), Text: makeShape('text'), TSpan: makeShape('tspan'),
    TextPath: makeShape('textPath'), Image: makeShape('image'), Use: makeShape('use'),
    Defs: 'defs', Symbol: 'symbol', ClipPath: 'clipPath', Mask: 'mask', Pattern: 'pattern',
    LinearGradient: 'linearGradient', RadialGradient: 'radialGradient', Stop: 'stop',
};

function makeShape<P extends SvgShapeProps>(tag: string): JSXElementConstructor<P> {
    return function SvgShape({ part, partStates, ...attrs }: P) {
        const element = addPointerFields(attrs);
        return createElement(tag, part === undefined ? element
            : { ...element, className: partClass(part), 'data-state': partStates?.join(' ') || undefined });
    };
}
