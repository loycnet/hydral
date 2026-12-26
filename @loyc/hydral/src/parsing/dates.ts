import { t } from '../language/translation.js';

// Dates and times as the date and time editors hold them: a date is a `Date` at midnight UTC, a
// time of day is a number of milliseconds since midnight, and a date and time is a `Date` (an
// instant) shown in local time. Text is shown in a locale's numeric format, with the Gregorian
// calendar and Latin digits, and parsed leniently.

/** Milliseconds in one minute. */
export const MsPerMinute = 60_000;
/** Milliseconds in 24 hours, also the distance between consecutive dates at UTC midnight. */
export const MsPerDay = 86_400_000;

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

/** Formats a date (at midnight UTC; its UTC fields are shown) in the locale's numeric format,
 *  such as 12/21/2026 in en-US. An invalid date gives ''. */
export function formatDate(date: Date, locale?: string): string {
    return isNaN(date.getTime()) ? '' : getDateFormat('date', locale).format(date);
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

/** Formats a time of day (milliseconds since midnight) as the locale does, with 12 or 24 hours,
 *  to the minute or to the second. */
export function formatTime(timeOfDay: number, precision: 'minute' | 'second' = 'minute', locale?: string): string {
    return getDateFormat(precision, locale).format((timeOfDay % MsPerDay + MsPerDay) % MsPerDay);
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

/** Formats an instant as its local date and time of day (see `formatDate` and `formatTime`). */
export function formatDateTime(instant: Date, precision?: 'minute' | 'second', locale?: string): string {
    return isNaN(instant.getTime()) ? ''
        : `${formatDate(getLocalDate(instant), locale)} ${formatTime(getTimeOfDay(instant), precision, locale)}`;
}

/** Gets the local date of an instant, as a `Date` at midnight UTC. */
export function getLocalDate(instant: Date): Date {
    const date = new Date(0);
    date.setUTCFullYear(instant.getFullYear(), instant.getMonth(), instant.getDate());
    return date;
}

/** Gets the local time of day of an instant: the milliseconds since midnight shown on a clock. On
 *  a day when daylight saving time starts or ends, this differs from the time elapsed since
 *  midnight: at 3:00 PM on the day clocks spring forward, it is 15 hours, though 14 have passed. */
export function getTimeOfDay(instant: Date): number {
    return ((instant.getHours() * 60 + instant.getMinutes()) * 60 + instant.getSeconds()) * 1000
        + instant.getMilliseconds();
}

/** Gets the instant when a local clock shows `timeOfDay` (milliseconds since midnight) on `date`
 *  (a `Date` at midnight UTC). Unlike adding `timeOfDay` to midnight, this gives the time shown on
 *  the clock on days when daylight saving time starts or ends. */
export function combineDateAndTime(date: Date, timeOfDay: number): Date {
    const instant = new Date(0);
    instant.setFullYear(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    // setHours treats the milliseconds as part of local time, not as elapsed time
    instant.setHours(0, 0, 0, timeOfDay);
    return instant;
}

/** Gets the first day of the week in a locale's region (0 for Sunday, 1 for Monday...), from
 *  `Intl.Locale.prototype.getWeekInfo` where it exists; elsewhere, Sunday in a few regions such
 *  as the US, Canada and Japan, and Monday in the others. */
export function getFirstDayOfWeek(locale?: string): number {
    const info = new Intl.Locale(getDateFormat('date', locale).resolvedOptions().locale) as Intl.Locale
        & { getWeekInfo?(): { firstDay: number }; weekInfo?: { firstDay: number } };
    const firstDay = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay;
    return firstDay !== undefined ? firstDay % 7
        : /^(US|CA|MX|BR|JP|KR|TW|HK|IL|IN|PH|ZA|SA)$/.test(info.maximize().region ?? '') ? 0 : 1;
}

/** The formats that `getDateFormat` makes. */
const formatOptions = {
    date: { year: 'numeric', month: '2-digit', day: '2-digit' },
    minute: { hour: 'numeric', minute: '2-digit' },
    second: { hour: 'numeric', minute: '2-digit', second: '2-digit' },
    /** A time with AM or PM, even in locales that do not use them, from which they are read */
    period: { hour: 'numeric', minute: '2-digit', hour12: true },
    month: { year: 'numeric', month: 'long' },
    weekday: { weekday: 'narrow' },
    long: { dateStyle: 'full' },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

const formats = new Map<string, Intl.DateTimeFormat>();

/** Gets a cached format of the locale (by default, the default locale of `Intl`) for UTC, with the
 *  Gregorian calendar and Latin digits, which `parseDateInput` and `parseTimeInput` read. */
export function getDateFormat(kind: keyof typeof formatOptions, locale?: string): Intl.DateTimeFormat {
    const key = `${kind} ${locale}`;
    let format = formats.get(key);
    if (!format) {
        format = new Intl.DateTimeFormat(locale, {
            ...formatOptions[kind], timeZone: 'UTC', calendar: 'gregory', numberingSystem: 'latn',
        });
        formats.set(key, format);
    }
    return format;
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
