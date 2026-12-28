/// <reference lib="dom" />
import { afterEach, describe, expect, test, vi } from 'vitest';

import {
    containsPoint, copyBlobToClipboard, copyToClipboard, delay, getClipboardText, isCtrlOrCmd, isEventOnElement,
    isValidColor, setClipboard, withTimeout,
} from './os-services.js';

afterEach(() => {
    setClipboard(undefined);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetModules();
});

describe('os-services', () => {
    test('delay resolves to its result, but not early', async () => {
        vi.useFakeTimers();
        const onDone = vi.fn();
        void delay(100, 'x').then(onDone);
        await vi.advanceTimersByTimeAsync(99);
        expect(onDone).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(onDone).toHaveBeenCalledWith('x');
    });

    test('withTimeout gets the result in time, or else the default, also after a failure', async () => {
        vi.useFakeTimers();
        const results = Promise.all([
            withTimeout(5, 100, 0), withTimeout(delay(50, 5), 100, 0), withTimeout(delay(150, 5), 100, 0),
            withTimeout(Promise.reject<number>(new Error()), 100, 0),
        ]);
        await vi.advanceTimersByTimeAsync(200);
        expect(await results).toEqual([5, 5, 0, 0]);
        expect(vi.getTimerCount()).toBe(0);
    });

    test('the clipboard functions use the given clipboard, and without one do nothing', async () => {
        copyToClipboard('lost');
        const blob = new Blob(['x'], { type: 'image/png' });
        expect([await getClipboardText(), await copyBlobToClipboard(blob)]).toEqual([undefined, false]);
        const writeText = vi.fn(), writeBlob = vi.fn(async () => true);
        setClipboard({ writeText, readText: async () => 'pasted', writeBlob });
        copyToClipboard('copied');
        expect([await getClipboardText(), await copyBlobToClipboard(blob)]).toEqual(['pasted', true]);
        expect([writeText.mock.calls, writeBlob.mock.calls]).toEqual([[['copied']], [[blob]]]);
    });

    test.each([
        ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', true, '⌘'],
        ['Mozilla/5.0 (Windows NT 10.0)', false, 'Ctrl'],
        ['Node.js/24', false, 'Ctrl'],
        [undefined, false, 'Ctrl'],
    ])('the multi-select key follows the platform (%s)', async (userAgent, isMac, name) => {
        vi.stubGlobal('navigator', userAgent && { userAgent });
        vi.resetModules();
        const services = await import('./os-services.js');
        expect([services.isMacLike, services.ctrlOrCmdName]).toEqual([isMac, name]);
        expect([{ metaKey: true }, { ctrlKey: true }].map(services.isCtrlOrCmd)).toEqual([isMac, !isMac]);
    });

    test('isCtrlOrCmd accepts events without modifiers', () => {
        expect(isCtrlOrCmd({})).toBe(false);
    });

    test('isValidColor asks the browser if there is one', () => {
        const check = () => ['#ff8800', 'rgb(1, 2, 3)', 'bogus', 'rebeccapurple'].map(isValidColor);
        vi.stubGlobal('CSS', undefined);
        expect(check()).toEqual([true, true, false, false]);
        vi.stubGlobal('CSS', { supports: (_: string, value: string) => value === 'rebeccapurple' });
        expect(check()).toEqual([false, false, false, true]);
    });

    test('a rectangle contains its edges', () => {
        const rect = { left: 10, top: 20, right: 30, bottom: 40 };
        expect([[10, 20], [30, 40], [9, 30], [20, 41]].map(([x, y]) => containsPoint(rect, x, y)))
            .toEqual([true, true, false, false]);
        const element = { getBoundingClientRect: () => rect };
        expect(isEventOnElement({ clientX: 15, clientY: 25 }, element)).toBe(true);
        expect(isEventOnElement({ clientX: 15, clientY: 45 }, element)).toBe(false);
    });
});
