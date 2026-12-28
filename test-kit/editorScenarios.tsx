import '@loyc/hydral/react/dateBox';

import { getLanguage, holdProps, holdValue, Message, setLanguage, Unit } from '@loyc/hydral';
import { c, e, IssuesContext, m, ReadOnlyContext, type ChoicePieces, type Measurable } from '@loyc/hydral/react';
import { createRef, type ReactNode } from 'react';
import { describe, expect, test, vi } from 'vitest';

import type { Driver } from './driver.js';
import { logEdits } from './editLog.js';

export function describeEditors(d: Driver) {
    const { dom } = d;
    describe('T20 basic widgets', () => {
        test('TextBox shows its holder, stores typed text and refreshes a plain holder on blur', async () => {
            const value = holdValue('Ann');
            await d.render(<e.TextBox label="Name" value={value} autoFocus/>);
            expect(d.input('Name')).toBe('Ann');
            await d.change('Name', 'Bob');
            expect(value.get()).toBe('Bob');
            await blur('Name');
            expect(d.input('Name')).toBe('Bob');
        });

        test('TextBox keeps unparseable text and shows the parse error', async () => {
            const value = holdValue(1);
            await d.render(<e.TextBox label="Count" value={value} parse={parseDigits} autoFocus/>);
            await d.change('Count', 'x');
            expect(value.get()).toBe(1);
            expect(d.input('Count')).toBe('x');
            expect(d.text()).toContain('Digits only');
        });

        test('TextArea stores multiple lines', async () => {
            const notes = holdValue('');
            await d.render(<e.TextArea label="Notes" value={notes} autoFocus/>);
            await d.change('Notes', 'two\nlines');
            expect(notes.get()).toBe('two\nlines');
        });

        test('NumberBox parses typed numbers, shows its unit, and steps in display units', async () => {
            const volume = holdValue(1);
            await d.render(<e.NumberBox label="Volume" value={volume} unit={new Unit('L', 1000)} autoFocus/>);
            await d.change('Volume', '1,500');
            expect(volume.get()).toBe(1.5);
            expect(d.text()).toContain('L');
            // Native uses accessibility actions for stepping (T53).
            if (d.kind !== 'native') {
                await d.press('ArrowUp');
                expect(volume.get()).toBeCloseTo(1.501);
            }
        });

        test('TextBox shows its unit, hideUnit hides it but NumberBox still converts', async () => {
            await d.render(<c.FlexCol>
                <e.TextBox label="Weight" value={holdValue('3')} unit="kg"/>
                <e.NumberBox label="Volume" value={holdValue(1.5)} unit={new Unit('liters', 1000)} hideUnit/>
            </c.FlexCol>);
            expect(d.text()).toContain('kg');
            expect(d.input('Volume')).toBe('1,500');
            expect(d.text()).not.toContain('liters');
        });

        test('only NumberBox with a step adds stepper buttons', async () => {
            await d.render(<c.FlexCol>
                <e.NumberBox label="Count" value={holdValue(5)} step={2}/>
                <e.NumberBox label="Plain" value={holdValue(5)}/>
            </c.FlexCol>);
            if (dom) {
                expect(dom.screen.queryByRole('spinbutton')).toBeNull();
                expect(document.querySelectorAll('svg')).toHaveLength(1);
            } else
                expect(d.text().match(/\u25b4/g)).toHaveLength(1);
        });

        test('Stepper honors step, max, units and hideValue', async () => {
            const count = holdValue(5);
            await d.render(<c.FlexCol>
                <e.Stepper label="Count" value={count} step={2} max={8} unit="pumps" autoFocus/>
                <e.Stepper label="Hidden" value={holdValue(7)} hideValue unit="secret"/>
            </c.FlexCol>);
            for (const expected of [7, 8]) {
                if (dom)
                    dom.fireEvent.keyDown(dom.screen.getByRole('spinbutton', { name: 'Count' }), { key: 'ArrowUp' });
                else
                    await d.press('ArrowUp');
                expect(count.get()).toBe(expected);
            }
            expect(d.text()).toContain('8 pumps');
            expect(d.text()).not.toContain('secret');
        });

        test('hidden and border labels preserve their controls', async () => {
            await d.render(<c.FlexCol>
                <e.TextBox label={<>Na<m.Span>me</m.Span></>} labelPlacement="none" value={holdValue('Ann')}/>
                <e.TextBox label="Street" labelPlacement="border" value={holdValue('Main')}/>
            </c.FlexCol>);
            expect(d.input('Name')).toBe('Ann');
            expect(d.input('Street')).toBe('Main');
            expect(d.text()).toContain('Street');
            if (d.terminal)
                expect(d.text()).not.toContain('Name');
        });

        test('headings and spans show text, including spans with HTML classes', async () => {
            await d.render(<c.FlexCol>
                <m.Heading level={2} class="intro">Pumps</m.Heading>
                <m.Span>Hello</m.Span>
                <m.Span class="b">Bold</m.Span>
            </c.FlexCol>);
            for (const text of ['Hello', 'Pumps', 'Bold'])
                expect(d.text()).toContain(text);
        });

        test('Slider stores the chosen number and refreshes its display', async () => {
            const level = holdValue(10);
            await d.render(<e.Slider label="Level" value={level} min={0} max={50} step={10} autoFocus/>);
            if (dom && d.kind === 'native') {
                const slider = dom.screen.getByRole('slider');
                const onLayout: unknown = Reflect.get(slider, '__reactLayoutHandler');
                if (typeof onLayout === 'function')
                    dom.act(() => onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 100, height: 44 } } }));
                dom.fireEvent.mouseDown(slider, { button: 0, buttons: 1, clientX: 40 });
                dom.fireEvent.mouseUp(slider, { clientX: 40 });
            } else if (dom)
                await d.change('Level', '20');
            else
                await d.press('ArrowRight');
            expect(level.get()).toBe(20);
            expect(d.text()).toContain('20');
        });

        test.each(['Slider', 'Stepper'] as const)('a × clears the value of a %s with `blank`, as Delete does',
            async name => {
                const Editor = e[name], level = holdValue<number | undefined>(5);
                const show = (props?: object) =>
                    d.render(<Editor label="Level" value={level} unit="kg" autoFocus blank={undefined} {...props}/>);
                await show();
                await d.click('×');
                expect(level.get()).toBeUndefined();
                await show();
                // The × is hidden from screen readers too
                expect(dom?.screen.queryByRole('button') ?? null).toBeNull();
                // A native Slider does not take the focus
                if (d.kind !== 'native' || name === 'Stepper') {
                    level.set(5);
                    await show();
                    await d.press('Delete');
                    expect(level.get()).toBeUndefined();
                }
                level.set(5);
                for (const props of [{ readOnly: true }, { disabled: true }]) {
                    await show(props);
                    expect(d.text()).toContain('5 kg');
                    expect(d.text()).not.toContain('×');
                    await d.press('Delete');
                }
                await d.render(<Editor label="Level" value={level} autoFocus/>);
                expect(d.text()).not.toContain('×');
                await d.press('Delete');
                expect(level.get()).toBe(5);
            });

        test.skipIf(d.arrangesSlider)(
            'a Slider shows its value on the line of a label above it, and otherwise after the control', async () => {
            const level = holdValue<number | undefined>(5);
            for (const [labelPlacement, label, isAbove] of [
                ['top', 'Level', true], ['border', 'Level', true], ['left', 'Level', false], ['none', undefined, false],
                ['top', undefined, false], ['border', undefined, false],
            ] as const) {
                for (const props of [{}, { blank: undefined }]) {
                    await d.render(<e.Slider {...props} label={label} labelPlacement={labelPlacement} value={level}
                                             unit="kg"/>);
                    if (dom) {
                        const position = dom.screen.getByText(/^5 kg/)
                            .compareDocumentPosition(dom.screen.getByRole('slider'));
                        expect(!!(position & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(isAbove);
                    } else {
                        const line = d.terminal!.lines().find(text => text.includes('5 kg'))!;
                        expect([line.includes('●'), line.includes('Level')]).toEqual([!isAbove, !!label]);
                    }
                }
            }
        });

        test("a Slider's `render` arranges its value and its control, whatever the label placement", async () => {
            const level = holdValue(10);
            for (const labelPlacement of ['left', 'top', 'border', 'none'] as const) {
                await d.render(<e.Slider label="Level" labelPlacement={labelPlacement} value={level} unit="kg"
                                         render={({ input, value }) => <>{value}{input}<m.Span>max</m.Span></>}/>);
                if (dom) {
                    const nodes = [dom.screen.getByText(/^10 kg/), dom.screen.getByRole('slider'),
                                   dom.screen.getByText('max')];
                    for (const [i, node] of nodes.slice(1).entries()) {
                        const position = nodes[i].compareDocumentPosition(node);
                        expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
                    }
                } else
                    expect(d.terminal!.screen()).toMatch(/10 kg *━+●─+ *max/);
            }
        });

        test('the `render` of a Slider gets the fraction of its track that the value is at', async () => {
            const level = holdValue<number | undefined>(25), fractions: (number | undefined)[] = [];
            for (const value of [25, 200, undefined]) {
                level.set(value);
                await d.render(<e.Slider label="Level" value={level} min={20} max={40} blank={undefined}
                                         render={({ input, fraction }) => (fractions.push(fraction), input)}/>);
            }
            expect([...new Set(fractions)]).toEqual([0.25, 1, undefined]);
        });

        test.each(['RadioGroup', 'SegmentedControl'] as const)(
            'the `render` of a %s arranges its options among other widgets', async name => {
                const Editor = e[name], plan = holdValue('Free'), code = holdValue('');
                const show = () => d.render(
                    <Editor label="Plan" value={plan} list={['Free', 'Pro', 'Team']} autoFocus render={pieces =>
                        renderPlans(pieces, <e.TextBox label="Code" value={code}/>)}/>);
                await show();
                expect(d.text()).toContain('Chosen: 0');
                if (d.terminal) {
                    expect(d.terminal.screen()).toMatch(/Free .*Pro[^]*For companies:[^]*Team +Code/);
                    await d.press('ArrowRight');
                } else
                    await activate('Pro', 'radio');
                expect(plan.get()).toBe('Pro');
                await show();
                await activate('Team', 'radio');
                expect(plan.get()).toBe('Team');
                await show();
                expect(d.text()).toContain('Chosen: 2');
                await d.change('Code', 'x1');
                await d.press('Home', 'ArrowLeft', 'ArrowUp');
                expect([plan.get(), code.get()]).toEqual(['Team', 'x1']);
            });

        test.each(['CheckBoxGroup', 'ToggleButtons'] as const)(
            'the `render` of %s arranges its options, any number of which are chosen', async name => {
                const Editor = e[name], plans = holdValue(['Free']);
                const show = () => d.render(<Editor label="Plans" value={plans} list={['Free', 'Pro', 'Team']}
                                                    render={pieces => renderPlans(pieces)}/>);
                await show();
                await activate('Team', name === 'CheckBoxGroup' ? 'checkbox' : 'button');
                expect(plans.get()).toEqual(['Free', 'Team']);
                await show();
                expect(d.text()).toContain('Chosen: 0,2');
            });

        test('CheckBox and Switch toggle their holders', async () => {
            const heated = holdValue(false), alarms = holdValue(true);
            await d.render(<c.FlexCol>
                <e.CheckBox label="Heated" labelAfter value={heated}/>
                <e.Switch label="Alarms" labelAfter value={alarms}/>
            </c.FlexCol>);
            await activate('Heated', 'checkbox');
            await activate('Alarms', 'switch');
            expect([heated.get(), alarms.get()]).toEqual([true, false]);
            await activate('Alarms', 'switch');
            expect(alarms.get()).toBe(true);
        });

        test('RadioGroup, SegmentedControl and Select store the chosen option', async () => {
            const shape = holdValue('box'), size = holdValue('small'), fluid = holdValue('oil');
            await d.render(<c.FlexCol>
                <e.RadioGroup label="Shape" value={shape} list={['box', 'sphere']}/>
                <e.SegmentedControl label="Size" value={size} list={['small', 'large']}/>
                <e.Select label="Fluid" value={fluid} list={['oil', 'water']}/>
            </c.FlexCol>);
            await activate('sphere', 'radio');
            await activate('large', 'radio');
            await chooseSecond('Fluid', 'oil', 'water');
            expect([shape.get(), size.get(), fluid.get()]).toEqual(['sphere', 'large', 'water']);
        });

        test('Button calls onClick unless disabled, and supplies a popup anchor', async () => {
            const ref = createRef<Measurable>(), onClick = vi.fn();
            await d.render(<c.FlexRow>
                <m.Button ref={ref} onClick={onClick}>Go</m.Button>
                <m.Button disabled onClick={onClick}>Stop</m.Button>
            </c.FlexRow>);
            expect(ref.current).toBeTruthy();
            await d.click('Go');
            expect(onClick).toHaveBeenCalledTimes(1);
            await d.click('Stop');
            expect(onClick).toHaveBeenCalledTimes(1);
        });

        test('the plain DateBox shows its date and its calendar stores the chosen day', async () => {
            const date = holdValue(new Date(Date.UTC(2026, 11, 21))), language = getLanguage();
            setLanguage('en-US');
            try {
                await d.render(<e.DateBox label="Date" value={date} autoFocus/>);
                expect(d.input('Date')).toBe('12/21/2026');
                if (dom)
                    dom.fireEvent.click(dom.screen.getByLabelText('Choose a date'));
                else
                    await d.press('ArrowDown');
                expect(d.text()).toContain('December 2026');
                if (dom)
                    dom.fireEvent.click(dom.screen.getByLabelText('Tuesday, December 22, 2026'));
                else
                    await d.press('ArrowRight', 'Enter');
                expect(date.get()).toEqual(new Date(Date.UTC(2026, 11, 22)));
                expect(d.text()).not.toContain('December 2026');
            } finally {
                setLanguage(language);
            }
        });

        test('Regression_2026_12_NumberKeysRespectReadOnlyContext: editing stops but buttons work', async () => {
            const count = holdValue(1), heated = holdValue(false), onClick = vi.fn();
            await d.render(<ReadOnlyContext.Provider value={true}><c.FlexCol>
                <e.NumberBox label="Locked" value={count} autoFocus/>
                <e.CheckBox label="Heated" labelAfter value={heated}/>
                <m.Button onClick={onClick}>Go</m.Button>
            </c.FlexCol></ReadOnlyContext.Provider>);
            if (dom)
                dom.fireEvent.keyDown(dom.screen.getByLabelText('Locked'), { key: 'ArrowUp' });
            else
                await d.press('ArrowUp');
            await activate('Heated', 'checkbox');
            await d.click('Go');
            expect([count.get(), heated.get(), onClick.mock.calls.length]).toEqual([1, false, 1]);
        });

        test('InfoTip shows its own icon', async () => {
            await d.render(<m.InfoTip icon={<m.Span>!</m.Span>} iconLabel="Error">Failed</m.InfoTip>);
            expect(d.text()).toContain('!');
        });

        test('a field tooltip supplies an InfoTip', async () => {
            await d.render(<e.TextBox label="Name" value={holdValue('')} tooltip="Your full name" autoFocus/>);
            if (dom)
                expect(dom.screen.getByLabelText('More information')).toBeTruthy();
            else {
                await d.press('F1');
                expect(d.text()).toContain('Your full name');
            }
        });

        test('editors show validation messages by holder name, preferring short messages', async () => {
            const held = holdProps({ volume: 1 }, ['volume'], { prefix: 'tank.' });
            const issues = new Map([['tank.volume', [new Message('Over capacity', 'Error', 'Too large')]]]);
            await d.render(<IssuesContext.Provider value={issues}>
                <e.NumberBox label="Volume" value={held.volume}/>
            </IssuesContext.Provider>);
            expect(d.text()).toContain('Too large');
        });

        test('Regression_2026_12_NonTextEditorsShowSetterErrors', async () => {
            const value = { get: () => false, set() { throw new Error('Cannot modify'); } };
            await d.render(<e.Switch label="Rejected" labelAfter value={value}/>);
            await activate('Rejected', 'switch');
            expect(d.text()).toContain('Cannot modify');
        });

        test('passwords store real text and the reveal button toggles masking', async () => {
            const password = holdValue('secret');
            await d.render(<e.TextBox label="Password" value={password} isPassword autoFocus/>);
            await d.change('Password', 'secret2');
            expect(password.get()).toBe('secret2');
            for (const hidden of [true, false]) {
                expect(isMasked('Password')).toBe(hidden);
                if (dom)
                    dom.fireEvent.click(dom.screen.getByLabelText(hidden ? 'Show password' : 'Hide password'));
                else
                    await d.press(...hidden ? ['Tab', 'Enter'] : ['Enter']);
            }
            expect(isMasked('Password')).toBe(true);
        });

        test('alwaysHide has no reveal button', async () => {
            await d.render(<e.TextBox label="PIN" value={holdValue('1234')} isPassword="alwaysHide"/>);
            expect(isMasked('PIN')).toBe(true);
            if (dom)
                expect(dom.screen.queryByRole('button')).toBeNull();
            else
                expect(d.text().trim()).toMatch(/•{4}$/);
        });

        test('ProgressBar clamps overflow and Image has alternative text', async () => {
            await d.render(<c.FlexCol>
                <m.ProgressBar value={1.5} aria-label="Overflow" style={{ width: 80 }}/>
                <m.Image src="https://loyc.net/tank.png" alt="A tank" style={{ width: 100, height: 40 }}/>
            </c.FlexCol>);
            if (dom) {
                expect(dom.screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1');
                expect(dom.screen.getByRole('img', { name: 'A tank' })).toBeTruthy();
            } else {
                expect(d.text()).toContain('████████');
                expect(d.text()).toContain('[A tank]');
            }
        });

        test('Link handles clicks that prevent navigation', async () => {
            const onClick = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
            await d.render(<m.Link href="https://loyc.net/" onClick={onClick}>Home</m.Link>);
            await d.click('Home');
            expect(onClick).toHaveBeenCalledTimes(1);
        });
    });

    describe('T83 preview', () => {
        test('a TextBox previews valid values and stores them on Enter or blur', async () => {
            const { log, ...edits } = logEdits(1);
            await d.render(<c.FlexCol>
                <e.TextBox label="Count" {...edits} parse={parseDigits} autoFocus/>
                <m.Button>Next</m.Button>
            </c.FlexCol>);
            for (const text of ['12', '12x', '123'])
                await d.change('Count', text);
            expect([edits.value.get(), log]).toEqual([1, [[12, false], [123, false]]]);
            expect(d.input('Count')).toBe('123');
            await d.press('Enter');
            await d.change('Count', '7');
            await blur('Count');
            expect([edits.value.get(), log.slice(2)])
                .toEqual([7, [[123, true], ['set', 123], [7, false], [7, true], ['set', 7]]]);
            expect(d.input('Count')).toBe('7');
        });

        test('Escape reverts unconfirmed text and previews the stored value', async () => {
            const { log, ...edits } = logEdits('Ann');
            await d.render(<e.TextBox label="Name" {...edits} autoFocus/>);
            await d.change('Name', 'Bob');
            await d.press('Escape');
            expect(d.input('Name')).toBe('Ann');
            expect(log).toEqual([['Bob', false], ['Ann', false]]);
        });

        test('CheckBox, Switch, RadioGroup and Select preview confirmed choices before storing', async () => {
            const { log: checkLog, ...check } = logEdits(false), { log: switchLog, ...on } = logEdits(false);
            const { log: radioLog, ...shape } = logEdits('box'), { log: selectLog, ...color } = logEdits('red');
            await d.render(<c.FlexCol>
                <e.CheckBox label="Heated" labelAfter {...check}/>
                <e.Switch label="On" labelAfter {...on}/>
                <e.RadioGroup label="Shape" list={['box', 'cylinder']} {...shape}/>
                <e.Select label="Color" list={['red', 'blue']} {...color}/>
            </c.FlexCol>);
            await activate('Heated', 'checkbox');
            await activate('On', 'switch');
            await activate('cylinder', 'radio');
            await chooseSecond('Color', 'red', 'blue');
            expect([checkLog, switchLog, radioLog, d.kind === 'html' ? selectLog : selectLog.slice(-2)]).toEqual([
                [[true, true], ['set', true]], [[true, true], ['set', true]],
                [['cylinder', true], ['set', 'cylinder']], [['blue', true], ['set', 'blue']],
            ]);
        });
    });

    async function blur(label: string) {
        if (dom)
            dom.fireEvent.blur(dom.screen.getByLabelText(label));
        else
            await d.press('Tab');
    }

    async function activate(name: string, role: string) {
        if (dom)
            dom.fireEvent.click(dom.screen.getByRole(role, { name }));
        else
            await d.click(name);
    }

    async function chooseSecond(name: string, current: string, next: string) {
        if (dom && d.kind === 'html')
            dom.fireEvent.change(dom.screen.getByLabelText(name), { target: { value: '1' } });
        else {
            await d.click(current);
            await d.click(next);
        }
    }

    function isMasked(label: string) {
        return dom ? dom.screen.getByLabelText<HTMLInputElement>(label).type === 'password' : d.text().includes('•');
    }
}

function renderPlans({ options, isChosen }: ChoicePieces, extra?: ReactNode) {
    return (
        <c.FlexCol>
            <c.Grid columns="1fr 1fr">{options.slice(0, 2)}</c.Grid>
            <m.Span>For companies:</m.Span>
            <c.FlexRow>{options[2]}{extra}</c.FlexRow>
            <m.Span>{`Chosen: ${options.map((_, i) => i).filter(isChosen)}`}</m.Span>
        </c.FlexCol>
    );
}

function parseDigits(text: string) {
    return /^\d+$/.test(text) ? Number(text) : new Error('Digits only');
}
