import { useState, type ReactNode } from 'react';

import {
    formatDate, getDateFormat, getFirstDayOfWeek, getLocalDate, msPerDay, parseTypedDate,
} from '../dates.js';
import { getLanguage, t } from '../translation.js';
import type { Codec, DateBoxProps } from './contracts.js';
import { PickerButton, renderDateEditor, usePicking, type Picking } from './dateEditing.js';
import type { WidgetKeyEvent } from './events.js';
import { reactive } from './reactivity.js';
import { c, m, setRegistryDefaults } from './registry.js';

// `import '@loyc/hydra/react/dateBox'` makes `e.DateBox` a DateBox made of other widgets (a "plain"
// widget), unless a head provides one.

declare module './registry.js' {
    interface Editors {
        /** A text box for a date, with a button that opens a calendar. Import
         *  `@loyc/hydra/react/dateBox`, which provides `PlainDateBox`, to use it. */
        DateBox<T = Date>(props: DateBoxProps<T>): ReactNode;
    }
}

/** A DateBox made of other widgets: an `e.TextBox` that shows the date in the user's language
 *  (12/21/2026 in American English) and reads dates leniently (see `parseTypedDate`), followed by
 *  a `DatePicker`. */
export const PlainDateBox = reactive(function PlainDateBox<T>(p: DateBoxProps<T>) {
    const codec = p.codec ?? dateCodec as Codec<T, Date>;
    const picking = usePicking(p, codec);
    return renderDateEditor(p, codec, picking, parseTypedDate, formatDate, <DatePicker picking={picking}/>);
});

setRegistryDefaults({ e: { DateBox: PlainDateBox } });

/** The codec of a DateBox without a `codec`: it reads a `Date` (at midnight UTC) or a "YYYY-MM-DD"
 *  string, and writes the type that it read, or a `Date` if the holder held neither. */
export const dateCodec: Codec<unknown, Date> = {
    // An ISO date without a time is read as midnight UTC
    decode: value => value instanceof Date ? value : typeof value === 'string' && value ? new Date(value) : undefined,
    encode: (date, oldValue) => typeof oldValue === 'string' ? date.toISOString().slice(0, 10) : date,
};

/** A button that opens a `Calendar` in a popup, for a DateBox (and a DateTimeBox). */
export function DatePicker(p: { picking: Picking<Date> }) {
    return (
        <PickerButton picking={p.picking} label={t('Choose a date')} face="▦">
            {close => <Calendar picking={p.picking} close={close}/>}
        </PickerButton>
    );
}

/** A month of days to choose from: buttons for the previous and next months around the month's
 *  name, the weekdays' initials from the locale's first day of the week, and a button for each day
 *  in rows of weeks. The chosen day is `primary`, and today is bold. The cursor, a day that has the
 *  focus, starts on the chosen day; arrow keys move it a day or a week, PageUp and PageDown a
 *  month, and Home and End to the ends of its week, previewing its day. Enter or a click chooses a
 *  day and closes the calendar. */
const Calendar = reactive(function Calendar(p: { picking: Picking<Date>; close(): void }) {
    const locale = getLanguage();
    const today = getDayNumber(getLocalDate(new Date()));
    const value = p.picking.getValue();
    const chosen = value && getDayNumber(value);
    const [cursor, setCursor] = useState({ day: chosen ?? today, autoFocus: true });
    const firstDayOfWeek = getFirstDayOfWeek(locale);
    const shown = new Date(cursor.day * msPerDay);
    const first = cursor.day - shown.getUTCDate() + 1;
    const cells: ReactNode[] = [];
    for (let i = getWeekday(first, firstDayOfWeek); i > 0; i--)
        cells.push(<m.Span key={-i} style={cellStyle}/>);
    const end = addMonths(first, 1);
    for (let day = first; day < end; day++)
        cells.push(renderDay(day));
    return (
        <c.FlexCol onKeyDown={onKeyDown}>
            <c.FlexRow style={{ alignItems: 'center' }}>
                <m.Button aria-label={t('Previous month')} style={cellStyle}
                          onClick={() => moveTo(addMonths(cursor.day, -1), false)}>‹</m.Button>
                <m.Span style={{ flex: 1, textAlign: 'center' }}>{getDateFormat('month', locale).format(shown)}</m.Span>
                <m.Button aria-label={t('Next month')} style={cellStyle}
                          onClick={() => moveTo(addMonths(cursor.day, 1), false)}>›</m.Button>
            </c.FlexRow>
            <c.FlexRow aria-hidden>
                {Array.from({ length: 7 }, (_, i) =>
                    // Day 3 (January 4, 1970) was a Sunday
                    <m.Span key={i} style={cellStyle}>
                        {getDateFormat('weekday', locale).format((3 + firstDayOfWeek + i) * msPerDay)}
                    </m.Span>)}
            </c.FlexRow>
            {Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) =>
                <c.FlexRow key={week}>{cells.slice(week * 7, week * 7 + 7)}</c.FlexRow>)}
        </c.FlexCol>
    );

    function renderDay(day: number) {
        // The cursor's button mounts again when it gets the focus, so that `autoFocus` focuses it
        const autoFocus = day === cursor.day && cursor.autoFocus;
        const date = new Date(day * msPerDay);
        const text = String(date.getUTCDate());
        return (
            <m.Button key={autoFocus ? `${day}*` : day} autoFocus={autoFocus} primary={day === chosen}
                      aria-label={getDateFormat('long', locale).format(date)}
                      aria-current={day === today ? 'date' : undefined} style={cellStyle}
                      onFocus={() => {
                          if (day !== cursor.day)
                              moveTo(day, false);
                      }}
                      onClick={() => {
                          p.picking.choose(date);
                          p.close();
                      }}>
                {day === today ? <m.Span class="b">{text}</m.Span> : text}
            </m.Button>
        );
    }
    function onKeyDown(e: WidgetKeyEvent) {
        const target = getKeyTarget(e.key, cursor.day, firstDayOfWeek);
        if (target !== undefined && !e.altKey && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            moveTo(target, true);
        }
    }
    function moveTo(day: number, autoFocus: boolean) {
        setCursor({ day, autoFocus });
        p.picking.preview(new Date(day * msPerDay));
    }
});

const cellStyle = { width: 40, minWidth: 0, padding: 0, textAlign: 'center', justifyContent: 'center' } as const;

/** Gets the day that a key moves a calendar's cursor to from `day`, if any. */
function getKeyTarget(key: string, day: number, firstDayOfWeek: number): number | undefined {
    const weekday = getWeekday(day, firstDayOfWeek);
    const targets: Record<string, number> = {
        ArrowLeft: day - 1, ArrowRight: day + 1, ArrowUp: day - 7, ArrowDown: day + 7,
        PageUp: addMonths(day, -1), PageDown: addMonths(day, 1), Home: day - weekday, End: day + 6 - weekday,
    };
    return targets[key];
}

/** Gets the number of a date's day since January 1, 1970 (UTC). */
function getDayNumber(date: Date): number {
    return Math.floor(date.getTime() / msPerDay);
}

/** Gets a day's place in its week (0 to 6) for weeks that start on `firstDayOfWeek`. */
function getWeekday(day: number, firstDayOfWeek: number): number {
    // Day 0 (January 1, 1970) was a Thursday
    return ((day + 4 - firstDayOfWeek) % 7 + 7) % 7;
}

/** Moves a day by whole months, to the month's last day if it is shorter. */
function addMonths(day: number, months: number): number {
    const date = new Date(day * msPerDay);
    const dayOfMonth = date.getUTCDate();
    date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
    date.setUTCDate(Math.min(dayOfMonth, date.getUTCDate()));
    return date.getTime() / msPerDay;
}
