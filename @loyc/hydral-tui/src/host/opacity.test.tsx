// @vitest-environment node
import type { ReactNode } from 'react';
import { describe, expect, test } from 'vitest';

import { mixColors } from '@loyc/hydral';

import { DefaultColor } from '../ansi/colors.js';
import { Attr, type CellBuffer } from '../cells/buffer.js';
import { Box, Text } from './components.js';
import type { HostStyle } from './nodes.js';
import { renderForTest } from './testing.js';

const page = 0x102030, white = 0xffffff, red = 0xff0000, blue = 0x0000ff;

describe('T100 translucent backgrounds', () => {
    test('text behind a translucent popup shows through in blended colors, except where it has text', async () => {
        const { lines, get } = await show(<>
            <Text style={{ color: '#fff', fontWeight: 700 }}>background text</Text>
            <Box layer="popup" style={{ ...at(2, 0, 9, 1), backgroundColor: '#f008' }}>
                <Text style={{ color: '#00f' }}>a b</Text>
            </Box>
        </>);
        expect(lines).toEqual(['baa bround text']);
        const alpha = 0x88 / 255, bg = mixColors(page, red, alpha);
        expect(get(0)).toMatchObject({ fg: white, bg: DefaultColor });
        expect(get(2)).toMatchObject({ ch: 'a', fg: blue, bg, attrs: 0 });
        expect(get(6)).toMatchObject({ ch: 'o', fg: mixColors(white, red, alpha), bg, attrs: Attr.Bold });
        expect(get(11)).toMatchObject({ fg: white, bg: DefaultColor });
    });

    test('an opaque background blanks what is behind it, and a transparent one changes nothing', async () => {
        const over = (backgroundColor: string) => show(<>
            <Text style={{ color: '#fff' }}>abc</Text>
            <Box layer="popup" style={{ ...at(1, 0, 1, 1), backgroundColor }}/>
        </>);
        const [opaque, transparent] = [await over('#f00'), await over('#f000')];
        expect([opaque.lines, opaque.get(1).bg]).toEqual([['a c'], red]);
        expect(transparent.lines).toEqual(['abc']);
        expect(transparent.get(1)).toMatchObject({ fg: white, bg: DefaultColor });
    });

    test('text in the default color blends from white or black, whichever contrasts with the page', async () => {
        for (const [background, foreground] of [['#102030', white], ['#f0f0f0', 0]] as const) {
            const { get } = await show(<>
                <Text>abc</Text>
                <Box layer="popup" style={{ ...at(1, 0, 1, 1), backgroundColor: '#f008' }}/>
            </>, { background });
            expect([get(0).fg, get(1).fg]).toEqual([DefaultColor, mixColors(foreground, red, 0x88 / 255)]);
        }
    });

    test('half of a wide character can be tinted, and text over one half removes the other', async () => {
        const { lines } = await show(<>
            <Text>日本語</Text>
            <Box layer="popup" style={{ ...at(1, 0, 4, 1), backgroundColor: '#f008' }}>
                <Box style={{ paddingLeft: 10 }}><Text>x</Text></Box>
            </Box>
        </>);
        expect(lines).toEqual(['日x 語']);
    });

    test('lines behind show through, but lines in the box do not join them', async () => {
        const { lines } = await show(<>
            <Box style={{ ...at(0, 0, 7, 3), ...border }}/>
            <Box style={{ ...at(1, 1, 3, 3), ...border }}/>
            <Box layer="popup" style={{ ...at(0, 0, 9, 5), backgroundColor: '#f008' }}>
                <Box style={{ ...at(2, 1, 3, 2), ...border }}/>
            </Box>
        </>);
        expect(lines).toEqual(['┌─────┐', '│┌┌─┐ │', '└┼└─┘─┘', ' └─┘']);
    });

    test('text behind does not keep a ring in the box from being drawn', async () => {
        const { lines } = await show(<>
            <Text>{'aaaaaaa\nbbbbbbb\nccccccc'}</Text>
            <Box layer="popup" style={{ ...at(0, 0, 7, 3), backgroundColor: '#f008' }}>
                <Box style={{ ...at(2, 1, 1, 1), backgroundColor: '#00f', outlineWidth: 1, outlineStyle: 'tight',
                              outlineColor: '#fff' }}><Text>x</Text></Box>
            </Box>
        </>);
        expect(lines).toEqual(['aa▁aaaa', 'b▕x▏bbb', 'cc▔cccc']);
    });
});

describe('T101 opacity', () => {
    test('blends a box and what is in it, as a group, with what is behind', async () => {
        const { lines, get } = await show(<>
            <Text style={{ color: '#fff' }}>abcdef</Text>
            <Box style={{ ...at(1, 0, 4, 1), backgroundColor: '#f00', opacity: 0.25 }}>
                <Box style={{ ...at(1, 0, 2, 1), backgroundColor: '#00f' }}>
                    <Text style={{ color: '#0f0' }}>x</Text>
                </Box>
            </Box>
        </>);
        expect(lines).toEqual(['abxdef']);
        const [onRed, onBlue] = [red, blue].map(color => mixColors(page, color, 0.25));
        expect(get(1)).toMatchObject({ fg: mixColors(white, red, 0.25), bg: onRed });
        // The red box does not show through the blue one, since the group is painted, then blended
        expect(get(2)).toMatchObject({ fg: mixColors(page, 0x00ff00, 0.25), bg: onBlue });
        expect(get(3)).toMatchObject({ fg: mixColors(white, blue, 0.25), bg: onBlue });
        expect(get(5)).toMatchObject({ fg: white, bg: DefaultColor });
    });

    test('nested opacities multiply', async () => {
        const { get } = await show(
            <Box style={{ opacity: 0.5 }}><Box style={{ opacity: 0.5 }}>
                <Box style={{ width: 10, height: 20, backgroundColor: '#f00' }}/>
            </Box></Box>);
        expect(get(0).bg).toBe(mixColors(page, mixColors(page, red, 0.5), 0.5));
    });

    test('0 shows nothing, and takes the same room', async () => {
        const { lines, get } = await show(<>
            <Text style={{ color: '#fff' }}>ab</Text>
            <Box style={{ ...at(0, 0, 2, 1), ...border, backgroundColor: '#f00', opacity: 0 }}><Text>x</Text></Box>
            <Text style={{ color: '#fff' }}>c<Text style={{ opacity: 0 }}>hidden</Text>d</Text>
            <Text style={{ opacity: 0 }}>hidden</Text>
            <Text>e</Text>
        </>);
        expect(lines).toEqual(['ab', 'c      d', '', 'e']);
        expect([get(0).fg, get(0).bg]).toEqual([white, DefaultColor]);
    });

    test('fades text and its underline on the default background, also in a span', async () => {
        const text = (opacity: number) => ({ color: '#fff', opacity, textDecorationLine: 'underline',
                                             textDecorationColor: '#f00' });
        const { lines, get } = await show(<>
            <Text style={text(0.5)}>a</Text>
            <Text style={text(1)}>b<Text style={{ opacity: 0.5 }}>c<Text style={{ opacity: 0.5 }}>d</Text></Text></Text>
        </>);
        expect(lines).toEqual(['a', 'bcd']);
        const half = { fg: mixColors(page, white, 0.5), underline: mixColors(page, red, 0.5), bg: DefaultColor };
        expect(get(0)).toMatchObject(half);
        expect([0, 1, 2].map(x => get(x, 1).fg)).toEqual([white, half.fg, mixColors(page, white, 0.25)]);
        expect(get(1, 1)).toMatchObject(half);
    });

    test('fades a box in a faded span', async () => {
        const { get } = await show(<Text>a<Text style={{ opacity: 0.5 }}>
            <Box style={{ width: 10, height: 20, backgroundColor: '#f00', opacity: 0.5 }}/>
        </Text></Text>);
        expect(get(1).bg).toBe(mixColors(page, red, 0.25));
    });

    test('fades a popup, and the outlines in it', async () => {
        const { lines, get } = await show(<>
            <Text style={{ color: '#fff' }}>abcdef</Text>
            <Box layer="popup" style={{ ...at(1, 0, 3, 3), backgroundColor: '#f00', opacity: 0.5 }}>
                <Box style={{ ...at(1, 1, 1, 1), outlineWidth: 1, outlineStyle: 'tight', outlineColor: '#00f' }}/>
            </Box>
        </>);
        expect(lines).toEqual(['ab▁def', ' ▕ ▏', '  ▔']);
        expect(get(2)).toMatchObject({ fg: mixColors(page, blue, 0.5), bg: mixColors(page, red, 0.5) });
        expect(get(1).fg).toBe(mixColors(white, red, 0.5));
    });

    test('a character drawn over half of a wide one removes the other half', async () => {
        const { lines } = await show(<>
            <Text>日本語</Text>
            <Box style={{ ...at(1, 0, 5, 1), backgroundColor: '#f00', opacity: 0.5 }}><Text>x</Text></Box>
        </>);
        expect(lines).toEqual([' x本語']);
    });
});

const border: HostStyle = Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap(side =>
    [[`border${side}Width`, 1], [`border${side}Style`, 'solid'], [`border${side}Color`, '#fff']]));

/** Places a box at a cell of its parent or of the screen, with a size in cells. */
function at(x: number, y: number, width: number, height: number): HostStyle {
    return { position: 'absolute', left: x * 10, top: y * 20, width: width * 10, height: height * 20 };
}

/** Renders on a page of color `page` and returns the screen's lines, without the empty ones at the
 *  end, and its cells. */
async function show(children: ReactNode, options: { background?: string } = {}) {
    let buffer: CellBuffer | undefined;
    const t = await renderForTest(<Box>{children}</Box>, { columns: 16, rows: 6, background: '#102030', ...options,
                                                          onFrame: frame => buffer = frame.buffer });
    t.app.exit();
    return { lines: t.screen().split('\n'), get: (x: number, y = 0) => buffer!.get(x, y)! };
}
