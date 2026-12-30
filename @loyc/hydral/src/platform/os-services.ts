import type { EdgeRect } from '../all-purpose/geometry.js';
import { parseColor } from '../css/values.js';

// Services of the operating system or browser that work on every platform without a head's help.
// For the clipboard, which differs by platform, see `useClipboard` of `@loyc/hydral/react`.

/** The browser globals used here, which other platforms lack. This is a type assertion because a
 *  declared type fails where no types define `navigator` or `CSS`, as in demo/native: "error TS2559:
 *  Type 'typeof globalThis' has no properties in common with type '{ navigator?: ..." */
const globals = globalThis as {
    navigator?: { userAgent?: string };
    CSS?: { supports?(property: string, value: string): boolean };
};

/** True in a browser on macOS or iOS, where ⌘ plays the role that Ctrl plays elsewhere (the OS
 *  treats Ctrl+click as a right-click, so Ctrl can't be used as a mouse modifier there). It is
 *  false in a terminal, even on a Mac: terminals report Ctrl, and keep ⌘ for themselves. */
export const isMacLike = /Mac|iP(hone|ad|od)/.test(globals.navigator?.userAgent ?? '');

/** The name of the modifier key used for multi-select: '⌘' or 'Ctrl'. */
export const ctrlOrCmdName = isMacLike ? '⌘' : 'Ctrl';

/** Whether the platform's multi-select mouse modifier is held: ⌘ on a Mac (where Ctrl+click means
 *  right-click), Ctrl elsewhere. Use it for mouse events; keyboard shortcuts should usually accept
 *  either key, since the OS reserves different combinations on each platform. */
export function isCtrlOrCmd(e: Readonly<{ ctrlKey?: boolean; metaKey?: boolean }>): boolean {
    return isMacLike ? !!e.metaKey : !!e.ctrlKey;
}

/** A blob with a name, such as a browser's `File`. */
export interface ISimpleFile extends Blob {
    readonly name: string;
}

/** Whether text is a CSS color. In a browser, the browser decides; elsewhere, Hydral's CSS engine
 *  does, which knows few of CSS's named colors unless the app imports
 *  `@loyc/hydral/css/namedColors`. */
export function isValidColor(color: string): boolean {
    return globals.CSS?.supports?.('color', color) ?? parseColor(color) !== undefined;
}

/** Waits for a number of milliseconds, and then gets `result`. */
export function delay<T = undefined>(ms: number, result?: T): Promise<T> {
    return new Promise(resolve => setTimeout(() => resolve(result as T), ms));
}

/** Gets the result of a promise, or `defaultT` if after `maxMs` milliseconds there is none, because
 *  the promise is slower or has failed. */
export function withTimeout<T>(promise: Promise<T> | T, maxMs: number, defaultT: T): Promise<T> {
    return new Promise(resolve => {
        const timer = setTimeout(() => resolve(defaultT), maxMs);
        Promise.resolve(promise).then(result => {
            clearTimeout(timer);
            resolve(result);
        }, () => {});
    });
}

/** Whether a point is in a rectangle or on its edges. */
export function containsPoint(rect: Readonly<EdgeRect>, x: number, y: number): boolean {
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/** Whether a pointer or mouse event is within an element's bounds, even if the event's target is
 *  another element. It accepts any event and element that measure in the same coordinates, such
 *  as those of the DOM. */
export function isEventOnElement(event: Readonly<{ clientX: number; clientY: number }>,
                                 element: { getBoundingClientRect(): EdgeRect }): boolean {
    return containsPoint(element.getBoundingClientRect(), event.clientX, event.clientY);
}
