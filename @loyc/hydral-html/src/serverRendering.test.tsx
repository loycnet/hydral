import '@loyc/hydral/react/plain';

import { c, e, initUi, m, simpleReactivityAdapter } from '@loyc/hydral/react';
import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vitest';
import type { ReactElement } from 'react';

import { htmlHead } from './head.js';

// Hydral does not support server-side rendering yet: a server's HTML lacks the styles, and the language
// is global. These tests keep it possible: widgets render without a DOM, and React can take over
// the HTML in a browser.

const { box } = simpleReactivityAdapter, options = ['Red', 'Green', 'Blue'];
const icon = { terminalText: '✓', layers: [{ d: 'M0 0h9v9z' }] };
const widgets: Record<string, () => ReactElement> = {
    TextBox: () => <e.TextBox label="Name" value={box('a')} tooltip="Tip"/>,
    TextArea: () => <e.TextArea label="Notes" value={box('a')}/>,
    NumberBox: () => <e.NumberBox label="Volume" value={box(1234.5)} step={1} unit="L"/>,
    Slider: () => <e.Slider label="Level" value={box(5)}/>,
    Stepper: () => <e.Stepper label="Copies" value={box(5)}/>,
    CheckBox: () => <e.CheckBox label="Alarms" value={box(true)}/>,
    Switch: () => <e.Switch label="Pump" value={box(true)}/>,
    RadioGroup: () => <e.RadioGroup label="Color" value={box('Red')} options={options}/>,
    SegmentedControl: () => <e.SegmentedControl label="Color" value={box('Red')} options={options}/>,
    Select: () => <e.Select label="Color" value={box('Red')} options={options}/>,
    'Select (searchable)': () => <e.Select label="Color" value={box('Red')} options={options} searchable/>,
    ListBox: () => <e.ListBox label="Color" value={box('Red')} options={options}/>,
    'ListBox (virtual)': () => <e.ListBox label="Color" value={box('Red')} options={options} virtualize/>,
    ComboBox: () => <e.ComboBox label="Color" value={box('Red')} options={options}/>,
    ToggleButtons: () => <e.ToggleButtons label="Color" value={box(['Red'])} options={options}/>,
    CheckBoxGroup: () => <e.CheckBoxGroup label="Color" value={box(['Red'])} options={options}/>,
    'FlexRow, FlexCol, Div': () => <c.FlexRow gap={5}><c.FlexCol/><c.Div>Text</c.Div></c.FlexRow>,
    Grid: () => <c.Grid><c.GridRow><m.Span>a</m.Span><m.Span>b</m.Span></c.GridRow></c.Grid>,
    Tabs: () => <c.Tabs selected={box('a')} tabs={[{ id: 'a', label: 'A', content: 'Content' }]}/>,
    Scroller: () => <c.Scroller>Text</c.Scroller>,
    SplitPane: () => (
        <c.SplitPane left={{ size: 100 }} right={{ size: 100 }}><m.Span>A</m.Span><m.Span>B</m.Span></c.SplitPane>
    ),
    GroupBox: () => <c.GroupBox title="Title">Text</c.GroupBox>,
    Expander: () => <c.Expander title="Title" open>Text</c.Expander>,
    ButtonBar: () => <c.ButtonBar><m.Button>A</m.Button><m.Button>B</m.Button></c.ButtonBar>,
    'Modal, open': () => <c.Modal open={box(true)} title="Title">Text</c.Modal>,
    'Popup, open': () => <c.Popup open={box(true)}>Text</c.Popup>,
    'Button with a nested style': () => <m.Button style={{ color: 'red', '&:hover': { color: 'blue' } }}>A</m.Button>,
    MenuButton: () => <m.MenuButton items={[]}>A</m.MenuButton>,
    ContextMenu: () => <m.ContextMenu items={[]}>A</m.ContextMenu>,
    'Heading, Link, Separator': () => <><m.Heading level={2}>A</m.Heading><m.Link href="/">B</m.Link><m.Separator/></>,
    'Icon, Image': () => <><m.Icon icon={icon}/><m.Image src="a.png" alt="A"/></>,
    ProgressBar: () => <m.ProgressBar value={0.5}/>,
};

afterEach(() => vi.unstubAllGlobals());

test.each(Object.keys(widgets))('%s renders without a DOM, and React can take over its HTML', async name => {
    initUi({ heads: htmlHead, reactivity: simpleReactivityAdapter });
    const missing = ['document', 'window', 'navigator', 'Element', 'HTMLElement', 'ResizeObserver'];
    missing.forEach(global => vi.stubGlobal(global, undefined));
    const html = renderToString(widgets[name]());
    vi.unstubAllGlobals();

    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = html;
    const problems = vi.fn(), logError = vi.spyOn(console, 'error').mockImplementation(problems);
    const root = await act(async () => hydrateRoot(container, widgets[name](), { onRecoverableError: problems }));
    expect(problems.mock.calls).toEqual([]);
    logError.mockRestore();
    act(() => root.unmount());
    container.remove();
});
