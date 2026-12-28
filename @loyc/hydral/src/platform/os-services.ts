import type { EdgeRect } from '../all-purpose/geometry.js';
import { parseColor } from '../css/values.js';

// Services of the operating system or browser that work, or fail gracefully, on every platform.
// Those that need no platform API are plain functions. The clipboard differs by platform, so the
// head provides it (`Head.clipboard`), and the functions here call the installed head's.

/** The browser globals used here, which other platforms lack. */
const globals: {
    navigator?: { userAgent?: string };
    CSS?: { supports?(property: string, value: string): boolean };
} = globalThis;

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

/** The clipboard of the user's machine, as a head reaches it (see `Head.clipboard`). */
export interface HeadClipboard {
    /** Puts text on the clipboard where the platform allows it. It does not report success, since a
     *  terminal never says whether it took the text. */
    writeText(text: string): void;
    /** Gets the clipboard's text, or undefined where it cannot: where the platform, the terminal or
     *  the user refuses, or (in a terminal) when no answer comes soon. */
    readText(): Promise<string | undefined>;
    /** Puts a blob, such as a PNG image, on the clipboard; returns whether it could. Heads that
     *  never can leave it out. */
    writeBlob?(blob: Blob): Promise<boolean>;
}

const noClipboard: HeadClipboard = { writeText() {}, readText: async () => undefined };
let clipboard = noClipboard;

/** Sets the clipboard that the functions below use; none, if undefined. `initUi` calls it. */
export function setClipboard(newClipboard: HeadClipboard | undefined): void {
    clipboard = newClipboard ?? noClipboard;
}

/** Gets the installed head's clipboard, or one that does nothing if it has none. */
export function getClipboard(): HeadClipboard {
    return clipboard;
}

/** Puts text on the clipboard of the user's machine, if the installed head can (see
 *  `HeadClipboard.writeText`). Browsers allow it only in response to a click or a key. In a
 *  process that serves several terminals, use `useClipboard()` instead, which knows whose
 *  clipboard to use. */
export function copyToClipboard(text: string): void {
    clipboard.writeText(text);
}

/** Puts a blob, such as a PNG image, on the clipboard; returns whether it could. Browsers accept
 *  few types besides `image/png`, and terminals none. */
export async function copyBlobToClipboard(blob: Blob): Promise<boolean> {
    return await clipboard.writeBlob?.(blob) ?? false;
}

/** Gets the clipboard's text, or undefined where it cannot (see `HeadClipboard.readText`). A
 *  browser may ask the user for permission, and most terminals refuse. */
export function getClipboardText(): Promise<string | undefined> {
    return clipboard.readText();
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
