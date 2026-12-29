import { formatColorCode } from '@loyc/hydral';
import type { ComputedValue } from '@loyc/hydral/css';
import type { DrawingHandle, ElementProps, SvgProps, SvgShapeProps } from '@loyc/hydral/react';
import { pickAccessibilityProps, useSvgPaint, type SvgImplementations } from '@loyc/hydral/impl';
import { useImperativeHandle, useRef, type JSXElementConstructor, type ReactNode } from 'react';

import { Box, Shape, Surface } from '../../host/components.js';
import type { HostNode, HostStyle } from '../../host/nodes.js';
import { useTuiSession } from '../../host/session.js';
import type { SvgElement } from '../../host/svgMarkup.js';
import { replaceAutoSizes } from '../basics/measuring.js';
import { pickEvents, usePartIfNamed, useWidgetStyle } from '../css/styling.js';

/** An SVG surface, styled as `Svg`: a box that shows the shapes in it with blocks, lines and braille
 *  dots, from 4 by 8 pixels per character, and their text (`s.Text`) as characters. Its size is the
 *  drawing's `width` and `height` in layout pixels, rounded to whole characters, unless its style says
 *  otherwise. If the drawing has a `fallback`, a Box holds that instead and gets its size from it, and
 *  the queries of the drawing's ref find nothing. */
export function Svg(p: SvgProps) {
    const root = useWidgetStyle('Svg', p), node = useRef<HostNode>(null), { isDark } = useTuiSession();
    const { fill, stroke, children } = useSvgPaint(p);
    const hasFallback = p.fallback !== undefined;
    useImperativeHandle(p.ref, () => node.current?.drawing ?? emptyDrawing, [hasFallback]);
    const common = { ...pickAccessibilityProps(p), ...pickEvents(p), id: p.id, tabIndex: p.tabIndex, ref: node };
    if (hasFallback)
        return <Box {...common} style={root.style}>{root.provideToBox(p.fallback)}</Box>;
    const paint = Object.fromEntries(Object.entries(p).filter(([name]) => surfaceAttribute.test(name)));
    const color = p.color ?? formatColor(root.style.color) ?? (isDark ? 'white' : 'black');
    return (
        <Surface {...common} style={getSurfaceStyle(root.style, p)}
                 svg={{ tag: 'svg', attributes: { ...paint, color, fill, stroke } }}>
            {root.provideToText(children)}
        </Surface>
    );
}

const emptyDrawing: DrawingHandle = {
    hitTest: () => undefined,
    hitTestAll: () => [],
    contains: () => false,
    getScreenCTM: () => null,
};

/** The props of `m.Svg` that are attributes of the `<svg>`. */
const surfaceAttribute = /^(viewBox|preserveAspectRatio|opacity|(fill|stroke)[A-Z]\w*)$/;

/** Gives a surface the size that browsers give an `<svg>`. Where neither the style nor the props set a
 *  side, it follows from the other side (or the room, if neither is set) and the viewBox; without a
 *  viewBox, the width is 300 and the height 150. */
function getSurfaceStyle(style: HostStyle, p: SvgProps): HostStyle {
    const sized = replaceAutoSizes(style, { width: parseLength(p.width), height: parseLength(p.height) });
    const [hasWidth, hasHeight] = [sized.width, sized.height].map(size => size !== undefined && size !== 'auto');
    const [, , viewWidth, viewHeight] = p.viewBox?.trim().split(/[\s,]+/).map(Number) ?? [];
    const defaults = hasWidth && hasHeight ? undefined
        : viewWidth > 0 && viewHeight > 0
            ? { aspectRatio: viewWidth / viewHeight, ...!hasWidth && !hasHeight && { width: '100%' } }
        : { ...!hasWidth && { width: 300 }, ...!hasHeight && { height: 150 } };
    return { ...sized, ...defaults, pointerEvents: p.pointerEvents ?? style.pointerEvents };
}

function parseLength(length: number | string | undefined): number | string | undefined {
    return typeof length === 'string' && !length.trim().endsWith('%') ? parseFloat(length) : length;
}

/** Writes a color of a computed style as an SVG attribute. */
function formatColor(color: ComputedValue | undefined): string | undefined {
    return typeof color === 'number' ? formatColorCode(color) : color;
}

/** The SVG children of `m.Svg`. */
export const tuiSvg: SvgImplementations = {
    G: makeShape('g'), Path: makeShape('path', 'Path'), Circle: makeShape('circle', 'Circle'),
    Rect: makeShape('rect', 'Rect'), Ellipse: makeShape('ellipse', 'Ellipse'), Line: makeShape('line', 'Line'),
    Polyline: makeShape('polyline', 'Polyline'), Polygon: makeShape('polygon', 'Polygon'),
    Text: makeShape('text', 'Text'), TSpan: makeShape('tspan'), TextPath: makeShape('textPath'),
    Image: makeShape('image', 'Image'), Defs: makeShape('defs'), Symbol: makeShape('symbol'), Use: makeShape('use'),
    ClipPath: makeShape('clipPath'), Mask: makeShape('mask'), Pattern: makeShape('pattern'),
    LinearGradient: makeShape('linearGradient'), RadialGradient: makeShape('radialGradient'), Stop: makeShape('stop'),
};

/** Makes the component for an SVG element. A part (`SvgShapeProps.part`) sets the element's
 *  `currentColor` and opacity; a group provides its part to its children. */
function makeShape<P extends object>(tag: string, type?: SvgElement['type']): JSXElementConstructor<P> {
    return function SvgShape(p: P & Partial<SvgShapeProps> & Pick<ElementProps, 'pointerTarget'> & { children?: ReactNode }) {
        const { part, partStates, children, ...attributes } = p;
        const styled = usePartIfNamed(part, partStates), { color, opacity } = styled?.style ?? {};
        const shape = (
            <Shape {...pickEvents(p)} id={p.id} svg={{ tag, type, attributes: {
                ...attributes, color: formatColor(color) ?? p.color, opacity: opacity === 1 ? p.opacity : opacity ?? p.opacity,
                // (An inline gradient that `m.Svg` did not see throws an error here)
                fill: p.fill?.toString(), stroke: p.stroke?.toString(),
            } }}>
                {children}
            </Shape>
        );
        return styled ? styled.provideToText(shape) : shape;
    };
}
