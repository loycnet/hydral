import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { useRepeatWhileHeld } from './repeating.js';

describe('T48 useRepeatWhileHeld', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    test('steps at once, then accelerates so that it has taken (time / 500 ms)² steps, and stops when released',
         () => {
        const action = vi.fn<(count: number) => void>();
        const { result } = renderHook(() => useRepeatWhileHeld(action));
        result.current.start();
        expect(getTotal(action)).toBe(1);
        // The second step is due when round((t / 500)²) reaches 2, at 500·√1.5 ≈ 612.4 ms
        vi.advanceTimersByTime(612);
        expect(getTotal(action)).toBe(1);
        vi.advanceTimersByTime(1);
        expect(getTotal(action)).toBe(2);
        vi.advanceTimersByTime(1000 - 613);
        expect(getTotal(action)).toBe(4);
        vi.advanceTimersByTime(5000 - 1000);
        expect(getTotal(action)).toBe(100);
        result.current.stop();
        vi.advanceTimersByTime(1000);
        expect(getTotal(action)).toBe(100);
    });

    test('unmounting stops it, and each repetition runs the latest action', () => {
        const [first, second] = [vi.fn(), vi.fn()];
        const { result, rerender, unmount } = renderHook(action => useRepeatWhileHeld(action),
                                                         { initialProps: first });
        result.current.start();
        rerender(second);
        vi.advanceTimersByTime(700); // one repetition, at 612 ms
        expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 1]);
        unmount();
        vi.advanceTimersByTime(1000);
        expect(second).toHaveBeenCalledTimes(1);
    });

    test('starting uses the latest time unit', () => {
        const action = vi.fn<(count: number) => void>();
        const { result, rerender } = renderHook(({ unitMs }) => useRepeatWhileHeld(action, unitMs),
                                                { initialProps: { unitMs: 500 } });
        rerender({ unitMs: 250 });
        result.current.start();
        vi.advanceTimersByTime(500);
        expect(getTotal(action)).toBe(4);
        result.current.stop();
    });

    test.each([1, 2])('Regression_2026_12_RepeaterStop: the action can stop on call %i', stopAt => {
        const action = vi.fn(() => {
            if (action.mock.calls.length === stopAt)
                result.current.stop();
        });
        const { result } = renderHook(() => useRepeatWhileHeld(action));
        result.current.start();
        vi.advanceTimersByTime(3000);
        expect(action).toHaveBeenCalledTimes(stopAt);
        expect(vi.getTimerCount()).toBe(0);
    });
});

/** Gets the number of steps that the action was asked to take, over all of its calls. */
function getTotal(action: { mock: { calls: number[][] } }) {
    return action.mock.calls.reduce((total, [count]) => total + count, 0);
}
