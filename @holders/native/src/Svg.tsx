import { reactive, type SvgElements, type SvgProps, type SvgShapeProps } from '@holders/core/react';
import type { JSXElementConstructor } from 'react';
import { Platform, type ViewProps } from 'react-native';
import * as S from 'react-native-svg';

import { useWidgetStyle } from './styling.js';

/** Renders the drawing surface with the widget's text color as the default for `currentColor`. */
export const Svg = reactive(function Svg(p: SvgProps) {
    const root = useWidgetStyle('Svg', p);
    const { class: _, className, style, onClick, id, 'aria-label': label, 'aria-hidden': hidden, ...attrs } = p;
    // Svg renders a native component directly, bypassing the translation that View does for us.
    const accessibility: ViewProps = Platform.OS === 'web' ? { id, 'aria-label': label, 'aria-hidden': hidden } : {
        nativeID: id, accessibilityLabel: label, accessible: !!label && !hidden,
        accessibilityElementsHidden: hidden, importantForAccessibility: hidden ? 'no-hide-descendants' : undefined,
    };
    return <S.Svg color={root.font.color} {...attrs} {...accessibility} style={root.view} onPress={onClick}/>;
});

/** The SVG children installed by nativeHead. */
export const nativeSvg: SvgElements = {
    G: makeShape(S.G), Path: makeShape(S.Path), Circle: makeShape(S.Circle), Rect: makeShape(S.Rect),
    Ellipse: makeShape(S.Ellipse), Line: makeShape(S.Line), Polyline: makeShape(S.Polyline),
    Polygon: makeShape(S.Polygon), Text: makeShape(S.Text), TSpan: makeShape(S.TSpan),
    TextPath: makeShape(S.TextPath), Image: makeShape(S.Image),
    Defs: S.Defs, Symbol: S.Symbol, Use: makeShape(S.Use), ClipPath: S.ClipPath, Mask: S.Mask, Pattern: S.Pattern,
    LinearGradient: S.LinearGradient, RadialGradient: S.RadialGradient, Stop: S.Stop,
};

/** Adapts `onClick` to `onPress` so react-native-svg handles hit testing for each shape. */
function makeShape<P extends SvgShapeProps>(Shape: JSXElementConstructor<Omit<P, 'onClick'> & { onPress?(): void }>) {
    return function ShapeWithClick({ onClick, ...attrs }: P) {
        return <Shape {...attrs} onPress={onClick}/>;
    };
}
