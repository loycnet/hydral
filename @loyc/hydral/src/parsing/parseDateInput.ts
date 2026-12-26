import {
    combineDateAndTime, formatDate, formatTime, getDateFormat, getLocalDate, MsPerMinute,
} from '../all-purpose/dates.js';
import { t } from '../language/translation.js';

// Lenient parsing of dates and times that a user typed, in a locale's numeric format or ISO. See
// all-purpose/dates.ts for how they are represented and formatted.

/** Parses a date that a user typed: ISO (2026-12-21), or numbers in the locale's order (12/21/2026
 *  in en-US, 21.12.2026 in de-DE) with any separators. Without a year, it is the current year; a
 *  two-digit year is the one within 50 years of now. Returns a `Date` at midnight UTC, undefined
 *  for blank text, or an Error. */
export function parseDateInput(text: string, locale?: string): Date | Error | undefined {
    const s = text.trim();
    if (s === '')
        return undefined;
    const numbers = (s.match(/\d+/g) ?? []).map(Number);
    const isIso = /^\d{4}-\d\d?-\d\d?$/.test(s);
    const order = isIso ? 'ymd' : getDateOrder(locale);
    const thisYear = new Date().getFullYear();
    const fields = { y: thisYear, m: 0, d: 0 };
    const keys = numbers.length === 3 ? order : order.replace('y', '');
    const hasLetters = /\p{L}/u.test(removeFormatLiterals(s, getDateFormat('date', locale).format(0))
        .replace(/[年月日]/g, ''));
    if (numbers.length === keys.length && !hasLetters) {
        for (let i = 0; i < keys.length; i++)
            fields[keys[i] as keyof typeof fields] = numbers[i];
        const y = !isIso && fields.y < 100
            ? fields.y + 100 * Math.round((thisYear - fields.y) / 100) : fields.y;
        const date = new Date(0);
        date.setUTCFullYear(y, fields.m - 1, fields.d);
        if (date.getUTCMonth() === fields.m - 1 && date.getUTCDate() === fields.d)
            return date;
    }
    const example = formatDate(getLocalDate(new Date()), locale);
    return new Error(t('Please enter a date like {example}', { example }));
}

/** Parses a time of day that a user typed, such as "14:30", "2:30pm", "2:30 p", "1430", "14.30" or
 *  "14:30:15", or with the locale's AM and PM ("午後2:30" in Japanese). Returns milliseconds since
 *  midnight, undefined for blank text, or an Error. */
export function parseTimeInput(text: string, locale?: string): number | Error | undefined {
    let s = text.trim().toLowerCase();
    if (s === '')
        return undefined;
    let period: number | undefined;
    const english = /\s*([ap])\.?\s?(m\.?)?$/.exec(s);
    if (english) {
        period = english[1] === 'p' ? 12 : 0;
        s = s.slice(0, english.index);
    } else {
        getDayPeriods(locale).forEach((marker, i) => {
            if (marker && (s.startsWith(marker) || s.endsWith(marker))) {
                period = i * 12;
                s = s.replace(marker, '').trim();
            }
        });
    }
    s = removeFormatLiterals(s, getDateFormat('second', locale).format(0).toLowerCase())
        .trim().replace(/\s+/g, ':');
    const match = /^(\d{1,2})(?:[:.h]?(\d\d)(?:[:.]?(\d\d))?)?$/.exec(s);
    if (match) {
        const [h, m, sec] = match.slice(1).map(n => Number(n ?? 0));
        const hour = period === undefined ? h : h >= 1 && h <= 12 ? h % 12 + period : 24;
        if (hour < 24 && m < 60 && sec < 60)
            return ((hour * 60 + m) * 60 + sec) * 1000;
    }
    const example = formatTime(870 * MsPerMinute, 'minute', locale);
    return new Error(t('Please enter a time like {example}', { example }));
}

/** Parses a date and time that a user typed: a date (see `parseDateInput`), optionally followed by
 *  a time of day (see `parseTimeInput`) after a space, a comma or a "T". Returns the instant in
 *  local time (midnight if there is no time), undefined for blank text, or an Error. */
export function parseDateTimeInput(text: string, locale?: string): Date | Error | undefined {
    const s = text.trim();
    const whole = parseDateInput(s, locale);
    if (!(whole instanceof Error))
        return whole && combineDateAndTime(whole, 0);
    for (const separator of s.matchAll(/[\s,T]+/gi)) {
        const date = parseDateInput(s.slice(0, separator.index), locale);
        const time = parseTimeInput(s.slice(separator.index! + separator[0].length), locale);
        if (date instanceof Date && typeof time === 'number')
            return combineDateAndTime(date, time);
    }
    return whole;
}

/** Gets the order of the year, month and day in the locale's numeric dates, such as 'mdy'. */
function getDateOrder(locale: string | undefined): string {
    const sample = formatDate(new Date(Date.UTC(2033, 10, 22)), locale);
    return ['y2033', 'm11', 'd22'].sort((a, b) => sample.indexOf(a.slice(1)) - sample.indexOf(b.slice(1)))
        .map(field => field[0]).join('');
}

/** Gets the locale's words for AM and PM, in lowercase. */
function getDayPeriods(locale: string | undefined): string[] {
    return [1, 13].map(hour => getDateFormat('period', locale).format(hour * 3_600_000)
        .replace(/\d[\d\s:.h]*/g, '').trim().toLowerCase());
}

/** Removes the text between numeric fields of a locale's formatted date or time. */
function removeFormatLiterals(text: string, format: string): string {
    for (const literal of format.split(/\d+/).sort((a, b) => b.length - a.length)) {
        if (literal.trim())
            text = text.split(literal.trim()).join(' ');
    }
    return text;
}
