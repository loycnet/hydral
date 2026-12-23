import { holdValue } from '@loyc/hydral';
import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { e, initUi, dummyReactivityAdapter, installReactivityAdapter } from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { observable, runInAction } from 'mobx';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { htmlHead } from './head.js';
import { useVirtualRows } from './virtualRows.js';

describe('T48 HTML lists, searchable selects and combo boxes', () => {
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
        installReactivityAdapter(dummyReactivityAdapter);
    });

    const items = Array.from({ length: 1000 }, (_, i) => `Item ${i}`);

    test('ListBox rows have parts and states for styling, and gaps stand in for rows not rendered', () => {
        const { container } = render(<e.ListBox label="Items" value={holdValue('Item 1')} options={items}/>);
        const list = screen.getByRole('listbox');
        expect([container.firstElementChild!.className, list.className]).toEqual(['h-Field h-ListBox', 'h-list']);
        fireEvent.click(screen.getByRole('option', { name: 'Item 2' }));
        expect(screen.getByRole('option', { name: 'Item 2' }).getAttribute('data-state')).toBe('selected cursor');
        expect(list.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Item 2' }).id);
        const gap = list.lastElementChild as HTMLElement;
        expect([gap.className, parseFloat(gap.style.height) > 20000]).toEqual(['h-gap', true]);
    });

    test('Regression_2026_12_RowsScrolledAwayAreNotRendered', () => {
        // datatable-tree's virtualizer kept every row it had shown, so scrolling made lists slow
        render(<e.ListBox label="Items" value={holdValue('Item 0')} options={items}/>);
        const list = screen.getByRole('listbox');
        let scrollTop = 0;
        Object.defineProperty(list, 'scrollTop', { get: () => scrollTop, set: (y: number) => { scrollTop = y; } });
        scrollTop = 12000;
        fireEvent.scroll(list);
        expect([screen.queryByRole('option', { name: 'Item 0' }), screen.getByRole('option', { name: 'Item 500' })])
            .toEqual([null, expect.anything()]);
        scrollTop = 0;
        fireEvent.scroll(list);
        expect([screen.getByRole('option', { name: 'Item 0' }), screen.queryByRole('option', { name: 'Item 500' })])
            .toEqual([expect.anything(), null]);
    });

    test('a Select is native unless it is searchable or htmlNative is false', () => {
        const value = holdValue('a');
        const { container } = render(<>
            <e.Select value={value} options={['a', 'b']}/>
            <e.Select value={value} options={['a', 'b']} htmlNative={false}/>
            <e.Select value={value} options={items} htmlNative/>
            <e.Select value={value} options={['a', 'b']} searchable/>
        </>);
        expect([...container.querySelectorAll('.h-Select .h-input')].map(control => control.tagName))
            .toEqual(['SELECT', 'BUTTON', 'SELECT', 'BUTTON']);
    });

    test('a native Select lists the "(None)" option first and an unlisted value last', () => {
        const fluid = holdValue<string | undefined>('mud');
        render(<e.Select label="Fluid" value={fluid} options={['oil']} noneLabel="(no fluid)"/>);
        const select = screen.getByLabelText<HTMLSelectElement>('Fluid');
        expect([...select.options].map(option => [option.text, option.disabled]))
            .toEqual([['(no fluid)', false], ['oil', false], ['mud', true]]);
        expect(select.selectedOptions[0].text).toBe('mud');
        fireEvent.change(select, { target: { value: select.options[0].value } });
        expect(fluid.get()).toBeUndefined();
    });

    test('the drop-down of a Select is a Popup with the class h-DropDown, no taller than the room below', () => {
        render(<e.Select label="Item" value={holdValue('Item 5')} options={items}/>);
        fireEvent.click(screen.getByRole('combobox', { name: 'Item' }));
        const popup = screen.getByRole('listbox').closest('.h-Popup') as HTMLElement;
        expect([popup.className, popup.style.maxHeight])
            .toEqual(['h-Popup h-DropDown', `${window.innerHeight - 12}px`]);
        expect(screen.getByRole('option', { name: 'Item 5' }).getAttribute('aria-selected')).toBe('true');
    });

    test('Regression_2026_12_DropDownRemeasuresRoomAfterScrollingOrResizing', () => {
        render(<e.Select label="Item" value={holdValue('Item 5')} options={items}/>);
        const button = screen.getByRole('combobox', { name: 'Item' });
        let top = window.innerHeight - 40;
        button.closest('.h-frame')!.getBoundingClientRect = () => new DOMRect(0, top, 200, 30);
        fireEvent.click(button);
        const popup = screen.getByRole('listbox').closest<HTMLElement>('.h-Popup')!;
        expect(popup.style.maxHeight).toBe(`${top - 12}px`);
        top = 100;
        fireEvent.scroll(window);
        expect(popup.style.maxHeight).toBe(`${window.innerHeight - 142}px`);
        top = 200;
        fireEvent.resize(window);
        expect(popup.style.maxHeight).toBe(`${window.innerHeight - 242}px`);
    });

    test('typing on a closed searchable Select opens it and starts the search', () => {
        render(<e.Select label="Item" value={holdValue('Item 5')} options={items}/>);
        fireEvent.keyDown(screen.getByRole('combobox', { name: 'Item' }), { key: '7' });
        expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Search' }).value).toBe('7');
    });

    test('neither the search box nor the list is a tab stop; a focused search box moves the cursor', () => {
        const item = holdValue('Item 5');
        render(<e.Select label="Item" value={item} options={items}/>);
        fireEvent.click(screen.getByRole('combobox', { name: 'Item' }));
        const search = screen.getByRole('textbox', { name: 'Search' });
        expect([search.tabIndex, screen.getByRole('listbox').tabIndex]).toEqual([-1, -1]);
        act(() => search.focus());
        fireEvent.change(search, { target: { value: 'Item 9' } });
        expect(fireEvent.keyDown(search, { key: 'ArrowDown', ctrlKey: true })).toBe(true);
        fireEvent.keyDown(search, { key: 'ArrowDown' });
        expect([document.activeElement, screen.getByRole('option', { selected: true }).textContent])
            .toEqual([search, 'Item 90']);
        fireEvent.keyDown(search, { key: 'Enter' });
        expect(item.get()).toBe('Item 90');
    });

    test("a ComboBox's arrow button lists every option; the text box names the suggestion of the cursor", () => {
        const { container } = render(<e.ComboBox label="City" value={holdValue('Edmonton')}
                                                 options={['Calgary', 'Edmonton', 'Red Deer']}/>);
        fireEvent.click(container.querySelector('.h-ComboBox .h-arrow')!);
        const input = screen.getByRole('combobox', { name: 'City' });
        expect(screen.getAllByRole('option')).toHaveLength(3);
        expect(input.getAttribute('aria-activedescendant'))
            .toBe(screen.getByRole('option', { name: 'Edmonton' }).id);
    });

    test('Regression_2026_12_OpenSelectTracksObservableOptions', () => {
        installReactivityAdapter(mobxReactivityAdapter);
        const options = observable(['a', 'b']);
        render(<e.Select label="Letter" value={holdValue('a')} options={options} searchable/>);
        fireEvent.click(screen.getByRole('combobox', { name: 'Letter' }));
        act(() => runInAction(() => { options.push('c'); }));
        expect(screen.getAllByRole('option').map(row => row.textContent)).toEqual(['a', 'b', 'c']);
        act(() => runInAction(() => { options.push('d'); }));
        expect(screen.getAllByRole('option').map(row => row.textContent)).toEqual(['a', 'b', 'c', 'd']);
    });

    test('Regression_2026_12_ComboBoxTracksObservableSuggestions', () => {
        installReactivityAdapter(mobxReactivityAdapter);
        const options = observable(['a', 'b']);
        render(<e.ComboBox label="Letter" value={holdValue('')} options={options}/>);
        fireEvent.change(screen.getByRole('combobox', { name: 'Letter' }), { target: { value: 'a' } });
        act(() => runInAction(() => { options.push('aa'); }));
        expect(screen.getAllByRole('option').map(row => row.textContent)).toEqual(['a', 'aa']);
        act(() => runInAction(() => { options.push('ab'); }));
        expect(screen.getAllByRole('option').map(row => row.textContent)).toEqual(['a', 'aa', 'ab']);
    });

    test('Regression_2026_12_ComboBoxClampsCursorWhenOptionsShrink', () => {
        const value = holdValue('c');
        const { container, rerender } = render(<e.ComboBox label="Letter" value={value} options={['a', 'b', 'c']}/>);
        fireEvent.click(container.querySelector('.h-arrow')!);
        rerender(<e.ComboBox label="Letter" value={value} options={['a']}/>);
        const input = screen.getByRole('combobox', { name: 'Letter' });
        expect(input.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'a' }).id);
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(value.get()).toBe('a');
    });

    test('Regression_2026_12_SearchableSelectClampsCursorWhenOptionsShrink', () => {
        const value = holdValue('a');
        const { rerender } = render(<e.Select label="Letter" value={value} options={['a', 'b', 'c']} searchable/>);
        fireEvent.click(screen.getByRole('combobox', { name: 'Letter' }));
        fireEvent.keyDown(screen.getByRole('listbox'), { key: 'End' });
        rerender(<e.Select label="Letter" value={value} options={['a']} searchable/>);
        expect(screen.getByRole('option', { name: 'a' }).getAttribute('aria-selected')).toBe('true');
        fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search' }), { key: 'Enter' });
        expect(screen.queryByRole('listbox')).toBeNull();
    });

    test('Regression_2026_12_ToggleButtonsKeepATabStopWhenOptionsShrink', () => {
        const value = holdValue<string[]>([]);
        const { rerender } = render(<e.ToggleButtons label="Letters" value={value} options={['a', 'b', 'c']}/>);
        fireEvent.focus(screen.getByRole('button', { name: 'c' }));
        rerender(<e.ToggleButtons label="Letters" value={value} options={['a']}/>);
        expect(screen.getByRole('button', { name: 'a' }).tabIndex).toBe(0);
    });

    test('Regression_2026_12_VirtualRowsMeasureResizedRows', () => {
        const subscriptions = new Map<() => void, Set<Element>>();
        vi.stubGlobal('ResizeObserver', class {
            private readonly elements = new Set<Element>();
            constructor(private readonly callback: () => void) {
                subscriptions.set(callback, this.elements);
            }
            observe(element: Element) { this.elements.add(element); }
            unobserve(element: Element) { this.elements.delete(element); }
            disconnect() { subscriptions.delete(this.callback); }
        });
        const list = document.createElement('div'), row = document.createElement('div');
        let height = 20;
        Object.defineProperty(row, 'offsetHeight', { get: () => height });
        const { result } = renderHook(() => useVirtualRows({ current: list }, 1000, 20, true, []));
        act(() => result.current.measureRow(0)(row));
        act(() => {
            height = 100;
            for (const [callback, elements] of subscriptions) {
                if (elements.has(row))
                    callback();
            }
        });
        expect(result.current.getRowTop(1)).toBe(100);
    });

    test('Bug_2026_12_VirtualRowsDoNotInfiniteLoopOnOscillatingViewport', () => {
        const list = document.createElement('div');
        Object.defineProperty(list, 'clientHeight', { value: 200 });
        let calls = 0;
        // Crosses the top viewport boundary (-40 vs -80) so measureVisiblePart changes the visible
        // row range on every synchronous layout pass, which previously threw Maximum update depth.
        list.getBoundingClientRect = () => {
            calls++;
            const top = calls % 2 === 0 ? -80 : -40;
            return {
                x: 0, y: top, top, left: 0, width: 300, height: 200,
                right: 300, bottom: top + 200, toJSON: () => ({}),
            };
        };
        list.scrollTop = 500;
        expect(() => renderHook(() => useVirtualRows({ current: list }, 10000, 24, true, []))).not.toThrow();
        expect(calls).toBeGreaterThanOrEqual(2);
        expect(calls).toBeLessThan(10);
    });
});
