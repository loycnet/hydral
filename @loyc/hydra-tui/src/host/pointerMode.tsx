import type { WidgetKeyEvent } from '@loyc/hydra/react';
import type { ReactNode } from 'react';

import { defaultColor } from '../ansi/colors.js';
import type { KeyInput, Modifiers } from '../ansi/input.js';
import { Attr, type CellBuffer } from '../cells/buffer.js';
import { Box, Text } from './components.js';
import { getPath, hasHandler } from './dispatch.js';
import { cellHeight, cellWidth, type HostNode, type HostStyle } from './nodes.js';

// Pointer mode (docs/design/tui-head.md, S6.4): a key (F8) lets the keyboard drive a simulated
// mouse pointer, which reaches what Tab cannot. Arrows jump between stops (host nodes with the prop
// `pointerTarget`, which widgets set with `pickEvents`); other keys click, drag and turn the wheel
// at the pointer, through the session's mouse handling, with `pointerType` '' and `pointerId` -1.

/** The keys of pointer mode (named as in `KeyBindings`, where ' ' also names the space bar) and its
 *  settings, for `TuiOptions.pointerMode`. Keys of pointer mode act in it even where the focused
 *  widget would take them; other keys go to the focused widget. */
export interface PointerModeOptions {
    /** Enter pointer mode (when no widget uses the key). */
    enter: string[];
    /** Leave pointer mode; Escape, during a drag, goes to the app and then releases the button. */
    leave: string[];
    /** Show what pointer mode is and its keys, until the next key. */
    help: string[];
    /** Press and release the main button at the pointer, or, held while arrows move the pointer,
     *  drag, where the terminal reports key releases (the kitty keyboard protocol). During a drag
     *  that Alt+arrows started, release the button. */
    click: string[];
    /** As `click`, with the right button, which asks for a context menu. */
    contextMenu: string[];
    /** Turn the wheel at the pointer (by 3 rows or 3 columns, as a mouse wheel's notch). */
    wheelUp: string[];
    wheelDown: string[];
    wheelLeft: string[];
    wheelRight: string[];
    /** Whether a printable key that is not one of the mode's leaves the mode before it goes to the
     *  focused widget (false: it goes to the widget and the mode stays). */
    printableCharsExit: boolean;
    /** Runs before the keys above while the mode is on; returns true if it handled the key. */
    onKey?(e: WidgetKeyEvent, pointer: PointerControl): boolean;
}

/** A screen direction in which `PointerControl.findStop` searches. */
export type PointerDirection = 'left' | 'right' | 'up' | 'down';

/** Drives the pointer of pointer mode, as its own keys do (see `PointerModeOptions.onKey`).
 *  Positions are in layout pixels. */
export interface PointerControl {
    readonly x: number;
    readonly y: number;
    /** Moves the pointer, dragging if a button is held. */
    moveTo(x: number, y: number): void;
    moveBy(dx: number, dy: number): void;
    /** Finds the nearest stop whose center is at least one cell away, from -45° to 45° around
     *  `direction` (measuring to its center; of two as near, the smaller), and its center. */
    findStop(direction: PointerDirection): { node: HostNode; x: number; y: number } | undefined;
    /** Presses a button (0 main, 2 right) at the pointer, if none is held; the drag's events get
     *  the `modifiers` until `release()`. */
    press(button?: number, modifiers?: Partial<Modifiers>): void;
    /** Releases the button held, if any, which clicks where it was pressed and released. */
    release(): void;
    /** Turns the wheel at the pointer by `dx` and `dy` layout pixels. */
    wheel(dx: number, dy: number): void;
    /** Leaves pointer mode. */
    exit(): void;
}

/** What pointer mode needs of its session. */
export interface PointerHost {
    readonly root: HostNode;
    readonly focused: HostNode | undefined;
    readonly columns: number;
    readonly rows: number;
    readonly isDark: boolean;
    /** Whether key releases arrive (the kitty keyboard protocol). */
    readonly hasKeyReleases: boolean;
    /** Finds the node drawn at a cell. */
    hitTest(x: number, y: number): HostNode;
    /** Handles a mouse press, release or move (button -1: none held) at a point, made by no
     *  pointing device. */
    sendMouse(action: 'down' | 'up' | 'move', button: number, x: number, y: number,
              modifiers: Partial<Modifiers>): void;
    sendWheel(x: number, y: number, dx: number, dy: number): void;
    /** Hovers a node and its ancestors, as no pointing device would, or ends that hover. */
    hover(node: HostNode | undefined): void;
    /** Handles a key as if pointer mode were off. */
    sendKey(input: KeyInput): void;
    /** Paints again; with `rerender`, renders again too, for `renderHelp`. */
    update(rerender?: boolean): void;
    /** Runs a timer's input handling as a discrete event. */
    batch(action: () => void): void;
}

const defaultOptions: PointerModeOptions = {
    enter: ['F8'], leave: ['F8', 'Escape'], help: ['F1'], click: ['Enter', ' '], contextMenu: ['ContextMenu'],
    wheelUp: ['-'], wheelDown: ['=', '+'], wheelLeft: ['['], wheelRight: [']'], printableCharsExit: false,
};
const directions: Record<string, [PointerDirection, number, number]> = {
    ArrowLeft: ['left', -1, 0], ArrowRight: ['right', 1, 0], ArrowUp: ['up', 0, -1], ArrowDown: ['down', 0, 1],
};
const vectors = Object.fromEntries(Object.values(directions).map(([name, dx, dy]) => [name, [dx, dy]]));
const blinkMs = 500;
/** How long the pointer rests before what is under it hovers: on a stop that takes clicks (or on no
 *  stop), and on a stop that only handles hover. */
const hoverMs = 1000, hoverOnlyMs = 300;
const clickEvents = ['Click', 'PointerDown', 'PointerUp', 'ContextMenu'];

/** Handles the session's keyboard-driven pointer, hover timers, indicator and help overlay. */
export class PointerMode implements PointerControl {
    x = 0;
    y = 0;
    isOn = false;
    readonly options: PointerModeOptions;
    /** The button held, and the key that holds it where key releases arrive (none for a sticky drag). */
    private held: { button: number; modifiers: Partial<Modifiers>; key?: string } | undefined;
    private hovered: HostNode | undefined;
    private hoverCandidate: HostNode | undefined;
    private isHelpShown = false;
    private isIndicatorShown = false;
    private blinkTimer: ReturnType<typeof setInterval> | undefined;
    private hoverTimer: ReturnType<typeof setTimeout> | undefined;

    constructor(private readonly host: PointerHost, options: Partial<PointerModeOptions> | undefined) {
        this.options = { ...defaultOptions, ...options };
    }

    /** Enters the mode, with the pointer at the center of the focused node, or of the screen. */
    start(): void {
        if (!this.isOn) {
            this.isOn = this.isIndicatorShown = true;
            [this.x, this.y] = getCenter(this.host.focused ?? this.host.root);
            this.blinkTimer = setInterval(() => {
                this.isIndicatorShown = !this.isIndicatorShown;
                this.host.update();
            }, blinkMs);
            this.hoverLater();
            this.host.update();
        }
    }

    exit(): void {
        if (this.isOn) {
            this.release();
            this.isOn = false;
            clearInterval(this.blinkTimer);
            clearTimeout(this.hoverTimer);
            this.hoverCandidate = undefined;
            if (this.hovered)
                this.host.hover(this.hovered = undefined);
            const rerender = this.isHelpShown;
            this.isHelpShown = false;
            this.host.update(rerender);
        }
    }

    /** Handles a key, before the focused widget, while the mode is on; returns whether it used it.
     *  `name` is the key's name for bindings and `event` its event for `onKey`. */
    handleKey(input: KeyInput, name: string, event: WidgetKeyEvent): boolean {
        if (!this.isOn)
            return false;
        if (input.event === 'release' || this.held?.key === input.key) {
            // The release of the key that holds the button releases it; its repeats do nothing
            const isHolding = this.held?.key === input.key;
            if (isHolding && input.event === 'release')
                this.release();
            return isHolding;
        }
        if (this.isHelpShown) {
            this.isHelpShown = false;
            this.host.update(true);
            return true;
        }
        const o = this.options;
        const has = (keys: string[]) => keys.includes(name) || (name === 'Space' && keys.includes(' '));
        const arrow = directions[input.key];
        if (o.onKey?.(event, this))
            return true;
        if (name === 'Escape' && this.held) {
            this.host.sendKey(input);
            this.release();
        } else if (has(o.leave))
            this.exit();
        else if (has(o.help)) {
            this.isHelpShown = true;
            this.host.update(true);
        } else if (has(o.click) || has(o.contextMenu)) {
            if (this.held && !this.held.key)
                this.release();
            else if (!this.held) {
                this.press(has(o.click) ? 0 : 2);
                if (this.host.hasKeyReleases)
                    this.held!.key = input.key;
                else
                    this.release();
            }
        } else if (has(o.wheelUp) || has(o.wheelDown))
            this.wheel(0, (has(o.wheelUp) ? -3 : 3) * cellHeight);
        else if (has(o.wheelLeft) || has(o.wheelRight))
            this.wheel((has(o.wheelLeft) ? -3 : 3) * cellWidth, 0);
        else if (arrow && input.altKey && !input.metaKey) {
            // Alt+arrows start a sticky drag, which ends with a click key
            this.press(0, { shiftKey: input.shiftKey, ctrlKey: input.ctrlKey });
            this.jump(arrow[0]);
        } else if (arrow && input.shiftKey && !input.ctrlKey && !input.metaKey)
            this.moveBy(arrow[1] * cellWidth, arrow[2] * cellHeight);
        else if (arrow && !input.shiftKey && !input.ctrlKey && !input.metaKey)
            this.jump(arrow[0]);
        else {
            if (o.printableCharsExit && [...input.key].length === 1
                && !input.ctrlKey && !input.altKey && !input.metaKey)
                this.exit();
            return false;
        }
        return true;
    }

    moveTo(x: number, y: number): void {
        this.x = Math.max(0, Math.min(this.host.columns * cellWidth - 1, x));
        this.y = Math.max(0, Math.min(this.host.rows * cellHeight - 1, y));
        this.host.sendMouse('move', this.held?.button ?? -1, this.x, this.y, this.held?.modifiers ?? {});
        this.hoverLater();
        this.host.update();
    }

    moveBy(dx: number, dy: number): void {
        this.moveTo(this.x + dx, this.y + dy);
    }

    findStop(direction: PointerDirection) {
        const [dx, dy] = vectors[direction];
        let best: { node: HostNode; x: number; y: number; distance: number; size: number } | undefined;
        for (const node of this.collectStops()) {
            const [x, y] = getCenter(node);
            const along = (x - this.x) * dx + (y - this.y) * dy;
            const across = Math.abs((x - this.x) * dy - (y - this.y) * dx);
            if (along >= (dx ? cellWidth : cellHeight) && across <= along) {
                const distance = Math.hypot(x - this.x, y - this.y), size = node.width * node.height;
                if (!best || distance < best.distance || (distance === best.distance && size < best.size))
                    best = { node, x, y, distance, size };
            }
        }
        return best && { node: best.node, x: best.x, y: best.y };
    }

    press(button = 0, modifiers: Partial<Modifiers> = {}): void {
        if (!this.held) {
            this.held = { button, modifiers };
            this.host.sendMouse('down', button, this.x, this.y, modifiers);
            this.hoverLater();
        }
    }

    release(): void {
        const held = this.held;
        if (held) {
            this.held = undefined;
            this.host.sendMouse('up', held.button, this.x, this.y, held.modifiers);
            this.hoverLater();
        }
    }

    wheel(dx: number, dy: number): void {
        this.host.sendWheel(this.x, this.y, dx, dy);
        this.hoverLater();
    }

    /** Keeps the pointer on screen and refreshes hover after scrolling, overlays or other layout
     *  changes. */
    afterLayout(): void {
        if (this.isOn) {
            if (this.x >= this.host.columns * cellWidth || this.y >= this.host.rows * cellHeight)
                this.moveTo(this.x, this.y);
            const hit = this.host.hitTest(Math.floor(this.x / cellWidth), Math.floor(this.y / cellHeight));
            if (hit !== this.hovered && hit !== this.hoverCandidate)
                this.hoverLater();
        }
    }

    /** Draws the pointer, in reverse video, and the blinking indicator at the top right. */
    paint(buffer: CellBuffer): void {
        if (this.isOn) {
            const cell = buffer.get(Math.floor(this.x / cellWidth), Math.floor(this.y / cellHeight));
            if (cell)
                cell.attrs ^= Attr.Inverse;
            if (this.isIndicatorShown) {
                const { leave, help } = this.options;
                const text = [leave.at(-1), help[0]].filter(Boolean).map(getKeyLabel).join('/');
                const screen = { x: 0, y: 0, width: buffer.width, height: buffer.height };
                buffer.writeText(buffer.width - text.length, 0, text, { fg: defaultColor, attrs: Attr.Inverse },
                                 screen);
            }
        }
    }

    /** Renders what F1 shows: what pointer mode is, and its keys. */
    renderHelp(): ReactNode {
        if (!this.isHelpShown)
            return null;
        const o = this.options, keys = (...lists: string[][]) => lists.flat().map(getKeyLabel).join(', ');
        const lines = [
            `${keys(o.enter)} took you to pointer mode, which simulates a mouse with the keyboard.`,
            '',
            'Arrows: jump to the nearest thing to click that way',
            'Shift+arrows: move one cell',
            `${keys(o.click)}: click; ${keys(o.contextMenu)}: right-click`,
            `Alt+arrows: drag, until ${keys(o.click)}`,
            `${keys(o.wheelUp, o.wheelDown)}: wheel up, down; ${keys(o.wheelLeft, o.wheelRight)}: left, right`,
            'Tab: move the focus',
            `${keys(o.leave)}: leave pointer mode`,
            '',
            'Press any key to close this help.',
        ];
        const [backgroundColor, color] = this.host.isDark ? ['#303030', '#e0e0e0'] : ['#f0f0f0', '#202020'];
        return (
            <Box layer="modal" style={helpLayerStyle}>
                <Box style={{ ...helpStyle, backgroundColor, color }}>
                    {lines.map((line, i) => <Text key={i}>{line || ' '}</Text>)}
                </Box>
            </Box>
        );
    }

    /** Lists the stops that the pointer can reach: those whose centers are on the screen and not
     *  covered. A span's area is its paragraph's (`getBoundingClientRect`), so a span inside a
     *  paragraph is a stop only if its paragraph's center is on it. */
    private collectStops(): HostNode[] {
        const stops: HostNode[] = [], host = this.host;
        const { columns, rows } = host;
        collect(host.root);
        return stops;

        function collect(node: HostNode) {
            for (const child of node.children) {
                if (child.type === 'raw' || child.hidden || child.style.display === 'none')
                    continue;
                if (child.props.pointerTarget) {
                    const [x, y] = getCenter(child), cx = Math.floor(x / cellWidth), cy = Math.floor(y / cellHeight);
                    if (cx >= 0 && cy >= 0 && cx < columns && cy < rows && child.contains(host.hitTest(cx, cy)))
                        stops.push(child);
                }
                collect(child);
            }
        }
    }

    /** Moves the pointer to the nearest stop that way, or else scrolls one row or column that way. */
    private jump(direction: PointerDirection): void {
        const stop = this.findStop(direction);
        const [dx, dy] = vectors[direction];
        if (stop)
            this.moveTo(stop.x, stop.y);
        else
            this.wheel(dx * cellWidth, dy * cellHeight);
    }

    /** Ends hover if the pointer moved off the node that hovers, and hovers the node under it once it
     *  rests (S6.4): 1 s on a stop that takes clicks, or on no stop, and 0.3 s on a stop that only
     *  hovers. Hover stays while a button is held. */
    private hoverLater(): void {
        clearTimeout(this.hoverTimer);
        this.hoverCandidate = undefined;
        const hit = this.host.hitTest(Math.floor(this.x / cellWidth), Math.floor(this.y / cellHeight));
        if (this.held || hit === this.hovered)
            return;
        if (this.hovered)
            this.host.hover(this.hovered = undefined);
        const stop = getPath(hit).find(node => node.props.pointerTarget);
        const delay = stop && !clickEvents.some(name => hasHandler([stop], name)) ? hoverOnlyMs : hoverMs;
        this.hoverCandidate = hit;
        this.hoverTimer = setTimeout(() => {
            this.hoverCandidate = undefined;
            if (this.host.root.contains(hit))
                this.host.batch(() => this.host.hover(this.hovered = hit));
        }, delay);
    }
}

/** Gets the center of a node, in layout pixels. */
export function getCenter(node: HostNode | undefined): [number, number] {
    if (!node)
        return [0, 0];
    const area = node.getBoundingClientRect();
    return [area.x + area.width / 2, area.y + area.height / 2];
}

const keyLabels: Record<string, string> = { Escape: 'Esc', ' ': 'Space', ContextMenu: 'Menu' };

function getKeyLabel(key: string | undefined): string {
    return keyLabels[key!] ?? key!;
}

const helpLayerStyle: HostStyle = { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' };
const helpStyle: HostStyle = {
    maxWidth: '100%', paddingLeft: cellWidth, paddingRight: cellWidth,
    ...Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap(side =>
        [[`border${side}Width`, 1], [`border${side}Style`, 'solid']])),
};
