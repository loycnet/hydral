import { holdValue } from '@loyc/hydral';
import { c, e, m } from '@loyc/hydral/react';
import { describe, expect, test } from 'vitest';

import type { Driver } from './driver.js';

export function describeLayout(d: Driver) {
    describe('T43 layout', () => {
        test('Draggable scales each axis and reports completion', async () => {
            const x = holdValue(10), y = holdValue(0), events: string[] = [];
            await d.render(<m.Draggable xValue={x} yValue={y} xPerPixel={2} yPerPixel={() => -1}
                                        onStartDrag={() => events.push('start')}
                                        onStopDrag={cancelled => events.push(`stop ${cancelled}`)}>
                <m.Span>Handle</m.Span>
            </m.Draggable>);
            await drag(d, 'Handle', 30, 20);
            expect([x.get(), y.get(), events]).toEqual([70, -20, ['start', 'stop false']]);
        });

        test('short gestures click and cancelled drags restore the value', async () => {
            const x = holdValue(10), stops: boolean[] = [];
            let clicks = 0;
            await d.render(<m.Draggable xValue={x} keyStep={10} hasMovedEnough={dx => Math.abs(dx) > 15}
                                        onClick={() => clicks++} onStopDrag={cancelled => stops.push(cancelled)}>
                <m.Span>Handle</m.Span>
            </m.Draggable>);
            await drag(d, 'Handle', 10);
            expect([x.get(), clicks]).toEqual([10, 1]);
            await drag(d, 'Handle', 30, 0, () => expect(x.get()).toBe(40));
            expect([x.get(), stops, clicks]).toEqual([10, [true], 1]);
        });

        test('SplitPane resizes the configured pane', async () => {
            const size = holdValue(200);
            await d.render(<c.FlexCol style={{ height: 100 }}>
                <c.SplitPane left={{ size }}><m.Span>Tree</m.Span><m.Span>Details</m.Span></c.SplitPane>
            </c.FlexCol>);
            await drag(d, '│', 30);
            expect(size.get()).toBe(230);
            expect(d.text()).toContain('Details');
        });

        test('SplitPane respects minimum sizes', async () => {
            const size = holdValue(200);
            await d.render(<c.FlexCol style={{ height: 100 }}>
                <c.SplitPane right={{ size, minSize: 185 }}><m.Span>Main</m.Span><m.Span>Side</m.Span></c.SplitPane>
            </c.FlexCol>);
            if (d.terminal)
                await d.press('Tab');
            for (const expected of [190, 185]) {
                if (d.kind === 'native')
                    await drag(d, '│', 10);
                else if (d.dom)
                    d.dom.fireEvent.keyDown(d.dom.screen.getByRole('separator'), { key: 'ArrowRight' });
                else
                    await d.press('ArrowRight');
                expect(size.get()).toBe(expected);
            }
        });

        test('the last pane pressed is the one the separator resizes', async () => {
            const left = holdValue(300), right = holdValue(400);
            await d.render(<c.FlexCol style={{ height: 100, width: 500 }}>
                <c.SplitPane left={{ size: left }} right={{ size: right }}>
                    <m.Span>Chat</m.Span><m.Span>Sidebar</m.Span>
                </c.SplitPane>
            </c.FlexCol>);
            for (const [label, dx] of [['Chat', 10], ['Sidebar', -10]] as const) {
                if (d.dom) {
                    const { fireEvent, screen } = d.dom;
                    const down = d.kind === 'native' ? fireEvent.mouseDown : fireEvent.pointerDown;
                    down(screen.getByText(label), { button: 0, buttons: 1 });
                } else if (d.terminal)
                    await d.terminal.click(dx > 0 ? 1 : 48, 0);
                await drag(d, '│', dx);
            }
            expect([left.get(), right.get()]).toEqual([310, 410]);
        });

        test('Scroller displays its content and adornments', async () => {
            await d.render(<c.FlexCol style={{ height: 200 }}>
                <c.Scroller adornments={[
                    { at: 'top-left', content: <m.Span>Diagram</m.Span> },
                    { at: 'bottom-right', content: <m.HScrollBar/> },
                    { at: 'right-bottom', content: <m.VScrollBar/> },
                ]}><m.Span>Content</m.Span></c.Scroller>
            </c.FlexCol>);
            expect(d.text()).toContain('Diagram');
            expect(d.text()).toContain('Content');
        });

        test('stumpy scroll bars provide both directions', async () => {
            await d.render(<c.FlexCol style={{ height: 200 }}>
                <c.Scroller scrollBars="stumpy">
                    {Array.from({ length: 30 }, (_, i) => <m.Span key={i}>Content {i}</m.Span>)}
                </c.Scroller>
            </c.FlexCol>);
            if (d.dom)
                expect(d.dom.screen.getAllByRole('scrollbar')).toHaveLength(2);
            else
                expect(d.text()).toMatch(/◀.*▶▼/);
        });

        test('GroupBox, Separator and Expander show a section that opens and closes', async () => {
            await d.render(<c.GroupBox title="Pump">
                <e.TextBox label="Model" value={holdValue('X')}/>
                <m.Separator/>
                <c.Expander title="Advanced"><m.Span>Details</m.Span></c.Expander>
            </c.GroupBox>);
            expect(d.text()).toContain('Pump');
            expect(d.text()).not.toContain('Details');
            await d.click('Advanced');
            expect(d.text()).toContain('Details');
            await d.click('Advanced');
            // MUI unmounts the details after the Accordion finishes closing.
            if (d.dom)
                await d.dom.waitFor(() => expect(d.text()).not.toContain('Details'));
            else
                expect(d.text()).not.toContain('Details');
        });
    });
}

async function drag(d: Driver, label: string, dx: number, dy = 0, beforeCancel?: () => void) {
    if (d.terminal) {
        const t = d.terminal, lines = t.lines();
        const y = lines.findIndex(line => line.includes(label));
        if (y < 0)
            throw new Error(t.screen());
        const x = lines[y].indexOf(label);
        await t.mouse('down', x, y);
        await t.mouse('move', x + dx / 10, y + dy / 20, 0);
        if (beforeCancel) {
            beforeCancel();
            await t.press('Escape');
        }
        await t.mouse('up', x + dx / 10, y + dy / 20);
    } else if (d.dom) {
        const { fireEvent: fire, screen } = d.dom;
        const native = d.kind === 'native';
        const handle = label === '│' ? screen.getByRole(native ? 'slider' : 'separator') : screen.getByText(label);
        const start = { buttons: 1, button: 0, clientX: 100, clientY: 100 };
        const end = { buttons: 1, clientX: 100 + dx, clientY: 100 + dy };
        if (native) {
            fire.mouseDown(handle, start);
            fire.mouseMove(handle, end);
            if (beforeCancel) {
                beforeCancel();
                fire.dragStart(handle);
            }
            fire.mouseUp(handle);
        } else {
            fire.pointerDown(handle, start);
            fire.pointerMove(handle, end);
            if (beforeCancel) {
                beforeCancel();
                fire.keyDown(handle, { key: 'Escape' });
            }
            fire.pointerUp(handle);
        }
    }
}
