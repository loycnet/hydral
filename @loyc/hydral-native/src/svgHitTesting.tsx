import type { SvgProps, SvgShapeProps } from '@loyc/hydral/react';
import {
    getViewBoxMatrix, makeSvgDrawing, makeWebSvgDrawing, type SvgHitNode, type SvgHitSurface,
} from '@loyc/hydral/impl';
import { createContext, useContext, useImperativeHandle, useRef, type ReactNode, type RefObject } from 'react';
import { Platform, type HostInstance } from 'react-native';
import { Path, type Svg } from 'react-native-svg';

type Host = NonNullable<HostInstance['firstElementChild']>;
type Shapes = Map<Host, SvgHitNode<Host>>;
const Drawing = createContext<Shapes | undefined>(undefined);
/** The registry name used to identify each native element in point queries. */
export type ShapeName = SvgHitNode<Host>['type'];

/** The subset of react-native-svg's Shape shared by the geometry elements and G. */
export interface Geometry extends Pick<Path, 'getBBox' | 'isPointInFill' | 'isPointInStroke'> {
    root: HostInstance | null;
}

/** Reads the native child list at query time so keyed moves preserve paint order. */
export function useDrawing(handle: SvgProps['ref']) {
    const ref = useRef<Svg>(null);
    const shapes = useRef<Shapes>(new Map()).current;
    const web = Platform.OS === 'web';
    useImperativeHandle(handle, () => {
        if (web)
            return makeWebSvgDrawing(() => (ref.current?.elementRef as RefObject<SvgHitSurface> | undefined)
                ?.current ?? null);
        return makeSvgDrawing<Host>(() => {
            const svg = ref.current;
            // react-native-svg wraps the contents in a G to inherit the root's paint.
            const group = svg?.root?.firstElementChild;
            if (svg && group) {
                const { fill, stroke, strokeWidth, pointerEvents } = svg.props;
                return {
                    type: 'G', children: group.children,
                    props: { fill: fill?.toString(), stroke: stroke?.toString(), strokeWidth,
                             pointerEvents: pointerEvents === 'none' ? 'none' : undefined },
                };
            }
        }, child => shapes.get(child), () => {
            // getBoundingClientRect is in root-view coordinates, as are touches' clientX and pageX
            const svg = ref.current, rect = svg?.root?.getBoundingClientRect();
            return svg && rect ? getViewBoxMatrix(rect, svg.props.viewBox, svg.props.preserveAspectRatio) : null;
        });
    }, [shapes, web]);
    return {
        ref,
        provide: (children: ReactNode) =>
            <Drawing.Provider value={handle && !web ? shapes : undefined}>{children}</Drawing.Provider>,
    };
}

/** Registers the geometry only when the surface exposes a drawing handle on a device. */
export function useShapeRef(type: ShapeName | undefined, props: SvgShapeProps) {
    const shapes = useContext(Drawing);
    if (shapes && type)
        return (element: Geometry | null) => {
            // Polygon and Polyline wrap a Path. Its host appears in the native child list.
            const shape = element?.root instanceof Path ? element.root : element;
            const host = shape?.root;
            if (shape && host) {
                // On Android and iOS isPointInFill calls hitTest, which applies the element's own
                // transform and clip and includes its stroke. isPointInStroke uses local space.
                shapes.set(host, {
                    type, props,
                    get children() { return host.children; },
                    // Native glyph tests miss spaces, so text uses the clip's bounding box.
                    // Android's getBBox ignores a failed RectF.intersect, leaving the original
                    // bounds when the clip misses the entire label or group.
                    getBBox: () => shape.getBBox({ stroke: false, clipped: !!props.clipPath }),
                    insideClip: props.clipPath && type !== 'Text' ? (_, parent) => !!shape.isPointInFill(parent)
                        : undefined,
                    contains: (local, parent, fill) => fill
                        ? !!props.clipPath || !!shape.isPointInFill(parent)
                        : !!shape.isPointInStroke(local),
                });
                return () => { shapes.delete(host); };
            }
        };
}
