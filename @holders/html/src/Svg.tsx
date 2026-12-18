import { reactive, useSvgPaint, type SvgImplementations, type SvgProps } from '@holders/core/react';

import { useWidgetStyle } from './styling.js';

/** Only the surface needs widget styling. Shapes are ordinary SVG elements, even in large drawings. */
export const Svg = reactive(function Svg(p: SvgProps) {
    const { class: _, ...attrs } = p;
    return <svg {...attrs} {...useSvgPaint(p)} {...useWidgetStyle('Svg', p)}/>;
});

/** The SVG children installed by htmlHead. */
export const htmlSvg = {
    G: 'g', Path: 'path', Circle: 'circle', Rect: 'rect', Ellipse: 'ellipse', Line: 'line',
    Polyline: 'polyline', Polygon: 'polygon', Text: 'text', TSpan: 'tspan', TextPath: 'textPath', Image: 'image',
    Defs: 'defs', Symbol: 'symbol', Use: 'use', ClipPath: 'clipPath', Mask: 'mask', Pattern: 'pattern',
    LinearGradient: 'linearGradient', RadialGradient: 'radialGradient', Stop: 'stop',
} satisfies SvgImplementations;
