import {
    type ElementAccessibilityProps, type ElementEventProps, reactive, type SvgElements, type SvgProps,
    type SvgShapeProps,
} from '@loyc/hydral/react';
import { ElementEventNames, pickAccessibilityProps, pickElementEvents, useSvgPaint } from '@loyc/hydral/impl';
import {
    createContext, useContext, useMemo, useRef, type JSXElementConstructor, type ReactNode, type Ref,
} from 'react';
import { Platform, type GestureResponderEvent, type ViewProps } from 'react-native';
import * as S from 'react-native-svg';

import { makeClickEvent, makeEntry, useWidgetEvents, type EventEntry, type InnerEntries } from '../hooks/events.js';
import { usePartIfNamed, useWidgetStyle } from '../css/styling.js';
import { useDrawing, useShapeRef, type Geometry, type ShapeName } from '../hooks/svgHitTesting.js';

/** Renders the drawing surface with the widget's text color as the default for `currentColor`. On a
 *  device, the surface receives the touches of its shapes and dispatches them to the shape that
 *  was hit and its groups (inner entries) before its own handlers. */
export const Svg = reactive(function Svg(p: SvgProps) {
    const root = useWidgetStyle('Svg', p);
    const web = Platform.OS === 'web';
    const drawingEvents = useRef<DrawingEvents>(undefined);
    drawingEvents.current ??= makeDrawingEvents();
    const events = useWidgetEvents(p, web ? ['onClick'] : undefined, web ? undefined : drawingEvents.current);
    const { class: _, fallback: _f, className, style, ref, id, ...attrs } = omitRootProps(p);
    const label = p['aria-label'], hidden = p['aria-hidden'];
    // Svg renders a native component directly, bypassing the translation that View does for us.
    const accessibility: ViewProps = web ? { id, 'aria-label': label, 'aria-hidden': hidden } : {
        nativeID: id, accessibilityLabel: label, accessible: !!label && !hidden,
        accessibilityElementsHidden: hidden, importantForAccessibility: hidden ? 'no-hide-descendants' : undefined,
    };
    const paint = useSvgPaint(p);
    const drawing = useDrawing(ref);
    const context = useMemo(() => ({ drawing: drawingEvents.current! }), []);
    return (
        <ShapeContext.Provider value={web ? undefined : context}>
            <S.Svg color={root.font.color} {...attrs} {...paint} {...accessibility} style={root.view}
                   {...events} {...web && getWebClick(p)} ref={drawing.ref}>
                {drawing.provide(root.provideToText(paint.children))}
            </S.Svg>
        </ShapeContext.Provider>);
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

type NativeShapeProps<P> = Omit<Omit<P, keyof ElementEventProps | keyof ElementAccessibilityProps>,
    'fill' | 'stroke' | 'part' | 'partStates'> & {
    ref?: Ref<Geometry>;
    color?: string;
    fill?: string;
    stroke?: string;
};

/** A group or shape in a drawing on a device, as an inner entry of the surface. */
interface ShapeNode {
    readonly entry: EventEntry;
    parent?: ShapeNode;
    /** Whether the node or a group around it has handlers, so that the node must be hit. */
    hasHandlers: boolean;
}

/** The surface's inner entries: its shapes, by host instance (a touch event's `target`). */
interface DrawingEvents extends InnerEntries {
    readonly nodes: Map<unknown, ShapeNode>;
}

const ShapeContext = createContext<{ drawing: DrawingEvents; parent?: ShapeNode } | undefined>(undefined);

/** Adapts a react-native-svg shape to the shared paints, parts and event handlers. A part sets the
 *  shape's `currentColor` and opacity; a group provides its part to its children. */
function makeShape<P extends SvgShapeProps>(Shape: JSXElementConstructor<NativeShapeProps<P>>, type?: ShapeName) {
    return function SvgShape(p: P) {
        const context = useContext(ShapeContext);
        const node = useRef<ShapeNode>(undefined);
        node.current ??= { entry: makeEntry(), hasHandlers: false };
        const self = node.current;
        self.entry.events = pickElementEvents(p) ?? {};
        self.parent = context?.parent;
        self.hasHandlers = Object.keys(self.entry.events).length > 0 || !!self.parent?.hasHandlers;
        const { fill, stroke, part, partStates, ...attrs } = omitRootProps(p);
        const styled = usePartIfNamed(part, partStates);
        const hitRef = useShapeRef(type, p);
        const children = useMemo(() => context && { drawing: context.drawing, parent: self }, [context, self]);
        // react-native-svg forwards only responder handlers to the native shape, and a shape with one
        // is "responsible": touches on it target it rather than the surface.
        const handlers = !context ? getWebShapeHandlers(p) : self.hasHandlers ? { onStartShouldSetResponderCapture }
            : undefined;
        const shape = <Shape {...attrs} color={styled ? String(styled.font.color) : attrs.color}
                             opacity={styled?.view.opacity === undefined ? attrs.opacity : Number(styled.view.opacity)}
                             fill={fill?.toString()} stroke={stroke?.toString()} {...handlers} ref={getRef}/>;
        const provided = children && 'children' in p
            ? <ShapeContext.Provider value={children}>{shape}</ShapeContext.Provider> : shape;
        return styled ? styled.provideToText(provided) : provided;

        function getRef(element: Geometry | null) {
            const cleanUpHit = hitRef?.(element);
            // Polygon and Polyline wrap a Path, whose host is the touch's target
            const geometry = element?.root instanceof S.Path ? element.root : element;
            const host = geometry?.root;
            const nodes = context?.drawing.nodes;
            if (host && nodes)
                nodes.set(host, self);
            return () => {
                cleanUpHit?.();
                if (host && nodes?.get(host) === self)
                    nodes.delete(host);
            };
        }
    };
}

function makeDrawingEvents(): DrawingEvents {
    const nodes = new Map<unknown, ShapeNode>();
    return {
        nodes,
        find(target) {
            const entries: EventEntry[] = [];
            for (let node = nodes.get(target); node; node = node.parent)
                entries.push(node.entry);
            return entries;
        },
    };
}

function onStartShouldSetResponderCapture() {
    return false;
}

/** Leaves out a widget's event handlers, which `useWidgetEvents` or the shape handles, and its
 *  accessibility props, which `useWidgetEvents` and the surface handle. */
function omitRootProps<P extends object>(p: P): Omit<P, keyof ElementEventProps | keyof ElementAccessibilityProps> {
    const rest: Partial<P> = {}, accessibility = pickAccessibilityProps(p);
    for (const [name, value] of Object.entries(p)) {
        if (!ElementEventNames.has(name) && !(name in accessibility))
            Object.assign(rest, { [name]: value });
    }
    return rest as Omit<P, keyof ElementEventProps | keyof ElementAccessibilityProps>;
}

/** On the web, the browser dispatches events. react-native-svg reports clicks through `onPress`. */
function getWebShapeHandlers(p: SvgShapeProps) {
    const { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } = p;
    return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, ...getWebClick(p) };
}

function getWebClick({ onClick }: ElementEventProps) {
    return onClick && { onPress: (e: GestureResponderEvent) => onClick(makeClickEvent(e)) };
}
