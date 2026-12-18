import type { DrawingEvents, DrawingPointerTarget } from '@holders/core/react';
import { createContext, useContext, useRef, type ReactElement } from 'react';
import { Platform, type GestureResponderEvent, type GestureResponderHandlers } from 'react-native';

type PointerHandler = Exclude<keyof DrawingEvents, 'onClick'>;
type Touch = Pick<GestureResponderEvent['nativeEvent'], 'identifier' | 'pageX' | 'pageY'>;
type Handlers = GestureResponderHandlers & { onPress?(event: GestureResponderEvent): void };

interface Target {
    handlers: DrawingEvents;
    parent?: Target;
    hasPointers: boolean;
    /** Capture follows the same element across renders, even when its handlers change. */
    key: object;
}
const Parent = createContext<Target | undefined>(undefined);

interface Gesture {
    start: Touch;
    last: Touch;
    captured?: object;
    moved: boolean;
}

/** Native picks one responder. Forward its events to the enclosing SVG handlers, preserving
 *  capture across renders. On the web the browser handles bubbling and pointer capture. */
export function useSvgEvents<P extends DrawingEvents>(p: P) {
    const { onClick, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, ...attrs } = p;
    const parent = useContext(Parent);
    const gesture = useRef<Gesture | undefined>(undefined);
    const pointers = !!(onPointerDown || onPointerMove || onPointerUp || onPointerCancel);
    const target: Target = { handlers: p, parent, hasPointers: pointers || !!parent?.hasPointers, key: gesture };
    const web = Platform.OS === 'web';
    return { attrs, handlers: getHandlers(), provide };

    function provide(element: ReactElement) {
        // Keep descendants mounted when handlers change.
        return web || !('children' in p) ? element :
            <Parent.Provider value={target}>{element}</Parent.Provider>;
    }

    function getHandlers(): Handlers {
        if (web) {
            const browser = { onPress: onClick && click, onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
            return browser;
        }
        if (!pointers && !onClick)
            return {};
        if (!target.hasPointers)
            return { onPress: click };
        // react-native-svg's onPress installs its own responder. Handle taps here when a
        // pointer handler needs the same touch stream.
        return {
            onStartShouldSetResponder: () => true,
            onResponderGrant: event => {
                const { identifier, pageX, pageY } = event.nativeEvent;
                const start = { identifier, pageX, pageY };
                gesture.current = { start, last: start, moved: false };
                dispatch('onPointerDown', event, gesture.current);
            },
            onResponderMove: event => {
                const active = gesture.current;
                const touch = event.nativeEvent.touches.find(t => t.identifier === active?.start.identifier);
                if (active && touch) {
                    update(active, touch);
                    dispatch('onPointerMove', event, active);
                }
            },
            onResponderTerminationRequest: () => !gesture.current?.captured,
            // End precedes both release and termination, including an OS touch cancellation.
            onResponderEnd: event => {
                const active = gesture.current;
                if (active && active.start.identifier === event.nativeEvent.identifier)
                    update(active, event.nativeEvent);
            },
            onResponderRelease: event => finish(event, false),
            onResponderTerminate: event => finish(event, true),
        };
    }

    function finish(event: GestureResponderEvent, cancelled: boolean) {
        const active = gesture.current;
        if (active) {
            if (event.nativeEvent.identifier === active.start.identifier)
                update(active, event.nativeEvent);
            dispatch(cancelled ? 'onPointerCancel' : 'onPointerUp', event, active);
            gesture.current = undefined;
            active.captured = undefined;
            if (!cancelled && !active.moved)
                click(event, active.last);
        }
    }

    function click(event: GestureResponderEvent, { pageX, pageY }: Touch = event.nativeEvent) {
        // A tap shares the responder release event with pointerup but bubbles independently.
        let stopped = false;
        for (let node: Target | undefined = target; node && !stopped; node = web ? undefined : node.parent)
            node.handlers.onClick?.({ pageX, pageY, stopPropagation });

        function stopPropagation() {
            stopped = true;
            event.stopPropagation();
        }
    }

    function dispatch(name: PointerHandler, event: GestureResponderEvent, active: Gesture) {
        const { identifier: pointerId, pageX, pageY } = active.last;
        let first: Target | undefined = target;
        while (first && active.captured && first.key !== active.captured)
            first = first.parent;
        for (let node: Target | undefined = first; node; node = node.parent) {
            const handler = node.handlers[name];
            if (handler) {
                handler({ pageX, pageY, pointerId, pointerType: 'touch',
                    currentTarget: captureTarget(active, node.key), stopPropagation: () => event.stopPropagation() });
                if (event.isPropagationStopped())
                    break;
            }
        }
    }
}

function update(active: Gesture, { identifier, pageX, pageY }: Touch) {
    active.last = { identifier, pageX, pageY };
    if (Math.hypot(pageX - active.start.pageX, pageY - active.start.pageY) > 10)
        active.moved = true;
}

function captureTarget(active: Gesture, key: object): DrawingPointerTarget {
    return {
        setPointerCapture(id) {
            if (id === active.start.identifier)
                active.captured = key;
        },
        releasePointerCapture(id) {
            if (this.hasPointerCapture(id))
                active.captured = undefined;
        },
        hasPointerCapture: id => id === active.start.identifier && active.captured === key,
    };
}
