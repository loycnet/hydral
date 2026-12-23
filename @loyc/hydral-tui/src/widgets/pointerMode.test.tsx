// @vitest-environment node
import { holdValue } from '@loyc/hydral';
import type { ReactNode } from 'react';
import { c, e, initUi, m } from '@loyc/hydral/react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import { Attr } from '../cells/buffer.js';
import type { PointerControl } from '../host/pointerMode.js';
import type { TuiFrame } from '../host/session.js';
import { renderForTest as renderTerminal, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

beforeAll(() => initUi({ heads: tuiHead }));

const terminals: TestTerminal[] = [];

afterEach(() => {
    for (const terminal of terminals.splice(0))
        terminal.app.exit();
});

describe('T103 pointer mode with widgets', () => {
    test('a widget is a stop if it takes the focus, if the app gave it pointer handlers or pointerTarget, or if '
         + 'keys cannot do what the pointer does with it; pointerTarget={false} removes it', async () => {
        let control: PointerControl | undefined;
        const t = await renderForTest(
            <c.FlexRow gap={10}>
                <m.Span>|</m.Span>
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
        expect(names).toEqual(['B', 'C', 'T', 'S', 'D', 'K', 'C2']);
    });

    test('editors pass pointerTarget to their Field', async () => {
        let control: PointerControl | undefined;
        const t = await renderForTest(<c.FlexCol>
            <m.Span>Top</m.Span>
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

    test('down from a text field visits each field of a form in order, up comes back, and right along a '
         + 'ButtonBar visits each button', async () => {
        const t = await renderForTest(<c.FlexCol gap={10}>
            <e.TextBox label="Name" value={holdValue('Tank 7')} autoFocus/>
            <e.TextBox label="Access code" value={holdValue('hunter2')} isPassword/>
            <e.NumberBox label="Volume" value={holdValue(1.5)}
                         atEnd={<e.Select label="Unit" labelPlacement="none" value={holdValue('L')}
                                          options={['L', 'm³']}/>}/>
            <e.Stepper label="Inlets" value={holdValue(2)}/>
            <e.CheckBox label="Heated" labelAfter value={holdValue(false)}/>
            <e.Switch label="Alarms" value={holdValue(true)}/>
            <e.Select label="Fluid" value={holdValue('water')} options={['water', 'oil']}/>
            <c.ButtonBar><m.Button>Save</m.Button><m.Button>Revert</m.Button><m.Button>Help</m.Button></c.ButtonBar>
        </c.FlexCol>, { columns: 60, rows: 20 });
        // Names what the pointer is on: the label of a field's row, or the button in the ButtonBar
        const visit = async (key: string, count: number) => {
            const seen: string[] = [];
            for (let i = 0; i < count; i++) {
                await t.press(key);
                const [x, y] = t.pointerCell(), line = t.lines()[y];
                const end = line.indexOf('│', x);
                seen.push(line.includes('│')
                    ? line.slice(line.lastIndexOf('│', x) + 1, end < 0 ? undefined : end).replace(/[▏▕]/g, '').trim()
                    : line.match(/\w+( \w+)*/)![0]);
            }
            return seen;
        };
        await t.press('F8');
        expect(t.pointerCell()).toEqual([t.lines()[0].indexOf('Tank 7') + 6, 0]); // on the caret
        const down = ['Access code', 'Volume', 'Inlets', 'Heated', 'Alarms', 'Fluid', 'Help'];
        expect(await visit('ArrowDown', 7)).toEqual(down);
        expect(await visit('ArrowUp', 7))
            .toEqual(['Fluid', 'Alarms', 'Heated', 'Inlets', 'Volume', 'Access code', 'Name']);
        expect(await visit('ArrowDown', 7)).toEqual(down);
        expect(await visit('ArrowLeft', 2)).toEqual(['Revert', 'Save']);
        expect(await visit('ArrowRight', 2)).toEqual(['Revert', 'Help']);
    });

    test('an arrow scrolls a stop out of view into view and lands on it', async () => {
        const t = await renderForTest(
            <c.Scroller style={{ height: 80 }}>
                {Array.from({ length: 6 }, (_, i) =>
                    <m.Button key={i} style={{ marginBottom: 40 }}>{`Button ${i + 1}`}</m.Button>)}
            </c.Scroller>,
            { columns: 20, rows: 4 });
        const seen: string[] = [];
        await t.press('F8');
        for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']) {
            await t.press(key);
            seen.push(t.lines()[t.pointerCell()[1]].match(/Button \d/)![0]);
        }
        expect(seen).toEqual(['Button 2', 'Button 3', 'Button 4', 'Button 3', 'Button 2']);
    });

    test("an arrow that scrolls a stop into view keeps the Scroller's scrollPadding clear", async () => {
        const t = await renderForTest(
            <c.Scroller style={{ height: 100 }}>
                {Array.from({ length: 6 }, (_, i) =>
                    <m.Button key={i} style={{ marginBottom: 40 }}>{`Button ${i + 1}`}</m.Button>)}
            </c.Scroller>,
            { columns: 20, rows: 5 });
        await t.press('F8', 'ArrowDown', 'ArrowDown'); // Button 3 starts in row 6, beyond the last row
        expect(t.pointerCell()[1]).toBe(2);
        expect(t.lines()[2]).toContain('Button 3');
    });

    test('an arrow shows the start of a stop too big for the room inside the scrollPadding, and lands on it',
         async () => {
        const land = async (height: number) => {
            const y = holdValue(0);
            const t = await renderForTest(
                <c.Scroller style={{ height: 100 }} scrollY={y}>
                    <m.Button>First</m.Button>
                    <m.Button style={{ marginTop: 200, height }}>Tall</m.Button>
                    <m.Span style={{ height: 200 }}>End</m.Span>
                </c.Scroller>, { columns: 20, rows: 5 });
            await t.press('F8', 'ArrowDown');
            return [y.get() / 20, t.pointerCell()[1], t.lines()[2].includes('Tall')];
        };
        // Tall starts in row 11, 3 rows tall (then 8, taller than the viewport), and ends up starting
        // in row 2; the pointer lands in its middle row, or in its first if the middle is out of view
        expect(await land(60)).toEqual([9, 3, true]);
        expect(await land(160)).toEqual([9, 2, true]);
    });

    test('Regression_2026_12_pointer_mode_keeps_a_scroll_landing_when_the_arrow_release_arrives_together',
         async () => {
        const t = await renderForTest(
            <c.Scroller style={{ height: 80 }}>
                <m.Button autoFocus>First</m.Button>
                <m.Button style={{ marginTop: 120 }}>Second</m.Button>
                <m.Span style={{ height: 80 }}>End</m.Span>
            </c.Scroller>, { columns: 20, rows: 4 });
        await t.press('F8');
        await t.type('\x1b[B\x1b[1;1:3B');
        expect(t.lines()[t.pointerCell()[1]]).toContain('Second');
    });

    test('Regression_2026_12_pointer_mode_arrow_scrolls_the_Scroller_not_what_is_under_the_pointer', async () => {
        const value = holdValue(5);
        const t = await renderForTest(
            <c.Scroller style={{ height: 60 }}>
                <e.NumberBox label="Count" value={value} autoFocus/>
                {Array.from({ length: 5 }, (_, i) => <m.Span key={i}>{`line ${i + 1}`}</m.Span>)}
            </c.Scroller>,
            { columns: 30, rows: 3 });
        await t.press('F8', 'ArrowDown');
        expect([value.get(), t.lines()[0]]).toEqual([5, expect.stringMatching(/^line 1/)]);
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

/** Renders in a test terminal, which exits after the test, and can find the cell that shows
 *  pointer mode's pointer (in reverse video, as "Esc/F1" at the top right is). */
async function renderForTest(element: ReactNode, options: Parameters<typeof renderTerminal>[1] = {}) {
    let frame: TuiFrame | undefined;
    const terminal = await renderTerminal(element, { ...options, onFrame: f => frame = f });
    terminals.push(terminal);
    return Object.assign(terminal, {
        pointerCell(): [number, number] {
            terminal.lines();
            const { buffer } = frame!;
            const index = buffer.cells.findIndex((cell, i) =>
                cell.attrs & Attr.Inverse && (i >= buffer.width || i < buffer.width - 'Esc/F1'.length));
            return [index % buffer.width, Math.floor(index / buffer.width)];
        },
    });
}
