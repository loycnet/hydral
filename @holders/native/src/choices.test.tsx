/// <reference lib="dom" />
import { holdValue } from '@holders/core';
import type { StyleSheet } from '@holders/core/css';
import { c, e, initUi, m } from '@holders/core/react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { nativeHead } from './head.js';
import { installTheme } from './styling.js';

// Tests of the React Native head's choice editors and containers, which run with react-native-web
// in jsdom, as head.test.tsx does.

describe('T52 the React Native head\'s choices and containers', () => {
    beforeAll(() => initUi({ heads: nativeHead }));
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    test('RadioGroup and SegmentedControl store the pressed option and mark it checked', () => {
        const shape = holdValue('box'), size = holdValue('S');
        render(<>
            <e.RadioGroup label="Shape" value={shape} options={['box', 'sphere']}/>
            <e.SegmentedControl label="Size" value={size} options={['S', 'M', 'L']}/>
        </>);
        fireEvent.click(screen.getByRole('radio', { name: 'sphere' }));
        fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole('radio', { name: 'L' }));
        expect([shape.get(), size.get()]).toEqual(['sphere', 'L']);
        expect(screen.getAllByRole('radio', { checked: true }).map(radio => radio.textContent))
            .toEqual(['sphere', 'L']);
    });

    test('ToggleButtons and CheckBoxGroup toggle options, keeping unlisted values', () => {
        const days = holdValue(['Fri', 'Sun']), alarms = holdValue<string[]>([]);
        render(<>
            <e.ToggleButtons label="Days" value={days} options={['Mon', 'Tue', 'Fri']}/>
            <e.CheckBoxGroup label="Alarms" value={alarms} options={['High', 'Low']}/>
        </>);
        fireEvent.click(screen.getByRole('button', { name: 'Mon' }));
        fireEvent.click(screen.getByRole('button', { name: 'Fri' }));
        fireEvent.click(screen.getByRole('checkbox', { name: 'Low' }));
        fireEvent.click(screen.getByRole('checkbox', { name: 'High' }));
        expect([days.get(), alarms.get()]).toEqual([['Mon', 'Sun'], ['High', 'Low']]);
        const dayButtons = within(screen.getByRole('group', { name: 'Days' })).getAllByRole('button');
        expect(dayButtons.map(day => day.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
        // The check mark is hidden from screen readers
        expect(screen.getAllByRole('checkbox', { name: /^(High|Low)$/, checked: true })).toHaveLength(2);
    });

    test('Read-only choice editors ignore presses', () => {
        const size = holdValue('S'), days = holdValue<string[]>([]);
        render(<>
            <e.SegmentedControl label="Size" value={size} options={['S', 'L']} readOnly/>
            <e.ToggleButtons label="Days" value={days} options={['Mon']} disabled/>
        </>);
        fireEvent.click(screen.getByRole('radio', { name: 'L' }));
        fireEvent.click(screen.getByRole('button', { name: 'Mon' }));
        expect([size.get(), days.get()]).toEqual(['S', []]);
    });

    test('Options have the states checked, first-child and last-child', () => {
        withTheme({
            SegmentedControl: {
                '& option:checked': { paddingTop: 3 },
                '& option:first-child': { paddingLeft: 5 },
                '& option:last-child': { paddingRight: 7 },
            },
        }, () => {
            render(<e.SegmentedControl label="Size" value={holdValue('M')} options={['S', 'M', 'L']}/>);
            const styles = screen.getAllByRole('radio').map(option => getComputedStyle(option));
            expect(styles.map(style => [style.paddingTop, style.paddingLeft, style.paddingRight])).toEqual([
                ['0px', '5px', '8px'], ['3px', '8px', '8px'], ['0px', '8px', '7px'],
            ]);
        });
    });

    test('ButtonBar rounds the outer corners of its buttons, also in fragments, but not of widgets in them', () => {
        withTheme({ 'Span:first-child': { color: 'rgb(255, 0, 0)' } }, () => {
            render(<c.ButtonBar>
                <m.Button>Cut</m.Button>
                <><m.Button>Copy</m.Button>{'text'}<m.Button><m.Span>Paste</m.Span></m.Button></>
            </c.ButtonBar>);
            const buttons = within(screen.getByRole('group')).getAllByRole('button').map(b => getComputedStyle(b));
            expect(buttons.map(b => [b.borderTopLeftRadius, b.borderTopRightRadius, b.marginLeft])).toEqual([
                ['6px', '0px', '0px'], ['0px', '0px', '-1px'], ['0px', '6px', '-1px'],
            ]);
            expect(getComputedStyle(screen.getByText('Paste')).color).not.toBe('rgb(255, 0, 0)');
            expect(screen.getByText('text')).toBeTruthy();
        });
    });

    test('A lone button in a ButtonBar has all its corners rounded', () => {
        render(<c.ButtonBar vertical><m.Button>Undo</m.Button></c.ButtonBar>);
        const style = getComputedStyle(screen.getByRole('button'));
        expect([style.borderTopLeftRadius, style.borderBottomRightRadius]).toEqual(['6px', '6px']);
    });

    test('GroupBox is a group named by its title', () => {
        render(<c.GroupBox title="Pump"><e.TextBox label="Model" value={holdValue('X')}/></c.GroupBox>);
        expect(within(screen.getByRole('group', { name: 'Pump' })).getByLabelText('Model')).toBeTruthy();
        expect(getComputedStyle(screen.getByText('Pump')).position).toBe('absolute');
    });

    test('Expander shows its children while open, and its gap separates them', () => {
        render(<c.Expander title="Advanced" gap={13}><m.Span>A</m.Span><m.Span>B</m.Span></c.Expander>);
        const header = screen.getByRole('button', { name: 'Advanced' });
        expect([header.getAttribute('aria-expanded'), screen.queryByText('A')]).toEqual(['false', null]);
        fireEvent.click(header);
        expect(header.getAttribute('aria-expanded')).toBe('true');
        expect(getComputedStyle(screen.getByText('A').parentElement!).rowGap).toBe('13px');
    });

    test('Expander stores whether it is open in its holder, and Separator is a separator', () => {
        const open = holdValue(true);
        render(<c.FlexCol><c.Expander title="More" open={open}>Shown</c.Expander><m.Separator/></c.FlexCol>);
        expect(screen.getByText('Shown')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'More' }));
        expect(open.get()).toBe(false);
        expect(screen.getByRole('separator')).toBeTruthy();
    });
});

function withTheme(sheet: StyleSheet, run: () => void) {
    const remove = installTheme(sheet);
    try {
        run();
    } finally {
        act(remove);
    }
}
