import {
    useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode,
} from 'react';

import { formatColorCode } from '@loyc/hydral';
import type { ModifierKeys } from '@loyc/hydral/react';

import { DefaultColor } from '../ansi/colors.js';
import type { KeyInput, MouseInput } from '../ansi/input.js';
import { Attr, type Cell, type CellBuffer } from '../cells/buffer.js';
import { renderTui, type TuiApp, type TuiFrame, type TuiOptions } from '../host/session.js';

/** Props of `TuiBrowserHost`: its own, and the `TuiOptions` that make sense in a web page. Changing
 *  one restarts the terminal, except `children`, and `keys` and `pointerMode`, which it reads only when
 *  it starts. */
export interface TuiBrowserHostProps extends Pick<TuiOptions, 'inline' | 'emoji' | 'keys' | 'pointerMode' | 'focusFirst'> {
    /** What to show in the terminal: widgets of `tuiHead`. They render in a React root of their own,
     *  so they do not see the contexts of the page. */
    children?: ReactNode;
    /** The terminal's width in characters (by default, as many as fit in the element's width). */
    columns?: number;
    /** The terminal's height in lines (default 24), or with `inline`, the most lines it can have. */
    rows?: number;
    /** The terminal's background as a CSS hex or rgb() color (default '#1e1e1e'), which also chooses
     *  between the dark and light styles. */
    background?: string;
    /** The terminal's default text color. */
    color?: string;
    className?: string;
    /** The style of the terminal's element, such as its font. It has no padding or border, so that
     *  its width is the width of its columns. */
    style?: CSSProperties;
}

/** Shows the terminal head's widgets in a web page, without a terminal emulator: draws the cells
 *  of each frame as text, and passes the page's keys, pointer events and pasted text to them. The
 *  terminal takes the keys that browsers do not need, Tab included, so Ctrl+M leaves it. It has no
 *  text field of its own, so on-screen keyboards and input methods (IMEs) do not work. */
export function TuiBrowserHost(p: TuiBrowserHostProps): ReactNode {
    const { children, inline, rows = 24, background = '#1e1e1e', color = '#d4d4d4' } = p;
    const element = useRef<HTMLPreElement>(null);
    const app = useRef<TuiApp>(undefined);
    const latest = useRef(children);
    latest.current = children;
    const [frame, setFrame] = useState<TuiFrame>();
    const latestFrame = useRef<TuiFrame>(undefined);
    const [isFocused, setIsFocused] = useState(false);
    const lastCell = useRef('');

    useEffect(() => {
        const pre = element.current!;
        let isUnmounted = false;
        const getColumns = () => p.columns ?? (Math.floor(pre.clientWidth / measureCellWidth(pre)) || 80);
        void renderTui(latest.current, {
            inline, rows, background, columns: getColumns(), exitOnCtrlC: false,
            emoji: p.emoji, keys: p.keys, pointerMode: p.pointerMode, focusFirst: p.focusFirst,
            onFrame: frame => {
                if (!isUnmounted) {
                    latestFrame.current = frame;
                    setFrame(frame);
                }
            },
            onClipboard: text => {
                // Missing in pages without HTTPS; the browser can also refuse
                (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('No clipboard')))
                    .catch(error => console.warn('@loyc/hydral-tui: could not copy:', error));
            },
        }).then(started => {
            if (isUnmounted)
                return started.exit();
            app.current = started;
            started.render(latest.current);
        });
        const observer = typeof ResizeObserver === 'undefined' ? undefined
            : new ResizeObserver(() => app.current?.resize(getColumns(), rows));
        observer?.observe(pre);
        // React's onWheel cannot prevent scrolling, as it listens passively
        pre.addEventListener('wheel', onWheel, { passive: false });
        return () => {
            isUnmounted = true;
            observer?.disconnect();
            pre.removeEventListener('wheel', onWheel);
            app.current?.exit();
            app.current = undefined;
        };

        /** Scrolls the terminal while it has the focus; otherwise the wheel scrolls the page. */
        function onWheel(event: WheelEvent) {
            if (document.activeElement === pre) {
                event.preventDefault();
                sendMouse(event, 'wheel', -1, pre);
            }
        }
    }, [p.columns, rows, inline, background, p.emoji, p.focusFirst]);
    useEffect(() => app.current?.render(children), [children]);

    return (
        <pre ref={element} className={p.className} tabIndex={0} role="application"
             aria-label="Terminal. Press Control+M to leave it."
             style={{ margin: 0, cursor: 'default', userSelect: 'none', outlineOffset: 2,
                      fontFamily: '"Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", monospace', fontSize: 14,
                      background, color, ...p.style,
                      padding: 0, border: 'none', position: 'relative', overflow: 'hidden', lineHeight: '1.2em' }}
             onKeyDown={sendKey} onKeyUp={sendKey}
             onPaste={event => {
                 event.preventDefault();
                 app.current?.dispatchInput({ type: 'paste', text: event.clipboardData.getData('text') });
             }}
             onFocus={() => changeFocus(true)} onBlur={() => changeFocus(false)}
             onPointerDown={event => {
                 event.currentTarget.setPointerCapture?.(event.pointerId);
                 sendMouse(event, 'down', event.button);
             }}
             onPointerUp={event => sendMouse(event, 'up', event.button)}
             onPointerCancel={event => sendMouse(event, 'up', 0)}
             onPointerMove={sendMove}
             onPointerLeave={() => {
                 lastCell.current = '';
                 app.current?.dispatchInput(outsideMove);
             }}
             onContextMenu={event => event.preventDefault()}>
            {frame && getRows(frame.buffer).map((row, y) => (
                <div key={y} data-row="" style={{ height: '1.2em', whiteSpace: 'pre' }}>
                    {getRuns(row).map(run => (
                        // Fixed widths keep the columns aligned where a fallback font draws a character
                        run.cell.link
                            ? <a key={run.x} href={run.cell.link} target="_blank" rel="noreferrer" tabIndex={-1}
                                 style={getRunStyle(run, background, color)}>{run.text}</a>
                            : <span key={run.x} style={getRunStyle(run, background, color)}>{run.text}</span>
                    ))}
                </div>
            ))}
            {isFocused && frame?.caret &&
                <span aria-hidden style={{ position: 'absolute', left: `${frame.caret.x}ch`, top: `${frame.caret.y * 1.2}em`,
                                           height: '1.2em', borderLeft: `2px solid ${color}` }}/>}
        </pre>
    );

    function changeFocus(focused: boolean) {
        setIsFocused(focused);
        app.current?.dispatchInput({ type: 'focus', focused });
    }

    function sendKey(event: KeyboardEvent<HTMLElement>) {
        if (event.nativeEvent.isComposing || isBrowserKey(event))
            return;
        event.preventDefault();
        if (event.ctrlKey && event.key.toLowerCase() === 'm')
            return event.currentTarget.blur();
        const type: KeyInput['event'] = event.type === 'keyup' ? 'release' : event.repeat ? 'repeat' : 'press';
        app.current?.dispatchInput({ type: 'key', key: event.key, code: event.code, event: type, ...getModifiers(event) });
    }

    function sendMove(event: PointerEvent<HTMLElement>) {
        // As in a terminal, moves within a cell are not reported
        const { x, y } = getCellAt(event, event.currentTarget);
        if (lastCell.current !== `${x},${y}`) {
            lastCell.current = `${x},${y}`;
            sendMouse(event, 'move', event.buttons & 1 ? 0 : event.buttons & 2 ? 2 : event.buttons & 4 ? 1 : -1);
        }
    }

    function sendMouse(event: PointerEvent<HTMLElement> | WheelEvent, action: MouseInput['action'], button: number,
                       pre = event.currentTarget as HTMLElement) {
        const [deltaX, deltaY] = 'deltaY' in event ? [Math.sign(event.deltaX), Math.sign(event.deltaY)] : [0, 0];
        app.current?.dispatchInput({ type: 'mouse', action, button, deltaX, deltaY, ...getCellAt(event, pre),
                                     ...getModifiers(event) });
    }

    function getCellAt(event: { clientX: number; clientY: number }, pre: HTMLElement): { x: number; y: number } {
        const box = pre.getBoundingClientRect();
        return { x: Math.floor((event.clientX - box.left) / measureCellWidth(pre)),
                 y: Math.floor((event.clientY - box.top) / box.height * (latestFrame.current?.buffer.height ?? 1)) };
    }
}

/** A run of cells in a row that look the same. */
interface Run {
    /** Its first column, and its width in columns. */
    x: number;
    width: number;
    text: string;
    /** The first cell, which has the run's style. */
    cell: Cell;
}

/** Tells the widgets that the mouse is over none of them. */
const outsideMove: MouseInput = {
    type: 'mouse', action: 'move', button: -1, x: -1, y: -1, deltaX: 0, deltaY: 0,
    shiftKey: false, altKey: false, ctrlKey: false, metaKey: false,
};

/** Whether to leave a key to the browser: reload, developer tools, zoom, tabs, history, pasting
 *  (which arrives as a paste event) and everything with the Windows or Command key. */
function isBrowserKey(event: KeyboardEvent): boolean {
    return event.metaKey || /^F(5|11|12)$/.test(event.key)
        || (event.altKey && !event.ctrlKey && /^Arrow(Left|Right)$/.test(event.key))
        || (event.ctrlKey && !event.altKey && (/^([rtnwlpv+=0-]|Tab)$/i.test(event.key)
                                              || (event.shiftKey && /^[ij]$/i.test(event.key))));
}

function getModifiers({ shiftKey, altKey, ctrlKey, metaKey }: ModifierKeys): ModifierKeys {
    return { shiftKey, altKey, ctrlKey, metaKey };
}

/** Gets the width of a character in the element's font, in pixels (10 without layout, in jsdom). */
function measureCellWidth(pre: HTMLElement): number {
    const probe = document.createElement('span');
    probe.textContent = 'X'.repeat(100);
    probe.style.cssText = 'position: absolute; visibility: hidden';
    pre.append(probe);
    const width = probe.getBoundingClientRect().width / 100;
    probe.remove();
    return width || 10;
}

function getRows({ cells, width, height }: CellBuffer): Cell[][] {
    return Array.from({ length: height }, (_, y) => cells.slice(y * width, (y + 1) * width));
}

function getRuns(row: Cell[]): Run[] {
    const runs: Run[] = [];
    row.forEach((cell, x) => {
        const last = runs[runs.length - 1];
        // The second cell of a wide character has no text
        if (last && (cell.ch === '' || looksSame(last.cell, cell))) {
            last.text += cell.ch;
            last.width++;
        }
        else
            runs.push({ x, width: 1, text: cell.ch, cell });
    });
    return runs;
}

function looksSame(a: Cell, b: Cell): boolean {
    return a.fg === b.fg && a.bg === b.bg && a.attrs === b.attrs && a.underline === b.underline && a.link === b.link;
}

function getRunStyle({ cell, width }: Run, background: string, color: string): CSSProperties {
    const has = (attr: Attr) => (cell.attrs & attr) !== 0;
    const lines = [has(Attr.Underline) && 'underline', has(Attr.Strike) && 'line-through',
                   has(Attr.Overline) && 'overline'].filter(Boolean).join(' ');
    let fg = toCss(cell.fg), bg = toCss(cell.bg);
    if (has(Attr.Inverse))
        [fg, bg] = [bg ?? background, fg ?? color];
    return {
        display: 'inline-block', width: `${width}ch`, height: '1.2em', verticalAlign: 'top', overflow: 'hidden',
        color: fg ?? color, background: bg,
        fontWeight: has(Attr.Bold) ? 'bold' : undefined,
        fontStyle: has(Attr.Italic) ? 'italic' : undefined,
        opacity: has(Attr.Faint) ? 0.6 : undefined,
        textDecorationLine: lines || 'none',
        textDecorationColor: toCss(cell.underline),
    };
}

/** Converts a cell's color to CSS, or `DefaultColor` to undefined. */
function toCss(color: number): string | undefined {
    return color === DefaultColor ? undefined : formatColorCode(color);
}
