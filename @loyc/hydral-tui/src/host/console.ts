// While a session draws on the process's own terminal, anything that `console.log` and its kin
// print there would scramble the screen until the next full repaint. So the session hands such
// calls to a `ConsoleSink` (see `TuiOptions.console`), and gives the console back when it exits.

/** The console methods that a session takes over. */
export const ConsoleMethodNames = ['log', 'info', 'warn', 'error', 'debug'] as const;
/** A console method whose calls a session can intercept. */
export type ConsoleMethod = typeof ConsoleMethodNames[number];
/** The methods in effect before a console hook, bound to `console`, for printing after release. */
export type ConsoleMethods = Pick<Console, ConsoleMethod>;

/** Takes `console` calls while a session draws on the process's terminal. To add to the default
 *  behavior rather than replace it, write to `holdConsoleOutput()`'s sink from your own. */
export interface ConsoleSink {
    /** Takes one call: `console.warn('x', 1)` arrives as `('warn', ['x', 1])`. */
    write(method: ConsoleMethod, args: unknown[]): void;
    /** Runs once the session has given the terminal and the console back, to print what the sink
     *  kept with the previous console `methods`. */
    release?(methods: ConsoleMethods): void;
}

/** Makes the default sink, which keeps the first `head` calls and, after those, the last `tail`
 *  calls, and prints them when released, with a line that says how many it left out between. */
export function holdConsoleOutput({ head = 100, tail = 100 }: { head?: number; tail?: number } = {}): ConsoleSink {
    let first: Call[] = [], last: Call[] = [], omitted = 0;
    return {
        write(method, args) {
            if (first.length < head)
                first.push({ method, args });
            else {
                last.push({ method, args });
                if (last.length > tail) {
                    last.shift();
                    omitted++;
                }
            }
        },
        release(methods) {
            for (const call of first)
                methods[call.method](...call.args);
            if (omitted)
                methods.warn(`(${omitted} console messages left out)`);
            for (const call of last)
                methods[call.method](...call.args);
            [first, last, omitted] = [[], [], 0];
        },
    };

    interface Call {
        method: ConsoleMethod;
        args: unknown[];
    }
}

/** Sends the console's calls to `sink` until the returned function runs, which gives the console
 *  back and then releases the sink. Hooks installed after this one keep working: this one then
 *  passes their calls on to the previous console methods. */
export function hookConsole(sink: ConsoleSink): () => void {
    const methods: ConsoleMethods = {
        log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug,
    };
    const print = Object.fromEntries(
        ConsoleMethodNames.map(method => [method, methods[method].bind(console)]),
    ) as ConsoleMethods;
    const hooks = new Map<ConsoleMethod, (...args: unknown[]) => void>();
    let isHooked = true;
    for (const method of ConsoleMethodNames) {
        const hook = (...args: unknown[]) => isHooked ? sink.write(method, args) : print[method](...args);
        hooks.set(method, hook);
        console[method] = hook;
    }
    return () => {
        if (isHooked) {
            isHooked = false;
            for (const method of ConsoleMethodNames) {
                if (console[method] === hooks.get(method))
                    console[method] = methods[method];
            }
            sink.release?.(print);
        }
    };
}
