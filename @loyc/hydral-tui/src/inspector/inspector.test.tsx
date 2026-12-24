// @vitest-environment node
import { expect, test } from 'vitest';

import { encodeKey } from '../host/testing.js';
import { scheduleSoon } from '../host/scheduling.js';
import { describeInput, escapeBytes, getInputName } from './InspectedSession.js';
import { startInspector } from './Inspector.js';
import { formatReport, getTerminalFacts } from './report.js';

/** Starts the inspector in a terminal in memory, which answers the startup questions with `answers`. */
async function openInspector(answers = '\x1b[?62c') {
    let send: (data: string) => void = () => {};
    const session = await startInspector({
        columns: 80, rows: 24, focusFirst: true, env: {},
        input: { on: (_, listener) => send = listener, removeListener: () => {} },
        output: {
            write(data) {
                if (data.endsWith('\x1b[c'))
                    queueMicrotask(() => send(answers));
            },
        },
    });
    const settle = async () => {
        for (let i = 0; i < 3; i++)
            await new Promise<void>(resolve => scheduleSoon(resolve));
        session.flush();
    };
    await settle();
    return {
        session,
        screen: () => session.getLines().join('\n'),
        async send(...chunks: string[]) {
            for (const data of chunks) {
                send(data);
                await settle();
            }
        },
    };
}

const describeLog = (session: Awaited<ReturnType<typeof startInspector>>) =>
    session.log.get().map(({ bytes, input }) => [escapeBytes(bytes), ...input ? [getInputName(input)] : []]);

test('the inspector shows its three pages, which fit in a terminal of 80 by 24', async () => {
    const t = await openInspector();
    expect(t.screen()).toMatch(/Widgets.*Keys and mouse.*Terminal/);
    expect(t.screen()).toMatch(/Tank 7.*Well 00033/);
    expect(t.screen()).toContain('hydral.loyc.net');
    await t.send(encodeKey('ArrowRight'));
    expect(t.screen()).toMatch(/Event +Details +Bytes/);
    await t.send(encodeKey('ArrowRight'));
    expect(t.screen()).toContain('hydral-tui');
    expect(t.screen()).toContain('│漢字│ is as wide as │────│');
    t.session.exit();
});

test('the log shows keys as KeyBindings names them, newest first, with their bytes', async () => {
    const t = await openInspector();
    await t.send(encodeKey('ArrowRight'), encodeKey('Tab'), encodeKey('Ctrl+S'), encodeKey('Shift+F10'));
    expect(describeLog(t.session).slice(0, 2)).toEqual([['\\e[21;2~', 'Shift+F10'], ['\\x13', 'Ctrl+S']]);
    expect(t.screen()).toMatch(/Ctrl\+S +key: "s", code: "KeyS" +\\x13/);
    t.session.exit();
});

test('the key box keeps keys from acting, except Tab, Shift+Tab and Ctrl+C', async () => {
    const t = await openInspector();
    await t.send(encodeKey('ArrowRight'), encodeKey('Tab'), encodeKey('ArrowRight'), encodeKey('F8'));
    expect(t.screen()).toContain('Press keys here');
    await t.send(encodeKey('Shift+Tab'), encodeKey('ArrowRight'));
    expect(t.screen()).toContain('Kitty keyboard');
    await t.send(encodeKey('Ctrl+C'));
    await t.session.exited;
});

test('an escape sequence in two pieces is one entry, a lone Escape gets its own, and moves share one', async () => {
    const t = await openInspector();
    await t.send('\x1b[1;5', 'C');
    await t.send('\x1b');
    await new Promise(resolve => setTimeout(resolve, 80));
    await t.send('\x1b[<35;3;4M', '\x1b[<35;4;4M');
    expect(describeLog(t.session)).toEqual([
        ['\\e[<35;4;4M', 'Mouse move'], ['\\e', 'Escape'], ['\\e[1;5C', 'Ctrl+ArrowRight'],
    ]);
    expect(describeInput(t.session.log.get()[0].input!)).toBe('column 3, row 3');
    expect(t.session.hasHover.get()).toBe(true);
    t.session.exit();
});

test('each event has its own bytes, whatever pieces they come in', async () => {
    const t = await openInspector();
    await t.send('a\x1b[1;5', 'C', 'b\x1b[?0u', 'cd', '\x1b[200~1\r', '2\x1b[201~');
    expect(describeLog(t.session)).toEqual([
        ['\\e[200~1\\x0d2\\e[201~', 'Paste'], ['d', 'D'], ['c', 'C'], ['b', 'B'], ['\\e[1;5C', 'Ctrl+ArrowRight'], ['a', 'A'],
    ]);
    t.session.exit();
});

test('the log shows sequences that the head ignores, but not answers of the terminal', async () => {
    const t = await openInspector('\x1bP0$r\x1b\\\x1b[?62c');
    await t.send(encodeKey('ArrowRight'), '\x1b[25~', 'a');
    expect(describeLog(t.session)).toEqual([['a', 'A'], ['\\e[25~'], ['\\e[C', 'ArrowRight']]);
    expect(t.screen()).toMatch(/Ignored +\\e\[25~/);
    t.session.exit();
});

test('the inspector lets go of the terminal if it cannot start', async () => {
    const calls: string[] = [];
    await expect(startInspector({
        query: false, env: {},
        input: {
            isTTY: true, on: () => calls.push('on'), removeListener: () => calls.push('removeListener'),
            setRawMode: mode => calls.push(`raw ${mode}`), pause: () => calls.push('pause'),
        },
        output: {
            write() {
                throw new Error('Broken pipe');
            },
        },
    })).rejects.toThrow('Broken pipe');
    expect(calls).toEqual(['raw true', 'on', 'removeListener', 'raw false', 'pause']);
});

test('the report has the answers of the terminal, and no addresses from the environment', async () => {
    const t = await openInspector('\x1b]11;rgb:ffff/ffff/ffff\x1b\\\x1b[?0u\x1b[>0;10;1c\x1b[?62c');
    const report = formatReport(getTerminalFacts(t.session, { TERM: 'xterm-256color', SSH_CONNECTION: '10.1.2.3 22' }));
    expect(report).toMatch(/^Terminal +TERM=xterm-256color$/m);
    expect(report).toMatch(/^Running in +SSH$/m);
    expect(report).toMatch(/^Device attributes +0;10;1$/m);
    expect(report).toMatch(/^Background +#ffffff \(light\)$/m);
    expect(report).toMatch(/^Kitty keyboard +yes$/m);
    expect(report).not.toContain('10.1.2.3');
    t.session.exit();
});
