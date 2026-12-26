import { beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => document.head.replaceChildren());

/** Loads a new copy of the head, which has put no CSS on the page, and what renders its widgets (new
 *  too, since Preact fails if the page has two copies of it). */
async function loadHead() {
    vi.resetModules();
    return { ...await import('../index.js'), render: (await import('@testing-library/react')).render };
}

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

test('with `htmlStyles`, nested styles also take numbers as colors', async () => {
    const { Button, htmlStyles, render } = await loadHead();
    htmlStyles.setUp();
    const { container } = render(<Button style={{ borderColor: 0x00ff00, '&:hover': { color: 0xff0000 } }}/>);
    expect(container.querySelector('button')!.style.borderColor).toBe('rgb(0, 255, 0)');
    expect(document.head.textContent).toContain('color: #ff0000');
});

test('without `htmlStyles`, flat styles work and nested ones explain what is missing', async () => {
    const { Button, render } = await loadHead();
    const { container } = render(<Button style={{ color: 'red', backgroundColor: 0x0000ff, width: 10 }}/>);
    const { color, backgroundColor, width } = container.querySelector('button')!.style;
    expect([color, backgroundColor, width]).toEqual(['red', 'rgb(0, 0, 255)', '10px']);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Button style={{ '&:hover': { color: 'red' } }}/>)).toThrow('needs `htmlStyles`');
});

test('the default styles of a library come after the head\'s and before themes, whenever it adds them', async () => {
    const { Button, htmlStyles, installTheme, render } = await loadHead();
    const { addDefaultStyles } = await import('@loyc/hydral/css');
    const early = { '.acme': { color: 'red', extends: ['Button'] } };
    addDefaultStyles(early);
    addDefaultStyles(early);
    installTheme({ '.acme': { color: 'green' } });
    htmlStyles.setUp();
    addDefaultStyles({ '.acme': { color: 'blue' } });
    render(<Button className="acme"/>);
    const css = document.head.textContent!;
    expect(css).toMatch(/@layer hydral-head, hydral-library-1, hydral-library-2, hydral-theme-1;/);
    expect(css).toMatch(/@layer hydral-library-1 \{\s*\.acme \{\s*color: red/);
    expect(css).toContain(':is(.h-Button, .acme):hover{');
});

test('a library\'s default styles explain what is missing if no head applies them', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
        for (const hasStyles of [true, false]) {
            const { htmlStyles } = await loadHead();
            const { addDefaultStyles } = await import('@loyc/hydral/css');
            addDefaultStyles({ '.acme': { color: 'red' } });
            if (hasStyles)
                htmlStyles.setUp();
            addDefaultStyles({ '.acme2': { color: 'red' } });
            vi.runAllTimers();
            expect(warn).toHaveBeenCalledTimes(hasStyles ? 0 : 1);
        }
        expect(warn.mock.lastCall![0]).toContain('add `Styles`');
    } finally {
        vi.useRealTimers();
        warn.mockRestore();
    }
});
