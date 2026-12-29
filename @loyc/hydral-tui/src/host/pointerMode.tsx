import { clamp, type Direction } from '@loyc/hydral';
import type { ElementKeyEvent, ModifierKeys } from '@loyc/hydral/react';
import { getRevealDelta } from '@loyc/hydral/impl';
import type { ReactNode } from 'react';

import { DefaultColor } from '../ansi/colors.js';
import type { KeyInput } from '../ansi/input.js';
import { Attr, type CellBuffer } from '../cells/buffer.js';
import { Box, Text } from './components.js';
import { getPath, hasHandler } from './dispatch.js';
import { CellHeight, CellWidth, type HostNode, type HostStyle } from './nodes.js';

// Pointer mode (docs/design/tui-head.md, S6.4): a key (F8) lets the keyboard drive a simulated
// mouse pointer, which reaches what Tab cannot. Arrows jump between stops (focusable host nodes and
// those with the prop `pointerTarget`, which widgets set with `pickEvents`); other keys click, drag
// and turn the wheel at the pointer, through the session's mouse handling, with `pointerType` ''
// and `pointerId` -1.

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
    /** As `click`, with the right button, which asks for a context menu. Shift+Enter arrives only
     *  where the terminal tells it apart from Enter (the kitty keyboard protocol). */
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
    onKey?(e: ElementKeyEvent, pointer: PointerControl): boolean;
}

/** Drives the pointer of pointer mode, as its own keys do (see `PointerModeOptions.onKey`).
 *  Positions are in layout pixels. */
export interface PointerControl {
    readonly x: number;
    readonly y: number;
    /** Moves the pointer, dragging if a button is held. */
    moveTo(x: number, y: number): void;
    moveBy(dx: number, dy: number): void;
    /** Finds the nearest stop that lies wholly beyond the pointer in `direction` and has a part in
     *  a cone from -45° to 45° around it, which starts as wide as the stop that the pointer is on
     *  (else at the pointer): the distance to a stop's nearest point is measured along `direction`
     *  from the pointer, and across it from that stop's sides. Stops in line with that stop (or the
     *  pointer) come first; of two as near, the one nearer the pointer's column (or row) wins, then
     *  the smaller.
     *  `x` and `y` say where the pointer lands on it: its middle along `direction`, and across it,
     *  in the pointer's column (or row) if that crosses the stop, else in the stop's center. A
     *  stop out of view beyond the end of a Scroller that way counts, and then `scroller` is that
     *  Scroller's viewport. */
    findStop(direction: Direction): { node: HostNode; x: number; y: number; scroller?: HostNode } | undefined;
    /** Presses a button (0 main, 2 right) at the pointer, if none is held; the drag's events get
     *  the `modifiers` until `release()`. */
    press(button?: number, modifiers?: Partial<ModifierKeys>): void;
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
    /** Where the focused text field shows its caret, in cells, if it does. */
    readonly caret: { readonly x: number; readonly y: number } | undefined;
    readonly columns: number;
    readonly rows: number;
    readonly isDark: boolean;
    /** Whether the kitty keyboard protocol is on, so that key releases arrive and keys such as
     *  Shift+Enter differ from Enter. */
    readonly hasKittyKeys: boolean;
    /** Finds the node drawn at a cell. */
    hitTest(x: number, y: number): HostNode;
    /** Handles a mouse press, release or move (button -1: none held) at a point, made by no
     *  pointing device. */
    sendMouse(action: 'down' | 'up' | 'move', button: number, x: number, y: number,
              modifiers: Partial<ModifierKeys>): void;
    /** Turns the wheel at a point, or over `target` there; returns whether something used it
     *  (prevented its default). */
    sendWheel(x: number, y: number, dx: number, dy: number, target?: HostNode): boolean;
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
    enter: ['F8'], leave: ['F8', 'Escape'], help: ['F1'], click: ['Enter', ' '],
    contextMenu: ['Shift+F10', 'ContextMenu', 'Shift+Enter'],
    wheelUp: ['-'], wheelDown: ['=', '+'], wheelLeft: ['['], wheelRight: [']'], printableCharsExit: false,
};
const directions: Record<string, [Direction, number, number]> = {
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
    private held: { button: number; modifiers: Partial<ModifierKeys>; key?: string } | undefined;
    private hovered: HostNode | undefined;
    private hoverCandidate: HostNode | undefined;
    private isHelpShown = false;
    /** The stop out of view that an arrow scrolled to, until it is laid out and the pointer lands. */
    private scrollingTo: { node: HostNode; direction: Direction } | undefined;
    private isIndicatorShown = false;
    private blinkTimer: ReturnType<typeof setInterval> | undefined;
    private hoverTimer: ReturnType<typeof setTimeout> | undefined;

    constructor(private readonly host: PointerHost, options: Partial<PointerModeOptions> | undefined) {
        this.options = { ...defaultOptions, ...options };
    }

    /** Enters the mode, with the pointer on the focused text field's caret, else at the center of
     *  the focused node, or of the screen. */
    start(): void {
        if (!this.isOn) {
            this.isOn = this.isIndicatorShown = true;
            const caret = this.host.caret;
            [this.x, this.y] = caret ? [(caret.x + 0.5) * CellWidth, (caret.y + 0.5) * CellHeight]
                : getCenter(this.host.focused ?? this.host.root);
            this.clampToScreen();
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
            this.scrollingTo = undefined;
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
    handleKey(input: KeyInput, name: string, event: ElementKeyEvent): boolean {
        if (!this.isOn)
            return false;
        if (input.event === 'release' || this.held?.key === input.key) {
            // The release of the key that holds the button releases it; its repeats do nothing
            const isHolding = this.held?.key === input.key;
            if (isHolding && input.event === 'release')
                this.release();
            return isHolding;
        }
        this.scrollingTo = undefined;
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
                if (this.host.hasKittyKeys)
                    this.held!.key = input.key;
                else
                    this.release();
            }
        } else if (has(o.wheelUp) || has(o.wheelDown))
            this.wheel(0, (has(o.wheelUp) ? -3 : 3) * CellHeight);
        else if (has(o.wheelLeft) || has(o.wheelRight))
            this.wheel((has(o.wheelLeft) ? -3 : 3) * CellWidth, 0);
        else if (arrow && input.altKey && !input.metaKey) {
            // Alt+arrows start a sticky drag, which ends with a click key
            this.press(0, { shiftKey: input.shiftKey, ctrlKey: input.ctrlKey });
            this.jump(arrow[0]);
        } else if (arrow && input.shiftKey && !input.ctrlKey && !input.metaKey)
            this.moveBy(arrow[1] * CellWidth, arrow[2] * CellHeight);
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
        [this.x, this.y] = [x, y];
        this.clampToScreen();
        this.host.sendMouse('move', this.held?.button ?? -1, this.x, this.y, this.held?.modifiers ?? {});
        this.hoverLater();
        this.host.update();
    }

    moveBy(dx: number, dy: number): void {
        this.moveTo(this.x + dx, this.y + dy);
    }

    findStop(direction: Direction) {
        // Coordinates along the direction (`a`, which grows that way) and across it (`c`) of the
        // pointer, of the stop that it is on (else of the pointer) and of each stop
        const [dx, dy] = vectors[direction], sign = dx + dy, isVertical = dx === 0;
        const getSpans = (area: Area) => isVertical
            ? [getSpan(area.y, area.height, sign), getSpan(area.x, area.width, 1)]
            : [getSpan(area.x, area.width, sign), getSpan(area.y, area.height, 1)];
        const [pa, pc] = isVertical ? [this.y * sign, this.x] : [this.x * sign, this.y];
        const stops = this.collectStops(), path = getPath(this.host.hitTest(...this.cell));
        const source = path.find(node => stops.includes(node));
        const [s0, s1] = source ? getSpans(source.getBoundingClientRect())[1] : [pc, pc];
        let best: { node: HostNode; x: number; y: number; scroller?: HostNode; rank: number[] } | undefined;
        for (const node of stops) {
            const area = node.getBoundingClientRect(), [[a0, a1], [c0, c1]] = getSpans(area);
            const near = a0 - pa, across = Math.max(c0 - s1, 0, s0 - c1);
            const rank = [Math.sign(across), Math.hypot(near, across), Math.max(c0 - pc, 0, pc - c1),
                          area.width * area.height];
            if (near > 0 && across <= a1 - pa && (!best || isLess(rank, best.rank))) {
                const points = this.getLandings(node, direction);
                const landing = points.find(([lx, ly]) => this.isReachable(node, lx, ly));
                const scroller = landing ? undefined : this.findScrollerBefore(node, ...points[0], dx, dy);
                const [x, y] = landing ?? points[0];
                if (landing || scroller)
                    best = { node, x, y, scroller, rank };
            }
        }
        return best && { node: best.node, x: best.x, y: best.y, scroller: best.scroller };
    }

    press(button = 0, modifiers: Partial<ModifierKeys> = {}): void {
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
     *  changes, and lands on the stop that an arrow scrolled into view. */
    afterLayout(): void {
        if (this.isOn) {
            const target = this.scrollingTo;
            this.scrollingTo = undefined;
            if (this.x >= this.host.columns * CellWidth || this.y >= this.host.rows * CellHeight)
                this.moveTo(this.x, this.y);
            const landing = target && this.getLandings(target.node, target.direction)
                .find(([x, y]) => this.isReachable(target.node, x, y));
            if (landing)
                this.moveTo(...landing);
            else {
                const hit = this.host.hitTest(...this.cell);
                if (hit !== this.hovered && hit !== this.hoverCandidate)
                    this.hoverLater();
            }
        }
    }

    /** Draws the pointer, in reverse video, and the blinking indicator at the top right. */
    paint(buffer: CellBuffer): void {
        if (this.isOn) {
            if (this.isIndicatorShown) {
                const { leave, help } = this.options;
                const text = [leave.at(-1), help[0]].filter(Boolean).map(getKeyLabel).join('/');
                const screen = { x: 0, y: 0, width: buffer.width, height: buffer.height };
                buffer.writeText(buffer.width - text.length, 0, text, { fg: DefaultColor, attrs: Attr.Inverse },
                                 screen);
            }
            const cell = buffer.get(...this.getPaintCell(buffer));
            if (cell)
                cell.attrs ^= Attr.Inverse;
        }
    }

    /** Renders what F1 shows: what pointer mode is, and its keys. */
    renderHelp(): ReactNode {
        if (!this.isHelpShown)
            return null;
        // Without the kitty keyboard protocol, Shift+Enter is Enter
        const o = this.options, keys = (...lists: string[][]) => lists.flat()
            .filter(key => key !== 'Shift+Enter' || this.host.hasKittyKeys).map(getKeyLabel).join(', ');
        const lines = [
            `${keys(o.enter)} took you to pointer mode, which simulates a mouse with the keyboard.`,
            '',
            'Arrows: jump to the nearest thing to click that way',
            'Shift+arrows: move one cell',
            `${keys(o.click)}: click`,
            `${keys(o.contextMenu)}: right-click`,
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

    /** The cell that the pointer is on. */
    get cell(): [number, number] {
        return [Math.floor(this.x / CellWidth), Math.floor(this.y / CellHeight)];
    }

    /** Gets the cell that displays the pointer: a wide character's left half when it is on the
     *  right half, which the terminal does not draw separately. */
    getPaintCell(buffer: CellBuffer): [number, number] {
        const [x, y] = this.cell;
        return [buffer.get(x, y)?.ch === '' ? x - 1 : x, y];
    }

    /** Lists the stops: focusable nodes (`tabIndex` -1 too, for the items of a radio group, tab
     *  strip or menu) and those with `pointerTarget`, except those with `pointerTarget={false}` and
     *  focusable nodes inside them. Of a stop and a stop inside it with about the same area (an
     *  editor's frame and its text box), only the outer one counts. */
    private collectStops(): HostNode[] {
        const stops: HostNode[] = [];
        collect(this.host.root, undefined, true);
        return stops;

        function collect(node: HostNode, outer: HostNode | undefined, canFocus: boolean) {
            for (const child of node.children) {
                if (child.type === 'raw' || child.hidden || child.isTextOverflowHidden
                    || child.style.display === 'none')
                    continue;
                const target = child.props.pointerTarget, isFocusable = canFocus && target !== false
                    && child.props.tabIndex !== undefined && !child.props['aria-disabled'];
                const isStop = (target || isFocusable) && !(outer && isAboutTheSameArea(outer, child))
                    && (child.type !== 'shape' || child.getBoundingClientRect().width > 0);
                if (isStop)
                    stops.push(child);
                collect(child, isStop ? child : outer, canFocus && target !== false);
            }
        }
    }

    /** Whether the pointer at a point would be on a node: on the screen, and not covered, also not
     *  by a layer inside the node (a modal inside a Scroller). A span's area is its paragraph's
     *  (`getBoundingClientRect`), so a span inside a paragraph is reachable only where its
     *  paragraph's center is. */
    private isReachable(node: HostNode, x: number, y: number): boolean {
        const cx = Math.floor(x / CellWidth), cy = Math.floor(y / CellHeight);
        if (cx < 0 || cy < 0 || cx >= this.host.columns || cy >= this.host.rows)
            return false;
        let hit: HostNode | undefined = this.host.hitTest(cx, cy);
        while (hit && hit !== node && !hit.props.layer)
            hit = hit.parent;
        return hit === node;
    }

    /** Finds the innermost Scroller around a node that ends, in direction (dx, dy), before a point on
     *  the node, which is out of view only because of that, and returns its viewport (the node with
     *  `scrollTop` or `scrollLeft`), if the viewport's last row or column that way is reachable
     *  there (not covered by a modal, say). */
    private findScrollerBefore(node: HostNode, x: number, y: number, dx: number, dy: number): HostNode | undefined {
        const cx = Math.floor(x / CellWidth), cy = Math.floor(y / CellHeight);
        for (let parent = node.parent; parent; parent = parent.parent) {
            if (isScroller(parent)) {
                const box = parent.getContentBox();
                const [along, start, size, across, crossStart, crossSize] = dx
                    ? [cx * dx, box.x, box.width, cy, box.y, box.height]
                    : [cy * dy, box.y, box.height, cx, box.x, box.width];
                const end = Math.max(start * Math.sign(dx + dy), (start + size - 1) * Math.sign(dx + dy));
                if (along > end && across >= crossStart && across < crossStart + crossSize) {
                    const edge = end * Math.sign(dx + dy) + 0.5, cross = across + 0.5;
                    return this.isReachable(parent, ...(dx ? [edge * CellWidth, cross * CellHeight] as const
                        : [cross * CellWidth, edge * CellHeight] as const)) ? parent : undefined;
                }
            }
        }
        return undefined;
    }

    private clampToScreen(): void {
        this.x = clamp(this.x, 0, this.host.columns * CellWidth - 1);
        this.y = clamp(this.y, 0, this.host.rows * CellHeight - 1);
    }

    /** Moves the pointer to the nearest stop that way, after scrolling it into view if it is out of
     *  view (`afterLayout` moves the pointer then), or else scrolls the Scroller under the pointer
     *  one row or column that way. */
    private jump(direction: Direction): void {
        const stop = this.findStop(direction), [dx, dy] = vectors[direction];
        if (stop?.scroller) {
            // As far as shows the stop clear of the Scroller's scroll padding, as focus does
            const view = stop.scroller.getBoundingClientRect(), area = stop.node.getBoundingClientRect();
            const room = stop.scroller.props.scrollPadding ?? { top: 0, right: 0, bottom: 0, left: 0 };
            const delta = dx ? getRevealDelta(area.left, area.right, view.left + room.left, view.right - room.right)
                : getRevealDelta(area.top, area.bottom, view.top + room.top, view.bottom - room.bottom);
            if (this.host.sendWheel(this.x, this.y, dx && delta, dy && delta, stop.scroller))
                this.scrollingTo = { node: stop.node, direction };
        } else if (stop)
            this.moveTo(stop.x, stop.y);
        else {
            const scroller = getPath(this.host.hitTest(...this.cell)).find(isScroller);
            if (scroller)
                this.host.sendWheel(this.x, this.y, dx * CellWidth, dy * CellHeight, scroller);
            this.hoverLater();
        }
    }

    /** Lists where the pointer may land on a stop that it jumps to in `direction`, best first: its
     *  middle along `direction`, across it in the pointer's column (or row) if that crosses the
     *  stop, and its center; then its start (its first row or column), which is what shows of a
     *  stop too big for its Scroller. */
    private getLandings(node: HostNode, direction: Direction): [number, number][] {
        const area = node.getBoundingClientRect(), [x, y] = getCenter(node);
        if (vectors[direction][0] === 0) {
            const across = this.x >= area.x && this.x < area.x + area.width ? [this.x, x] : [x];
            return [...across.map(ax => [ax, y] as [number, number]), [across[0], area.y + CellHeight / 2]];
        }
        const across = this.y >= area.y && this.y < area.y + area.height ? [this.y, y] : [y];
        return [...across.map(ay => [x, ay] as [number, number]), [area.x + CellWidth / 2, across[0]]];
    }

    /** Ends hover if the pointer moved off the node that hovers, and hovers the node under it once it
     *  rests (S6.4): 1 s on a stop that takes clicks, or on no stop, and 0.3 s on a stop that only
     *  hovers. Hover stays while a button is held. */
    private hoverLater(): void {
        clearTimeout(this.hoverTimer);
        this.hoverCandidate = undefined;
        const hit = this.host.hitTest(...this.cell);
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

/** Gets the center of a node, or the point of a shape in a drawing that is nearest to its center, in
 *  layout pixels. */
export function getCenter(node: HostNode | undefined): [number, number] {
    if (!node)
        return [0, 0];
    const point = node.type === 'shape' ? node.getDrawing()?.getCenter(node) : undefined;
    if (point)
        return [point.x, point.y];
    const area = node.getBoundingClientRect();
    return [area.x + area.width / 2, area.y + area.height / 2];
}

function isScroller(node: HostNode): boolean {
    return node.props.scrollTop !== undefined || node.props.scrollLeft !== undefined;
}

/** Compares lists of numbers in lexicographic order. */
function isLess(a: number[], b: number[]): boolean {
    const i = a.findIndex((n, i) => n !== b[i]);
    return i >= 0 && a[i] < b[i];
}

/** Gets where a span from `start` of `size` lies on an axis that grows with `sign` (1 or -1). */
function getSpan(start: number, size: number, sign: number): [number, number] {
    return sign > 0 ? [start, start + size] : [-start - size, -start];
}

/** Whether a stop inside another has about the same area: within a cell of it on every side. */
function isAboutTheSameArea(outer: HostNode, inner: HostNode): boolean {
    const a = outer.getBoundingClientRect(), b = inner.getBoundingClientRect();
    return Math.abs(b.x - a.x) <= CellWidth && Math.abs(a.right - b.right) <= CellWidth
        && Math.abs(b.y - a.y) <= CellHeight && Math.abs(a.bottom - b.bottom) <= CellHeight;
}

/** An area in layout pixels, as `getBoundingClientRect` gives it. */
type Area = ReturnType<HostNode['getBoundingClientRect']>;

const keyLabels: Record<string, string> = { Escape: 'Esc', ' ': 'Space', ContextMenu: 'Menu' };

function getKeyLabel(key: string | undefined): string {
    return keyLabels[key!] ?? key!;
}

const helpLayerStyle: HostStyle = { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' };
const helpStyle: HostStyle = {
    maxWidth: '100%', paddingLeft: CellWidth, paddingRight: CellWidth,
    ...Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap(side =>
        [[`border${side}Width`, 1], [`border${side}Style`, 'solid']])),
};
