// @vitest-environment node
import type { ElementPointerEvent } from '@loyc/hydral/react';
import { LongPressMs } from '@loyc/hydral/impl';
import { Terminal } from '@xterm/headless';
import { useLayoutEffect, useRef, useState } from 'react';
import { describe, expect, test, vi } from 'vitest';

import { Box, Text } from './components.js';
import type { HostNode, HostProps } from './nodes.js';
import { renderForTest } from './testing.js';
import { renderTui, useTuiSession, type TerminalReadable, type TuiApp, type TuiFrame } from './session.js';
import { TextInput } from './TextInput.js';

/** A one-row box of text that records the events it gets as "Name:pointerType" or "Name". */
function Recorder(p: HostProps & { name: string; log: string[]; width?: number }) {
    const record = (event: string) => (e: Partial<ElementPointerEvent>) =>
        p.log.push(`${p.name}.${event}` + (e.pointerType !== undefined ? ':' + e.pointerType : ''));
    const { name, log, width, ...props } = p;
    return (
        <Box style={{ width: (width ?? 10) * 10, height: 20 }} onPointerEnter={record('enter')}
             onPointerLeave={record('leave')} onContextMenu={record('menu')} onFocus={record('focus')}
             onBlur={record('blur')} {...props}>
            <Text>{name}</Text>
        </Box>
    );
}

describe('T64 the session', () => {
    test('Regression_2026_12_12: keyboard hover replaces mouse hover inside the same field', async () => {
        const log: string[] = [];
        const t = await renderForTest(<Recorder name="a" log={log} tabIndex={0} autoFocus/>);
        await t.mouse('move', 0, 0, -1);
        await t.press('F1');
        expect(log).toEqual(['a.focus', 'a.enter:mouse', 'a.leave:mouse', 'a.enter:']);
        t.app.exit();
    });

    test('Regression_2026_12_13: aligned text hits the span at its painted position', async () => {
        for (const textAlign of ['center', 'right']) {
            let clicks = 0;
            const t = await renderForTest(<Text style={{ width: 100, textAlign }}>
                A<Text onClick={() => clicks++}>B</Text>
            </Text>);
            await t.click(textAlign === 'center' ? 5 : 9, 0);
            expect(clicks).toBe(1);
            t.app.exit();
        }
    });

    test('Regression_2026_12_14: layers paint and hit test in z-index order', async () => {
        const clicks: string[] = [];
        const t = await renderForTest(<Box>
            <Box layer="popup" style={{ zIndex: 2 }} onClick={() => clicks.push('high')}><Text>high</Text></Box>
            <Box layer="popup" style={{ zIndex: 1 }} onClick={() => clicks.push('low')}><Text>low</Text></Box>
        </Box>);
        expect(t.lines()[0]).toBe('high');
        await t.click(0, 0);
        expect(clicks).toEqual(['high']);
        t.app.exit();
    });

    test('Regression_2026_12_15: hiding a focused node blurs it before more keys arrive', async () => {
        const log: string[] = [];
        const show = (hidden: boolean) => <Box style={{ display: hidden ? 'none' : 'flex' }}>
            <Recorder name="a" log={log} tabIndex={0} autoFocus onKeyDown={() => log.push('key')}/>
        </Box>;
        const t = await renderForTest(show(false));
        t.app.render(show(true));
        await t.settle();
        await t.type('x');
        expect(log).toEqual(['a.focus', 'a.blur']);
        t.app.exit();
    });

    test('Regression_2026_12_16: removed nodes release pointer capture', async () => {
        const log: string[] = [];
        const t = await renderForTest(<Box onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
                                           onPointerMove={() => log.push('old')}><Text>old</Text></Box>);
        await t.mouse('down', 0, 0);
        t.app.render(<Box key="new" onPointerMove={() => log.push('new')}><Text>new</Text></Box>);
        await t.settle();
        await t.mouse('move', 0, 0, 0);
        expect(log).toEqual(['new']);
        t.app.exit();
    });

    test.each([false, true])('unfocused keys use the nearest visible default target in the active layer '
                            + '(modal: %s)', async modal => {
        const keys: string[] = [];
        const t = await renderForTest(<Box>
            {renderTargets('page')}
            {modal && <Box layer="modal">{renderTargets('modal')}</Box>}
        </Box>);
        await t.press('ArrowDown');
        expect(keys).toEqual([modal ? 'modal' : 'page']);
        t.app.exit();

        function renderTargets(name: string) {
            return <Box>
                <Box defaultKeyTarget style={{ display: 'none' }} onKeyDown={() => keys.push('hidden')}/>
                <Box defaultKeyTarget layer="popup" onKeyDown={() => keys.push('popup')}/>
                <Box><Box defaultKeyTarget onKeyDown={() => keys.push('deep')}/></Box>
                <Box defaultKeyTarget onKeyDown={() => keys.push(name)}/>
            </Box>;
        }
    });

    test('the first node in the Tab order takes the focus when one appears, unless autoFocus took it', async () => {
        for (const inline of [false, true]) {
            const log: string[] = [];
            const show = (autoFocus: boolean) => <Box>
                <Recorder name="a" log={log} tabIndex={0}/>
                <Recorder name="b" log={log} tabIndex={0} autoFocus={autoFocus}/>
            </Box>;
            // Nothing is focusable at first (as while lazy widgets load), then a and b appear
            const t = await renderForTest(<Text>loading</Text>, { focusFirst: true, inline });
            t.app.render(show(false));
            await t.settle();
            // Once something has had the focus, the session no longer focuses the first node
            await t.click(30, 0);
            t.app.render(<Box key="again">{show(false)}</Box>);
            await t.settle();
            expect(log).toEqual(['a.focus', 'a.blur']);
            t.app.exit();

            log.length = 0;
            const u = await renderForTest(show(true), { focusFirst: true, inline });
            expect(log).toEqual(['b.focus']);
            u.app.exit();
        }
    });

    test('Regression_2026_12_17: positive tab indices precede zero in ascending order', async () => {
        const log: string[] = [];
        const t = await renderForTest(<Box>
            <Recorder name="zero" log={log} tabIndex={0}/>
            <Recorder name="two" log={log} tabIndex={2}/>
            <Recorder name="one" log={log} tabIndex={1}/>
        </Box>);
        await t.press('Tab', 'Tab', 'Tab');
        expect(log.filter(entry => entry.endsWith('.focus'))).toEqual(['one.focus', 'two.focus', 'zero.focus']);
        t.app.exit();
    });

    test('Regression_2026_12_18: a scrolled-out text input hides the terminal cursor', async () => {
        const show = (scrollTop: number) => <Box style={{ height: 20, overflow: 'hidden' }} scrollTop={scrollTop}>
            <TextInput value="abc" autoFocus style={{ height: 20 }}/>
            <Text>next</Text>
        </Box>;
        const t = await renderForTest(show(0));
        t.app.render(show(20));
        await t.settle();
        expect(t.output.slice(t.output.lastIndexOf('\x1b[?2026h'))).toContain('\x1b[?25l');
        t.app.exit();
    });

    test('Regression_2026_12_20: Ctrl+C during startup leaves the terminal restored', async () => {
        let onData: ((data: string | Uint8Array) => void) | undefined;
        let output = '';
        const rawModes: boolean[] = [];
        const input: TerminalReadable = {
            isTTY: true,
            setRawMode: mode => rawModes.push(mode),
            on: (_, listener) => { onData = listener; },
            removeListener: () => { onData = undefined; },
        };
        const app = await renderTui(<Text>ready</Text>, {
            input, queryTimeout: 30,
            output: { write: data => {
                output += data;
                if (data.includes('\x1b[c'))
                    setImmediate(() => onData?.('\x03'));
            } },
        });
        expect(rawModes).toEqual([true, false]);
        expect(output).not.toContain('\x1b[?1049h');
        app.exit();
    });

    test('Tab and Shift+Tab move the focus through focusable nodes in tree order; a click focuses', async () => {
        const log: string[] = [];
        const t = await renderForTest(<Box>
            <Recorder name="a" log={log} tabIndex={0}/>
            <Recorder name="b" log={log}/>
            <Recorder name="c" log={log} tabIndex={0}/>
        </Box>, { columns: 20, rows: 5 });
        await t.press('Tab', 'Tab', 'Shift+Tab');
        await t.click(0, 2);
        await t.click(0, 1);
        // (Clicks that nothing handles also hover, which this test ignores)
        expect(log.filter(entry => /focus|blur/.test(entry))).toEqual(
            ['a.focus', 'a.blur', 'c.focus', 'c.blur', 'a.focus', 'a.blur', 'c.focus', 'c.blur']);
    });

    test('mouse movement hovers (pointerType mouse); without it, a click that nothing handles hovers until '
         + 'the next click', async () => {
        const log: string[] = [];
        const t = await renderForTest(<Box>
            <Recorder name="a" log={log}/>
            <Recorder name="b" log={log} onClick={() => log.push('b.click')}/>
        </Box>, { columns: 20, rows: 5 });
        await t.click(0, 0);
        await t.click(0, 1);
        expect(log).toEqual(['a.enter:', 'a.leave:', 'b.click']);
        log.length = 0;
        await t.mouse('move', 0, 0, -1);
        await t.mouse('move', 0, 1, -1);
        await t.click(0, 0);
        expect(log).toEqual(['a.enter:mouse', 'a.leave:mouse', 'b.enter:mouse', 'b.leave:mouse', 'a.enter:mouse']);
    });

    test('a right click or a long press asks for a context menu; a long press nobody prevents also hovers '
         + 'until the button is released', async () => {
        const log: string[] = [];
        const t = await renderForTest(<Recorder name="a" log={log}/>, { columns: 20, rows: 5 });
        await t.click(0, 0, 2);
        expect(log).toEqual(['a.menu:mouse']);
        log.length = 0;
        await t.mouse('down', 0, 0);
        await new Promise(resolve => setTimeout(resolve, LongPressMs + 50));
        await t.mouse('up', 0, 0);
        expect(log).toEqual(['a.menu:mouse', 'a.enter:', 'a.leave:']);
    });

    test('F1, Ctrl+H and Alt+H hover the focused node; Shift+F10 asks it for a context menu, as no pointing '
         + 'device would (pointerType \'\', pointerId -1)', async () => {
        const log: string[] = [];
        let pointerId = 0;
        const t = await renderForTest(
            <Recorder name="a" log={log} tabIndex={0} autoFocus onContextMenuCapture={e => pointerId = e.pointerId}/>,
            { columns: 20, rows: 5 });
        await t.press('F1', 'F1', 'Ctrl+H', 'Alt+H', 'Shift+F10');
        expect(log).toEqual(['a.focus', 'a.enter:', 'a.leave:', 'a.enter:', 'a.leave:', 'a.menu:']);
        expect(pointerId).toBe(-1);
    });

    test('Ctrl+C exits unless a widget uses it', async () => {
        const t = await renderForTest(<Box tabIndex={0} autoFocus onKeyDown={e => {
            if (e.key === 'c' && e.ctrlKey && !keepRunning.done) {
                e.preventDefault();
                keepRunning.done = true;
            }
        }}><Text>x</Text></Box>);
        const keepRunning = { done: false };
        let exited = false;
        void t.app.exited.then(() => exited = true);
        await t.press('Ctrl+C');
        expect(exited).toBe(false);
        await t.press('Ctrl+C');
        await new Promise(resolve => setImmediate(resolve));
        expect(exited).toBe(true);
        expect(t.output).toContain('\x1b[?1049l');
    });

    test('pointer capture sends the pointer\'s events to the node that captured it', async () => {
        const moves: string[] = [];
        const t = await renderForTest(<Box style={{ flexDirection: 'row' }}>
            <Box style={{ width: 50 }} onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
                 onPointerMove={e => moves.push('a ' + e.clientX)}><Text>a</Text></Box>
            <Box style={{ width: 50 }} onPointerMove={e => moves.push('b ' + e.clientX)}><Text>b</Text></Box>
        </Box>, { columns: 20, rows: 3 });
        await t.mouse('down', 0, 0);
        await t.mouse('move', 7, 0, 0);
        await t.mouse('up', 7, 0);
        await t.mouse('move', 7, 0, -1);
        expect(moves).toEqual(['a 75', 'b 75']);
    });

    test('Escape closes the overlay opened last, and the focus returns to where it was', async () => {
        function Overlays() {
            const { session } = useTuiSession();
            const [open, setOpen] = useState(2);
            const node = useRef<HostNode>(null);
            useLayoutEffect(() => {
                if (open === 0)
                    return;
                return session.openOverlay({ getNode: () => node.current, close: () => setOpen(o => o - 1) });
            }, [open > 0]);
            return <Box>
                <Box tabIndex={0} autoFocus><Text>page</Text></Box>
                {open > 0 && <Box ref={node} layer="popup" style={{ position: 'absolute', left: 50, top: 40 }}>
                    <Box tabIndex={0} autoFocus><Text>{'popup ' + open}</Text></Box>
                </Box>}
            </Box>;
        }
        const t = await renderForTest(<Overlays/>, { columns: 20, rows: 4 });
        expect(t.lines()[2]).toBe('     popup 2');
        await t.press('Escape');
        expect(t.lines()[2]).toBe('     popup 1');
    });

    test('inline mode draws below the prompt in as many rows as the content needs, scrolling the screen to '
         + 'grow, and leaves its last frame above the cursor', async () => {
        // xterm.js plays the terminal, and answers the session's queries (the cursor's position)
        const terminal = new Terminal({ cols: 12, rows: 5, allowProposedApi: true });
        let written = Promise.resolve();
        const write = (data: string) => written = written.then(() => new Promise(resolve => terminal.write(data, resolve)));
        const listeners = new Set<(data: string) => void>();
        terminal.onData(data => {
            for (const listener of listeners)
                listener(data);
        });
        await write('one\r\ntwo\r\n$ demo\r\n');
        const showLines = (count: number) => <Box>{['a', 'b', 'c'].slice(0, count).map(t => <Text key={t}>{t}</Text>)}</Box>;
        const app = await renderTui(showLines(2), {
            columns: 12, rows: 5, inline: true, input: {
                on: (_, listener) => listeners.add(listener), removeListener: (_, listener) => listeners.delete(listener),
            },
            output: { write },
        });
        const screen = async () => {
            app.flush();
            await written;
            const lines: string[] = [];
            for (let y = 0; y < 5; y++)
                lines.push(terminal.buffer.active.getLine(terminal.buffer.active.viewportY + y)!.translateToString(true).trimEnd());
            return lines;
        };
        expect(await screen()).toEqual(['one', 'two', '$ demo', 'a', 'b']);
        app.render(showLines(3));
        expect(await screen()).toEqual(['two', '$ demo', 'a', 'b', 'c']);
        app.render(showLines(1));
        expect(await screen()).toEqual(['two', '$ demo', 'a', '', '']);
        app.render(showLines(3));
        app.exit();
        expect(await screen()).toEqual(['$ demo', 'a', 'b', 'c', '']);
        expect([terminal.buffer.active.cursorX, terminal.buffer.active.cursorY]).toEqual([0, 4]);
        expect(terminal.modes.mouseTrackingMode).toBe('none');
    });

    test('two terminals in one process keep their own focus and size', async () => {
        const a = await renderForTest(<Box tabIndex={0} autoFocus><Text>A</Text></Box>, { columns: 10, rows: 2 });
        const b = await renderForTest(<Box tabIndex={0}><Text>B</Text></Box>, { columns: 30, rows: 3 });
        await b.press('Tab');
        expect([a.app.columns, b.app.columns, a.lines().length, b.lines().length]).toEqual([10, 30, 2, 3]);
        expect(a.output).not.toContain('B');
    });

    test('T66: a host without streams, such as a web page, gets frames from onFrame and sends decoded input to '
         + 'dispatchInput, and the session reads nothing of the process', async () => {
        const frames: TuiFrame[] = [], copied: string[] = [];
        function Field() {
            const [text, setText] = useState('');
            return <TextInput value={text} onChangeText={setText} autoFocus/>;
        }
        vi.stubGlobal('setImmediate', undefined);
        vi.stubGlobal('clearImmediate', undefined);
        // Fail if a stream-free session accesses Node's terminal streams or exit hooks.
        vi.stubGlobal('process', new Proxy(process, {
            get(target, name) {
                if (['stdin', 'stdout', 'stderr', 'env', 'on', 'removeListener'].includes(String(name)))
                    throw new Error(`The session read process.${String(name)}`);
                return Reflect.get(target, name);
            },
        }));
        try {
            const app = await renderTui(<Field/>, {
                columns: 8, rows: 2, background: '#000000', onFrame: frame => frames.push(frame),
                onClipboard: text => copied.push(text),
                output: { write: () => { throw new Error('onFrame must replace the output stream'); } },
            });
            for (const key of ['h', 'i'])
                app.dispatchInput({ type: 'key', key, code: '', event: 'press', ...noModifiers });
            app.dispatchInput({ type: 'key', key: 'a', code: '', event: 'press', ...noModifiers, ctrlKey: true });
            app.dispatchInput({ type: 'key', key: 'c', code: '', event: 'press', ...noModifiers, ctrlKey: true });
            app.dispatchInput({ type: 'key', key: 'F12', code: '', event: 'press', ...noModifiers });
            app.resize(10, 3);
            await new Promise(resolve => setTimeout(resolve, 0));
            app.exit();
        } finally {
            vi.unstubAllGlobals();
        }
        const last = frames[frames.length - 1];
        expect([last.buffer.width, last.buffer.toLines(), last.caret, copied])
            .toEqual([10, ['hi', '', ''], { x: 2, y: 0 }, ['hi']]);
    });

    test.each(['flush', 'exit'] as const)(
        'Regression_2026_12_21: onFrame can read the frame and exit synchronously during %s', async finish => {
            let app: TuiApp | undefined;
            const lines: string[][] = [];
            app = await renderTui(<Text>ready</Text>, {
                columns: 8, rows: 1,
                onFrame: () => {
                    if (app) {
                        lines.push(app.getLines());
                        app.exit();
                    }
                },
            });
            app.render(<Text>done</Text>);
            app[finish]();
            await app.exited;
            expect(lines).toEqual([['done']]);
        });
});

const noModifiers = { shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };
