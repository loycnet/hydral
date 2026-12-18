import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { useRepeatWhileHeld } from './repeating.js';

describe('T48 useRepeatWhileHeld', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    test('runs at once, repeats after a delay and then at intervals, and stops when released', () => {
        const action = vi.fn();
        const { result } = renderHook(() => useRepeatWhileHeld(action));
        result.current.start();
        expect(action).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(399);
        expect(action).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1 + 50);
        expect(action).toHaveBeenCalledTimes(3);
        result.current.stop();
        vi.advanceTimersByTime(1000);
        expect(action).toHaveBeenCalledTimes(3);
    });

    test('unmounting stops it, and each repetition runs the latest action', () => {
        const [first, second] = [vi.fn(), vi.fn()];
        const { result, rerender, unmount } = renderHook(action => useRepeatWhileHeld(action),
                                                         { initialProps: first });
        result.current.start();
        rerender(second);
        vi.advanceTimersByTime(400);
        expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 1]);
        unmount();
        vi.advanceTimersByTime(1000);
        expect(second).toHaveBeenCalledTimes(1);
    });

    test('Regression_2026_12_RepeaterTiming: starting uses the latest delay and interval', () => {
        const action = vi.fn();
        const { result, rerender } = renderHook(({ delay, interval }) =>
            useRepeatWhileHeld(action, delay, interval), { initialProps: { delay: 400, interval: 50 } });
        rerender({ delay: 200, interval: 25 });
        result.current.start();
        vi.advanceTimersByTime(199);
        expect(action).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1 + 25);
        expect(action).toHaveBeenCalledTimes(3);
        result.current.stop();
    });

    test.each([1, 2])('Regression_2026_12_RepeaterStop: the action can stop on call %i', stopAt => {
        const action = vi.fn(() => {
            if (action.mock.calls.length === stopAt)
                result.current.stop();
        });
        const { result } = renderHook(() => useRepeatWhileHeld(action));
        result.current.start();
        vi.advanceTimersByTime(1000);
        expect(action).toHaveBeenCalledTimes(stopAt);
        expect(vi.getTimerCount()).toBe(0);
    });
});
