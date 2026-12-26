import { act, fireEvent } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import type { MountDemo } from '../heads/demoHost';
import { findAllExamples } from '../scripts/findAllExamples';
import { expandExample, findComponentName } from './exampleCode';
import { headNames } from './heads';

// Node has import.meta.glob only through Vite, which also makes each head's module load on demand
const heads = import.meta.glob<{ mountDemo: MountDemo }>('../heads/*.tsx');
const examples = findAllExamples();
/** Widgets in the examples that a head does not have yet, by head. */
const missingWidgets: Record<string, string[]> = {};

afterEach(() => document.body.replaceChildren());

test.each(headNames)('every example renders in the %s head', async head => {
    // Gives the head its own copy of @loyc/hydral, as its bundle has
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

test.each(headNames)('a third-party table is made of widgets in the %s head if it does not render HTML', async head => {
    vi.resetModules();
    const { mountDemo } = await heads[`../heads/${head}.tsx`]();
    const { element, demo } = await show(mountDemo, `import { DataTable } from 'datatable-tree';
function A() { return <DataTable list={[{ name: 'Tank 7' }]} columns={[{ name: 'name' }]}/>; }`, () => {});
    await vi.waitFor(() => expect(element.textContent).toContain('Tank 7'));
    expect(!!element.querySelector('table')).toBe(head !== 'native' && head !== 'terminal');
    demo.unmount();
});

test.each(headNames)('the two versions of the table of tags look the same in the %s head', async head => {
    vi.resetModules();
    const { mountDemo } = await heads[`../heads/${head}.tsx`]();
    const results: string[] = [];
    for (const name of ['TagTable', 'HtmlTagTable']) {
        const { code } = examples.find(example => findComponentName(example.code) === name)!;
        const { element, demo } = await show(mountDemo, code, () => {});
        await vi.waitFor(() => expect(element.textContent).toContain('m.ProgressBar'));
        results.push(element.innerHTML);
        demo.unmount();
    }
    expect(results[1]).toBe(results[0]);
});

test("the tank table's cells follow the holders that they show", async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../heads/html.tsx']();
    const { code } = examples.find(example => findComponentName(example.code) === 'TankTable')!;
    const { element, demo } = await show(mountDemo, code, () => {});
    const getRow = (name: string) => [...element.querySelectorAll('tr')].find(row => row.textContent!.includes(name))!;
    const getLevel = (name: string) => getRow(name).querySelector('[aria-label=Level]')!.outerHTML;
    await vi.waitFor(() => expect(getRow('Tank 1')).toBeTruthy());
    const levels = ['Tank 1', 'North field', 'Tank 2'].map(getLevel), siteText = getRow('North field').textContent;
    const input = getRow('Tank 1').querySelector('input[aria-label=Volume]')!;
    await act(async () => {
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: '100' } });
        fireEvent.blur(input);
    });
    expect(getLevel('Tank 1')).not.toBe(levels[0]);
    expect(getLevel('North field')).not.toBe(levels[1]);
    expect(getLevel('Tank 2')).toBe(levels[2]);
    expect(getRow('North field').textContent).not.toBe(siteText);
    demo.unmount();
});

test('keeps the state of an example when only its look changes, and not when its code does', async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../heads/native.tsx']();
    const code = `import { useState } from 'react';
        const text = "require('missing')";
        let mounts = 0;
        function A() { const [mount] = useState(() => ++mounts); return text + mount; }`.replace(/^ +/gm, '');
    const { element, demo } = await show(mountDemo, code, () => {});
    await act(() => demo.show(code, 'A', { isDark: true, labelPlacement: 'top' }));
    expect(element.textContent).toBe("require('missing')1");
    await act(() => demo.show(code.replace('mounts = 0', 'mounts = 5'), 'A', { isDark: true }));
    expect(element.textContent).toBe("require('missing')6");
});

test.each(['left', 'top', 'border'] as const)('puts the labels of an example at the %s', async labelPlacement => {
    vi.resetModules();
    const { mountDemo } = await heads['../heads/html.tsx']();
    const code = expandExample('<e.TextBox label="Name" value={{ get: () => "Tank 7" }}/>');
    const { element, demo } = await show(mountDemo, code, () => {});
    await act(() => demo.show(code, findComponentName(code)!, { isDark: false, labelPlacement }));
    expect(element.querySelector('.h-TextBox')!.getAttribute('data-state')).toContain(`label-${labelPlacement}`);
});

test('shows the tooltips of an example as InfoTips unless its look says otherwise', async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../heads/html.tsx']();
    const code = expandExample('<e.TextBox label="Name" value={{ get: () => "Tank 7" }} tooltip="As on the map"/>');
    const { element, demo } = await show(mountDemo, code, () => {});
    const findInfoTip = () => element.querySelector('.h-InfoTip');
    await vi.waitFor(() => expect(findInfoTip()).toBeTruthy());
    await act(() => demo.show(code, findComponentName(code)!, { isDark: false, tooltipMode: 'title' }));
    expect(findInfoTip()).toBeNull();
    expect(element.querySelector('.h-TextBox')!.getAttribute('title')).toBe('As on the map');
});

test('makes the editors of an example read-only if its look says so', async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../heads/html.tsx']();
    const code = expandExample('<e.TextBox label="Name" value={{ get: () => "Tank 7", set() {} }}/>');
    const { element, demo } = await show(mountDemo, code, () => {});
    await vi.waitFor(() => expect(element.querySelector('input')!.readOnly).toBe(false));
    await act(() => demo.show(code, findComponentName(code)!, { isDark: false, readOnly: true }));
    expect(element.querySelector('input')!.readOnly).toBe(true);
});

test('an example that stays while its new code does not compile still changes its look', async () => {
    vi.resetModules();
    const { mountDemo } = await heads['../heads/html.tsx']();
    const code = expandExample('<e.TextBox label="Name" value={{ get: () => "Tank 7" }}/>'), onError = vi.fn();
    const { element, demo } = await show(mountDemo, code, onError);
    const name = findComponentName(code)!;
    await act(() => demo.show(code + '<', name, { isDark: false }));
    await act(() => demo.show(code + '<', name, { isDark: false, labelPlacement: 'top' }));
    expect(element.querySelector('.h-TextBox')!.getAttribute('data-state')).toContain('label-top');
    expect(onError).toHaveBeenLastCalledWith(expect.any(String));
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
        ["import { tuiHead } from '@loyc/hydral-tui'; function A() { return tuiHead.toString(); }",
         "This code imports '@loyc/hydral-tui', which is not available in this tab."],
    ] as const) {
        await act(() => demo.show(code, 'A', { isDark: false }));
        expect(onError).toHaveBeenLastCalledWith(typeof message === 'string' ? message : expect.stringMatching(message));
        expect(element.textContent).toBe('x1');
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(() => demo.show('function A() { throw new Error("Oops"); }', 'A', { isDark: false }));
    expect(onError).toHaveBeenLastCalledWith('Oops');
    vi.restoreAllMocks();
});

async function show(mountDemo: MountDemo, code: string, onError: (message?: string) => void) {
    const element = document.body.appendChild(document.createElement('div'));
    const demo = mountDemo(element, onError);
    await act(() => demo.show(code, findComponentName(code)!, { isDark: false }));
    return { element, demo };
}
