// @vitest-environment node
import { describe, expect, test } from 'vitest';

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

    test('an outline takes no room and draws braille dots on the blank cells of the box\'s edges, adding dots to '
         + 'braille already there and leaving other text', async () => {
        const outline = { outlineStyle: 'dotted', outlineWidth: 1, outlineColor: 'white' };
        const t = await renderForTest(
            <Box style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <Box style={{ ...outline, paddingLeft: 10, paddingRight: 10 }}><Text>Save</Text></Box>
                <Box style={{ ...outline, width: 60, height: 60 }}><Text>ab</Text></Box>
                <Box style={{ ...outline, outlineStyle: 'none', paddingLeft: 10, paddingRight: 10 }}>
                    <Text>N</Text>
                </Box>
                <Box style={outline}><Text>⠐x</Text></Box>
            </Box>);
        expect(t.screen()).toBe([
            '⡇Save⢸ab⠉⠉⠉⢹ N ⡗x',
            '      ⡇    ⢸',
            '      ⣇⣀⣀⣀⣀⣸',
        ].join('\n'));
    });

    test('a 1px separator between texts gets a row of its own and is drawn as a line', async () => {
        const t = await renderForTest(
            <Box style={{ width: 80 }}>
                <Text>above</Text>
                <Box style={{ height: 1, backgroundColor: 'gray' }}/>
                <Text>below</Text>
            </Box>);
        expect(t.lines().slice(0, 3)).toEqual(['above', '────────', 'below']);
    });
});
