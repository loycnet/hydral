import { holdProps, holdValue, Message, Unit, type Holder } from '@holders/core';
import {
    c, e, installHead, IssuesContext, m, MessageBox, ReadOnlyContext, showOkCancelQuestion, showYesNoQuestion,
    TooltipModeContext, useHeldState, type Head, type MenuItem, type MessageBoxRef,
} from '@holders/core/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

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

    describe(`T30 ${headName} popups, menus, dialogs and tabs`, () => {
        beforeAll(() => installHead(head));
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

        test('Modal shows its title, content and buttons; a button closes it unless its onClick returns false', () => {
            let saves = 0;
            render(<WithHeld initial={true} render={open =>
                <c.Modal open={open} title="Rename" buttons={[
                    { label: 'Save', primary: true, onClick: () => ++saves > 1 }, { label: 'Cancel', autoFocus: true },
                ]}>New name?</c.Modal>}/>);
            expect(screen.getByRole('dialog', { name: 'Rename' }).textContent).toContain('New name?');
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
            expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No' }));
            act(() => { void showYesNoQuestion(show, 'Second?', '', 'yes'); });
            expect(await first).toBeUndefined();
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
                expect(vi.getTimerCount()).toBe(0);
            } finally {
                vi.useRealTimers();
            }
        });

        test('Tabs show the selected tab\'s panel; clicks and arrow keys select; Delete closes', () => {
            const closed: string[] = [];
            render(<WithHeld initial="a" render={selected =>
                <c.Tabs tabs={tabs} selected={selected} onClose={id => closed.push(id)}/>}/>);
            expect(screen.getByRole('tabpanel', { name: 'Alpha' }).textContent).toBe('A content');
            fireEvent.click(screen.getByRole('tab', { name: 'Beta' }));
            expect(screen.getByRole('tab', { name: 'Beta' }).getAttribute('aria-selected')).toBe('true');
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

        test('ButtonBar groups its buttons', () => {
            render(<c.ButtonBar><m.Button>Undo</m.Button><m.Button>Redo</m.Button></c.ButtonBar>);
            expect(screen.getByRole('group').textContent).toBe('UndoRedo');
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

/** Presses a key on the focused element. */
function pressKey(key: string) {
    fireEvent.keyDown(document.activeElement ?? document.body, { key });
}
