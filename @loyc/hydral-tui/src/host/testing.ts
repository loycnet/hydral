import type { ReactNode } from 'react';

import { getTextWidth } from '../cells/width.js';
import { scheduleSoon } from './scheduling.js';
import { renderTui, type TuiApp, type TuiOptions } from './session.js';

// Renders an app into an in-memory terminal, for tests: keys and clicks go in as the escape
// sequences a terminal would send, and the screen comes out as text.

/** A terminal for tests, from `renderForTest`. */
export interface TestTerminal {
    readonly app: TuiApp;
    /** Everything the app wrote to the terminal. */
    readonly output: string;
    /** The screen's rows, after painting what changed. */
    lines(): string[];
    /** The screen as one string, rows joined by newlines, without trailing empty rows. */
    screen(): string;
    /** Sends text as typed keys. */
    type(text: string): Promise<void>;
    /** Sends keys named as in `KeyboardEvent.key`, with modifiers: 'Tab', 'Shift+Tab', 'Ctrl+A', 'F1'. */
    press(...keys: string[]): Promise<void>;
    /** Clicks a cell (button 0 main, 2 right). */
    click(x: number, y: number, button?: number): Promise<void>;
    /** Sends a mouse press, move or release at a cell, without the others. */
    mouse(action: 'down' | 'move' | 'up', x: number, y: number, button?: number): Promise<void>;
    /** Sends pasted text. */
    paste(text: string): Promise<void>;
    /** Lets effects, timers due now and layout callbacks run, then paints. */
    settle(): Promise<void>;
}

/** Renders `element` in an in-memory terminal of `columns` by `rows` cells. Unlike `renderTui`, it
 *  leaves the focus where `autoFocus` puts it, unless `focusFirst` is true, icons show their text,
 *  unless `emoji` is true, and styles change at once, unless `animate` is true. */
export async function renderForTest(element: ReactNode, options: TuiOptions & { columns?: number; rows?: number } = {})
    : Promise<TestTerminal> {
    let output = '';
    const listeners = new Set<(data: string | Uint8Array) => void>();
    const app = await renderTui(element, {
        columns: 60, rows: 20, query: false, colors: 'truecolor', focusFirst: false, emoji: false, animate: false,
        ...options,
        input: { on: (_, listener) => listeners.add(listener), removeListener: (_, listener) => listeners.delete(listener) },
        output: { write: data => output += data },
    });
    const send = async (data: string) => {
        for (const listener of listeners)
            listener(data);
        await settle();
    };
    const settle = async () => {
        for (let i = 0; i < 3; i++)
            await new Promise<void>(resolve => scheduleSoon(resolve));
        app.flush();
    };
    await settle();
    return {
        app,
        get output() {
            return output;
        },
        lines: () => {
            app.flush();
            return app.getLines();
        },
        screen: () => {
            app.flush();
            return app.getLines().join('\n').replace(/\n+$/, '');
        },
        type: text => send(text),
        press: async (...keys) => {
            for (const key of keys) {
                await send(encodeKey(key));
                if (key === 'Escape' || key.startsWith('Alt+'))
                    await new Promise(resolve => setTimeout(resolve, 60));
            }
            await settle();
        },
        click: async (x, y, button = 0) => {
            await send(`\x1b[<${button};${x + 1};${y + 1}M`);
            await send(`\x1b[<${button};${x + 1};${y + 1}m`);
        },
        mouse: (action, x, y, button = 0) => send(action === 'move' ? `\x1b[<${button < 0 ? 35 : 32 + button};${x + 1};${y + 1}M`
            : `\x1b[<${button};${x + 1};${y + 1}${action === 'down' ? 'M' : 'm'}`),
        paste: text => send(`\x1b[200~${text}\x1b[201~`),
        settle,
    };
}

const namedKeys: Record<string, string> = {
    Enter: '\r', Tab: '\t', Backspace: '\x7f', Escape: '\x1b', Space: ' ', ArrowUp: '\x1b[A', ArrowDown: '\x1b[B',
    ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Home: '\x1b[H', End: '\x1b[F', Insert: '\x1b[2~', Delete: '\x1b[3~',
    PageUp: '\x1b[5~', PageDown: '\x1b[6~', F1: '\x1bOP', F2: '\x1bOQ', F3: '\x1bOR', F4: '\x1bOS', F5: '\x1b[15~',
    F6: '\x1b[17~', F7: '\x1b[18~', F8: '\x1b[19~', F9: '\x1b[20~', F10: '\x1b[21~', F11: '\x1b[23~', F12: '\x1b[24~',
    ContextMenu: '\x1b[29~',
};
const csiFinals: Record<string, string> = { ArrowUp: 'A', ArrowDown: 'B', ArrowRight: 'C', ArrowLeft: 'D', Home: 'H', End: 'F' };

/** Makes the text of a row `width` cells wide that starts with `start` and ends with `end`, for
 *  tests whose rows end with text of any width, such as an icon's. */
export function alignEnd(start: string, end: string, width: number): string {
    return start.padEnd(width - getTextWidth(end)) + end;
}

/** Encodes a key as xterm sends it: 'Ctrl+A' is \x01, 'Shift+Tab' is CSI Z, 'Shift+F10' is CSI 21;2~. */
export function encodeKey(name: string): string {
    const parts = name.split('+');
    const key = parts.pop()!;
    const shift = parts.includes('Shift'), ctrl = parts.includes('Ctrl'), alt = parts.includes('Alt');
    if (key === 'Tab' && shift)
        return '\x1b[Z';
    if (ctrl && /^[a-z]$/i.test(key))
        return (alt ? '\x1b' : '') + String.fromCharCode(key.toUpperCase().charCodeAt(0) - 64);
    const modifiers = 1 + (shift ? 1 : 0) + (alt ? 2 : 0) + (ctrl ? 4 : 0);
    const plain = namedKeys[key];
    if (plain && modifiers > 1) {
        if (csiFinals[key])
            return `\x1b[1;${modifiers}${csiFinals[key]}`;
        const tilde = /^\x1b\[(\d+)~$/.exec(plain);
        if (tilde)
            return `\x1b[${tilde[1]};${modifiers}~`;
        const ss3 = /^\x1bO([PQRS])$/.exec(plain);
        if (ss3)
            return `\x1b[1;${modifiers}${ss3[1]}`;
    }
    const text = plain ?? (shift ? key.toUpperCase() : key.toLowerCase());
    return alt ? '\x1b' + text : text;
}
