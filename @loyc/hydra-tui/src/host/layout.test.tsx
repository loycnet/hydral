// @vitest-environment node
import type { ReactNode } from 'react';
import { describe, expect, test } from 'vitest';

import type { CellBuffer } from '../cells/buffer.js';
import { Box, Text } from './components.js';
import type { HostNode, HostStyle } from './nodes.js';
import { renderForTest } from './testing.js';

/** A border on every side, as the style engine computes `border: 1px solid` (longhands). */
function border(px: number, style = 'solid', color = 'white'): HostStyle {
    const s: Record<string, string | number> = {};
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        s[`border${side}Width`] = px;
        s[`border${side}Style`] = style;
        s[`border${side}Color`] = color;
    }
    return s;
}

/** Places a box at a cell, sized by its content. */
function at(x: number, y: number): HostStyle {
    return { position: 'absolute', left: x * 10, top: y * 20 };
}

function field(text: string, extra: HostStyle = {}) {
    return (
        <Box style={{ ...border(1), paddingTop: 8, paddingBottom: 8, paddingLeft: 10, width: 120, ...extra }}>
            <Text>{text}</Text>
        </Box>
    );
}

describe('T60 the quantizer and painter', () => {
    test('Regression_2026_12_6: flex bases use the parent main axis', async () => {
        for (const flexDirection of ['column', 'row']) {
            let item: HostNode | null = null;
            const t = await renderForTest(<Box style={{ flexDirection }}>
                <Box ref={node => { item = node; }} style={{ flexBasis: 40 }}><Text>x</Text></Box>
            </Box>);
            expect(item!.getBoundingClientRect()[flexDirection === 'column' ? 'height' : 'width']).toBe(40);
            t.app.exit();
        }
    });

    test('Regression_2026_12_7: hidden children do not add gaps', async () => {
        const t = await renderForTest(<Box style={{ rowGap: 20 }}>
            <Text style={{ display: 'none' }}>hidden</Text>
            <Text>shown</Text>
        </Box>);
        expect(t.screen()).toBe('shown');
        t.app.exit();
    });

    test('Regression_2026_12_8: aspect ratios describe pixels and reset when removed', async () => {
        let item: HostNode | null = null;
        const show = (aspectRatio?: number) => <Box style={{ flexDirection: 'row' }}>
            <Box ref={node => { item = node; }} style={{ width: 200, aspectRatio }}><Text>x</Text></Box>
        </Box>;
        const t = await renderForTest(show(2));
        expect(item!.getBoundingClientRect().height).toBe(100);
        t.app.render(show());
        await t.settle();
        expect(item!.getBoundingClientRect().height).toBe(20);
        t.app.exit();
    });

    test('a run of 34px (padding 8, border 1, gap 16) gets two rows, one per border', async () => {
        const t = await renderForTest(<Box style={{ rowGap: 16 }}>{field('Tank 7')}{field('1,500')}</Box>);
        expect(t.screen()).toBe([
            '┌──────────┐',
            '│Tank 7    │',
            '└──────────┘',
            '┌──────────┐',
            '│1,500     │',
            '└──────────┘',
        ].join('\n'));
    });

    test('a run of 26px gets one row, which two borders share and join', async () => {
        const t = await renderForTest(<Box style={{ rowGap: 8 }}>{field('Tank 7')}{field('1,500')}</Box>);
        expect(t.screen()).toBe([
            '┌──────────┐',
            '│Tank 7    │',
            '├──────────┤',
            '│1,500     │',
            '└──────────┘',
        ].join('\n'));
    });

    test('runs under 10px get no row; text wraps at its box\'s width', async () => {
        const t = await renderForTest(
            <Box style={{ rowGap: 8, width: 100 }}>
                <Text>one two three</Text>
                <Text>four</Text>
            </Box>);
        expect(t.screen()).toBe('one two\nthree\nfour');
    });

    test('a double border and a heavy border; rounded corners; 3+20+3px between borders leaves one column, 3+20+1 none', async () => {
        const t = await renderForTest(
            <Box style={{ flexDirection: 'row', columnGap: 20 }}>
                <Box style={{ ...border(3, 'double'), width: 50 }}><Text>A</Text></Box>
                <Box style={{ ...border(3), width: 50 }}><Text>B</Text></Box>
                <Box style={{ ...border(1), width: 50, borderTopLeftRadius: 4, borderBottomRightRadius: 4 }}><Text>C</Text></Box>
            </Box>);
        expect(t.screen()).toBe([
            '╔═══╗ ┏━━━┓╭───┐',
            '║A  ║ ┃B  ┃│C  │',
            '╚═══╝ ┗━━━┛└───╯',
        ].join('\n'));
    });

    test('a tight border hugs its content in eighth blocks, and a tight outline hugs its box, with blank corners; '
         + 'an outline takes no room and is drawn as a border in the blank cells around its box, leaving out a '
         + 'side without room and its corners', async () => {
        const outline = (style: string) => ({ outlineStyle: style, outlineWidth: 1, outlineColor: 'white' });
        const t = await renderForTest(<Box>
            <Box style={{ ...at(0, 0), ...border(1, 'tight') }}><Text>ab</Text></Box>
            <Box style={{ ...at(6, 1), ...outline('solid') }}><Text>cd</Text></Box>
            <Box style={{ ...at(11, 1), ...outline('tight') }}><Text>ef</Text></Box>
            <Text style={at(16, 1)}>x</Text>
            <Box style={{ ...at(17, 1), ...outline('solid') }}><Text>gh</Text></Box>
        </Box>);
        expect(t.screen()).toBe([
            ' ▁▁  ┌──┐  ▁▁    ──┐', // no corner where a side has no room
            '▕ab▏ │cd│ ▕ef▏  xgh│',
            ' ▔▔  └──┘  ▔▔    ──┘',
        ].join('\n'));
    });

    test('a 1px separator between texts gets a row of its own and is drawn as a line', async () => {
        const t = await renderForTest(
            <Box style={{ width: 80 }}>
                <Text>above</Text>
                <Box style={{ height: 1, backgroundColor: '#808080' }}/>
                <Text>below</Text>
            </Box>);
        expect(t.lines().slice(0, 3)).toEqual(['above', '────────', 'below']);
    });
});

describe('T66 edges that want the same cell', () => {
    /** A tight outline, which hugs its box in eighth blocks. */
    const ring = (color = 'white'): HostStyle => ({ outlineStyle: 'tight', outlineWidth: 1, outlineColor: color });
    /** A box with a background, a column of padding at each end, and a tight outline. */
    const chip = (text: string, style: HostStyle = {}) =>
        <Box style={{ paddingLeft: 10, paddingRight: 10, backgroundColor: '#808080', ...ring(), ...style }}>
            <Text>{text}</Text>
        </Box>;
    const padding = { paddingTop: 20, paddingBottom: 20, paddingLeft: 10, paddingRight: 10 };
    const row = (gap: number, ...children: ReactNode[]) =>
        <Box style={{ flexDirection: 'row', columnGap: gap, ...padding, alignItems: 'flex-start' }}>
            {children}
        </Box>;

    test('outlines change no size or position', async () => {
        const tree = (withOutlines: boolean) => {
            const style = (offset: number): HostStyle => withOutlines
                ? { ...ring(), outlineOffset: offset } : { outlineStyle: 'none' };
            return <Box style={{ rowGap: 8, paddingTop: 4, paddingLeft: 4 }}>
                {row(8, chip('ab', style(0)), chip('cd', style(20)), chip('ef', { ...style(-10), outlineWidth: 30 }))}
                {row(0, chip('gh', style(0)), <Box style={{ ...border(1), ...style(0) }}><Text>ij</Text></Box>)}
                <Box style={{ display: 'block' }}>
                    <Text style={{ marginBottom: 20, ...style(0) }}>kl</Text>
                    <Text style={{ marginTop: 30, ...style(0) }}>mn</Text>
                </Box>
            </Box>;
        };
        const getRects = async (withOutlines: boolean) => {
            let root: HostNode | null = null;
            const t = await renderForTest(<Box ref={node => { root = node; }}>{tree(withOutlines)}</Box>);
            const rects: string[] = [];
            const visit = (node: HostNode) => {
                rects.push(`${node.x},${node.y},${node.width},${node.height}`);
                node.children.forEach(visit);
            };
            visit(root!);
            t.app.exit();
            return rects;
        };
        expect(await getRects(true)).toEqual(await getRects(false));
    });

    test('of two equal rings one column apart, the later one gets the column; more pixels on a side, or a '
         + 'higher zIndex, win it instead', async () => {
        const screen = async (element: ReactNode) => (await renderForTest(element, { columns: 14, rows: 3 })).lines();
        expect(await screen(row(10, chip('ab'), chip('cd')))).toEqual([' ▁▁▁▁ ▁▁▁▁', '▕ ab ▕ cd ▏', ' ▔▔▔▔ ▔▔▔▔']);
        // The left box's right side brings 11px of padding (and 1 of outline), the right box's left side 10
        expect(await screen(row(10, chip('ab', { paddingRight: 11 }), chip('cd'))))
            .toEqual([' ▁▁▁▁ ▁▁▁▁', '▕ ab ▏ cd ▏', ' ▔▔▔▔ ▔▔▔▔']);
        expect(await screen(row(10, chip('ab', { zIndex: 1 }), chip('cd', { paddingLeft: 11 }))))
            .toEqual([' ▁▁▁▁ ▁▁▁▁', '▕ ab ▏ cd ▏', ' ▔▔▔▔ ▔▔▔▔']);
    });

    test('a ring never takes a cell of padding drawn as a whole cell, whatever its zIndex', async () => {
        const t = await renderForTest(row(0, chip('ab', { zIndex: 1 }), chip('cd')), { columns: 14, rows: 3 });
        expect(t.lines()).toEqual([' ▁▁▁▁▁▁▁▁', '▕ ab  cd ▏', ' ▔▔▔▔▔▔▔▔']);
    });

    test('a ring and a light border are equally thick: the zIndex, then the pixels, then paint order decide',
         async () => {
        // (Borders on the left and right only, so that the text rows line up)
        const sides = Object.fromEntries(Object.entries(border(1)).filter(([key]) => /Left|Right/.test(key)));
        const bordered = <Box style={{ ...sides, marginLeft: 10 }}><Text>ij</Text></Box>;
        const screen = async (style: HostStyle) =>
            (await renderForTest(row(0, chip('gh', style), bordered), { columns: 14, rows: 3 })).lines()[1];
        expect(await screen({})).toBe('▕ gh │ij│'); // both sides bring 11px; the border paints later
        expect(await screen({ paddingRight: 11 })).toBe('▕ gh ▏ij│');
        expect(await screen({ zIndex: 1 })).toBe('▕ gh ▏ij│');
    });

    test('rings of one color that meet in a row between them share it (U+1FB80); of two colors, the later one '
         + 'gets it', async () => {
        const column = (color: string) =>
            <Box style={{ rowGap: 20, ...padding, alignItems: 'flex-start' }}>
                {chip('ab')}{chip('cd', ring(color))}
            </Box>;
        const shared = await renderForTest(column('white'), { columns: 8, rows: 5 });
        expect(shared.lines()).toEqual([' ▁▁▁▁', '▕ ab ▏', ' \u{1FB80}\u{1FB80}\u{1FB80}\u{1FB80}', '▕ cd ▏', ' ▔▔▔▔']);
        const different = await renderForTest(column('red'), { columns: 8, rows: 5 });
        expect(different.lines()).toEqual([' ▁▁▁▁', '▕ ab ▏', ' ▁▁▁▁', '▕ cd ▏', ' ▔▔▔▔']);
    });

    test('rings of one color share a cell where a character has both of their eighth blocks', async () => {
        const t = await renderForTest(<Box>
            <Box style={{ ...at(1, 1), ...ring() }}><Text>ab</Text></Box>
            <Box style={{ ...at(3, 2), ...ring() }}><Text>cd</Text></Box>
        </Box>, { columns: 8, rows: 4 });
        // ▏ and ▁ make U+1FB7C; ▔ and ▕ make U+1FB7E
        expect(t.lines()).toEqual([' ▁▁', '▕ab\u{1FB7C}▁', ' ▔\u{1FB7E}cd▏', '   ▔▔']);
    });

    test('two paddings that want half of one cell share it, leaving nothing to the gap between', async () => {
        let buffer: CellBuffer | undefined;
        const half = (text: string, backgroundColor: string) =>
            <Box style={{ paddingLeft: 5, paddingRight: 5, backgroundColor }}><Text>{text}</Text></Box>;
        const t = await renderForTest(<Box style={{ flexDirection: 'row' }}>
            {half('ab', '#ff0000')}{half('cd', '#0000ff')}{half('ef', '#0000ff')}
        </Box>, { columns: 14, rows: 1, onFrame: frame => buffer = frame.buffer });
        expect(t.lines()).toEqual(['▐ab▌cd▌ef▌']);
        // Red on the left, blue on the right; between two blue boxes, blue on both sides
        expect([3, 6].map(x => [buffer!.get(x, 0)!.fg, buffer!.get(x, 0)!.bg])).toEqual([[0xff0000, 0x0000ff],
                                                                                          [0x0000ff, 0x0000ff]]);
    });

    test('Regression_2026_12_16: a wide character cut off by a clip does not keep a ring off its cell', async () => {
        const t = await renderForTest(<Box>
            <Box style={{ ...at(0, 1), width: 10, overflow: 'hidden' }}><Text>界</Text></Box>
            <Box style={{ ...at(1, 1), ...ring() }}><Text>a</Text></Box>
        </Box>, { columns: 8, rows: 3 });
        expect(t.lines()).toEqual([' ▁', '▕a▏', ' ▔']);
    });

    test('Regression_2026_12_12: a ring is not drawn over a space in text', async () => {
        const t = await renderForTest(<Box>
            <Text style={at(0, 1)}>a b</Text>
            <Box style={{ ...at(2, 1), ...ring() }}><Text>cd</Text></Box>
        </Box>, { columns: 8, rows: 3 });
        expect(t.lines()).toEqual(['  ▁▁', 'a cd▏', '  ▔▔']);
    });

    test('Regression_2026_12_13: a clipped border makes no claim outside its clip', async () => {
        const screen = async (withBorder: boolean) => {
            const t = await renderForTest(<Box>
                <Box style={{ ...at(0, 0), width: 10, height: 20, overflow: 'hidden' }}>
                    {withBorder && <Box style={{ ...at(1, 1), ...border(3), width: 30, height: 60 }}/>}
                </Box>
                <Box style={{ ...at(2, 2), ...ring() }}><Text>ab</Text></Box>
            </Box>, { columns: 8, rows: 5 });
            const lines = t.lines();
            t.app.exit();
            return lines;
        };
        expect(await screen(true)).toEqual(await screen(false));
    });

    test('Regression_2026_12_14: nested paddings pointing the same way do not share a half cell', async () => {
        let buffer: CellBuffer | undefined;
        const t = await renderForTest(
            <Box style={{ paddingLeft: 5, backgroundColor: '#f00', alignSelf: 'flex-start' }}>
                <Box style={{ paddingLeft: 5, backgroundColor: '#00f' }}><Text>a</Text></Box>
            </Box>, { columns: 8, rows: 1, onFrame: frame => buffer = frame.buffer });
        expect(t.lines()).toEqual(['▐a']);
        expect(buffer!.get(0, 0)!.fg).toBe(0xff0000);
        t.app.exit();
    });

    test('Regression_2026_12_15: a shared eighth-block cell keeps the two strongest compatible claims', async () => {
        const t = await renderForTest(<Box>
            <Box style={{ ...at(2, 2), ...ring(), zIndex: 3 }}><Text>a</Text></Box>
            <Box style={{ ...at(1, 1), ...ring(), zIndex: 2 }}><Text>b</Text></Box>
            <Box style={{ ...at(2, 0), ...ring(), zIndex: 1 }}><Text>c</Text></Box>
        </Box>, { columns: 6, rows: 4 });
        expect(Array.from(t.lines()[1])[2]).toBe('\u{1FB7C}');
        t.app.exit();
    });

    test.each([true, false])('Regression_2026_12_16: repainting shared half blocks keeps the other half (%s)',
                            async repaintLeft => {
        let buffer: CellBuffer | undefined;
        const repaint = repaintLeft ? { ...at(0, 0), paddingRight: 5 } : { ...at(2, 0), paddingLeft: 5 };
        const t = await renderForTest(<Box>
            <Box style={{ ...at(0, 0), paddingRight: 5, backgroundColor: '#ff0000' }}><Text>ab</Text></Box>
            <Box style={{ ...at(2, 0), paddingLeft: 5, backgroundColor: '#0000ff' }}><Text>cd</Text></Box>
            <Box style={{ ...repaint, backgroundColor: '#00ff00' }}><Text>ef</Text></Box>
        </Box>, { columns: 8, rows: 1, onFrame: frame => buffer = frame.buffer });
        const cell = buffer!.get(2, 0)!;
        expect([cell.ch, cell.fg, cell.bg]).toEqual(['▌', repaintLeft ? 0x00ff00 : 0xff0000,
                                                        repaintLeft ? 0x0000ff : 0x00ff00]);
        t.app.exit();
    });
});
