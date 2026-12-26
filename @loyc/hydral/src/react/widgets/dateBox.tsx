import { useId, useState, type ReactNode } from 'react';

import {
    formatDate, getDateFormat, getFirstDayOfWeek, getLocalDate, MsPerDay, parseDateInput,
} from '../../parsing/dates.js';
import { dateTranslations } from '../../language/dateTranslations.js';
import type { Codec } from '../../holders/holders.js';
import { getLanguage, t } from '../../language/translation.js';
import { addDefaultTranslations } from '../../language/translationMaps.js';
import type { DateBoxProps } from '../contracts/contracts.js';
import { PickerButton, renderDateEditor, usePickerPopup, usePicking, type PickerLogic } from '../logic/dateEditing.js';
import { usePopupContent, type FieldPopupLogic } from '../logic/fieldPopups.js';
import { CalendarToday } from '../contracts/icons.js';
import { reactive } from '../all-purpose/reactivity.js';
import { c, m, setRegistryDefaults } from '../framework/registry.js';

// `import '@loyc/hydral/react/dateBox'` makes `e.DateBox` a DateBox made of other widgets (a "plain"
// widget), unless a head provides one.

declare module '../framework/registry.js' {
    interface Editors {
        /** A text box for a date, with a button that opens a calendar. Import
         *  `@loyc/hydral/react/dateBox`, which provides `PlainDateBox`, to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/dateBox';
         *
         *  const date = useHeldState<Date | undefined>(new Date('2026-12-21'));
         *  return <e.DateBox label="Installed" value={date} blank={undefined} tooltip="Erase it if unknown"/>;
         *  ``` */
        DateBox<T = Date>(props: DateBoxProps<T>): ReactNode;
    }
}

declare module '../framework/genericEditors.js' {
    interface GenericEditors {
        /** Edits a date: an `e.DateBox` by default. Takes `DateBoxProps`.
         *  Import `@loyc/hydral/react/dateBox` to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/dateBox';
         *
         *  const date = useHeldState<Date | undefined>(new Date('2026-12-21'));
         *  return <e.Date label="Installed" value={date} blank={undefined} tooltip="Erase it if unknown"/>;
         *  ``` */
        Date<T = Date>(props: DateBoxProps<T>): ReactNode;
    }
}

/** A DateBox made of other widgets: an `e.TextBox` that shows the date in the user's language
 *  (12/21/2026 in American English) and reads dates leniently (see `parseDateInput`), followed by
 *  a `DatePicker`. */
export const PlainDateBox = reactive(function PlainDateBox<T>(p: DateBoxProps<T>) {
    const codec = p.codec ?? dateCodec as Codec<T, Date>;
    const picking = usePicking(p, codec);
    const popup = usePickerPopup(picking, 'dialog');
    return renderDateEditor(p, codec, picking, parseDateInput, formatDate,
                            <DatePicker picking={picking} popup={popup}/>, [popup]);
});

addDefaultTranslations(dateTranslations);
setRegistryDefaults({ e: { DateBox: PlainDateBox } });

/** The codec of a DateBox without a `codec`: it reads a `Date` (at midnight UTC) or a "YYYY-MM-DD"
 *  string, and writes the type that it read, or a `Date` if the holder held neither. */
export const dateCodec: Codec<unknown, Date> = {
    // An ISO date without a time is read as midnight UTC
    decode: value => value instanceof Date ? value : typeof value === 'string' && value ? new Date(value) : undefined,
    encode: (date, oldValue) => typeof oldValue === 'string' ? date.toISOString().slice(0, 10) : date,
};

/** Props of `DatePicker`. */
export interface DatePickerProps {
    picking: PickerLogic<Date>;
    /** The popup of the calendar (see `usePickerPopup`). */
    popup: FieldPopupLogic;
    /** A popup that Enter on a day opens after storing it, such as a DateTimeBox's list of times. */
    next?: FieldPopupLogic;
}

/** A button that opens a `Calendar` in a popup, for a DateBox (and a DateTimeBox). */
export function DatePicker(p: DatePickerProps) {
    return (
        <PickerButton popup={p.popup} label={t('Choose a date')} face={CalendarToday}>
            <Calendar {...p}/>
        </PickerButton>
    );
}

/** A month of days to choose from: buttons for the previous and next months around the month's
 *  name, the weekdays' initials from the locale's first day of the week, and a button for each day
 *  in rows of weeks, none of them focusable. Today is bold. The cursor, a `primary` day, starts on
 *  the chosen day (or today); the field passes the calendar arrow keys, which move it a day or a
 *  week, and PageUp and PageDown, which move it a month, previewing its day. Enter or a click
 *  chooses a day and closes the calendar (Enter opens `p.next`, if any). */
const Calendar = reactive(function Calendar(p: DatePickerProps) {
    const locale = getLanguage();
    const today = getDayNumber(getLocalDate(new Date()));
    const value = p.picking.getValue();
    const [cursor, setCursor] = useState(value ? getDayNumber(value) : today);
    const idPrefix = useId();
    const firstDayOfWeek = getFirstDayOfWeek(locale);
    const shown = new Date(cursor * MsPerDay);
    const first = cursor - shown.getUTCDate() + 1;
    const cells: ReactNode[] = [];
    for (let i = getWeekday(first, firstDayOfWeek); i > 0; i--)
        cells.push(<m.Span key={-i} style={cellStyle}/>);
    const end = addMonths(first, 1);
    for (let day = first; day < end; day++)
        cells.push(renderDay(day));
    usePopupContent(p.popup, onKey, getDayId(cursor));
    return (
        <c.FlexCol>
            <c.FlexRow style={{ alignItems: 'center' }}>
                <m.Button aria-label={t('Previous month')} style={cellStyle} focusable={false}
                          onClick={() => moveTo(addMonths(cursor, -1))}>‹</m.Button>
                <m.Span style={{ flex: 1, textAlign: 'center' }}>{getDateFormat('month', locale).format(shown)}</m.Span>
                <m.Button aria-label={t('Next month')} style={cellStyle} focusable={false}
                          onClick={() => moveTo(addMonths(cursor, 1))}>›</m.Button>
            </c.FlexRow>
            <c.FlexRow aria-hidden>
                {Array.from({ length: 7 }, (_, i) =>
                    // Day 3 (January 4, 1970) was a Sunday
                    <m.Span key={i} style={cellStyle}>
                        {getDateFormat('weekday', locale).format((3 + firstDayOfWeek + i) * MsPerDay)}
                    </m.Span>)}
            </c.FlexRow>
            {Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) =>
                <c.FlexRow key={week}>{cells.slice(week * 7, week * 7 + 7)}</c.FlexRow>)}
        </c.FlexCol>
    );

    function renderDay(day: number) {
        const date = new Date(day * MsPerDay);
        const text = String(date.getUTCDate());
        return (
            <m.Button key={day} id={getDayId(day)} focusable={false} primary={day === cursor}
                      aria-label={getDateFormat('long', locale).format(date)}
                      aria-current={day === today ? 'date' : undefined} style={cellStyle}
                      onClick={() => choose(day, false)}>
                {day === today ? <m.Span class="b">{text}</m.Span> : text}
            </m.Button>
        );
    }
    function onKey(key: string) {
        const target = getKeyTarget(key, cursor);
        if (target !== undefined)
            moveTo(target);
        else if (key === 'Enter')
            choose(cursor, true);
        return target !== undefined || key === 'Enter';
    }
    function moveTo(day: number) {
        setCursor(day);
        p.picking.preview(new Date(day * MsPerDay));
    }
    function choose(day: number, isByKey: boolean) {
        p.picking.choose(new Date(day * MsPerDay));
        p.popup.open.set(false);
        if (isByKey)
            p.next?.open.set(true);
    }
    function getDayId(day: number) {
        return `${idPrefix}-${day}`;
    }
});

const cellStyle = { width: 40, minWidth: 0, padding: 0, textAlign: 'center', justifyContent: 'center' } as const;

/** Gets the day that a key moves a calendar's cursor to from `day`, if any. */
function getKeyTarget(key: string, day: number): number | undefined {
    const targets: Partial<Record<string, number>> = {
        ArrowLeft: day - 1, ArrowRight: day + 1, ArrowUp: day - 7, ArrowDown: day + 7,
        PageUp: addMonths(day, -1), PageDown: addMonths(day, 1),
    };
    return targets[key];
}

/** Gets the number of a date's day since January 1, 1970 (UTC). */
function getDayNumber(date: Date): number {
    return Math.floor(date.getTime() / MsPerDay);
}

/** Gets a day's place in its week (0 to 6) for weeks that start on `firstDayOfWeek`. */
function getWeekday(day: number, firstDayOfWeek: number): number {
    // Day 0 (January 1, 1970) was a Thursday
    return ((day + 4 - firstDayOfWeek) % 7 + 7) % 7;
}

/** Moves a day by whole months, to the month's last day if it is shorter. */
function addMonths(day: number, months: number): number {
    const date = new Date(day * MsPerDay);
    const dayOfMonth = date.getUTCDate();
    date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
    date.setUTCDate(Math.min(dayOfMonth, date.getUTCDate()));
    return date.getTime() / MsPerDay;
}
