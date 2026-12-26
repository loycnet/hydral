import { reactiveWithRef, type SvgProps, type SvgShapeProps } from '@loyc/hydral/react';
import { makeWebSvgDrawing, type SvgImplementations, useSvgPaint } from '@loyc/hydral/impl';
import { createElement, useImperativeHandle, useRef, type JSXElementConstructor } from 'react';

import { addPointerFields } from '../basics/pointerFields.js';
import { svgCss } from '../css/defaultCss.js';
import { installCss, partClass, useWidgetStyle } from '../css/styling.js';

/** Only the surface needs widget styling. Shapes are ordinary SVG elements, even in large drawings;
 *  a shape that names a part gets the part's class (`h-<part>`) and `data-state`, so that the
 *  style sheet colors it. */
export const Svg = reactiveWithRef(function Svg(p: SvgProps & { forwardedRef?: SvgProps['ref'] }) {
    installCss(svgCss);
    const { class: _, style: _s, fallback: _f, forwardedRef, ...attrs } = p;
    const root = useRef<SVGSVGElement>(null);
    useImperativeHandle(forwardedRef, () => makeWebSvgDrawing(() => root.current), []);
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
