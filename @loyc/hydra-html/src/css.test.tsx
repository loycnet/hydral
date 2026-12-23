import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, expect, test, vi } from 'vitest';

import { compileDefaults } from './compileDefaults.js';

beforeEach(() => document.head.replaceChildren());

/** Loads a new copy of the head, which has put no CSS on the page, and what renders its widgets (new
 *  too, since Preact fails if the page has two copies of it). */
async function loadHead() {
    vi.resetModules();
    return { ...await import('./index.js'), render: (await import('@testing-library/react')).render };
}

test('css.ts is up to date (if not, run `npm run css -w @loyc/hydra-html`)', () => {
    const file = join(fileURLToPath(import.meta.url), '../css.ts');
    expect(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).toBe(compileDefaults());
});

test('widgets install only their CSS, in the order of defaults.ts and before themes', async () => {
    const {
        Button, ButtonBar, buttonBarCss, buttonCss, flexCss, FlexRow, installTheme, render, sliderCss,
    } = await loadHead();
    const remove = installTheme({ Button: { color: 'green' } });
    render(<ButtonBar/>);
    render(<Button/>);
    render(<FlexRow/>);
    const css = document.head.textContent!;
    const places = [flexCss[1], buttonCss[1], buttonBarCss[1], 'color: green'].map(text => css.indexOf(text));
    expect(places[0]).toBeGreaterThan(0);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(css).not.toContain(sliderCss[1]);
    remove();
    expect(document.head.textContent).not.toContain('green');
});

test('names that a theme extends pass their rules on, both the rules of the head and of themes', async () => {
    const { Button, installTheme, render } = await loadHead();
    render(<Button/>);
    const remove = installTheme({ '.big': { extends: ['Button'] }, TextBox: { color: 'green' } });
    expect(document.head.textContent).toContain(':is(.h-Button, .big):hover{');
    // ComboBox extends TextBox in the head
    expect(document.head.textContent).toMatch(/:is\(\.h-TextBox, \.h-ComboBox\) \{\s*color: green/);
    remove();
    expect(document.head.textContent).not.toContain('.big');
});

test('without `htmlStyles`, flat styles work and nested ones explain what is missing', async () => {
    const { Button, render } = await loadHead();
    const { container } = render(<Button style={{ color: 'red' }}/>);
    expect(container.querySelector('button')!.style.color).toBe('red');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Button style={{ '&:hover': { color: 'red' } }}/>)).toThrow('needs `htmlStyles`');
});
