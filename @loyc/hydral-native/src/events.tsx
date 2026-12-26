import type {
    ElementAccessibilityProps, ElementEventProps, ElementKeyEvent, ElementMouseEvent, ElementPointerEvent,
    ElementTouch, ElementTouchEvent, PointerCaptureTarget,
} from '@loyc/hydral/react';
import { LongPressMs, pickAccessibilityProps, pickElementEvents, TapSlop } from '@loyc/hydral/impl';
import { useRef } from 'react';
import {
    Platform, type GestureResponderEvent, type KeyDownEvent, type NativeSyntheticEvent, type PointerEvent,
    type ViewProps,
} from 'react-native';

// How the React Native head delivers the widget events of the core (`ElementEventProps`). React Native
// sends no pointer events unless the app turns them on, so by default the head makes them from its
// touch events, which bubble from the touched view through its ancestors and have capture-phase
// variants, as DOM events do. Each touch records its path: the roots (and SVG elements) with
// handlers that its touchstart passed through. Along that path the head emulates the events that
// touches lack: a click for a tap, or hover until the next touch if nothing on the path handles
// clicks; and for a long press a context menu request, or hover until the finger lifts if no
// handler prevents the request's default. After `setW3CPointerEvents(true)`,
// pointer events come from React Native's own W3C pointer events instead; the head still makes
// context menu requests and hover from taps and long presses.

// Widgets import it from here, as the HTML head's do from styling.ts
export { mergeProps } from '@loyc/hydral/impl';

let isW3C = false;

/** Tells the head that the app turned on React Native's W3C pointer events (on Android with
 *  `ReactFeatureFlags.dispatchPointerEvents = true`, on iOS with `RCTSetDispatchW3CPointerEvents(YES)`),
 *  so that widgets get real pointer events, including a mouse's or pen's hover and buttons, instead
 *  of events made from touches. Call it before rendering widgets. */
export function setW3CPointerEvents(enabled: boolean): void {
    isW3C = enabled;
}

/** A widget root or SVG element with handlers: one step in the path of a touch. */
export interface EventEntry {
    events: ElementEventProps;
    readonly capture: PointerCaptureTarget;
    /** For an inner entry, the root whose View delivers its touches, once one has. */
    root?: EventEntry;
}

/** The entries inside a root that a touch can target, such as the shapes of a drawing: `find`
 *  returns the target's entry and its ancestors inside the root, innermost first. A root with
 *  inner entries always handles touches. */
export interface InnerEntries {
    find(target: unknown): readonly EventEntry[];
}

/** Makes the props of a widget's root View: those that deliver the event handlers in `p` (except
 *  `ownEvents`, which the widget calls itself, such as a Button's `onClick`) and those of `inner`
 *  entries, and the accessibility props in `p` that React Native supports (see
 *  `toNativeAccessibilityProps`). `p.title` is ignored. */
export function useWidgetEvents(p: ElementEventProps & Omit<ElementAccessibilityProps, 'title'>,
    ownEvents?: readonly (keyof ElementEventProps)[], inner?: InnerEntries): ViewProps {
    const ref = useRef<{ entry: EventEntry; props: Record<string, unknown> }>(undefined);
    ref.current ??= makeEntryProps(inner);
    const { entry, props } = ref.current;
    entry.events = pickElementEvents(p, ownEvents) ?? {};
    // TODO: show `title` as a tooltip on a long press
    const accessibility = toNativeAccessibilityProps(pickAccessibilityProps({ ...p, title: undefined }));
    return { ...Platform.OS === 'web' ? toViewProps({ ...entry.events }) : pickViewProps(entry.events, props, inner),
             ...accessibility };
}

/** Converts `ElementAccessibilityProps` to the View props of React Native, which takes `role` and
 *  some `aria-*` props (`nativeAriaNames`), with booleans instead of `'true'` and `'false'`. A
 *  role that React Native does not know does nothing. */
export function toNativeAccessibilityProps(p: Omit<ElementAccessibilityProps, 'title'>): ViewProps {
    const props: Record<string, unknown> = {};
    if (p.role !== undefined)
        props.role = p.role;
    for (const name of nativeAriaNames) {
        const value = p[name];
        if (value !== undefined)
            props[name] = value === 'true' ? true : value === 'false' ? false : value;
    }
    return props;
}

/** The `aria-*` props that React Native's Views and Texts take. */
const nativeAriaNames = ['aria-busy', 'aria-checked', 'aria-disabled', 'aria-expanded', 'aria-hidden', 'aria-label',
    'aria-labelledby', 'aria-live', 'aria-modal', 'aria-selected', 'aria-valuemax', 'aria-valuemin', 'aria-valuenow',
    'aria-valuetext'] as const satisfies readonly (keyof ViewProps & keyof ElementAccessibilityProps)[];

/** Makes an entry for an element inside a root, such as an SVG shape (see `InnerEntries`). */
export function makeEntry(): EventEntry {
    const entry: EventEntry = {
        events: {},
        capture: {
            setPointerCapture(id) {
                const gesture = gestures.get(id);
                if (gesture)
                    gesture.captor = entry;
            },
            releasePointerCapture(id) {
                const gesture = gestures.get(id);
                if (gesture?.captor === entry)
                    gesture.captor = undefined;
            },
            hasPointerCapture: id => gestures.get(id)?.captor === entry,
        },
    };
    return entry;
}

/** Wraps a Pressable's `onPress` so that a tap that calls it counts as handled, like one that
 *  reaches an `onClick` handler: otherwise a tap whose path has no `onClick` hovers instead. */
export function claimTap<A extends unknown[]>(onPress: (...args: A) => void): (...args: A) => void;
export function claimTap<A extends unknown[]>(onPress: ((...args: A) => void) | undefined)
    : ((...args: A) => void) | undefined;
export function claimTap<A extends unknown[]>(onPress: ((...args: A) => void) | undefined) {
    return onPress && ((...args: A) => {
        claimGestureOf(args[0]);
        onPress(...args);
    });
}

/** Marks the touch of a press as handled: the touch that `event` (a Pressable's) names, or, for a
 *  press without one, every touch that is down. The press comes before the tap's handling. */
function claimGestureOf(event: unknown) {
    const native = typeof event === 'object' && event !== null && 'nativeEvent' in event
        ? event.nativeEvent : undefined;
    const id = typeof native === 'object' && native !== null && 'identifier' in native ? native.identifier : undefined;
    for (const gesture of gestures.values()) {
        if (id === undefined || gesture.pointerId === id)
            gesture.isClaimed = true;
    }
}

/** Whether a touch is down or just lifted (its click not yet dispatched): then the head's touch
 *  emulation (or React Native's W3C click) delivers clicks, so a widget that calls `onClick` from
 *  a Pressable's `onPress` should leave it to them, calling it only for activations without a
 *  touch, such as a screen reader's double tap. */
export function isTouchInProgress(): boolean {
    return gestures.size > 0;
}

/** Makes a click event for a widget that calls `onClick` itself, such as a Button from `onPress`. */
export function makeClickEvent(e?: GestureResponderEvent): ElementMouseEvent {
    const at = e?.nativeEvent ?? { pageX: 0, pageY: 0 };
    return new EmulatedEvent(-1, at, 0, 0, 'touch', e);
}

type PointerKind = 'Down' | 'Move' | 'Up' | 'Cancel';
const pointerKinds: readonly PointerKind[] = ['Down', 'Move', 'Up', 'Cancel'];
const touchNames = { Down: 'Start', Move: 'Move', Up: 'End', Cancel: 'Cancel' } as const;
/** Handlers that React Native's W3C pointer events serve directly, besides down, move, up and cancel. */
const w3cOtherNames = ['onClick', 'onClickCapture', 'onPointerOver', 'onPointerOverCapture', 'onPointerOut',
    'onPointerOutCapture', 'onPointerEnter', 'onPointerLeave'] as const;
const w3cNames: readonly string[] = [
    ...pointerKinds.flatMap(kind => [`onPointer${kind}`, `onPointer${kind}Capture`]), ...w3cOtherNames,
];
type W3CName = `onPointer${PointerKind}${'' | 'Capture'}` | typeof w3cOtherNames[number];
/** Handlers that make an entry take part in touches. */
const touchHandlerNames = new Set<string>([...w3cNames, 'onContextMenu', 'onContextMenuCapture',
    ...pointerKinds.flatMap(kind => [`onTouch${touchNames[kind]}`, `onTouch${touchNames[kind]}Capture`])]);
const otherNames = ['onFocus', 'onFocusCapture', 'onBlur', 'onBlurCapture', 'onKeyDown', 'onKeyDownCapture', 'onKeyUp',
    'onKeyUpCapture'];

interface Point {
    pageX: number;
    pageY: number;
}
type Touch = Point & { identifier: number };

/** A touch tracked for pointer emulation, long presses and tap hover. */
interface Gesture {
    pointerId: number;
    /** The touchstart's native event, which identifies the gesture while it is being dispatched. */
    startEvent: object;
    start: Point;
    last: Point;
    /** The entries with handlers that the touchstart passed through, outermost first. */
    path: EventEntry[];
    /** The native event being dispatched and the widget event made from it, which every handler of
     *  that native event shares, as in the DOM. */
    dispatching?: { native: object; kind: PointerKind; event: EmulatedEvent };
    /** Whether a widget's Pressable handled the touch's tap (see `claimTap`). */
    isClaimed?: boolean;
    /** Whether no other touch was down when it started. */
    isPrimary: boolean;
    moved: boolean;
    longPressed: boolean;
    hovering: boolean;
    finishing: boolean;
    captor?: EventEntry;
    timer?: ReturnType<typeof setTimeout>;
}

const gestures = new Map<number, Gesture>();

/** A pointer event made by the head, with currentTarget set for each handler. */
class EmulatedEvent implements ElementPointerEvent {
    readonly clientX: number;
    readonly clientY: number;
    readonly pageX: number;
    readonly pageY: number;
    readonly shiftKey = false;
    readonly ctrlKey = false;
    readonly altKey = false;
    readonly metaKey = false;
    defaultPrevented = false;
    isStopped = false;
    isPrimary = true;
    currentTarget: PointerCaptureTarget = noCapture;

    constructor(readonly pointerId: number, at: Point, readonly button: number, readonly buttons: number,
        readonly pointerType: string, private readonly native?: { stopPropagation(): void }) {
        this.clientX = this.pageX = at.pageX;
        this.clientY = this.pageY = at.pageY;
    }
    stopPropagation() {
        this.isStopped = true;
        this.native?.stopPropagation();
    }
    preventDefault() {
        this.defaultPrevented = true;
    }
}

const noCapture: PointerCaptureTarget = {
    setPointerCapture() {},
    releasePointerCapture() {},
    hasPointerCapture: () => false,
};

function makeEntryProps(inner: InnerEntries | undefined) {
    const entry = makeEntry();
    const props: Record<string, unknown> = {
        // Pointer capture claims the touch from other responders, including native scroll views
        onMoveShouldSetResponderCapture: () => isCaptor(entry),
        onResponderGrant: () => true,
        onResponderTerminationRequest: () => !isCaptor(entry),
        onFocus: wrapBasic(entry, 'onFocus'), onFocusCapture: wrapBasic(entry, 'onFocusCapture'),
        onBlur: wrapBasic(entry, 'onBlur'), onBlurCapture: wrapBasic(entry, 'onBlurCapture'),
        onKeyDown: wrapKey(entry, 'onKeyDown'), onKeyDownCapture: wrapKey(entry, 'onKeyDownCapture'),
        onKeyUp: wrapKey(entry, 'onKeyUp'), onKeyUpCapture: wrapKey(entry, 'onKeyUpCapture'),
    };
    for (const kind of pointerKinds) {
        for (const isCapture of [false, true]) {
            const suffix = isCapture ? 'Capture' : '';
            props[`onTouch${touchNames[kind]}${suffix}`] = (e: GestureResponderEvent) =>
                onTouch(entry, inner, e, kind, isCapture);
            props[`onPointer${kind}${suffix}`] = (e: PointerEvent) =>
                onW3CPointer(entry, inner, e, `onPointer${kind}${suffix}`, isCapture);
        }
    }
    for (const name of w3cOtherNames) {
        // Enter and leave do not bubble, so they never reach inner entries
        props[name] = (e: PointerEvent) =>
            onW3CPointer(entry, name === 'onPointerEnter' || name === 'onPointerLeave' ? undefined : inner, e, name,
                         name.endsWith('Capture'));
    }
    return { entry, props };
}

/** Picks the props that `events` (and `inner`) need. */
function pickViewProps(events: ElementEventProps, props: Record<string, unknown>, inner: InnerEntries | undefined)
    : ViewProps {
    const picked: Record<string, unknown> = {};
    const names = Object.keys(events);
    for (const name of otherNames) {
        if (names.includes(name))
            picked[name] = props[name];
    }
    if (inner || names.some(name => touchHandlerNames.has(name))) {
        // Touches always come as touch events. W3C pointer events are added for every pointer.
        for (const name of Object.keys(props)) {
            if (name.startsWith('onTouch') || name.startsWith('onResponder') || name.startsWith('onMoveShould'))
                picked[name] = props[name];
        }
        if (isW3C) {
            // A root with inner entries cannot tell which handlers they have before they render
            for (const name of w3cNames) {
                if (inner || names.includes(name))
                    picked[name] = props[name];
            }
        }
    }
    return toViewProps(picked);
}

// The handlers take events of the core's types, which the browser's events (on the web) and the
// head's wrappers satisfy, rather than React Native's types.
function toViewProps(props: Record<string, unknown>): ViewProps {
    return props;
}

/** Delivers a touch event's changed touches as pointer events to `entry` and its inner entries. In
 *  W3C mode it tracks touches for long presses and tap hover; pointer events come separately. */
function onTouch(entry: EventEntry, inner: InnerEntries | undefined, e: GestureResponderEvent, kind: PointerKind,
    isCapture: boolean) {
    const native = e.nativeEvent;
    const touches: readonly Touch[] = native.changedTouches?.length ? native.changedTouches : [native];
    for (const touch of touches) {
        const gesture = kind === 'Down'
            ? startGesture(touch, native, isFirstFinger(touch, native))
            : gestures.get(touch.identifier);
        if (gesture) {
            updateGesture(gesture, touch, kind);
            const steps = [...inner?.find(e.target) ?? [], entry];
            if (isCapture)
                steps.reverse();
            const event = getSharedEvent(gesture, e, kind);
            const name = `onPointer${kind}${isCapture ? 'Capture' : ''}` as const;
            for (const step of steps) {
                if (step !== entry)
                    step.root = entry;
                // The capture phase reaches every entry of the path first, outermost first
                if (isCapture && kind === 'Down' && !gesture.path.includes(step))
                    gesture.path.push(step);
                if (!isW3C && !event.isStopped && !isBelowCaptor(gesture, step)) {
                    event.currentTarget = step.capture;
                    step.events[name]?.(event);
                }
            }
            if (kind === 'Up' || kind === 'Cancel')
                finishGestureSoon(gesture, kind === 'Cancel');
        }
    }
    // Each root delivers its touch handler after its pointer handler; roots run as the native
    // event propagates, so the two event types interleave across roots.
    const name = `onTouch${touchNames[kind]}${isCapture ? 'Capture' : ''}` as const;
    const handler = entry.events[name];
    if (handler) {
        const event = getSharedTouchEvent(e);
        if (!event.isStopped)
            handler(event);
    }
}

/** Shares propagation and cancellation state across a native touch event's handlers. */
const touchEvents = new WeakMap<object, ElementTouchEvent & BasicEvent>();

/** Gets the touch event shared by capture and bubble handlers on every root. */
function getSharedTouchEvent(e: GestureResponderEvent) {
    const n = e.nativeEvent;
    let event = touchEvents.get(n);
    if (!event) {
        event = {
            ...wrapBasicEvent(e),
            touches: toWidgetTouches(n.touches), changedTouches: toWidgetTouches(n.changedTouches),
            targetTouches: toWidgetTouches(n.touches.filter(touch => touch.target === n.target)),
            shiftKey: false, ctrlKey: false, altKey: false, metaKey: false,
            stopPropagation() {
                // Let the native event reach every root for pointer dispatch and touch paths.
                this.isStopped = true;
            },
        };
        touchEvents.set(n, event);
    }
    return event;
}

function toWidgetTouches(touches: readonly Touch[] = []): ElementTouch[] {
    return touches.map(({ identifier, pageX, pageY }) =>
        ({ identifier, clientX: pageX, clientY: pageY, pageX, pageY }));
}

/** Delivers one of React Native's W3C pointer events to `entry`, and first (or, in the capture
 *  phase, after it) to the inner entries of its target. */
function onW3CPointer(entry: EventEntry, inner: InnerEntries | undefined, e: PointerEvent, name: W3CName,
    isCapture: boolean) {
    const event = wrapW3C(e), id = event.pointerId;
    // A long press of a touch was a context menu request, not a click
    if (!(isClickAfterLongPress && (name === 'onClick' || name === 'onClickCapture'))) {
        // An inner entry that captured the pointer gets its events, wherever the pointer is
        const captor = w3cCaptors.get(id);
        const steps = [...captor?.root === entry ? [captor] : inner?.find(e.target) ?? [], entry];
        if (isCapture)
            steps.reverse();
        const root = event.currentTarget;
        for (const step of steps) {
            if (!event.isStopped) {
                event.currentTarget = step === entry ? root : getInnerCapture(step, entry, root);
                step.events[name]?.(event);
            }
        }
        if (name === 'onPointerUp' || name === 'onPointerCancel')
            w3cCaptors.delete(id);
    }
}

/** The inner entries that captured W3C pointers. Their root's host holds the native capture, so
 *  that React Native keeps sending it the pointer's events. */
const w3cCaptors = new Map<number, EventEntry>();
/** Set by a long press and cleared by the next touch, so that the W3C click after it is skipped. */
let isClickAfterLongPress = false;

function getInnerCapture(step: EventEntry, root: EventEntry, host: PointerCaptureTarget): PointerCaptureTarget {
    return {
        setPointerCapture(id) {
            host.setPointerCapture(id);
            step.root = root;
            w3cCaptors.set(id, step);
        },
        releasePointerCapture(id) {
            if (w3cCaptors.get(id) === step) {
                w3cCaptors.delete(id);
                host.releasePointerCapture(id);
            }
        },
        hasPointerCapture: id => w3cCaptors.get(id) === step,
    };
}

/** Whether a touch that went down is the primary pointer, as in the DOM: no other finger is on the
 *  screen (React Native's `touches` lists them all, including those on other views), or it is the
 *  first of several that went down at once. Without `touches` (as in tests), the head's own
 *  gestures stand in for them. */
function isFirstFinger(touch: Touch, native: { touches?: readonly Touch[]; changedTouches?: readonly Touch[] }) {
    const changed = native.changedTouches ?? [];
    if (!native.touches?.length)
        return ![...gestures.values()].some(other => !other.finishing && other.pointerId !== touch.identifier);
    return touch.identifier === (changed[0] ?? touch).identifier
        && native.touches.every(other => changed.some(t => t.identifier === other.identifier));
}

function startGesture(touch: Touch, startEvent: object, isPrimary: boolean): Gesture {
    let gesture = gestures.get(touch.identifier);
    if (gesture?.startEvent !== startEvent) {
        if (gesture)
            clearTimeout(gesture.timer);
        const at = { pageX: touch.pageX, pageY: touch.pageY };
        isClickAfterLongPress = false;
        endTapHover();
        const started: Gesture = gesture = {
            pointerId: touch.identifier, startEvent, start: at, last: at, path: [],
            isPrimary,
            moved: false, longPressed: false, hovering: false, finishing: false,
        };
        started.timer = setTimeout(() => pressLong(started), LongPressMs);
        gestures.set(touch.identifier, started);
    }
    return gesture;
}

function updateGesture(gesture: Gesture, touch: Touch, kind: PointerKind) {
    gesture.last = { pageX: touch.pageX, pageY: touch.pageY };
    if (kind !== 'Down' && !gesture.moved
        && Math.hypot(touch.pageX - gesture.start.pageX, touch.pageY - gesture.start.pageY) > TapSlop) {
        gesture.moved = true;
        clearTimeout(gesture.timer);
    }
}

function getSharedEvent(gesture: Gesture, e: GestureResponderEvent, kind: PointerKind): EmulatedEvent {
    const current = gesture.dispatching;
    if (current?.native === e.nativeEvent && current.kind === kind)
        return current.event;
    const buttons = kind === 'Up' || kind === 'Cancel' ? 0 : 1;
    // Every root's touch handlers share this event, whose isStopped skips the later handlers. The
    // native event goes on, so that the roots it reaches still join the touch's path.
    const event = makeGestureEvent(gesture, 0, buttons);
    gesture.dispatching = { native: e.nativeEvent, kind, event };
    return event;
}

/** Whether `entry` is inside the element that captured the gesture's pointer, so that it misses
 *  the pointer's events, which go to the captor. */
function isBelowCaptor(gesture: Gesture, entry: EventEntry) {
    const captor = gesture.captor;
    return !!captor && captor !== entry && gesture.path.indexOf(entry) > gesture.path.indexOf(captor);
}

/** Whether `entry`, or an inner entry whose touches it delivers, has captured a touch. */
function isCaptor(entry: EventEntry) {
    for (const gesture of gestures.values()) {
        if (gesture.captor === entry || gesture.captor?.root === entry)
            return true;
    }
    return false;
}

/** Ends a gesture after the native event that ended it has reached every handler: clicks for a
 *  tap, and ends hover. */
function finishGestureSoon(gesture: Gesture, cancelled: boolean) {
    if (!gesture.finishing) {
        gesture.finishing = true;
        clearTimeout(gesture.timer);
        void Promise.resolve().then(() => {
            if (gestures.get(gesture.pointerId) === gesture)
                gestures.delete(gesture.pointerId);
            if (gesture.hovering)
                endHover(gesture);
            else if (!cancelled && !gesture.moved && !gesture.longPressed) {
                // A tap hovers until the next touch if neither a path's onClick handler nor a
                // Pressable wrapped with claimTap handles it.
                const isClickable = gesture.path.some(entry => entry.events.onClick || entry.events.onClickCapture);
                if (!gesture.isClaimed && !isClickable) {
                    startHover(gesture, 0);
                    tapHover = gesture;
                } else if (!isW3C)
                    dispatchAlongPath(gesture, 'onClick', 0, 0);
            }
        });
    }
}

/** A long press asks for a context menu, as a right click (`button` 2) does; if no handler
 *  prevents that, the path hovers until the finger lifts. */
function pressLong(gesture: Gesture) {
    if (!gesture.finishing && !gesture.moved) {
        gesture.longPressed = isClickAfterLongPress = true;
        if (!dispatchAlongPath(gesture, 'onContextMenu', 2, 2).defaultPrevented)
            startHover(gesture, 1);
    }
}

/** The tap that hovers until the next touch. */
let tapHover: Gesture | undefined;

/** Sends hover events (with `pointerType` 'touch', which tells them from a mouse's) along the
 *  gesture's path: over, which bubbles, then enter, outermost first. */
function startHover(gesture: Gesture, buttons: number) {
    endTapHover();
    gesture.hovering = true;
    dispatchAlongPath(gesture, 'onPointerOver', 0, buttons);
    for (const entry of gesture.path)
        entry.events.onPointerEnter?.(makePathEvent(gesture, entry, buttons));
}

/** Ends the hover of `startHover`: out, then leave, innermost first. */
function endHover(gesture: Gesture) {
    gesture.hovering = false;
    dispatchAlongPath(gesture, 'onPointerOut', 0, 0);
    for (const entry of [...gesture.path].reverse())
        entry.events.onPointerLeave?.(makePathEvent(gesture, entry, 0));
}

/** Clears a tap's persistent hover when another touch or hover replaces it. */
function endTapHover() {
    if (tapHover) {
        const gesture = tapHover;
        tapHover = undefined;
        endHover(gesture);
    }
}

type PathEventName = 'onClick' | 'onContextMenu' | 'onPointerOver' | 'onPointerOut';

/** Runs the capture-phase handlers along the path, outermost first, then the others, innermost
 *  first, until a handler stops propagation. */
function dispatchAlongPath(gesture: Gesture, name: PathEventName, button: number, buttons: number): EmulatedEvent {
    const event = makeGestureEvent(gesture, button, buttons);
    const steps = gesture.path.filter(entry => !isBelowCaptor(gesture, entry));
    const calls = [...steps.map(entry => [entry, `${name}Capture`] as const),
        ...[...steps].reverse().map(entry => [entry, name] as const)];
    for (const [entry, handler] of calls) {
        if (!event.isStopped) {
            event.currentTarget = entry.capture;
            entry.events[handler]?.(event);
        }
    }
    return event;
}

function makePathEvent(gesture: Gesture, entry: EventEntry, buttons: number) {
    const event = makeGestureEvent(gesture, 0, buttons);
    event.currentTarget = entry.capture;
    return event;
}

/** Wraps a W3C pointer event of React Native, whose fields are in `nativeEvent`. */
function wrapW3C(e: PointerEvent)
    : Omit<ElementPointerEvent, 'currentTarget'> & BasicEvent & { currentTarget: PointerCaptureTarget } {
    const n = e.nativeEvent, target = e.currentTarget;
    return {
        ...wrapBasicEvent(e), clientX: n.clientX, clientY: n.clientY, pageX: n.pageX, pageY: n.pageY,
        button: n.button, buttons: n.buttons, shiftKey: n.shiftKey, ctrlKey: n.ctrlKey, altKey: n.altKey,
        metaKey: n.metaKey, pointerId: n.pointerId, pointerType: n.pointerType, isPrimary: n.isPrimary,
        currentTarget: typeof target === 'object' && 'setPointerCapture' in target ? target : noCapture,
    };
}

function wrapBasic(entry: EventEntry, name: 'onFocus' | 'onFocusCapture' | 'onBlur' | 'onBlurCapture') {
    return (e: NativeSyntheticEvent<unknown>) => entry.events[name]?.(wrapBasicEvent(e));
}

function wrapKey(entry: EventEntry, name: 'onKeyDown' | 'onKeyDownCapture' | 'onKeyUp' | 'onKeyUpCapture') {
    return (e: KeyDownEvent) => {
        const { key, code, shiftKey, ctrlKey, altKey, metaKey } = e.nativeEvent;
        const event: ElementKeyEvent = {
            ...wrapBasicEvent(e), key, code, shiftKey, ctrlKey, altKey, metaKey, repeat: false,
        };
        entry.events[name]?.(event);
    };
}

interface BasicEvent {
    stopPropagation(): void;
    preventDefault(): void;
    defaultPrevented: boolean;
    isStopped: boolean;
}

function wrapBasicEvent(e: NativeSyntheticEvent<unknown>): BasicEvent {
    return {
        stopPropagation() {
            this.isStopped = true;
            e.stopPropagation();
        },
        isStopped: false,
        preventDefault() {
            this.defaultPrevented = true;
            e.preventDefault();
        },
        defaultPrevented: !!e.defaultPrevented,
    };
}

function makeGestureEvent(gesture: Gesture, button: number, buttons: number): EmulatedEvent {
    const event = new EmulatedEvent(gesture.pointerId, gesture.last, button, buttons, 'touch');
    event.isPrimary = gesture.isPrimary;
    return event;
}
