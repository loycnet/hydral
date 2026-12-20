import { holdValue, type Holder } from '@holders/core';
import {
    c, getReactivityAdapter, initUi, m, installReactivityAdapter, type PopupAnchor,
} from '@holders/core/react';
import { mobxReactivityAdapter } from '@holders/core/mobx';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { observable, runInAction } from 'mobx';
import { createRef, type ReactNode, type SyntheticEvent } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { WithHeld } from '../../../test-kit/headConformance.js';
import { htmlHead } from './head.js';

describe('T34 HTML popups, menus and modals', () => {
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    test('Popup is placed under its anchor: a point, or an element that it measures', () => {
        const element = document.createElement('span');
        vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 40, 50, 20));
        render(<><PopupAt anchor={{ x: 10, y: 20 }}>A</PopupAt><PopupAt anchor={{ current: element }}>B</PopupAt></>);
        const [a, b] = [screen.getByText('A'), screen.getByText('B')];
        expect([a.style.left, a.style.top, b.style.left, b.style.top]).toEqual(['10px', '24px', '30px', '64px']);
    });

    test('Popup uses the Popover API where the browser has it', () => {
        const prototype = HTMLElement.prototype as Partial<HTMLElement>;
        const show = vi.fn(), hide = vi.fn();
        Object.assign(prototype, { showPopover: show, hidePopover: hide });
        try {
            let open!: Holder<boolean>;
            render(<WithHeld initial={true} render={held => {
                open = held;
                return <c.Popup open={held}>Hi</c.Popup>;
            }}/>);
            expect([screen.getByText('Hi').getAttribute('popover'), show.mock.calls.length]).toEqual(['manual', 1]);
            act(() => open.set(false));
            expect(hide).toHaveBeenCalledTimes(1);
        } finally {
            delete prototype.showPopover;
            delete prototype.hidePopover;
        }
    });

    test('Modal uses showModal and close where the browser has them', () => {
        const prototype = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
        const showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
        const close = vi.fn();
        Object.assign(prototype, { showModal, close });
        try {
            render(<WithHeld initial={true} render={open => <c.Modal open={open} buttons={[{ label: 'OK' }]}/>}/>);
            expect(showModal).toHaveBeenCalledTimes(1);
            fireEvent.click(screen.getByText('OK'));
            expect(close).toHaveBeenCalledTimes(1);
        } finally {
            delete prototype.showModal;
            delete prototype.close;
        }
    });

    test('closeOnBackdropClick closes a modal on a click on its backdrop, but not one that began inside', () => {
        render(<WithHeld initial={true} render={open =>
            <c.Modal open={open} closeOnBackdropClick>Text to select</c.Modal>}/>);
        const dialog = screen.getByRole('dialog');
        fireEvent.mouseDown(screen.getByText('Text to select'));
        fireEvent.click(dialog);
        fireEvent.mouseDown(dialog);
        fireEvent.click(screen.getByText('Text to select'));
        expect(screen.getByRole('dialog')).toBe(dialog);
        fireEvent.mouseDown(dialog);
        fireEvent.click(dialog);
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    test('Regression_2026_12_1: a prevented interior press resets an earlier backdrop press', () => {
        render(<WithHeld initial={true} render={open =>
            <c.Modal open={open} closeOnBackdropClick htmlDialog={{
                onMouseDownCapture: event => {
                    if (event.target !== event.currentTarget)
                        event.preventDefault();
                },
            }}>Text to select</c.Modal>}/>);
        const dialog = screen.getByRole('dialog');
        fireEvent.mouseDown(dialog);
        fireEvent.mouseDown(screen.getByText('Text to select'));
        fireEvent.click(dialog);
        expect(screen.getByRole('dialog')).toBe(dialog);
    });

    test('menu items have parts and states for styling; the check column appears only with check items', () => {
        render(<WithHeld initial={true} render={open =>
            <m.Menu open={open} className="tools" items={[
                { label: 'Wrap', checked: holdValue(true), shortcut: 'Alt+Z' }, '-',
                { label: 'Paste', disabled: true }, { label: 'Recent', submenu: [{ label: 'a.txt' }] },
            ]}/>}/>);
        const menu = screen.getByRole('menu');
        expect(menu.className).toBe('h-Menu tools');
        expect(menu.parentElement!.className).toBe('h-Popup');
        const items = [...menu.querySelectorAll('.h-item')];
        expect(items.map(item => item.getAttribute('data-state'))).toEqual(['checked', 'disabled', null]);
        expect(items[0].textContent).toBe('✓WrapAlt+Z');
        expect(menu.querySelectorAll('.h-separator, .h-check')).toHaveLength(4);
        fireEvent.mouseEnter(items[2]);
        expect(items[2].getAttribute('data-state')).toBe('expanded');
        expect(screen.getAllByRole('menu')).toHaveLength(2);
    });

    test('Regression_2026_12_MenuEscapeClosesHoveredSubmenuOnly', () => {
        render(<WithHeld initial={true} render={open =>
            <m.Menu open={open} items={[{ label: 'Recent', submenu: [{ label: 'a.txt' }] }]}/>}/>);
        const parent = screen.getByRole('menuitem', { name: 'Recent' });
        fireEvent.mouseEnter(parent);
        expect(document.activeElement).toBe(parent);
        fireEvent.keyDown(parent, { key: 'Escape' });
        expect(screen.queryByRole('menuitem', { name: 'a.txt' })).toBeNull();
        expect(screen.getByRole('menuitem', { name: 'Recent' })).toBe(parent);
        fireEvent.keyDown(parent, { key: 'Escape' });
        expect(screen.queryByRole('menu')).toBeNull();
    });

    test('Regression_2026_12_MenuChecksObserveHolderChanges', () => {
        const previousAdapter = getReactivityAdapter();
        installReactivityAdapter(mobxReactivityAdapter);
        try {
            const checked = observable.box(false);
            render(<m.Menu open={holdValue(true)} items={[{ label: 'Wrap', checked }]}/>);
            act(() => runInAction(() => checked.set(true)));
            expect(screen.getByRole('menuitemcheckbox').getAttribute('aria-checked')).toBe('true');
        } finally {
            cleanup();
            installReactivityAdapter(previousAdapter);
        }
    });

    test('Regression_2026_12_OverlayWidgetsPreserveAppRefs', () => {
        const button = createRef<HTMLButtonElement>();
        const popup = createRef<HTMLDivElement>();
        const dialog = createRef<HTMLDialogElement>();
        const { unmount } = render(<>
            <m.MenuButton items={[]} htmlButton={{ ref: button }}>Actions</m.MenuButton>
            <c.Popup open={holdValue(true)} htmlDiv={{ ref: popup }}>Popup</c.Popup>
            <c.Modal open={holdValue(true)} htmlDialog={{ ref: dialog }}>Dialog</c.Modal>
        </>);
        expect([button.current, popup.current, dialog.current]).toEqual([
            screen.getByRole('button', { name: 'Actions' }), screen.getByText('Popup'), screen.getByRole('dialog'),
        ]);
        unmount();
        expect([button.current, popup.current, dialog.current]).toEqual([null, null, null]);
    });

    test('Regression_2026_12_ModalCallsAppEventsAndHonorsPreventDefault', () => {
        const onCancel = vi.fn((e: SyntheticEvent<HTMLDialogElement>) => e.preventDefault());
        const onClick = vi.fn((e: SyntheticEvent<HTMLDialogElement>) => e.preventDefault());
        const onMouseDown = vi.fn();
        render(<WithHeld initial={true} render={open =>
            <c.Modal open={open} closeOnBackdropClick htmlDialog={{ onCancel, onClick, onMouseDown }}/>
        }/>);
        const dialog = screen.getByRole('dialog');
        fireEvent(dialog, new Event('cancel', { cancelable: true }));
        fireEvent.mouseDown(dialog);
        fireEvent.click(dialog);
        expect([onCancel.mock.calls.length, onMouseDown.mock.calls.length, onClick.mock.calls.length])
            .toEqual([1, 1, 1]);
        expect(screen.getByRole('dialog')).toBe(dialog);
    });

    test('InfoTip uses the Popover API when available and repositions on ancestor scroll', () => {
        const prototype = HTMLElement.prototype as Partial<HTMLElement>;
        const show = vi.fn(), hide = vi.fn();
        Object.assign(prototype, { showPopover: show, hidePopover: hide });
        try {
            let iconTop = 120;
            render(<div data-testid="scroller"><m.InfoTip>Helpful note</m.InfoTip></div>);
            const icon = screen.getByRole('img', { name: 'More information' });
            vi.spyOn(icon, 'getBoundingClientRect').mockImplementation(() => new DOMRect(40, iconTop, 16, 16));

            fireEvent.focus(icon);
            // jsdom lacks the Popover API's :popover-open pseudo-class, so query by text
            // (matching the Popup Popover API test above) and verify its tooltip role & placement.
            const bubble = screen.getByText('Helpful note');
            expect([bubble.getAttribute('role'), bubble.getAttribute('popover'), show.mock.calls.length])
                .toEqual(['tooltip', 'manual', 1]);
            expect([bubble.style.left, bubble.style.top]).toEqual(['40px', '140px']);

            // Scrolling an ancestor or resizing the window updates the bubble's viewport position
            iconTop = 65;
            fireEvent.scroll(screen.getByTestId('scroller'));
            expect(bubble.style.top).toBe('85px');

            iconTop = 90;
            fireEvent(window, new Event('resize'));
            expect(bubble.style.top).toBe('110px');

            fireEvent.blur(icon);
            expect(screen.queryByText('Helpful note')).toBeNull();
            expect(hide).toHaveBeenCalledTimes(1);

            // Escape inside a Popover-enabled Popup closes only the InfoTip, and unmount hides it
            cleanup();
            const popupOpen = holdValue(true);
            const { unmount } = render(
                <c.Popup open={popupOpen}><m.InfoTip>Inner note</m.InfoTip></c.Popup>,
            );
            const innerIcon = screen.getByRole('img', { name: 'More information', hidden: true });
            fireEvent.focus(innerIcon);
            expect(screen.getByText('Inner note')).toBeTruthy();
            fireEvent.keyDown(innerIcon, { key: 'Escape' });
            expect(screen.queryByText('Inner note')).toBeNull();
            expect(popupOpen.get()).toBe(true);

            fireEvent.mouseEnter(innerIcon);
            expect(screen.getByText('Inner note')).toBeTruthy();
            const hidesBeforeUnmount = hide.mock.calls.length;
            unmount();
            expect(hide.mock.calls.length).toBeGreaterThan(hidesBeforeUnmount);
        } finally {
            delete prototype.showPopover;
            delete prototype.hidePopover;
        }
    });

    test('InfoTip portals its bubble to document.body when the Popover API is absent', () => {
        render(
            <div data-testid="transformed"
                 style={{ transform: 'translate3d(4px, 4px, 0)', overflow: 'hidden', fontFamily: 'monospace' }}>
                <m.InfoTip>Fallback note</m.InfoTip>
            </div>,
        );
        const icon = screen.getByRole('img', { name: 'More information' });
        fireEvent.focus(icon);
        const bubble = screen.getByRole('tooltip');
        const wrapper = bubble.closest('.h-InfoTip') as HTMLElement;
        expect(wrapper.parentElement).toBe(document.body);
        expect(wrapper.style.fontFamily).toBe('monospace');
        expect(screen.getByTestId('transformed').contains(bubble)).toBe(false);
        fireEvent.keyDown(icon, { key: 'Escape' });
        expect(screen.queryByRole('tooltip')).toBeNull();
    });

    test('InfoTip keeps its bubble while the pointer moves into it, and while the focus is in it', () => {
        vi.useFakeTimers();
        try {
            const { container } = render(<m.InfoTip><button type="button">Retry</button></m.InfoTip>);
            const tip = container.querySelector('.h-InfoTip')!;
            fireEvent.mouseEnter(tip);
            fireEvent.mouseLeave(tip);
            act(() => vi.advanceTimersByTime(100));
            fireEvent.mouseEnter(screen.getByRole('button', { name: 'Retry' }));
            act(() => vi.advanceTimersByTime(200));
            const retry = screen.getByRole('button', { name: 'Retry' });
            act(() => retry.focus());
            fireEvent.mouseLeave(tip);
            act(() => vi.advanceTimersByTime(200));
            expect(screen.getByRole('tooltip')).toBeTruthy();
            act(() => retry.blur());
            expect(screen.queryByRole('tooltip')).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });
});

function PopupAt(p: { anchor: PopupAnchor; children: ReactNode }) {
    return <c.Popup open={holdValue(true)} anchor={p.anchor}>{p.children}</c.Popup>;
}
