// @vitest-environment node
import { holdValue } from '@loyc/hydral';
import { c, e, initUi, m, s, type DrawingHandle } from '@loyc/hydral/react';
import { createRef, type ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import { Box, Text } from '../host/components.js';
import { renderForTest as renderTerminal, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

beforeAll(() => {
    initUi({ heads: tuiHead });
});

const terminals: TestTerminal[] = [];
afterEach(() => {
    for (const t of terminals.splice(0))
        t.app.exit();
});

/** Renders in a test terminal, which exits after the test. */
async function renderForTest(...args: Parameters<typeof renderTerminal>): Promise<TestTerminal> {
    const t = await renderTerminal(...args);
    terminals.push(t);
    return t;
}

/** Texts saying "line 1", "line 2"... */
function makeLines(count: number): ReactNode[] {
    return Array.from({ length: count }, (_, i) => <Text key={i}>{`line ${i + 1}`}</Text>);
}

/** Turns the mouse wheel over a cell: notches down (right, with `sideways`), or up if negative. */
async function turnWheel(t: TestTerminal, x: number, y: number, notches: number, sideways = false) {
    for (let i = 0; i < Math.abs(notches); i++)
        t.app.feed(`\x1b[<${64 + (notches > 0 ? 1 : 0) + (sideways ? 4 : 0)};${x + 1};${y + 1}M`);
    await t.settle();
}

/** Presses the main button at one cell, moves to another and releases it there. */
async function drag(t: TestTerminal, from: [number, number], to: [number, number]) {
    await t.mouse('down', ...from);
    await t.mouse('move', ...to, 0);
    await t.mouse('up', ...to);
}

/** A Scroller of `count` lines in a column 5 rows tall, in a terminal 20 columns wide. */
async function renderScroller(count: number, props: Partial<Parameters<typeof c.Scroller>[0]> = {},
                              before?: ReactNode, after?: ReactNode) {
    return renderForTest(
        <c.FlexCol style={{ height: 100 }}>
            <c.Scroller {...props}>{before}{makeLines(count)}{after}</c.Scroller>
        </c.FlexCol>, { columns: 20, rows: 6 });
}

describe('T70 Scroller and scroll bars', () => {
    test('shows a vertical scroll bar while the content overflows, with a thumb in eighths of a cell', async () => {
        const t = await renderScroller(10);
        // 5 rows of 10 visible: the thumb is half of the 3-row track, 1.5 rows (█, then ▄ for the
        // track's lower half under the thumb's color)
        expect(t.screen()).toBe([
            'line 1             ▲',
            'line 2             █',
            'line 3             ▄',
            'line 4             │',
            'line 5             ▼',
        ].join('\n'));
        const fits = await renderScroller(3);
        expect(fits.screen()).toBe('line 1\nline 2\nline 3');
    });

    test('the wheel scrolls 3 rows per notch, up to the end, and sideways with Shift', async () => {
        const y = holdValue(0);
        const t = await renderScroller(10, { scrollY: y });
        await turnWheel(t, 2, 1, 1);
        expect(t.lines()[0]).toBe('line 4             ▲');
        expect(y.get()).toBe(60);
        // The thumb moved 0.9 rows: ▁ at the bottom of its first cell, ▅ at the top of its last
        expect(t.lines().slice(1, 4).map(line => line.slice(-1))).toEqual(['▁', '█', '▅']);
        await turnWheel(t, 2, 1, 2);
        expect(t.lines()[0]).toBe('line 6             ▲');
        expect(y.get()).toBe(100);
        await turnWheel(t, 2, 1, -1);
        expect(y.get()).toBe(40);

        const wide = await renderForTest(
            <c.FlexCol style={{ height: 40 }}>
                <c.Scroller><Text style={{ whiteSpace: 'nowrap' }}>{'0123456789'.repeat(4)}</Text></c.Scroller>
            </c.FlexCol>, { columns: 20, rows: 3 });
        expect(wide.lines()[0]).toBe('01234567890123456789');
        expect(wide.lines()[1]).toMatch(/^◀█+▄? *─*▶$/);
        await turnWheel(wide, 2, 0, 1, true);
        expect(wide.lines()[0]).toBe('34567890123456789012');
    });

    test('the platform scroll bar scrolls with keys, its arrows, its track and its thumb', async () => {
        const y = holdValue(0);
        const t = await renderForTest(
            <c.FlexCol style={{ height: 200 }}><c.Scroller scrollY={y}>{makeLines(40)}</c.Scroller></c.FlexCol>,
            { columns: 20, rows: 10 });
        // The bar is the only widget in the Tab order
        await t.press('Tab', 'ArrowDown');
        expect(y.get()).toBe(40);
        await t.press('PageDown');
        expect(y.get()).toBe(220); // 40 + 90% of 200px, in whole rows
        await t.press('End');
        expect(y.get()).toBe(600);
        await t.press('Home');
        expect(y.get()).toBe(0);
        // ▼ scrolls 2 rows (40px); ▲ scrolls back
        await t.click(19, 9);
        expect(y.get()).toBe(40);
        await t.click(19, 0);
        expect(y.get()).toBe(0);
        // A click on the track below the thumb scrolls by a page
        await t.click(19, 7);
        expect(y.get()).toBe(180);
        expect(t.lines()[0]).toBe('line 10            ▲');
        // Dragging the thumb (8 rows of track for 40 lines: 2 rows long, 6 to travel for 30 rows
        // of content) one row down scrolls 5 rows
        await t.press('Home');
        expect(t.lines().slice(1, 4).map(line => line.slice(-1))).toEqual(['█', '█', '│']);
        await drag(t, [19, 1], [19, 2]);
        expect(y.get()).toBe(100);
        expect(t.lines()[0]).toBe('line 6             ▲');
    });

    test('with nothing focused, arrows, PageUp, PageDown, Home and End scroll the outermost Scroller', async () => {
        const y = holdValue(0), inner = holdValue(0);
        const t = await renderScroller(10, { scrollY: y },
                                       <c.FlexCol style={{ height: 40 }}>
                                           <c.Scroller scrollY={inner}>{makeLines(5)}</c.Scroller>
                                       </c.FlexCol>);
        await t.press('ArrowDown');
        expect([y.get(), inner.get()]).toEqual([40, 0]);
        await t.press('PageUp');
        expect(y.get()).toBe(0);
        await t.press('End');
        expect(y.get()).toBe(160);
        await t.press('Home', 'PageDown');
        expect(y.get()).toBe(80); // 90% of the view's 4 rows
    });

    test('Regression_2026_12_27: unfocused keys skip a ListBox and scroll the page', async () => {
        const y = holdValue(0), value = holdValue('a');
        // Keep the ListBox nearer the root than the page's Scroller.
        const page = Array.from({ length: 4 }).reduce<ReactNode>(child => <Box>{child}</Box>,
            <Box style={{ height: 100 }}>
                <c.Scroller scrollY={y} scrollBars="none">{makeLines(10)}</c.Scroller>
            </Box>);
        const t = await renderForTest(<Box>
            <e.ListBox labelPlacement="none" value={value} options={['a', 'b']}/>
            {page}
        </Box>, { columns: 20, rows: 10 });
        await t.press('ArrowDown');
        expect([value.get(), y.get()]).toEqual(['a', 40]);
    });

    test('keys that the focused widget does not use scroll, and focus scrolls into view', async () => {
        const y = holdValue(0);
        const t = await renderScroller(10, { scrollY: y }, <m.Button>Top</m.Button>, <m.Button>Bottom</m.Button>);
        await t.press('Tab'); // the Top button
        await t.press('ArrowDown');
        expect(y.get()).toBe(40);
        await t.press('ArrowUp', 'ArrowUp');
        expect(y.get()).toBe(0);
        // Tab to the Bottom button, 11 rows below the top, which the Scroller brings into view
        await t.press('Tab');
        expect(y.get()).toBe(140);
        expect(t.lines()[4]).toMatch(/^ Bottom ▏/);
        await t.press('Shift+Tab');
        expect(y.get()).toBe(0);
    });

    test('scrolling the focus into view keeps clear the scrollPadding (2 rows, 2 columns by default), but never '
         + 'scrolls past the content\'s ends', async () => {
        // Rows: Top 0, lines 1-10, Middle 11, lines 12-21, End 22, in a viewport 5 rows tall
        const page = <>{makeLines(10)}<m.Button>Middle</m.Button>{makeLines(10)}<m.Button>End</m.Button></>;
        const visitWith = async (style: Parameters<typeof c.Scroller>[0]['style']) => {
            const y = holdValue(0), seen: number[] = [];
            const t = await renderScroller(0, { scrollY: y, style }, <m.Button>Top</m.Button>, page);
            for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab']) {
                await t.press(key);
                seen.push(y.get() / 20);
            }
            return seen;
        };
        // Middle ends 2 rows from the bottom, then 2 rows from the top; End stops at the last row
        expect(await visitWith(undefined)).toEqual([0, 9, 18, 9]);
        expect(await visitWith({ scrollPadding: 0 })).toEqual([0, 7, 18, 11]);
        expect(await visitWith({ scrollPadding: 'auto' })).toEqual([0, 7, 18, 11]);
        expect(await visitWith({ scrollPaddingTop: 0, scrollPaddingBottom: 40 })).toEqual([0, 9, 18, 11]);
        expect(await visitWith({ scrollPadding: '20%' })).toEqual([0, 8, 18, 10]); // of 100px: 1 row
    });

    test('a focused node too big for the room inside the scrollPadding shows its start; a small viewport '
         + 'keeps a row clear of the padding', async () => {
        const reveal = async (height: number, node: ReactNode) => {
            const y = holdValue(0);
            const t = await renderForTest(
                <c.FlexCol style={{ height }}>
                    <c.Scroller scrollY={y}>{makeLines(10)}{node}{makeLines(10)}</c.Scroller>
                </c.FlexCol>, { columns: 20, rows: 6 });
            await t.press('Tab');
            return y.get() / 20;
        };
        expect(await reveal(100, <m.Button style={{ height: 120 }}>Tall</m.Button>)).toBe(8);
        // 3 rows: each side's padding shrinks to 1 row
        expect(await reveal(60, <m.Button>Button</m.Button>)).toBe(9);
    });

    test('follows its scrollY holder; direction="vertical" wraps text at the viewport\'s width', async () => {
        const y = holdValue(40);
        const t = await renderScroller(10, { scrollY: y });
        expect(t.lines()[0]).toBe('line 3             ▲');
        const narrow = await renderForTest(
            <c.FlexCol style={{ height: 40 }}>
                <c.Scroller direction="vertical"><Text>one two three four five</Text></c.Scroller>
            </c.FlexCol>, { columns: 10, rows: 3 });
        // The scroll bar takes a column, so "three four" no longer fits in a row
        expect(narrow.screen()).toBe('one two  ▲\nthree    ▼');
        await turnWheel(narrow, 0, 0, 1);
        expect(narrow.screen()).toBe('three    ▲\nfour five▼');
    });

    test('stumpy scroll bars are adornments at the bottom right corner, with scroll room', async () => {
        const t = await renderForTest(
            <c.FlexCol style={{ height: 200 }}><c.Scroller scrollBars="stumpy">{makeLines(30)}</c.Scroller></c.FlexCol>,
            { columns: 20, rows: 10 });
        expect(t.lines().slice(6)).toEqual([
            'line 7             ▲',
            'line 8             █',
            'line 9             │',
            'line 10        ◀──▶▼',
        ]);
        // The content scrolls a row further than its lines, so the last line clears the HScrollBar;
        // several turns of the wheel in one read add up
        await turnWheel(t, 2, 1, 20);
        expect(t.lines().slice(8)).toEqual(['line 30            █', '               ◀──▶▼']);
    });
});

describe('T71 SplitPane and Draggable', () => {
    function renderSplit(props: Partial<Parameters<typeof c.SplitPane>[0]>) {
        return renderForTest(
            <c.FlexCol style={{ height: 60 }}>
                <c.SplitPane {...props}>{[<Text key={0}>Left</Text>, <Text key={1}>Right</Text>]}</c.SplitPane>
            </c.FlexCol>, { columns: 20, rows: 3 });
    }

    test('the separator is a line that the mouse drags by whole cells and arrow keys move 10px', async () => {
        const t = await renderSplit({ left: { size: 50 } });
        expect(t.screen()).toBe('Left │Right\n     │\n     │');
        await drag(t, [5, 1], [8, 1]);
        expect(t.lines()[0]).toBe('Left    │Right');
        await t.press('Tab', 'ArrowLeft', 'ArrowLeft');
        expect(t.lines()[0]).toBe('Left  │Right');
        // A holder that the caller controls gets the size
        const size = holdValue(50);
        const held = await renderSplit({ left: { size } });
        await drag(held, [5, 1], [8, 1]);
        expect(size.get()).toBe(80);
    });

    test('a vertical split has a ─ separator; minimum sizes limit it', async () => {
        const size = holdValue(20);
        const t = await renderForTest(
            <c.FlexCol style={{ height: 100 }}>
                <c.SplitPane top={{ size, minSize: 20 }}>
                    {[<Text key={0}>Top</Text>, <Text key={1}>Bottom</Text>]}
                </c.SplitPane>
            </c.FlexCol>, { columns: 10, rows: 5 });
        expect(t.screen()).toBe('Top\n──────────\nBottom');
        await t.press('Tab', 'ArrowDown');
        expect(size.get()).toBe(30);
        await t.press('ArrowUp', 'ArrowUp');
        expect(size.get()).toBe(20);
    });

    test('a Draggable changes its values by the distance dragged; Escape cancels while it has the focus', async () => {
        const x = holdValue(0), y = holdValue(0);
        const stops: boolean[] = [];
        const t = await renderForTest(<m.Draggable xValue={x} yValue={y} keyStep={10}
                                                   onStopDrag={cancelled => stops.push(cancelled)}>
            <Text>[]</Text>
        </m.Draggable>);
        await drag(t, [0, 0], [3, 2]);
        expect([x.get(), y.get()]).toEqual([30, 40]);
        await t.mouse('down', 0, 0);
        await t.mouse('move', 5, 0, 0);
        expect(x.get()).toBe(80);
        await t.press('Escape');
        expect([x.get(), y.get()]).toEqual([30, 40]);
        await t.mouse('up', 5, 0);
        expect(stops).toEqual([false, true]);
        await t.press('ArrowRight', 'ArrowUp');
        expect([x.get(), y.get()]).toEqual([40, 30]);
    });
});

describe('T72 GroupBox, Expander, Separator and Svg', () => {
    test('a GroupBox is a frame with its title in the top border', async () => {
        const t = await renderForTest(
            <c.FlexCol style={{ width: 160 }}>
                <c.GroupBox title="Tank"><Text>Volume</Text><Text>Level</Text></c.GroupBox>
                <c.GroupBox><Text>No title</Text></c.GroupBox>
            </c.FlexCol>);
        // The FlexCol's 8px gap lets the two frames share a row, where their borders join. The
        // title has a no-break space on each side.
        expect(t.screen().replaceAll(String.fromCharCode(0xa0), ' ')).toBe([
            '┌─ Tank ───────┐',
            '│Volume        │',
            '│Level         │',
            '├──────────────┤',
            '│No title      │',
            '└──────────────┘',
        ].join('\n'));
    });

    test('an Expander\'s header toggles its children with a click, Enter and Space', async () => {
        const t = await renderForTest(<c.Expander title="Details"><Text>Hidden</Text></c.Expander>);
        expect(t.screen()).toBe('▸ Details');
        await t.click(3, 0);
        expect(t.screen()).toBe('▾ Details\n  Hidden');
        await t.press('Enter');
        expect(t.screen()).toBe('▸ Details');
        await t.press('Space');
        expect(t.screen()).toBe('▾ Details\n  Hidden');
        const open = holdValue(false);
        const held = await renderForTest(<c.Expander title="Details" open={open}><Text>Hidden</Text></c.Expander>);
        await held.press('Tab', 'Enter');
        expect(open.get()).toBe(true);
    });

    test('a Separator is a line across a column or down a row', async () => {
        const t = await renderForTest(
            <c.FlexCol style={{ width: 80 }}>
                <Text>above</Text>
                <m.Separator/>
                <c.FlexRow><Text>a</Text><m.Separator/><Text>b</Text></c.FlexRow>
            </c.FlexCol>);
        expect(t.screen()).toBe('above\n────────\na │b');
    });

    test('m.Svg shows its fallback instead, in as much room as that needs', async () => {
        const t = await renderForTest(
            <c.FlexRow><m.Svg width={100} height={60} fallback={<m.Span>▁▃▅▇</m.Span>}/><m.Span>trend</m.Span></c.FlexRow>);
        expect(t.screen()).toBe('▁▃▅▇ trend');
    });

    test('m.Svg takes its size but draws nothing yet, and its ref finds nothing', async () => {
        const drawing = createRef<DrawingHandle>();
        const t = await renderForTest(
            <c.FlexCol style={{ gap: 0 }}>
                <m.Svg ref={drawing} width={100} height={60} viewBox="0 0 100 60">
                    <s.Circle cx={50} cy={30} r={20} fill="red"/>
                </m.Svg>
                <Text>below</Text>
            </c.FlexCol>);
        expect(t.screen()).toBe('\n\n\nbelow');
        expect(drawing.current?.hitTest(50, 30)).toBeUndefined();
        expect(drawing.current?.getScreenCTM()).toBeNull();
    });
});
