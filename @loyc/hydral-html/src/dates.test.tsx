import '@loyc/hydral/react/dateTimeBox';

import { getLanguage, holdValue, MsPerMinute, setLanguage } from '@loyc/hydral';
import type { Codec } from '@loyc/hydral';
import { e, initUi } from '@loyc/hydral/react';
import CalendarToday from '@loyc/hydral-icons/CalendarToday';
import Schedule from '@loyc/hydral-icons/Schedule';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { htmlHead } from './head.js';

// The plain date and time boxes (imported above, as an app would) in the HTML head

const defaultLanguage = getLanguage();
const day = (date: number) => new Date(Date.UTC(2026, 11, date));
const hours = (h: number) => h * 60 * MsPerMinute;

describe('T97 HTML head: plain date and time boxes', () => {
    beforeAll(() => initUi({ heads: htmlHead, language: 'en-US' }));
    afterEach(cleanup);
    afterAll(() => setLanguage(defaultLanguage));

    test('Regression_2026_12_DateDraft: a fresh Date for the same instant keeps the preview', () => {
        let stored = day(21);
        const value = { get: () => new Date(stored), set: (next: Date) => { stored = next; } };
        render(<e.DateBox label="Date" value={value} preview={() => {}}/>);
        type('Date', '2026-12-25');
        expect(stored).toEqual(day(25));
    });

    test('Regression_2026_12_CodecDraft: a fresh object that a codec reads as the same date keeps the preview', () => {
        let iso = '2026-12-21';
        const value = { get: () => ({ iso }), set(next: { iso: string }) { iso = next.iso; } };
        const codec: Codec<{ iso: string }, Date> = {
            decode: held => new Date(held.iso),
            encode: date => ({ iso: date.toISOString().slice(0, 10) }),
        };
        render(<e.DateBox label="Date" value={value} codec={codec} preview={() => {}}/>);
        type('Date', '2026-12-25');
        expect(iso).toBe('2026-12-25');
    });

    test('a DateBox shows a Date or a "YYYY-MM-DD" string, and stores typed dates as the type it read', () => {
        const date = holdValue(day(21)), text = holdValue('2026-12-21');
        const optional = holdValue<Date | undefined>(undefined);
        render(<>
            <e.DateBox label="Date" value={date}/>
            <e.DateBox label="Text" value={text}/>
            <e.DateBox label="Optional" value={optional} blank={undefined}/>
        </>);
        expect(['Date', 'Text', 'Optional'].map(getText)).toEqual(['12/21/2026', '12/21/2026', '']);
        type('Date', '2026-12-25');
        type('Text', '12/25/26');
        type('Optional', '12-25-2026');
        expect([date.get(), text.get(), optional.get()]).toEqual([day(25), '2026-12-25', day(25)]);
        type('Optional', '');
        fireEvent.change(screen.getByLabelText('Date'), { target: { value: '' } });
        expect([optional.get(), date.get(), screen.queryByText(/^Please enter a date like \d/)])
            .toEqual([undefined, day(25), expect.anything()]);
    });

    test('the calendar previews the day that the keyboard moves to; Escape previews the stored day', () => {
        const date = holdValue(day(21)), preview = vi.fn();
        render(<e.DateBox label="Date" value={date} preview={preview}/>);
        const input = screen.getByLabelText('Date');
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(screen.getByText('December 2026')).toBeTruthy();
        const getCursor = () => document.getElementById(input.getAttribute('aria-activedescendant') ?? '');
        expect(getCursor()?.getAttribute('aria-label')).toBe('Monday, December 21, 2026');
        expect(getCursor()?.getAttribute('data-state')).toContain('primary');
        for (const [key, expected] of [['ArrowRight', 22], ['ArrowDown', 29], ['ArrowUp', 22], ['ArrowLeft', 21]] as const) {
            fireEvent.keyDown(input, { key });
            expect([preview.mock.lastCall, getCursor()?.textContent]).toEqual([
                [day(expected), false, expect.anything()], String(expected)]);
        }
        fireEvent.keyDown(input, { key: 'PageDown' });
        expect([screen.getByText('January 2027'), preview.mock.lastCall?.[0]]).toEqual([
            expect.anything(), new Date(Date.UTC(2027, 0, 21))]);
        fireEvent.keyDown(input, { key: 'Escape' });
        expect([screen.queryByText('January 2027'), preview.mock.lastCall, date.get()])
            .toEqual([null, [day(21), false, expect.anything()], day(21)]);
    });

    test('a click on a day stores it, after previewing it as being set, and closes the calendar', () => {
        const date = holdValue(day(21)), preview = vi.fn();
        render(<e.DateBox label="Date" value={date} preview={preview}/>);
        fireEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
        fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
        expect(screen.getByText('January 2027')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Friday, January 1, 2027' }));
        const newYear = new Date(Date.UTC(2027, 0, 1));
        expect([preview.mock.lastCall, date.get(), screen.queryByText('January 2027')])
            .toEqual([[newYear, true, expect.anything()], newYear, null]);
    });

    test('a TimeBox reads times leniently, and its list of times stores the time chosen', () => {
        const time = holdValue(hours(14.5));
        render(<e.TimeBox label="Time" value={time} step={15}/>);
        expect(getText('Time')).toBe('2:30 PM');
        type('Time', '9am');
        expect(time.get()).toBe(hours(9));
        fireEvent.click(screen.getByRole('button', { name: 'Choose a time' }));
        expect(screen.getAllByRole('option')).toHaveLength(96);
        expect(screen.getByRole('option', { selected: true }).textContent).toBe('9:00 AM');
        fireEvent.click(screen.getByRole('option', { name: /^10:15\sAM$/ }));
        expect([time.get(), screen.queryByRole('listbox')]).toEqual([hours(10.25), null]);
    });

    test('a DateTimeBox shows a local date and time; its calendar keeps the time, and its list the date', () => {
        const when = holdValue(new Date(2026, 11, 21, 14, 30));
        render(<e.DateTimeBox label="When" value={when}/>);
        expect(getText('When')).toBe('12/21/2026 2:30 PM');
        type('When', '12/25/2026 9:15');
        expect(when.get()).toEqual(new Date(2026, 11, 25, 9, 15));
        fireEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tuesday, December 22, 2026' }));
        expect(when.get()).toEqual(new Date(2026, 11, 22, 9, 15));
        fireEvent.click(screen.getByRole('button', { name: 'Choose a time' }));
        fireEvent.click(screen.getByRole('option', { name: /^6:00\sPM$/ }));
        expect(when.get()).toEqual(new Date(2026, 11, 22, 18));
    });

    test('the picker buttons draw the Material icons calendar_today and schedule', () => {
        render(<e.DateTimeBox label="When" value={holdValue(new Date(2026, 11, 21, 14, 30))}/>);
        const getPaths = (name: string) => [...screen.getByRole('button', { name }).querySelectorAll('path')]
            .map(path => path.getAttribute('d'));
        expect([getPaths('Choose a date'), getPaths('Choose a time')])
            .toEqual([CalendarToday, Schedule].map(icon => icon.layers.map(layer => layer.d)));
    });
});

/** Gets the text in the box labeled `label`, with ordinary spaces. */
function getText(label: string): string {
    return screen.getByLabelText<HTMLInputElement>(label).value.replace(/\s/g, ' ');
}

/** Types `text` in the box labeled `label`, and leaves the box. */
function type(label: string, text: string): void {
    const input = screen.getByLabelText(label);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);
}
