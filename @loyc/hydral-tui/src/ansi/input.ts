import { packColor } from '@loyc/hydral';
import type { ModifierKeys } from '@loyc/hydral/react';

// Parses what a terminal sends: keys (in the legacy encodings and the kitty keyboard protocol's),
// mouse reports (SGR encoding), pasted text, and replies to the queries in sequences.ts. Key names
// follow the DOM's `KeyboardEvent.key` and `code`. Input may arrive in pieces, as it does over SSH,
// so the parser keeps an unfinished sequence until more arrives; a lone Escape is ambiguous (it
// also starts every sequence), so the owner calls `flush()` when no more input came for a while.

export interface KeyInput extends ModifierKeys {
    type: 'key';
    /** As in `KeyboardEvent.key`: 'a', 'A', 'Enter', 'ArrowLeft', 'F1'... */
    key: string;
    /** As in `KeyboardEvent.code` where the terminal says: 'KeyA', 'Enter'...; '' when unknown. */
    code: string;
    /** 'repeat' and 'release' come only with the kitty keyboard protocol. */
    event: 'press' | 'repeat' | 'release';
}

export interface MouseInput extends ModifierKeys {
    type: 'mouse';
    action: 'down' | 'up' | 'move' | 'wheel';
    /** 0 main, 1 middle, 2 right (as in the DOM); for a move, the button held, or -1. */
    button: number;
    /** The cell, counted from 0. */
    x: number;
    y: number;
    /** For a wheel: -1 up or left, 1 down or right. */
    deltaX: number;
    deltaY: number;
}

export type TerminalInput =
    | KeyInput
    | MouseInput
    | { type: 'paste'; text: string }
    | { type: 'focus'; focused: boolean }
    | { type: 'background'; color: number }
    | { type: 'kitty-flags'; flags: number }
    | { type: 'device-attributes' }
    | { type: 'image-support'; isSupported: boolean }
    | { type: 'cell-size'; width: number; height: number }
    | { type: 'secondary-device-attributes'; parameters: number[] }
    | { type: 'clipboard'; text: string }
    | { type: 'cursor-position'; row: number; column: number }
    | { type: 'sgr-state'; parameters: string };

const noModifierKeys: ModifierKeys = { shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };
const pasteStart = '\x1b[200~', pasteEnd = '\x1b[201~';

export class InputParser {
    private buffer = '';
    private paste: string | undefined;
    /** How many cursor position reports are expected (see `expectCursorPosition`). */
    private cursorReports = 0;

    /** `onParsed`, if given, gets the bytes of each key, sequence or paste after `emit` got what they
     *  mean, or without a call of `emit` if the parser ignores them. */
    constructor(private readonly emit: (input: TerminalInput) => void,
                private readonly onParsed?: (bytes: string) => void) {}

    /** Says that a cursor position report is coming, so that CSI row ; column R is not taken for F3
     *  with modifiers, which has the same form. */
    expectCursorPosition(): void {
        this.cursorReports++;
    }

    /** Parses `data`, emitting what it completes. Returns true if an unfinished sequence (or a lone
     *  Escape) waits for more input; then call `flush()` if none comes soon. */
    feed(data: string): boolean {
        this.buffer += data;
        this.parse(false);
        return this.paste === undefined && this.buffer.length > 0;
    }

    /** Treats what waits as complete: a lone Escape is the Escape key, Escape before another key is
     *  Alt with it, and an unfinished sequence is ignored. */
    flush(): void {
        if (this.paste === undefined) {
            this.parse(true);
            this.buffer = '';
        }
    }

    private parse(final: boolean): void {
        let i = 0;
        const b = this.buffer;
        while (i < b.length) {
            if (this.paste !== undefined) {
                const end = b.indexOf(pasteEnd, i);
                if (end < 0) {
                    // Keep a possible terminator prefix for the next stream chunk.
                    let pending = 0;
                    if (!final) {
                        for (let length = 1; length < pasteEnd.length && length <= b.length - i; length++) {
                            if (b.endsWith(pasteEnd.slice(0, length)))
                                pending = length;
                        }
                    }
                    this.paste += b.slice(i, b.length - pending);
                    i = b.length - pending;
                    break;
                }
                const text = this.paste + b.slice(i, end);
                this.emit({ type: 'paste', text: text.replace(/\r\n?/g, '\n') });
                this.onParsed?.(pasteStart + text + pasteEnd);
                this.paste = undefined;
                i = end + pasteEnd.length;
                continue;
            }
            const used = b[i] === '\x1b' ? this.parseEscape(b, i, final) : this.parseKey(b, i, noModifierKeys);
            if (used === 0)
                break;
            if (this.paste === undefined)
                this.onParsed?.(b.slice(i, i + used));
            i += used;
        }
        this.buffer = b.slice(i);
    }

    /** Parses what starts with ESC at `i`; returns how many characters it used, or 0 if more must
     *  come first. */
    private parseEscape(b: string, i: number, final: boolean): number {
        if (i + 1 >= b.length) {
            if (!final)
                return 0;
            this.emitKey('Escape', 'Escape', noModifierKeys);
            return 1;
        }
        const next = b[i + 1];
        if (next === '[') {
            // Parameters (0x30-0x3F), intermediates (0x20-0x2F), then a final byte (0x40-0x7E)
            let end = i + 2;
            while (end < b.length && b.charCodeAt(end) >= 0x20 && b.charCodeAt(end) <= 0x3f)
                end++;
            if (end >= b.length)
                return final ? b.length - i : 0;
            this.parseCsi(b.slice(i + 2, end), b[end]);
            return end + 1 - i;
        }
        if (next === ']' || next === 'P') {
            // OSC or DCS, ended by BEL or ESC \
            const bell = b.indexOf('\x07', i + 2), st = b.indexOf('\x1b\\', i + 2);
            const end = bell >= 0 && (st < 0 || bell < st) ? bell : st;
            if (end < 0)
                return final ? b.length - i : 0;
            this.parseString(next, b.slice(i + 2, end));
            return end + (end === bell ? 1 : 2) - i;
        }
        if (next === '_' && (i + 2 >= b.length ? !final : b[i + 2] === 'G')) {
            // A reply of the kitty graphics protocol, unless ESC _ is all that comes: Alt+_
            const end = b.indexOf('\x1b\\', i + 2);
            if (end < 0)
                return final ? b.length - i : 0;
            this.emit({ type: 'image-support', isSupported: b.slice(i, end).endsWith(';OK') });
            return end + 2 - i;
        }
        if (next === 'O') {
            if (i + 2 >= b.length) {
                if (!final)
                    return 0;
                this.emitKey('O', 'KeyO', { ...noModifierKeys, altKey: true, shiftKey: true });
                return 2;
            }
            this.parseFinal(b[i + 2], noModifierKeys);
            return 3;
        }
        if (next === '\x1b') {
            // ESC ESC [ A is Alt+ArrowUp in some terminals; otherwise two Escapes
            this.emitKey('Escape', 'Escape', noModifierKeys);
            return 1;
        }
        return 1 + this.parseKey(b, i + 1, { ...noModifierKeys, altKey: true });
    }

    /** Parses a key that is not an escape sequence; returns how many characters it used. */
    private parseKey(b: string, i: number, mods: ModifierKeys): number {
        const ch = b[i], code = b.charCodeAt(i);
        if (ch === '\r' || ch === '\n')
            this.emitKey('Enter', 'Enter', mods);
        else if (ch === '\t')
            this.emitKey('Tab', 'Tab', mods);
        else if (ch === '\x7f')
            this.emitKey('Backspace', 'Backspace', mods);
        else if (code === 0)
            this.emitKey(' ', 'Space', { ...mods, ctrlKey: true });
        else if (code < 27) {
            // Ctrl+A to Ctrl+Z; Ctrl+H is also what some terminals send for Backspace
            const letter = String.fromCharCode(code + 96);
            this.emitKey(letter, 'Key' + letter.toUpperCase(), { ...mods, ctrlKey: true });
        } else if (code < 32)
            this.emitKey(String.fromCharCode(code + 64), '', { ...mods, ctrlKey: true });
        else {
            const point = b.codePointAt(i)!;
            const text = String.fromCodePoint(point);
            this.emitText(text, mods);
            return text.length;
        }
        return 1;
    }

    private parseCsi(params: string, final: string): void {
        if (params.startsWith('<') && (final === 'M' || final === 'm'))
            return this.parseMouse(params.slice(1), final === 'm');
        if (params.startsWith('?')) {
            if (final === 'u')
                this.emit({ type: 'kitty-flags', flags: Number(params.slice(1)) || 0 });
            else if (final === 'c')
                this.emit({ type: 'device-attributes' });
            return;
        }
        if (params.startsWith('>') && final === 'c')
            return this.emit({ type: 'secondary-device-attributes',
                               parameters: params.slice(1).split(';').map(Number) });
        const fields = params.split(';');
        const [number, modifierField = '1', textField] = fields;
        const [modifierText, eventText] = modifierField.split(':');
        const mods = decodeModifierKeys(Number(modifierText) || 1);
        const event = eventText === '2' ? 'repeat' : eventText === '3' ? 'release' : 'press';
        if (final === 'R' && this.cursorReports > 0 && fields.length === 2) {
            this.cursorReports--;
            this.emit({ type: 'cursor-position', row: Number(fields[0]) - 1, column: Number(fields[1]) - 1 });
        } else if (final === 't' && number === '6' && Number(fields[1]) > 0 && Number(fields[2]) > 0)
            this.emit({ type: 'cell-size', width: Number(fields[2]), height: Number(fields[1]) });
        else if (final === 'u')
            this.parseKittyKey(number, mods, event, textField);
        else if (final === '~') {
            const n = Number(number);
            if (n === 200)
                this.paste = '';
            else {
                const name = tildeKeys[n];
                if (name)
                    this.emitKey(name, name, mods, event);
            }
        } else if (final === 'Z')
            this.emitKey('Tab', 'Tab', { ...mods, shiftKey: true }, event);
        else if ((final === 'I' || final === 'O') && params === '')
            this.emit({ type: 'focus', focused: final === 'I' });
        else
            this.parseFinal(final, mods, event);
    }

    /** Parses the final letter of CSI 1;mods X or SS3 X: arrows, Home, End and F1 to F4. */
    private parseFinal(final: string, mods: ModifierKeys, event: KeyInput['event'] = 'press'): void {
        const name = finalKeys[final];
        if (name)
            this.emitKey(name, name, mods, event);
    }

    /** Parses a key of the kitty keyboard protocol: CSI code[:shifted] ; mods[:event] ; text u. */
    private parseKittyKey(number: string, mods: ModifierKeys, event: KeyInput['event'], textField?: string): void {
        const [codeText, shiftedText] = number.split(':');
        const point = Number(codeText);
        const special = kittyKeys[point];
        if (special)
            return this.emitKey(special[0], special[1], mods, event);
        if (point >= 57344 && point <= 63743)
            return; // other private-use keys: modifiers alone, media keys, the keypad
        const text = textField ? String.fromCodePoint(...textField.split(':').map(Number))
            : shiftedText && mods.shiftKey ? String.fromCodePoint(Number(shiftedText))
            : String.fromCodePoint(point);
        const key = mods.shiftKey && text.length === 1 ? text.toUpperCase() : text;
        this.emit({ type: 'key', key, code: getCharacterCode(key), event, ...mods });
    }

    private parseMouse(params: string, release: boolean): void {
        const [flags, column, row] = params.split(';').map(Number);
        const mods: ModifierKeys = {
            shiftKey: (flags & 4) !== 0, altKey: (flags & 8) !== 0, ctrlKey: (flags & 16) !== 0, metaKey: false,
        };
        const low = flags & 3, x = column - 1, y = row - 1;
        // SGR's buttons are 0 main, 1 middle, 2 right, 3 none, as are the DOM's but for 'none'
        const button = low === 3 ? -1 : low;
        if (flags & 64) {
            const deltaY = low === 0 ? -1 : low === 1 ? 1 : 0, deltaX = low === 2 ? -1 : low === 3 ? 1 : 0;
            this.emit({ type: 'mouse', action: 'wheel', button: 0, x, y, deltaX, deltaY, ...mods });
        } else {
            const action = flags & 32 ? 'move' : release ? 'up' : 'down';
            this.emit({ type: 'mouse', action, button, x, y, deltaX: 0, deltaY: 0, ...mods });
        }
    }

    private parseString(kind: string, body: string): void {
        if (kind === ']') {
            const match = /^11;rgba?:([0-9a-f]+)\/([0-9a-f]+)\/([0-9a-f]+)/i.exec(body);
            if (match) {
                const [r, g, b] = match.slice(1, 4).map(hex => parseInt(hex, 16) / (16 ** hex.length - 1) * 255);
                this.emit({ type: 'background', color: packColor(r, g, b) });
            }
            const clipboard = /^52;[^;]*;([A-Za-z0-9+/=]*)$/.exec(body);
            const text = clipboard ? tryDecodeBase64(clipboard[1]) : undefined;
            if (text !== undefined)
                this.emit({ type: 'clipboard', text });
        } else if (body.startsWith('1$r'))
            this.emit({ type: 'sgr-state', parameters: body.slice(3) });
    }

    private emitKey(key: string, code: string, mods: ModifierKeys, event: KeyInput['event'] = 'press'): void {
        this.emit({ type: 'key', key, code, event, ...mods });
    }

    private emitText(text: string, mods: ModifierKeys): void {
        // A capital letter typed alone means Shift was held
        const shiftKey = mods.shiftKey || (text.length === 1 && text !== text.toLowerCase());
        this.emit({ type: 'key', key: text, code: getCharacterCode(text), event: 'press', ...mods, shiftKey });
    }
}

/** Decodes base64 text that holds UTF-8, or gets undefined if it is malformed. */
function tryDecodeBase64(base64: string): string | undefined {
    try {
        return new TextDecoder().decode(Uint8Array.from(atob(base64), ch => ch.charCodeAt(0)));
    } catch {
        return undefined;
    }
}

/** Gets the DOM `code` of a character key, where it is clear: 'KeyA', 'Digit1', 'Space'. */
function getCharacterCode(key: string): string {
    if (/^[a-z]$/i.test(key))
        return 'Key' + key.toUpperCase();
    if (/^[0-9]$/.test(key))
        return 'Digit' + key;
    return key === ' ' ? 'Space' : '';
}

/** Decodes the modifier parameter of xterm and kitty sequences: 1 + a bit set of Shift (1), Alt
 *  (2), Ctrl (4) and Meta or Super (8). */
function decodeModifierKeys(value: number): ModifierKeys {
    const bits = value - 1;
    return { shiftKey: (bits & 1) !== 0, altKey: (bits & 2) !== 0, ctrlKey: (bits & 4) !== 0,
             metaKey: (bits & 8) !== 0 || (bits & 32) !== 0 };
}

const finalKeys: Record<string, string> = {
    A: 'ArrowUp', B: 'ArrowDown', C: 'ArrowRight', D: 'ArrowLeft', H: 'Home', F: 'End',
    P: 'F1', Q: 'F2', R: 'F3', S: 'F4',
};
const tildeKeys: Record<number, string> = {
    1: 'Home', 2: 'Insert', 3: 'Delete', 4: 'End', 5: 'PageUp', 6: 'PageDown', 7: 'Home', 8: 'End',
    11: 'F1', 12: 'F2', 13: 'F3', 14: 'F4', 15: 'F5', 17: 'F6', 18: 'F7', 19: 'F8', 20: 'F9', 21: 'F10',
    23: 'F11', 24: 'F12', 29: 'ContextMenu',
};
/** Keys that the kitty protocol reports by code point with `u`: [key, code]. */
const kittyKeys: Record<number, [string, string]> = {
    9: ['Tab', 'Tab'], 13: ['Enter', 'Enter'], 27: ['Escape', 'Escape'], 127: ['Backspace', 'Backspace'],
    57363: ['ContextMenu', 'ContextMenu'], 57414: ['Enter', 'NumpadEnter'],
};

/** Names a key as key bindings do: 'Ctrl+Shift+F1', 'Alt+H', 'Tab'. Letters are upper case. */
export function getKeyName(input: Pick<KeyInput, 'key' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>): string {
    const key = input.key.length === 1 ? input.key.toUpperCase() : input.key;
    const isLetter = /^[A-Z]$/.test(key);
    return (input.ctrlKey ? 'Ctrl+' : '') + (input.altKey ? 'Alt+' : '') + (input.metaKey ? 'Meta+' : '')
        + (input.shiftKey && (input.key.length > 1 || (isLetter && (input.ctrlKey || input.altKey))) ? 'Shift+' : '')
        + (key === ' ' ? 'Space' : key);
}
