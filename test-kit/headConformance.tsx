import '@loyc/hydral/react/colorSelect';
import '@loyc/hydral/react/dateTimeBox';

import {
    formatTime, getLanguage, holdProps, holdValue, makeTranslator, Message, setLanguage, setTranslators, Unit,
    widgetTranslations,
    type Holder,
} from '@loyc/hydral';
import {
    c, e, initUi, IssuesContext, m, MessageBox, MessageBoxProvider, ReadOnlyContext, showOkCancelQuestion,
    showYesNoQuestion, TooltipModeContext, useHeldState, useMessageBox, type Head, type Measurable, type MenuItem,
    type MessageBoxRef,
} from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef, StrictMode, type ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { logEdits } from './editLog.js';

/** In Preact, `autoFocus` moves the focus in a microtask, which awaiting this lets run. */
export const focusSettles = Promise.resolve();

/** T20: behavior that every head must have, whatever it looks like. A head's tests call this. */
export function describeHeadConformance(headName: string, head: Head): void {
    describe(`T20 ${headName} conformance`, () => {
        beforeAll(() => initUi({ heads: head }));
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

        test('TextBox shows its unit; hideUnit hides a NumberBox\'s unit but keeps converting', () => {
            render(<>
                <e.TextBox label="Weight" value={holdValue('3')} unit="kg"/>
                <e.NumberBox label="Volume" value={holdValue(1.5)} unit={new Unit('L', 1000)} hideUnit/>
            </>);
            expect(screen.getByText('kg')).toBeTruthy();
            expect(screen.getByLabelText<HTMLInputElement>('Volume').value).toBe('1,500');
            expect(screen.queryByText('L')).toBeNull();
        });

        test('NumberBox with a step has a stepper, hidden from screen readers, and none without a step', () => {
            const count = holdValue(5);
            const { container } = render(<>
                <e.NumberBox label="Count" value={count} step={2}/><e.NumberBox label="Plain" value={count}/>
            </>);
            expect(container.querySelectorAll('svg')).toHaveLength(1);
            expect(screen.queryByRole('spinbutton')).toBeNull();
        });

        test('Stepper is a spin button named by its label, which arrow keys step, and shows its value unless '
             + 'hideValue', () => {
            const count = holdValue(5);
            render(<>
                <e.Stepper label="Count" value={count} step={2} max={8} unit="pumps"/>
                <e.Stepper label="Hidden" value={count} hideValue/>
            </>);
            const spinButton = screen.getByRole('spinbutton', { name: 'Count' });
            fireEvent.keyDown(spinButton, { key: 'ArrowUp' });
            fireEvent.keyDown(spinButton, { key: 'ArrowUp' });
            expect(count.get()).toBe(8);
            expect(spinButton.getAttribute('aria-valuetext')).toBe('8 pumps');
            expect(screen.getAllByText('8 pumps')).toHaveLength(1);
            expect(screen.getByRole('spinbutton', { name: 'Hidden' })).toBeTruthy();
        });

        test('An editor whose label is hidden is named by the text of its label', () => {
            render(<e.TextBox label={<>Na<m.Span>me</m.Span></>} labelPlacement="none" value={holdValue('Ann')}/>);
            expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Ann');
        });

        test('An editor whose label is on its border is named by its label, which comes first', () => {
            render(<>
                <e.TextBox label="Name" labelPlacement="border" value={holdValue('Ann')}/>
                <e.Slider label="Level" labelPlacement="border" value={holdValue(10)} min={0} max={50}/>
            </>);
            expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Ann');
            for (const name of ['Name', 'Level']) {
                const order = screen.getByText(name).compareDocumentPosition(screen.getByLabelText(name));
                expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
            }
        });

        test('Span shows its text', () => {
            render(<m.Span>Hello</m.Span>);
            expect(screen.getByText('Hello')).toBeTruthy();
        });

        test('Span with the class of an HTML text element shows its text', () => {
            render(<m.Span class="b">Bold</m.Span>);
            expect(screen.getByText('Bold').classList.contains('b')).toBe(true);
        });

        test('Heading is a heading of its level, with the class h<level>', () => {
            render(<m.Heading level={2} class="intro">Pumps</m.Heading>);
            const heading = screen.getByRole('heading', { level: 2, name: 'Pumps' });
            expect(['h2', 'intro'].map(name => heading.classList.contains(name))).toEqual([true, true]);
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
                <e.RadioGroup label="Shape" value={shape} list={['box', 'sphere']}/>
                <e.SegmentedControl label="Size" value={size} list={['S', 'M', 'L']}/>
                <e.Select label="Fluid" value={fluid} list={['oil', 'water']}/>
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

        test('Button gives its ref an element that measures itself, as a popup\'s anchor', () => {
            const ref = createRef<Measurable>();
            render(<m.Button ref={ref}>Anchor</m.Button>);
            expect(typeof ref.current?.getBoundingClientRect).toBe('function');
        });

        test('the plain DateBox shows its date, and its calendar stores the day clicked', () => {
            const date = holdValue(new Date(Date.UTC(2026, 11, 21))), language = getLanguage();
            initUi({ language: 'en-US' });
            try {
                render(<e.DateBox label="Date" value={date}/>);
                expect(screen.getByLabelText<HTMLInputElement>('Date').value).toBe('12/21/2026');
                fireEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
                expect(screen.getByText('December 2026')).toBeTruthy();
                fireEvent.click(screen.getByRole('button', { name: 'Tuesday, December 22, 2026' }));
                expect([date.get(), screen.queryByText('December 2026')])
                    .toEqual([new Date(Date.UTC(2026, 11, 22)), null]);
            } finally {
                setLanguage(language);
            }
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

        test('an InfoTip shows its own icon and names it with iconLabel', () => {
            render(<m.InfoTip icon={<m.Span>!</m.Span>} iconLabel="Error">Failed</m.InfoTip>);
            expect(screen.getByLabelText('Error').textContent).toBe('!');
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
                              list={['S', 'L']}/>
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
                <e.RadioGroup label="Radio" value={holdValue('A')} list={['A', 'B']}/>
                <e.SegmentedControl label="Segmented" value={holdValue('C')} list={['C', 'D']}/>
                <e.Select label="Selected" value={holdValue('E')} list={['E', 'F']}/>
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

        test('a password box hides its text, which its button after atEnd shows and hides again', () => {
            const password = holdValue('secret');
            render(<e.TextBox label="Password" value={password} isPassword atEnd={<m.Span>!</m.Span>}/>);
            const input = screen.getByLabelText<HTMLInputElement>('Password');
            expect([input.type, input.autocomplete]).toEqual(['password', 'current-password']);
            fireEvent.change(input, { target: { value: 'secret2' } });
            expect(password.get()).toBe('secret2');
            const button = screen.getByRole('button', { name: 'Show password' });
            expect(screen.getByText('!').compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING)
                .toBeTruthy();
            fireEvent.click(button);
            expect(input.type).toBe('text');
            fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
            expect(input.type).toBe('password');
        });

        test('a password box with isPassword="alwaysHide" has no button', () => {
            render(<e.TextBox label="PIN" value={holdValue('1234')} isPassword="alwaysHide"/>);
            expect(screen.getByLabelText<HTMLInputElement>('PIN').type).toBe('password');
            expect(screen.queryByRole('button')).toBeNull();
        });

        test('ProgressBar is a progressbar whose value is clamped to [0, max]', () => {
            render(<>
                <m.ProgressBar value={30} max={40} aria-label="Upload"/>
                <m.ProgressBar value={1.5} aria-label="Overflow"/>
            </>);
            expect(getProgressValues('Upload')).toEqual(['30', '0', '40']);
            expect(getProgressValues('Overflow')).toEqual(['1', '0', '1']);
        });

        test('Image is an image named by its alt text', () => {
            render(<m.Image src="https://loyc.net/tank.png" alt="A tank" fit="contain" style={{ width: 40 }}/>);
            expect(screen.getByRole('img', { name: 'A tank' }).getAttribute('src')).toBe('https://loyc.net/tank.png');
        });

        test('a number in a color property of `style` is a color', () => {
            render(<m.Button style={{ backgroundColor: 0x0000ff }}>Blue</m.Button>);
            const button = screen.getByRole('button', { name: 'Blue' });
            expect(getComputedStyle(button).backgroundColor).toBe('rgb(0, 0, 255)');
        });

        test('Link is a link to its href, which newTab opens in a new tab, and it takes widget events', () => {
            const onClick = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
            render(<c.FlexRow>
                <m.Link href="https://loyc.net/" onClick={onClick}>Home</m.Link>
                <m.Link href="https://loyc.net/docs" newTab>Docs</m.Link>
            </c.FlexRow>);
            const home = screen.getByRole('link', { name: 'Home' });
            expect([home.getAttribute('href'), home.getAttribute('target')]).toEqual(['https://loyc.net/', null]);
            expect(screen.getByRole('link', { name: 'Docs' }).getAttribute('target')).toBe('_blank');
            fireEvent.click(home);
            expect(onClick).toHaveBeenCalledTimes(1);
        });

        test('widgets take pointerTarget, for the terminal head\'s pointer mode, without passing it to elements',
             () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            try {
                const { container } = render(<c.FlexRow pointerTarget>
                    <m.Button pointerTarget onClick={() => {}}>Go</m.Button>
                    <m.Span pointerTarget={false}>Text</m.Span>
                    <e.TextBox label="Name" value={holdValue('')} pointerTarget/>
                </c.FlexRow>);
                expect([container.querySelector('[pointertarget]'), error.mock.calls]).toEqual([null, []]);
            } finally {
                error.mockRestore();
            }
        });
    });

    describe(`T30 ${headName} popups, menus, dialogs and tabs`, () => {
        beforeAll(() => initUi({ heads: head }));
        afterEach(cleanup);

        test('Popup shows its content while open; a press outside and Escape (unless used inside) close it', () => {
            let open!: Holder<boolean>;
            render(<WithHeld initial={true} render={held => {
                open = held;
                return <><button>Outside</button><c.Popup open={held} anchor={{ x: 10, y: 10 }}>
                    <e.TextBox<number> label="Count" value={holdValue(1)} parse={parseDigits}/></c.Popup></>;
            }}/>);
            const input = screen.getByLabelText<HTMLInputElement>('Count');
            fireEvent.mouseDown(input);
            expect(open.get()).toBe(true);
            fireEvent.mouseDown(screen.getByText('Outside'));
            expect(screen.queryByLabelText('Count')).toBeNull();
            act(() => open.set(true));
            fireEvent.change(screen.getByLabelText('Count'), { target: { value: 'x' } });
            fireEvent.keyDown(screen.getByLabelText('Count'), { key: 'Escape' }); // reverts the text only
            expect(screen.getByLabelText<HTMLInputElement>('Count').value).toBe('1');
            fireEvent.keyDown(screen.getByLabelText('Count'), { key: 'Escape' });
            expect(screen.queryByLabelText('Count')).toBeNull();
        });

        test('Menu focuses its first item; keys move between items and choose one, which closes it', () => {
            const runs: string[] = [], wrap = holdValue(false);
            const items: MenuItem[] = [{ label: 'Cut', run: () => runs.push('cut') }, '-',
                                       { label: 'Wrap', checked: wrap }, { label: 'Paste', disabled: true }];
            renderOpenMenu(items);
            expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Cut' }));
            pressKey('ArrowDown');
            expect(document.activeElement).toBe(screen.getByRole('menuitemcheckbox', { name: 'Wrap' }));
            pressKey('p');
            expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Paste' }));
            pressKey('Enter'); // disabled
            pressKey('Home');
            pressKey('Enter');
            expect(runs).toEqual(['cut']);
            expect(screen.queryByRole('menu')).toBeNull();
            renderOpenMenu(items);
            pressKey('End');
            pressKey('ArrowUp');
            pressKey(' ');
            expect(wrap.get()).toBe(true);
            renderOpenMenu(items);
            pressKey('Escape');
            expect(screen.queryByRole('menu')).toBeNull();
        });

        test('Regression_2026_12_InfoTipConsumesEscapeBeforePopup', () => {
            render(<WithHeld initial={true} render={open =>
                <c.Popup open={open}><m.InfoTip>Help inside popup</m.InfoTip></c.Popup>}/>);
            const icon = screen.getByRole('img', { name: 'More information' });
            act(() => icon.focus());
            expect(screen.getByRole('tooltip')).toBeTruthy();
            fireEvent.keyDown(icon, { key: 'Escape' });
            expect(screen.queryByRole('tooltip')).toBeNull();
            expect(screen.getByRole('img', { name: 'More information' })).toBe(icon);
            fireEvent.keyDown(icon, { key: 'Escape' });
            expect(screen.queryByRole('img')).toBeNull();
        });

        test('submenus open with ArrowRight and close with ArrowLeft; choosing an item in one closes all', () => {
            const runs: string[] = [];
            renderOpenMenu([{ label: 'Open' },
                            { label: 'Recent', submenu: [{ label: 'a.txt', run: () => runs.push('a') }] }]);
            pressKey('ArrowDown');
            pressKey('ArrowRight');
            expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'a.txt' }));
            pressKey('ArrowLeft');
            expect(screen.queryByRole('menuitem', { name: 'a.txt' })).toBeNull();
            expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Recent' }));
            pressKey('Enter');
            pressKey('Enter');
            expect(runs).toEqual(['a']);
            expect(screen.queryByRole('menu')).toBeNull();
        });

        test('keys in a submenu move the focus within it, even a letter that no item starts with', () => {
            renderOpenMenu([{ label: 'Open' },
                            { label: 'Recent', submenu: [{ label: 'a.txt' }, { label: 'b.txt' }] }]);
            pressKey('ArrowDown');
            pressKey('ArrowRight');
            pressKey('b');
            expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'b.txt' }));
            pressKey('ArrowUp');
            expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'a.txt' }));
            pressKey('o');
            expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'a.txt' }));
        });

        test('Regression_2026_12_MenuHoverKeyboardFocus: navigation, Escape and Tab close hovered submenus', () => {
            renderOpenMenu([{ label: 'Recent', submenu: [{ label: 'a.txt' }] }, { label: 'Open' }]);
            const parent = screen.getByRole('menuitem', { name: 'Recent' });
            fireEvent.mouseEnter(parent);
            expect(document.activeElement).toBe(parent);
            expect(screen.getAllByRole('menu')).toHaveLength(2);
            pressKey('ArrowDown');
            expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Open' }));
            expect(screen.queryByRole('menuitem', { name: 'a.txt' })).toBeNull();
            fireEvent.mouseEnter(parent);
            pressKey('Escape');
            expect(screen.queryByRole('menuitem', { name: 'a.txt' })).toBeNull();
            expect(document.activeElement).toBe(parent);
            fireEvent.mouseEnter(parent);
            const child = screen.getByRole('menuitem', { name: 'a.txt' });
            fireEvent.mouseEnter(child);
            expect(document.activeElement).toBe(child);
            expect(screen.getAllByRole('menu')).toHaveLength(2);
            pressKey('Escape');
            expect(screen.queryByRole('menuitem', { name: 'a.txt' })).toBeNull();
            expect(document.activeElement).toBe(parent);
            pressKey('ArrowRight');
            expect(fireEvent.keyDown(document.activeElement!, { key: 'Tab' })).toBe(true);
            expect(screen.queryByRole('menu')).toBeNull();
        });

        test('Regression_2026_12_MenuModifiedKeysBubble: unused shortcuts reach ancestor handlers', () => {
            const keys: string[] = [];
            render(<div onKeyDown={event => keys.push(event.key)}>
                <WithHeld initial={true} render={open =>
                    <m.Menu open={open} items={[{ label: 'Copy' }, { label: 'Open' }]}/>}/>
            </div>);
            const first = screen.getByRole('menuitem', { name: 'Copy' });
            for (const modifier of ['ctrlKey', 'altKey', 'metaKey'])
                fireEvent.keyDown(first, { key: 'o', [modifier]: true });
            expect(keys).toEqual(['o', 'o', 'o']);
            expect(document.activeElement).toBe(first);
            expect(screen.getByRole('menu')).toBeTruthy();
        });

        test('MenuButton opens its menu; choosing an item runs it and returns the focus to the button', () => {
            const runs: string[] = [];
            render(<m.MenuButton items={[{ label: 'Delete', run: () => runs.push('delete') }]}>Actions</m.MenuButton>);
            const button = screen.getByRole('button', { name: 'Actions' });
            button.focus();
            fireEvent.click(button);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            expect([runs, screen.queryByRole('menu'), document.activeElement]).toEqual([['delete'], null, button]);
        });

        test('ContextMenu shows its menu on a right click, until a press outside it', () => {
            render(<m.ContextMenu items={[{ label: 'Rename' }]}><p>Tank 7</p></m.ContextMenu>);
            fireEvent.contextMenu(screen.getByText('Tank 7'), { clientX: 50, clientY: 60 });
            expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeTruthy();
            fireEvent.mouseDown(screen.getByText('Tank 7'));
            expect(screen.queryByRole('menu')).toBeNull();
        });

        test('Modal shows its title, content and buttons; a button closes it unless its onClick returns false',
             async () => {
            let saves = 0;
            render(<WithHeld initial={true} render={open =>
                <c.Modal open={open} title="Rename" buttons={[
                    { label: 'Save', primary: true, onClick: () => ++saves > 1 }, { label: 'Cancel', autoFocus: true },
                ]}>New name?</c.Modal>}/>);
            expect(screen.getByRole('dialog', { name: 'Rename' }).textContent).toContain('New name?');
            await focusSettles;
            expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
            fireEvent.click(screen.getByRole('button', { name: 'Save' }));
            expect(screen.getByRole('dialog')).toBeTruthy();
            fireEvent.click(screen.getByRole('button', { name: 'Save' }));
            expect([saves, screen.queryByRole('dialog')]).toEqual([2, null]);
        });

        test('Escape closes the popup opened last: a menu in a modal, then the modal', () => {
            render(<WithHeld initial={true} render={open =>
                <c.Modal open={open} title="Tank"><m.MenuButton items={[{ label: 'Copy' }]}>More</m.MenuButton>
                </c.Modal>}/>);
            fireEvent.click(screen.getByRole('button', { name: 'More' }));
            pressKey('Escape');
            expect([screen.queryByRole('menu'), screen.getByRole('dialog')]).toEqual([null, expect.anything()]);
            fireEvent.keyDown(document.body, { key: 'Escape' });
            expect(screen.queryByRole('dialog')).toBeNull();
        });

        test('questions in a MessageBox return the answer, or undefined when dismissed', async () => {
            const show: MessageBoxRef = { current: undefined };
            render(<MessageBox show={show}/>);
            let answer: Promise<string | undefined> = Promise.resolve(undefined);
            act(() => { answer = showYesNoQuestion(show, 'Delete the tank?', 'This cannot be undone.', 'no'); });
            expect(screen.getByRole('dialog', { name: 'Delete the tank?' }).textContent)
                .toContain('This cannot be undone.');
            await focusSettles;
            expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No' }));
            fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
            expect(await answer).toBe('yes');
            act(() => { answer = showOkCancelQuestion(show, 'Proceed?', ''); });
            pressKey('Escape');
            expect(await answer).toBeUndefined();
        });

        test('a MessageBox message hides after its timeout, or when replaced', async () => {
            vi.useFakeTimers();
            try {
                const show: MessageBoxRef = { current: undefined };
                render(<MessageBox show={show}/>);
                let first = Promise.resolve(), second = Promise.resolve();
                act(() => { first = show.current!('Saved', 1000); });
                act(() => { second = show.current!(() => <b>Saved again</b>, 1000); });
                await first;
                expect(screen.getByText('Saved again')).toBeTruthy();
                act(() => vi.advanceTimersByTime(1000));
                await second;
                expect(screen.queryByRole('dialog')).toBeNull();
            } finally {
                vi.useRealTimers();
            }
        });

        test('Regression_2026_12_ReplacingQuestionFocusesItsDefaultAnswer', async () => {
            const show: MessageBoxRef = { current: undefined };
            render(<MessageBox show={show}/>);
            let first = Promise.resolve<string | undefined>(undefined);
            act(() => { first = showYesNoQuestion(show, 'First?', '', 'no'); });
            await focusSettles;
            expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No' }));
            act(() => { void showYesNoQuestion(show, 'Second?', '', 'yes'); });
            expect(await first).toBeUndefined();
            await focusSettles;
            expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Yes' }));
        });

        test('Regression_2026_12_MessageBoxUnmountSettlesMessageAndClearsTimeout', async () => {
            vi.useFakeTimers();
            try {
                const show: MessageBoxRef = { current: undefined };
                const { unmount } = render(<MessageBox show={show}/>);
                const resolved = vi.fn();
                act(() => { void show.current!('Saved', 1000).then(resolved); });
                unmount();
                await Promise.resolve();
                expect(resolved).toHaveBeenCalledTimes(1);
                expect(show.current).toBeUndefined();
                // jsdom schedules a rendering frame (16.7 ms) when the focus moves, as when a dialog
                // focuses itself; the message's timeout of 1000 ms would outlast it
                vi.advanceTimersByTime(20);
                expect(vi.getTimerCount()).toBe(0);
            } finally {
                vi.useRealTimers();
            }
        });

        test('MessageBoxProvider and useMessageBox show questions without a ref', async () => {
            let answer: Promise<string | undefined> = Promise.resolve(undefined);
            function AskButton() {
                const show = useMessageBox();
                return <m.Button onClick={() => { answer = showYesNoQuestion(show, 'Save?', 'Unsaved edits.'); }}>
                    Ask
                </m.Button>;
            }
            render(<MessageBoxProvider><AskButton/></MessageBoxProvider>);
            fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
            expect(screen.getByRole('dialog', { name: 'Save?' }).textContent).toContain('Unsaved edits.');
            fireEvent.click(screen.getByRole('button', { name: 'No' }));
            expect(await answer).toBe('no');
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            try {
                expect(() => render(<AskButton/>)).toThrow(/MessageBoxProvider/);
            } finally {
                errorSpy.mockRestore();
            }
        });

        test('with widgetTranslations installed, built-in phrases appear translated', async () => {
            setTranslators(makeTranslator(widgetTranslations, 'de'));
            try {
                const show: MessageBoxRef = { current: undefined };
                render(<MessageBox show={show}/>);
                let answer: Promise<string | undefined> = Promise.resolve(undefined);
                act(() => { answer = showOkCancelQuestion(show, 'Weiter?', ''); });
                fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
                expect(await answer).toBe('cancel');
                render(<e.TextBox label="Name" value={holdValue('')} tooltip="Ihr voller Name"/>);
                expect(screen.getByLabelText('Weitere Informationen')).toBeTruthy();
            } finally {
                setTranslators();
            }
        });

        test('Tabs show the selected tab\'s panel; clicks and arrow keys select; Delete closes', () => {
            const closed: string[] = [];
            render(<WithHeld initial="a" render={selected =>
                <c.Tabs tabs={tabs} selected={selected} onClose={id => closed.push(id)}/>}/>);
            expect(screen.getByRole('tabpanel', { name: 'Alpha' }).textContent).toBe('A content');
            fireEvent.click(screen.getByRole('tab', { name: 'Beta' }));
            expect(screen.getByRole('tab', { name: 'Beta' }).getAttribute('aria-selected')).toBe('true');
            act(() => screen.getByRole('tab', { name: 'Beta' }).focus()); // as a click does in browsers
            fireEvent.keyDown(screen.getByRole('tab', { name: 'Beta' }), { key: 'ArrowRight' });
            expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Gamma' }));
            expect(screen.getByRole('tabpanel', { name: 'Gamma' })).toBeTruthy();
            pressKey('Home');
            expect(screen.getByRole('tabpanel', { name: 'Alpha' })).toBeTruthy();
            fireEvent.keyDown(screen.getByRole('tab', { name: 'Beta' }), { key: 'Delete' });
            expect(closed).toEqual(['b']);
        });

        test('with keepMounted, unselected panels keep their state; TabStrip and TabPanels work apart', () => {
            render(<WithHeld initial="b" render={selected => <>
                <m.TabStrip tabs={tabs} selected={selected} idPrefix="t"/>
                <p>between</p>
                <c.TabPanels tabs={tabs} selected={selected} idPrefix="t" keepMounted/>
            </>}/>);
            fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'kept' } });
            fireEvent.click(screen.getByRole('tab', { name: 'Alpha' }));
            expect(screen.getByRole('tabpanel', { name: 'Alpha' })).toBeTruthy();
            expect(screen.getByLabelText<HTMLInputElement>('Note').value).toBe('kept');
        });

        test('atStart and atEnd of Tabs appear beside the tabs, outside the tablist', () => {
            render(<c.Tabs tabs={tabs} selected={holdValue('a')} atStart="Tank 7"
                           atEnd={<e.CheckBox label="Live" value={holdValue(true)}/>}/>);
            const list = screen.getByRole('tablist');
            const start = screen.getByText('Tank 7'), end = screen.getByLabelText('Live');
            expect([list.contains(start), list.contains(end)]).toEqual([false, false]);
            const { DOCUMENT_POSITION_PRECEDING: before, DOCUMENT_POSITION_FOLLOWING: after } = Node;
            expect([list.compareDocumentPosition(start), list.compareDocumentPosition(end)]).toEqual([before, after]);
        });

        test('the accessibility props of a TabStrip go on its tablist', () => {
            const { container } = render(<m.TabStrip tabs={tabs} selected={holdValue('a')} role="tablist"
                                                      aria-label="Views" aria-busy/>);
            // getByRole throws if there are two
            expect(screen.getByRole('tablist', { name: 'Views' }).getAttribute('aria-busy')).toBe('true');
            expect(container.querySelectorAll('[aria-label="Views"], [aria-busy]')).toHaveLength(1);
        });

        test('a tab\'s panelId names its panel', () => {
            const named = tabs.map(tab => ({ ...tab, panelId: 'panel-' + tab.id }));
            render(<c.TabPanels tabs={named} selected={holdValue('b')}/>);
            expect(screen.getByRole('tabpanel').id).toBe('panel-b');
        });

        test('ButtonBar groups its buttons', () => {
            render(<c.ButtonBar><m.Button>Undo</m.Button><m.Button>Redo</m.Button></c.ButtonBar>);
            expect(screen.getByRole('group').textContent).toBe('UndoRedo');
        });
    });

    describe(`T43 ${headName} layout conformance`, () => {
        beforeAll(() => initUi({ heads: head }));
        afterEach(cleanup);

        test('Draggable changes its values by the distance dragged times the factors, and reports the drag', () => {
            const x = holdValue(10), y = holdValue(0), events: string[] = [];
            render(<m.Draggable xValue={x} yValue={y} xPerPixel={2} yPerPixel={() => -1}
                                onStartDrag={() => events.push('start')}
                                onStopDrag={cancelled => events.push(`stop ${cancelled}`)}>Handle</m.Draggable>);
            const handle = screen.getByText('Handle');
            fireEvent.pointerDown(handle, { button: 0, clientX: 100, clientY: 100 });
            fireEvent.pointerMove(handle, { clientX: 105, clientY: 103 });
            expect([x.get(), y.get()]).toEqual([20, -3]);
            fireEvent.pointerUp(handle, { clientX: 105, clientY: 103 });
            expect(events).toEqual(['start', 'stop false']);
        });

        test('Draggable: releasing before moving enough is a click; Escape cancels a drag, restoring values', () => {
            const x = holdValue(10), stops: boolean[] = [];
            let clicks = 0;
            render(<m.Draggable xValue={x} hasMovedEnough={dx => Math.abs(dx) > 3} onClick={() => clicks++}
                                onStopDrag={cancelled => stops.push(cancelled)}>Handle</m.Draggable>);
            const handle = screen.getByText('Handle');
            fireEvent.pointerDown(handle, { button: 0, clientX: 0, clientY: 0 });
            fireEvent.pointerMove(handle, { clientX: 2, clientY: 0 });
            fireEvent.pointerUp(handle);
            expect([x.get(), clicks]).toEqual([10, 1]);
            fireEvent.pointerDown(handle, { button: 0, clientX: 0, clientY: 0 });
            fireEvent.pointerMove(handle, { clientX: 30, clientY: 0 });
            expect(x.get()).toBe(40);
            fireEvent.keyDown(handle, { key: 'Escape' });
            fireEvent.pointerUp(handle);
            expect([x.get(), stops, clicks]).toEqual([10, [true], 1]);
        });

        test('SplitPane: dragging the separator resizes the pane that has settings', () => {
            const size = holdValue(200);
            render(<c.SplitPane left={{ size }}><span>Tree</span><span>Details</span></c.SplitPane>);
            const separator = screen.getByRole('separator');
            fireEvent.pointerDown(separator, { button: 0, clientX: 200, clientY: 0 });
            fireEvent.pointerMove(separator, { clientX: 230, clientY: 5 });
            fireEvent.pointerUp(separator);
            expect([size.get(), screen.getByText('Details').textContent]).toEqual([230, 'Details']);
        });

        test('SplitPane: arrow keys move the separator 10px, and minimum sizes limit the pane', () => {
            const size = holdValue(200);
            render(<c.SplitPane right={{ size, minSize: 185 }}><span>Main</span><span>Side</span></c.SplitPane>);
            const separator = screen.getByRole('separator');
            fireEvent.keyDown(separator, { key: 'ArrowRight' });
            expect(size.get()).toBe(190);
            fireEvent.keyDown(separator, { key: 'ArrowRight' });
            expect(size.get()).toBe(185);
            cleanup();
            render(<c.SplitPane top={{ size: 100, minSizeLT: 95 }}><span>Top</span><span>Bottom</span></c.SplitPane>);
            fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowDown' });
            expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('110');
            fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowUp' });
            fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowUp' });
            expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('95');
        });

        test('SplitPane with both sides: the separator resizes the pane last clicked or focused', () => {
            const left = holdValue(300), right = holdValue(400);
            render(<c.SplitPane left={{ size: left }} right={{ size: right }}>
                <button>Chat</button><button>Sidebar</button>
            </c.SplitPane>);
            const separator = screen.getByRole('separator');
            fireEvent.keyDown(separator, { key: 'ArrowLeft' });
            expect([left.get(), right.get()]).toEqual([300, 410]);
            fireEvent.pointerDown(screen.getByText('Chat'));
            fireEvent.keyDown(separator, { key: 'ArrowRight' });
            expect([left.get(), right.get()]).toEqual([310, 410]);
            act(() => screen.getByText('Sidebar').focus());
            fireEvent.keyDown(separator, { key: 'ArrowLeft' });
            expect([left.get(), right.get()]).toEqual([310, 420]);
        });

        test('Scroller shows its content and adornments; scroll bars inside it control it', () => {
            const scrollY = holdValue(30);
            render(<c.Scroller scrollY={scrollY} adornments={[
                { at: 'top-left', content: 'Diagram' },
                { at: 'bottom-right', content: <m.HScrollBar/> },
                { at: 'right-bottom', content: <m.VScrollBar/> },
            ]}><span>Content</span></c.Scroller>);
            expect([screen.getByText('Content'), screen.getByText('Diagram')]).toBeTruthy();
            const bars = screen.getAllByRole('scrollbar');
            expect(bars.map(bar => bar.getAttribute('aria-orientation'))).toEqual(['horizontal', 'vertical']);
            const view = document.getElementById(bars[1].getAttribute('aria-controls')!)!;
            expect(view.contains(screen.getByText('Content'))).toBe(true);
            expect(view.scrollTop).toBe(30);
            fireEvent.scroll(view, { target: { scrollTop: 70 } });
            expect([scrollY.get(), bars[1].getAttribute('aria-valuenow')]).toEqual([70, '70']);
        });

        test('Scroller with scrollBars="stumpy" adds a vertical and then a horizontal scroll bar', () => {
            render(<c.Scroller scrollBars="stumpy"><span>Content</span></c.Scroller>);
            expect(screen.getAllByRole('scrollbar').map(bar => bar.getAttribute('aria-orientation')))
                .toEqual(['vertical', 'horizontal']);
        });

        test('GroupBox is a group named by its title', () => {
            render(<c.GroupBox title="Pump"><e.TextBox label="Model" value={holdValue('X')}/></c.GroupBox>);
            expect(within(screen.getByRole('group', { name: 'Pump' })).getByLabelText('Model')).toBeTruthy();
        });

        test('Expander shows its children while open', () => {
            render(<c.Expander title="Advanced"><span>Details</span></c.Expander>);
            const header = screen.getByRole('button', { name: 'Advanced' });
            expect([header.getAttribute('aria-expanded'), screen.queryByText('Details')]).toEqual(['false', null]);
            fireEvent.click(header);
            expect([header.getAttribute('aria-expanded'), !!screen.queryByText('Details')]).toEqual(['true', true]);
            const open = holdValue(true);
            render(<c.Expander title="More" open={open}><span>Shown</span></c.Expander>);
            expect(screen.getByText('Shown')).toBeTruthy();
            fireEvent.click(screen.getByRole('button', { name: 'More' }));
            expect(open.get()).toBe(false);
        });

        test('Separator is a separator', () => {
            render(<c.FlexCol><span>A</span><m.Separator/><span>B</span></c.FlexCol>);
            expect(screen.getByRole('separator')).toBeTruthy();
        });
    });

    describe(`T47 ${headName} lists, searchable selects, combo boxes and multiple choices`, () => {
        beforeAll(() => initUi({ heads: head }));
        afterEach(cleanup);

        test('ListBox chooses the clicked option, and arrow keys move the choice', () => {
            const fluid = holdValue('oil');
            render(<e.ListBox label="Fluid" value={fluid} list={['oil', 'water', 'brine']}/>);
            const list = screen.getByRole('listbox', { name: 'Fluid' });
            fireEvent.click(screen.getByRole('option', { name: 'water' }));
            expect([fluid.get(), screen.getByRole('option', { name: 'water' }).getAttribute('aria-selected')])
                .toEqual(['water', 'true']);
            fireEvent.keyDown(list, { key: 'ArrowDown' });
            expect(fluid.get()).toBe('brine');
        });

        test('a multiple-choice ListBox: Shift+click chooses a range, Ctrl+click toggles, Ctrl+A chooses all', () => {
            const tags = holdValue<string[]>([]);
            render(<e.ListBox label="Tags" selection={tags} list={['a', 'b', 'c', 'd']}/>);
            fireEvent.click(screen.getByRole('option', { name: 'a' }));
            fireEvent.click(screen.getByRole('option', { name: 'c' }), { shiftKey: true });
            expect(tags.get()).toEqual(['a', 'b', 'c']);
            fireEvent.click(screen.getByRole('option', { name: 'b' }), { ctrlKey: true });
            expect(tags.get()).toEqual(['a', 'c']);
            fireEvent.keyDown(screen.getByRole('listbox'), { key: 'a', ctrlKey: true });
            expect(tags.get()).toEqual(['a', 'b', 'c', 'd']);
        });

        test('T108 a ListBox without a value or selection shows its options, and reports clicks', () => {
            const onPick = vi.fn();
            render(<e.ListBox label="Fluids" list={['oil', 'water']} onPick={onPick}/>);
            fireEvent.click(screen.getByRole('option', { name: 'water' }));
            expect(onPick).toHaveBeenCalledWith('water', 1);
            expect(screen.queryAllByRole('option', { selected: true })).toEqual([]);
            expect(screen.getByRole('listbox').getAttribute('aria-readonly')).toBeNull();
        });

        test('T112 a ListBox with noneLabel shows a row before the options that clears the value', () => {
            const fluid = holdValue<string | undefined>('oil');
            render(<e.ListBox label="Fluid" value={fluid} list={['oil', 'water']} noneLabel="(Any)"/>);
            const getRows = () => screen.getAllByRole('option')
                .map(row => [row.textContent, row.getAttribute('aria-selected')]);
            expect(getRows()).toEqual([['(Any)', 'false'], ['oil', 'true'], ['water', 'false']]);
            fireEvent.click(screen.getByRole('option', { name: '(Any)' }));
            expect([fluid.get(), getRows()[0]]).toEqual([undefined, ['(Any)', 'true']]);
            const list = screen.getByRole('listbox');
            expect(list.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0].id);
            fireEvent.keyDown(list, { key: 'ArrowDown' });
            expect(fluid.get()).toBe('oil');
        });

        test('a long ListBox renders only some rows, but the keyboard reaches every row', () => {
            const options = Array.from({ length: 10000 }, (_, i) => `Item ${i}`);
            const item = holdValue('Item 0');
            render(<e.ListBox label="Items" value={item} list={options}/>);
            expect(screen.getAllByRole('option').length).toBeLessThan(200);
            fireEvent.focus(screen.getByRole('listbox'));
            fireEvent.keyDown(screen.getByRole('listbox'), { key: 'End' });
            expect(item.get()).toBe('Item 9999');
            expect(screen.getByRole('option', { name: 'Item 9999' }).getAttribute('aria-selected')).toBe('true');
        });

        test('a searchable Select lists the options that match the search, best first, and Enter chooses one', () => {
            const fluid = holdValue('water');
            render(<e.Select label="Fluid" value={fluid} searchable list={['saltwater', 'oil', 'water', 'brine']}/>);
            fireEvent.click(screen.getByRole('combobox', { name: 'Fluid' }));
            fireEvent.change(screen.getByRole('textbox', { name: 'Search' }), { target: { value: 'wat' } });
            expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['water', 'saltwater']);
            fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search' }), { key: 'ArrowDown' });
            fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' });
            fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Enter' });
            expect([fluid.get(), screen.queryByRole('listbox')]).toEqual(['saltwater', null]);
        });

        test('a Select with more than 20 options is searchable; Escape closes its list without choosing', () => {
            const options = Array.from({ length: 30 }, (_, i) => `Pump ${i}`);
            const pump = holdValue('Pump 3');
            render(<e.Select label="Pump" value={pump} list={options}/>);
            fireEvent.click(screen.getByRole('combobox', { name: 'Pump' }));
            fireEvent.change(screen.getByRole('textbox', { name: 'Search' }), { target: { value: 'Pump 2' } });
            expect(screen.getAllByRole('option')[0].textContent).toBe('Pump 2');
            fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search' }), { key: 'Escape' });
            expect([pump.get(), screen.queryByRole('listbox')]).toEqual(['Pump 3', null]);
        });

        test('a Select shows a stored value that is not an option, and its "(None)" option stores noneValue', () => {
            const fluid = holdValue<string | undefined>('mud');
            render(<e.Select label="Fluid" value={fluid} list={['oil', 'water']} searchable noneLabel="(None)"/>);
            expect(screen.getByRole('combobox', { name: 'Fluid' }).textContent).toContain('mud');
            fireEvent.click(screen.getByRole('combobox', { name: 'Fluid' }));
            expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['(None)', 'oil', 'water',
                                                                                               'mud']);
            fireEvent.click(screen.getByRole('option', { name: '(None)' }));
            expect(fluid.get()).toBeUndefined();
        });

        test('ComboBox stores typed text and suggests matching options; arrow keys and Enter pick one', () => {
            const city = holdValue('');
            render(<e.ComboBox label="City" value={city} list={['Calgary', 'Edmonton', 'Red Deer']}/>);
            const input = screen.getByRole('combobox', { name: 'City' });
            fireEvent.change(input, { target: { value: 'e' } });
            expect(city.get()).toBe('e');
            expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['Edmonton', 'Red Deer']);
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            fireEvent.keyDown(input, { key: 'Enter' });
            expect([city.get(), screen.queryByRole('listbox')]).toEqual(['Red Deer', null]);
        });

        test('Escape in a ComboBox closes the list first, and reverts unparseable text second', () => {
            const count = holdValue(1);
            render(<e.ComboBox<number> label="Count" value={count} list={[1, 10, 100]} parse={parseDigits}/>);
            const input = screen.getByRole<HTMLInputElement>('combobox', { name: 'Count' });
            fireEvent.change(input, { target: { value: '1x' } });
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            expect(screen.getByRole('listbox')).toBeTruthy();
            fireEvent.keyDown(input, { key: 'Escape' });
            expect([screen.queryByRole('listbox'), input.value]).toEqual([null, '1x']);
            fireEvent.keyDown(input, { key: 'Escape' });
            expect([input.value, count.get()]).toEqual(['1', 1]);
        });

        test('ToggleButtons and CheckBoxGroup store the chosen options in order, keeping unlisted values', () => {
            const days = holdValue(['Fri', 'Sun']), alarms = holdValue<string[]>([]);
            render(<>
                <e.ToggleButtons label="Days" value={days} list={['Mon', 'Tue', 'Wed', 'Fri']}/>
                <e.CheckBoxGroup label="Alarms" value={alarms} list={['High', 'Low']}/>
            </>);
            fireEvent.click(screen.getByRole('button', { name: 'Mon' }));
            expect(days.get()).toEqual(['Mon', 'Fri', 'Sun']);
            expect(screen.getByRole('button', { name: 'Mon' }).getAttribute('aria-pressed')).toBe('true');
            fireEvent.click(screen.getByRole('button', { name: 'Fri' }));
            expect(days.get()).toEqual(['Mon', 'Sun']);
            fireEvent.click(screen.getByLabelText('Low'));
            fireEvent.click(screen.getByLabelText('High'));
            expect(alarms.get()).toEqual(['High', 'Low']);
            expect(screen.getByRole('group', { name: 'Alarms' })).toBeTruthy();
        });

        test('Div flows text and Spans in one paragraph, and takes widget events', () => {
            const clicks: string[] = [];
            render(<c.Div onClick={() => clicks.push('div')}>Tank <m.Span>7</m.Span> is full</c.Div>);
            const paragraph = screen.getByText(/Tank/);
            expect(paragraph.textContent).toBe('Tank 7 is full');
            fireEvent.click(paragraph);
            expect(clicks).toEqual(['div']);
        });

        test('Regression_2026_12_1: preventing StepperButtons keydown cancels stepping', () => {
            const steps: number[] = [];
            render(<m.StepperButtons stepBy={step => steps.push(step)} control={{ value: 5 }}
                                     onKeyDown={event => event.preventDefault()}/>);
            fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'ArrowUp' });
            expect(steps).toEqual([]);
        });
    });

    describe(`T49 ${headName} drop-downs: the focus stays in the field`, () => {
        beforeAll(() => initUi({ heads: head }));
        afterEach(cleanup);

        test('the buttons that open pickers are not tab stops, and a press on one keeps the focus', () => {
            render(<>
                <e.DateTimeBox label="When" value={holdValue(new Date(2026, 11, 21, 14, 30))}/>
                <e.ColorSelect label="Fill" value={holdValue('#000000')}/>
            </>);
            const buttons = ['Choose a date', 'Choose a time', 'Choose a color']
                .map(name => screen.getByRole('button', { name }));
            expect(buttons.map(button => button.tabIndex)).toEqual([-1, -1, -1]);
            expect(buttons.map(button => fireEvent.mouseDown(button))).toEqual([false, false, false]);
        });

        test('ArrowDown opens a calendar; the field passes it arrow keys and PageDown; Enter stores the day', () => {
            const date = holdValue(new Date(Date.UTC(2026, 11, 21)));
            render(<e.DateBox label="Date" value={date}/>);
            const input = focusField('Date');
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            expect([getActiveItem(input)?.textContent, document.activeElement]).toEqual(['21', input]);
            expect(getActiveItem(input)?.tabIndex).toBe(-1);
            for (const [key, expected] of [['ArrowRight', '22'], ['ArrowDown', '29'], ['ArrowLeft', '28'],
                                           ['ArrowUp', '21'], ['PageDown', '21']] as const) {
                expect(fireEvent.keyDown(input, { key })).toBe(false); // used
                expect(getActiveItem(input)?.textContent).toBe(expected);
            }
            expect(fireEvent.keyDown(input, { key: 'Home' })).toBe(true); // left to the text box
            fireEvent.keyDown(input, { key: 'Enter' });
            expect([date.get(), getActiveItem(input), document.activeElement])
                .toEqual([new Date(Date.UTC(2027, 0, 21)), null, input]);
        });

        test('Escape, Tab, and the focus leaving the field close a list of times without storing', async () => {
            const time = holdValue(9 * 3600_000);
            render(<><e.TimeBox label="Time" value={time}/><input aria-label="Elsewhere"/></>);
            const input = focusField('Time');
            fireEvent.keyDown(input, { key: 'ArrowDown', altKey: true });
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            expect([screen.getByRole('listbox'), getActiveItem(input)?.textContent?.replace(/\s/g, ' ')])
                .toEqual([expect.anything(), formatTime(9.5 * 3600_000, undefined, getLanguage())]);
            fireEvent.keyDown(input, { key: 'Escape' });
            expect([screen.queryByRole('listbox'), document.activeElement, time.get()]).toEqual([null, input, 9 * 3600_000]);
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            fireEvent.keyDown(input, { key: 'Tab' });
            expect(screen.queryByRole('listbox')).toBeNull();
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            act(() => screen.getByLabelText('Elsewhere').focus());
            await act(async () => {});
            expect(screen.queryByRole('listbox')).toBeNull();
        });

        test('Enter on a day of a DateTimeBox opens its list of times', () => {
            const when = holdValue(new Date(2026, 11, 21, 14, 30));
            render(<e.DateTimeBox label="When" value={when}/>);
            const input = focusField('When');
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            fireEvent.keyDown(input, { key: 'ArrowRight' });
            fireEvent.keyDown(input, { key: 'Enter' });
            expect(when.get()).toEqual(new Date(2026, 11, 22, 14, 30));
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            fireEvent.keyDown(input, { key: 'Enter' });
            expect([when.get(), screen.queryByRole('listbox')]).toEqual([new Date(2026, 11, 22, 15), null]);
        });

        test('a ColorSelect\'s field passes arrow keys to the preset colors; moving the focus inside keeps it open',
             async () => {
            const fill = holdValue('#ffffff');
            render(<><e.ColorSelect label="Fill" value={fill}/><input aria-label="Elsewhere"/></>);
            const input = focusField('Fill');
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            for (const [key, expected] of [['ArrowRight', '#ffff00'], ['ArrowDown', '#00ff80'], ['ArrowLeft', '#4b4b4b'],
                                           ['PageUp', '#969696']] as const) {
                fireEvent.keyDown(input, { key });
                expect([fill.get(), document.activeElement]).toEqual([expected, input]);
                expect(getActiveItem(input)?.getAttribute('aria-label')).toBe(expected);
            }
            act(() => screen.getAllByRole('radio')[1].focus());
            await act(async () => {});
            expect(screen.queryAllByRole('radio')).not.toEqual([]);
            act(() => screen.getByLabelText('Elsewhere').focus());
            await act(async () => {});
            expect(screen.queryAllByRole('radio')).toEqual([]);
        });

        test('Regression_2026_12_21: ColorSelect navigation uses the color decoded by a custom codec', () => {
            const fill = holdValue('16777215');
            render(<e.ColorSelect label="Fill" value={fill} codec={{ decode: Number, encode: String }}
                                  presets={[['#ffffff', '#ffff00', '#ff8000']]}/>);
            const input = focusField('Fill');
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            fireEvent.keyDown(input, { key: 'ArrowRight' });
            expect([fill.get(), getActiveItem(input)?.getAttribute('aria-label')]).toEqual(['16776960', '#ffff00']);
            fireEvent.keyDown(input, { key: 'ArrowRight' });
            expect([fill.get(), getActiveItem(input)?.getAttribute('aria-label')]).toEqual(['16744448', '#ff8000']);
            expect(getActiveItem(input)?.getAttribute('aria-checked')).toBe('true');
        });

        test('Regression_2026_12_22: ColorSelect handles keys in StrictMode without an initial matching preset', () => {
            const fill = holdValue('#123456');
            render(<StrictMode><e.ColorSelect label="Fill" value={fill}/></StrictMode>);
            const input = focusField('Fill');
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            fireEvent.keyDown(input, { key: 'ArrowRight' });
            expect(fill.get()).toBe('#969696');
        });

        test('a searchable Select keeps the focus on its field: typing searches, arrow keys move, Enter chooses', () => {
            const fluid = holdValue('oil');
            render(<e.Select label="Fluid" value={fluid} searchable list={['saltwater', 'oil', 'water', 'brine']}/>);
            const field = focusField('Fluid');
            fireEvent.keyDown(field, { key: 'w' });
            fireEvent.keyDown(field, { key: 'a' });
            expect([screen.getByRole<HTMLInputElement>('textbox', { name: 'Search' }).value, document.activeElement])
                .toEqual(['wa', field]);
            expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['water', 'saltwater']);
            fireEvent.keyDown(field, { key: 'ArrowDown' });
            expect(getActiveItem(field)?.textContent).toBe('saltwater');
            expect(fireEvent.keyDown(field, { key: 'ArrowDown' })).toBe(false); // used at the end, too
            fireEvent.keyDown(field, { key: 'Enter' });
            expect([fluid.get(), screen.queryByRole('listbox'), document.activeElement]).toEqual(['saltwater', null, field]);
            fireEvent.keyDown(field, { key: 'ArrowDown' });
            fireEvent.keyDown(field, { key: 'Tab' });
            expect(screen.queryByRole('listbox')).toBeNull();
            fireEvent.keyDown(field, { key: 'ArrowDown' });
            act(() => screen.getByRole('textbox', { name: 'Search' }).focus());
            pressKey('Escape');
            expect(document.activeElement).toBe(field);
            fireEvent.keyDown(field, { key: 'ArrowDown' });
            fireEvent.keyDown(field, { key: 'ArrowDown' });
            expect(getActiveItem(field)?.textContent).toBe('oil');
        });

        test('Tab closes a ComboBox\'s list', () => {
            render(<e.ComboBox label="City" value={holdValue('')} list={['Calgary', 'Edmonton']}/>);
            const input = focusField('City');
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            expect(screen.getByRole('listbox')).toBeTruthy();
            fireEvent.keyDown(input, { key: 'Tab' });
            expect(screen.queryByRole('listbox')).toBeNull();
        });
    });

    describe(`T83 ${headName} preview`, () => {
        beforeAll(() => initUi({ heads: head }));
        afterEach(cleanup);

        test('a TextBox with preview previews what is typed, and stores it on Enter or blur', () => {
            const { log, ...edits } = logEdits(1);
            render(<e.TextBox<number> label="Count" {...edits} parse={parseDigits}/>);
            const input = screen.getByLabelText<HTMLInputElement>('Count');
            fireEvent.focus(input);
            for (const text of ['12', '12x', '123'])
                fireEvent.change(input, { target: { value: text } });
            expect([edits.value.get(), input.value, log]).toEqual([1, '123', [[12, false], [123, false]]]);
            fireEvent.keyDown(input, { key: 'Enter' });
            fireEvent.change(input, { target: { value: '7' } });
            fireEvent.blur(input);
            expect([edits.value.get(), input.value, log.slice(2)])
                .toEqual([7, '7', [[123, true], ['set', 123], [7, false], [7, true], ['set', 7]]]);
        });

        test('Escape in a TextBox with preview reverts its text and previews the stored value', () => {
            const { log, ...edits } = logEdits('Ann');
            render(<e.TextBox label="Name" {...edits}/>);
            const input = screen.getByLabelText<HTMLInputElement>('Name');
            fireEvent.change(input, { target: { value: 'Bob' } });
            fireEvent.keyDown(input, { key: 'Escape' });
            expect([input.value, log]).toEqual(['Ann', [['Bob', false], ['Ann', false]]]);
        });

        test('CheckBox, Switch, RadioGroup and Select preview a choice with isBeingSet, then store it', () => {
            const { log: checkLog, ...check } = logEdits(false), { log: switchLog, ...on } = logEdits(false);
            const { log: radioLog, ...shape } = logEdits('box'), { log: selectLog, ...color } = logEdits('red');
            render(<>
                <e.CheckBox label="Heated" {...check}/>
                <e.Switch label="On" {...on}/>
                <e.RadioGroup label="Shape" list={['box', 'cylinder']} {...shape}/>
                <e.Select label="Color" list={['red', 'blue']} {...color}/>
            </>);
            fireEvent.click(screen.getByLabelText('Heated'));
            fireEvent.click(screen.getByRole('switch'));
            fireEvent.click(screen.getByLabelText('cylinder'));
            fireEvent.change(screen.getByLabelText('Color'), { target: { value: '1' } });
            expect([checkLog, switchLog, radioLog, selectLog]).toEqual([
                [[true, true], ['set', true]], [[true, true], ['set', true]],
                [['cylinder', true], ['set', 'cylinder']], [['blue', true], ['set', 'blue']],
            ]);
        });
    });
}

const parseDigits = (text: string) => /^\d+$/.test(text) ? Number(text) : new Error('Digits only');

const tabs = [
    { id: 'a', label: 'Alpha', content: 'A content' },
    { id: 'b', label: 'Beta', content: <input aria-label="Note"/>, closable: true },
    { id: 'c', label: 'Gamma', content: 'C content' },
];

/** Renders `render(holder)`, where the holder holds React state, so that widgets re-render when
 *  they set it. */
export function WithHeld<T>(p: { initial: T; render(held: Holder<T>): ReactNode }) {
    return <>{p.render(useHeldState(p.initial))}</>;
}

function renderOpenMenu(items: MenuItem[]) {
    cleanup();
    render(<WithHeld initial={true} render={open => <m.Menu open={open} anchor={{ x: 0, y: 0 }} items={items}/>}/>);
}

/** Focuses the control labeled `label`, and returns it. */
function focusField(label: string): HTMLElement {
    const control = screen.getByLabelText(label);
    act(() => control.focus());
    return control;
}

/** Gets the item that a field's `aria-activedescendant` names, if any. */
function getActiveItem(field: HTMLElement): HTMLElement | null {
    const id = field.getAttribute('aria-activedescendant');
    return id ? document.getElementById(id) : null;
}

/** Presses a key on the focused element. */
function pressKey(key: string) {
    fireEvent.keyDown(document.activeElement ?? document.body, { key });
}

/** Gets `aria-valuenow`, `-min` and `-max` of the progress bar with the given name. */
function getProgressValues(name: string) {
    const bar = screen.getByRole('progressbar', { name });
    return ['aria-valuenow', 'aria-valuemin', 'aria-valuemax'].map(attribute => bar.getAttribute(attribute));
}
