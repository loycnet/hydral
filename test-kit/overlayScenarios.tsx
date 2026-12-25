import { holdValue, makeTranslator, setTranslators, widgetTranslations } from '@loyc/hydral';
import {
    c, e, m, MessageBox, MessageBoxProvider, showOkCancelQuestion, showYesNoQuestion, useHeldState, useMessageBox,
    type MenuItem, type MessageBoxRef,
} from '@loyc/hydral/react';
import { describe, expect, test, vi } from 'vitest';

import type { Driver } from './driver.js';

export function describeOverlays(d: Driver) {
    describe('T30 popups, menus, dialogs and tabs', () => {
        test('Popup closes on Escape unless the editor consumed it to revert invalid text', async () => {
            await d.render(<Popup/>);
            expect(d.text()).toContain('Count');
            await d.change('Count', 'x');
            expect(d.input('Count')).toBe('x');
            // Native's back action directly requests dismissal from the operating system.
            if (d.kind !== 'native') {
                await d.press('Escape');
                expect(d.input('Count')).toBe('1');
            }
            await d.press('Escape');
            expect(d.text()).not.toContain('Count');

            function Popup() {
                return <c.Popup open={useHeldState(true)} anchor={{ x: 0, y: 0 }}>
                    <e.TextBox autoFocus label="Count" value={holdValue(1)} style={{ width: 400 }}
                               parse={text => Number(text) || new Error('Invalid')}/>
                </c.Popup>;
            }
        });

        test('InfoTip inside a popup shows help on focus or a press', async () => {
            await d.render(<Popup/>);
            if (d.terminal)
                await d.press('Tab');
            else if (d.dom) {
                const icon = d.dom.screen.getByLabelText('More information');
                if (d.kind === 'native')
                    d.dom.fireEvent.click(icon);
                else
                    d.dom.act(() => icon.focus());
            }
            expect(d.text()).toContain('Help inside popup');
            // A terminal bubble follows focus, while the other heads can dismiss it independently.
            if (d.terminal)
                await d.press('Tab');
            else
                await d.press('Escape');
            expect(d.text()).not.toContain('Help inside popup');
            expect(d.text()).toContain('Adjacent');
            await d.press('Escape');
            expect(d.text()).not.toContain('Adjacent');

            function Popup() {
                return <c.Popup open={useHeldState(true)}>
                    <m.InfoTip>Help inside popup</m.InfoTip><m.Button>Adjacent</m.Button>
                </c.Popup>;
            }
        });

        test('Menu skips separators, leaves disabled choices open and closes after a command', async () => {
            const run = vi.fn();
            await d.render(<Menu items={[
                { label: 'Cut', run }, '-', { label: 'Wrap' }, { label: 'Paste', disabled: true },
            ]}/>);
            await d.press('ArrowDown', 'p', 'Enter');
            expect(d.text()).toContain('Paste');
            await d.press('Home', 'Enter');
            expect(run).toHaveBeenCalledOnce();
            expect(d.text()).not.toContain('Paste');
        });

        test('Space toggles a check item and closes the menu', async () => {
            const wrap = holdValue(false);
            const items: MenuItem[] = [{ label: 'Cut' }, '-', { label: 'Wrap', checked: wrap }, { label: 'Paste' }];
            await d.render(<Menu items={items}/>);
            await d.press('End', 'ArrowUp', ' ');
            expect(wrap.get()).toBe(true);
            expect(d.text()).not.toContain('Wrap');
        });

        test('submenus open and close with arrows and keep letter navigation local', async () => {
            const run = vi.fn();
            await d.render(<Menu items={[{ label: 'Open' },
                { label: 'Recent', submenu: [{ label: 'a.txt', run }, { label: 'b.txt' }] }]}/>);
            await d.press('ArrowDown', 'ArrowRight');
            expect(d.text()).toContain('a.txt');
            await d.press('ArrowLeft');
            expect(d.text()).not.toContain('a.txt');
            await d.press('Enter', 'b', 'ArrowUp', 'o', 'Enter');
            expect(run).toHaveBeenCalledOnce();
            expect(d.text()).not.toContain('Recent');
        });

        test('navigation closes an open submenu and Tab dismisses the menu', async () => {
            await d.render(<Menu items={[{ label: 'Recent', submenu: [{ label: 'a.txt' }] }, { label: 'Open' }]}/>);
            if (d.terminal)
                await d.terminal.mouse('move', 3, 1, -1);
            else if (d.kind === 'native')
                await d.click('Recent');
            else if (d.dom)
                d.dom.fireEvent.mouseEnter(d.dom.screen.getByRole('menuitem', { name: 'Recent' }));
            expect(d.text()).toContain('a.txt');
            await d.press('Escape');
            expect(d.text()).not.toContain('a.txt');
            expect(d.text()).toContain('Recent');
            await d.press('ArrowRight', 'Tab');
            expect(d.text()).not.toContain('Recent');
        });

        test('modified keys leave menu selection unchanged', async () => {
            const run = vi.fn();
            await d.render(<Menu items={[{ label: 'Copy', run }, { label: 'Open' }]}/>);
            if (d.dom)
                d.dom.fireEvent.keyDown(document.activeElement!, { key: 'o', ctrlKey: true });
            else
                await d.press('Ctrl+O');
            await d.press('Enter');
            expect(run).toHaveBeenCalledOnce();
        });

        test('MenuButton opens a menu, choosing an item runs it and closes the menu', async () => {
            const run = vi.fn();
            await d.render(<m.MenuButton items={[{ label: 'Delete', run }]}>Actions</m.MenuButton>);
            await d.click('Actions');
            expect(d.text()).toContain('Delete');
            await d.click('Delete');
            expect(run).toHaveBeenCalledOnce();
            expect(d.text()).not.toContain('Delete');
        });

        test('ContextMenu opens on a context request and dismisses on an outside press', async () => {
            await d.render(<m.ContextMenu items={[{ label: 'Rename' }]}><m.Span>Tank 7</m.Span></m.ContextMenu>);
            if (d.terminal)
                await d.terminal.click(3, 0, 2);
            else if (d.dom)
                d.dom.fireEvent.contextMenu(d.dom.screen.getByText('Tank 7'), { clientX: 50, clientY: 60 });
            expect(d.text()).toContain('Rename');
            if (d.dom)
                expect(d.dom.screen.getByRole('menuitem', { name: 'Rename' })).toBeTruthy();
            if (d.terminal)
                await d.terminal.click(0, 0);
            else if (d.dom && d.kind === 'native') {
                // The native popup's Pressable backdrop immediately precedes its content.
                const popup = d.dom.screen.getByRole('menu').parentElement!;
                d.dom.fireEvent.click(popup.previousElementSibling!);
            } else if (d.dom)
                d.dom.fireEvent.mouseDown(d.dom.screen.getByText('Tank 7'));
            expect(d.text()).not.toContain('Rename');
            if (d.dom)
                expect(d.dom.screen.queryByRole('menu')).toBeNull();
        });

        test('Modal shows its content and a button closes it unless its handler returns false', async () => {
            let saves = 0;
            await d.render(<Dialog/>);
            expect(d.text()).toContain('Rename');
            expect(d.text()).toContain('New name?');
            if (d.dom) {
                expect(d.dom.screen.getByRole('dialog', { name: 'Rename' }).textContent).toContain('New name?');
                if (d.kind === 'html')
                    expect(document.activeElement).toBe(d.dom.screen.getByRole('button', { name: 'Cancel' }));
            }
            await d.click('Save');
            expect(d.text()).toContain('Rename');
            if (d.dom)
                expect(d.dom.screen.getByRole('dialog', { name: 'Rename' })).toBeTruthy();
            await d.click('Save');
            expect(saves).toBe(2);
            expect(d.text()).not.toContain('Rename');
            if (d.dom)
                expect(d.dom.screen.queryByRole('dialog')).toBeNull();

            function Dialog() {
                return <c.Modal open={useHeldState(true)} title="Rename" buttons={[
                    { label: 'Save', primary: true, onClick: () => ++saves > 1 }, { label: 'Cancel', autoFocus: true },
                ]}>New name?</c.Modal>;
            }
        });

        test('Escape closes the menu in a modal before the modal', async () => {
            await d.render(<Dialog/>);
            await d.click('More');
            expect(d.text()).toContain('Copy');
            await d.press('Escape');
            expect(d.text()).not.toContain('Copy');
            expect(d.text()).toContain('Tank');
            if (d.dom) {
                expect(d.dom.screen.queryByRole('menu')).toBeNull();
                expect(d.dom.screen.getByRole('dialog', { name: 'Tank' })).toBeTruthy();
                d.dom.fireEvent.keyDown(document.body, { key: 'Escape' });
                expect(d.dom.screen.queryByRole('dialog')).toBeNull();
            } else
                await d.press('Escape');
            expect(d.text()).not.toContain('Tank');

            function Dialog() {
                return <c.Modal open={useHeldState(true)} title="Tank">
                    <m.MenuButton items={[{ label: 'Copy' }]}>More</m.MenuButton>
                </c.Modal>;
            }
        });

        test('MessageBox returns answers and settles dismissed or replaced questions', async () => {
            const show: MessageBoxRef = { current: undefined };
            await d.render(<MessageBox show={show}/>);
            const first = await display(d, () => showYesNoQuestion(show, 'First?', '', 'no'));
            expect(d.text()).toContain('First?');
            const second = await display(d, () => showYesNoQuestion(show, 'Delete?', 'Cannot undo.', 'yes'));
            expect(await first.answer).toBeUndefined();
            expect(d.text()).toContain('Cannot undo.');
            await d.click('Yes');
            expect(await second.answer).toBe('yes');
            const last = await display(d, () => showOkCancelQuestion(show, 'Proceed?', ''));
            await d.press('Escape');
            expect(await last.answer).toBeUndefined();
        });

        test('MessageBox settles messages on replacement, timeout and unmount', async () => {
            const show: MessageBoxRef = { current: undefined };
            await d.render(<MessageBox show={show}/>);
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            try {
                const first = await display(d, () => show.current!('Saved', 1000));
                const second = await display(d, () => show.current!(() => <m.Span>Saved again</m.Span>, 1000));
                await first.answer;
                expect(d.text()).toContain('Saved again');
                await display(d, () => vi.advanceTimersByTime(1000));
                await second.answer;
                expect(d.text()).not.toContain('Saved again');
                if (d.dom)
                    expect(d.dom.screen.queryByRole('dialog')).toBeNull();
                const last = await display(d, () => show.current!('Last', 1000));
                d.cleanup();
                await last.answer;
                expect(show.current).toBeUndefined();
            } finally {
                vi.useRealTimers();
            }
        });

        test('MessageBoxProvider supplies the translated question without a ref', async () => {
            setTranslators(makeTranslator(widgetTranslations, 'de'));
            try {
                let answer: Promise<string | undefined> | undefined;
                await d.render(<MessageBoxProvider><AskButton/></MessageBoxProvider>);
                await d.click('Ask');
                expect(d.text()).toContain('Weiter?');
                await d.click('Abbrechen');
                expect(await answer).toBe('cancel');

                function AskButton() {
                    const show = useMessageBox();
                    return <m.Button onClick={() => { answer = showOkCancelQuestion(show, 'Weiter?', ''); }}>
                        Ask
                    </m.Button>;
                }
            } finally {
                setTranslators();
            }
        });

        test('Tabs show adornments and the selected panel, keys select and Delete closes', async () => {
            const closed: string[] = [];
            await d.render(<Tabs/>);
            for (const text of ['Before', 'After', 'A content'])
                expect(d.text()).toContain(text);
            await d.click('Beta');
            expect(d.text()).toContain('B content');
            if (d.dom)
                d.dom.act(() => d.dom!.screen.getByRole('tab', { name: 'Beta' }).focus());
            await d.press('ArrowRight');
            expect(d.text()).toContain('C content');
            await d.press('Home');
            expect(d.text()).toContain('A content');
            await d.press('ArrowRight', 'Delete');
            expect(closed).toEqual(['b']);

            function Tabs() {
                return <c.Tabs tabs={tabs} selected={useHeldState('a')} onClose={id => closed.push(id)}
                               atStart="Before" atEnd="After"/>;
            }
        });

        test('keepMounted preserves state when switching panels with a separate TabStrip', async () => {
            await d.render(<Tabs/>);
            await d.click('Count 0');
            await d.click('Alpha');
            expect(d.text()).toContain('A content');
            await d.click('Beta');
            expect(d.text()).toContain('Count 1');

            function Tabs() {
                const selected = useHeldState('b');
                const panels = [tabs[0], { ...tabs[1], content: <Counter/> }];
                return <c.FlexCol>
                    <m.TabStrip tabs={panels} selected={selected} idPrefix="t"/>
                    <m.Span>between</m.Span>
                    <c.TabPanels tabs={panels} selected={selected} idPrefix="t" keepMounted/>
                </c.FlexCol>;
            }

            function Counter() {
                const n = useHeldState(0);
                return <m.Button onClick={() => n.set(n.get() + 1)}>{'Count ' + n.get()}</m.Button>;
            }
        });

        test('ButtonBar groups its buttons', async () => {
            await d.render(<c.ButtonBar><m.Button>Undo</m.Button><m.Button>Redo</m.Button></c.ButtonBar>);
            expect(d.text()).toMatch(/Undo.*Redo/);
            if (d.dom)
                expect(d.dom.screen.getByRole('group').textContent).toBe('UndoRedo');
        });
    });
}

const tabs = [
    { id: 'a', label: 'Alpha', content: 'A content' },
    { id: 'b', label: 'Beta', content: 'B content', closable: true },
    { id: 'c', label: 'Gamma', content: 'C content' },
];

function Menu({ items }: { items: MenuItem[] }) {
    return <m.Menu open={useHeldState(true)} anchor={{ x: 0, y: 0 }} items={items}/>;
}

/** Keep the promise inside an object so awaiting the render doesn't wait for the user's answer. */
async function display<T>(d: Driver, show: () => T) {
    let answer!: T;
    if (d.dom)
        d.dom.act(() => { answer = show(); });
    else {
        answer = show();
        await d.terminal!.settle();
    }
    return { answer };
}
