import '@loyc/hydral/react/colorSelect';
import '@loyc/hydral/react/dateTimeBox';

import { getLanguage, holdValue, setLanguage } from '@loyc/hydral';
import { c, composeHeads, e, initUi, m, s, type Head } from '@loyc/hydral/react';
import CalendarToday from '@loyc/hydral-icons/CalendarToday';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, test } from 'vitest';

import { htmlHead } from './head.js';
import * as parts from './partial-heads.js';

const saved = { e: { ...e }, c: { ...c }, m: { ...m }, s: { ...s } };
afterEach(() => {
    cleanup();
    initUi({ heads: saved });
});

test('Select alone can open a searchable list when the list grows past 20 options', () => {
    initUi({ heads: [parts.Select] });
    const list = Array.from({ length: 21 }, (_, i) => 'Item ' + i);
    render(<e.Select label="Item" value={holdValue(list[0])} list={list}/>);
    fireEvent.click(screen.getByRole('combobox'));
    expect(screen.getByRole('listbox')).toBeTruthy();
    expect(screen.getByLabelText('Search')).toBeTruthy();
});

test('Hydral\'s own phrases are translated only with the partial head Translations', () => {
    const language = getLanguage(), list = ['a', 'b'];
    setLanguage('de');
    try {
        initUi({ heads: [parts.Select] });
        render(<e.Select label="Item" value={holdValue('a')} list={list} searchable/>);
        fireEvent.click(screen.getByRole('combobox'));
        expect(screen.getByLabelText('Search')).toBeTruthy();
        cleanup();
        initUi({ heads: [parts.Select, parts.Translations] });
        render(<e.Select label="Item" value={holdValue('a')} list={list} searchable/>);
        fireEvent.click(screen.getByRole('combobox'));
        expect(screen.getByLabelText('Suchen')).toBeTruthy();
    } finally {
        setLanguage(language);
    }
});

test('every HTML widget has a partial head, with styles available separately', () => {
    const { NativeSelect, ...defaults } = parts;
    const combined = composeHeads(...Object.values(defaults));
    for (const key of ['e', 'c', 'm', 's'] as const)
        expect(combined[key]).toEqual(htmlHead[key]);
});

test('a password box includes its reveal button and drawing dependencies', () => {
    initUi({ heads: [parts.TextBox] });
    render(<e.TextBox label="Password" value={holdValue('secret')} isPassword/>);
    expect(screen.getByRole('button').querySelector('svg')).toBeTruthy();
});

describe('each partial head has the widgets that its widget needs', () => {
    const field = { label: 'Field', tooltip: 'Help' }, list = ['a', 'b'];
    const text = () => holdValue('a'), number = () => holdValue(1), chosen = () => holdValue(['a']);
    const items = [{ label: 'Cut' }, '-' as const, { label: 'Wrap', checked: holdValue(true) },
                   { label: 'More', submenu: [{ label: 'Copy' }] }];
    const tabs = [{ id: 'a', label: 'Alpha', content: 'A content', closable: true }];

    /** Renders each widget with the features that use other widgets, and opens what it can open. */
    const examples: Record<Exclude<keyof typeof parts, 'Styles' | 'Translations'>,
                           [render: () => ReactNode, open?: () => void]> = {
        TextBox: [() => <e.TextBox {...field} value={text()} isPassword/>],
        TextArea: [() => <e.TextArea {...field} value={text()}/>],
        NumberBox: [() => <e.NumberBox {...field} value={number()} step={1} unit="kg"/>],
        Slider: [() => <e.Slider {...field} value={number()} unit="kg" blank={0}/>],
        Stepper: [() => <e.Stepper {...field} value={number()} unit="kg" blank={0}/>],
        CheckBox: [() => <e.CheckBox {...field} value={holdValue(true)} labelAfter/>],
        Switch: [() => <e.Switch {...field} value={holdValue(true)}/>],
        RadioGroup: [() => <e.RadioGroup {...field} value={text()} list={list}/>],
        SegmentedControl: [() => <e.SegmentedControl {...field} value={text()} list={list}/>],
        ListBox: [() => <e.ListBox {...field} value={text()} list={list}/>],
        Select: [() => <e.Select {...field} value={text()} list={list} searchable/>,
                 () => fireEvent.click(screen.getByRole('combobox'))],
        NativeSelect: [() => <e.Select {...field} value={text()} list={list}/>],
        ComboBox: [() => <e.ComboBox {...field} value={text()} list={list}/>, () => pressArrowDown('Field')],
        ToggleButtons: [() => <e.ToggleButtons {...field} value={chosen()} list={list}/>],
        CheckBoxGroup: [() => <e.CheckBoxGroup {...field} value={chosen()} list={list}/>],
        Popup: [() => <c.Popup open={holdValue(true)}>Popup</c.Popup>],
        Modal: [() => <c.Modal open={holdValue(true)} title="Title" buttons={[{ label: 'OK' }]}>Content</c.Modal>],
        FlexRow: [() => <c.FlexRow>Content</c.FlexRow>],
        FlexCol: [() => <c.FlexCol>Content</c.FlexCol>],
        Div: [() => <c.Div>Content</c.Div>],
        Html: [() => <c.Html fallback="Fallback"><b>Content</b></c.Html>],
        Grid: [() => <c.Grid columns="1fr 1fr">Content</c.Grid>],
        GridRow: [() => <c.GridRow>Content</c.GridRow>],
        GroupBox: [() => <c.GroupBox title="Title">Content</c.GroupBox>],
        Expander: [() => <c.Expander title="Title">Content</c.Expander>, () => click('Title')],
        ButtonBar: [() => <c.ButtonBar>Content</c.ButtonBar>],
        SplitPane: [() => <c.SplitPane left={{ size: 100 }}><p>Left</p><p>Right</p></c.SplitPane>],
        Scroller: [() => <c.Scroller scrollBars="stumpy">Content</c.Scroller>],
        Tabs: [() => <c.Tabs tabs={tabs} selected={text()} onClose={() => {}}/>],
        TabStrip: [() => <m.TabStrip tabs={tabs} selected={text()} onClose={() => {}}/>],
        TabPanels: [() => <c.TabPanels tabs={tabs} selected={text()} idPrefix="t"/>],
        FieldEditorFrame: [() => <m.FieldEditorFrame {...field} type="Custom">Content</m.FieldEditorFrame>],
        InfoTip: [() => <m.InfoTip>Help</m.InfoTip>],
        Button: [() => <m.Button tooltip="Help">OK</m.Button>],
        Span: [() => <m.Span>Text</m.Span>],
        Heading: [() => <m.Heading level={2}>Text</m.Heading>],
        Link: [() => <m.Link href="https://loyc.net/">Home</m.Link>],
        Image: [() => <m.Image src="https://loyc.net/tank.png" alt="A tank"/>],
        ProgressBar: [() => <m.ProgressBar value={0.5}/>],
        Draggable: [() => <m.Draggable xValue={number()}>Handle</m.Draggable>],
        Svg: [() => <m.Svg><s.Circle r={5}/></m.Svg>],
        Icon: [() => <m.Icon icon={CalendarToday}/>],
        StepperButtons: [() => <m.StepperButtons stepBy={() => {}}/>],
        HScrollBar: [() => <m.HScrollBar/>],
        VScrollBar: [() => <m.VScrollBar/>],
        Separator: [() => <m.Separator/>],
        Menu: [() => <m.Menu open={holdValue(true)} items={items}/>,
               () => fireEvent.mouseEnter(screen.getByRole('menuitem', { name: 'More' }))],
        MenuButton: [() => <m.MenuButton items={items}>Actions</m.MenuButton>, () => click('Actions')],
        ContextMenu: [() => <m.ContextMenu items={items}><p>Tank</p></m.ContextMenu>,
                      () => fireEvent.contextMenu(screen.getByText('Tank'))],
    };
    test.for(Object.entries(examples))('%s', ([name, [renderExample, open]]) => {
        // `saved` has only entries that throw, except for the date and color editors
        initUi({ heads: [saved, parts[name as keyof typeof parts]] });
        render(renderExample());
        open?.();
        expect(document.body.childElementCount).toBeGreaterThan(0);
    });
});

test('date, time and color editors open their pickers with the partial heads that the manual lists', () => {
    const { TextBox, Popup, FlexCol, FlexRow, Span, ListBox, Div, CheckBox } = parts;
    const calendar = [TextBox, Popup, FlexCol, FlexRow, Span];
    openPickers(calendar, <e.DateBox label="Field" value={holdValue(new Date())}/>, 'Choose a date');
    openPickers([TextBox, Popup, ListBox], <e.TimeBox label="Field" value={holdValue(0)}/>, 'Choose a time');
    openPickers([...calendar, ListBox], <e.DateTimeBox label="Field" value={holdValue(new Date())}/>,
                'Choose a date', 'Choose a time');
    openPickers([TextBox, Popup, FlexCol, FlexRow, Div, CheckBox],
                <e.ColorSelect label="Field" value={holdValue('#ffffff')} noneLabel="None" noneValue=""
                               allowTransparent/>, 'Choose a color');

    function openPickers(heads: Head[], editor: ReactNode, ...buttons: string[]) {
        cleanup();
        initUi({ heads: [saved, ...heads] });
        render(editor);
        for (const name of buttons) {
            const button = screen.getByRole('button', { name });
            fireEvent.click(button);
            expect(button.getAttribute('aria-expanded')).toBe('true');
        }
    }
});

function click(text: string) {
    fireEvent.click(screen.getByText(text));
}

function pressArrowDown(label: string) {
    const input = screen.getByLabelText(label);
    act(() => input.focus());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
}
