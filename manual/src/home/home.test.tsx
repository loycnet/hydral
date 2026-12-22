import { act } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import type { MountDemo } from '../../heads/demoHost';
import { headNames } from '../heads';
import { formCode } from './formCode';
import { makeSharedState } from './hydraState';

const controlIds = new Set<string>();
const heads = import.meta.glob<{ mountDemo: MountDemo }>('../../heads/*.tsx');

test.each(headNames)("the homepage's form follows and changes the shared state in the %s head", async head => {
    // Gives the head its own copy of @loyc/hydra, as its bundle has
    vi.resetModules();
    const { mountDemo } = await heads[`../../heads/${head}.tsx`]();
    const state = makeSharedState({ name: 'Lerna', heads: 5, mood: 'Alert', fire: false });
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
    await vi.waitFor(() => expect(getText()).toContain('Lerna'));

    await act(async () => state.set('name', 'Ladon'));
    await vi.waitFor(() => expect(getText()).toContain('Ladon'));
    expect(getText()).not.toContain('Lerna');

    // The terminal draws its button as text, with no element to click
    if (head !== 'terminal') {
        const button = [...element.querySelectorAll<HTMLElement>('button, [role=button]')]
            .find(button => button.textContent === 'Cut off a head')!;
        await act(async () => button.click());
        expect(state.get().heads).toBe(6);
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
