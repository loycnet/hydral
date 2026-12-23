// @vitest-environment node
import { afterEach, describe, expect, test } from 'vitest';

import {
    combineDateAndTime, formatDate, formatDateTime, formatTime, getFirstDayOfWeek, getLocalDate, getTimeOfDay,
    msPerMinute, parseTypedDate, parseTypedDateTime, parseTypedTime,
} from './dates.js';

const dec21 = new Date(Date.UTC(2026, 11, 21));
const thisYear = new Date().getFullYear();
/** 2:30 PM, in milliseconds since midnight */
const half2pm = 870 * msPerMinute;

describe('T94 dates and times as text', () => {
    test.each([
        ['en-US', '12/21/2026', '2:30 PM', 0],
        ['en-GB', '21/12/2026', '14:30', 1],
        ['de-DE', '21.12.2026', '14:30', 1],
        ['ja-JP', '2026/12/21', '14:30', 0],
    ])('%s shows %s and %s, and its weeks start on day %i; both read back', (locale, date, time, firstDay) => {
        expect([formatDate(dec21, locale), normalizeSpaces(formatTime(half2pm, 'minute', locale)),
                getFirstDayOfWeek(locale)]).toEqual([date, time, firstDay]);
        expect([parseTypedDate(date, locale), parseTypedTime(time, locale)]).toEqual([dec21, half2pm]);
    });

    test.each<[string, string, Date | undefined]>([
        ['en-US', '2026-12-21', dec21],
        ['en-US', ' 12-21-26 ', dec21],
        ['en-GB', '21 12 2026', dec21],
        ['de-DE', '21.12.', new Date(Date.UTC(thisYear, 11, 21))],
        ['ja-JP', '2026年12月21日', dec21],
        ['en-US', '', undefined],
    ])('%s reads the date "%s" leniently', (locale, text, expected) => {
        expect(parseTypedDate(text, locale)).toEqual(expected);
    });

    test('a two-digit year is the one within 50 years of now; impossible dates are refused', () => {
        const century = Math.floor(thisYear / 100) * 100;
        const twoDigits = (thisYear + 10) % 100, past = (thisYear - 40) % 100;
        expect(parseTypedDate(`1/1/${twoDigits}`, 'en-US')).toEqual(new Date(Date.UTC(century + twoDigits, 0, 1)));
        expect((parseTypedDate(`1/1/${past}`, 'en-US') as Date).getUTCFullYear()).toBe(thisYear - 40);
        for (const text of ['2/30/2026', '13/1/2026', 'Dec 21, 2026', '1/2/3/4'])
            expect(parseTypedDate(text, 'en-US'), text).toBeInstanceOf(Error);
        expect(String(parseTypedDate('31.02.2026', 'de-DE')))
            .toMatch(/^Error: Please enter a date like \d\d\.\d\d\.\d{4}$/);
    });

    test.each<[string, number | undefined]>([
        ['14:30', half2pm], ['2:30pm', half2pm], ['2:30 p', half2pm], ['2:30 P.M.', half2pm], ['1430', half2pm],
        ['14.30', half2pm], ['14h30', half2pm], ['230p', half2pm], ['9', 9 * 60 * msPerMinute],
        ['12am', 0], ['12:15 a.m.', 15 * msPerMinute], ['12 pm', 720 * msPerMinute],
        ['14:30:15', half2pm + 15_000], ['', undefined],
    ])('reads the time "%s" leniently', (text, expected) => {
        expect(parseTypedTime(text, 'en-US')).toBe(expected);
    });

    test('reads the locale\'s AM and PM, and refuses impossible times', () => {
        expect([parseTypedTime('午後2:30', 'ja-JP'), parseTypedTime('오후 2:30', 'ko-KR')]).toEqual([half2pm, half2pm]);
        for (const text of ['24:00', '14:60', '13pm', '0am', '2:3', 'noon'])
            expect(parseTypedTime(text, 'en-US'), text).toBeInstanceOf(Error);
        expect(normalizeSpaces(String(parseTypedTime('x', 'en-US')))).toBe('Error: Please enter a time like 2:30 PM');
    });

    test('Regression_2026_12_4: French Canadian time literals parse back at either precision', () => {
        for (const precision of ['minute', 'second'] as const) {
            const value = half2pm + (precision === 'second' ? 15_000 : 0);
            expect(parseTypedTime(formatTime(value, precision, 'fr-CA'), 'fr-CA')).toBe(value);
        }
    });

    test.each(['bg', 'mk', 'el', 'sq'])(
        'Regression_2026_12_5: %s date suffixes and punctuated day periods parse back', locale => {
            expect(parseTypedDate(formatDate(dec21, locale), locale)).toEqual(dec21);
            for (const precision of ['minute', 'second'] as const)
                expect(parseTypedTime(formatTime(half2pm, precision, locale), locale)).toBe(half2pm);
        });

    test('formats times to the second, and dates with times in local time; reads them back', () => {
        const instant = new Date(2026, 11, 21, 14, 30, 15);
        expect(normalizeSpaces(formatTime(half2pm + 15_000, 'second', 'en-US'))).toBe('2:30:15 PM');
        expect(formatDateTime(instant, 'second', 'de-DE')).toBe('21.12.2026 14:30:15');
        for (const text of ['21.12.2026 14:30:15', '2026-12-21T14:30:15', '21.12.2026, 2:30:15 pm'])
            expect(parseTypedDateTime(text, 'de-DE'), text).toEqual(instant);
        expect(parseTypedDateTime('21.12.2026', 'de-DE')).toEqual(new Date(2026, 11, 21));
        expect(parseTypedDateTime('21.12.2026 25:00', 'de-DE')).toBeInstanceOf(Error);
    });

    test('Regression_2026_12_1: ISO dates and local field conversions preserve years below 100', () => {
        const date = new Date('0000-02-29T00:00:00Z');
        expect(parseTypedDate('0000-02-29', 'en-US')).toEqual(date);
        const instant = combineDateAndTime(date, half2pm);
        expect([instant.getFullYear(), instant.getMonth(), instant.getDate(), getTimeOfDay(instant)])
            .toEqual([0, 1, 29, half2pm]);
        expect(getLocalDate(instant)).toEqual(date);
    });
});

describe('T95 local dates and times of day across a change to daylight saving time', () => {
    const savedZone = process.env.TZ;
    afterEach(() => {
        // Assigning undefined would store the string 'undefined'
        if (savedZone === undefined)
            delete process.env.TZ;
        else
            process.env.TZ = savedZone;
    });

    test('3:00 PM on the day clocks spring forward is 15 hours on the clock, but 14 after midnight', () => {
        process.env.TZ = 'America/Chicago';
        const springForward = new Date(Date.UTC(2026, 2, 8));
        const at3pm = combineDateAndTime(springForward, 15 * 60 * msPerMinute);
        expect([at3pm.getHours(), at3pm.getMinutes()]).toEqual([15, 0]);
        expect((at3pm.getTime() - combineDateAndTime(springForward, 0).getTime()) / (60 * msPerMinute)).toBe(14);
        expect([getLocalDate(at3pm), getTimeOfDay(at3pm)]).toEqual([springForward, 15 * 60 * msPerMinute]);
    });
});

/** Replaces the narrow no-break space that ICU puts before AM and PM with a space. */
function normalizeSpaces(text: string): string {
    return text.replace(/\s/g, ' ');
}
