// @vitest-environment node
import { Terminal } from '@xterm/headless';
import { describe, expect, test } from 'vitest';

import { defaultColor } from '../ansi/colors.js';
import { getBoxGlyph, packArms, Weight } from './boxDrawing.js';
import { Attr, CellBuffer } from './buffer.js';
import { diffFrames } from './diff.js';
import { getTextWidth } from './width.js';

const all = { x: 0, y: 0, width: 100, height: 100 };

/** Shows escape sequences in a terminal emulator (xterm.js) and reads its screen. */
async function showInXterm(columns: number, rows: number, ...frames: string[]): Promise<string[]> {
    const terminal = new Terminal({ cols: columns, rows, allowProposedApi: true });
    for (const frame of frames)
        await new Promise<void>(resolve => terminal.write(frame, resolve));
    const lines: string[] = [];
    for (let y = 0; y < rows; y++)
        lines.push(terminal.buffer.active.getLine(y)!.translateToString(true).trimEnd());
    return lines;
}

describe('T63 cells', () => {
    test('replacing a wide character preserves the replacement', async () => {
        const buffer = new CellBuffer(4, 1);
        buffer.writeText(0, 0, '日本', { fg: defaultColor, attrs: 0 }, all);
        buffer.writeText(0, 0, '中文', { fg: defaultColor, attrs: 0 }, all);
        expect(buffer.toLines()).toEqual(['中文']);
        expect(await showInXterm(4, 1, diffFrames(undefined, buffer, 'truecolor'))).toEqual(['中文']);
    });

    test('Regression_2026_12_3: a background covering half a wide character clears both halves', async () => {
        for (const column of [0, 1]) {
            const buffer = new CellBuffer(4, 1);
            buffer.writeText(0, 0, '日ok', { fg: defaultColor, attrs: 0 }, all);
            buffer.fill({ x: column, y: 0, width: 1, height: 1 }, 0xffffff, all);
            expect(buffer.toLines()).toEqual(['  ok']);
            expect(await showInXterm(4, 1, diffFrames(undefined, buffer, 'truecolor'))).toEqual(['  ok']);
        }
    });

    test('a wide character takes the color of a translucent box that covers its first cell', () => {
        const getChange = (column: number) => {
            const [before, after] = [0, 1].map(() => {
                const buffer = new CellBuffer(2, 1);
                buffer.writeText(0, 0, '日', { fg: 0xffffff, bg: 0, attrs: 0 }, all);
                return buffer;
            });
            after.cover(column, 0, 0x80ff0000, 0);
            expect(after.toLines()).toEqual(['日']);
            return diffFrames(before, after, 'truecolor');
        };
        expect(getChange(0)).toMatch(/48;2;1\d\d;0;0m日/);
        expect(getChange(1)).toBe('');
    });

    test('Regression_2026_12_4: drawing clips to the buffer when the clip is larger', () => {
        const buffer = new CellBuffer(2, 1);
        buffer.writeText(0, 0, 'abcd', { fg: defaultColor, attrs: 0 }, all);
        buffer.drawBlock(2, 0, 'x', defaultColor, all);
        buffer.drawArms(0, 1, packArms(0, 0, 1, 1), defaultColor, all);
        expect(buffer.toLines()).toEqual(['ab']);
    });

    test('Regression_2026_12_5: underline color returns to the foreground color within a run', () => {
        const buffer = new CellBuffer(2, 1);
        buffer.writeText(0, 0, 'a', { fg: defaultColor, attrs: Attr.Underline, underline: 0xff0000 }, all);
        buffer.writeText(1, 0, 'b', { fg: defaultColor, attrs: Attr.Underline }, all);
        expect(diffFrames(undefined, buffer, 'truecolor')).toContain('\x1b[59mb');
    });

    test('Bug_2026_12_23: the underline color is in the colon form, which no terminal reads as faint text',
         async () => {
        const buffer = new CellBuffer(2, 1);
        buffer.writeText(0, 0, 'ab', { fg: 0xffffff, attrs: Attr.Bold | Attr.Underline, underline: 0xffffff }, all);
        const out = diffFrames(undefined, buffer, 'truecolor');
        expect(out).toContain('58:2::255:255:255');
        expect(out).not.toMatch(/\b58;/);
        const terminal = new Terminal({ cols: 2, rows: 1, allowProposedApi: true });
        await new Promise<void>(resolve => terminal.write(out.replace(/\x1b\[0m$/, ''), resolve));
        const cell = terminal.buffer.active.getLine(0)!.getCell(0)!;
        expect([cell.isUnderline(), cell.isDim(), cell.getFgColor()]).toEqual([1, 0, 0xffffff]);
    });

    test('text with a link is a hyperlink (OSC 8), ended before other text and at the end of the frame',
        async () => {
        const buffer = new CellBuffer(8, 1);
        buffer.writeText(0, 0, 'go', { fg: defaultColor, attrs: 0, link: 'https://a.b/\x1b' }, all);
        buffer.writeText(2, 0, ' x ', { fg: defaultColor, attrs: 0 }, all);
        buffer.writeText(5, 0, 'up', { fg: defaultColor, attrs: 0, link: 'https://u.p' }, all);
        const out = diffFrames(undefined, buffer, 'truecolor');
        expect(out).toContain('\x1b]8;;https://a.b/\x1b\\go\x1b]8;;\x1b\\ x \x1b]8;;https://u.p\x1b\\up\x1b]8;;\x1b\\');
        expect(await showInXterm(8, 1, out)).toEqual(['go x up']);
        buffer.writeText(0, 0, 'go', { fg: defaultColor, attrs: 0 }, all);
        expect(diffFrames(undefined, buffer, 'truecolor')).not.toContain('a.b');
    });

    test('Regression_2026_12_12: covering half a wide hyperlink removes the link from both halves', () => {
        for (const column of [0, 1]) {
            const buffer = new CellBuffer(2, 1);
            buffer.writeText(0, 0, '日', { fg: defaultColor, attrs: 0, link: 'https://a.b' }, all);
            buffer.fill({ x: column, y: 0, width: 1, height: 1 }, defaultColor, all);
            expect(buffer.cells.map(cell => cell.link)).toEqual(['', '']);
        }
    });

    test('text widths: CJK and emoji take two cells, combining marks none', () => {
        expect(getTextWidth('abc')).toBe(3);
        expect(getTextWidth('日本')).toBe(4);
        expect(getTextWidth('e' + String.fromCharCode(0x301))).toBe(1);
        expect(getTextWidth('🙂')).toBe(2);
        expect(getTextWidth('─│●')).toBe(3);
        expect(getTextWidth('1\ufe0f\u20e3')).toBe(2);
    });

    test('box-drawing arms merge into junctions, falling back to lighter weights where Unicode has none', () => {
        expect(getBoxGlyph(packArms(1, 1, 0, 1))).toBe('├');
        expect(getBoxGlyph(packArms(2, 2, 1, 1))).toBe('╂');
        expect(getBoxGlyph(packArms(3, 3, 0, 3))).toBe('╠');
        expect(getBoxGlyph(packArms(0, 1, 0, 1), true)).toBe('╭');
        expect(getBoxGlyph(packArms(0, 0, 1, 1), false, 'dashed')).toBe('╌');
        // Heavy with double does not exist: double becomes light
        expect(getBoxGlyph(packArms(Weight.Heavy, Weight.Heavy, Weight.Double, 0))).toBe('┨');
    });

    test('drawing a line over another joins them', () => {
        const buffer = new CellBuffer(3, 1);
        buffer.drawArms(1, 0, packArms(0, 1, 0, 1), 0xffffff, all);
        buffer.drawArms(1, 0, packArms(1, 0, 1, 0), 0xffffff, all);
        expect(buffer.toLines()).toEqual([' ┼']);
    });

    test('the differ writes only what changed, and xterm.js shows the same screen as the buffer', async () => {
        const first = new CellBuffer(12, 3);
        first.writeText(0, 0, 'Name 日本 ok', { fg: 0xc3c7cf, attrs: 0 }, all);
        first.writeText(0, 1, 'Bold', { fg: 0xffffff, attrs: Attr.Bold | Attr.Underline, underline: 0xff0000 }, all);
        const second = new CellBuffer(12, 3);
        second.writeText(0, 0, 'Name 日本 OK', { fg: 0xc3c7cf, attrs: 0 }, all);
        second.writeText(0, 1, 'Bold', { fg: 0xffffff, attrs: Attr.Bold | Attr.Underline, underline: 0xff0000 }, all);
        second.fill({ x: 0, y: 2, width: 3, height: 1 }, 0x2b313c, all);
        const out1 = diffFrames(undefined, first, 'truecolor'), out2 = diffFrames(first, second, 'truecolor');
        expect(out2).not.toContain('Name');
        expect(out2).toContain('OK');
        expect(await showInXterm(12, 3, out1, out2)).toEqual([...second.toLines()]);
    });

    test('colors become 256 or 16 palette colors where the terminal has no 24-bit color', () => {
        const buffer = new CellBuffer(1, 1);
        buffer.writeText(0, 0, 'x', { fg: 0xff0000, bg: 0x000000, attrs: 0 }, all);
        expect(diffFrames(undefined, buffer, 256)).toContain('38;5;196');
        expect(diffFrames(undefined, buffer, 16)).toContain('91');
        buffer.writeText(0, 0, 'x', { fg: defaultColor, attrs: 0 }, all);
        expect(diffFrames(undefined, buffer, 16)).toMatch(/\x1b\[0;40mx/);
    });
});
