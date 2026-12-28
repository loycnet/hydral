/// <reference lib="dom" />
import { getTransitionsEnd, startTransitions, type RunningTransition } from '@loyc/hydral/css';
import { c, initUi } from '@loyc/hydral/react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { AccessibilityInfo, Animated, Platform } from 'react-native';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

import { makeNativeValues } from './basics/animatable.js';
import { nativeHead } from './head.js';

// react-native-web has no native driver, so the widgets here render again on each frame. The tests
// of `makeNativeValues` cover what the native driver would get.

beforeAll(() => initUi({ heads: nativeHead }));
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const advance = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));

describe('transitions of styles', () => {
    const transition = 'opacity 100ms linear, width 100ms linear';
    const show = (style: object) => <c.FlexCol role="region" style={{ transition, ...style }}/>;
    const getStyle = () => {
        const { opacity, width, height } = getComputedStyle(screen.getByRole('region'));
        return { opacity: Number(opacity), width: parseFloat(width), height: parseFloat(height) };
    };

    test('T80 go from the old style to the new one, and leave the other properties alone', async () => {
        const requestFrame = vi.spyOn(globalThis, 'requestAnimationFrame');
        const { rerender } = render(show({ opacity: 1, width: 100, height: 10 }));
        expect(getStyle()).toEqual({ opacity: 1, width: 100, height: 10 });
        rerender(show({ opacity: 0, width: 200, height: 20 }));
        expect(getStyle()).toEqual({ opacity: 1, width: 100, height: 20 });
        await advance(50);
        expect(getStyle().opacity).toBeGreaterThan(0.4);
        expect(getStyle().opacity).toBeLessThan(0.6);
        expect(getStyle().width).toBeCloseTo(200 - getStyle().opacity * 100, 1);
        await advance(100);
        expect(getStyle()).toEqual({ opacity: 0, width: 200, height: 20 });
        requestFrame.mockClear();
        await advance(100);
        expect(requestFrame).not.toHaveBeenCalled();
    });

    test('T81 go back from the value shown, and stop when the widget unmounts', async () => {
        const { rerender, unmount } = render(show({ opacity: 1 }));
        rerender(show({ opacity: 0 }));
        await advance(50);
        const { opacity } = getStyle();
        rerender(show({ opacity: 1 }));
        expect(getStyle().opacity).toBeCloseTo(opacity, 1);
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    test('an animated Pressable can change to a style callback', async () => {
        const { Pressable } = await import('./basics/animatable.js');
        const { rerender } = render(<Pressable role="button" style={Object.assign({ opacity: 1 }, { transition })}/>);
        rerender(<Pressable role="button" style={() => ({ opacity: 0.25, width: 50 })}/>);
        const style = getComputedStyle(screen.getByRole('button'));
        expect([style.opacity, style.width]).toEqual(['0.25', '50px']);
    });

    test('enabling reduced motion stops an active transition', async () => {
        let setReduced: (isReduced: boolean) => void = () => {};
        let completeQuery: (isReduced: boolean) => void = () => {};
        vi.resetModules();
        vi.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockImplementation(() =>
            new Promise(resolve => { completeQuery = resolve; }));
        vi.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_, handler) => {
            setReduced = handler as typeof setReduced;
            return { remove() {} } as ReturnType<typeof AccessibilityInfo.addEventListener>;
        });
        const { View } = await import('./basics/animatable.js');
        const show = (opacity: number) => <View role="region" style={Object.assign({ opacity }, { transition })}/>;
        const { rerender } = render(show(1));
        await advance(0);
        rerender(show(0));
        await advance(32);
        expect(getStyle().opacity).toBeGreaterThan(0);
        act(() => setReduced(true));
        expect(getStyle().opacity).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
        // A pending query must not overwrite the newer system event.
        completeQuery(false);
        await advance(0);
        rerender(show(1));
        expect(getStyle().opacity).toBe(1);
    });

    test('T82 do not run while the user prefers reduced motion', async () => {
        let setReduced: (isReduced: boolean) => void = () => {};
        vi.resetModules();
        vi.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_, handler) => {
            setReduced = handler as typeof setReduced;
            return { remove() {} } as ReturnType<typeof AccessibilityInfo.addEventListener>;
        });
        const { View } = await import('./basics/animatable.js');
        const show = (opacity: number) => <View role="region" style={Object.assign({ opacity }, { transition })}/>;
        const { rerender } = render(show(1));
        act(() => setReduced(true));
        rerender(show(0));
        expect(getStyle().opacity).toBe(0);
    });
});

describe('T83 makeNativeValues', () => {
    const originalOS = Platform.OS;
    beforeAll(() => { Object.assign(Platform, { OS: 'android' }); });
    afterEach(() => { Object.assign(Platform, { OS: 'android' }); });

    /** Gets the values that the native driver shows when `progress` (0 to 1) has passed. */
    function getValues(from: object, to: object, progress: number, transition = 'all 96ms linear') {
        const running: readonly RunningTransition[] = startTransitions(
            from, { ...to, transition }, [], 0);
        const result = makeNativeValues(running, 0, getTransitionsEnd(running));
        result?.progress?.setValue(progress);
        const evaluate = (value: unknown): unknown => value instanceof Animated.Interpolation
            ? JSON.parse(JSON.stringify(value)) : value;
        return result && Object.fromEntries(Object.entries(result.values).map(([name, value]) => [name,
            Array.isArray(value) ? value.map(item => Object.fromEntries(
                Object.entries(item).map(([key, value]) => [key, evaluate(value)]))) : evaluate(value)]));
    }

    test('makes interpolations of numbers, colors and transforms', () => {
        expect(getValues({ opacity: 1, backgroundColor: '#000000' }, { opacity: 0, backgroundColor: '#ffffff' }, 0.5))
            .toEqual({ opacity: 0.5, backgroundColor: 'rgba(128, 128, 128, 1)' });
        expect(getValues({}, { transform: 'translateX(10px) rotate(90deg)' }, 0.5))
            .toEqual({ transform: [{ translateX: 5 }, { rotate: '45deg' }] });
        expect(getValues({ transform: 'scale(3)' }, {}, 1)).toEqual({ transform: [{ scale: 1 }] });
    });

    test('samples preserve short transitions and delays beside long ones', () => {
        expect(getValues({ opacity: 0, borderTopLeftRadius: 0 }, { opacity: 1, borderTopLeftRadius: 10 }, 0.01,
            'opacity 100ms linear, border-top-left-radius 10s linear')).toMatchObject({ opacity: 1 });
        expect(getValues({ opacity: 0, borderTopLeftRadius: 0 }, { opacity: 1, borderTopLeftRadius: 10 }, 0.0048,
            'opacity 96ms ease-in, border-top-left-radius 10s linear')?.opacity).toBeCloseTo(0.3154, 3);
        expect(getValues({ opacity: 0 }, { opacity: 1 }, 9999 / 10100, 'opacity 100ms linear 10s'))
            .toEqual({ opacity: 0 });
    });

    test('leaves to JavaScript what the native driver cannot do', () => {
        expect(getValues({ width: 1 }, { width: 2 }, 0)).toBeUndefined();
        expect(getValues({ opacity: 1, width: 1 }, { opacity: 0, width: 2 }, 0.5)).toEqual({ opacity: 0.5 });
        expect(getValues({}, { transform: 'translateX(50%)' }, 0)).toBeUndefined();
        expect(getValues({}, { boxShadow: '0px 1px 2px #000000' }, 0)).toBeUndefined();
    });

    test('changes a value at once after a delay', () => {
        const getOpacity = (progress: number) =>
            getValues({ opacity: 0 }, { opacity: 1 }, progress, 'opacity 0s 1s')?.opacity;
        expect([0, 0.998, 1].map(getOpacity)).toEqual([0, 0, 1]);
    });
});

test('T85 with the native driver, each change of style ends at its target, whatever came before', async () => {
    vi.resetModules(); // Forgets that T82 reduced motion
    // react-native-web runs `Animated` without a native driver, and says so once
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const originalOS = Platform.OS;
    Object.assign(Platform, { OS: 'android' });
    try {
        const { View } = await import('./basics/animatable.js');
        const all = 'opacity 100ms, transform 100ms, width 100ms';
        const show = (opacity: number, transform: string | undefined, width: number, transition: string) =>
            <View role="region" style={Object.assign({ opacity, transform, width }, { transition })}/>;
        const { rerender } = render(show(1, undefined, 10, all));
        for (const [opacity, transform, width, transition, expected] of [
            [0.5, 'translateX(9px)', 10, all, 'translateX(9px)'], // Only properties of the native driver
            [1, undefined, 20, all, 'translateX(0px)'], // Others too
            [0.5, 'scale(2)', 20, 'none', 'scale(2)'], // At once
            [1, undefined, 20, 'none', 'scale(1)'],
        ] as const) {
            rerender(show(opacity, transform, width, transition));
            await advance(200);
            const { style } = screen.getByRole('region');
            expect([style.opacity, style.transform, style.width]).toEqual([`${opacity}`, expected, `${width}px`]);
        }
    } finally {
        Object.assign(Platform, { OS: originalOS });
    }
});
