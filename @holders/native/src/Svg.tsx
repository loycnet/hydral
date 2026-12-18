import {
    reactive, useSvgPaint, type DrawingEvents, type SvgElements, type SvgProps, type SvgShapeProps,
} from '@holders/core/react';
import type { JSXElementConstructor, Ref } from 'react';
import { Platform, type ViewProps } from 'react-native';
import * as S from 'react-native-svg';

import { usePartIfNamed, useWidgetStyle } from './styling.js';
import { useSvgEvents } from './svgEvents.js';
import { useDrawing, useShapeRef, type Geometry, type ShapeName } from './svgHitTesting.js';

/** Renders the drawing surface with the widget's text color as the default for `currentColor`. */
export const Svg = reactive(function Svg(p: SvgProps) {
    const root = useWidgetStyle('Svg', p);
    const events = useSvgEvents(p);
    const { class: _, className, style, ref, id, 'aria-label': label, 'aria-hidden': hidden, ...attrs } = events.attrs;
    // Svg renders a native component directly, bypassing the translation that View does for us.
    const accessibility: ViewProps = Platform.OS === 'web' ? { id, 'aria-label': label, 'aria-hidden': hidden } : {
        nativeID: id, accessibilityLabel: label, accessible: !!label && !hidden,
        accessibilityElementsHidden: hidden, importantForAccessibility: hidden ? 'no-hide-descendants' : undefined,
    };
    const paint = useSvgPaint(p);
    const drawing = useDrawing(ref);
    return events.provide(
        <S.Svg color={root.font.color} {...attrs} {...paint} {...accessibility} style={root.view}
               {...events.handlers} ref={drawing.ref}>
            {drawing.provide(root.provideToText(paint.children))}
        </S.Svg>);
});

/** The SVG children installed by nativeHead. */
export const nativeSvg: SvgElements = {
    G: makeShape(S.G, 'G'), Path: makeShape(S.Path, 'Path'), Circle: makeShape(S.Circle, 'Circle'),
    Rect: makeShape(S.Rect, 'Rect'), Ellipse: makeShape(S.Ellipse, 'Ellipse'), Line: makeShape(S.Line, 'Line'),
    Polyline: makeShape(S.Polyline, 'Polyline'), Polygon: makeShape(S.Polygon, 'Polygon'),
    Text: makeShape(S.Text, 'Text'), TSpan: makeShape(S.TSpan),
    TextPath: makeShape(S.TextPath), Image: makeShape(S.Image, 'Image'),
    Defs: S.Defs, Symbol: S.Symbol, Use: makeShape(S.Use), ClipPath: S.ClipPath, Mask: S.Mask, Pattern: S.Pattern,
    LinearGradient: S.LinearGradient, RadialGradient: S.RadialGradient, Stop: S.Stop,
};

type NativeShapeProps<P> = Omit<Omit<P, keyof DrawingEvents>, 'fill' | 'stroke' | 'part' | 'partStates'> & {
    ref?: Ref<Geometry>;
    color?: string;
    fill?: string;
    stroke?: string;
};

/** Adapts a react-native-svg shape to the shared paints, parts and interaction handlers. A part's
 *  color becomes the shape's `currentColor`, and a group provides its part to its children. */
function makeShape<P extends SvgShapeProps>(Shape: JSXElementConstructor<NativeShapeProps<P>>, type?: ShapeName) {
    return function SvgShape(p: P) {
        const events = useSvgEvents(p);
        const { fill, stroke, part, partStates, ...attrs } = events.attrs;
        const styled = usePartIfNamed(part, partStates);
        const ref = useShapeRef(type, p);
        const shape = <Shape {...attrs} color={styled ? String(styled.font.color) : attrs.color} ref={ref}
                             fill={fill?.toString()} stroke={stroke?.toString()} {...events.handlers}/>;
        return styled ? styled.provideToText(events.provide(shape)) : events.provide(shape);
    };
}
