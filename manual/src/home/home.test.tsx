import { act } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import type { MountDemo } from '../../heads/demoHost';
import { headBundles, headNames } from '../heads';
import { makeSharedState } from '../sharedState';
import { formCode } from './formCode';
import { hydraState } from './hydraState';
import { historyLength, lairState, measureAgain, panelState } from './lair/lairState';
import { placeWindows } from './placeWindows';

const controlIds = new Set<string>();
const heads = import.meta.glob<{ mountDemo: MountDemo }>('../../heads/*.tsx');

test.each(headBundles)("the homepage's form follows and changes the shared state in the %s head", async head => {
    // Gives the head its own copy of @loyc/hydral, as its bundle has
    vi.resetModules();
    const { mountDemo } = await heads[`../../heads/${head}.tsx`]();
    const state = makeSharedState({ name: 'Hydra', heads: 5, mood: 'Alert', fire: false });
    const subscribe = state.subscribe, stopSharing = vi.fn();
    vi.spyOn(state, 'subscribe').mockImplementation(listener => {
        const stop = subscribe(listener);
        return () => {
            stopSharing();
            stop();
        };
    });
    const element = document.body.appendChild(document.createElement('div')), onError = vi.fn();
    const demo = mountDemo(element, onError, state);
    await act(() => demo.show(formCode, 'HydraForm', { isDark: false }));
    const getText = () => element.textContent + [...element.querySelectorAll('input')].map(input => input.value).join();
    await vi.waitFor(() => expect(getText()).toContain('Hydra'));

    await act(async () => state.set('name', 'Ladon'));
    await vi.waitFor(() => expect(getText()).toContain('Ladon'));
    expect(getText()).not.toContain('Hydra');

    // The terminal draws its button as text, with no element to click
    if (head !== 'terminal') {
        const button = [...element.querySelectorAll<HTMLElement>('button, [role=button]')]
            .find(button => button.textContent === 'Cut off a head')!;
        const counts: unknown[] = [];
        const stop = subscribe(() => counts.push(state.get().heads));
        await act(async () => button.click());
        expect(counts).toEqual([4]);
        await act(() => vi.waitFor(() => expect(counts).toEqual([4, 5, 6]), 3000));
        stop();
    }
    // Separate React copies must not give labels and controls IDs used by another head.
    for (const control of element.querySelectorAll('input[id]')) {
        expect(controlIds.has(control.id), `duplicate control ID: ${control.id}`).toBe(false);
        controlIds.add(control.id);
    }
    expect(onError.mock.calls.flat().filter(Boolean)).toEqual([]);
    demo.unmount();
    expect(stopSharing).toHaveBeenCalledTimes(1);
    element.remove();
}, 30_000);

test('shared state keeps the same object until it changes, and stops calling a listener that unsubscribed', () => {
    const state = makeSharedState({ heads: 5 }), listener = vi.fn(), stop = state.subscribe(listener);
    const before = state.get();
    state.set('heads', 5);
    expect(state.get()).toBe(before);
    expect(listener).not.toHaveBeenCalled();
    state.set('heads', 6);
    stop();
    state.set('heads', 7);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(state.get()).toEqual({ heads: 7 });
});

test.each(headNames)('the lair panel shows the state that the heads share in the %s head', async head => {
    vi.resetModules();
    const { mountDemo } = await heads[`../../heads/${head}.tsx`]();
    lairState.set('part', 'fire');
    hydraState.set('heads', 5);
    const element = document.body.appendChild(document.createElement('div')), onError = vi.fn();
    const demo = mountDemo(element, onError, panelState);
    const code = `import { holders } from './shared'; import { LairPanel } from './lair';
        function Lair() { return <LairPanel head="${head}" lair={holders}/>; }`;
    await act(() => demo.show(code, 'Lair', { isDark: true, size: { width: 800, height: 600 } }));
    await vi.waitFor(() => expect(element.textContent).toContain('Fifth head'));
    expect(element.textContent).not.toContain('Sixth head');
    await act(async () => {
        hydraState.set('heads', 6);
        if (head === 'terminal')
            lairState.set('part', 'heart');
        else {
            const heart = [...element.querySelectorAll<HTMLElement>('button, [role=button]')]
                .find(button => button.textContent === 'Heart')!;
            heart.click();
        }
        measureAgain();
    });
    await vi.waitFor(() => expect(element.textContent).toContain('Sixth head'));
    expect(lairState.get().part).toBe('heart');
    expect(element.textContent).toMatch(/Heart *\d+%/);
    expect(onError.mock.calls.flat().filter(Boolean)).toEqual([]);
    demo.unmount();
    element.remove();
}, 30_000);

test('measurements stay between 0 and 1, and their number does not change', () => {
    for (let i = 0; i < 200; i++)
        measureAgain();
    const { history, intruders } = lairState.get();
    for (const values of Object.values(history)) {
        expect(values).toHaveLength(historyLength);
        expect(values.every(value => value > 0 && value < 1)).toBe(true);
    }
    expect(intruders).toHaveLength(3);
    expect(new Set(intruders.map(({ id }) => id)).size).toBe(3);
});

test('form windows stay within their area, and overlap only where there is too little room', () => {
    const sizes = Array.from({ length: 6 }, () => ({ width: 200, height: 200 }));
    for (const [width, height, canFit] of [[1320, 220, true], [660, 440, true], [220, 1320, true], [420, 400, false]] as const) {
        const places = placeWindows({ width, height }, sizes);
        expect(places).toHaveLength(6);
        for (const { x, y } of places)
            expect(x >= 0 && y >= 0 && x + 200 <= width && y + 200 <= height).toBe(true);
        const isApart = places.every((a, i) => places.slice(0, i).every(b =>
            Math.abs(a.x - b.x) >= 200 || Math.abs(a.y - b.y) >= 200));
        expect(isApart).toBe(canFit);
    }
});

const formSizes = [240, 250, 235, 330, 210, 330].map(height => ({ width: 330, height }));

test('where the windows cannot be apart in both directions, they spread out over the whole area', () => {
    // As on a laptop: two columns, whose windows cover a little of the ones above them
    expect(placeWindows({ width: 803, height: 705 }, formSizes)).toEqual([
        { x: 0, y: 0 }, { x: 473, y: 0 }, { x: 0, y: 235 }, { x: 473, y: 187.5 }, { x: 0, y: 495 }, { x: 473, y: 375 },
    ]);
    // Rows that are too tall together
    const places = placeWindows({ width: 1200, height: 570 }, formSizes);
    expect(places.map(({ x }) => x)).toEqual([0, 435, 870, 0, 435, 870]);
});

test('a single column of windows is in the middle', () => {
    expect(placeWindows({ width: 420, height: 1800 }, formSizes).map(({ x }) => x)).toEqual([45, 45, 45, 45, 45, 45]);
});

test('in a big area, the windows stay close together in even rows', () => {
    for (const area of [{ width: 1370, height: 1040 }, { width: 2100, height: 1900 }]) {
        expect(placeWindows(area, formSizes)).toEqual([
            { x: 0, y: 0 }, { x: 370, y: 0 }, { x: 740, y: 0 },
            { x: 0, y: 290 }, { x: 370, y: 290 }, { x: 740, y: 290 },
        ]);
    }
});

test('Regression_2026_12_5: a head reports readiness only after committing a successful example', async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../../heads/html.tsx']();
    const element = document.body.appendChild(document.createElement('div')), onError = vi.fn();
    const demo = mountDemo(element, onError);
    const onShown = vi.fn(() => {
        expect(element.textContent).toBe('Ready');
        return true;
    });
    await act(() => demo.show('function A() { return <; }', 'A', { isDark: false }, onShown));
    expect(onShown).not.toHaveBeenCalled();
    await act(() => demo.show('function A() { return "Ready"; }', 'A', { isDark: false }, onShown));
    expect(onShown).toHaveBeenCalledTimes(1);
    demo.unmount();
    element.remove();
});

test('Regression_2026_12_11: rapid cuts at one head schedule only one pair of new heads', async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../../heads/html.tsx']();
    const state = makeSharedState({ name: 'Hydra', heads: 1, mood: 'Alert', fire: false });
    const element = document.body.appendChild(document.createElement('div'));
    const demo = mountDemo(element, vi.fn(), state), counts: unknown[] = [];
    const stop = state.subscribe(() => counts.push(state.get().heads));
    try {
        await act(() => demo.show(formCode, 'HydraForm', { isDark: false }));
        const button = [...element.querySelectorAll('button')]
            .find(button => button.textContent === 'Cut off a head')!;
        await act(async () => {
            button.click();
            button.click();
        });
        expect(counts).toEqual([0]);
        await act(() => new Promise(resolve => setTimeout(resolve, 1700)));
        expect(counts).toEqual([0, 1, 2]);
    } finally {
        stop();
        demo.unmount();
        element.remove();
    }
});
