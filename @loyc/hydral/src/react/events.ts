// Head-neutral input events. Their names and fields are a subset of the DOM's, so that the HTML
// head passes browser events to handlers, while other heads build them from their
// platform's events. Every element accepts these handlers on its root (`ElementProps`), and SVG
// shapes accept the pointer handlers. A head that cannot deliver an event never calls its handler;
// docs/design/widgets.md lists what each head delivers.

/** Fields of every element event. */
export interface ElementEvent {
    /** Skips the handlers of enclosing elements (in the capture phase, also those of the target). */
    stopPropagation(): void;
    /** Cancels the event's default action: an element's own handling of the event, which runs after
     *  the user's handlers on the same element, as in the DOM, where it cancels what a built-in
     *  control does with the event; or the platform's, such as the browser's context menu or the
     *  hover that an unhandled long press shows (see `onContextMenu`). */
    preventDefault(): void;
    readonly defaultPrevented: boolean;
}

/** The modifier keys held during an event; all false on a touch screen without a keyboard. */
export interface ModifierKeys {
    readonly shiftKey: boolean;
    readonly ctrlKey: boolean;
    readonly altKey: boolean;
    readonly metaKey: boolean;
}

/** A key press as handlers such as `FieldPopupLogic.onKey` read it, such as an `ElementKeyEvent`
 *  or a DOM `KeyboardEvent`. */
export type KeyPress = Pick<ElementKeyEvent, 'key'> & Partial<ModifierKeys>;

/** The pointer capture operations of the element whose handler is running (`currentTarget`).
 *  While an element has captured a pointer, that pointer's events go to it, even after the
 *  pointer leaves it. */
export interface PointerCaptureTarget {
    setPointerCapture(pointerId: number): void;
    releasePointerCapture(pointerId: number): void;
    hasPointerCapture(pointerId: number): boolean;
}

/** A click, a context menu request or a wheel turn. Coordinates are in layout pixels: client
 *  coordinates from the top left of the viewport (the root view, outside browsers) and page
 *  coordinates from the top left of the document (equal to client coordinates outside browsers). */
export interface ElementMouseEvent extends ElementEvent, ModifierKeys {
    readonly clientX: number;
    readonly clientY: number;
    readonly pageX: number;
    readonly pageY: number;
    /** The button that changed: 0 is the main button (or a touch), 1 the middle and 2 the right. */
    readonly button: number;
    /** The buttons held, as bits: 1 is the main button (or a touch), 2 the right, 4 the middle. */
    readonly buttons: number;
    readonly currentTarget: PointerCaptureTarget;
}

/** An event of one pointer: a mouse, a pen or a finger. */
export interface ElementPointerEvent extends ElementMouseEvent {
    readonly pointerId: number;
    /** 'mouse', 'pen' or 'touch'. */
    readonly pointerType: string;
    /** True for the first active pointer of its type, such as the first finger down. Code can
     *  follow one finger by ignoring the others' events. */
    readonly isPrimary: boolean;
}

export interface ElementWheelEvent extends ElementMouseEvent {
    readonly deltaX: number;
    readonly deltaY: number;
    /** The unit of the deltas: 0 for pixels, 1 for lines, 2 for pages. */
    readonly deltaMode: number;
}

export interface ElementKeyEvent extends ElementEvent, ModifierKeys {
    /** The key's meaning, as in `KeyboardEvent.key`: 'a', 'A', 'Enter', 'ArrowLeft'... */
    readonly key: string;
    /** The physical key, as in `KeyboardEvent.code`: 'KeyA', 'Enter', 'ArrowLeft'... */
    readonly code: string;
    /** True when the key is held down long enough to repeat. */
    readonly repeat: boolean;
}

export type ElementFocusEvent = ElementEvent;

/** One finger of a touch event. */
export interface ElementTouch {
    /** Identifies the finger while it is down. Browsers need not use its pointer event's
     *  `pointerId`. */
    readonly identifier: number;
    readonly clientX: number;
    readonly clientY: number;
    readonly pageX: number;
    readonly pageY: number;
}

/** A list of fingers, such as the DOM's `TouchList` or an array: use `Array.from` to map it. */
export interface ElementTouchList {
    readonly length: number;
    readonly [index: number]: ElementTouch;
}

/** A change in the fingers on a touch screen, with all of them, as the DOM's `TouchEvent` has:
 *  for gestures of several fingers, such as pinching, which pointer events report one finger at
 *  a time. */
export interface ElementTouchEvent extends ElementEvent, ModifierKeys {
    /** Every finger on the screen. */
    readonly touches: ElementTouchList;
    /** The fingers that started on the same element as this event's. */
    readonly targetTouches: ElementTouchList;
    /** The fingers that went down, moved or lifted in this event. */
    readonly changedTouches: ElementTouchList;
}

/** Pointer events that bubble, and so have capture-phase variants. */
interface BubblingPointerHandlers {
    onPointerDown?(event: ElementPointerEvent): void;
    onPointerMove?(event: ElementPointerEvent): void;
    onPointerUp?(event: ElementPointerEvent): void;
    /** The platform took the pointer away, as when a scroll view scrolls instead. */
    onPointerCancel?(event: ElementPointerEvent): void;
    /** The pointer moved onto the element or one of its descendants (see `onPointerEnter`). */
    onPointerOver?(event: ElementPointerEvent): void;
    onPointerOut?(event: ElementPointerEvent): void;
    onClick?(event: ElementMouseEvent): void;
    /** A right click, or a long press on a touch screen, which has `pointerType` 'touch'. If no
     *  handler calls `preventDefault()` for a long press, the element under the finger gets hover
     *  events (`onPointerOver`, `onPointerEnter`) until the finger lifts, so that hovering works on
     *  touch screens. Hover events with `pointerType` 'touch' come from a finger, not a hovering
     *  mouse or pen. */
    onContextMenu?(event: ElementPointerEvent): void;
    onWheel?(event: ElementWheelEvent): void;
}

interface BubblingKeyHandlers {
    onKeyDown?(event: ElementKeyEvent): void;
    onKeyUp?(event: ElementKeyEvent): void;
}

/** Touch events, which come only from fingers. Each finger's events go to the element where it
 *  went down, even after it leaves it. Browsers do not let `preventDefault()` stop scrolling from
 *  React's touch handlers, which are passive. */
interface BubblingTouchHandlers {
    onTouchStart?(event: ElementTouchEvent): void;
    onTouchMove?(event: ElementTouchEvent): void;
    onTouchEnd?(event: ElementTouchEvent): void;
    onTouchCancel?(event: ElementTouchEvent): void;
}

/** Focus events bubble, as `focusin` and `focusout` do in the DOM: an element's handlers see the
 *  focus enter and leave any of its parts. */
interface BubblingFocusHandlers {
    onFocus?(event: ElementFocusEvent): void;
    onBlur?(event: ElementFocusEvent): void;
}

/** Adds the capture-phase variant `onXCapture` of each handler `onX`. Capture-phase handlers run
 *  from the outermost element inward, before the bubbling handlers run from the target outward. */
type WithCapture<T> = T & { [K in keyof T as `${K & string}Capture`]: T[K] };

/** Handlers of pointer events. */
export type PointerHandlers = WithCapture<BubblingPointerHandlers> & {
    /** The pointer moved onto the element; unlike `onPointerOver`, does not bubble. */
    onPointerEnter?(event: ElementPointerEvent): void;
    onPointerLeave?(event: ElementPointerEvent): void;
};
export type KeyHandlers = WithCapture<BubblingKeyHandlers>;
export type FocusHandlers = WithCapture<BubblingFocusHandlers>;
/** Handlers of touch events, including their capture-phase variants. */
export type TouchHandlers = WithCapture<BubblingTouchHandlers>;

/** The event handler props of every element's root. */
export type ElementEventProps = PointerHandlers & TouchHandlers & KeyHandlers & FocusHandlers;

/** Merges an element's props as spreading them in order would, except that all handlers of an
 *  event (props named `on...`) run, in order, returning the last result. Pass the user's props
 *  (such as `p.htmlDiv` and the root's), then the component's `own` handlers, which run after the
 *  user's and are skipped for an event that a user's handler prevented (`preventDefault()`), as a
 *  built-in control's default action is in the DOM. */
export function mergeProps<A extends object, B extends object, C extends object = object>(a: A | undefined, b: B,
    own?: C): A & B & C {
    const merged: Record<string, unknown> = { ...a };
    for (const source of [b, own]) {
        for (const [name, value] of Object.entries(source ?? {})) {
            const earlier = merged[name];
            merged[name] = typeof value === 'function' && name.startsWith('on')
                && (typeof earlier === 'function' || source === own)
                ? (...args: unknown[]) => {
                    const result = typeof earlier === 'function' ? earlier(...args) : undefined;
                    return source === own && isPrevented(args[0]) ? result : value(...args);
                }
                : value;
        }
    }
    return merged as A & B & C;
}

/** How long a touch must stay down, in milliseconds, to be a long press (see `onContextMenu`). */
export const LongPressMs = 500;
/** How far, in layout pixels, a touch may move and still be a tap or a long press. */
export const TapSlop = 10;

const bubblingNames = ['onPointerDown', 'onPointerMove', 'onPointerUp', 'onPointerCancel', 'onPointerOver',
    'onPointerOut', 'onClick', 'onContextMenu', 'onWheel', 'onTouchStart', 'onTouchMove', 'onTouchEnd',
    'onTouchCancel', 'onKeyDown', 'onKeyUp', 'onFocus', 'onBlur'] as const;

/** The names of the props in `ElementEventProps`. */
export const ElementEventNames: ReadonlySet<string> = new Set<keyof ElementEventProps>([
    ...bubblingNames, ...bubblingNames.map(name => `${name}Capture` as const), 'onPointerEnter', 'onPointerLeave',
]);

/** Gets the event handlers among an element's props, leaving out those in `except`, such as an
 *  `onClick` that the component calls itself. Returns undefined if there are none. */
export function pickElementEvents(p: object, except?: readonly (keyof ElementEventProps)[])
    : ElementEventProps | undefined {
    let events: Record<string, unknown> | undefined;
    for (const [name, handler] of Object.entries(p)) {
        if (handler && ElementEventNames.has(name) && !except?.includes(name as keyof ElementEventProps))
            (events ??= {})[name] = handler;
    }
    return events;
}

function isPrevented(event: unknown) {
    return typeof event === 'object' && event !== null && 'defaultPrevented' in event
        && event.defaultPrevented === true;
}
