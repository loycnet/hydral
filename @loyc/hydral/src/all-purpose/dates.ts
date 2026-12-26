// Dates and times as the date and time editors hold them: a date is a `Date` at midnight UTC, a
// time of day is a number of milliseconds since midnight, and a date and time is a `Date` (an
// instant) shown in local time. Text is shown in a locale's numeric format, with the Gregorian
// calendar and Latin digits. A "day" number counts days since January 1, 1970 (UTC).

/** Milliseconds in one minute. */
export const MsPerMinute = 60_000;

/** Milliseconds in 24 hours, also the distance between consecutive dates at UTC midnight. */
export const MsPerDay = 86_400_000;

/** Formats a date (at midnight UTC; its UTC fields are shown) in the locale's numeric format,
 *  such as 12/21/2026 in en-US. An invalid date gives ''. */
export function formatDate(date: Date, locale?: string): string {
    return isNaN(date.getTime()) ? '' : getDateFormat('date', locale).format(date);
}

/** Formats a time of day (milliseconds since midnight) as the locale does, with 12 or 24 hours,
 *  to the minute or to the second. */
export function formatTime(timeOfDay: number, precision: 'minute' | 'second' = 'minute', locale?: string): string {
    return getDateFormat(precision, locale).format((timeOfDay % MsPerDay + MsPerDay) % MsPerDay);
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

/** Gets the number of a date's day since January 1, 1970 (UTC). */
export function getDayNumber(date: Date): number {
    return Math.floor(date.getTime() / MsPerDay);
}

/** Gets a day's place in its week (0 to 6) for weeks that start on `firstDayOfWeek`. */
export function getWeekday(day: number, firstDayOfWeek: number): number {
    // Day 0 (January 1, 1970) was a Thursday
    return ((day + 4 - firstDayOfWeek) % 7 + 7) % 7;
}

/** Moves a day by whole months, to the month's last day if it is shorter. */
export function addMonths(day: number, months: number): number {
    const date = new Date(day * MsPerDay);
    const dayOfMonth = date.getUTCDate();
    date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
    date.setUTCDate(Math.min(dayOfMonth, date.getUTCDate()));
    return date.getTime() / MsPerDay;
}
