import { holdValue } from '@loyc/hydral';
import { e, initUi, m } from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { TuiBrowserHost } from './TuiBrowserHost.js';
import { tuiHead } from '../widgets/head.js';
import { TuiSession } from '../host/session.js';

beforeAll(() => initUi({ heads: tuiHead }));
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('TuiBrowserHost', () => {
    test('draws the screen as rows of styled runs, sized to the content when inline', async () => {
        await renderHost(<m.Span style={{ color: '#ff0000', fontWeight: 'bold' }}>Hi 世界</m.Span>);
        const run = screen.getByText('Hi 世界');
        expect([getRows(), run.style.color, run.style.fontWeight, run.style.width])
            .toEqual([['Hi 世界'], 'rgb(255, 0, 0)', 'bold', '7ch']);
    });

    test('sends keys and pasted text to the focused widget', async () => {
        const name = holdValue('');
        const terminal = await renderHost(<e.TextBox label="Name" value={name}/>);
        fireEvent.focus(terminal);
        for (const key of ['a', 'b', 'Backspace'])
            await actAndPaint(() => fireEvent.keyDown(terminal, { key }));
        await actAndPaint(() => fireEvent.paste(terminal, { clipboardData: { getData: () => 'cd' } }));
        expect([name.get(), getRows()[0]]).toEqual(['acd', expect.stringMatching(/^Name +acd *$/)]);
    });

    test('leaves the keys of the browser alone, and Ctrl+M leaves the terminal', async () => {
        const terminal = await renderHost(<e.TextBox label="Name" value={holdValue('')}/>);
        terminal.focus();
        // fireEvent returns false if the event's default was prevented
        const isLeftAlone = (key: string, modifiers = {}) => fireEvent.keyDown(terminal, { key, ...modifiers });
        expect([isLeftAlone('F5'), isLeftAlone('r', { ctrlKey: true }), isLeftAlone('v', { ctrlKey: true }),
                isLeftAlone('ArrowLeft', { altKey: true }), isLeftAlone('I', { ctrlKey: true, shiftKey: true })])
            .toEqual([true, true, true, true, true]);
        expect([isLeftAlone('x'), isLeftAlone('ArrowLeft'), isLeftAlone('i', { ctrlKey: true })])
            .toEqual([false, false, false]);
        expect(document.activeElement).toBe(terminal);
        fireEvent.keyDown(terminal, { key: 'm', ctrlKey: true });
        expect(document.activeElement).not.toBe(terminal);
    });

    test('turns clicks into mouse input at the cell under the pointer', async () => {
        const onClick = vi.fn();
        const terminal = await renderHost(<><m.Span>{'Above\n'}</m.Span><m.Button onClick={onClick}>Go</m.Button></>);
        const rows = getRows(), y = rows.findIndex(row => row.includes('Go')), x = rows[y].indexOf('Go');
        // jsdom has no active pointer to capture
        terminal.setPointerCapture = () => {};
        // jsdom does no layout, so make each cell 10 by 20 pixels
        terminal.getBoundingClientRect = () => new DOMRect(5, 7, 40 * 10, rows.length * 20);
        for (const [type, at] of [['pointerDown', y - 1], ['pointerUp', y - 1], ['pointerDown', y], ['pointerUp', y]] as const) {
            await actAndPaint(() => fireEvent[type](terminal, { button: 0, clientX: 5 + x * 10 + 5, clientY: 7 + at * 20 + 5 }));
            if (at === y - 1)
                expect(onClick).not.toHaveBeenCalled();
        }
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('uses the current frame height for wheel input after startup', async () => {
        const terminal = await renderHost(<m.Span>{'one\ntwo\nthree'}</m.Span>);
        terminal.focus();
        terminal.getBoundingClientRect = () => new DOMRect(5, 7, 400, 60);
        const dispatch = vi.spyOn(TuiSession.prototype, 'dispatchInput');
        await actAndPaint(() => fireEvent.wheel(terminal, { clientX: 20, clientY: 57, deltaY: 1 }));
        expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'mouse', action: 'wheel', y: 2 }));
    });

    test('reports reentering the cell where the pointer left', async () => {
        const terminal = await renderHost(<m.Span>Hi</m.Span>);
        terminal.getBoundingClientRect = () => new DOMRect(0, 0, 400, 20);
        const dispatch = vi.spyOn(TuiSession.prototype, 'dispatchInput');
        fireEvent.pointerMove(terminal, { clientX: 5, clientY: 5 });
        fireEvent.pointerLeave(terminal);
        fireEvent.pointerMove(terminal, { clientX: 5, clientY: 5 });
        expect(dispatch.mock.calls.map(([input]) => input.type === 'mouse' ? input.x : undefined))
            .toEqual([0, -1, 0]);
    });

    test('applies changes to focusFirst', async () => {
        const field = <e.TextBox label="Name" value={holdValue('')}/>;
        const host = await renderHost(field, element => element);
        const terminal = screen.getByRole('application');
        fireEvent.focus(terminal);
        expect(host.container.querySelector('[aria-hidden]')).not.toBeNull();
        await actAndPaint(() => host.rerender(
            <TuiBrowserHost inline columns={40} focusFirst={false}>{field}</TuiBrowserHost>));
        await vi.waitFor(() => expect(host.container.querySelector('[aria-hidden]')).toBeNull());
    });

    test('shows new children, and exits when it unmounts', async () => {
        const host = await renderHost(<m.Span>one</m.Span>, element => element);
        await actAndPaint(() => host.rerender(<TuiBrowserHost inline columns={40}><m.Span>two</m.Span></TuiBrowserHost>));
        expect(getRows()).toEqual(['two']);
        host.unmount();
        expect(screen.queryByRole('application')).toBeNull();
    });
});

/** Renders `children` in an inline terminal of 40 columns; returns its element, or with `pick`,
 *  what `render` returned. */
async function renderHost(children: React.ReactNode): Promise<HTMLElement>;
async function renderHost<T>(children: React.ReactNode, pick: (host: ReturnType<typeof render>) => T): Promise<T>;
async function renderHost(children: React.ReactNode, pick?: (host: ReturnType<typeof render>) => unknown) {
    const host = render(<TuiBrowserHost inline columns={40}>{children}</TuiBrowserHost>);
    // The layout engine loads asynchronously
    await vi.waitFor(async () => {
        await actAndPaint(() => {});
        expect(getRows().join('')).not.toBe('');
    });
    return pick ? pick(host) : screen.getByRole('application');
}

/** Does something, then waits for the frame that the session schedules after it. */
async function actAndPaint(action: () => void) {
    await act(async () => {
        action();
        await new Promise(resolve => setTimeout(resolve, 5));
    });
}

function getRows(): string[] {
    return [...screen.getByRole('application').querySelectorAll('[data-row]')].map(row => row.textContent!.trimEnd());
}
