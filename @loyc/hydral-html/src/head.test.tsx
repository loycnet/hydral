import { copyBlobToClipboard, holdValue } from '@loyc/hydral';
import {
    c, e, type FieldEditorFrameProps, initUi, installTheme, isHtmlHead, m, useClipboard,
} from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { logEdits } from '../../../test-kit/editLog.js';
import { describeHeadConformance, WithHeld } from '../../../test-kit/headConformance.js';
import { describeSvgConformance } from '../../../test-kit/svgConformance.js';
import { htmlHead } from './head.js';

describeHeadConformance('HTML head', htmlHead);
describeSvgConformance(htmlHead);

describe('T71 HTML head: c.Html and accessibility props', () => {
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(cleanup);

    test('c.Html renders its HTML children, not its fallback, and isHtmlHead is true', () => {
        const { container } = render(<c.FlexCol>
            <c.Html fallback={<m.Span>Fallback</m.Span>}>
                <iframe title="Frame"/><div style={{ float: 'right' }}/>
            </c.Html>
        </c.FlexCol>);
        expect(screen.getByTitle('Frame').tagName).toBe('IFRAME');
        expect(container.querySelector('div[style*="float"]')).toBeTruthy();
        expect(screen.queryByText('Fallback')).toBeNull();
        expect(isHtmlHead()).toBe(true);
    });

    test('widgets put role, aria-* and title on their roots, without replacing labels or headings', () => {
        render(<>
            <c.FlexCol role="region" aria-label="Pumps" title="All pumps" aria-busy>
                <m.Span aria-hidden title="Hint">*</m.Span>
                <m.Button title="Saves" aria-describedby="help">Save</m.Button>
                <c.ButtonBar role="toolbar" aria-label="Tools"/>
                <e.TextBox label="Name" value={holdValue('a')} aria-describedby="help" title="Your name"/>
                <c.GroupBox title="Group" aria-label="Grouped"/>
            </c.FlexCol>
        </>);
        const region = screen.getByRole('region', { name: 'Pumps' });
        expect([region.title, region.getAttribute('aria-busy')]).toEqual(['All pumps', 'true']);
        expect(screen.getByText('*').getAttribute('aria-hidden')).toBe('true');
        expect(screen.getByText('*').title).toBe('Hint');
        const button = screen.getByRole('button', { name: 'Save' });
        expect([button.title, button.getAttribute('aria-describedby')]).toEqual(['Saves', 'help']);
        expect(screen.getByRole('toolbar', { name: 'Tools' })).toBeTruthy();
        const input = screen.getByLabelText('Name');
        const field = input.closest('.h-Field')!;
        expect([field.getAttribute('aria-describedby'), field.getAttribute('title')]).toEqual(['help', 'Your name']);
        const group = screen.getByRole('group', { name: 'Grouped' });
        expect(group.hasAttribute('title')).toBe(false);
    });

    test('Span renders the first tag class, checking className before class', () => {
        render(<>
            <m.Span class="b">Bold</m.Span>
            <m.Span className="x" class="code">Code</m.Span>
            <m.Span className="em" class="b code">Emphasis</m.Span>
            <m.Span class="x strong i">Strong</m.Span>
            <m.Span class="bold">Plain</m.Span>
        </>);
        expect(['Bold', 'Code', 'Emphasis', 'Strong', 'Plain'].map(text => screen.getByText(text).tagName))
            .toEqual(['B', 'CODE', 'EM', 'STRONG', 'SPAN']);
    });

    test('Heading renders the HTML element for each level', () => {
        const levels = [1, 2, 3, 4, 5, 6] as const;
        render(<>{levels.map(level => <m.Heading key={level} level={level}>Title {level}</m.Heading>)}</>);
        for (const level of levels) {
            expect(screen.getByRole('heading', { level, name: `Title ${level}` }).tagName).toBe(`H${level}`);
        }
    });
});

describe('HTML head', () => {
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(() => {
        cleanup();
        initUi({ heads: htmlHead });
    });

    test('Bug_2026_12_A: in right-to-left text, ArrowLeft selects the next tab', () => {
        render(<div dir="rtl"><WithHeld initial="a" render={selected =>
            <c.Tabs selected={selected} tabs={[{ id: 'a', label: 'Alpha', content: 'A' },
                                               { id: 'b', label: 'Beta', content: 'B' }]}/>}/></div>);
        fireEvent.keyDown(screen.getByRole('tab', { name: 'Alpha' }), { key: 'ArrowLeft' });
        expect(screen.getByRole('tab', { name: 'Beta' }).getAttribute('aria-selected')).toBe('true');
    });

    test('m.Icon: a labeled icon is an image; its faint layer has the opacity --h-icon-faint (0.3)', () => {
        const { container } = render(<m.Icon aria-label="Done" icon={{ terminalText: '✓', layers: [
            { d: 'M0 0h9v9z', color: 'faint' }, { d: 'M1 1h2v2z' },
        ] }}/>);
        const svg = container.querySelector('svg')!;
        expect([svg.getAttribute('role'), svg.getAttribute('class')]).toEqual(['img', 'h-Svg icon']);
        expect([...svg.querySelectorAll('path')].map(path => path.getAttribute('class'))).toEqual(['h-faint', null]);
        expect(document.head.textContent).toContain('.h-Svg.icon .h-faint{opacity:var(--h-icon-faint, 0.3)}');
    });

    test('T16: replacing m.FieldEditorFrame changes the frame of every editor', () => {
        const MyField = (p: FieldEditorFrameProps) => <div data-testid="my-field">{p.children}</div>;
        initUi({ heads: [htmlHead, { m: { FieldEditorFrame: MyField } }] });
        render(<><e.TextBox value={holdValue('a')}/><e.CheckBox value={holdValue(true)}/></>);
        expect(screen.getAllByTestId('my-field')).toHaveLength(2);
    });

    test('widget roots get type classes, states and the user class', () => {
        const { container } = render(<e.TextBox className="wide" value={{ get: () => 'a' }}/>);
        const root = container.firstElementChild!;
        expect(root.className).toBe('h-Field h-TextBox wide');
        expect(root.getAttribute('data-state')).toBe('read-only label-left');
    });

    test('a label on the border comes first in the control, before the frame whose border runs through it', () => {
        render(<e.NumberBox label="Temperature" labelPlacement="border" value={holdValue(20)} step={1}/>);
        const label = screen.getByText('Temperature');
        expect(label.parentElement!.className).toBe('h-control');
        expect(label.nextElementSibling!.className).toBe('h-frame');
    });

    test('class adds classes after className; Spans with the class of an HTML tag get its style', () => {
        const { container } = render(<>
            <e.TextBox className="wide" class="tall" value={{ get: () => 'a' }}/>
            <m.Span class="b">Bold</m.Span>
        </>);
        expect(container.firstElementChild!.className).toBe('h-Field h-TextBox wide tall');
        expect(screen.getByText('Bold').className).toBe('h-Span b');
        expect(document.head.textContent).toContain('.h-Span.b{font-weight:bold}');
    });

    test('a flat style is inline; a style with nested rules becomes a generated class', () => {
        const { container } = render(<>
            <m.Button style={{ color: 'red' }}>Flat</m.Button>
            <m.Button style={{ color: 'red', '&:hover': { color: 'blue' } }}>Nested</m.Button>
        </>);
        const [flat, nested] = [...container.querySelectorAll('button')];
        expect([flat.style.color, flat.className]).toEqual(['red', 'h-Button']);
        // `color` stays in the generated class so `&:hover` is not beaten by an inline style
        expect(nested.style.color).toBe('');
        const generated = nested.className.split(' ')[1];
        expect(generated).toMatch(/^h_/);
        expect(document.head.textContent)
            .toContain(`.${generated}:hover {\n  color: blue;\n}`);
    });

    test('a nested style has the same class in two copies of the head, such as a server and a browser', async () => {
        const getClass = async (color: string) => {
            vi.resetModules();
            const { htmlStyles } = await import('./css/themes.js'), { useWidgetStyle } = await import('./css/styling.js');
            htmlStyles.setUp();
            let className = '';
            function Probe() {
                className = useWidgetStyle('Probe', { style: { '&:hover': { color } } }).className;
                return null;
            }
            render(<Probe/>);
            return className;
        };
        const red = await getClass('red');
        expect([await getClass('blue') === red, await getClass('red') === red]).toEqual([false, true]);
    });

    test('non-conflicting flat properties go inline so dynamic values share one compiled class', () => {
        const { container } = render(<>
            <m.Button style={{ width: 100, '--chip': 'red', '&:hover': { color: 'var(--chip)' } }}>One</m.Button>
            <m.Button style={{ width: 200, '--chip': 'blue', '&:hover': { color: 'var(--chip)' } }}>Two</m.Button>
        </>);
        const [one, two] = [...container.querySelectorAll('button')];
        expect([one.style.width, one.style.getPropertyValue('--chip')]).toEqual(['100px', 'red']);
        expect([two.style.width, two.style.getPropertyValue('--chip')]).toEqual(['200px', 'blue']);
        expect(one.className).toBe(two.className);
    });

    test('ancestor self-rules keep conflicting flat properties in the class; undefined nested rules are skipped',
         () => {
        const { container } = render(<>
            <m.Button style={{ color: 'black', '.dark &': { color: 'white' } }}>Themed</m.Button>
            <m.Button style={{ width: 80, '&:hover': undefined }}>Conditional</m.Button>
        </>);
        const [themed, conditional] = [...container.querySelectorAll('button')];
        expect(themed.style.color).toBe('');
        expect(conditional.style.width).toBe('80px');
        expect(conditional.className).toBe('h-Button');
    });

    test('the default sheet and themes are compiled into layers', () => {
        render(<m.Button>Go</m.Button>);
        const uninstall = installTheme({ Button: { color: 'green' } });
        const css = document.head.textContent!;
        const layer = css.match(/@layer hydral-head, (hydral-theme-\d+);/)?.[1];
        expect(layer).toBeTruthy();
        expect(css).toContain(`@layer ${layer} {\n.h-Button {\n  color: green;`);
        uninstall();
        expect(document.head.textContent).not.toContain(layer);
    });

    test('Regression_2026_12_ThemeRemovalPreservesIndependentLayers', () => {
        const removeFirst = installTheme({ Button: { color: 'red' } });
        const removeSecond = installTheme({ Button: { color: 'blue' } });
        removeFirst();
        const removeThird = installTheme({ Button: { color: 'green' } });
        const css = document.head.textContent!;
        const layers = [...css.matchAll(/@layer (hydral-theme-\d+) \{/g)].map(match => match[1]);
        expect(new Set(layers).size).toBe(2);
        removeFirst();
        expect(document.head.textContent).toContain('color: green;');
        removeSecond();
        removeThird();
    });

    test('Regression_2026_12_R1: Slider refuses fractions when `integer`', () => {
        const level = holdValue(1);
        render(<e.Slider label="Level" value={level} step={0.5} integer/>);
        fireEvent.change(screen.getByLabelText('Level'), { target: { value: '1.5' } });
        expect(screen.getByText('Please enter a whole number')).toBeTruthy();
        expect(level.get()).toBe(1);
    });

    test("Regression_2026_12_R3: the app's htmlInput ref and onChange still work", () => {
        const ref = createRef<HTMLInputElement>();
        const typed: string[] = [];
        render(<>
            <e.NumberBox label="Count" value={holdValue(1)} htmlInput={{ ref }}/>
            <e.TextBox label="Name" value={holdValue('')} htmlInput={{ onChange: ev => typed.push(ev.target.value) }}/>
        </>);
        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ann' } });
        expect([ref.current, typed]).toEqual([screen.getByLabelText('Count'), ['Ann']]);
    });

    test('a password box\'s htmlInput can replace its autoComplete', () => {
        render(<e.TextBox label="New" value={holdValue('')} isPassword htmlInput={{ autoComplete: 'new-password' }}/>);
        expect(screen.getByLabelText<HTMLInputElement>('New').autocomplete).toBe('new-password');
    });

    test.each(['CheckBox', 'Switch'] as const)('%s labels use the label column unless labelAfter', type => {
        const Editor = e[type];
        const heated = holdValue(false), alarms = holdValue(false);
        render(<>
            <Editor label="Heated" value={heated}/>
            <Editor label="Alarms" labelAfter value={alarms}/>
        </>);
        expect(screen.getByText('Heated').className).toBe('h-label');
        expect(screen.getByText('Alarms').parentElement!.className).toBe('h-check');
        const role = type === 'CheckBox' ? 'checkbox' : 'switch';
        expect(screen.getByRole(role, { name: 'Heated' })).toBe(screen.getByLabelText('Heated'));
        expect(screen.getByRole(role, { name: 'Alarms' })).toBe(screen.getByLabelText('Alarms'));
        fireEvent.click(screen.getByText('Heated'));
        fireEvent.click(screen.getByText('Alarms'));
        expect([heated.get(), alarms.get()]).toEqual([true, true]);
    });
});

describe('T84 HTML head: preview', () => {
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(cleanup);

    test('a click at the start of a Slider without a value stores its minimum', () => {
        const level = holdValue<number | undefined>(undefined);
        render(<e.Slider label="Level" value={level} min={5} unit="kg"/>);
        expect(document.querySelector('.h-value')!.textContent).toBe('');
        fireEvent.pointerDown(screen.getByLabelText('Level'));
        fireEvent.pointerUp(window);
        expect(level.get()).toBe(5);
    });

    test('dragging a Slider previews values and stores the last on release; Escape cancels; keys store', () => {
        const { log, ...edits } = logEdits(10);
        render(<e.Slider label="Level" {...edits}/>);
        const slider = screen.getByLabelText<HTMLInputElement>('Level');
        const changeTo = (value: number) => fireEvent.change(slider, { target: { value: String(value) } });
        fireEvent.pointerDown(slider);
        changeTo(20);
        changeTo(30);
        expect([edits.value.get(), slider.value]).toEqual([10, '30']);
        fireEvent.pointerUp(window);
        fireEvent.pointerDown(slider);
        changeTo(40);
        fireEvent.keyDown(slider, { key: 'Escape' });
        changeTo(50); // Ignored until the pointer comes up
        fireEvent.pointerUp(window);
        changeTo(31); // As from an arrow key
        expect([edits.value.get(), slider.value, log]).toEqual([31, '31', [
            [20, false], [30, false], [30, true], ['set', 30], [40, false], [30, false], [31, true], ['set', 31],
        ]]);
    });

    test('holding a stepper button previews each step, and releasing it stores the last', () => {
        vi.useFakeTimers();
        Object.assign(SVGElement.prototype, { setPointerCapture: vi.fn() });
        try {
            const { log, ...edits } = logEdits(5);
            const { container } = render(<e.NumberBox label="Count" {...edits} step={1}/>);
            const up = container.querySelector('.h-up')!;
            fireEvent.pointerDown(up, { pointerId: 1 });
            act(() => vi.advanceTimersByTime(1000)); // (1 s / 0.5 s)² = 4 steps in all
            expect([edits.value.get(), screen.getByLabelText<HTMLInputElement>('Count').value]).toEqual([5, '9']);
            fireEvent.pointerUp(up, { pointerId: 1 });
            expect([edits.value.get(), log.slice(-2), log.slice(0, -2).every(entry => entry[1] === false)])
                .toEqual([9, [[9, true], ['set', 9]], true]);
        } finally {
            Reflect.deleteProperty(SVGElement.prototype, 'setPointerCapture');
            vi.useRealTimers();
        }
    });

    test('Regression_2026_12_PreviewUnmount: removing a dragged Slider cancels its pending value', () => {
        const { log, ...edits } = logEdits(10);
        const { unmount } = render(<e.Slider label="Level" {...edits}/>);
        const slider = screen.getByLabelText<HTMLInputElement>('Level');
        fireEvent.pointerDown(slider);
        fireEvent.change(slider, { target: { value: '30' } });
        unmount();
        fireEvent.pointerUp(window);
        expect([edits.value.get(), log]).toEqual([10, [[30, false], [10, false]]]);
    });

    test('Regression_2026_12_LiveSliderUnmount: removing a Slider without preview keeps the stored value', () => {
        const value = holdValue(10);
        const { unmount } = render(<e.Slider label="Level" value={value}/>);
        const slider = screen.getByLabelText<HTMLInputElement>('Level');
        fireEvent.pointerDown(slider);
        fireEvent.change(slider, { target: { value: '30' } });
        unmount();
        fireEvent.pointerUp(window);
        expect(value.get()).toBe(30);
    });
});

describe('T107 HTML head: useClipboard', () => {
    test('reaches navigator.clipboard, and reads undefined where the browser refuses', async () => {
        initUi({ heads: htmlHead });
        const written: string[] = [];
        let refuses = false;
        vi.stubGlobal('navigator', { clipboard: {
            writeText: async (text: string) => written.push(text),
            readText: async () => refuses ? Promise.reject(new Error('NotAllowedError')) : 'pasted',
        } });
        try {
            const clipboard = useClipboard(); // Uses no React hooks in this head
            clipboard.writeText('copied');
            expect([written, await clipboard.readText()]).toEqual([['copied'], 'pasted']);
            refuses = true;
            expect(await clipboard.readText()).toBeUndefined();
            expect(await copyBlobToClipboard(new Blob())).toBe(false);
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
