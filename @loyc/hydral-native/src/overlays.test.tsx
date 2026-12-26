/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { holdValue } from '@loyc/hydral';
import {
    c, e, initUi, m, MessageBox, showOkCancelQuestion, showYesNoQuestion, useHeldState, type MenuItem,
    type MessageBoxRef, type TabItem,
} from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { WithHeld } from '../../../test-kit/headConformance.js';
import { nativeHead } from './head.js';

// Tests of the React Native head's menus, modals and tabs, run with react-native-web in jsdom
// (see head.test.tsx). There, Modals render in a portal, and Pressables respond to clicks.

describe('T35 native menus, modals and tabs', () => {
    beforeAll(() => initUi({ heads: nativeHead }));
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    test('Modal shows its title, content and buttons; a button closes it unless its onClick returns false', () => {
        let saves = 0;
        render(<WithHeld initial={true} render={open =>
            <c.Modal open={open} title="Rename" buttons={[
                { label: 'Save', primary: true, onClick: () => ++saves > 1 }, { label: 'Cancel' },
            ]}>New name?</c.Modal>}/>);
        expect(screen.getByRole('dialog', { name: 'Rename' }).textContent).toContain('New name?');
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));
        expect(screen.getByRole('dialog', { name: 'Rename' })).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));
        expect([saves, screen.queryByRole('dialog')]).toEqual([2, null]);
    });

    test('closeOnBackdropClick closes a modal on a press of its backdrop', () => {
        for (const closeOnBackdropClick of [false, true]) {
            const open = holdValue(true);
            render(<c.Modal open={open} title="Tank" closeOnBackdropClick={closeOnBackdropClick}>Hi</c.Modal>);
            fireEvent.click(screen.getByText('Hi'));
            expect(open.get()).toBe(true);
            // The backdrop's Pressable precedes the dialog
            fireEvent.click(screen.getByRole('dialog', { name: 'Tank' }).previousElementSibling!);
            expect(open.get()).toBe(!closeOnBackdropClick);
            cleanup();
        }
    });

    test('questions in a MessageBox return the answer, or undefined when dismissed', async () => {
        const show: MessageBoxRef = { current: undefined };
        render(<MessageBox show={show}/>);
        let answer: Promise<string | undefined> = Promise.resolve(undefined);
        act(() => { answer = showYesNoQuestion(show, 'Delete the tank?', 'This cannot be undone.', 'no'); });
        expect(screen.getByRole('dialog', { name: 'Delete the tank?' }).textContent)
            .toContain('This cannot be undone.');
        fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
        expect(await answer).toBe('yes');
        act(() => { answer = showOkCancelQuestion(show, 'Proceed?', ''); });
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(await answer).toBe('cancel');
        act(() => { void show.current!('Saved'); });
        expect(screen.getByText('Saved')).toBeTruthy();
        act(() => { void show.current!(); });
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    test('choosing a menu command closes the menu, then runs it; check items toggle', () => {
        const runs: string[] = [], wrap = holdValue(false);
        const items: MenuItem[] = [{ label: 'Cut', shortcut: 'Ctrl+X', run: () => runs.push('cut') }, '-',
                                   { label: 'Wrap', checked: wrap }, { label: 'Paste', disabled: true }];
        renderOpenMenu(items);
        expect(screen.getByRole('menu')).toBeTruthy();
        expect(screen.getByRole('separator')).toBeTruthy();
        expect(screen.getByText('Ctrl+X')).toBeTruthy();
        expect(screen.getByRole('menuitem', { name: 'Wrap' }).getAttribute('aria-checked')).toBe('false');
        fireEvent.click(screen.getByRole('menuitem', { name: 'Paste' }));
        expect(screen.getByRole('menu')).toBeTruthy();
        fireEvent.click(screen.getByRole('menuitem', { name: /Cut/ }));
        expect([runs, screen.queryByRole('menu')]).toEqual([['cut'], null]);
        renderOpenMenu(items);
        fireEvent.click(screen.getByRole('menuitem', { name: 'Wrap' }));
        expect([wrap.get(), screen.queryByRole('menu')]).toEqual([true, null]);
    });

    test('pressing an item opens or closes its submenu; choosing a command in it closes every menu', () => {
        const runs: string[] = [];
        renderOpenMenu([{ label: 'Open' },
                        { label: 'Recent', submenu: [{ label: 'a.txt', run: () => runs.push('a') }] }]);
        const recent = screen.getByRole('menuitem', { name: 'Recent' });
        fireEvent.click(recent);
        expect(recent.getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(recent);
        expect(screen.queryByRole('menuitem', { name: 'a.txt' })).toBeNull();
        fireEvent.click(recent);
        fireEvent.click(screen.getByRole('menuitem', { name: 'a.txt' }));
        expect([runs, screen.queryByRole('menu')]).toEqual([['a'], null]);
    });

    test('with a hardware keyboard, the menu focuses its first item and the keys move and choose', () => {
        const runs: string[] = [];
        renderOpenMenu([{ label: 'Cut', run: () => runs.push('cut') }, '-',
                        { label: 'Copy', run: () => runs.push('copy') }]);
        expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Cut' }));
        pressKey('ArrowDown');
        expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Copy' }));
        pressKey('Enter');
        expect([runs, screen.queryByRole('menu')]).toEqual([['copy'], null]);
    });

    test('MenuButton opens its menu, and says whether it is open', () => {
        const runs: string[] = [];
        render(<m.MenuButton items={[{ label: 'Delete', run: () => runs.push('delete') }]}>Actions</m.MenuButton>);
        const button = screen.getByRole('button', { name: 'Actions' });
        expect(button.getAttribute('aria-expanded')).toBe('false');
        fireEvent.click(button);
        expect(button.getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
        expect([runs, screen.queryByRole('menu')]).toEqual([['delete'], null]);
    });

    test('ContextMenu shows its menu on a context menu request unless the user\'s handler prevents it, '
        + 'while the widgets inside still get presses', () => {
        const presses: string[] = [];
        const { rerender } = render(<Menu prevent/>);
        fireEvent.click(screen.getByRole('button', { name: 'Go' }));
        expect([presses, screen.queryByRole('menu')]).toEqual([['go'], null]);
        // On the web, the browser sends the request; on devices, a long press does (events.test.tsx)
        fireEvent.contextMenu(screen.getByText('Tank 7'), { clientX: 50, clientY: 60 });
        expect([presses, screen.queryByRole('menu')]).toEqual([['go', 'context'], null]);
        rerender(<Menu prevent={false}/>);
        fireEvent.contextMenu(screen.getByText('Tank 7'), { clientX: 50, clientY: 60 });
        expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeTruthy();

        function Menu({ prevent }: { prevent: boolean }) {
            return (
                <m.ContextMenu items={[{ label: 'Rename' }]} onContextMenu={e => {
                    presses.push('context');
                    if (prevent)
                        e.preventDefault();
                }}>
                    <m.Span>Tank 7</m.Span>
                    <m.Button onClick={() => presses.push('go')}>Go</m.Button>
                </m.ContextMenu>
            );
        }
    });

    test('Tabs show the selected tab\'s panel; a press selects a tab; the close button calls onClose', () => {
        const closed: string[] = [];
        render(<WithHeld initial="a" render={selected =>
            <c.Tabs tabs={tabs} selected={selected} onClose={id => closed.push(id)}/>}/>);
        expect(screen.getByRole('tabpanel', { name: 'Alpha' }).textContent).toBe('A content');
        fireEvent.click(screen.getByRole('tab', { name: 'Beta' }));
        expect(screen.getByRole('tab', { name: 'Beta' }).getAttribute('aria-selected')).toBe('true');
        expect(screen.getByRole('tabpanel', { name: 'Beta' })).toBeTruthy();
        expect(screen.queryByRole('tabpanel', { name: 'Alpha' })).toBeNull();
        fireEvent.click(screen.getByText('×'));
        expect(closed).toEqual(['b']);
        expect(screen.getByRole('tab', { name: 'Gamma' }).getAttribute('aria-selected')).toBe('true');
        fireEvent.keyDown(screen.getByRole('tab', { name: 'Beta' }), { key: 'ArrowRight' });
        expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Gamma' }));
        expect(screen.getByRole('tabpanel', { name: 'Gamma' })).toBeTruthy();
    });

    test('atEnd gets the room beside the tabs, and the strip does not style adornments inside it', () => {
        render(<m.TabStrip tabs={tabs} selected={holdValue('a')} vertical
                           atEnd={<e.TextBox label="Find" value={holdValue('')} atStart="?"/>}/>);
        // A ScrollView would grow by default
        expect(getComputedStyle(screen.getByRole('tablist')).flexGrow).toBe('0');
        expect(getComputedStyle(screen.getByText('?').parentElement!).paddingTop).not.toBe('8px');
    });

    test('with keepMounted, unselected panels stay mounted but hidden; TabStrip and TabPanels work apart', () => {
        render(<WithHeld initial="b" render={selected => <>
            <m.TabStrip tabs={tabs} selected={selected} idPrefix="t"/>
            <m.Span>between</m.Span>
            <c.TabPanels tabs={tabs} selected={selected} idPrefix="t" keepMounted/>
        </>}/>);
        fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'kept' } });
        fireEvent.click(screen.getByRole('tab', { name: 'Alpha' }));
        expect(screen.getByRole('tabpanel', { name: 'Alpha' })).toBeTruthy();
        expect(screen.getByRole('tab', { name: 'Alpha' }).id).toBe('t-tab-0');
        const note = screen.getByLabelText<HTMLInputElement>('Note');
        expect(note.value).toBe('kept');
        expect(getComputedStyle(note.closest('[role="tabpanel"]')!).display).toBe('none');
    });
});

const tabs: TabItem[] = [
    { id: 'a', label: 'Alpha', content: 'A content' },
    { id: 'b', label: 'Beta', content: <Note/>, closable: true },
    { id: 'c', label: 'Gamma', content: 'C content' },
];

function renderOpenMenu(items: MenuItem[]) {
    cleanup();
    render(<WithHeld initial={true} render={open => <m.Menu open={open} anchor={{ x: 0, y: 0 }} items={items}/>}/>);
}

function Note() {
    return <e.TextBox label="Note" value={useHeldState('')}/>;
}

/** Presses a key on the focused element. */
function pressKey(key: string) {
    fireEvent.keyDown(document.activeElement ?? document.body, { key });
}
