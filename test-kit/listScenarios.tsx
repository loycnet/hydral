import '@loyc/hydral/react/colorSelect';
import '@loyc/hydral/react/dateTimeBox';

import { formatTime, getLanguage, holdValue } from '@loyc/hydral';
import { c, e, m } from '@loyc/hydral/react';
import { StrictMode } from 'react';
import { describe, expect, test, vi } from 'vitest';

import type { Driver } from './driver.js';

export function describeLists(d: Driver) {
    const touch = d.kind === 'native';
    const fluids = ['saltwater', 'oil', 'water', 'brine'];
    const cities = ['Calgary', 'Edmonton', 'Red Deer'];

    describe('T47 lists, searchable selects, combo boxes and multiple choices', () => {
        test('ListBox chooses a row and moves the selection', async () => {
            const value = holdValue('oil');
            await d.render(<e.ListBox label="Fluid" value={value} list={fluids.slice(1)} autoFocus/>);
            await d.click('water');
            expect(value.get()).toBe('water');
            if (touch)
                await d.click('brine');
            else
                await d.press('ArrowDown');
            expect(value.get()).toBe('brine');
        });

        test('multiple selection extends a range and toggles a row', async () => {
            const tags = holdValue<string[]>([]);
            const options = ['Red', 'Green', 'Blue', 'Black'];
            await d.render(<e.ListBox label="Tags" selection={tags} list={options} autoFocus/>);
            await d.click('Red');
            if (d.terminal)
                await d.press('Shift+ArrowDown', 'Shift+ArrowDown');
            else if (touch)
                longPress('Blue');
            else
                clickOption('Blue', { shiftKey: true });
            expect(tags.get()).toEqual(options.slice(0, 3));
            if (d.terminal)
                await d.press('Ctrl+ArrowUp', 'Space');
            else
                clickOption('Green', { ctrlKey: !touch });
            expect(tags.get()).toEqual(['Red', 'Blue']);
            if (!touch) {
                if (d.dom)
                    d.dom.fireEvent.keyDown(d.dom.screen.getByRole('listbox'), { key: 'a', ctrlKey: true });
                else
                    await d.press('Ctrl+A');
                expect(tags.get()).toEqual(options);
            }
        });

        test('T108 a ListBox without a value reports clicks', async () => {
            const onPick = vi.fn();
            await d.render(<e.ListBox label="Fluids" list={['oil', 'water']} onPick={onPick}/>);
            await d.click('water');
            expect(onPick).toHaveBeenCalledWith('water', 1);
        });

        test('T112 noneLabel adds a first row which clears the selection', async () => {
            const value = holdValue<string | undefined>('oil');
            await d.render(<e.ListBox label="Fluid" value={value} list={['oil', 'water']} autoFocus
                                      noneLabel="(Any)"/>);
            expect(d.text()).toMatch(/\(Any\).*oil.*water/s);
            await d.click('(Any)');
            expect(value.get()).toBeUndefined();
            if (touch)
                await d.click('oil');
            else
                await d.press('ArrowDown');
            expect(value.get()).toBe('oil');
        });

        test('a long list renders a window of rows and can reach the last item', async () => {
            const options = Array.from({ length: 10000 }, (_, i) => 'Item ' + i);
            const item = holdValue(options[0]);
            await d.render(<e.ListBox label="Items" value={item} list={options} autoFocus/>);
            expect(d.text().match(/Item \d+/g)?.length).toBeLessThan(200);
            if (touch) {
                const { screen, fireEvent } = d.dom!;
                const list = screen.getByRole('list');
                Object.defineProperty(list, 'scrollTop', { value: 440000, writable: true });
                fireEvent.scroll(list);
                await d.click('Item 9999');
            } else {
                await d.press('End');
            }
            expect(item.get()).toBe('Item 9999');
            expect(d.text()).toContain('Item 9999');
        });

        test('search ranks prefix matches first and the chosen option closes the list', async () => {
            const value = holdValue('oil');
            await d.render(<e.Select label="Fluid" value={value} list={fluids} searchable autoFocus/>);
            await search('wat');
            expect(d.text()).toMatch(/water.*saltwater/s);
            expect(d.text()).not.toContain('brine');
            if (touch)
                await d.click('saltwater');
            else
                await d.press('ArrowDown', 'Enter');
            expect(value.get()).toBe('saltwater');
            expect(d.text().match(/water/g)).toHaveLength(1);
        });

        test('more than 20 options enable search and cancellation leaves the value alone', async () => {
            const options = Array.from({ length: 30 }, (_, i) => 'Pump ' + i);
            const pump = holdValue('Pump 3');
            await d.render(<e.Select label="Pump" value={pump} list={options} autoFocus/>);
            await search('Pump 2');
            expect(d.text()).toContain('Pump 20');
            await d.press('Escape');
            expect(pump.get()).toBe('Pump 3');
            expect(d.text()).not.toContain('Pump 20');
        });

        test('Select shows an unlisted value and can clear it', async () => {
            const value = holdValue<string | undefined>('mud');
            await d.render(<e.Select label="Fluid" value={value} list={fluids} searchable autoFocus
                                     noneLabel="(None)"/>);
            expect(d.text()).toContain('mud');
            await d.click('mud');
            expect(d.text()).toMatch(/\(None\).*oil.*mud/s);
            await d.click('(None)');
            expect(value.get()).toBeUndefined();
        });

        test('ComboBox stores typed text and suggests matching options in order', async () => {
            const value = holdValue('');
            await d.render(<e.ComboBox label="City" list={cities} value={value} autoFocus/>);
            await d.change('City', 'e');
            expect(value.get()).toBe('e');
            expect(d.text()).toMatch(/Edmonton.*Red Deer/s);
            expect(d.text()).not.toContain('Calgary');
            if (touch)
                await d.click('Red Deer');
            else
                await d.press('ArrowDown', 'ArrowDown', 'Enter');
            expect(value.get()).toBe('Red Deer');
            expect(d.text()).not.toContain('Edmonton');
        });

        test('ComboBox Escape dismisses suggestions before reverting unparseable text', async () => {
            const value = holdValue(1);
            await d.render(<e.ComboBox label="Count" list={[1, 10, 100]} value={value} autoFocus
                                       parse={text => /^\d+$/.test(text) ? Number(text) : new Error('Digits')}/>);
            await d.change('Count', '1x');
            await d.press('ArrowDown');
            expect(d.text()).toContain('100');
            await d.press('Escape');
            expect(d.input('Count')).toBe('1x');
            expect(d.text()).not.toContain('100');
            await d.press('Escape');
            expect(d.input('Count')).toBe('1');
            expect(value.get()).toBe(1);
        });

        test('multi-choice controls order selections and preserve unlisted values', async () => {
            const days = holdValue(['Fri', 'Sun']), alarms = holdValue<string[]>([]);
            await d.render(<c.FlexCol>
                <e.ToggleButtons label="Days" value={days} list={['Mon', 'Tue', 'Wed', 'Fri']}/>
                <e.CheckBoxGroup label="Alarms" value={alarms} list={['High', 'Low']}/>
            </c.FlexCol>);
            await d.click('Mon');
            expect(days.get()).toEqual(['Mon', 'Fri', 'Sun']);
            await d.click('Fri');
            expect(days.get()).toEqual(['Mon', 'Sun']);
            await d.click('Low');
            await d.click('High');
            expect(alarms.get()).toEqual(['High', 'Low']);
        });

        test('Regression_2026_12_1: preventing StepperButtons keydown cancels stepping', async () => {
            const steps: number[] = [];
            await d.render(<m.StepperButtons stepBy={step => steps.push(step)} control={{ value: 5, autoFocus: true }}
                                            onKeyDown={event => {
                                                if (event.key === 'ArrowUp')
                                                    event.preventDefault();
                                            }}/>);
            if (d.dom) {
                const { act, screen } = d.dom;
                act(() => screen.getByRole('spinbutton').focus());
            }
            await d.press('ArrowUp', 'ArrowDown');
            expect(steps).toEqual([-1]);
        });

        test('Div flows spans in a paragraph and handles clicks', async () => {
            const clicked = vi.fn();
            await d.render(<c.Div onClick={clicked}>Tank <m.Span>7</m.Span> is full</c.Div>);
            expect(d.text()).toBe('Tank 7 is full');
            if (d.dom)
                d.dom.fireEvent.click(d.dom.screen.getByText(/Tank/));
            else
                await d.click('Tank');
            expect(clicked).toHaveBeenCalledOnce();
        });
    });

    describe('T49 field drop-downs', () => {
        test('Tab skips the date, time and color picker buttons', async () => {
            const value = holdValue('');
            await d.render(<c.FlexCol>
                <e.DateTimeBox label="When" value={holdValue(new Date(2026, 11, 21, 14, 30))} autoFocus/>
                <e.ColorSelect label="Fill" value={holdValue('#ffffff')}/>
                <e.TextBox label="Next" value={value}/>
            </c.FlexCol>);
            if (d.terminal) {
                await d.press('Tab', 'Tab');
                await d.terminal.type('ok');
                expect(value.get()).toBe('ok');
            } else {
                for (const name of ['Choose a date', 'Choose a time', 'Choose a color'])
                    expect(d.dom!.screen.getByRole('button', { name }).tabIndex).toBe(-1);
            }
        });

        test('calendar keys move the day and month and Enter chooses the day', async () => {
            const date = holdValue(new Date(Date.UTC(2026, 11, 21)));
            await d.render(<e.DateBox label="Date" value={date} autoFocus/>);
            focus('Date');
            await d.press('ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'PageDown', 'Enter');
            expect(date.get()).toEqual(new Date(Date.UTC(2027, 0, 21)));
        });

        test('Escape and Tab dismiss the list of times without storing', async () => {
            const time = holdValue(9 * 3600_000);
            await d.render(<c.FlexCol>
                <e.TimeBox label="Time" value={time} autoFocus/>
                <e.TextBox label="Elsewhere" value={holdValue('')}/>
            </c.FlexCol>);
            const option = formatTime(9.5 * 3600_000, undefined, getLanguage());
            focus('Time');
            for (const key of ['Escape', 'Tab']) {
                await d.press('ArrowDown', 'ArrowDown');
                expect(d.text().replace(/\s/g, ' ')).toContain(option);
                await d.press(key);
                expect(d.text().replace(/\s/g, ' ')).not.toContain(option);
                expect(time.get()).toBe(9 * 3600_000);
            }
        });

        test('Enter chooses a day in DateTimeBox and opens the list of times', async () => {
            const when = holdValue(new Date(2026, 11, 21, 14, 30));
            await d.render(<e.DateTimeBox label="When" value={when} autoFocus/>);
            focus('When');
            await d.press('ArrowDown', 'ArrowRight', 'Enter');
            expect(when.get()).toEqual(new Date(2026, 11, 22, 14, 30));
            await d.press('ArrowDown', 'Enter');
            expect(when.get()).toEqual(new Date(2026, 11, 22, 15));
        });

        test('ColorSelect routes navigation to preset colors', async () => {
            const fill = holdValue('#ffffff');
            await d.render(<e.ColorSelect label="Fill" value={fill} autoFocus/>);
            focus('Fill');
            await d.press('ArrowDown');
            for (const [key, expected] of [['ArrowRight', '#ffff00'], ['ArrowDown', '#00ff80'],
                                           ['ArrowLeft', '#4b4b4b'], ['PageUp', '#969696']]) {
                await d.press(key);
                expect(fill.get()).toBe(expected);
            }
        });

        test('Regression_2026_12_21: ColorSelect navigates using the decoded color', async () => {
            const fill = holdValue('16777215');
            await d.render(<e.ColorSelect label="Fill" value={fill} codec={{ decode: Number, encode: String }}
                                          presets={[['#ffffff', '#ffff00', '#ff8000']]} autoFocus/>);
            focus('Fill');
            await d.press('ArrowDown', 'ArrowRight');
            expect(fill.get()).toBe('16776960');
            await d.press('ArrowRight');
            expect(fill.get()).toBe('16744448');
        });

        test('Regression_2026_12_22: ColorSelect without a matching preset in StrictMode', async () => {
            const fill = holdValue('#123456');
            await d.render(<StrictMode><e.ColorSelect label="Fill" value={fill} autoFocus/></StrictMode>);
            focus('Fill');
            await d.press('ArrowDown', 'ArrowRight');
            expect(fill.get()).toBe('#969696');
        });

        test('the Select field can filter and choose a match without focusing the list', async () => {
            const value = holdValue('oil');
            await d.render(<e.Select label="Fluid" value={value} list={fluids} searchable autoFocus/>);
            if (touch) {
                await search('wa');
                await d.press('Enter');
                expect(value.get()).toBe('water');
            } else {
                focus('Fluid');
                await d.press('w', 'a', 'ArrowDown', 'ArrowDown', 'Enter');
                expect(value.get()).toBe('saltwater');
                await d.press('ArrowDown');
                expect(d.text()).toContain('brine');
                await d.press('Tab');
                expect(d.text()).not.toContain('brine');
            }
        });

        test('Tab closes the suggestions of a ComboBox', async () => {
            await d.render(<e.ComboBox label="City" list={cities} value={holdValue('')} autoFocus/>);
            focus('City');
            await d.press('ArrowDown');
            expect(d.text()).toContain('Calgary');
            await d.press('Tab');
            expect(d.text()).not.toContain('Calgary');
        });
    });

    function focus(label: string) {
        if (d.dom) {
            const { screen, act } = d.dom;
            act(() => screen.getByLabelText(label).focus());
        }
    }

    async function search(query: string) {
        if (d.terminal)
            await d.terminal.type(query);
        else {
            const { screen, fireEvent } = d.dom!;
            fireEvent.click(screen.getByRole('combobox'));
            await d.change('Search', query);
        }
    }

    function clickOption(name: string, modifiers: { shiftKey?: boolean; ctrlKey?: boolean }) {
        const { fireEvent, screen } = d.dom!;
        fireEvent.click(screen.getByRole('option', { name }), modifiers);
    }

    function longPress(name: string) {
        const { screen, fireEvent, act } = d.dom!;
        const row = screen.getByRole('option', { name });
        vi.useFakeTimers();
        try {
            fireEvent.mouseDown(row, { button: 0, buttons: 1 });
            act(() => { vi.advanceTimersByTime(1000); });
            fireEvent.mouseUp(row, { button: 0 });
        } finally {
            vi.useRealTimers();
        }
    }
}
