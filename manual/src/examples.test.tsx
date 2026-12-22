import { act } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import type { MountDemo } from '../heads/demoHost';
import { findAllExamples } from '../scripts/findAllExamples';
import { findComponentName } from './exampleCode';
import { headNames } from './heads';

// Node has import.meta.glob only through Vite, which also makes each head's module load on demand
const heads = import.meta.glob<{ mountDemo: MountDemo }>('../heads/*.tsx');
const examples = findAllExamples();
/** Widgets in the examples that a head does not have yet, by head. */
const missingWidgets: Record<string, string[]> = { terminal: ['c.Grid'] };

afterEach(() => document.body.replaceChildren());

test.each(headNames)('every example renders in the %s head', async head => {
    // Gives the head its own copy of @loyc/hydra, as its bundle has
    vi.resetModules();
    const { mountDemo } = await heads[`../heads/${head}.tsx`]();
    const problems: string[] = [], missing = new Set<string>();
    for (const { code, source } of examples) {
        const errors: string[] = [];
        const { element, demo } = await show(mountDemo, code, message => message && errors.push(message));
        // The terminal draws its rows only once its layout engine has loaded
        const content = head === 'terminal' ? '[data-row]' : '*';
        await vi.waitFor(() => expect(errors.length || element.querySelector(content)).toBeTruthy());
        for (const error of new Set(errors)) {
            const widget = /^This head does not have (\S+) yet\.$/.exec(error)?.[1];
            if (widget)
                missing.add(widget);
            else
                problems.push(`${source}: ${error}`);
        }
        demo.unmount();
    }
    expect({ problems, missing: [...missing].sort() }).toEqual({ problems: [], missing: missingWidgets[head] ?? [] });
}, 60_000);

test('keeps the state of an example when only the colors change, and not when its code does', async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../heads/native.tsx']();
    const code = `import { useState } from 'react';
        const text = "require('missing')";
        let mounts = 0;
        function A() { const [mount] = useState(() => ++mounts); return text + mount; }`.replace(/^ +/gm, '');
    const { element, demo } = await show(mountDemo, code, () => {});
    await act(() => demo.show(code, 'A', true));
    expect(element.textContent).toBe("require('missing')1");
    await act(() => demo.show(code.replace('mounts = 0', 'mounts = 5'), 'A', true));
    expect(element.textContent).toBe("require('missing')6");
});

test('reports code that does not compile, a renamed component, an unavailable import and errors in rendering', async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../heads/html.tsx']();
    const onError = vi.fn(), good = 'function A(): string { const x: number = 1; return `x${x}`; }';
    const { element, demo } = await show(mountDemo, good, onError);
    expect(element.textContent).toBe('x1');
    for (const [code, message] of [
        ['function A() { return <; }', /end of input/],
        ['function B() { return "b"; }', "Can't find the component A. Did you rename it?"],
        ["import { tuiHead } from '@loyc/hydra-tui'; function A() { return tuiHead.toString(); }",
         "This code imports '@loyc/hydra-tui', which is not available in this tab."],
    ] as const) {
        await act(() => demo.show(code, 'A', false));
        expect(onError).toHaveBeenLastCalledWith(typeof message === 'string' ? message : expect.stringMatching(message));
        expect(element.textContent).toBe('x1');
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(() => demo.show('function A() { throw new Error("Oops"); }', 'A', false));
    expect(onError).toHaveBeenLastCalledWith('Oops');
    vi.restoreAllMocks();
});

async function show(mountDemo: MountDemo, code: string, onError: (message?: string) => void) {
    const element = document.body.appendChild(document.createElement('div'));
    const demo = mountDemo(element, onError);
    await act(() => demo.show(code, findComponentName(code)!, false));
    return { element, demo };
}
