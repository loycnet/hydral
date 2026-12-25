import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { compileExample } from '../heads/compile';
import { findAllExamples } from '../scripts/findAllExamples';
import { bundleExamples, type BundleExampleName } from './bundleExamples';
import { findComponentName } from './exampleCode';
import { formCode } from './home/formCode';

afterEach(cleanup);

test.each(Object.keys(bundleExamples) as BundleExampleName[])('%s needs no widgets but those listed', async name => {
    // Gives the example registries that no other test has filled
    vi.resetModules();
    const { box } = await import('@loyc/hydral');
    const { initUi, simpleReactivityAdapter } = await import('@loyc/hydral/react');
    const { htmlHead, htmlStyles, htmlSvg } = await import('@loyc/hydral-html');
    const { e, c, m, hasNestedStyles }: Record<'e' | 'c' | 'm', readonly string[]> & { hasNestedStyles?: boolean }
        = bundleExamples[name];
    initUi({ heads: hasNestedStyles ? htmlStyles : [] });
    initUi({ heads: { e: pick(htmlHead.e, e), c: pick(htmlHead.c, c), m: pick(htmlHead.m, m), s: htmlSvg,
                      rendersHtml: true }, reactivity: simpleReactivityAdapter });
    const code = name === 'HydraForm' ? formCode
        : findAllExamples().find(example => findComponentName(example.code) === name)!.code;
    const holders = { name: box('Hydra'), heads: box(3), mood: box('Alert'), fire: box(false) };
    const Example = await compileExample(code, name, { './shared': async () => ({ holders }) });
    const { container } = render(<Example/>);
    expect(container.textContent).not.toBe('');
    // Clicking everything shows the tabs, the popups and what is in them
    for (let round = 0; round < 2; round++) {
        for (const button of document.querySelectorAll('button, [role=button], [role=tab], [role=option]')) {
            if (button.isConnected)
                await act(async () => { fireEvent.click(button); });
        }
    }
});

function pick(widgets: object, names: readonly string[]): object {
    return Object.fromEntries(Object.entries(widgets).filter(([name]) => names.includes(name)));
}
