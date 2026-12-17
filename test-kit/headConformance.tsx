import { holdProps, holdValue, Message, Unit, type Holder } from '@holders/core';
import {
    c, e, installHead, IssuesContext, m, ReadOnlyContext, TooltipModeContext, type Head,
} from '@holders/core/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

/** T20: behavior that every head must have, whatever it looks like. A head's tests call this. */
export function describeHeadConformance(headName: string, head: Head): void {
    describe(`T20 ${headName} conformance`, () => {
        beforeAll(() => installHead(head));
        afterEach(cleanup);

        test('TextBox shows its holder, stores what is typed, and is named by its label', () => {
            const name = holdValue('Ann');
            render(<e.TextBox label="Name" value={name}/>);
            const input = screen.getByLabelText<HTMLInputElement>('Name');
            expect(input.value).toBe('Ann');
            fireEvent.change(input, { target: { value: 'Bob' } });
            expect(name.get()).toBe('Bob');
        });

        test('TextBox keeps unparseable text and shows the parse error', () => {
            const count = holdValue(1);
            render(<e.TextBox<number> label="Count" value={count}
                                      parse={text => /^\d+$/.test(text) ? Number(text) : new Error('Digits only')}/>);
            fireEvent.change(screen.getByLabelText('Count'), { target: { value: 'x' } });
            expect([count.get(), screen.getByLabelText<HTMLInputElement>('Count').value]).toEqual([1, 'x']);
            expect(screen.getByText('Digits only')).toBeTruthy();
        });

        test('TextArea stores what is typed', () => {
            const notes = holdValue('');
            render(<e.TextArea label="Notes" value={notes}/>);
            fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'two\nlines' } });
            expect(notes.get()).toBe('two\nlines');
        });

        test('NumberBox parses typed numbers, shows its unit, and steps with arrow keys', () => {
            const volume = holdValue(1);
            render(<e.NumberBox label="Volume" value={volume} unit={new Unit('L', 1000)}/>);
            const input = screen.getByLabelText('Volume');
            fireEvent.change(input, { target: { value: '1,500' } });
            expect(volume.get()).toBe(1.5);
            expect(screen.getByText('L')).toBeTruthy();
            fireEvent.keyDown(input, { key: 'ArrowUp' });
            expect(volume.get()).toBeCloseTo(1.501);
        });

        test('Slider stores the chosen number', () => {
            const level = holdValue(10);
            render(<e.Slider label="Level" value={level} min={0} max={50}/>);
            fireEvent.change(screen.getByLabelText('Level'), { target: { value: '20' } });
            expect(level.get()).toBe(20);
        });

        test('CheckBox and Switch toggle their holders', () => {
            const heated = holdValue(false), alarms = holdValue(true);
            render(<><e.CheckBox label="Heated" value={heated}/><e.Switch label="Alarms" value={alarms}/></>);
            fireEvent.click(screen.getByLabelText('Heated'));
            fireEvent.click(screen.getByLabelText('Alarms'));
            expect([heated.get(), alarms.get()]).toEqual([true, false]);
        });

        test('RadioGroup, SegmentedControl and Select store the chosen option', () => {
            const shape = holdValue('box'), size = holdValue('S'), fluid = holdValue('oil');
            render(<>
                <e.RadioGroup label="Shape" value={shape} options={['box', 'sphere']}/>
                <e.SegmentedControl label="Size" value={size} options={['S', 'M', 'L']}/>
                <e.Select label="Fluid" value={fluid} options={['oil', 'water']}/>
            </>);
            fireEvent.click(screen.getByLabelText('sphere'));
            fireEvent.click(screen.getByRole('radio', { name: 'L' }));
            const select = screen.getByLabelText<HTMLSelectElement>('Fluid');
            const water = [...select.options].find(option => option.text === 'water')!;
            fireEvent.change(select, { target: { value: water.value } });
            expect([shape.get(), size.get(), fluid.get()]).toEqual(['sphere', 'L', 'water']);
        });

        test('Button calls onClick, except when disabled', () => {
            let clicks = 0;
            render(<c.FlexRow><m.Button onClick={() => clicks++}>Go</m.Button>
                <m.Button disabled onClick={() => clicks++}>Stop</m.Button></c.FlexRow>);
            fireEvent.click(screen.getByText('Go'));
            fireEvent.click(screen.getByText('Stop'));
            expect(clicks).toBe(1);
        });

        test('ReadOnlyContext stops editing but not buttons', () => {
            const name = holdValue('Ann'), heated = holdValue(false);
            let clicks = 0;
            render(<ReadOnlyContext.Provider value={true}>
                <e.TextBox label="Name" value={name}/>
                <e.CheckBox label="Heated" value={heated}/>
                <m.Button onClick={() => clicks++}>Go</m.Button>
            </ReadOnlyContext.Provider>);
            expect(screen.getByLabelText<HTMLInputElement>('Name').readOnly).toBe(true);
            fireEvent.click(screen.getByLabelText('Heated'));
            fireEvent.click(screen.getByText('Go'));
            expect([heated.get(), clicks]).toEqual([false, 1]);
        });

        test('tooltips become an InfoTip, or a title in title mode', () => {
            const name = holdValue('');
            render(<e.TextBox label="Name" value={name} tooltip="Your full name"/>);
            expect(screen.getByLabelText('More information')).toBeTruthy();
            cleanup();
            render(<TooltipModeContext.Provider value="title">
                <e.TextBox label="Name" value={name} tooltip="Your full name"/>
            </TooltipModeContext.Provider>);
            expect(screen.queryByLabelText('More information')).toBeNull();
            expect(screen.getByTitle('Your full name')).toBeTruthy();
        });

        test('editors show validation messages found by holder name, preferring the short message', () => {
            const held = holdProps({ volume: 1 }, ['volume'], { prefix: 'tank.' });
            const issues = new Map([['tank.volume', [new Message('The volume must not exceed the capacity', 'Error',
                                                                 'Too large')]]]);
            render(<IssuesContext.Provider value={issues}><e.NumberBox label="Volume" value={held.volume}/>
            </IssuesContext.Provider>);
            expect(screen.getByText('Too large')).toBeTruthy();
            expect(screen.getByLabelText('Volume').getAttribute('aria-invalid')).toBe('true');
        });

        test('a hidden label still names the control', () => {
            render(<e.TextBox label="Search" labelPlacement="none" value={holdValue('')}/>);
            expect(screen.getByLabelText('Search')).toBeTruthy();
        });

        test('Regression_2026_12_HiddenReactLabelsNameControls', () => {
            render(<>
                <e.TextBox label={<span>Search</span>} labelPlacement="none" value={holdValue('')}/>
                <e.Switch label={<span>Enabled</span>} labelPlacement="none" value={holdValue(false)}/>
                <e.RadioGroup label={<span>Size</span>} labelPlacement="none" value={holdValue('S')}
                              options={['S', 'L']}/>
            </>);
            expect(screen.getByRole('textbox', { name: 'Search' })).toBeTruthy();
            expect(screen.getByRole('switch', { name: 'Enabled' })).toBeTruthy();
            expect(screen.getByRole('radiogroup', { name: 'Size' })).toBeTruthy();
        });

        test('editors re-render when their holder changes through them', () => {
            const value: Holder<string> = holdValue('a');
            render(<e.TextBox label="Name" value={value}/>);
            act(() => { fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'b' } }); });
            fireEvent.blur(screen.getByLabelText('Name'));
            expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('b');
        });

        test('Regression_2026_12_NonTextEditorsRefreshPlainHolders', () => {
            render(<>
                <e.CheckBox label="Checked" value={holdValue(false)}/>
                <e.Switch label="Switched" value={holdValue(false)}/>
                <e.RadioGroup label="Radio" value={holdValue('A')} options={['A', 'B']}/>
                <e.SegmentedControl label="Segmented" value={holdValue('C')} options={['C', 'D']}/>
                <e.Select label="Selected" value={holdValue('E')} options={['E', 'F']}/>
                <e.Slider label="Slid" value={holdValue(10)}/>
            </>);
            const check = screen.getByLabelText<HTMLInputElement>('Checked');
            fireEvent.click(check);
            expect(check.checked).toBe(true);
            const toggle = screen.getByRole('switch');
            fireEvent.click(toggle);
            expect(toggle.getAttribute('aria-checked')).toBe('true');
            fireEvent.click(toggle);
            expect(toggle.getAttribute('aria-checked')).toBe('false');
            const radio = screen.getByLabelText<HTMLInputElement>('B');
            fireEvent.click(radio);
            expect(radio.checked).toBe(true);
            const segment = screen.getByRole('radio', { name: 'D' });
            fireEvent.click(segment);
            expect(segment.getAttribute('aria-checked')).toBe('true');
            const select = screen.getByLabelText<HTMLSelectElement>('Selected');
            fireEvent.change(select, { target: { value: select.options[1].value } });
            expect(select.selectedOptions[0].textContent).toBe('F');
            fireEvent.change(screen.getByLabelText('Slid'), { target: { value: '20' } });
            expect(screen.getByText('20')).toBeTruthy();
        });

        test('Regression_2026_12_NumberKeysRespectReadOnlyContext', () => {
            const value = holdValue(1);
            render(<ReadOnlyContext.Provider value={true}>
                <e.NumberBox label="Locked" value={value}/>
            </ReadOnlyContext.Provider>);
            fireEvent.keyDown(screen.getByLabelText('Locked'), { key: 'ArrowUp' });
            expect(value.get()).toBe(1);
        });

        test('Regression_2026_12_NonTextEditorsShowSetterErrors', () => {
            render(<e.Switch label="Rejected" value={{ get: () => false, set() { throw new Error('Rejected'); } }}/>);
            fireEvent.click(screen.getByRole('switch'));
            expect(screen.getByRole('alert').textContent).toBe('Rejected');
        });
    });
}
