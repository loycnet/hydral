import { clamp, isLightColor } from '@loyc/hydral';
import type { HeadClipboard, ModifierKeys } from '@loyc/hydral/react';
import { LongPressMs } from '@loyc/hydral/impl';
import { createContext, createElement, useContext, type ReactNode } from 'react';

import { DefaultColor, toColor, type ColorDepth } from '../ansi/colors.js';
import { getKeyName, InputParser, type KeyInput, type MouseInput, type TerminalInput } from '../ansi/input.js';
import {
    alternateScreenOff, alternateScreenOn, backgroundQuery, cellSizeQuery, clipboardQuery, cursorHide, cursorPositionQuery, cursorShow,
    deviceAttributesQuery, eraseBelow, imageQuery, kittyPop, kittyPush, kittyQuery, mouseOff, mouseOn, moveTo,
    pasteOff, pasteOn, resetStyle, secondaryDeviceAttributesQuery, setClipboard, syncEnd, syncStart, truecolorQuery,
} from '../ansi/sequences.js';
import { Attr, CellBuffer, isInside } from '../cells/buffer.js';
import { DisplayList, type PixelSize } from '../cells/displayList.js';
import { plainBackend } from '../cells/plainBackend.js';
import { SimpleKitty } from '../cells/simpleKitty.js';
import { collectTree, getPaintedChildren, sortByZIndex } from './collect.js';
import { hookConsole, holdConsoleOutput, type ConsoleSink } from './console.js';
import { CopyAid } from './copyAid.js';
import { diffFrames } from '../cells/diff.js';
import { dispatchEvent, getPath, hasHandler, makeEvent } from './dispatch.js';
import { getPlacedLines, layOut, loadLayoutEngine } from './layout.js';
import { CellHeight, CellWidth, HostNode, type HostStyle, type NodeOwner } from './nodes.js';
import { getCenter, PointerMode, type PointerHost, type PointerModeOptions } from './pointerMode.js';
import { reconciler } from './reconciler.js';
import { scheduleSoon } from './scheduling.js';
import { canSelectFrom, ScreenSelection, type SelectionUnit } from './selection.js';
import { TransitionRunner } from './transitions.js';

// A session shows one React root through terminal streams or a host's onFrame callback. Each
// session has its own size, capabilities, focus, hover, overlays and frames, so one process can
// serve many terminals. It turns input into widget events (docs/design/tui-head.md, S6) and
// paints after React changes the tree; terminal streams receive only the cells that changed.

/** What the session reads input from: a stream such as `process.stdin` or an SSH channel. */
export interface TerminalReadable {
    on(event: 'data', listener: (data: string | Uint8Array) => void): unknown;
    removeListener(event: 'data', listener: (data: string | Uint8Array) => void): unknown;
    setRawMode?(mode: boolean): unknown;
    isTTY?: boolean;
    pause?(): unknown;
    resume?(): unknown;
}

/** What the session writes the screen to. */
export interface TerminalWritable {
    write(data: string): unknown;
    columns?: number;
    rows?: number;
    on?(event: 'resize', listener: () => void): unknown;
    removeListener?(event: 'resize', listener: () => void): unknown;
}

/** Keys with jobs of their own, as 'F1', 'Ctrl+H', 'Alt+H', 'Shift+F10' or 'ContextMenu'. Each
 *  works only if no widget used the key first (called `preventDefault()`). */
export interface KeyBindings {
    /** Hover the focused widget until the focus moves or the key is pressed again; a Field shows its
     *  tooltip instead. */
    hover: string[];
    /** Ask the focused widget for its context menu, as a right click does. */
    contextMenu: string[];
    /** Turn mouse reporting off (so that the terminal can select text) or on again. */
    mouse: string[];
}

export interface TuiOptions {
    /** Where keys and mouse reports come from: by default `process.stdin`, unless `onFrame` is
     *  given (a host without a stream calls `dispatchInput` instead). */
    input?: TerminalReadable;
    /** Where the screen goes, as escape sequences: by default `process.stdout`. Unused with
     *  `onFrame`. */
    output?: TerminalWritable;
    /** Takes each frame instead of an output stream, for a host that draws the cells itself, such
     *  as a web page. The session then writes no escape sequences and asks the terminal nothing at
     *  startup, so give it `background`, `columns` and `rows`. */
    onFrame?(frame: TuiFrame): void;
    /** Puts copied text on the clipboard, instead of asking the terminal to (OSC 52). */
    onClipboard?(text: string): void;
    /** When copying shows the copied text on the whole screen, with the mouse not reported, for the
     *  user to select and copy with the terminal's own keys: 'auto' (the default) where the head
     *  believes that the terminal ignores OSC 52 (VTE-based terminals such as GNOME Terminal, and
     *  PuTTY; see docs/design/tui-head.md, S6.5) and `onClipboard` is not given. */
    copyAid?: 'auto' | 'always' | 'never';
    /** The terminal's size, if the output stream does not have `columns` and `rows` (call
     *  `resize` when it changes). */
    columns?: number;
    rows?: number;
    /** Renders below the shell's prompt, in as many rows as the content needs, instead of on the
     *  whole (alternate) screen. Popups and dialogs stay inside those rows (which grow for them). */
    inline?: boolean;
    /** How many colors the terminal shows, if it cannot say. */
    colors?: ColorDepth;
    /** The terminal's background color, as CSS, if it cannot say (OSC 11). Chooses between the dark
     *  and light styles. */
    background?: string;
    /** Whether to report the mouse (default true). */
    mouse?: boolean;
    /** Whether to ask the terminal about itself at startup (default true): its background color,
     *  24-bit colors, and the kitty keyboard and graphics protocols. */
    query?: boolean;
    /** How to show drawings (`m.Svg`): `simpleKitty` as images, in the kitty graphics protocol, and
     *  `plain` as characters. By default, as images if the terminal answers that it can show them.
     *  With `onFrame`, always as characters. */
    backend?: 'simpleKitty' | 'plain';
    /** The width of a cell in pixels in the images of `simpleKitty` (default 5). The height is twice
     *  that. The terminal scales images to the size of its cells. */
    imagePixelsPerCell?: number;
    keys?: Partial<KeyBindings>;
    /** The keys of pointer mode (docs/design/tui-head.md, S6.4), in which the keyboard drives a
     *  simulated mouse pointer, and its settings. */
    pointerMode?: Partial<PointerModeOptions>;
    /** Whether Ctrl+C exits when no widget uses it and nothing is selected (default true). After
     *  Ctrl+C copies, a second one within 2 seconds exits. */
    exitOnCtrlC?: boolean;
    /** Whether the first node in the Tab order (inside the top modal, if any) takes the focus when
     *  it appears, unless something has had the focus already (`autoFocus`), as a dialog does
     *  (default true). Without it, nothing has the focus until Tab or a click. */
    focusFirst?: boolean;
    /** Environment variables of the terminal's user, such as TERM and COLORTERM (default
     *  `process.env`); an SSH server gets them from the client. */
    env?: Record<string, string | undefined>;
    /** Whether icons (`m.Icon`) use `IconData.terminalEmoji` when available. By default, `env`
     *  enables emoji in terminals known to show them in color, two cells wide: Windows Terminal
     *  (WT_SESSION), iTerm2, VS Code, WezTerm and Ghostty (TERM_PROGRAM), and kitty
     *  (TERM=xterm-kitty). The default is false with `onFrame`. */
    emoji?: boolean;
    /** Whether to animate changes of style as the CSS property `transition` says. The default is
     *  true unless the terminal shows only 16 colors. Turn it off for users who prefer less motion. */
    animate?: boolean;
    /** How long to wait for the rest of an escape sequence before taking Escape as the key (ms). */
    escapeTimeout?: number;
    /** How long to wait for the terminal's answers (ms): at startup, and to a clipboard read. */
    queryTimeout?: number;
    /** Where `console` output goes while the session draws on the process's own stdout or stderr,
     *  where it would scramble the screen: by default `holdConsoleOutput()`, which prints what it
     *  kept after the session exits. `false` leaves the console alone, as do sessions on other
     *  streams (an SSH channel) and with `onFrame`. */
    console?: ConsoleSink | false;
}

/** What `TuiOptions.onFrame` gets: the screen as cells, after every change. */
export interface TuiFrame {
    readonly buffer: CellBuffer;
    /** Where the focused text field shows its caret, in cells, if it does. */
    readonly caret?: { readonly x: number; readonly y: number };
}

/** A running terminal UI, returned by `renderTui`. */
export interface TuiApp {
    /** Settles when the app has exited and the terminal is restored. */
    readonly exited: Promise<void>;
    /** Shows another element. */
    render(element: ReactNode): void;
    /** Unmounts the app and restores the terminal. */
    exit(): void;
    /** Tells the app that the terminal's size changed (needed only without a resizing stream). */
    resize(columns: number, rows: number): void;
    /** Paints changes now instead of on the next tick. */
    flush(): void;
    /** Handles input as if the terminal had sent it. */
    feed(data: string): void;
    /** Handles input that the host has decoded itself (from DOM events, say), skipping the parser
     *  of escape sequences. Ignores modifier and lock keys on their own, matching the terminal
     *  input parser. */
    dispatchInput(input: TerminalInput): void;
    /** The screen's text, one string per row, without trailing spaces. */
    getLines(): string[];
    /** Puts text on the clipboard: through `onClipboard` if given, else on the terminal's machine
     *  (OSC 52), where the terminal allows. */
    setClipboard(text: string): void;
    readonly columns: number;
    readonly rows: number;
}

/** A popup or dialog that the session closes with Escape (the one opened last) and, for popups,
 *  when the user presses the mouse outside it (see `TuiSession.openOverlay`). */
export interface Overlay {
    /** The overlay's root node, read when needed. */
    getNode(): HostNode | null | undefined;
    /** Asks the overlay's owner to close it. */
    close(): void;
    /** If given, a press outside the overlay and outside the node this returns (its anchor) closes
     *  the overlay. */
    closeOnPressOutside?(): HostNode | null | undefined;
    /** Where the focus returns when the overlay closes; by default, where it was when the overlay
     *  opened. Give it when the overlay's content took the focus before it opened (`autoFocus`). */
    previousFocus?: HostNode;
}

/** What widgets learn about their terminal through `useTuiSession()`: a new object whenever the
 *  size or the background changes. */
export interface TuiContextValue {
    readonly session: TuiSession;
    readonly columns: number;
    readonly rows: number;
    /** Whether the terminal's background is dark. */
    readonly isDark: boolean;
    /** Whether icons show their emoji (`TuiOptions.emoji`). */
    readonly emoji: boolean;
}

export const TuiContext = createContext<TuiContextValue | undefined>(undefined);

/** Gets the terminal session of the widgets being rendered. */
export function useTuiSession(): TuiContextValue {
    const info = useContext(TuiContext);
    if (!info)
        throw new Error('@loyc/hydral-tui: render the widgets with renderTui');
    return info;
}

/** Renders `element` in a terminal: by default the process's, through stdin and stdout. Resolves
 *  once the terminal has answered its startup questions and the first frame is drawn. */
export async function renderTui(element: ReactNode, options: TuiOptions = {}): Promise<TuiApp> {
    await loadLayoutEngine();
    return startSession(new TuiSession(options), element);
}

/** Starts a session and draws its first frame, or if that fails, lets go of the terminal. */
export async function startSession<S extends TuiSession>(session: S, element: ReactNode): Promise<S> {
    try {
        await session.start();
        session.render(element);
        session.flush();
        return session;
    } catch (error) {
        try {
            session.exit();
        } catch {
            // The startup failure is the one to report, not a failure to restore a broken stream
        }
        throw error;
    }
}

const defaultKeys: KeyBindings = { hover: ['F1', 'Ctrl+H', 'Alt+H'], contextMenu: ['Shift+F10', 'ContextMenu'], mouse: ['F12'] };
/** The pointer id of the mouse; events that no pointing device made have -1, as in the DOM. */
const mouseId = 1;

export class TuiSession implements NodeOwner, TuiApp {
    readonly root = new HostNode('root', {});
    readonly exited: Promise<void>;
    columns: number;
    rows: number;
    depth: ColorDepth = 'truecolor';
    /** The terminal's background as 0xRRGGBB (assumed if the terminal did not say). */
    background = 0x1e1e1e;
    focused: HostNode | undefined;
    /** Whether icons show their emoji (`TuiOptions.emoji`). */
    readonly emoji: boolean;
    private readonly input: TerminalReadable | undefined;
    /** The terminal's stream, or undefined when `onFrame` takes the frames. */
    private readonly output: TerminalWritable | undefined;
    private readonly options: TuiOptions;
    private readonly keys: KeyBindings;
    private readonly pointerMode: PointerMode;
    private readonly container: ReturnType<typeof reconciler.createContainer>;
    private readonly parser: InputParser;
    private readonly decoder = new TextDecoder();
    private info: TuiContextValue;
    private element: ReactNode = null;
    private previous: CellBuffer | undefined;
    private layers: HostNode[] = [];
    /** Stable mount order for layers belonging to this terminal. */
    private readonly layerOrder = new WeakMap<HostNode, number>();
    private nextLayerOrder = 0;
    /** Cancels the frame that is scheduled, if any. */
    private cancelFrame: (() => void) | undefined;
    private readonly transitions = new TransitionRunner(() => this.afterCommit());
    private removeExitListener: (() => void) | undefined;
    /** Gives the console back, while the session holds it (see `TuiOptions.console`). */
    private releaseConsole: (() => void) | undefined;
    private escapeTimer: ReturnType<typeof setTimeout> | undefined;
    private isStarted = false;
    private isExited = false;
    private resolveExited!: () => void;
    private isMouseOn: boolean;
    private hasKitty = false;
    /** Shows drawings as images, if the terminal can. */
    private simpleKitty: SimpleKitty | undefined;
    /** The size of the terminal's cells in pixels, if it said. */
    private cellSize: PixelSize | undefined;
    private isCursorShown = false;
    private setRaw = false;
    /** Answers to startup questions, while they are awaited. */
    private replies: { done(): void; truecolor?: boolean; images?: boolean } | undefined;
    /** Inline mode: the screen row of the app's first row, and how many rows it has. */
    private regionTop = 0;
    private regionHeight = 0;
    // Pointer state
    private hoverPath: HostNode[] = [];
    private hoverType = 'mouse';
    /** Hover that a click, a long press, the keyboard or pointer mode made, which ends at the next click
     *  (or when the button is released, the focus moves, or pointer mode's pointer moves). */
    private emulatedHover: EmulatedHover | undefined;
    private hasRealHover = false;
    private captor: HostNode | undefined;
    private press: { target: HostNode; x: number; y: number; button: number; long: boolean; moved: boolean;
                     timer?: ReturnType<typeof setTimeout> } | undefined;
    private buttons = 0;
    /** True until a node has had the focus, while the first one should take it (`focusFirst`). */
    private isFocusPending: boolean;
    /** Open overlays, from the first opened to the last, with the focus when each opened. */
    private overlays: { overlay: Overlay; previousFocus: HostNode | undefined }[] = [];
    /** What `watchLayout` calls after every layout. */
    private layoutWatchers = new Set<() => void>();
    // Selection and clipboard
    private selection: ScreenSelection | undefined;
    private isSelecting = false;
    /** The last press of the main button, to count double and triple clicks. */
    private lastPress: { x: number; y: number; time: number; count: number } | undefined;
    /** How many times text was put on the clipboard, to tell whether a key copied. */
    private copies = 0;
    /** Ends the notice that Ctrl+C copied, during which another Ctrl+C exits. */
    private copyNotice: ReturnType<typeof setTimeout> | undefined;
    private copyAid: CopyAid | undefined;
    /** Whether the terminal is believed to ignore OSC 52 (`TuiOptions.copyAid`). */
    private isOsc52Ignored = false;
    /** Clipboard reads waiting for the terminal's answer. */
    private readonly clipboardReads = new Set<(text?: string) => void>();
    /** The terminal's clipboard, for `useClipboard()`. */
    readonly clipboard: HeadClipboard = { writeText: text => this.setClipboard(text), readText: () => this.readClipboard() };

    constructor(options: TuiOptions) {
        this.options = options;
        this.input = options.input ?? (options.onFrame ? undefined : process.stdin);
        this.output = options.onFrame ? undefined : options.output ?? process.stdout;
        this.keys = { ...defaultKeys, ...options.keys };
        this.isFocusPending = options.focusFirst ?? true;
        this.pointerMode = new PointerMode(this.makePointerHost(), options.pointerMode);
        this.columns = options.columns ?? this.output?.columns ?? 80;
        this.rows = options.rows ?? this.output?.rows ?? 24;
        this.isMouseOn = options.mouse ?? true;
        this.emoji = options.emoji
            ?? (!!this.output && isEmojiTerminal(options.env ?? getNodeProcess()?.env ?? {}));
        this.root.owner = this;
        this.info = this.makeInfo();
        this.parser = new InputParser(input => this.dispatchInput(input), bytes => this.onParsed(bytes));
        this.exited = new Promise(resolve => this.resolveExited = resolve);
        this.container = reconciler.createContainer(this.root, 0, null, false, null, 'tui', reportError, reportError,
                                                    reportError, () => {}, null);
    }

    /** Puts the terminal in the modes the app needs and asks it about itself. */
    async start(): Promise<void> {
        const { input, output } = this;
        if (input?.isTTY && input.setRawMode) {
            input.setRawMode(true);
            this.setRaw = true;
        }
        input?.on('data', this.onData);
        input?.resume?.();
        output?.on?.('resize', this.onResize);
        this.background = toColor(this.options.background) ?? this.background;
        if (output) {
            const nodeProcess = getNodeProcess();
            // An 'exit' listener can restore the process's own streams synchronously, but cannot
            // wait for other streams to write their buffered output.
            if (output === nodeProcess?.stdout || output === nodeProcess?.stderr) {
                nodeProcess.on('exit', this.restoreTerminal);
                this.removeExitListener = () => nodeProcess.removeListener('exit', this.restoreTerminal);
                if (this.options.console !== false)
                    this.releaseConsole = hookConsole(this.options.console ?? holdConsoleOutput());
            }
            let truecolor: boolean | undefined, hasImages: boolean | undefined;
            if (this.options.query ?? true) {
                await new Promise<void>(resolve => {
                    const timer = setTimeout(done, this.options.queryTimeout ?? 1000);
                    this.replies = { done };
                    if (this.options.inline)
                        this.parser.expectCursorPosition();
                    output.write(backgroundQuery + kittyQuery + imageQuery + cellSizeQuery + truecolorQuery
                                 + secondaryDeviceAttributesQuery
                                 + (this.options.inline ? cursorPositionQuery : '') + deviceAttributesQuery);
                    function done() {
                        clearTimeout(timer);
                        resolve();
                    }
                });
                truecolor = this.replies?.truecolor;
                hasImages = this.replies?.images;
                this.replies = undefined;
            }
            if (this.isExited)
                return;
            const env = this.options.env ?? nodeProcess?.env ?? {};
            this.isOsc52Ignored ||= !!env.VTE_VERSION;
            this.depth = this.options.colors ?? (truecolor || /truecolor|24bit/i.test(env.COLORTERM ?? '') ? 'truecolor'
                : /256/.test(env.TERM ?? '') ? 256 : env.TERM && truecolor === false ? 16 : 'truecolor');
            const { backend = hasImages ? 'simpleKitty' : 'plain', imagePixelsPerCell } = this.options;
            if (backend === 'simpleKitty') {
                // Not an import, which would break bundles of the browser host
                const zlib = nodeProcess?.getBuiltinModule?.('node:zlib');
                this.simpleKitty = new SimpleKitty(imagePixelsPerCell, zlib?.deflateSync);
                this.simpleKitty.cellSize = this.cellSize;
            }
            output.write((this.options.inline ? '' : alternateScreenOn) + cursorHide + (this.isMouseOn ? mouseOn : '')
                         + pasteOn + (this.hasKitty ? kittyPush : ''));
        }
        this.isStarted = true;
        this.info = this.makeInfo();
    }

    render(element: ReactNode): void {
        this.element = element;
        if (!this.isExited) {
            reconciler.updateContainerSync(createElement(TuiContext.Provider, { value: this.info }, element,
                                                         this.pointerMode.renderHelp()),
                                           this.container, null, null);
            reconciler.flushSyncWork();
        }
    }

    exit(): void {
        if (this.isExited)
            return;
        try {
            // Paint what changed since the last frame (inline mode leaves it on the screen)
            if (this.cancelFrame)
                this.flush();
        } finally {
            if (!this.isExited) {
                try {
                    this.pointerMode.exit();
                    this.transitions.stop();
                    this.isExited = true;
                    this.replies?.done();
                    reconciler.updateContainerSync(null, this.container, null, null);
                    reconciler.flushSyncWork();
                } finally {
                    this.isExited = true;
                    this.finishExit();
                }
            }
        }
    }

    resize(columns: number, rows: number): void {
        if (columns === this.columns && rows === this.rows)
            return;
        this.columns = columns;
        this.rows = rows;
        this.previous = undefined;
        this.selection = undefined;
        this.output?.write((this.options.inline ? moveTo(this.regionTop, 0) + eraseBelow : '\x1b[2J')
                           + (this.simpleKitty && (this.options.query ?? true) ? cellSizeQuery : ''));
        this.info = this.makeInfo();
        this.render(this.element);
        // A new size need not change the tree, so the commit may not call afterCommit
        this.batch(() => this.pointerMode.afterLayout());
    }

    flush(): void {
        this.cancelFrame?.();
        this.cancelFrame = undefined;
        this.paint();
    }

    feed(data: string): void {
        clearTimeout(this.escapeTimer);
        if (this.parser.feed(data)) {
            this.escapeTimer = setTimeout(() => this.parser.flush(), this.options.escapeTimeout ?? 50);
        }
    }

    getLines(): string[] {
        return this.previous?.toLines() ?? [];
    }

    setClipboard(text: string): void {
        this.copies++;
        const copyAid = this.options.copyAid ?? 'auto';
        if (copyAid === 'always' || (copyAid === 'auto' && this.isOsc52Ignored && !this.options.onClipboard))
            this.openCopyAid(text);
        if (this.options.onClipboard)
            this.options.onClipboard(text);
        else
            this.output?.write(setClipboard(text));
    }

    /** Asks the terminal for the clipboard's text (OSC 52). Most terminals refuse by not answering,
     *  so it gets undefined after `queryTimeout`, or at once without a terminal stream. */
    private readClipboard(): Promise<string | undefined> {
        const { output, clipboardReads } = this;
        return new Promise(resolve => {
            if (!output || this.isExited)
                return resolve(undefined);
            const timer = setTimeout(finish, this.options.queryTimeout ?? 1000);
            clipboardReads.add(finish);
            output.write(clipboardQuery);

            function finish(text?: string) {
                clearTimeout(timer);
                clipboardReads.delete(finish);
                resolve(text);
            }
        });
    }

    // ---- NodeOwner: called by host nodes -------------------------------------------------------

    focus(node: HostNode): void {
        if (node === this.focused || node.props.tabIndex === undefined || !this.root.contains(node))
            return;
        const old = this.focused;
        this.focused = node;
        this.isFocusPending = false;
        this.endEmulatedHover('keyboard');
        this.batch(() => {
            if (old)
                dispatchEvent(getPath(old), 'Blur', makeEvent(old, {}));
            dispatchEvent(getPath(node), 'Focus', makeEvent(node, {}));
        });
        this.scheduleFrame();
    }

    blur(node: HostNode): void {
        if (node === this.focused) {
            this.focused = undefined;
            this.batch(() => {
                this.endEmulatedHover('keyboard');
                dispatchEvent(getPath(node), 'Blur', makeEvent(node, {}));
            });
            this.scheduleFrame();
        }
    }

    // The mouse and pointer mode's pointer (whose events have pointerId -1) share one captor
    capturePointer(node: HostNode, pointerId: number): void {
        if (pointerId === mouseId || pointerId === -1)
            this.captor = node;
    }

    releasePointer(node: HostNode, pointerId: number): void {
        if (this.hasPointerCapture(node, pointerId))
            this.captor = undefined;
    }

    hasPointerCapture(node: HostNode, pointerId: number): boolean {
        return (pointerId === mouseId || pointerId === -1) && this.captor === node;
    }

    click(node: HostNode): void {
        const [x, y] = getCenter(node);
        this.batch(() => this.dispatchPointer(getPath(node), 'Click', x, y, 0, '', -1));
    }

    /** Registers an open overlay; returns a function to call when it closes, which returns the focus
     *  to where it was when the overlay opened, if the focus is inside the overlay. */
    openOverlay(overlay: Overlay): () => void {
        const entry = { overlay, previousFocus: overlay.previousFocus ?? this.focused };
        this.overlays.push(entry);
        return () => {
            const index = this.overlays.indexOf(entry);
            if (index >= 0)
                this.overlays.splice(index, 1);
            const node = overlay.getNode();
            if (entry.previousFocus && (!this.focused || node?.contains(this.focused) || !this.root.contains(this.focused)))
                this.focus(entry.previousFocus);
        };
    }

    onStyleChanged(node: HostNode, oldStyle: HostStyle): void {
        if (this.options.animate ?? this.depth !== 16)
            this.transitions.onStyleChanged(node, oldStyle);
    }

    afterCommit(): void {
        this.layOut();
        // Pointer mode's hover and moves send events, which wait until the commit is done
        if (this.pointerMode.isOn)
            queueMicrotask(() => this.batch(() => this.pointerMode.afterLayout()));
        // After the commit's `autoFocus`, which takes the focus first
        if (this.isFocusPending)
            queueMicrotask(() => this.batch(() => {
                if (this.isFocusPending)
                    this.moveFocus(1);
            }));
        this.scheduleFrame();
    }

    // ---- Layout and painting -------------------------------------------------------------------

    private layOut(): void {
        const inline = !!this.options.inline;
        // Inline, the app is as tall as its content, but no taller than the screen, where a Scroller
        // in it (`sizing="fit"`) starts to scroll
        if (inline)
            this.root.props = { style: { maxHeight: this.rows * CellHeight } };
        const changed = layOut(this.root, this.columns, inline ? undefined : this.rows);
        const layers = collectLayers(this.root);
        for (const layer of layers) {
            if (!this.layerOrder.has(layer))
                this.layerOrder.set(layer, this.nextLayerOrder++);
        }
        this.layers = sortByZIndex(layers.sort((a, b) => this.layerOrder.get(a)! - this.layerOrder.get(b)!));
        for (const layer of this.layers) {
            const s = layer.style;
            const left = typeof s.left === 'number' ? Math.round(s.left / CellWidth) : 0;
            const top = typeof s.top === 'number' ? Math.round(s.top / CellHeight) : 0;
            changed.push(...layOut(layer, s.width === '100%' ? this.columns : undefined,
                                   s.height === '100%' ? this.rows : undefined, left, top));
        }
        if (this.focused && (!this.root.contains(this.focused) || !this.focused.isShown()))
            this.blur(this.focused);
        if (this.captor && (!this.root.contains(this.captor) || !this.captor.isShown()))
            this.captor = undefined;
        if (this.press && (!this.root.contains(this.press.target) || !this.press.target.isShown())) {
            clearTimeout(this.press.timer);
            this.press = undefined;
        }
        this.hoverPath = this.hoverPath.filter(node => this.root.contains(node));
        if (changed.length || this.layoutWatchers.size) {
            queueMicrotask(() => {
                for (const node of changed) {
                    if (this.root.contains(node)) {
                        const { x, y, width, height } = node.getBoundingClientRect();
                        node.props.onLayout?.({ x, y, width, height });
                    }
                }
                for (const watcher of this.layoutWatchers)
                    watcher();
            });
        }
    }

    /** Calls `watcher` after every layout, until the returned function is called, e.g. so that a
     *  popup can follow its anchor when the page scrolls. */
    watchLayout(watcher: () => void): () => void {
        this.layoutWatchers.add(watcher);
        return () => {
            this.layoutWatchers.delete(watcher);
        };
    }

    scheduleFrame(): void {
        if (!this.cancelFrame && !this.isExited)
            this.cancelFrame = scheduleSoon(() => {
                this.cancelFrame = undefined;
                this.paint();
            });
    }

    private paint(): void {
        if (this.isExited || !this.isStarted)
            return;
        const inline = !!this.options.inline;
        const contentHeight = Math.max(this.root.height, ...this.layers.map(l => l.y + l.height));
        const height = inline && !this.copyAid ? clamp(contentHeight, 1, this.rows) : this.rows;
        if (this.copyAid) {
            const buffer = new CellBuffer(this.columns, height);
            this.copyAid.paint(buffer);
            this.showFrame(buffer, undefined);
            return;
        }
        const clip = { x: 0, y: 0, width: this.columns, height };
        const list = new DisplayList(this.columns, height);
        const backend = this.simpleKitty ?? plainBackend, { pixelsPerCell } = backend;
        collectTree(this.root, list, clip, pixelsPerCell);
        for (const layer of this.layers) {
            if (layer.props.layer === 'modal')
                list.add({ kind: 'backdrop', color: isLightColor(this.background) ? 0x8cffffff : 0x8c000000 }, clip);
            collectTree(layer, list, clip, pixelsPerCell);
        }
        const buffer = backend.draw(list, this.background);
        if (this.selection && !this.selection.isEmpty)
            this.selection.paint(buffer);
        this.pointerMode.paint(buffer);
        if (this.copyNotice) {
            const notice = (this.options.exitOnCtrlC ?? true) ? 'Copied. Press Ctrl+C again to quit' : 'Copied';
            buffer.writeText(0, height - 1, notice.padEnd(this.columns),
                             { fg: DefaultColor, bg: DefaultColor, attrs: Attr.Inverse }, clip);
        }
        let caret = this.getCaret(height);
        const pointer = this.pointerMode.isOn && this.pointerMode.getPaintCell(buffer);
        // A block cursor would hide the pointer, by inverting its cell again
        if (caret && pointer && pointer[0] === caret.x && pointer[1] === caret.y)
            caret = undefined;
        this.showFrame(buffer, caret);
    }

    private showFrame(buffer: CellBuffer, caret: TuiFrame['caret']): void {
        if (this.output)
            this.writeFrame(this.output, buffer, caret);
        this.previous = buffer;
        if (!this.output)
            this.options.onFrame?.({ buffer, caret });
    }

    /** Writes the escape sequences that change the terminal's screen from the previous frame to
     *  `buffer`, and puts the terminal's cursor at the caret. */
    private writeFrame(output: TerminalWritable, buffer: CellBuffer, caret: TuiFrame['caret']): void {
        const inline = !!this.options.inline, height = buffer.height;
        let out = '';
        if (inline) {
            const overflow = this.regionTop + height - this.rows;
            if (overflow > 0) {
                // Scroll the screen up to make room below the prompt
                out += moveTo(this.rows - 1, 0) + '\n'.repeat(overflow);
                this.regionTop -= overflow;
                this.previous = undefined;
            }
            if (this.previous && this.previous.height > height)
                out += moveTo(this.regionTop + height, 0) + eraseBelow;
            this.regionHeight = height;
        }
        const top = inline ? this.regionTop : 0;
        out += diffFrames(this.previous?.width === buffer.width ? this.previous : undefined, buffer, this.depth, top)
            + (this.simpleKitty?.updateImages(this.previous, buffer, top) ?? '');
        if (caret)
            out += moveTo(top + caret.y, caret.x) + (this.isCursorShown ? '' : cursorShow);
        else if (this.isCursorShown)
            out += cursorHide;
        this.isCursorShown = !!caret;
        if (out)
            output.write(syncStart + out + syncEnd);
    }

    /** Gets where the terminal's cursor goes: the caret of the focused node, if it shows one. */
    private getCaret(height: number): { x: number; y: number } | undefined {
        const node = this.focused, caret = node?.props.caret;
        if (!node || !caret || !node.isShown())
            return undefined;
        const box = node.getContentBox();
        const x = box.x + caret.x, y = box.y + caret.y;
        if (!isInside(x, y, { x: 0, y: 0, width: this.columns, height }) || !isInside(x, y, box))
            return undefined;
        for (let parent = node.parent; parent; parent = parent.parent) {
            if (parent.isClipping && !isInside(x, y, parent.getContentBox()))
                return undefined;
            if (parent.props.layer)
                break;
        }
        return { x, y };
    }

    /** Releases session resources even if terminal output or the console sink throws. */
    private finishExit(): void {
        this.cancelFrame?.();
        clearTimeout(this.escapeTimer);
        clearTimeout(this.press?.timer);
        clearTimeout(this.copyNotice);
        for (const read of this.clipboardReads)
            read();
        try {
            this.restoreTerminal();
        } finally {
            this.input?.removeListener('data', this.onData);
            this.output?.removeListener?.('resize', this.onResize);
            this.removeExitListener?.();
            if (this.setRaw)
                this.input?.setRawMode?.(false);
            this.input?.pause?.();
            this.resolveExited();
        }
    }

    private readonly restoreTerminal = () => {
        try {
            if (this.isStarted) {
                this.isStarted = false;
                // Inline, the cursor goes to the start of the row below the last frame (a newline
                // scrolls the screen if the frame ends on the bottom row)
                const end = !this.options.inline ? alternateScreenOff : !this.regionHeight ? moveTo(this.regionTop, 0)
                    : moveTo(this.regionTop + this.regionHeight - 1, 0) + '\r\n';
                this.output?.write((this.simpleKitty?.deleteImages() ?? '') + resetStyle + (this.hasKitty ? kittyPop : '') + (this.isMouseOn ? mouseOff : '')
                                   + pasteOff + cursorShow + end);
            }
        } finally {
            // Give the console back even if the stream could not restore terminal modes.
            const release = this.releaseConsole;
            this.releaseConsole = undefined;
            release?.();
        }
    };

    private makeInfo(): TuiContextValue {
        return { session: this, columns: this.columns, rows: this.rows, isDark: !isLightColor(this.background),
                 emoji: this.emoji };
    }

    // ---- Input ---------------------------------------------------------------------------------

    private readonly onData = (data: string | Uint8Array) => {
        this.feed(typeof data === 'string' ? data : this.decoder.decode(data, { stream: true }));
    };

    private readonly onResize = () => {
        this.resize(this.output?.columns ?? this.columns, this.output?.rows ?? this.rows);
    };

    /** Called with the bytes of each key or sequence from the terminal, after `dispatchInput` got its
     *  input, if the parser knows it: for the terminal inspector. */
    protected onParsed(_bytes: string): void {}

    dispatchInput(input: TerminalInput): void {
        if (this.isExited)
            return;
        switch (input.type) {
            case 'key':
                return modifierKeys.has(input.key) ? undefined : this.batch(() => this.handleKey(input));
            case 'mouse':
                // The copy aid turns mouse reports off; the terminal may still send a few
                return this.copyAid ? undefined : this.batch(() => this.handleMouse(input));
            case 'paste':
                if (this.copyAid)
                    return;
                return this.batch(() => {
                    if (this.copyNotice)
                        this.endCopyNotice();
                    const path = getPath(this.focused);
                    const handler = path.find(node => node.props.onPaste)?.props.onPaste;
                    handler?.(input.text);
                });
            case 'background':
                this.background = input.color;
                return;
            case 'kitty-flags':
                this.hasKitty = true;
                return;
            case 'image-support':
                if (this.replies)
                    this.replies.images = input.isSupported;
                return;
            case 'cell-size':
                this.cellSize = input;
                if (this.simpleKitty) {
                    this.simpleKitty.cellSize = input;
                    this.previous = undefined; // to send the images again
                    this.scheduleFrame();
                }
                return;
            case 'sgr-state':
                if (this.replies)
                    this.replies.truecolor = /(48[:;]2[:;]+1[:;]2[:;]3)/.test(input.parameters);
                return;
            case 'cursor-position':
                this.regionTop = input.row;
                return;
            case 'device-attributes':
                this.replies?.done();
                return;
            case 'secondary-device-attributes':
                this.isOsc52Ignored ||= isOsc52IgnoredBy(input.parameters);
                return;
            case 'clipboard':
                for (const read of this.clipboardReads)
                    read(input.text);
                return;
        }
    }

    /** Handles a key: the copy aid's, if it is open; pointer mode's keys (unless `skipPointerMode`);
     *  copying the screen's selection; the focused node's handlers; then the session's keys. */
    private handleKey(input: KeyInput, skipPointerMode = false): void {
        const name = getKeyName(input), isPress = input.event !== 'release';
        const exitOnCtrlC = this.options.exitOnCtrlC ?? true;
        if (isPress && this.copyNotice) {
            if (name === 'Ctrl+C' && exitOnCtrlC) {
                scheduleSoon(() => this.exit());
                return;
            }
            this.endCopyNotice();
        }
        if (this.copyAid) {
            if (isPress && (name === 'Escape' || name === 'Ctrl+C')) {
                this.closeCopyAid();
                // So that Ctrl+C, which copied again and again while a text box keeps its selection,
                // can quit
                if (name === 'Ctrl+C')
                    this.showCopyNotice();
            }
            else if (isPress && this.copyAid.scrollForKey(name))
                this.scheduleFrame();
            return;
        }
        // With nothing focused, keys go to the outermost Scroller (in the top modal, if any), as a
        // browser's go to the document, so that arrows scroll the page
        const target = this.focused ?? findDefaultKeyTarget(this.getTopModal() ?? this.root) ?? this.root;
        const fields = {
            key: input.key, code: input.code, repeat: input.event === 'repeat', shiftKey: input.shiftKey,
            ctrlKey: input.ctrlKey, altKey: input.altKey, metaKey: input.metaKey,
        };
        if (!skipPointerMode && this.pointerMode.handleKey(input, name, makeEvent(target, fields)))
            return;
        // As in a terminal, a key ends the selection; Ctrl+C copies it first, and Escape does nothing else
        const selection = this.selection;
        if (isPress && selection) {
            this.selection = undefined;
            this.scheduleFrame();
            if (name === 'Ctrl+C' && this.previous) {
                this.setClipboard(selection.getText(this.previous));
                return this.showCopyNotice();
            }
            if (name === 'Escape')
                return;
        }
        const event = makeEvent(target, fields), copies = this.copies;
        dispatchEvent(getPath(target), isPress ? 'KeyDown' : 'KeyUp', event);
        if (event.defaultPrevented || !isPress) {
            // A text box copied its selection
            if (isPress && name === 'Ctrl+C' && this.copies !== copies)
                this.showCopyNotice();
            return;
        }
        if (name === 'Escape' && this.overlays.length)
            this.overlays[this.overlays.length - 1].overlay.close();
        else if (name === 'Tab' || name === 'Shift+Tab') {
            // First render what the key's handlers changed, such as closing a popup with focusable
            // content, as a browser runs them before it moves the focus
            reconciler.flushSyncWork();
            this.moveFocus(name === 'Tab' ? 1 : -1);
        }
        else if (this.keys.hover.includes(name) && this.focused) {
            if (this.emulatedHover === 'keyboard')
                this.endEmulatedHover('keyboard');
            else
                this.startEmulatedHover(this.focused, 'keyboard');
        } else if (this.keys.contextMenu.includes(name) && this.focused) {
            const area = this.focused.getBoundingClientRect();
            this.dispatchPointer(getPath(this.focused), 'ContextMenu', area.x, area.y, 2, '', -1);
        } else if (!this.pointerMode.isOn && this.pointerMode.options.enter.includes(name))
            this.pointerMode.start();
        else if (this.keys.mouse.includes(name)) {
            this.isMouseOn = !this.isMouseOn;
            this.output?.write(this.isMouseOn ? mouseOn : mouseOff);
        } else if (name === 'Ctrl+C' && exitOnCtrlC)
            scheduleSoon(() => this.exit());
    }

    /** Says at the bottom of the screen, for 2 seconds or until other input, that Ctrl+C copied, and
     *  that another Ctrl+C quits then (unless the copy aid opened, whose Ctrl+C closes it). */
    private showCopyNotice(): void {
        if (!this.copyAid) {
            clearTimeout(this.copyNotice);
            this.copyNotice = setTimeout(() => this.endCopyNotice(), copyNoticeMs);
            this.scheduleFrame();
        }
    }

    /** Ends the notice early at other input, so that "again" means the next key. */
    private endCopyNotice(): void {
        clearTimeout(this.copyNotice);
        this.copyNotice = undefined;
        this.scheduleFrame();
    }

    private openCopyAid(text: string): void {
        this.copyAid = new CopyAid(text);
        this.selection = undefined;
        if (this.isMouseOn)
            this.output?.write(mouseOff);
        this.scheduleFrame();
    }

    private closeCopyAid(): void {
        this.copyAid = undefined;
        if (this.isMouseOn)
            this.output?.write(mouseOn);
        this.scheduleFrame();
    }

    /** Moves the focus to the next (or previous) node in the Tab order, inside the top modal if any. */
    private moveFocus(direction: 1 | -1): void {
        const order = collectFocusable(this.getTopModal() ?? this.root);
        if (!order.length)
            return;
        const index = this.focused ? order.indexOf(this.focused) : -1;
        const next = index < 0 ? (direction > 0 ? 0 : order.length - 1) : (index + direction + order.length) % order.length;
        this.focus(order[next]);
    }

    private getTopModal(): HostNode | undefined {
        return [...this.layers].reverse().find(layer => layer.props.layer === 'modal');
    }

    /** Handles a report of the mouse, or, with `at` (the point in layout pixels), of pointer mode's
     *  pointer, whose events have `pointerType` '' and `pointerId` -1, without the mouse's hover,
     *  long press and click hover. */
    private handleMouse(input: MouseInput, at?: { x: number; y: number }): void {
        const y = at ? input.y : input.y - (this.options.inline ? this.regionTop : 0);
        const hit = this.hitTest(input.x, y);
        const target = this.captor ?? hit;
        const px = at?.x ?? input.x * CellWidth + CellWidth / 2, py = at?.y ?? y * CellHeight + CellHeight / 2;
        const [pointerType, pointerId] = at ? ['', -1] : ['mouse', mouseId];
        const mods = { shiftKey: input.shiftKey, ctrlKey: input.ctrlKey, altKey: input.altKey, metaKey: input.metaKey };
        if (input.action === 'wheel') {
            this.sendWheel(px, py, input.deltaX * 3 * CellWidth, input.deltaY * 3 * CellHeight, mods);
            return;
        }
        if (input.action === 'move') {
            if (input.button < 0 && !at) {
                this.hasRealHover = true;
                if (this.emulatedHover === 'click')
                    this.endEmulatedHover('click');
            }
            if (!at && !this.captor && !this.emulatedHover && this.hasRealHover)
                this.setHover(getPath(hit), 'mouse');
            if (this.press && (input.x !== this.press.x || input.y !== this.press.y)) {
                this.press.moved = true;
                clearTimeout(this.press.timer);
            }
            if (this.selection && this.isSelecting && input.button === 0) {
                this.selection.head = [input.x, y];
                this.selection.isRectangle = input.altKey;
                this.scheduleFrame();
            }
            this.dispatchPointer(getPath(target), 'PointerMove', px, py, Math.max(0, input.button), pointerType,
                                 pointerId, mods);
            return;
        }
        const button = input.button;
        // A press or release where the mouse was not reported moving to: it moved there
        if (!at && !this.captor && !this.emulatedHover && this.hasRealHover)
            this.setHover(getPath(hit), 'mouse');
        if (input.action === 'down') {
            if (this.emulatedHover === 'click' || this.emulatedHover === 'keyboard')
                this.endEmulatedHover(this.emulatedHover);
            this.buttons |= buttonBits[button] ?? 0;
            this.closeOverlaysOutside(target);
            this.startSelection(input, y, target);
            const down = this.dispatchPointer(getPath(target), 'PointerDown', px, py, button, pointerType, pointerId,
                                              mods);
            if (!down.defaultPrevented)
                this.focusFromClick(target);
            if (button === 2)
                this.dispatchPointer(getPath(target), 'ContextMenu', px, py, 2, pointerType, pointerId, mods);
            else if (button === 0) {
                clearTimeout(this.press?.timer);
                const press = { target, x: input.x, y: input.y, button, long: false, moved: false,
                                timer: undefined as ReturnType<typeof setTimeout> | undefined };
                if (!at)
                    press.timer = setTimeout(() => this.batch(() => this.pressLong(press, px, py)), LongPressMs);
                this.press = press;
            }
            return;
        }
        // A release
        this.buttons &= ~(buttonBits[button] ?? 0);
        if (this.isSelecting && button === 0) {
            this.isSelecting = false;
            if (this.selection?.isEmpty)
                this.selection = undefined;
        }
        this.dispatchPointer(getPath(target), 'PointerUp', px, py, button, pointerType, pointerId, mods);
        const press = this.press;
        if (press && button === press.button) {
            clearTimeout(press.timer);
            this.press = undefined;
            if (press.long) {
                if (this.emulatedHover === 'press')
                    this.endEmulatedHover('press');
            } else {
                const clicked = findCommonAncestor(press.target, target);
                const path = getPath(clicked);
                this.dispatchPointer(path, 'Click', px, py, 0, pointerType, pointerId, mods);
                // Without real hover, a click that nothing handles hovers until the next click
                if (!at && !this.hasRealHover && !hasHandler(path, 'Click'))
                    this.startEmulatedHover(clicked, 'click');
            }
        }
        this.captor = undefined;
    }

    /** Ends the selection at a press, and with the main button, where nothing takes presses or clicks,
     *  starts one: of cells, or after a double or triple click, of words or rows (S6.5). */
    private startSelection(input: MouseInput, y: number, target: HostNode): void {
        if (this.copyNotice)
            this.endCopyNotice();
        const now = Date.now(), last = this.lastPress;
        const count = last && now - last.time < multiClickMs && last.x === input.x && last.y === y ? last.count % 3 + 1
            : 1;
        if (this.selection) {
            this.selection = undefined;
            this.scheduleFrame();
        }
        if (input.button === 0) {
            this.lastPress = { x: input.x, y, time: now, count };
            if (canSelectFrom(target)) {
                this.selection = new ScreenSelection([input.x, y], selectionUnits[count - 1], input.altKey);
                this.isSelecting = true;
                this.scheduleFrame();
            }
        }
    }

    /** Closes the overlays that a press is outside of, from the one opened last, until one that the
     *  press is inside of, or that a press outside does not close (a dialog). Nested popups are
     *  inside their parents' nodes, so a press in a menu closes only its submenus. */
    private closeOverlaysOutside(target: HostNode): void {
        for (let i = this.overlays.length - 1; i >= 0; i--) {
            const { overlay } = this.overlays[i];
            const anchor = overlay.closeOnPressOutside?.();
            if (!overlay.closeOnPressOutside || overlay.getNode()?.contains(target) || anchor?.contains(target))
                break;
            overlay.close();
        }
    }

    /** A press held long without moving asks for a context menu; unless a handler prevents that, the
     *  pressed node hovers until the button is released. */
    private pressLong(press: NonNullable<TuiSession['press']>, px: number, py: number): void {
        if (this.press !== press || press.moved)
            return;
        press.long = true;
        const event = this.dispatchPointer(getPath(press.target), 'ContextMenu', px, py, 2, 'mouse', mouseId);
        if (!event.defaultPrevented)
            this.startEmulatedHover(press.target, 'press');
    }

    /** Focuses the nearest focusable node at or above a clicked node, or blurs, as browsers do. */
    private focusFromClick(target: HostNode): void {
        const focusable = getPath(target).find(node => node.props.tabIndex !== undefined && !node.props['aria-disabled']);
        if (focusable)
            this.focus(focusable);
        else if (this.focused)
            this.blur(this.focused);
    }

    /** Sends a wheel event, with deltas in layout pixels, to the captor or else `target` or what is at
     *  a point, and returns whether something used it (prevented its default). */
    private sendWheel(px: number, py: number, deltaX: number, deltaY: number, mods: ModifierKeys,
                      target = this.captor ?? this.hitTest(Math.floor(px / CellWidth), Math.floor(py / CellHeight)))
        : boolean {
        const event = makeEvent(target, { ...this.getPointerFields(px, py, 0, '', 0), ...mods, deltaX, deltaY,
                                          deltaMode: 0 });
        dispatchEvent(getPath(target), 'Wheel', event);
        return event.defaultPrevented;
    }

    private startEmulatedHover(node: HostNode, kind: EmulatedHover): void {
        this.emulatedHover = kind;
        this.setHover(getPath(node), '');
    }

    private endEmulatedHover(kind: EmulatedHover): void {
        if (this.emulatedHover === kind) {
            this.emulatedHover = undefined;
            this.setHover([], this.hoverType);
        }
    }

    /** Moves hover to a new path (target first), sending out, leave, over and enter events. */
    private setHover(path: HostNode[], pointerType: string): void {
        const old = this.hoverPath;
        const isNewPointer = pointerType !== this.hoverType;
        if (old[0] === path[0] && !isNewPointer)
            return;
        const pointerId = pointerType === 'mouse' ? mouseId : -1;
        const oldType = this.hoverType;
        this.hoverPath = path;
        this.hoverType = pointerType;
        const [ox, oy] = getCenter(old[0]), [nx, ny] = getCenter(path[0]);
        if (old.length) {
            this.dispatchPointer(old, 'PointerOut', ox, oy, -1, oldType, oldType === 'mouse' ? mouseId : -1);
            for (const node of old.filter(n => isNewPointer || !path.includes(n)))
                this.dispatchPointer([node], 'PointerLeave', ox, oy, -1, oldType, oldType === 'mouse' ? mouseId : -1, undefined, false);
        }
        if (path.length) {
            this.dispatchPointer(path, 'PointerOver', nx, ny, -1, pointerType, pointerId);
            for (const node of path.filter(n => isNewPointer || !old.includes(n)).reverse())
                this.dispatchPointer([node], 'PointerEnter', nx, ny, -1, pointerType, pointerId, undefined, false);
        }
    }

    private dispatchPointer(path: HostNode[], name: string, px: number, py: number, button: number, pointerType: string,
                            pointerId: number, mods?: object, bubbles = true) {
        const event = makeEvent(path[0], { ...this.getPointerFields(px, py, button, pointerType, pointerId),
                                           shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...mods });
        if (path.length)
            dispatchEvent(path, name, event, bubbles);
        return event;
    }

    private getPointerFields(px: number, py: number, button: number, pointerType: string, pointerId: number) {
        return { clientX: px, clientY: py, pageX: px, pageY: py, button, buttons: this.buttons, pointerType, pointerId,
                 isPrimary: true };
    }

    /** Finds the node drawn at a cell: in the top layer that covers it, else in the page. */
    private hitTest(x: number, y: number): HostNode {
        for (const layer of [...this.layers].reverse()) {
            const hit = hitTestNode(layer, x, y);
            if (hit)
                return hit;
            if (layer.props.layer === 'modal')
                return layer;
        }
        return hitTestNode(this.root, x, y) ?? this.root;
    }

    /** Gives pointer mode what it needs of the session. */
    private makePointerHost(): PointerHost {
        const session = this;
        return {
            root: this.root,
            get focused() {
                return session.focused;
            },
            get caret() {
                return session.getCaret(session.rows);
            },
            get columns() {
                return session.columns;
            },
            get rows() {
                return session.rows;
            },
            get isDark() {
                return !isLightColor(session.background);
            },
            get hasKittyKeys() {
                return session.hasKitty;
            },
            hitTest: (x, y) => this.hitTest(x, y),
            sendMouse: (action, button, x, y, modifiers) => this.handleMouse({
                type: 'mouse', action, button, x: Math.floor(x / CellWidth), y: Math.floor(y / CellHeight),
                deltaX: 0, deltaY: 0, ...noModifiers, ...modifiers,
            }, { x, y }),
            sendWheel: (x, y, dx, dy, target) => this.sendWheel(x, y, dx, dy, noModifiers, this.captor ?? target),
            hover: node => node ? this.startEmulatedHover(node, 'pointer') : this.endEmulatedHover('pointer'),
            sendKey: input => this.handleKey(input, true),
            update: rerender => rerender ? this.render(this.element) : this.scheduleFrame(),
            batch: action => this.batch(action),
        };
    }

    /** Runs input handling as a discrete event: its state changes render once, before the next
     *  input is handled (two keys can arrive in one chunk, and the second needs the first's state). */
    private batch(action: () => void): void {
        reconciler.flushSyncFromReconciler(action);
    }
}

function hitTestNode(node: HostNode, x: number, y: number): HostNode | undefined {
    if (node.hidden || node.isTextOverflowHidden || node.style.display === 'none'
        || node.style.pointerEvents === 'none' || !node.isLaidOut)
        return undefined;
    const inside = x >= node.x && y >= node.y && x < node.x + node.width && y < node.y + node.height;
    if (!node.isClipping || isInside(x, y, node.getContentBox())) {
        const children = getPaintedChildren(node);
        for (let i = children.length - 1; i >= 0; i--) {
            const hit = hitTestNode(children[i], x, y);
            if (hit)
                return hit;
        }
    }
    return !inside || node.type === 'root' ? undefined : node.type === 'text' ? hitTestText(node, x, y)
        : node.drawing?.findShape(x, y) ?? node;
}

/** Finds the span (nested text) at a cell of an outermost text. */
function hitTestText(node: HostNode, x: number, y: number): HostNode {
    for (const line of getPlacedLines(node)) {
        if (line.y >= y) {
            const part = line.y === y && line.parts.find(p => x >= line.x + p.x && x < line.x + p.x + p.width);
            return part ? part.piece.node : node;
        }
    }
    return node;
}

function collectLayers(node: HostNode, layers: HostNode[] = []): HostNode[] {
    for (const child of node.children) {
        if (child.type === 'raw' || !child.isShown())
            continue;
        if (child.props.layer)
            layers.push(child);
        collectLayers(child, layers);
    }
    return layers;
}

/** Lists the nodes inside `node` that Tab moves the focus to, in Tab order. */
export function collectFocusable(node: HostNode): HostNode[] {
    const order: HostNode[] = [];
    collect(node);
    return order.sort((a, b) => (a.props.tabIndex || Infinity) - (b.props.tabIndex || Infinity));

    function collect(parent: HostNode) {
        for (const child of parent.children) {
            if (child.type === 'raw' || child.hidden || child.isTextOverflowHidden || child.style.display === 'none')
                continue;
            if (child.props.tabIndex !== undefined && child.props.tabIndex >= 0 && !child.props['aria-disabled'])
                order.push(child);
            collect(child);
        }
    }
}

/** Finds the nearest default key target below `node`, without entering nested layers. */
function findDefaultKeyTarget(node: HostNode): HostNode | undefined {
    const queue = [...node.children];
    for (const child of queue) {
        if (child.type === 'raw' || child.hidden || child.isTextOverflowHidden
            || child.style.display === 'none' || child.props.layer)
            continue;
        if (child.props.defaultKeyTarget)
            return child;
        queue.push(...child.children);
    }
    return undefined;
}

function findCommonAncestor(a: HostNode, b: HostNode): HostNode {
    const path = getPath(a);
    for (let node: HostNode | undefined = b; node; node = node.parent) {
        if (path.includes(node))
            return node;
    }
    return a;
}

type EmulatedHover = 'click' | 'press' | 'keyboard' | 'pointer';
const copyNoticeMs = 2000;
/** The longest time between the presses of a double or triple click (ms). */
const multiClickMs = 500;
const selectionUnits: SelectionUnit[] = ['cell', 'word', 'row'];

/** Whether a terminal ignores OSC 52 (writes to the clipboard), by its secondary device attributes:
 *  VTE-based terminals (GNOME Terminal and others) answer 65 ; version ; 1, and PuTTY 0 ; 136 ; 0. */
function isOsc52IgnoredBy(parameters: number[]): boolean {
    // xterm set up as a VT525 answers 65 ; version ; 0
    return (parameters[0] === 65 && parameters[2] === 1) || parameters.join(';') === '0;136;0';
}
/** Modifier and lock keys to discard from hosts' decoded input, as the terminal parser does. */
const modifierKeys = new Set(['Alt', 'AltGraph', 'Control', 'Shift', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock']);
const noModifiers: ModifierKeys = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };

/** The DOM's `buttons` bit of each button number. */
const buttonBits: Record<number, number> = { 0: 1, 1: 4, 2: 2 };

function reportError(error: unknown): void {
    console.error(error);
}

/** Whether environment variables say that the terminal shows emoji well (`TuiOptions.emoji`). */
function isEmojiTerminal(env: Record<string, string | undefined>): boolean {
    return !!env.WT_SESSION || /^(iTerm\.app|vscode|WezTerm|ghostty)$/.test(env.TERM_PROGRAM ?? '')
        || env.TERM === 'xterm-kitty';
}

/** Gets Node's `process`, or undefined in a browser. */
function getNodeProcess(): NodeJS.Process | undefined {
    return typeof process === 'undefined' ? undefined : process;
}
