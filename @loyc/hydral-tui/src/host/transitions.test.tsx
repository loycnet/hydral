import { holdValue } from '@loyc/hydral';
import type { StyleProperties } from '@loyc/hydral/css';
import { c, e, initUi, m } from '@loyc/hydral/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import type { CellBuffer } from '../cells/buffer.js';
import { tuiHead } from '../widgets/head.js';
import { renderTui } from './session.js';
import { renderForTest } from './testing.js';

beforeAll(() => initUi({ heads: tuiHead }));
afterEach(() => { vi.useRealTimers(); });

/** Renders with fake timers into frames, which `getCell` reads. */
async function start(element: React.ReactNode) {
    vi.useFakeTimers();
    let buffer: CellBuffer | undefined, frames = 0;
    const app = await renderTui(element, {
        columns: 20, rows: 3, background: '#000000', query: false, focusFirst: false,
        onFrame: frame => { buffer = frame.buffer; frames++; },
    });
    return {
        app,
        getFrames: () => frames,
        getCell(x: number, y = 0) {
            app.flush();
            return buffer!.cells[y * buffer!.width + x];
        },
        advance: (time: number) => vi.advanceTimersByTimeAsync(time),
    };
}

const transition = 'background-color 200ms linear, color 200ms linear, width 200ms linear';
const show = (style: StyleProperties) =>
    <c.FlexCol><c.FlexCol style={{ transition, ...style }}>ab</c.FlexCol></c.FlexCol>;
const showOff = () => show({ width: 50, backgroundColor: '#000000', color: '#000000' });
const showOn = () => show({ width: 100, backgroundColor: '#c8c8c8', color: '#646464' });
const gray = (value: number) => value * 0x010101;

describe('T84 transitions in the terminal', () => {
    test('change colors and sizes gradually, also of bare text, then stop painting', async () => {
        const { app, getCell, advance, getFrames } = await start(showOff());
        app.render(showOn());
        expect(getCell(0)).toMatchObject({ bg: 0, fg: 0 });
        await advance(125); // Frames come every 60 ms
        expect(getCell(0)).toMatchObject({ bg: gray(120), fg: gray(60) });
        expect([getCell(7).bg, getCell(8).bg]).toEqual([gray(120), getCell(19).bg]);
        await advance(200);
        expect(getCell(9)).toMatchObject({ bg: gray(200) });
        expect(getCell(0)).toMatchObject({ bg: gray(200), fg: gray(100) });
        const frames = getFrames();
        await advance(1000);
        expect(getFrames()).toBe(frames);
        app.exit();
    });

    test('change at once with `animate: false` or 16 colors', async () => {
        const show = (width: number) => <c.FlexRow style={{ gap: 0 }}><c.Div style={{ width, transition }}/>x</c.FlexRow>;
        for (const [animate, options, isAtOnce] of [
            [false, {}, true], [undefined, { colors: 16 }, true], [undefined, {}, false],
        ] as const) {
            const { app, lines } = await renderForTest(show(0), { ...options, animate });
            app.render(show(100));
            expect(lines()[0]).toBe(isAtOnce ? '          x' : 'x');
            app.exit();
        }
    });

    test('end when their node or the app goes away', async () => {
        const { app, advance } = await start(<c.FlexCol key="a">{showOff()}</c.FlexCol>);
        app.render(<c.FlexCol key="a">{showOn()}</c.FlexCol>);
        app.render(<m.Span key="b">gone</m.Span>);
        await advance(300);
        expect(app.getLines()[0]).toBe('gone');
        app.render(showOff());
        app.render(showOn());
        app.exit();
        expect(vi.getTimerCount()).toBe(0);
    });

    test('a Switch fades to its new color', async () => {
        const isOn = holdValue(false);
        const { app, getCell, advance } = await start(<e.Switch value={isOn}/>);
        const x = app.getLines()[0].indexOf('●');
        const before = getCell(x).bg;
        app.feed(`\x1b[<0;${x + 1};1M\x1b[<0;${x + 1};1m`);
        await advance(70);
        const during = getCell(x).bg;
        await advance(300);
        const after = getCell(x).bg;
        expect(isOn.get()).toBe(true);
        expect(new Set([before, during, after]).size).toBe(3);
        app.exit();
    });
});
