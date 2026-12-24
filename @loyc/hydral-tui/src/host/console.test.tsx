// @vitest-environment node
import { afterEach, describe, expect, test, vi } from 'vitest';

import { Text } from './components.js';
import { hookConsole, holdConsoleOutput, type ConsoleMethods } from './console.js';
import { renderTui, TuiSession, type TerminalReadable, type TuiOptions } from './session.js';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('T67 console output while a session draws on the process\'s terminal', () => {
    test('holdConsoleOutput keeps the first calls, then the last, and says how many it left out', () => {
        const sink = holdConsoleOutput({ head: 2, tail: 2 });
        for (let i = 1; i <= 7; i++)
            sink.write(i === 7 ? 'error' : 'log', ['line', i]);
        const printed: string[] = [];
        sink.release!(recordMethods(printed));
        expect(printed).toEqual(['log line 1', 'log line 2', 'warn (3 console messages left out)', 'log line 6',
                                 'error line 7']);
    });

    test('hookConsole sends calls to a sink until released, and a hook installed after it keeps working', () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});
        const written: unknown[][] = [];
        const release = hookConsole({ write: (method, args) => written.push([method, ...args]) });
        console.log('held');
        const later = console.log;
        const laterCalls: unknown[] = [];
        console.log = (...args: unknown[]) => {
            laterCalls.push(args[0]);
            later(...args);
        };
        release();
        console.log('after');
        expect([written, laterCalls, log.mock.calls]).toEqual([[['log', 'held']], ['after'], [['after']]]);
    });

    test('Regression_2026_12_33: saved console methods keep their receiver on release and forwarding', () => {
        const receivers: Console[] = [];
        const log = vi.spyOn(console, 'log').mockImplementation(function (this: Console) {
            receivers.push(this);
        });
        const release = hookConsole(holdConsoleOutput());
        console.log('held');
        const hookedLog = console.log;
        release();
        hookedLog('forwarded');
        expect(console.log).toBe(log);
        expect(receivers).toEqual([console, console]);
    });

    test('a session on the process\'s stdout holds console output, and prints it after it exits', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});
        const output = useFakeStdout();
        const app = await renderTui(<Text>App</Text>, terminalOptions(output));
        console.log('while drawing');
        expect(log).not.toHaveBeenCalled();
        app.exit();
        expect(log.mock.calls).toEqual([['while drawing']]);
        expect(output.text).not.toContain('while drawing');
    });

    test('with console: false, or on another stream, a session leaves the console alone', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});
        const stdout = useFakeStdout();
        for (const options of [{ ...terminalOptions(stdout), console: false } as const,
                               terminalOptions({ write() {} })]) {
            const app = await renderTui(<Text>App</Text>, options);
            console.log('direct');
            app.exit();
        }
        expect(log.mock.calls).toEqual([['direct'], ['direct']]);
    });

    test('Regression_2026_12_30: failed startup restores the console and input', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});
        const output = useFakeStdout();
        const input = makeInput();
        output.write = () => { throw new Error('startup write failed'); };
        await expect(renderTui(<Text>App</Text>, { ...terminalOptions(output), input }))
            .rejects.toThrow('startup write failed');
        expect(console.log).toBe(log);
        expect(input.setRawMode.mock.calls).toEqual([[true], [false]]);
        expect(input.removeListener).toHaveBeenCalledOnce();
    });

    test.each(['frame', 'restore', 'sink'] as const)(
        'Regression_2026_12_31: a failed %s during exit still releases the console and input', async failure => {
            const log = vi.spyOn(console, 'log').mockImplementation(() => {});
            const output = useFakeStdout();
            const input = makeInput();
            const release = vi.fn(() => {
                if (failure === 'sink')
                    throw new Error('sink failed');
            });
            const app = await renderTui(<Text>App</Text>, {
                ...terminalOptions(output), input, console: { write() {}, release },
            });
            if (failure === 'frame')
                app.render(<Text>Changed</Text>);
            if (failure !== 'sink')
                output.write = () => { throw new Error('write failed'); };
            expect(() => app.exit()).toThrow();
            expect(console.log).toBe(log);
            expect(release).toHaveBeenCalledOnce();
            expect(input.setRawMode.mock.calls).toEqual([[true], [false]]);
            expect(input.removeListener).toHaveBeenCalledOnce();
            await app.exited;
            app.exit();
        });

    test('Regression_2026_12_32: exit during startup releases the console before the session starts', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});
        const output = useFakeStdout();
        const session = new TuiSession({ ...terminalOptions(output), query: true, queryTimeout: 100 });
        const started = session.start();
        console.log('starting');
        session.exit();
        await started;
        expect(console.log).toBe(log);
        expect(log.mock.calls).toEqual([['starting']]);
    });
});

/** Makes the process's stdout a fake one, which keeps what is written to it. */
function useFakeStdout() {
    const stdout = { text: '', write: (data: string) => stdout.text += data };
    vi.stubGlobal('process', new Proxy(process, {
        get: (target, name) => name === 'stdout' ? stdout : Reflect.get(target, name),
    }));
    return stdout;
}

function terminalOptions(output: { write(data: string): void }): TuiOptions {
    const input: TerminalReadable = { on: () => {}, removeListener: () => {} };
    return { input, output, columns: 10, rows: 2, query: false };
}

function makeInput() {
    return { isTTY: true, setRawMode: vi.fn(), on: vi.fn(), removeListener: vi.fn(), pause: vi.fn() };
}

function recordMethods(printed: string[]): ConsoleMethods {
    const record = (method: string) => (...args: unknown[]) => printed.push([method, ...args].join(' '));
    return { log: record('log'), info: record('info'), warn: record('warn'), error: record('error'),
             debug: record('debug') };
}
