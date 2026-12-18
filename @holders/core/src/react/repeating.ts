import { useEffect, useRef } from 'react';

/** Controls the repeated action of a button held down (`useRepeatWhileHeld`). */
export interface HeldRepeater {
    /** Runs the action now and starts repeating it with `useRepeatWhileHeld`'s timing. */
    start(): void;
    /** Cancels any pending repetition. */
    stop(): void;
}

/** Repeats an action while a button is held down, as a scroll bar's arrows and a keyboard's keys
 *  do: first after `delay` ms, then every `interval` ms. Each repetition runs the latest action;
 *  starting uses the latest delay, and repetitions use the latest interval. Unmounting stops it. */
export function useRepeatWhileHeld(action: () => void, delay = 400, interval = 50): HeldRepeater {
    const latest = useRef({ action, delay, interval });
    latest.current = { action, delay, interval };
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const repeater = useRef<HeldRepeater>({
        start() {
            repeater.current.stop();
            // Schedule before calling the action so that it can stop or unmount the repeater.
            timer.current = setTimeout(function repeat() {
                timer.current = setTimeout(repeat, latest.current.interval);
                latest.current.action();
            }, latest.current.delay);
            latest.current.action();
        },
        stop() {
            clearTimeout(timer.current);
            timer.current = undefined;
        },
    });
    useEffect(() => repeater.current.stop, []);
    return repeater.current;
}
