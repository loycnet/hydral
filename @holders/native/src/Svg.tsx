import { reactive, useSvgPaint, type SvgElements, type SvgProps, type SvgShapeProps } from '@holders/core/react';
import { createContext, useContext, type JSXElementConstructor, type ReactElement } from 'react';
import { Platform, type GestureResponderEvent, type ViewProps } from 'react-native';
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
    const paint = useSvgPaint(p);
    return usePress(p, onPress =>
        <S.Svg color={root.font.color} {...attrs} {...paint} {...accessibility} style={root.view} onPress={onPress}/>);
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

type Press = (event: GestureResponderEvent) => void;
/** The nearest SVG ancestor with a click handler. */
const ParentPress = createContext<Press | undefined>(undefined);

type NativeShapeProps<P> = Omit<P, 'onClick' | 'fill' | 'stroke'> & {
    fill?: string;
    stroke?: string;
    onPress?: Press;
};

/** Adapts a react-native-svg shape to the shared paints and click handlers. */
function makeShape<P extends SvgShapeProps>(Shape: JSXElementConstructor<NativeShapeProps<P>>) {
    return function ShapeWithClick(p: P) {
        const { onClick, fill, stroke, ...attrs } = p;
        return usePress(p, onPress =>
            <Shape {...attrs} fill={fill?.toString()} stroke={stroke?.toString()} onPress={onPress}/>);
    };
}

/** Forwards a native responder's press to enclosing handlers. Browsers already bubble clicks. */
function usePress(p: SvgProps | SvgShapeProps, render: (onPress?: Press) => ReactElement) {
    const { onClick } = p;
    const parent = useContext(ParentPress);
    const press: Press | undefined = onClick && (event => {
        const { pageX, pageY } = event.nativeEvent;
        onClick({ pageX, pageY, stopPropagation: () => event.stopPropagation() });
        if (!event.isPropagationStopped())
            parent?.(event);
    });
    // Keep the provider mounted when a handler changes so descendants retain their state.
    return Platform.OS === 'web' || !('children' in p) ? render(press) :
        <ParentPress.Provider value={press ?? parent}>{render(press)}</ParentPress.Provider>;
}
