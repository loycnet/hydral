// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { DefaultColor, getChannels } from '../ansi/colors.js';
import { Attr, type Rect } from './buffer.js';
import { pickPictureCharacter } from './characters.js';
import { CellCombiner } from './combine.js';
import { DisplayList, type BorderEntry, type CharacterStyle, type Entry, type Stroke } from './displayList.js';
import { diffFrames } from './diff.js';
import { plainBackend } from './plainBackend.js';

const White = 0xffffff, Red = 0xff0000, Blue = 0x0000ff, size = { width: 4, height: 8 };

describe('combining entries', () => {
    test('a cell with one color has no pixels, only a background', () => {
        expect(combine([])).toMatchObject({ pixels: undefined, background: DefaultColor, isFaint: false });
        expect(combine([fill(Red), fill(Blue)])).toMatchObject({ pixels: undefined, background: Blue });
        expect(combine([fill(Red), fill(0x800000ff)]).background).toBe(0x80007f);
        // A translucent fill blends with the terminal's background, as reported
        expect(combine([fill(0x80ffffff)], { terminalBackground: 0x000000 }).background).toBe(0x7f7f7f);
    });

    test('a fill or a line of a part of a pixel is antialiased', () => {
        const half = combine([fill(Blue), fill(Red, { x: 0, y: 0, width: 10, height: 1.25 })]);
        expect(getColumn(half.pixels!, 0).slice(0, 2)).toEqual([0x800080, Blue]);
        // A line 1px wide covers 0.4 of a pixel
        const line = combine([fill(0), border({ x: 5.75, y: -20, width: 100, height: 100 }, [, , , solid(1)])]);
        expect(line.pixels!.slice(0, 4)).toEqual([0, 0, 0x666666, 0]);
        expect(line.background).toBe(0);
    });

    test('behind lines, the whole cell has the color of the last fill that reached it', () => {
        const popup = { x: 5, y: 0, width: 50, height: 20 };
        const { pixels, background } = combine([fill(Red), fill(Blue, popup), border(popup, [, , , solid(2.5)])]);
        expect(background).toBe(Blue);
        expect(pixels!.slice(0, 4)).toEqual([Blue, Blue, White, Blue]);
    });

    test('lines that meet share the cell; an opaque fill hides what it covers of them', () => {
        const rect = { x: 0, y: 7.5, width: 10, height: 20 };
        const row = border(rect, [solid(2.5)]);
        const column = border({ x: 5, y: 0, width: 9, height: 20 }, [, , , solid(2.5)]);
        expect(draw([row, column])).toBe('┼');
        expect(draw([row, fill(Blue, { x: 5, y: 0, width: 9, height: 20 }), column])).toBe('┤');
        expect(draw([row, fill(Blue)])).toBe(' ');
    });

    test('Regression_2026_12_28: of two equal lines in a cell, the later one shows', () => {
        // A popup's border over the corner of a frame, whose fill covers only a part of the pixels there
        const corner = border({ x: -80, y: 8.25, width: 86.75, height: 80 }, [0, 1, 2, 3].map(() => solid(1)));
        const popup = { x: -14.25, y: 8.25, width: 41, height: 41 };
        expect(draw([corner, fill(Blue, popup), border(popup, corner.sides)])).toBe('─');
    });

    test('dashes and dots depend on the position on the screen, so that neighboring cells continue them', () => {
        const getRow = (style: string, x: number) => {
            const rect = { x: 0, y: 7.5, width: 100, height: 100 };
            const { pixels } = combine([fill(0), border(rect, [{ ...solid(2.5), style }])], { x });
            return pixels!.slice(12, 16).map(color => color ? 1 : 0).join('');
        };
        expect([getRow('dashed', 0), getRow('dashed', 1)]).toEqual(['0111', '0111']);
        expect([getRow('dotted', 0), getRow('dotted', 1)]).toEqual(['0101', '0101']);
        const dotted = [0, 1, 2, 3].map(() => ({ ...solid(2.5), style: 'dotted' }));
        expect(drawBox(dotted)).toEqual(['⢠⠤⠤⢤', '⢸  ⢸', '⠸⠤⠤⠼']);
    });

    test('Regression_2026_12_28: dashed boxes have whole corners, though a gap would fall on some', () => {
        const getBox = (width: number) => drawBox([0, 1, 2, 3].map(() => ({ ...solid(width), style: 'dashed' })));
        expect(getBox(2)).toEqual(['┌╌╌┐', '╎  ╎', '└╌╌┘']);
        for (const width of [4, 5])
            expect(getBox(width)).toEqual(['┏╍╍┓', '╏  ╏', '┗╍╍┛']);
    });

    test('Regression_2026_12_28: a dimmed double line keeps the gap between its lines', () => {
        const line = border({ x: 0, y: 7.5, width: 10, height: 20 },
                            [{ style: 'double', width: 7.5, color: 0x4aa3ff }]);
        const { pixels } = combine([line]);
        expect(getColumn(pixels!, 0).slice(2, 7))
            .toEqual([DefaultColor, 0x4aa3ff, DefaultColor, 0x4aa3ff, DefaultColor]);
        expect([draw([line]), draw([line, { kind: 'backdrop', color: 0x8c000000 }])]).toEqual(['═', '═']);
    });

    test('boxes of each style have their characters, at every corner', () => {
        const getBox = (style: string, width: number) => drawBox([0, 1, 2, 3].map(() => ({ ...solid(width), style })));
        expect(getBox('solid', 2)).toEqual(['┌──┐', '│  │', '└──┘']);
        expect(getBox('solid', 5)).toEqual(['┏━━┓', '┃  ┃', '┗━━┛']);
        expect(getBox('double', 7.5)).toEqual(['╔══╗', '║  ║', '╚══╝']);
        expect(drawBox([0, 1, 2, 3].map(() => solid(2)), [5, 5, 5, 5])).toEqual(['╭──╮', '│  │', '╰──╯']);
    });

    test('a group is drawn whole and then blended', () => {
        const group = (entries: Entry[]): Entry => ({ kind: 'group', opacity: 0.5, entries });
        // The red fill does not show through the blue one
        expect(combine([fill(0), group([fill(Red), fill(Blue)])]).background).toBe(0x000080);
        const { character, background } = combine([fill(0), group([fill(Blue), text('x')])]);
        expect([character!.color, background]).toEqual([0x808080, 0x000080]);
        // Without a color behind, characters and lines fade from the terminal's background
        expect(combine([group([text('x')])], { terminalBackground: 0 }).character!.color).toBe(0x808080);
        expect(drawCells([text('x'), group([border({ x: 5, y: 0, width: 50, height: 20 }, [, , , solid(2.5)])])], 1)
            .cells[0].ch).toBe('│');
        // The colors of lines of unequal width are mixed in each pixel
        const line = (width: number, color: number) =>
            border({ x: 6.25 - width / 2, y: -20, width: 100, height: 100 }, [, , , { ...solid(width), color }]);
        const mixLines = (opacity: number) =>
            combine([fill(0), line(1, Red), { ...group([line(2, Blue)]), opacity } as Entry]).pixels![2];
        expect(getChannels(mixLines(0.5))).toEqual([0x33, 0, 0x66].map(channel => expect.closeTo(channel, -0.5)));
        expect(getChannels(mixLines(0.00001))).toEqual([0x66, 0, 0].map(channel => expect.closeTo(channel, -0.5)));
        // What is behind the group shows through its background
        expect(combine([fill(0), text('x'), group([fill(0)])]).character!.color).toBe(0x808080);
    });

    test('a character hides behind an opaque fill or a line, and shows through a translucent fill', () => {
        const x = text('x');
        expect(combine([x, fill(Red)]).character).toBeUndefined();
        expect(draw([x, border({ x: 5, y: 0, width: 50, height: 20 }, [, , , solid(2.5)])])).toBe('│');
        expect(combine([fill(0), x, fill(0x80ff0000)]).character!.color).toBe(0xff8080);
    });

    test('a backdrop makes the default colors faint, which it cannot mix', () => {
        const backdrop: Entry = { kind: 'backdrop', color: 0x80000000 };
        const attrs = (entries: Entry[]) => drawCells(entries, 1).cells[0].attrs;
        expect(attrs([fill(Blue), text('x', { color: undefined }), backdrop])).toBe(Attr.Faint);
        expect(attrs([fill(Blue), text('x'), backdrop])).toBe(0);
        // What is drawn over the backdrop is not faint
        expect(attrs([backdrop, fill(Blue), text('x')])).toBe(0);
    });

    test('other backends can ask for more pixels per cell', () => {
        const cell = new CellCombiner({ width: 10, height: 20 }, 0)
            .combine([fill(0), border({ x: 5, y: 0, width: 50, height: 20 }, [, , , solid(1)])], 0, 0);
        expect(cell.pixels!.slice(0, 10)).toEqual([0, 0, 0, 0, 0, White, 0, 0, 0, 0]);
    });
});

describe('pictures', () => {
    const none = [0, 0, 0, 0], red = [0xff, 0, 0, 0xff], blue = [0, 0, 0xff, 0xff];
    const half = [0x80, 0, 0, 0x80]; // premultiplied

    test('a picture blends with the fills and lines behind it, and hides a character', () => {
        expect(combine([fill(Blue), text('x'), picture([half])])).toMatchObject({ character: undefined, background: Blue });
        expect(combine([fill(Blue), picture([half])]).pixels![0]).toBe(0x80007f);
        const line = border({ x: 5, y: 0, width: 50, height: 20 }, [, , , solid(2.5)]);
        expect(combine([fill(0), line, picture([red, none, none, none])]).pixels!.slice(0, 4)).toEqual([Red, 0, White, 0]);
        expect(combine([fill(0), line, picture([none, none, red, none])]).pixels!.slice(0, 4)).toEqual([0, 0, Red, 0]);
        // The terminal's own background stays where the picture is transparent
        expect(combine([picture([half, none])], { terminalBackground: 0 }).pixels!.slice(0, 2))
            .toEqual([0x800000, DefaultColor]);
    });

    test('each cell shows its own part of a picture', () => {
        const entry = picture([red, red, red, red, blue, blue, blue, blue]);
        expect([0, 1].map(x => combine([entry], { x }).pixels![0])).toEqual([Red, Blue]);
    });

    test('a character on a picture gets its average color as background', () => {
        const entry = picture([red, blue]), group = (entry: Entry): Entry => ({ kind: 'group', opacity: 0.5, entries: [entry] });
        expect(combine([entry, text('x')])).toMatchObject({ background: 0x800080, character: { color: White } });
        expect(combine([fill(0), text('x'), group(entry)]).character).toBeUndefined();
        expect(combine([fill(0), text('x'), group(group(entry))]).character).toBeUndefined();
        expect(combine([fill(0), group(entry)]).pixels!.slice(0, 2)).toEqual([0x800000, 0x000080]);
    });

    test('a line over a picture leaves the rest of the picture as it is', () => {
        const line = border({ x: 0, y: 0, width: 100, height: 100 }, [solid(2.5)]);
        const { pixels } = combine([fill(0), picture([red, red, blue, blue]), line]);
        expect(pixels!.slice(0, 8)).toEqual([White, White, White, White, Red, Red, Blue, Blue]);
    });

    test('a thin shape on a panel leaves the color of the panel as it is', () => {
        const faint = [0x40, 0, 0, 0x40];
        const cell = drawCells([fill(Blue), picture([none, red, faint, none])], 1).cells[0];
        expect([cell.ch, cell.bg]).toEqual(['│', Blue]);
    });

    test('Bug_2026_12_SvgCorners: an area of medium brightness is not split', () => {
        // The bottom of a tank: blue water, with a light outline below it that slopes a little
        const water = 0x2fafea, outline = 0xc9d1d9, dark = 0x676b6f, middle = 0x95a0a9;
        const rows = [...Array<number[]>(6).fill([water, water, water, water]), [outline, outline, middle, water],
                      [dark, middle, outline, outline]];
        const { ch, fg, bg } = pickPictureCharacter(rows.flat(), DefaultColor, 0);
        expect(ch).toBe('▂');
        expect([fg, bg].map(color => color === water)).toEqual([false, true]);
    });

    test('a picture on another background gets new colors', () => {
        const entry = picture([red, red, none, none]);
        for (const color of [Blue, 0, Blue])
            expect(drawCells([fill(color), entry], 1).cells[0]).toMatchObject({ ch: '▌', fg: Red, bg: color });
    });
});

describe('plain backend', () => {
    test('a wide character needs both of its cells', () => {
        const wide = text('日', {}, 20);
        expect(drawCells([wide], 2).toLines()).toEqual(['日']);
        for (const x of [0, 10])
            expect(drawCells([wide, fill(Blue, { x, y: 0, width: 10, height: 20 })], 2).toLines()).toEqual(['']);
    });

    test('a wide character takes the color of a translucent box that covers its first cell', () => {
        const under = [fill(0, { x: 0, y: 0, width: 20, height: 20 }), text('日', {}, 20)];
        const before = drawCells(under, 2);
        const getChange = (x: number) => {
            const cover = fill(0x80ff0000, { x, y: 0, width: 10, height: 20 });
            const after = drawCells([...under, cover], 2);
            expect(after.toLines()).toEqual(['日']);
            return diffFrames(before, after, 'truecolor');
        };
        expect(getChange(0)).toMatch(/48;2;1\d\d;0;0m日/);
        expect(getChange(10)).toBe('');
    });
});

/** Combines entries in one cell. */
function combine(entries: Entry[], { x = 0, terminalBackground = 0x1e1e1e } = {}) {
    return new CellCombiner(size, terminalBackground).combine(entries, x, 0);
}

/** Draws entries in the cell at (0, 0) and returns its character. */
function draw(entries: Entry[]): string {
    return drawCells(entries, 1).cells[0].ch;
}

/** Draws a box of 4 by 3 cells. */
function drawBox(sides: Stroke[], radii: number[] = []): string[] {
    const center = (stroke: Stroke) => stroke.width < 3 || stroke.style === 'double' ? 1.25 : 0;
    const x = 5 + center(sides[3]) - sides[3].width / 2, y = 10 + center(sides[0]) - sides[0].width / 2;
    const rect = { x, y, width: 30 + sides[1].width, height: 40 + sides[0].width }, list = new DisplayList(4, 3);
    list.add(border(rect, sides, radii), { x: 0, y: 0, width: 4, height: 3 });
    return plainBackend.draw(list, 0x1e1e1e).toLines();
}

function drawCells(entries: Entry[], width: number) {
    const list = new DisplayList(width, 1);
    for (const entry of entries) {
        const { x, width: w } = entry.kind === 'fill' ? entry.rect : { x: 0, width: 20 }, left = Math.floor(x / 10);
        list.add(entry, { x: left, y: 0, width: Math.ceil((x + w) / 10) - left, height: 1 });
    }
    return plainBackend.draw(list, 0x1e1e1e);
}

function fill(color: number, rect: Rect = { x: 0, y: 0, width: 10, height: 20 }): Entry {
    return { kind: 'fill', rect, color };
}

/** Makes a picture of one row of cells, whose rows of pixels all repeat `row`: premultiplied RGBA. */
function picture(row: number[][]): Entry {
    const width = Math.max(size.width, row.length);
    const pixels = Array.from({ length: width * size.height }, (_, i) => row[i % width % row.length]).flat();
    return { kind: 'picture', x: 0, y: 0, picture: { width, height: size.height, pixels: Uint8Array.from(pixels) } };
}

function border(rect: Rect, sides: BorderEntry['sides'], radii: number[] = []): BorderEntry {
    return { kind: 'border', rect, sides, radii };
}

function solid(width: number): Stroke {
    return { style: 'solid', width, color: White };
}

function text(ch: string, style: Partial<CharacterStyle> = {}, width = 10): Entry {
    return {
        kind: 'character', text: ch, x: 0, width,
        style: { color: White, attrs: 0, underlineColor: undefined, link: undefined, ...style },
    };
}

function getColumn(pixels: readonly number[], x: number): number[] {
    return pixels.filter((_, i) => i % size.width === x);
}
