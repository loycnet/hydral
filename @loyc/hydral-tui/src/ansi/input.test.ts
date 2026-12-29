// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { InputParser, type TerminalInput } from './input.js';

function parse(...chunks: string[]): TerminalInput[] {
    const events: TerminalInput[] = [];
    const parser = new InputParser(e => events.push(e));
    for (const chunk of chunks)
        parser.feed(chunk);
    parser.flush();
    return events;
}

function keys(...chunks: string[]): string[] {
    return parse(...chunks).map(e => e.type !== 'key' ? e.type
        : (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + e.key
          + (e.event !== 'press' ? ':' + e.event : ''));
}

describe('T62 the terminal input parser', () => {
    test('Regression_2026_12_1: a paste terminator survives every chunk boundary', () => {
        const end = '\x1b[201~';
        for (let split = 1; split < end.length; split++) {
            expect(parse('\x1b[200~one' + end.slice(0, split), end.slice(split) + 'x')).toEqual([
                { type: 'paste', text: 'one' },
                expect.objectContaining({ type: 'key', key: 'x' }),
            ]);
        }
    });

    test('Regression_2026_12_11: Escape timeouts do not discard a partial paste terminator', () => {
        const events: TerminalInput[] = [];
        const parser = new InputParser(event => events.push(event));
        expect(parser.feed('\x1b[200~one\x1b[20')).toBe(false);
        parser.flush();
        parser.feed('1~');
        expect(events).toEqual([{ type: 'paste', text: 'one' }]);
    });

    test('legacy keys: control characters, CSI and SS3 sequences, modifiers', () => {
        expect(keys('a', 'B', '\r', '\t', '\x7f', '\x1b[Z', '\x01', '\x08', '\x00')).toEqual(
            ['a', 'Shift+B', 'Enter', 'Tab', 'Backspace', 'Shift+Tab', 'Ctrl+a', 'Ctrl+h', 'Ctrl+ ']);
        expect(keys('\x1b[A', '\x1bOP', '\x1b[1;5C', '\x1b[3~', '\x1b[21;2~', '\x1b[15~', '\x1b[29~')).toEqual(
            ['ArrowUp', 'F1', 'Ctrl+ArrowRight', 'Delete', 'Shift+F10', 'F5', 'ContextMenu']);
    });

    test('Escape alone is the Escape key only once no more input comes; ESC before a key is Alt', () => {
        const events: TerminalInput[] = [];
        const parser = new InputParser(e => events.push(e));
        expect(parser.feed('\x1b')).toBe(true);
        expect(events).toEqual([]);
        parser.flush();
        expect(keys('\x1bh')).toEqual(['Alt+h']);
        expect(events.map(e => e.type === 'key' && e.key)).toEqual(['Escape']);
    });

    test('a sequence split across two chunks, as SSH may deliver it, is one key', () => {
        expect(keys('\x1b[', '1;2A')).toEqual(['Shift+ArrowUp']);
    });

    test('the kitty keyboard protocol: disambiguated keys, repeats and releases', () => {
        expect(keys('\x1b[27u', '\x1b[105;5u', '\x1b[97;1:2u', '\x1b[97;1:3u', '\x1b[57363u', '\x1b[13;2u'))
            .toEqual(['Escape', 'Ctrl+i', 'a:repeat', 'a:release', 'ContextMenu', 'Shift+Enter']);
    });

    test('a reply of the kitty graphics protocol, also across chunks, and Alt+_, which starts the same way', () => {
        const events: TerminalInput[] = [];
        const parser = new InputParser(e => events.push(e));
        for (const chunk of ['\x1b_', 'Gi=1;O', 'K\x1b\\x', '\x1b_Gi=1;EINVAL:x\x1b\\'])
            parser.feed(chunk);
        expect(events).toEqual([{ type: 'image-support', isSupported: true }, expect.objectContaining({ key: 'x' }),
                                { type: 'image-support', isSupported: false }]);
        expect(keys('\x1b_')).toEqual(['Alt+_']);
        expect(parse('\x1b[6;18;8t')).toEqual([{ type: 'cell-size', width: 8, height: 18 }]);
    });

    test('SGR mouse reports: presses, releases, motion with and without a button, the wheel', () => {
        const events = parse('\x1b[<0;3;5M', '\x1b[<0;3;5m', '\x1b[<35;10;2M', '\x1b[<32;11;2M', '\x1b[<65;1;1M',
                             '\x1b[<18;4;4M');
        expect(events.map(e => e.type === 'mouse' && [e.action, e.button, e.x, e.y, e.deltaY])).toEqual([
            ['down', 0, 2, 4, 0], ['up', 0, 2, 4, 0], ['move', -1, 9, 1, 0], ['move', 0, 10, 1, 0],
            ['wheel', 0, 0, 0, 1], ['down', 2, 3, 3, 0],
        ]);
        expect(events[5]).toMatchObject({ ctrlKey: true });
    });

    test('bracketed paste, also across chunks; replies to queries', () => {
        expect(parse('\x1b[200~one\r\ntw', 'o\x1b[201~x')).toEqual([
            { type: 'paste', text: 'one\ntwo' },
            expect.objectContaining({ type: 'key', key: 'x' }),
        ]);
        expect(parse('\x1b]11;rgb:1e1e/1e1e/1e1e\x1b\\', '\x1b[?1u', '\x1b[?62;22c', '\x1bP1$r0;48:2::1:2:3m\x1b\\'))
            .toEqual([
                { type: 'background', color: 0x1e1e1e }, { type: 'kitty-flags', flags: 1 },
                { type: 'device-attributes' }, { type: 'sgr-state', parameters: '0;48:2::1:2:3m' },
            ]);
        // The secondary device attributes, and the clipboard's text (UTF-8 in base64), ended by BEL or ST
        expect(parse('\x1b[>65;7600;1c', '\x1b]52;c;aMOpIQ==\x07', '\x1b]52;c;\x1b\\')).toEqual([
            { type: 'secondary-device-attributes', parameters: [65, 7600, 1] },
            { type: 'clipboard', text: 'hé!' }, { type: 'clipboard', text: '' },
        ]);
        // Malformed base64 is ignored, and what follows it is parsed
        expect(parse('\x1b]52;c;=\x07x')).toEqual([expect.objectContaining({ type: 'key', key: 'x' })]);
    });

    test('a cursor position report is not taken for F3 when one is expected', () => {
        const events: TerminalInput[] = [];
        const parser = new InputParser(e => events.push(e));
        parser.expectCursorPosition();
        parser.feed('\x1b[12;1R\x1b[1;2R');
        expect(events).toEqual([
            { type: 'cursor-position', row: 11, column: 0 },
            expect.objectContaining({ key: 'F3', shiftKey: true }),
        ]);
    });
});
