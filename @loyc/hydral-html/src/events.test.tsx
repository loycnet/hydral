import { holdValue } from '@loyc/hydral';
import { c, e, initUi, m } from '@loyc/hydral/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { htmlHead } from './head.js';

// Widget events (`ElementEventProps` in the core) on the HTML head's widget roots

describe('T60 widget events in the HTML head', () => {
    let log: string[];
    beforeEach(() => {
        initUi({ heads: htmlHead });
        log = [];
    });
    afterEach(cleanup);

    test('capture handlers run outside-in, then bubbling handlers inside-out, until stopped', () => {
        const { rerender } = render(<Nested/>);
        fireEvent.pointerDown(screen.getByRole('button'));
        expect(log).toEqual(['row capture', 'button capture', 'button', 'row']);

        log = [];
        rerender(<Nested stopInButton/>);
        fireEvent.pointerDown(screen.getByRole('button'));
        expect(log).toEqual(['row capture', 'button capture', 'button']);

        function Nested({ stopInButton = false }) {
            return (
                <c.FlexRow onPointerDownCapture={() => log.push('row capture')} onPointerDown={() => log.push('row')}>
                    <m.Button onPointerDownCapture={() => log.push('button capture')} onPointerDown={ev => {
                        log.push('button');
                        if (stopInButton)
                            ev.stopPropagation();
                    }}>OK</m.Button>
                </c.FlexRow>
            );
        }
    });

    test('touch events list every finger', () => {
        render(<c.FlexRow onTouchStart={ev => log.push(`${ev.touches.length} ${ev.changedTouches[0].identifier}`)}>
            <span>Map</span>
        </c.FlexRow>);
        const first = { identifier: 1, clientX: 0 }, second = { identifier: 2, clientX: 9 };
        fireEvent.touchStart(screen.getByText('Map'), { touches: [first, second], changedTouches: [second] });
        expect(log).toEqual(['2 2']);
    });

    test('Button passes the click event to onClick once, after its htmlButton handler', () => {
        render(<m.Button htmlButton={{ onClick: () => log.push('html') }}
                         onClick={ev => log.push(`click ${ev?.clientX}`)}>OK</m.Button>);
        fireEvent.click(screen.getByRole('button'), { clientX: 12 });
        expect(log).toEqual(['html', 'click 12']);
    });

    test('focus events bubble from an editor\'s control to the editor\'s handlers', () => {
        render(<e.TextBox label="Name" value={holdValue('a')} onFocus={() => log.push('focus')}
                          onBlur={() => log.push('blur')} onKeyDown={ev => log.push(`key ${ev.key}`)}/>);
        const input = screen.getByRole('textbox');
        fireEvent.focus(input);
        fireEvent.keyDown(input, { key: 'x' });
        fireEvent.blur(input);
        expect(log).toEqual(['focus', 'key x', 'blur']);
    });

    test('a Draggable runs the user\'s pointer handlers and still drags; its onClick stays semantic', () => {
        const x = holdValue(0);
        render(<m.Draggable xValue={x} onPointerDown={ev => log.push(`down ${ev.button}`)}
                            onPointerUp={() => log.push('up')}
                            onClick={(...args: unknown[]) => log.push(`click ${args.length}`)}>
            drag me
        </m.Draggable>);
        const root = screen.getByText('drag me');
        fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 0 });
        fireEvent.pointerMove(root, { pointerId: 1, clientX: 30 });
        fireEvent.pointerUp(root, { pointerId: 1, clientX: 30 });
        fireEvent.click(root);
        expect(x.get()).toBe(30);
        expect(log).toEqual(['down 0', 'up']);

        // preventDefault() cancels the widget's own handling: the drag
        cleanup();
        render(<m.Draggable xValue={x} onPointerDown={ev => ev.preventDefault()}>drag me</m.Draggable>);
        const other = screen.getByText('drag me');
        fireEvent.pointerDown(other, { button: 0, pointerId: 2, clientX: 0 });
        fireEvent.pointerMove(other, { pointerId: 2, clientX: 30 });
        expect(x.get()).toBe(30);
    });

    test('a ContextMenu stays closed when the user\'s onContextMenu prevents the default', () => {
        const { rerender } = render(<Menu prevent/>);
        fireEvent.contextMenu(screen.getByText('target'), { clientX: 5, clientY: 5 });
        expect(log).toEqual(['context']);
        expect(screen.queryByRole('menu')).toBeNull();

        rerender(<Menu prevent={false}/>);
        fireEvent.contextMenu(screen.getByText('target'), { clientX: 5, clientY: 5 });
        expect(screen.getByRole('menu')).toBeTruthy();

        function Menu({ prevent }: { prevent: boolean }) {
            return (
                <m.ContextMenu items={[{ label: 'Copy', run: () => {} }]} onContextMenu={ev => {
                    log.push('context');
                    if (prevent)
                        ev.preventDefault();
                }}>
                    <span>target</span>
                </m.ContextMenu>
            );
        }
    });

    test('Regression_2026_12_3: context menu escape-hatch handlers survive without widget handlers', () => {
        render(<m.ContextMenu items={[{ label: 'Copy' }]} htmlDiv={{
            onContextMenuCapture: () => log.push('capture'),
            onContextMenu: ev => {
                log.push('bubble');
                ev.preventDefault();
            },
        }}>target</m.ContextMenu>);
        fireEvent.contextMenu(screen.getByText('target'));
        expect(log).toEqual(['capture', 'bubble']);
        expect(screen.queryByRole('menu')).toBeNull();
    });

    test('Regression_2026_12_2: long presses suppress touch clicks and allow later keyboard activation', () => {
        vi.useFakeTimers();
        try {
            render(<m.Button onContextMenu={ev =>
                log.push(`context ${ev.button} ${ev.clientX} ${ev.pointerType} ${ev.pointerId}`)}
                             onClick={() => log.push('click')}>OK</m.Button>);
            const button = screen.getByRole('button');
            touch(button, 'pointerdown', 20);
            vi.advanceTimersByTime(499);
            expect(log).toEqual([]);
            vi.advanceTimersByTime(1);
            touch(button, 'pointerup', 20);
            fireEvent.click(button, { detail: 1 });
            expect(log).toEqual(['context 2 20 touch 7']);
            fireEvent.contextMenu(button, { button: 2, clientX: 3 });
            expect(log).toEqual(['context 2 20 touch 7', 'context 2 3 mouse 1']);

            log = [];
            touch(button, 'pointerdown', 20);
            vi.advanceTimersByTime(500);
            touch(button, 'pointerup', 20);
            fireEvent.click(button, { detail: 0 }); // Keyboards activate without pointerdown
            expect(log).toEqual(['context 2 20 touch 7', 'click']);

            log = [];
            touch(button, 'pointerdown', 20);
            touch(button, 'pointermove', 31);
            vi.advanceTimersByTime(600);
            touch(button, 'pointerup', 31);
            fireEvent.click(button);
            expect(log).toEqual(['click']);
        } finally {
            vi.useRealTimers();
        }

        function touch(target: Element, type: string, clientX: number) {
            const event = Object.assign(new Event(type, { bubbles: true }),
                                        { pointerType: 'touch', pointerId: 7, isPrimary: true, clientX, clientY: 5 });
            fireEvent(target, event);
        }
    });
});
