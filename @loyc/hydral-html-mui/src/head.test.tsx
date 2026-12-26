import { holdProps, holdValue, Message } from '@loyc/hydral';
import { c, e, initUi, IssuesContext, m, useHeldState } from '@loyc/hydral/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { config as transitionConfig } from 'react-transition-group';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { logEdits } from '../../../test-kit/editLog.js';
import { describeHeadConformance, WithHeld } from '../../../test-kit/headConformance.js';
import { describeSvgConformance } from '../../../test-kit/svgConformance.js';
import { getHtmlHeadColors } from './css/colors.js';
import { htmlMuiHead } from './head.js';

// MUI's transitions leave timers running after their components unmount, which the conformance tests
// count; react-transition-group's switch for tests skips them
transitionConfig.disabled = true;

describeHeadConformance('MUI head', htmlMuiHead);
describeSvgConformance(htmlMuiHead);

describe('T60 MUI head', () => {
    beforeAll(() => initUi({ heads: htmlMuiHead }));
    afterEach(cleanup);

    test('text editors are MUI outlined inputs whose label floats in the border by default', () => {
        render(<e.TextBox label="Name" value={holdValue('Ann')}/>);
        const input = screen.getByLabelText<HTMLInputElement>('Name');
        expect(input.closest('.MuiOutlinedInput-root')).toBeTruthy();
        expect(screen.getByText('Name', { selector: 'label' }).className).toContain('MuiInputLabel-outlined');
        // The notch in the outline is as wide as the label, whose text CSS draws there
        expect(input.closest('.MuiOutlinedInput-root')!.querySelector('legend .h-notch')!.getAttribute('data-label'))
            .toBe('Name');
    });

    test('text editors follow the variant that the MUI theme gives to text fields', () => {
        const theme = createTheme({ components: { MuiTextField: { defaultProps: { variant: 'filled' } } } });
        render(
            <ThemeProvider theme={theme}>
                <e.TextBox label="Name" value={holdValue('Ann')}/>
                <e.Select label="Prey" value={holdValue('Goat')} list={['Goat', 'Knight']}/>
                <e.NumberBox label="Age" labelPlacement="left" value={holdValue(900)}/>
            </ThemeProvider>);
        for (const name of ['Name', 'Prey', 'Age'])
            expect(screen.getByLabelText(name).closest('.MuiFilledInput-root')).toBeTruthy();
        expect(screen.getByText('Name', { selector: 'label' }).className).toContain('MuiInputLabel-filled');
        expect(document.querySelector('.MuiOutlinedInput-root, .h-notch')).toBeNull();
        // Without a label inside, the text is centered, by MUI's smaller padding
        expect(getComputedStyle(screen.getByLabelText('Age')).paddingTop).toBe('8px');
    });

    test.each(['filled', 'standard'] as const)(
        'Bug_2026_12_MuiInputVariant: %s preserves input classes and refs', variant => {
            const theme = createTheme({ components: { MuiTextField: { defaultProps: { variant } } } });
            const rootRef = createRef<HTMLDivElement>(), inputRef = createRef<HTMLInputElement>();
            render(<ThemeProvider theme={theme}>
                <e.TextBox label="Name" value={holdValue('Ann')} muiInput={{
                    ref: rootRef, inputRef, classes: { root: 'custom-root', input: 'custom-input' },
                }}/>
            </ThemeProvider>);
            const input = screen.getByLabelText('Name');
            expect(inputRef.current).toBe(input);
            expect(rootRef.current).toBe(input.closest('.MuiInputBase-root'));
            expect(rootRef.current!.classList.contains('custom-root')).toBe(true);
            expect(input.classList.contains('custom-input')).toBe(true);
        });

    test.each(['filled', 'standard'] as const)(
        '%s supports selects, combo boxes, color selects and their labels', variant => {
            const theme = createTheme({ components: { MuiTextField: { defaultProps: { variant } } } });
            const native = holdValue('oil'), selected = holdValue('oil'), city = holdValue('Calgary');
            render(<ThemeProvider theme={theme}>
                <e.Select label="Native" value={native} list={['oil', 'water']}/>
                <e.Select label="Picker" value={selected} htmlNative={false} list={['oil', 'water']}/>
                <e.ComboBox label="City" value={city} list={['Calgary', 'Edmonton']}/>
                <e.ColorSelect label="Fill" value={holdValue('#000000')}/>
            </ThemeProvider>);
            const rootClass = variant === 'filled' ? '.MuiFilledInput-root' : '.MuiInput-root';
            for (const label of ['Native', 'Picker', 'City', 'Fill']) {
                expect(screen.getByLabelText(label).closest(rootClass)).toBeTruthy();
                expect(screen.getByText(label, { selector: 'label' }).className)
                    .toContain('MuiInputLabel-' + variant);
            }
            fireEvent.change(screen.getByLabelText('Native'), { target: { value: '1' } });
            expect(native.get()).toBe('water');
            const picker = screen.getByRole('combobox', { name: 'Picker' });
            picker.focus();
            fireEvent.click(picker);
            const list = within(screen.getByRole('listbox', { name: 'Picker' }));
            fireEvent.click(list.getByRole('option', { name: 'water' }));
            expect(selected.get()).toBe('water');
            expect(document.activeElement).toBe(picker);
            const combo = screen.getByRole('combobox', { name: 'City' });
            fireEvent.change(combo, { target: { value: 'Ed' } });
            fireEvent.keyDown(combo, { key: 'ArrowDown' });
            fireEvent.keyDown(combo, { key: 'Enter' });
            expect(city.get()).toBe('Edmonton');
        });

    test('labels on the left or on top are MUI form labels, and leave the outline without a notch', () => {
        render(<>
            <e.TextBox label="Left" labelPlacement="left" value={holdValue('')}/>
            <e.NumberBox label="Top" labelPlacement="top" value={holdValue(1)}/>
        </>);
        for (const name of ['Left', 'Top']) {
            expect(screen.getByText(name, { selector: 'label' }).className).toContain('MuiFormLabel-root');
            expect(screen.getByLabelText(name).closest('.MuiOutlinedInput-root')!.querySelector('.h-notch')).toBeNull();
        }
        expect(screen.getByLabelText('Left').closest('[data-state]')!.getAttribute('data-state'))
            .toContain('label-left');
    });

    test('widget roots have the class h-Mui<type>, the user\'s classes, states and inline style', () => {
        const { container } = render(<e.TextBox className="wide" style={{ width: 200 }} value={{ get: () => 'a' }}/>);
        const root = container.firstElementChild as HTMLElement;
        expect(root.className).toContain('h-MuiField h-MuiTextBox wide');
        expect(root.getAttribute('data-state')).toBe('read-only label-border');
        expect(root.style.width).toBe('200px');
    });

    test('NumberBox shows its unit and stepper as end adornments of the outlined input', () => {
        render(<e.NumberBox label="Volume" value={holdValue(2)} unit="m³" step={1}/>);
        const outline = screen.getByLabelText('Volume').closest('.MuiOutlinedInput-root')!;
        expect(outline.querySelector('.MuiInputAdornment-positionEnd')!.textContent).toBe('m³');
        expect(outline.querySelector('.MuiInputAdornment-positionEnd .h-StepperButtons')).toBeTruthy();
    });

    test('messages are MUI helper text, and errors mark the field as invalid', () => {
        const issues = new Map([['volume', [new Message('Too much', 'Error')]]]);
        render(<IssuesContext.Provider value={issues}>
            <e.NumberBox label="Volume" value={holdProps({ volume: 1 }, ['volume']).volume}/>
        </IssuesContext.Provider>);
        expect(screen.getByText('Too much').className).toContain('MuiFormHelperText-root');
        expect(screen.getByText('Too much').className).toContain('Mui-error');
    });

    test('buttons are MUI buttons: primary ones contained, others outlined, in the color set given', () => {
        render(<c.ButtonBar>
            <m.Button primary>Save</m.Button>
            <m.Button>Cancel</m.Button>
            <m.Button color="error">Delete</m.Button>
            <m.Button color="no-such-color">Odd</m.Button>
        </c.ButtonBar>);
        expect(screen.getByRole('group').className).toContain('MuiButtonGroup-root');
        expect(screen.getByRole('button', { name: 'Save' }).className).toMatch(/MuiButton-contained\b.*MuiButton-colorPrimary/);
        expect(screen.getByRole('button', { name: 'Cancel' }).className).toContain('MuiButton-outlined');
        expect(screen.getByRole('button', { name: 'Delete' }).className).toContain('MuiButton-colorError');
        expect(screen.getByRole('button', { name: 'Odd' }).className).toContain('MuiButton-colorInherit');
    });

    test('a theme\'s custom palette color is a button color set', () => {
        const base = createTheme();
        const theme = createTheme(base, { palette: { brand: base.palette.augmentColor({ color: { main: '#7b1fa2' } }) } });
        render(<ThemeProvider theme={theme}><m.Button color="brand">Go</m.Button></ThemeProvider>);
        expect(screen.getByRole('button', { name: 'Go' }).className).toContain('MuiButton-colorBrand');
    });

    test('CheckBox, Switch, RadioGroup, Slider and ToggleButtons are MUI controls', () => {
        render(<>
            <e.CheckBox label="Heated" value={holdValue(false)}/>
            <e.Switch label="Alarms" value={holdValue(true)}/>
            <e.RadioGroup label="Shape" value={holdValue('box')} list={['box', 'sphere']}/>
            <e.Slider label="Level" value={holdValue(10)}/>
            <e.ToggleButtons label="Days" value={holdValue(['Mon'])} list={['Mon', 'Tue']}/>
        </>);
        expect(screen.getByLabelText('Heated').closest('.MuiCheckbox-root')).toBeTruthy();
        expect(screen.getByLabelText('Alarms').closest('.MuiSwitch-root')).toBeTruthy();
        expect(screen.getByLabelText('box').closest('.MuiRadio-root')).toBeTruthy();
        expect(screen.getByLabelText('Level').closest('.MuiSlider-root')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Mon' }).className).toContain('MuiToggleButton-root');
    });

    test('a click at the start of a Slider without a value stores its minimum', () => {
        const level = holdValue<number | undefined>(undefined);
        render(<e.Slider label="Level" value={level} min={5}/>);
        const root = screen.getByLabelText('Level').closest<HTMLElement>('.MuiSlider-root')!;
        vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20));
        fireEvent.pointerDown(root, { pointerId: 1, button: 0, buttons: 1, clientX: 0 });
        fireEvent.pointerUp(document, { pointerId: 1, button: 0, clientX: 0 });
        expect(level.get()).toBe(5);
    });

    test('dragging a Slider with preview previews values and stores the last on release; Escape cancels; '
         + 'keys store', () => {
        const { log, ...edits } = logEdits(10);
        render(<e.Slider label="Level" {...edits}/>);
        const root = screen.getByLabelText('Level').closest<HTMLElement>('.MuiSlider-root')!;
        vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20));
        const pointer = (type: 'Down' | 'Move' | 'Up', x: number) => fireEvent[`pointer${type}`](
            type === 'Down' ? root : document, { pointerId: 1, button: 0, buttons: type === 'Up' ? 0 : 1, clientX: x });
        pointer('Down', 20);
        pointer('Move', 30);
        expect(edits.value.get()).toBe(10);
        pointer('Up', 30);
        pointer('Down', 40);
        fireEvent.keyDown(screen.getByLabelText('Level'), { key: 'Escape' });
        pointer('Move', 50); // Ignored until the pointer comes up
        pointer('Up', 50);
        fireEvent.keyDown(screen.getByLabelText('Level'), { key: 'ArrowRight' });
        expect([edits.value.get(), log]).toEqual([31, [
            [20, false], [30, false], [30, true], ['set', 30], [40, false], [30, false], [31, true], ['set', 31],
        ]]);
    });

    test('Regression_2026_12_PreviewDragKey: an arrow key during a drag stores its stepped value', () => {
        const { log, ...edits } = logEdits(10);
        render(<e.Slider label="Level" {...edits}/>);
        const input = screen.getByLabelText('Level');
        const root = input.closest<HTMLElement>('.MuiSlider-root')!;
        vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20));
        fireEvent.pointerDown(root, { pointerId: 1, button: 0, buttons: 1, clientX: 20 });
        fireEvent.keyDown(input, { key: 'ArrowRight' });
        fireEvent.pointerUp(document, { pointerId: 1, button: 0, buttons: 0, clientX: 20 });
        expect([edits.value.get(), log]).toEqual([21, [[20, false], [21, true], ['set', 21]]]);
    });

    test('a CheckBox whose label is on the border puts it after the box, as MUI forms do', () => {
        render(<e.CheckBox label="Heated" value={holdValue(false)}/>);
        const label = screen.getByText('Heated');
        expect(label.closest('.MuiFormControlLabel-root')).toBeTruthy();
    });

    test('a searchable Select opens a MUI paper holding a search box and a list of MUI rows', () => {
        render(<e.Select label="Fluid" value={holdValue('oil')} searchable list={['oil', 'water']}/>);
        const picker = screen.getByRole('combobox', { name: 'Fluid' });
        expect(picker.closest('.MuiOutlinedInput-root')).toBeTruthy();
        fireEvent.click(picker);
        expect(screen.getByRole('listbox').closest('.MuiPaper-root')).toBeTruthy();
        expect(screen.getByRole('option', { name: 'water' }).className).toContain('MuiListItemButton-root');
        expect(screen.getByRole('textbox', { name: 'Search' }).closest('.MuiOutlinedInput-root')).toBeTruthy();
    });

    test('Menu items are MUI menu items in a MUI paper; Modal is a MUI dialog; tabs are MUI tabs', () => {
        render(<WithHeld initial={true} render={open => <>
            <m.Menu open={open} anchor={{ x: 0, y: 0 }} items={[{ label: 'Cut', shortcut: 'Ctrl+X' }, '-']}/>
        </>}/>);
        expect(screen.getByRole('menuitem', { name: /Cut/ }).className).toContain('MuiMenuItem-root');
        expect(screen.getByRole('menu').closest('.MuiPaper-root')).toBeTruthy();
        cleanup();
        render(<WithHeld initial={true} render={open => <c.Modal open={open} title="Rename">Name?</c.Modal>}/>);
        expect(screen.getByRole('dialog', { name: 'Rename' }).className).toContain('MuiDialog-paper');
        cleanup();
        render(<Tabbed/>);
        expect(screen.getByRole('tab', { name: 'Alpha' }).className).toContain('MuiTab-root');
    });

    test.each([false, true])('Regression_2026_12_ModalPaperProps: preserves root props (callback=%s)', callback => {
        const paperRef = createRef<HTMLDivElement>();
        const paperProps = { className: 'custom-paper', ref: paperRef };
        render(<c.Modal open={holdValue(true)} title="Custom" id="custom-dialog" className="custom-widget"
                         style={{ width: 320 }}
                         muiDialog={{ slotProps: { paper: callback ? () => paperProps : paperProps } }}>
            Content
        </c.Modal>);
        const dialog = screen.getByRole('dialog', { name: 'Custom' });
        expect(dialog.id).toBe('custom-dialog');
        expect(dialog.className).toContain('h-MuiModal');
        expect(dialog.className).toContain('custom-widget');
        expect(dialog.className).toContain('custom-paper');
        expect((dialog as HTMLElement).style.width).toBe('320px');
        expect(paperRef.current).toBe(dialog);
    });

    test('Regression_2026_12_ListMouseFocus: pressing a row keeps keyboard focus on the list', () => {
        const value = holdValue('one');
        render(<e.ListBox label="Numbers" value={value} list={['one', 'two']}/>);
        const list = screen.getByRole('listbox');
        const row = screen.getByRole('option', { name: 'two' });
        expect(fireEvent.mouseDown(row)).toBe(false);
        expect(document.activeElement).toBe(list);
        fireEvent.click(row);
        expect(value.get()).toBe('two');
        fireEvent.keyDown(list, { key: 'ArrowUp' });
        expect(value.get()).toBe('one');
    });

    test('Regression_2026_12_SwitchInputProps: forwards attributes and refs to its input', () => {
        const inputRef = createRef<HTMLInputElement>();
        render(<e.Switch label="Alarms" value={holdValue(true)}
                          htmlInput={{ name: 'alarms', ref: inputRef }}/>);
        const input = screen.getByRole('switch', { name: 'Alarms' });
        expect(input.getAttribute('name')).toBe('alarms');
        expect(inputRef.current).toBe(input);
    });

    test('Regression_2026_12_ListSuggestionFocus: pressing a suggestion leaves focus in its editor', () => {
        render(<><button>Editor</button><e.ListBox value={holdValue('one')} list={['one', 'two']}
                                                  focusable={false}/></>);
        const editor = screen.getByRole('button', { name: 'Editor' });
        editor.focus();
        expect(fireEvent.mouseDown(screen.getByRole('option', { name: 'two' }))).toBe(false);
        expect(document.activeElement).toBe(editor);
    });

    test.each([false, true])('Regression_2026_12_MuiSlots: forwards slot customizations (callback=%s)', callback => {
        const inputProps = { className: 'custom-input' };
        render(<>
            <e.CheckBox label="Heated" value={holdValue(false)}
                        muiCheckbox={{ slotProps: { input: callback ? () => inputProps : inputProps } }}/>
            <e.Switch label="Alarms" value={holdValue(true)}
                      muiSwitch={{ slotProps: { input: callback ? () => inputProps : inputProps } }}/>
            <e.Slider label="Level" value={holdValue(10)}
                      muiSlider={{ slotProps: { input: callback ? () => inputProps : inputProps,
                                               thumb: { className: 'custom-thumb' } } }}/>
        </>);
        for (const label of ['Heated', 'Alarms', 'Level']) {
            expect(screen.getByLabelText(label).className).toContain('custom-input');
        }
        expect(screen.getByLabelText('Level').closest('.MuiSlider-thumb')!.className).toContain('custom-thumb');
    });

    test('GroupBox is an outlined MUI paper; Expander is a MUI accordion', () => {
        render(<>
            <c.GroupBox title="Pump"><m.Span>Inside</m.Span></c.GroupBox>
            <c.Expander title="Advanced"><m.Span>Details</m.Span></c.Expander>
        </>);
        expect(screen.getByRole('group', { name: 'Pump' }).className).toContain('MuiPaper-outlined');
        expect(screen.getByRole('button', { name: 'Advanced' }).closest('.MuiAccordion-root')).toBeTruthy();
    });
});

describe('T61 MUI theme colors for the HTML head', () => {
    test('the HTML head\'s color variables come from the MUI palette, in light and dark mode', () => {
        const light = createTheme({ palette: { primary: { main: '#00695c' } } });
        const dark = createTheme({ palette: { mode: 'dark' } });
        expect(getHtmlHeadColors(light)).toMatchObject({
            '--h-accent': '#00695c', '--h-text': light.palette.text.primary, '--h-field': '#fff',
            '--h-btn-success': light.palette.success.main,
        });
        expect(getHtmlHeadColors(dark)).toMatchObject({
            '--h-text': dark.palette.text.primary, '--h-background': dark.palette.background.default,
            '--h-btn-default': dark.palette.grey[800],
        });
    });
});

function Tabbed() {
    const selected = useHeldState('a');
    return <c.Tabs selected={selected} tabs={[{ id: 'a', label: 'Alpha', content: 'A' },
                                               { id: 'b', label: 'Beta', content: 'B' }]}/>;
}
