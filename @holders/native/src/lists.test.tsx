/// <reference lib="dom" />
import { holdValue } from '@holders/core';
import { e, initUi } from '@holders/core/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { nativeHead } from './head.js';

// These tests run the React Native head with react-native-web in jsdom (see head.test.tsx).

describe('T49 React Native lists, selects and combo boxes', () => {
    beforeAll(() => initUi({ heads: nativeHead }));
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    const items = Array.from({ length: 1000 }, (_, i) => `Item ${i}`);
    const getOptionTexts = () => screen.getAllByRole('option').map(option => option.textContent);

    test('pressing a row of a ListBox chooses it, and the chosen row has the state `selected`', () => {
        const fluid = holdValue('oil');
        render(<e.ListBox label="Fluid" value={fluid} options={['oil', 'water', 'brine']}/>);
        expect(screen.getByRole('list', { name: 'Fluid' })).toBeTruthy();
        fireEvent.click(screen.getByRole('option', { name: 'water' }));
        expect(fluid.get()).toBe('water');
        const water = screen.getByRole('option', { name: 'water' });
        expect([water.getAttribute('aria-selected'), getComputedStyle(water).backgroundColor])
            .toEqual(['true', 'rgb(11, 99, 197)']);
    });

    test('pressing a row of a multiple-choice ListBox toggles it, and a long press extends the choice', () => {
        vi.useFakeTimers();
        const chosen = holdValue<readonly string[]>([]);
        render(<e.ListBox label="Fluids" multiple value={chosen} options={['oil', 'water', 'brine', 'mud']}/>);
        fireEvent.click(screen.getByRole('option', { name: 'water' }));
        fireEvent.click(screen.getByRole('option', { name: 'oil' }));
        expect(chosen.get()).toEqual(['oil', 'water']);
        fireEvent.click(screen.getByRole('option', { name: 'water' }));
        expect(chosen.get()).toEqual(['oil']);
        // Water was pressed last
        longPress(screen.getByRole('option', { name: 'mud' }));
        expect(chosen.get()).toEqual(['water', 'brine', 'mud']);
    });

    test('a long ListBox renders only the rows near its visible part, with gaps for the others', () => {
        render(<e.ListBox label="Items" value={holdValue('Item 0')} options={items}/>);
        expect(getOptionTexts().length).toBeLessThan(50);
        const list = screen.getByRole('list', { name: 'Items' });
        let scrollTop = 0;
        Object.defineProperty(list, 'scrollTop', { get: () => scrollTop, set: (y: number) => { scrollTop = y; } });
        scrollTop = 20000;
        fireEvent.scroll(list);
        expect([screen.queryByRole('option', { name: 'Item 0' }), screen.getByRole('option', { name: 'Item 460' })])
            .toEqual([null, expect.anything()]);
    });

    test('a ListBox shows its placeholder when it has no options', () => {
        render(<e.ListBox label="Empty" value={holdValue('')} options={[]} placeholder="Nothing here"/>);
        expect(screen.getByText('Nothing here')).toBeTruthy();
    });

    test('Regression_2026_12_D: a ListBox forwards the app ref to its ScrollView', () => {
        const ref = createRef<ScrollViewInstance>();
        render(<e.ListBox label="Fluid" value={holdValue('oil')} options={['oil']} nativeScrollView={{ ref }}/>);
        expect(ref.current).toBe(screen.getByRole('list', { name: 'Fluid' }));
    });

    test('a long Select lists its options in a virtualized ListBox, and Enter chooses the first match', () => {
        const item = holdValue('Item 5');
        render(<e.Select label="Item" value={item} options={items}/>);
        fireEvent.click(screen.getByRole('combobox', { name: 'Item' }));
        expect(getOptionTexts().length).toBeLessThan(50);
        expect(screen.getByRole('option', { name: 'Item 5' }).getAttribute('aria-selected')).toBe('true');
        const search = screen.getByLabelText('Search');
        fireEvent.change(search, { target: { value: 'Item 99' } });
        expect(getOptionTexts().slice(0, 2)).toEqual(['Item 99', 'Item 990']);
        fireEvent.keyDown(search, { key: 'Enter' });
        expect(item.get()).toBe('Item 99');
        expect(screen.queryByRole('option')).toBeNull();
    });

    test('a Select lists its "(None)" row first and stores its value when it is pressed', () => {
        const fluid = holdValue<string | undefined>('oil');
        render(<e.Select label="Fluid" value={fluid} options={['oil', 'water']} noneLabel="(no fluid)"/>);
        fireEvent.click(screen.getByRole('combobox', { name: 'Fluid' }));
        expect(getOptionTexts()).toEqual(['(no fluid)', 'oil', 'water']);
        fireEvent.click(screen.getByRole('option', { name: '(no fluid)' }));
        expect(fluid.get()).toBeUndefined();
    });

    test('a ComboBox lists the options matching the text typed, and stores the one pressed', () => {
        const city = holdValue('');
        render(<e.ComboBox label="City" value={city} options={['Calgary', 'Edmonton', 'Red Deer']}/>);
        const input = screen.getByRole('combobox', { name: 'City' });
        fireEvent.change(input, { target: { value: 'ed' } });
        expect(city.get()).toBe('ed');
        expect(getOptionTexts()).toEqual(['Edmonton', 'Red Deer']);
        fireEvent.click(screen.getByRole('option', { name: 'Red Deer' }));
        expect([city.get(), (input as HTMLInputElement).value]).toEqual(['Red Deer', 'Red Deer']);
        expect(screen.queryByRole('option')).toBeNull();
    });

    test("a ComboBox's arrow button lists every option, with the value highlighted", () => {
        render(<e.ComboBox label="City" value={holdValue('Edmonton')} options={['Calgary', 'Edmonton', 'Red Deer']}/>);
        fireEvent.click(screen.getByRole('button', { name: 'Show suggestions' }));
        expect(getOptionTexts()).toEqual(['Calgary', 'Edmonton', 'Red Deer']);
        expect(screen.getByRole('option', { name: 'Edmonton' }).getAttribute('aria-selected')).toBe('true');
        fireEvent.click(screen.getByRole('button', { name: 'Show suggestions' }));
        expect(screen.queryByRole('option')).toBeNull();
    });

    /** Presses an element for longer than a Pressable's `delayLongPress`. */
    function longPress(element: HTMLElement) {
        fireEvent.mouseDown(element, { button: 0, buttons: 1 });
        act(() => { vi.advanceTimersByTime(1000); });
        fireEvent.mouseUp(element, { button: 0 });
    }
});
