// @vitest-environment node
import { holdValue } from '@loyc/hydra';
import { c, e, initUi, m } from '@loyc/hydra/react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import type { PointerControl } from '../host/pointerMode.js';
import { renderForTest as renderTerminal, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

beforeAll(() => initUi({ heads: tuiHead }));

const terminals: TestTerminal[] = [];

afterEach(() => {
    for (const terminal of terminals.splice(0))
        terminal.app.exit();
});

describe('T103 pointer mode with widgets', () => {
    test('a widget is a stop if the app gave it pointer handlers or pointerTarget, or if keys cannot do what '
         + 'the pointer does with it; Hydra\'s own handlers do not count, and pointerTarget={false} removes it',
         async () => {
        let control: PointerControl | undefined;
        const t = await renderForTest(
            <c.FlexRow gap={10}>
                <m.Button>B</m.Button>
                <c.Div onClick={() => {}}>C</c.Div>
                <c.Div pointerTarget>T</c.Div>
                <c.Div onClick={() => {}} pointerTarget={false}>F</c.Div>
                <m.Span onPointerEnter={() => {}}>S</m.Span>
                <m.Draggable>D</m.Draggable>
                <m.Draggable keyStep={10}>K</m.Draggable>
                <m.Draggable keyStep={10} onClick={() => {}}>C2</m.Draggable>
            </c.FlexRow>,
            { pointerMode: { onKey: (_, pointer) => {
                control = pointer;
                return false;
            } } });
        await t.press('F8', 'x');
        control!.moveTo(0, 10);
        const names: string[] = [];
        for (let stop = control!.findStop('right'); stop; stop = control!.findStop('right')) {
            names.push(t.lines()[0].slice(stop.node.x, stop.node.x + stop.node.width).trim());
            control!.moveTo(stop.x, stop.y);
        }
        expect(names).toEqual(['C', 'T', 'S', 'D', 'C2']);
    });

    test('editors pass pointerTarget to their Field', async () => {
        let control: PointerControl | undefined;
        const t = await renderForTest(<c.FlexCol>
            <e.TextBox label="No" value={holdValue('')} onClick={() => {}} pointerTarget={false}/>
            <e.TextBox label="Yes" value={holdValue('')} pointerTarget/>
        </c.FlexCol>, { pointerMode: { onKey: (_, pointer) => {
            control = pointer;
            return false;
        } } });
        await t.press('F8', 'x');
        control!.moveTo(300, 0);
        const stop = control!.findStop('down');
        expect(t.lines()[stop!.node.y]).toMatch(/^Yes/);
        control!.moveTo(stop!.x, stop!.y);
        expect(control!.findStop('down')).toBeUndefined();
    });

    test('an arrow with no stop that way scrolls the Scroller under the pointer by one row', async () => {
        const t = await renderForTest(
            <c.Scroller style={{ height: 80 }}>
                {Array.from({ length: 10 }, (_, i) => <m.Span key={i}>{`line ${i + 1}`}</m.Span>)}
            </c.Scroller>,
            { columns: 20, rows: 4 });
        await t.press('F8', 'ArrowDown');
        expect(t.lines()[0]).toMatch(/^line 2/);
        await t.press('ArrowUp');
        expect(t.lines()[0]).toMatch(/^line 1/);
    });

    test('Regression_2026_12_pointer_mode_escape_cancels_a_pointer_only_Draggable', async () => {
        const value = holdValue(0);
        const t = await renderForTest(
            <m.Draggable xValue={value} style={{ position: 'absolute', left: 250, top: 200, width: 100, height: 20 }}>
                Drag
            </m.Draggable>);
        await t.press('F8', 'Alt+ArrowRight', 'Shift+ArrowRight');
        expect(value.get()).toBe(10);
        await t.press('Escape');
        expect(value.get()).toBe(0);
    });

    test('Regression_2026_12_pointer_mode_context_menu_opens_at_the_pointer', async () => {
        const t = await renderForTest(
            <m.ContextMenu items={[{ label: 'Context command', run: () => {} }]}
                           style={{ position: 'absolute', left: 100, top: 100, width: 400, height: 200 }}>
                <m.Span>Area</m.Span>
            </m.ContextMenu>);
        await t.press('F8', 'Shift+ArrowRight', 'Shift+ArrowRight', 'ContextMenu');
        expect(t.lines().findIndex(line => line.includes('Context command'))).toBe(11);
    });

    test('Regression_2026_12_pointer_mode_hover_after_wheel_uses_the_visible_row', async () => {
        const log: number[] = [];
        const t = await renderForTest(
            <c.Scroller style={{ height: 80 }}>
                {Array.from({ length: 10 }, (_, i) =>
                    <c.Div key={i} onPointerEnter={() => log.push(i + 1)} style={{ height: 20 }}>
                        {`row ${i + 1}`}
                    </c.Div>)}
            </c.Scroller>,
            { columns: 20, rows: 4 });
        await t.press('F8', '=');
        await new Promise(resolve => setTimeout(resolve, 400));
        expect(log).toEqual([6]);
    });
});

/** Renders in a test terminal, which exits after the test. */
async function renderForTest(...args: Parameters<typeof renderTerminal>): Promise<TestTerminal> {
    const terminal = await renderTerminal(...args);
    terminals.push(terminal);
    return terminal;
}
