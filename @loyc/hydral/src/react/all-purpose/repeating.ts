import { useEffect, useRef } from 'react';

/** Controls the repeated action of a button held down (`useRepeatWhileHeld`). */
export interface HoldRepeatLogic {
    /** Takes one step now and starts repeating with `useRepeatWhileHeld`'s timing. */
    start(): void;
    /** Cancels any pending repetition. */
    stop(): void;
}

/** Repeats an action while a button is held down, as a scroll bar's arrows and a stepper's
 *  buttons do, faster and faster: after `t` ms it has taken `max(1, round((t / unitMs)²))` steps,
 *  so with the default unit, 1 step at once, 4 after 1 s and 100 after 5 s. The action gets the
 *  number of steps due, which is more than 1 when a timer fires late. Each call runs the latest
 *  action, and starting uses the latest unit. Unmounting stops it. */
export function useRepeatWhileHeld(action: (count: number) => void, unitMs = 500): HoldRepeatLogic {
    const latest = useRef({ action, unitMs });
    latest.current = { action, unitMs };
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const repeater = useRef<HoldRepeatLogic>({
        start() {
            repeater.current.stop();
            const start = Date.now(), unit = latest.current.unitMs;
            let total = 1;
            scheduleNext();
            latest.current.action(1);

            // Schedules the next step, when round((t / unit)²) reaches total + 1, before calling
            // the action, so that the action can stop or unmount the repeater
            function scheduleNext() {
                timer.current = setTimeout(() => {
                    const due = Math.round(((Date.now() - start) / unit) ** 2) - total;
                    total += Math.max(due, 0);
                    scheduleNext();
                    if (due > 0)
                        latest.current.action(due);
                }, start + unit * Math.sqrt(total + 0.5) - Date.now());
            }
        },
        stop() {
            clearTimeout(timer.current);
            timer.current = undefined;
        },
    });
    useEffect(() => repeater.current.stop, []);
    return repeater.current;
}
