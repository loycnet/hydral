// @vitest-environment node
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { TestTerminal } from '../host/testing.js';

// The renderer of drawings loads once per process, so each test imports the head anew

let terminal: TestTerminal | undefined;

beforeEach(() => vi.resetModules());

afterEach(() => {
    terminal?.app.exit();
    vi.doUnmock('@resvg/resvg-wasm');
    vi.restoreAllMocks();
});

describe('the renderer of m.Svg', () => {
    test('loads when there is something to draw, and then the drawing appears', async () => {
        const { makeElement, renderForTest, isRasterizerLoaded, loadRasterizer } = await importHead();
        const t = terminal = await renderForTest(makeElement(false));
        expect([t.screen(), isRasterizerLoaded()]).toEqual(['  text\n\nbelow', false]);
        t.app.render(makeElement(true));
        expect(t.screen()).toBe('  text\n\nbelow');
        await loadRasterizer();
        await t.settle();
        expect(t.screen()).toBe('▌ text\n▌\nbelow');
    });

    test('if it cannot load, drawings show only their text, after one warning', async () => {
        vi.doMock('@resvg/resvg-wasm', () => ({ initWasm: () => Promise.reject(new Error('No such file')) }));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { makeElement, renderForTest, loadRasterizer } = await importHead();
        const t = terminal = await renderForTest(makeElement(true));
        await loadRasterizer();
        await t.settle();
        t.app.render(makeElement(true, '#00ff00'));
        expect(t.screen()).toBe('  text\n\nbelow');
        expect(warn.mock.calls).toEqual([
            ['@loyc/hydral-tui: m.Svg draws nothing, since its renderer could not load: No such file'],
        ]);
    });

    test('works if the app has loaded it already', async () => {
        const { makeElement, renderForTest, loadRasterizer } = await importHead();
        const { loadResvg } = await import('../cells/resvg.js');
        await loadResvg();
        const t = terminal = await renderForTest(makeElement(true));
        await loadRasterizer();
        await t.settle();
        expect(t.lines()[0]).toBe('▌ text');
    });

    test('a drawing that it cannot draw stays blank, after a warning', async () => {
        vi.doMock('@resvg/resvg-wasm', () => ({
            initWasm: () => Promise.resolve(),
            Resvg: class {
                constructor() {
                    throw new Error('Too hard');
                }
            },
        }));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { makeElement, renderForTest, loadRasterizer } = await importHead();
        const t = terminal = await renderForTest(makeElement(true));
        await loadRasterizer();
        await t.settle();
        expect(t.screen()).toBe('  text\n\nbelow');
        expect(warn.mock.calls).toEqual([['@loyc/hydral-tui: could not draw an m.Svg: Too hard']]);
    });
});

/** Imports the head, and makes a function for an element with a drawing: a text, and maybe a bar. */
async function importHead() {
    const { c, initUi, m, s } = await import('@loyc/hydral/react');
    const { tuiHead } = await import('./head.js');
    const { renderForTest } = await import('../host/testing.js');
    const { isRasterizerLoaded, loadRasterizer } = await import('../cells/rasterizer.js');
    initUi({ heads: tuiHead });
    const makeElement = (hasBar: boolean, fill = '#ff0000'): ReactNode => (
        <c.FlexCol gap={0}>
            <m.Svg width={100} height={40}>
                {hasBar && <s.Rect width={5} height={40} fill={fill}/>}
                <s.Text x={20} y={15}>text</s.Text>
            </m.Svg>
            <m.Span>below</m.Span>
        </c.FlexCol>
    );
    return { makeElement, renderForTest, isRasterizerLoaded, loadRasterizer };
}
